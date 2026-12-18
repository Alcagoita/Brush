"""
KAN-354. Callbacks to the Worker's /internal/* endpoints — closes out a
build the same way the manual pipeline's printed curl command did, minus
the human running it. See cloudflare/README.md's Endpoints section for each
route's contract.
"""
import os
import time
import requests

def _base_url():
    return os.environ.get('POI_API_BASE_URL', 'https://poi-api.brushaway.app')

def _headers():
    return {'X-Build-Secret': os.environ['BUILD_TRIGGER_SECRET'], 'Content-Type': 'application/json'}

def _post(path, body):
    """Internal callbacks are the Job's durable state transitions. Retry
    transient network/5xx failures so a healthy D1 load cannot be stranded
    merely because one callback raced a short Worker/network failure."""
    last_error = None
    for attempt in range(3):
        try:
            res = requests.post(f'{_base_url()}{path}', headers=_headers(), json=body, timeout=30)
            if res.status_code < 500:
                res.raise_for_status()
                return res.json()
            last_error = requests.HTTPError(f'{res.status_code}: {res.text[:500]}')
        except requests.RequestException as error:
            last_error = error
        if attempt < 2:
            time.sleep(attempt + 1)
    raise last_error

def _post_patient(path, body, attempts=4):
    """KAN-568. State transitions that must not be lost when D1 is briefly
    overloaded ("Too many resources consumed within a 10 second window"):
    the call and three retries, waiting longer between tries. HTTP 429 is stop."""
    last_error = None
    for attempt in range(attempts):
        try:
            res = requests.post(f'{_base_url()}{path}', headers=_headers(), json=body, timeout=30)
            if res.status_code < 500:
                res.raise_for_status()
                return res.json()
            last_error = requests.HTTPError(f'{res.status_code}: {res.text[:500]}')
        except requests.RequestException as error:
            if isinstance(error, requests.HTTPError) and error.response is not None and error.response.status_code == 429:
                raise
            last_error = error
        if attempt < attempts - 1:
            time.sleep(min(15 * (attempt + 1), 60))
    raise last_error

def build_complete(place_id, build_id, rows_loaded, rows_skipped, r2_key, extent=None, deduplicated=0, steps_done=False,
                   based_on=None):
    """extent, when given: {'min_lat','max_lat','min_lng','max_lng'} — the
    Worker writes these onto the Place row (KAN-354 AC3). Omitted (None)
    when classify() loaded zero rows — an empty extent isn't a real one."""
    body = {
        'cityId': place_id, 'buildId': build_id,
        'rowsLoaded': rows_loaded, 'rowsSkipped': rows_skipped, 'r2Key': r2_key,
        'deduplicated': deduplicated,
    }
    if extent is not None:
        body.update(minLat=extent['min_lat'], maxLat=extent['max_lat'], minLng=extent['min_lng'], maxLng=extent['max_lng'])
    if steps_done:
        body['stepsDone'] = True
    if based_on:
        body['basedOn'] = based_on   # KAN-609: the build the steps ran on
    return _post('/internal/build-complete', body)

def build_stage(place_id):
    """KAN-609. More of a town is in D1: the Worker tells the phones waiting for
    it. Never fails the build; the next stage or the next search catches up."""
    try:
        _post('/internal/build-stage', {'cityId': place_id})
    except requests.RequestException as error:
        print(f'[worker_client] {place_id}: stage message not sent ({error})')

def steps_paused(place_id):
    """KAN-609. The steps stopped for a new town; the Worker runs them later."""
    _post('/internal/steps-paused', {'cityId': place_id})

def build_failed(place_id, build_id, stage=None, error=None):
    """Close out a build_log row that was opened: the Worker resets a
    never-mapped Place to 'none' and marks the build failed."""
    body = {'cityId': place_id, 'buildId': build_id, 'status': 'failed'}
    if stage:
        body['stage'] = stage
    if error:
        body['error'] = str(error)[:1_000]
    return _post('/internal/build-complete', body)


def place_failed(place_id, stage=None, error=None):
    """Usable at any point in a run, even before a build_id exists — see
    /internal/place-failed's own doc comment in cloudflare/src/index.ts."""
    body = {'cityId': place_id}
    if stage:
        body['stage'] = stage
    if error:
        # This is diagnostic metadata for the Worker log, never a full
        # traceback. Keep callbacks small and avoid accidentally propagating
        # a credential from a lower-level library error.
        body['error'] = str(error)[:1_000]
    return _post('/internal/place-failed', body)

def area_import_stopped(scope_key):
    return _post('/internal/area-import-stopped', {'scope': scope_key})

def ensure_place(place_id, country_code, name, place_kind):
    """Create a coverage row for a Place discovered by country mode.

    This deliberately goes through the Worker rather than duplicating the
    Place schema/upsert rules in the Container.
    """
    return _post('/internal/place/ensure', {
        'placeId': place_id, 'countryCode': country_code,
        'name': name, 'placeKind': place_kind,
    })

def country_progress(country_code, run_id, place_id):
    return _post('/internal/country-progress', {
        'countryCode': country_code, 'runId': run_id, 'placeId': place_id,
    })

def country_source(country_code, run_id, raw_extract_r2_key):
    return _post('/internal/country-source', {
        'countryCode': country_code, 'runId': run_id, 'rawExtractR2Key': raw_extract_r2_key,
    })

def country_complete(country_code, run_id, build_id):
    return _post('/internal/country-complete', {'countryCode': country_code, 'runId': run_id, 'buildId': build_id})

def country_audit(country_code, run_id, build_id, stats):
    return _post('/internal/country-audit', {
        'countryCode': country_code, 'runId': run_id, 'buildId': build_id,
        'sourceRows': stats['source_rows'],
        'rowsWithLocality': stats['rows_with_locality'],
        'rowsWithoutLocality': stats['rows_without_locality'],
        'rowsLoaded': stats['rows_loaded'], 'rowsSkipped': stats['rows_skipped'],
        'resolvedLocalities': stats['resolved_localities'],
        'unresolvedLocalities': stats['unresolved_localities'],
        'failedPlaces': stats['failed_places'],
    })

def country_failed(country_code, run_id, stage=None, error=None):
    body = {'countryCode': country_code, 'runId': run_id}
    if stage:
        body['stage'] = stage
    if error:
        body['error'] = str(error)[:1_000]
    return _post('/internal/country-failed', body)


# KAN-387. The country OSM supplement is a claim/checkpoint loop, not one
# long run with a single completion callback. The Worker owns all durable
# state; these are the container's only writes to it.

def osm_claim_batch(country_code, run_id, worker_id, batch_size):
    """Take the country batch lock and claim up to batch_size municipalities.

    `locked: False` or an empty `scopes` both mean the same thing to the
    caller — there is nothing to do, exit and let the cron decide when to
    start another container.
    """
    return _post('/internal/osm-supplement/claim', {
        'countryCode': country_code, 'runId': run_id,
        'workerId': worker_id, 'batchSize': batch_size,
    })


def osm_scope_start(country_code, place_id, worker_id):
    """Record that this scope's work really began.

    Without it an expired lease cannot tell a container that died doing the
    work (charge an attempt) from one that never started (charge nothing).
    """
    return _post('/internal/osm-supplement/scope-start', {
        'countryCode': country_code, 'placeId': place_id, 'workerId': worker_id,
    })


def osm_scope_completed(country_code, place_id, worker_id, stats, rename_report_r2_key=None):
    return _post('/internal/osm-supplement/scope-result', {
        'countryCode': country_code, 'placeId': place_id, 'workerId': worker_id,
        'status': 'completed',
        'inserted': stats.get('unique_rows_to_write', stats.get('inserted', 0)),
        'matchedSkipped': stats.get('matched_skipped', 0),
        'ambiguousSkipped': stats.get('ambiguous_skipped', 0),
        'overpassElements': stats.get('overpass_elements', 0),
        'renameReportR2Key': rename_report_r2_key,
    })


def osm_scope_failed(country_code, place_id, worker_id, error, error_class='overpass_failed'):
    return _post('/internal/osm-supplement/scope-result', {
        'countryCode': country_code, 'placeId': place_id, 'workerId': worker_id,
        'status': 'failed', 'error': str(error)[:1_000], 'errorClass': error_class,
    })


def osm_batch_release(country_code, run_id, worker_id, outcome='done', completed_scopes=0):
    """Drop the country lock. `outcome='rate_limited'` also sets the
    country-wide Overpass backoff and returns every held scope free of
    charge — a 429 is about us, not about the municipality.

    `completed_scopes` is what this batch finished before being throttled.
    It is the signal the backoff escalates on (KAN-389): still working means
    recover, nothing finished means back further off.
    """
    return _post('/internal/osm-supplement/batch-release', {
        'countryCode': country_code, 'runId': run_id,
        'workerId': worker_id, 'outcome': outcome,
        'completedScopes': completed_scopes,
    })


# KAN-440. Same D1-owned checkpoint boundary as the OSM supplement; the
# Container carries no Cloudflare token and never owns job state itself.
def multibanco_claim_batch(country_code, run_id, worker_id, batch_size):
    return _post('/internal/multibanco/claim', {
        'countryCode': country_code, 'runId': run_id, 'workerId': worker_id, 'batchSize': batch_size,
    })


def multibanco_scope_completed(country_code, place_id, worker_id, published, rejected, duplicates):
    return _post('/internal/multibanco/scope-result', {
        'countryCode': country_code, 'placeId': place_id, 'workerId': worker_id, 'status': 'completed',
        'published': published, 'rejected': rejected, 'duplicates': duplicates,
    })


def multibanco_scope_failed(country_code, place_id, worker_id, error):
    return _post('/internal/multibanco/scope-result', {
        'countryCode': country_code, 'placeId': place_id, 'workerId': worker_id, 'status': 'failed',
        'error': str(error)[:1_000],
    })


def multibanco_batch_release(country_code, run_id, worker_id, outcome='done'):
    return _post('/internal/multibanco/batch-release', {
        'countryCode': country_code, 'runId': run_id, 'workerId': worker_id, 'outcome': outcome,
    })


def overture_country_source(country_code, run_id, raw_extract_r2_key, source_rows):
    return _post('/internal/overture-country/source', {
        'countryCode': country_code, 'runId': run_id,
        'rawExtractR2Key': raw_extract_r2_key, 'sourceRows': source_rows,
    })


def overture_country_complete(country_code, run_id, backlog_report_r2_key, stats):
    return _post('/internal/overture-country/complete', {
        'countryCode': country_code, 'runId': run_id, 'backlogReportR2Key': backlog_report_r2_key,
        'sourceRows': stats['source_rows'], 'stagedRows': stats['staged_rows'],
        'droppedRows': stats['dropped_rows'], 'promotedRows': stats['promoted_rows'],
        'rejectedRows': stats['rejected_rows'], 'pendingRows': stats['pending_rows'],
        # KAN-456: the refresh report; a first import reports its rows as new.
        'release': stats.get('release'), 'newRows': stats.get('new_rows', stats['staged_rows']),
        'changedRows': stats.get('changed_rows', 0), 'retiredRows': stats.get('retired_rows', 0),
        'nameLanguages': stats.get('name_languages', []),
    })


def overture_country_failed(country_code, run_id, error):
    return _post('/internal/overture-country/failed', {
        'countryCode': country_code, 'runId': run_id, 'error': str(error)[:1_000],
    })


def overture_repromote_complete(country_code, run_id, raw_extract_r2_key, run, totals):
    """KAN-455. `run` is what this repromote decided; `totals` is the source's
    promotion_status count afterwards, which the Worker records on the
    mapped import row."""
    return _post('/internal/overture-repromote/complete', {
        'countryCode': country_code, 'runId': run_id, 'rawExtractR2Key': raw_extract_r2_key,
        'repromotedRows': run['promoted'], 'rerejectedRows': run['rejected'], 'leftPendingRows': run['pending'],
        'promotedRows': totals['promoted'], 'rejectedRows': totals['rejected'], 'pendingRows': totals['pending'],
    })


def overture_repromote_failed(country_code, run_id, error):
    return _post('/internal/overture-repromote/failed', {
        'countryCode': country_code, 'runId': run_id, 'error': str(error)[:1_000],
    })


# KAN-461 — landmark cleanup job (docs/kan-461/landmark-cleanup-job.md).
def landmark_cleanup_claim(run_id, worker_id, batch_size, job_version):
    return _post('/internal/landmark-cleanup/claim', {
        'runId': run_id, 'workerId': worker_id, 'batchSize': batch_size, 'jobVersion': job_version,
    })


def landmark_cleanup_completed(run_id, area_key, worker_id, rows, to_remove, removed, held_reason, report_r2_key):
    return _post('/internal/landmark-cleanup/scope-result', {
        'runId': run_id, 'areaKey': area_key, 'workerId': worker_id, 'status': 'completed',
        'rows': rows, 'toRemove': to_remove, 'removed': removed,
        'heldReason': held_reason, 'reportR2Key': report_r2_key,
    })


def landmark_cleanup_failed(run_id, area_key, worker_id, error):
    return _post('/internal/landmark-cleanup/scope-result', {
        'runId': run_id, 'areaKey': area_key, 'workerId': worker_id, 'status': 'failed', 'error': str(error)[:1_000],
    })


def landmark_cleanup_release(run_id, worker_id):
    return _post('/internal/landmark-cleanup/batch-release', {'runId': run_id, 'workerId': worker_id})


def landmark_cleanup_running(run_id):
    """Is the run still running (not cancelled or finished)? Read before each emit area."""
    res = requests.get(f'{_base_url()}/internal/landmark-cleanup/status', headers=_headers(), params={'runId': run_id}, timeout=30)
    res.raise_for_status()
    body = res.json()
    return body.get('status') == 'running' and not body.get('cancel_requested')


# KAN-568 — area assignment job (src/areaAssign.ts, area_assign_job.py).
def area_assign_claim(run_id, worker_id, batch_size, job_version):
    return _post_patient('/internal/area-assign/claim', {
        'runId': run_id, 'workerId': worker_id, 'batchSize': batch_size, 'jobVersion': job_version,
    })


def area_assign_completed(run_id, scope_key, worker_id, summary, report_r2_key):
    return _post_patient('/internal/area-assign/scope-result', {
        'runId': run_id, 'scopeKey': scope_key, 'workerId': worker_id, 'status': 'completed',
        'places': summary['places'], 'assigned': summary['assigned'], 'nearest': summary['nearest'],
        'leftEmpty': summary['left_empty'], 'written': summary['written'], 'areas': summary['areas'],
        'reportR2Key': report_r2_key,
    })


def area_assign_failed(run_id, scope_key, worker_id, error):
    return _post_patient('/internal/area-assign/scope-result', {
        'runId': run_id, 'scopeKey': scope_key, 'workerId': worker_id, 'status': 'failed', 'error': error,
    })


def area_assign_release(run_id, worker_id):
    return _post_patient('/internal/area-assign/batch-release', {'runId': run_id, 'workerId': worker_id})


def area_assign_running(run_id):
    """Is the run still running (not cancelled or finished)? Read before each emit scope."""
    res = requests.get(f'{_base_url()}/internal/area-assign/status', headers=_headers(), params={'runId': run_id}, timeout=30)
    res.raise_for_status()
    body = res.json()
    return body.get('status') == 'running' and not body.get('cancel_requested')
