/**
 * useNotificationsAllowed — KAN-656: whether the phone lets Brush notify, checked
 * again on each return to the app, since the user may come from the phone's
 * settings. Never asks. The nearby search hears it too: blocked alerts are not
 * worth looking for off screen.
 */

import { useEffect } from 'react';
import { AppState } from 'react-native';
import { notificationsAllowed, useNotificationPermission, type NotificationPermission } from '../services/notifications';
import { updateNotificationsAllowed } from '../services/proximity';
import { reportHandledError } from '../services/crashlytics';

export function useNotificationsAllowed(): NotificationPermission {
  const permission = useNotificationPermission();
  const { allowed } = permission;

  useEffect(() => {
    const check = () => {
      notificationsAllowed().catch(err => reportHandledError('[useNotificationsAllowed] check failed', err));
    };
    check();
    const sub = AppState.addEventListener('change', next => { if (next === 'active') { check(); } });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (allowed != null) { updateNotificationsAllowed(allowed); }
  }, [allowed]);

  return permission;
}
