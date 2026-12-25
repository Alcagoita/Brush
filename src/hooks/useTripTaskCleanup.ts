/**
 * useTripTaskCleanup — KAN-601. Each time the app is opened (Today mounting, or
 * coming back to the foreground), trip tasks are brought in line with their
 * trips. `located` runs it once more when the first position of the session is
 * in, since a launch has none yet.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { reconcileTripTasks } from '../services/tripTasks';
import { consumeTasksDirty } from '../services/taskMutationSignal';
import { reportHandledError } from '../services/crashlytics';

export function useTripTaskCleanup(uid: string | undefined, located: boolean, onChanged: () => unknown): void {
  useEffect(() => {
    if (!uid) { return; }
    const run = () => {
      reconcileTripTasks(uid)
        .then(changed => {
          if (changed > 0) { consumeTasksDirty(); onChanged(); }
        })
        .catch(err => reportHandledError('[useTripTaskCleanup] could not check trip tasks', err));
    };
    run();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') { run(); } });
    return () => subscription.remove();
  }, [uid, located, onChanged]);
}
