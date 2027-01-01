/** KAN-710 — a task deleted on the watch: what deleting it on the phone does besides. */
import { reportHandledError } from './crashlytics';
import { refreshDatedTaskHandoff } from './datedTaskHandoff';
import { cancelTaskReminder } from './notifications';
import { forgetSeen } from './seenPlaces';
import { tellTaskGone } from './sharedTasks';

export interface WatchDeleted { id: string; date?: string }

/** False when something could not be done: it is tried again the next time the app opens. */
export async function deletedOnWatch(uid: string, { id, date }: WatchDeleted): Promise<boolean> {
  tellTaskGone(id);
  forgetSeen(uid, id);
  const done = await Promise.all([
    cancelTaskReminder(id).then(() => true)
      .catch(err => { reportHandledError('[watchDelete] cancel reminder failed', err); return false; }),
    !date || refreshDatedTaskHandoff(uid, date).then(() => true)
      .catch(err => { reportHandledError('[watchDelete] dated handoff failed', err); return false; }),
  ]);
  return done.every(Boolean);
}
