/**
 * useFindWhere — KAN-528
 *
 * The "Not sure where?" screen's logic: which kinds the user chose, how far to
 * look, and the areas that answer. Answers come as the chips change, with no
 * button: one request about 800 ms after the last change, a newer change
 * cancels the older one, and the previous rows stay (no spinner). Nothing
 * chosen means no request, no rows and no placeholder.
 *
 * Paging: "other areas" asks again with the ids already shown in `exclude`, so
 * a page never repeats one. Pages stay in memory, so "back to the first ones"
 * costs nothing. Any change to the chips or the reach starts over.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { getLastSearchCoords } from '../services/proximity';
import { cloudflarePoiAreasProxy, type CloudflareArea } from '../services/cloudflarePoiFunctions';
import { logTap } from '../services/analytics';
import { FIND_MAX_KINDS, FIND_MAX_SHOWN, FIND_PAGE_SIZE, FIND_REACH_DEFAULT_M, reachFloor } from '../services/findWhere';
import { connectionMessage } from '../services/connection';
import { reportHandledError } from '../services/crashlytics';

export const FIND_DEBOUNCE_MS = 800;
export const FIND_SLOW_MS = 10_000;

/** What a page of areas was asked: rows are only ever described by this, never by the chips as they are now. */
interface FindPage { areas: CloudflareArea[]; kinds: string[]; key: string }

const criteriaKey = (kinds: string[], meters: number, floor: number) => `${kinds.join(',')}|${meters}|${floor}`;

export type FindStatus = 'idle' | 'ok' | 'empty' | 'failed';

export function useFindWhere() {
  const [kinds, setKinds] = useState<string[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [reach, setReachState] = useState(FIND_REACH_DEFAULT_M);
  // "Include the closer ones": the band's floor is dropped for this search only.
  const [includeCloser, setIncludeCloser] = useState(false);
  const [pages, setPages] = useState<FindPage[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<FindStatus>('idle');
  const [pending, setPending] = useState(false);
  const [slow, setSlow] = useState(false);
  // Why the last request failed, when trying again won't help (KAN-682).
  const [failedWhy, setFailedWhy] = useState<string | null>(null);
  // The user pressed "other areas" and the page that came was short: nothing more is left.
  const [endedShort, setEndedShort] = useState(false);
  // KAN-573: which fresh answer is on screen, so its rows fade in once when it lands (paging does not change it).
  const [answerId, setAnswerId] = useState(0);
  // The reach and floor the answer on screen was asked with: an empty answer is told in its own bounds,
  // never in a reach the user has just changed and not yet asked about.
  const [answeredBounds, setAnsweredBounds] = useState({ reach: FIND_REACH_DEFAULT_M, floor: 0 });
  const seqRef = useRef(0);
  const pagesRef = useRef<FindPage[]>([]);
  pagesRef.current = pages;

  /** One request; the newest one wins. `append` adds a page, else starts over. */
  const run = useCallback((chosen: string[], meters: number, floor: number, append: boolean) => {
    const seq = ++seqRef.current;
    const at = getLastSearchCoords();
    if (!at) { setPending(false); setStatus('failed'); return; }
    const key = criteriaKey(chosen, meters, floor);
    const exclude = append ? pagesRef.current.flatMap(page => page.areas.map(area => area.id)) : [];
    setPending(true);
    setSlow(false);
    const slowTimer = setTimeout(() => { if (seq === seqRef.current) { setSlow(true); } }, FIND_SLOW_MS);
    cloudflarePoiAreasProxy(at.lat, at.lng, meters, chosen, FIND_PAGE_SIZE, exclude, floor)
      .then(({ areas, hasMore: more }) => {
        if (seq !== seqRef.current) { return; }
        setHasMore(more);
        if (append) {
          if (areas.length > 0) {
            setPages(prev => [...prev, { areas, kinds: chosen, key }]);
            setPageIndex(pagesRef.current.length);
          }
          setEndedShort(areas.length < FIND_PAGE_SIZE && !more);
        } else {
          setPages(areas.length > 0 ? [{ areas, kinds: chosen, key }] : []);
          setPageIndex(0);
          setAnswerId(seq);
          setAnsweredBounds({ reach: meters, floor });
          setEndedShort(false);
          setStatus(areas.length > 0 ? 'ok' : 'empty');
        }
        if (append) { setStatus('ok'); }
        // One per accepted answer, counts only: no names, no places.
        logTap('find_place_answered', { kinds: chosen.length, areas: areas.length });
      })
      .catch(err => {
        if (seq !== seqRef.current) { return; }
        reportHandledError('[useFindWhere] areas failed', err);
        setFailedWhy(connectionMessage(err));
        setStatus('failed');
      })
      .finally(() => {
        clearTimeout(slowTimer);
        if (seq === seqRef.current) { setPending(false); setSlow(false); }
      });
  }, []);

  const floor = includeCloser ? 0 : reachFloor(reach);

  // One request ~800 ms after the last change to the chips, the reach or the floor.
  useEffect(() => {
    // A change of question outdates any answer still on its way, at once; only the start waits.
    seqRef.current += 1;
    if (kinds.length === 0) {
      setPages([]);
      setPageIndex(0);
      setHasMore(false);
      setStatus('idle');
      setPending(false);
      setSlow(false);
      setEndedShort(false);
      return;
    }
    const timer = setTimeout(() => run(kinds, reach, floor, false), FIND_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [kinds, reach, floor, run]);

  useEffect(() => () => { seqRef.current += 1; }, []);

  /** A new reach starts a new band: the floor comes back. */
  const setReach = useCallback((meters: number) => { setIncludeCloser(false); setReachState(meters); }, []);

  const toggleKind = useCallback((kind: string) => {
    setKinds(prev => {
      if (prev.includes(kind)) { return prev.filter(k => k !== kind); }
      return prev.length >= FIND_MAX_KINDS ? prev : [...prev, kind];
    });
  }, []);

  const current = pages[pageIndex];
  const lastPage = pages[pages.length - 1];
  const shown = pages.reduce((n, page) => n + page.areas.length, 0);
  const sameQuestion = lastPage?.key === criteriaKey(kinds, reach, floor);

  const showOther = useCallback(() => {
    if (pageIndex < pages.length - 1) { setPageIndex(pageIndex + 1); return; }
    // Only a page of the question being asked now can lead to another.
    if (!hasMore || pending || !sameQuestion) { return; }
    if (shown >= FIND_MAX_SHOWN) { return; }
    run(kinds, reach, floor, true);
  }, [floor, hasMore, kinds, pageIndex, pages.length, pending, reach, run, sameQuestion, shown]);

  /** Coming back to the find screen after a failure: ask again at once. */
  const retry = useCallback(() => {
    if (status !== 'failed') { return; }
    setStatus('idle');
    if (kinds.length > 0) { run(kinds, reach, floor, false); }
  }, [floor, kinds, reach, run, status]);

  const backToFirst = useCallback(() => { setPageIndex(0); setEndedShort(false); }, []);

  return {
    kinds, toggleKind, moreOpen, setMoreOpen,
    reach, setReach, floor, includeCloser, includeTheCloser: () => setIncludeCloser(true),
    rows: current?.areas ?? [],
    /** What the rows on screen were asked: they are described by this, never by the chips as they are now. */
    answeredKinds: current?.kinds ?? [],
    pageIndex, showOther, backToFirst, retry, failedWhy,
    // Never offered when fewer than a full page came back, once the Worker's limit of ids to leave out is
    // reached, or before the question being asked now has its own first page.
    canShowOther: pageIndex < pages.length - 1
      || (hasMore && sameQuestion && shown < FIND_MAX_SHOWN && (current?.areas.length ?? 0) >= FIND_PAGE_SIZE),
    status, pending, slow, endedShort, answerId,
    answeredReach: answeredBounds.reach, answeredFloor: answeredBounds.floor,
  };
}
