/** KAN-710 — a task deleted on the watch: what deleting it on the phone does besides. */
import { reportHandledError } from './crashlytics';
import { refreshDatedTaskHandoff } from './datedTaskHandoff';
import { cancelTaskReminder } from './notifications';
import { tellTaskGone } from './sharedTasks';

export interface WatchDeleted { id: string; date?: string }

export function deletedOnWatch(uid: string, { id, date }: WatchDeleted): void {
  tellTaskGone(id);
  cancelTaskReminder(id).catch(err => reportHandledError('[watchDelete] cancel reminder failed', err));
  if (date) {
    refreshDatedTaskHandoff(uid, date).catch(err => reportHandledError('[watchDelete] dated handoff failed', err));
  }
}
