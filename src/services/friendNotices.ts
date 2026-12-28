/**
 * friendNotices.ts — KAN-650: what the server leaves for this phone.
 *
 * A notice waits in `pendingNotifications/{uid}/items` until the phone shows it
 * and deletes it. A push only wakes a closed app: what is shown is what waits in
 * the mailbox by then, so a late push never shows a notice again.
 */
import notifee, { AndroidImportance } from '@notifee/react-native';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { collection, deleteDoc, doc, getDocFromServer, getFirestore, onSnapshot } from '@react-native-firebase/firestore';
import type { PendingNotification } from '../types';
import { reportHandledError } from './crashlytics';
import { tellListsChanged } from './taskMutationSignal';

const CHANNEL = 'social';

// Screens a notice may open. Anything else opens Notifications, so stored data
// can't take the user somewhere unexpected.
const SCREENS = ['SharedTaskInbox', 'ChallengeDetail', 'PublicProfile', 'SocialHub', 'Today'];

const itemsRef = (uid: string) => collection(getFirestore(), 'pendingNotifications', uid, 'items');

export async function showNotice(notice: Omit<PendingNotification, 'createdAt'>): Promise<void> {
  // A friend's action changed a list on the server: Today reads it again,
  // whether or not the notice can be shown.
  if (/^(friend|challenge)_/.test(notice.type)) { tellListsChanged(); }
  // The friend undid what this one said, so it goes from the phone too.
  if (notice.data?.undoes) { await notifee.cancelNotification(notice.data.undoes); }
  if (!notice.silent) {
    await notifee.createChannel({ id: CHANNEL, name: 'Social', importance: AndroidImportance.HIGH });
    const screen = notice.data?.screen ?? '';
    await notifee.displayNotification({
      id:    notice.id,
      title: notice.title,
      body:  notice.body,
      data:  { ...notice.data, screen: SCREENS.includes(screen) ? screen : 'SharedTaskInbox' },
      android: {
        channelId: CHANNEL, importance: AndroidImportance.HIGH, onlyAlertOnce: true, pressAction: { id: 'default' },
      },
    });
  }
}

/** Every notice waiting now, and each new one while the app runs. */
export function subscribeToNotices(uid: string, onNotice: (notice: PendingNotification) => Promise<void>): () => void {
  return onSnapshot(
    itemsRef(uid),
    snap => {
      if (!snap) { return; }
      snap.docChanges().forEach(change => {
        if (change.type !== 'added') { return; }
        // Removed only once shown: one that failed is tried again on the next open.
        onNotice({ ...(change.doc.data() as Omit<PendingNotification, 'id'>), id: change.doc.id })
          .then(() => deleteDoc(change.doc.ref))
          .catch(err => reportHandledError('[friendNotices] showing a notice failed', err));
      });
    },
    err => {
      // Sign-out closes the mailbox to this listener before it is taken down.
      if (getAuth().currentUser?.uid !== uid) { return; }
      reportHandledError('[friendNotices] mailbox failed', err);
    },
  );
}

/** A push while the app is closed or in the background. Others are ignored. */
export async function handleNoticePush(data: Record<string, unknown> | undefined): Promise<void> {
  const { noticeId, uid } = (data ?? {}) as Record<string, string>;
  // The phone may be signed in to another account by now.
  if (!noticeId || !uid || getAuth().currentUser?.uid !== uid) { return; }
  const waiting = await getDocFromServer(doc(itemsRef(uid), noticeId));
  // Shown already, or taken back.
  if (!waiting.exists()) { return; }
  await showNotice({ ...(waiting.data() as Omit<PendingNotification, 'id'>), id: noticeId });
  await deleteDoc(waiting.ref);
}
