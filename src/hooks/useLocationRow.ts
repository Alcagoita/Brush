/**
 * useLocationRow — KAN-641: Today's quiet row "I can't see where you are". Only
 * while location is off and an open task has a place, so that turning it on
 * would bring something. Hidden with the ×, it stays hidden on this phone; the
 * way back is the row in Settings.
 */

import { useCallback, useMemo, useState } from 'react';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import { turnOnLocation, useLocationAccess } from '../services/locationAccess';

export interface LocationRow {
  turnOn: () => void;
  hide: () => void;
}

export function useLocationRow({ uid, hasPlaceTask }: {
  uid: string | undefined;
  /** An open task with a place. */
  hasPlaceTask: boolean;
}): LocationRow | null {
  const { allowed, asking } = useLocationAccess();
  const key = `locationRowHidden:${uid ?? ''}`;
  const [hidden, setHidden] = useState(() => readPrompt(key, false));

  const turnOn = useCallback(() => { void turnOnLocation(); }, []);
  const hide = useCallback(() => {
    setHidden(true);
    writePrompt(key, true);
  }, [key]);

  const show = !!uid && allowed === false && !asking && !hidden && hasPlaceTask;
  return useMemo(() => (show ? { turnOn, hide } : null), [show, turnOn, hide]);
}
