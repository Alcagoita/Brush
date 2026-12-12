/**
 * useTripTaskCleanup — KAN-601. Each time the app is opened (Today mounting, or
 * coming back to the foreground), tasks from finished trips are taken away.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { endTripTasks } from '../services/tripTasks';
import { consumeTasksDirty } from '../services/taskMutationSignal';

export function useTripTaskCleanup(uid: string | undefined, onRemoved: () => unknown): void {
  useEffect(() => {
    if (!uid) { return; }
    const run = () => {
      endTripTasks(uid)
        .then(removed => {
          if (removed > 0) { consumeTasksDirty(); onRemoved(); }
        })
        .catch(err => console.warn('[useTripTaskCleanup] could not check finished trips', err));
    };
    run();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') { run(); } });
    return () => subscription.remove();
  }, [uid, onRemoved]);
}
