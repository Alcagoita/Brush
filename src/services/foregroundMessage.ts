/** A message from Firebase that arrives while the app is open. */
import { COPY } from '../constants/copy';
import { showDialog } from './dialog';

export function showForegroundMessage(message: { notification?: { title?: string; body?: string } }): void {
  // A message with nothing to show is for the app alone (KAN-609).
  if (!message.notification) { return; }
  showDialog({
    title: message.notification.title ?? COPY.dialog.newMessage,
    body: message.notification.body ?? '',
    actions: [{ label: COPY.dialog.ok, kind: 'primary' }],
  });
}
