/**
 * useHomeQuestion — KAN-678: whether the Lantern may ask "Where's home?".
 * A home is optional: without one the Lantern shows the area, and takes turns
 * with this question until the user answers it.
 *
 * Only a no in its pop-up, or a home, ends it: for good, on every phone, so
 * clearing a home later never brings the question back. Closing the pop-up, or
 * leaving the address search without an address, is not an answer.
 */

import { useCallback, useEffect, useState } from 'react';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import { getHomeQuestionClosed, setHomeQuestionClosed } from '../services/firestore';
import { useHome } from '../services/home';
import { useOfflineCoverage } from './useOfflineCoverage';
import { reportHandledError } from '../services/crashlytics';

export function useHomeQuestion(uid: string | undefined): { ask: boolean; decline: () => void } {
  const home = useHome();
  // The address search needs a connection.
  const { offline } = useOfflineCoverage();
  const key = `homeQuestionClosed:${uid ?? ''}`;
  // On the phone, so a no holds whatever happens to the save, and on the account
  // for the next phone. Null until the account has answered: no question before.
  const [closed, setClosed] = useState<boolean | null>(() => (readPrompt(key, false) ? true : null));

  const decline = useCallback(() => {
    setClosed(true);
    writePrompt(key, true);
    if (uid) {
      setHomeQuestionClosed(uid).catch(err => reportHandledError('[useHomeQuestion] save failed', err));
    }
  }, [uid, key]);

  const possible = !!uid && home === null && !offline;
  useEffect(() => {
    if (!uid || !possible || closed != null) { return; }
    let cancelled = false;
    getHomeQuestionClosed(uid)
      .then(closedBefore => {
        if (cancelled) { return; }
        if (closedBefore) { writePrompt(key, true); }
        setClosed(closedBefore);
      })
      .catch(err => reportHandledError('[useHomeQuestion] read failed', err));
    return () => { cancelled = true; };
  }, [uid, possible, closed, key]);

  const answered = !!uid && home != null && closed !== true;
  useEffect(() => { if (answered) { decline(); } }, [answered, decline]);

  return { ask: possible && closed === false, decline };
}
