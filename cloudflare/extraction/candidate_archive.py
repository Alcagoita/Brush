"""
Move D1 rows the API never serves to R2, and put them back.

Operator tool, run from cloudflare/extraction with a wrangler login. It never
runs inside the container and the Worker never calls it.

  python3 candidate_archive.py export   <dir>            D1 -> local jsonl parts
  python3 candidate_archive.py upload   <dir> <prefix>   parts -> R2, in waves
  python3 candidate_archive.py verify   <dir> <prefix>   read every part back
  python3 candidate_archive.py restore  <dir> <prefix> <set> [--dry-run]
                                                          R2 -> D1, in waves

Nothing here deletes from D1. Deleting is a separate, deliberate step taken
only after `verify` passes and the owner agrees.

What is archived (SETS): the `overture_candidate` rows that are not
`promoted`, and `multibanco_import_staging`. The API serves neither: it reads
`overture_poi`, `curated_poi` and `multibanco_poi` and their type, attribute
and correction rows. Every part carries a sha256 and a row count in a
manifest, and R2 is written in small waves because a burst is refused.

Restore uses INSERT OR IGNORE, so running it twice, or over rows that came
back some other way, changes nothing. `candidate-memory/<country>/unserved-ids.jsonl`
is the importer's skip list (candidate_memory.py): after a restore, remove the
ids you restored from it, or the next import skips them again.
"""

import hashlib, json, os, re, subprocess, sys, time

CWD = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUCKET = 'brush-poi-exports'
WORK = ''      # local directory for parts, set from argv
PREFIX = ''    # R2 prefix of this archive, set from argv
PAGE_ROWS = 2000
WAVE_PARTS = 6          # parts per upload wave
WAVE_PAUSE_S = 5
RETRIES = 3

SETS = {
    # name: (select, key column used to page, where)
    'overture_candidate_unserved': dict(
        table='overture_candidate', key='overture_id', keytype='text',
        where="promotion_status <> 'promoted'"),
    'multibanco_import_staging': dict(
        table='multibanco_import_staging', key='rowid', keytype='int', where='1=1'),
}


def d1(sql):
    for attempt in range(1, RETRIES + 1):
        p = subprocess.run(['npx', '--no-install', 'wrangler', 'd1', 'execute', 'brush-poi-registry',
                            '--remote', '--command', sql, '--json'], cwd=CWD, capture_output=True, text=True)
        if p.returncode == 0:
            return json.loads(p.stdout)[0]['results']
        if '429' in p.stdout + p.stderr:
            sys.exit('HTTP 429: stop')
        print(f'  d1 retry {attempt}: {(p.stdout + p.stderr)[:160]}')
        time.sleep(3 * attempt)
    sys.exit('d1 failed')


def r2(*args):
    for attempt in range(1, RETRIES + 1):
        p = subprocess.run(['npx', '--no-install', 'wrangler', 'r2', 'object', *args, '--remote'],
                           cwd=CWD, capture_output=True, text=True)
        if p.returncode == 0:
            return p
        if '429' in p.stdout + p.stderr:
            sys.exit('HTTP 429: stop')
        print(f'  r2 retry {attempt}: {(p.stdout + p.stderr)[:160]}')
        time.sleep(4 * attempt)
    sys.exit('r2 failed')


def part_path(name, n):
    return f'{WORK}/{name}/part-{n:04d}.jsonl'


def export():
    for name, s in SETS.items():
        os.makedirs(f'{WORK}/{name}', exist_ok=True)
        total = d1(f"SELECT count(*) n FROM {s['table']} WHERE {s['where']}")[0]['n']
        print(f'{name}: {total} rows to export')
        last = '' if s['keytype'] == 'text' else 0
        n, got = 0, 0
        manifest = []
        while True:
            if s['keytype'] == 'text':
                assert re.fullmatch(r'[A-Za-z0-9_:.\-]*', str(last)), last
                cond = f"{s['key']} > '{last}'"
            else:
                cond = f"{s['key']} > {int(last)}"
            cols = '*' if s['keytype'] == 'text' else 'rowid AS _rowid, *'
            rows = d1(f"SELECT {cols} FROM {s['table']} WHERE {s['where']} AND {cond} ORDER BY {s['key'] if s['keytype']=='text' else 'rowid'} LIMIT {PAGE_ROWS}")
            if not rows:
                break
            n += 1
            body = ''.join(json.dumps(r, ensure_ascii=False, sort_keys=True) + '\n' for r in rows)
            with open(part_path(name, n), 'w') as f:
                f.write(body)
            manifest.append(dict(part=n, rows=len(rows), sha256=hashlib.sha256(body.encode()).hexdigest()))
            got += len(rows)
            last = rows[-1][s['key']] if s['keytype'] == 'text' else rows[-1]['_rowid']
            print(f'  {name} part {n}: {len(rows)} rows ({got}/{total})')
            time.sleep(0.5)
        assert got == total, (name, got, total)
        with open(f'{WORK}/{name}/manifest.json', 'w') as f:
            json.dump(dict(source_table=s['table'], where=s['where'], rows=got, parts=manifest), f, indent=1)
        print(f'{name}: exported {got} rows in {n} parts')


def upload():
    for name in SETS:
        m = json.load(open(f'{WORK}/{name}/manifest.json'))
        parts = [p['part'] for p in m['parts']]
        for i in range(0, len(parts), WAVE_PARTS):
            wave = parts[i:i + WAVE_PARTS]
            for n in wave:
                r2('put', f'{BUCKET}/{PREFIX}/{name}/part-{n:04d}.jsonl', f'--file={part_path(name, n)}',
                   '--content-type=application/x-ndjson')
            print(f'  {name}: uploaded parts {wave[0]}-{wave[-1]} of {parts[-1]}')
            time.sleep(WAVE_PAUSE_S)
        r2('put', f'{BUCKET}/{PREFIX}/{name}/manifest.json', f'--file={WORK}/{name}/manifest.json',
           '--content-type=application/json')
        print(f'{name}: manifest uploaded')


def verify():
    ok = True
    for name in SETS:
        m = json.load(open(f'{WORK}/{name}/manifest.json'))
        rows = 0
        for p in m['parts']:
            out = f'{WORK}/{name}/_verify.jsonl'
            r2('get', f'{BUCKET}/{PREFIX}/{name}/part-{p["part"]:04d}.jsonl', f'--file={out}')
            data = open(out, 'rb').read()
            if hashlib.sha256(data).hexdigest() != p['sha256'] or data.count(b'\n') != p['rows']:
                print(f'  MISMATCH {name} part {p["part"]}')
                ok = False
            rows += data.count(b'\n')
            time.sleep(0.3)
        os.path.exists(f'{WORK}/{name}/_verify.jsonl') and os.remove(f'{WORK}/{name}/_verify.jsonl')
        live = d1(f"SELECT count(*) n FROM {SETS[name]['table']} WHERE {SETS[name]['where']}")[0]['n']
        print(f'{name}: R2 rows {rows}, manifest {m["rows"]}, D1 now {live}')
        ok = ok and rows == m['rows'] == live
    print('VERIFIED' if ok else 'NOT VERIFIED')
    sys.exit(0 if ok else 1)



MAX_STATEMENT_BYTES = 80_000   # D1's statement cap, as classify_and_load
MAX_ROWS_PER_STATEMENT = 100
RESTORE_WAVE_PARTS = 3


def sql_value(value):
    if value is None:
        return 'NULL'
    if isinstance(value, bool):
        return '1' if value else '0'
    if isinstance(value, (int, float)):
        return repr(value)
    return "'" + str(value).replace("'", "''") + "'"


def restore_statements(table, rows):
    """INSERT OR IGNORE statements for archived rows, each under the D1 cap.

    `_rowid` (added when a table is paged by rowid) is not a column: dropped,
    so SQLite numbers the restored rows itself.
    """
    columns = [c for c in rows[0] if c != '_rowid'] if rows else []
    prefix = f'INSERT OR IGNORE INTO {table} ({", ".join(columns)}) VALUES\n'
    values, size = [], len(prefix.encode()) + 2
    for row in rows:
        piece = '(' + ','.join(sql_value(row[c]) for c in columns) + ')'
        piece_size = len(piece.encode()) + 2
        if values and (size + piece_size > MAX_STATEMENT_BYTES or len(values) >= MAX_ROWS_PER_STATEMENT):
            yield prefix + ',\n'.join(values) + ';\n'
            values, size = [], len(prefix.encode()) + 2
        values.append(piece)
        size += piece_size
    if values:
        yield prefix + ',\n'.join(values) + ';\n'


def restore(name, dry_run):
    s = SETS[name]
    m = json.load(open(f'{WORK}/{name}/manifest.json'))
    parts = [p['part'] for p in m['parts']]
    restored = 0
    for i in range(0, len(parts), RESTORE_WAVE_PARTS):
        for n in parts[i:i + RESTORE_WAVE_PARTS]:
            local = f'{WORK}/{name}/_restore.jsonl'
            r2('get', f'{BUCKET}/{PREFIX}/{name}/part-{n:04d}.jsonl', f'--file={local}')
            rows = [json.loads(line) for line in open(local)]
            sql_path = f'{WORK}/{name}/_restore.sql'
            with open(sql_path, 'w') as handle:
                handle.writelines(restore_statements(s['table'], rows))
            if not dry_run:
                for attempt in range(1, RETRIES + 1):
                    p = subprocess.run(['npx', '--no-install', 'wrangler', 'd1', 'execute', 'brush-poi-registry',
                                        '--remote', '--file', sql_path], cwd=CWD, capture_output=True, text=True)
                    if p.returncode == 0:
                        break
                    if '429' in p.stdout + p.stderr:
                        sys.exit('HTTP 429: stop')
                    if attempt == RETRIES:
                        sys.exit(f'restore failed at part {n}: {(p.stdout + p.stderr)[:300]}')
                    time.sleep(3 * attempt)
            restored += len(rows)
            print(f'  {name}: part {n} {"checked" if dry_run else "restored"} ({restored}/{m["rows"]})')
        time.sleep(WAVE_PAUSE_S)
    print(f'{name}: {restored} rows {"would be restored" if dry_run else "restored"}')


def main(argv):
    global WORK, PREFIX
    command, WORK = argv[1], argv[2]
    if command == 'export':
        return export()
    PREFIX = argv[3]
    if command == 'upload':
        return upload()
    if command == 'verify':
        return verify()
    if command == 'restore':
        return restore(argv[4], '--dry-run' in argv)
    sys.exit(f'unknown command {command}')


if __name__ == '__main__':
    main(sys.argv)
