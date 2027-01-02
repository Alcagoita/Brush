/** useDeleteTask — asks first, then deletes the task with its reminder. For the task form, its list, and a done task's summary (KAN-713). */

import { useCallback, useState } from 'react';
import { COPY } from '../constants/copy';
import { logTap } from '../services/analytics';
import { reportHandledError } from '../services/crashlytics';
import { refreshDatedTaskHandoff } from '../services/datedTaskHandoff';
import { showDialog } from '../services/dialog';
import { deleteTask } from '../services/firestore';
import { cancelTaskReminder } from '../services/notifications';
import type { Task } from '../types';

export function useDeleteTask(uid: string, task: Task | undefined, onDeleted: () => void) {
  const [deleting, setDeleting] = useState(false);

  const askToDelete = useCallback(() => {
    if (!task) { return; }
    showDialog({
      title: COPY.taskFormScreen.deleteConfirmTitle,
      body: task.title,
      actions: [
        { label: COPY.taskFormScreen.cancel, kind: 'primary' },
        {
          label: COPY.taskFormScreen.delete,
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteTask(uid, task.id);
              // Best-effort — a notifee failure here must never block
              // navigation or be reported as a delete failure.
              cancelTaskReminder(task.id).catch(err => reportHandledError('[useDeleteTask] cancel reminder failed', err));
              if (task.scheduledDate) {
                refreshDatedTaskHandoff(uid, task.scheduledDate).catch(err => reportHandledError('[useDeleteTask] dated handoff failed', err));
              }
              logTap('task_delete', { category: task.category ?? 'none' });
              onDeleted();
            } catch (err) {
              reportHandledError('[useDeleteTask] delete error', err);
              setDeleting(false);
            }
          },
        },
      ],
    });
  }, [uid, task, onDeleted]);

  return { deleting, askToDelete };
}
