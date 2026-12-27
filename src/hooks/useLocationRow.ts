/**
 * useLocationRow — KAN-641: Today's quiet row "I can't see where you are". Only
 * while location is off and an open task has a place, so that turning it on
 * would bring something. Hidden with the ×, it stays hidden on this phone, and a
 * small mark beside the greeting takes its place while location is off (`off`):
 * it opens the phone's location settings.
 */

import { useCallback, useMemo, useState } from 'react';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import { turnOnLocation, useLocationAccess } from '../services/locationAccess';
import { noteAskAnswered } from '../services/todayAsks';

export interface LocationRow {
  turnOn: () => void;
  hide: () => void;
}

export function useLocationRow({ uid, hasPlaceTask }: {
  uid: string | undefined;
  /** An open task with a place. */
  hasPlaceTask: boolean;
}): { row: LocationRow | null; off: boolean } {
  const { allowed, asking } = useLocationAccess();
  const key = `locationRowHidden:${uid ?? ''}`;
  const [hidden, setHidden] = useState(() => readPrompt(key, false));

  const turnOn = useCallback(() => {
    noteAskAnswered(uid, 'location');
    void turnOnLocation();
  }, [uid]);
  const hide = useCallback(() => {
    noteAskAnswered(uid, 'location');
    setHidden(true);
    writePrompt(key, true);
  }, [uid, key]);

  const isOff = !!uid && allowed === false && !asking;
  const show = isOff && !hidden && hasPlaceTask;
  const row = useMemo(() => (show ? { turnOn, hide } : null), [show, turnOn, hide]);
  return { row, off: isOff && hidden };
}
