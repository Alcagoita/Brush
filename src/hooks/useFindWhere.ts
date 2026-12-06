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
import { FIND_PAGE_SIZE, FIND_REACH_DEFAULT_M, reachFloor } from '../services/findWhere';

export const FIND_DEBOUNCE_MS = 800;
export const FIND_SLOW_MS = 10_000;

export type FindStatus = 'idle' | 'ok' | 'empty' | 'failed';

export function useFindWhere() {
  const [kinds, setKinds] = useState<string[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [reach, setReachState] = useState(FIND_REACH_DEFAULT_M);
  // "Include the closer ones": the band's floor is dropped for this search only.
  const [includeCloser, setIncludeCloser] = useState(false);
  const [pages, setPages] = useState<CloudflareArea[][]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<FindStatus>('idle');
  const [pending, setPending] = useState(false);
  const [slow, setSlow] = useState(false);
  // The user pressed "other areas" and the page that came was short: nothing more is left.
  const [endedShort, setEndedShort] = useState(false);
  const seqRef = useRef(0);
  const pagesRef = useRef<CloudflareArea[][]>([]);
  pagesRef.current = pages;

  /** One request; the newest one wins. `append` adds a page, else starts over. */
  const run = useCallback((chosen: string[], meters: number, floor: number, append: boolean) => {
    const seq = ++seqRef.current;
    const at = getLastSearchCoords();
    if (!at) { setPending(false); setStatus('failed'); return; }
    const exclude = append ? pagesRef.current.flat().map(area => area.id) : [];
    setPending(true);
    setSlow(false);
    const slowTimer = setTimeout(() => { if (seq === seqRef.current) { setSlow(true); } }, FIND_SLOW_MS);
    cloudflarePoiAreasProxy(at.lat, at.lng, meters, chosen, FIND_PAGE_SIZE, exclude, floor)
      .then(({ areas, hasMore: more }) => {
        if (seq !== seqRef.current) { return; }
        setHasMore(more);
        if (append) {
          if (areas.length > 0) {
            setPages(prev => [...prev, areas]);
            setPageIndex(pagesRef.current.length);
          }
          setEndedShort(areas.length < FIND_PAGE_SIZE && !more);
        } else {
          setPages(areas.length > 0 ? [areas] : []);
          setPageIndex(0);
          setEndedShort(false);
          setStatus(areas.length > 0 ? 'ok' : 'empty');
        }
        if (append) { setStatus('ok'); }
      })
      .catch(err => {
        if (seq !== seqRef.current) { return; }
        console.warn('[useFindWhere] areas failed', err);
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
    if (kinds.length === 0) {
      seqRef.current += 1;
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
    setKinds(prev => (prev.includes(kind) ? prev.filter(k => k !== kind) : [...prev, kind]));
  }, []);

  const showOther = useCallback(() => {
    if (pageIndex < pages.length - 1) { setPageIndex(pageIndex + 1); return; }
    if (!hasMore || pending) { return; }
    run(kinds, reach, floor, true);
  }, [floor, hasMore, kinds, pageIndex, pages.length, pending, reach, run]);

  const backToFirst = useCallback(() => { setPageIndex(0); setEndedShort(false); }, []);

  return {
    kinds, toggleKind, moreOpen, setMoreOpen,
    reach, setReach, floor, includeCloser, includeTheCloser: () => setIncludeCloser(true),
    rows: pages[pageIndex] ?? [],
    pageIndex, showOther, backToFirst,
    // Never offered when fewer than a full page came back: there is nothing more to show.
    canShowOther: pageIndex < pages.length - 1 || (hasMore && (pages[pageIndex]?.length ?? 0) >= FIND_PAGE_SIZE),
    status, pending, slow, endedShort,
  };
}
