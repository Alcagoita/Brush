import { useCallback, useRef, useState } from 'react';
import type { PlaceAutocompleteSuggestion } from '../services/maps';

export type SearchStatus = 'idle' | 'searching' | 'empty' | 'tooLong' | 'failed' | 'found';

/** Typing, restoring a saved place and prefilling from a calendar never send text. */
export function usePlaceSearch(
  search: (text: string) => Promise<PlaceAutocompleteSuggestion[]>, initial = '',
) {
  const [query, change] = useState(initial);
  const [suggestions, show] = useState<PlaceAutocompleteSuggestion[]>([]);
  const [searchStatus, setStatus] = useState<SearchStatus>('idle');
  const current = useRef<symbol | null>(null);
  const setQuery = useCallback((text: string) => {
    current.current = null;
    change(text);
    show([]);
    setStatus('idle');
  }, []);

  const submitSearch = async () => {
    const text = query.trim();
    if (!text || current.current) { return; }
    if (text.length > 200) {
      setStatus('tooLong');
      return;
    }
    const request = Symbol();
    current.current = request;
    setStatus('searching');
    show([]);
    try {
      const results = await search(text);
      if (current.current !== request) { return; }
      show(results);
      setStatus(results.length ? 'found' : 'empty');
    } catch {
      // Neither the query nor the provider's error belongs in a crash report.
      if (current.current === request) { setStatus('failed'); }
    } finally {
      if (current.current === request) { current.current = null; }
    }
  };
  return { query, setQuery, suggestions, searchStatus, submitSearch, searching: searchStatus === 'searching' };
}
