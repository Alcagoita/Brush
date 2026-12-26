/**
 * taskAdded.ts — KAN-641: what the app says once a new task is saved. "I'll keep
 * an eye out" only when it can see where the user is. The first task with a
 * place brings the location question, and the words wait for its answer.
 */

import { COPY } from '../constants/copy';
import { useToastStore } from '../store/toastStore';
import { askLocationAfterTask } from './locationAccess';

export async function confirmTaskAdded(hasPlace: boolean): Promise<void> {
  const allowed = await askLocationAfterTask(hasPlace);
  useToastStore.getState().showToast(allowed ? COPY.newTaskSheet.confirmToast : COPY.newTaskSheet.confirmToastNoLocation);
}
