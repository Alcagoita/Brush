/**
 * friendNotices.ts — KAN-650: what the server leaves for this phone.
 *
 * A notice waits in `pendingNotifications/{uid}/items` until the phone shows it
 * and deletes it. It can arrive twice: by push, which wakes a closed app, and
 * from the mailbox while the app runs. Both show it under the same id, so the
 * user sees it once.
 */
import notifee, { AndroidImportance } from '@notifee/react-native';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { collection, deleteDoc, doc, getFirestore, onSnapshot } from '@react-native-firebase/firestore';
import type { PendingNotification } from '../types';
import { reportHandledError } from './crashlytics';
import { tellListsChanged } from './taskMutationSignal';

const CHANNEL = 'social';

// Screens a notice may open. Anything else opens Notifications, so stored data
// can't take the user somewhere unexpected.
const SCREENS = ['SharedTaskInbox', 'ChallengeDetail', 'PublicProfile', 'SocialHub', 'Today'];

const itemsRef = (uid: string) => collection(getFirestore(), 'pendingNotifications', uid, 'items');

export async function showNotice(notice: Omit<PendingNotification, 'createdAt'>): Promise<void> {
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
  // A friend's action changed a list on the server: Today reads it again.
  if (notice.type.startsWith('friend_')) { tellListsChanged(); }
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
    err => reportHandledError('[friendNotices] mailbox failed', err),
  );
}

/** A push while the app is closed or in the background. Others are ignored. */
export async function handleNoticePush(data: Record<string, unknown> | undefined): Promise<void> {
  const { noticeId, uid, title, body, ...rest } = (data ?? {}) as Record<string, string>;
  // The phone may be signed in to another account by now.
  if (!noticeId || !uid || getAuth().currentUser?.uid !== uid) { return; }
  await showNotice({ id: noticeId, type: rest.type ?? '', title, body, data: rest });
  await deleteDoc(doc(itemsRef(uid), noticeId));
}
