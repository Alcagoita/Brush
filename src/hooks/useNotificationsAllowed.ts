/**
 * useNotificationsAllowed — KAN-656: whether the phone lets Brush notify, checked
 * again on each return to the app, since the user may come from the phone's
 * settings. Never asks. Null until the phone has answered.
 */

import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { notificationsAllowed } from '../services/notifications';

export function useNotificationsAllowed(): { allowed: boolean | null; recheck: () => void } {
  const [allowed, setAllowed] = useState<boolean | null>(null);

  const recheck = useCallback(() => {
    notificationsAllowed().then(setAllowed)
      .catch(err => console.warn('[useNotificationsAllowed] check failed', err));
  }, []);

  useEffect(() => {
    recheck();
    const sub = AppState.addEventListener('change', next => { if (next === 'active') { recheck(); } });
    return () => sub.remove();
  }, [recheck]);

  return { allowed, recheck };
}
