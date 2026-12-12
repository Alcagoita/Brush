"""
The unserved-candidate memory.

Overture rows we decided not to serve (`pending` or `rejected`) are kept in R2,
not in D1: `candidate-memory/<country>/unserved-ids.jsonl`, one
`{"id", "status", "category"}` per line. A country archive reaches R2 before
anything reaches D1, so the importer checks the archive against this memory
and never stages a row it already knows is unserved. What was archived, and how
to put it back, is in `candidate_archive.py` and its recovery notes.

A row whose category has changed since it was archived is not skipped: a new
release can make it servable, so it is staged and decided again.
"""
import json
import os
import tempfile

import r2_client

MEMORY_KEY = 'candidate-memory/{country}/unserved-ids.jsonl'


def memory_key(country_code):
    return MEMORY_KEY.format(country=country_code.upper())


def read(country_code, download=None):
    """Map of id -> category for one country; empty when none was archived."""
    if not country_code:
        return {}
    download = download or r2_client.download_file
    handle, path = tempfile.mkstemp(suffix='.jsonl')
    os.close(handle)
    try:
        try:
            download(memory_key(country_code), path)
        except r2_client.R2Error as error:
            # A country with no archive has no memory yet: not a failure.
            if '(404)' in str(error):
                return {}
            raise
        memory = {}
        with open(path, encoding='utf-8') as handle:
            for line in handle:
                if line.strip():
                    entry = json.loads(line)
                    memory[entry['id']] = entry.get('category')
        return memory
    finally:
        os.remove(path)


def is_known_unserved(memory, overture_id, category):
    """True when the row was archived as unserved and its category is unchanged."""
    return overture_id in memory and memory[overture_id] == category
