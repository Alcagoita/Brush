/**
 * useHomeRow — KAN-678: Today's quiet row "Help around home, even offline?".
 * A home is optional and the Lantern works without one, so this is where Brush
 * says that it can have one.
 *
 * From the fourth day, and only where it makes sense: no home yet, out in a
 * place that isn't a centre or a trip, no day out, a task with a place, and a
 * connection, which the address search needs. It shows on HOME_ROW_DAYS days at
 * most. The × is for good, on every phone; so is having had a home, so clearing
 * one never brings the question back. Opening the search and coming back
 * without an address is not a no.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import { getHomeRowClosed, setHomeRowClosed } from '../services/firestore';
import { useHome } from '../services/home';
import { askMustWait, noteAskAnswered } from '../services/todayAsks';
import type { LanternState } from '../utils/lantern';
import { addLocalDays } from '../utils/date';
import type { FirstSessionState } from './useTodayScreen/useFirstSessionGate';
import { useOfflineCoverage } from './useOfflineCoverage';
import { reportHandledError } from '../services/crashlytics';

/** Days it really showed before it stops by itself. */
export const HOME_ROW_DAYS = 3;
/** Full days after the first one before it may come. */
export const HOME_ROW_AFTER_DAYS = 3;

export interface HomeRow {
  /** The user opened it: the other questions wait for another day. */
  opened: () => void;
  decline: () => void;
}

export function useHomeRow({
  uid, firstSession, today, locationAllowed, lantern, hasPlaceTask, dayOutToday, hintShowing, slotFree,
}: {
  uid: string | undefined;
  firstSession: FirstSessionState;
  today: string;
  locationAllowed: boolean;
  lantern: LanternState['kind'];
  /** An open task with a place. */
  hasPlaceTask: boolean;
  dayOutToday: boolean;
  /** The Lantern's own first-days hint is on the screen. */
  hintShowing: boolean;
  /** Nothing above it wants the slot: only then does a day count as shown. */
  slotFree: boolean;
}): HomeRow | null {
  const home = useHome();
  const { offline } = useOfflineCoverage();
  const closedKey = `homeRowClosed:${uid ?? ''}`;
  const shownKey = `homeRowShownDays:${uid ?? ''}`;
  // On the phone, so a no holds whatever happens to the save, and on the account
  // for the next phone. Null until the account has answered: no row before that.
  const [closed, setClosed] = useState<boolean | null>(() => (readPrompt(closedKey, false) ? true : null));
  const [shownDays, setShownDays] = useState<string[]>(() => readPrompt<string[]>(shownKey, []));

  const close = useCallback(() => {
    setClosed(true);
    writePrompt(closedKey, true);
    if (uid) {
      setHomeRowClosed(uid).catch(err => reportHandledError('[useHomeRow] save failed', err));
    }
  }, [uid, closedKey]);

  const { known, firstDay } = firstSession;
  const from = known && firstDay ? addLocalDays(firstDay, HOME_ROW_AFTER_DAYS) : null;
  const due = !!uid && home === null && from != null && from <= today;

  useEffect(() => {
    if (!uid || !due || closed != null) { return; }
    let cancelled = false;
    getHomeRowClosed(uid)
      .then(closedBefore => {
        if (cancelled) { return; }
        if (closedBefore) { writePrompt(closedKey, true); }
        setClosed(closedBefore);
      })
      .catch(err => reportHandledError('[useHomeRow] read failed', err));
    return () => { cancelled = true; };
  }, [uid, due, closed, closedKey]);

  const usedUp = shownDays.length >= HOME_ROW_DAYS && !shownDays.includes(today);
  const finished = !!uid && closed !== true && (home != null || usedUp);
  useEffect(() => { if (finished) { close(); } }, [finished, close]);

  const show = due && closed === false && !usedUp && !offline
    && locationAllowed && lantern === 'outside' && hasPlaceTask && !dayOutToday && !hintShowing
    && !askMustWait(uid, 'home', today);

  const countToday = show && slotFree && !shownDays.includes(today);
  useEffect(() => {
    if (!countToday) { return; }
    const next = [...shownDays, today];
    setShownDays(next);
    writePrompt(shownKey, next);
  }, [countToday, shownDays, today, shownKey]);

  const opened = useCallback(() => noteAskAnswered(uid, 'home'), [uid]);
  const decline = useCallback(() => {
    noteAskAnswered(uid, 'home');
    close();
  }, [uid, close]);

  return useMemo(() => (show ? { opened, decline } : null), [show, opened, decline]);
}
