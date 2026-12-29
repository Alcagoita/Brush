/**
 * useLocationRow — KAN-641: Today's quiet row "I can't see where you are". Only
 * while location is off and an open task has a place, so that turning it on
 * would bring something. Hidden with the ×, it stays hidden on this phone, and a
 * small mark beside the greeting takes its place while location is off (`off`):
 * it opens the phone's location settings.
 *
 * KAN-695 — with no open task that has a place there is no row, so the Lantern's
 * "Can't find you" offers it instead (`ask`). Never two of the three at once.
 */

import { useCallback, useMemo, useState } from 'react';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import { askLocationFromLantern, turnOnLocation, useLocationAccess } from '../services/locationAccess';

export interface LocationRow {
  turnOn: () => void;
  hide: () => void;
}

export function useLocationRow({ uid, tasksLoading, hasPlaceTask }: {
  uid: string | undefined;
  /** Not known yet whether there is such a task. */
  tasksLoading: boolean;
  /** An open task with a place. */
  hasPlaceTask: boolean;
}): { row: LocationRow | null; off: boolean; ask: (() => void) | null } {
  const { allowed, asking } = useLocationAccess();
  const key = `locationRowHidden:${uid ?? ''}`;
  const [hidden, setHidden] = useState(() => readPrompt(key, false));

  const turnOn = useCallback(() => { void turnOnLocation(); }, []);
  const askFromLantern = useCallback(() => { void askLocationFromLantern(); }, []);
  const hide = useCallback(() => {
    setHidden(true);
    writePrompt(key, true);
  }, [key]);

  const isOff = !!uid && allowed === false && !asking;
  const show = isOff && !hidden && hasPlaceTask;
  const row = useMemo(() => (show ? { turnOn, hide } : null), [show, turnOn, hide]);
  const ask = isOff && !hidden && !tasksLoading && !hasPlaceTask ? askFromLantern : null;
  return { row, off: isOff && hidden, ask };
}
