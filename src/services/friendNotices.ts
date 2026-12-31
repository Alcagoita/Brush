/**
 * friendNotices.ts — KAN-650: what the server leaves for this phone.
 *
 * A notice waits in `pendingNotifications/{uid}/items` until the phone shows it
 * and deletes it. A push only wakes a closed app: what is shown is what waits in
 * the mailbox by then, so a late push never shows a notice again.
 */
import { AppState } from 'react-native';
import notifee, { AndroidImportance } from '@notifee/react-native';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { collection, deleteDoc, doc, getDocFromServer, getFirestore, onSnapshot } from '@react-native-firebase/firestore';
import type { PendingNotification } from '../types';
import { reportHandledError } from './crashlytics';
import { isListOpen, readSharedTask } from './sharedTasks';
import { tellListsChanged } from './taskMutationSignal';

const CHANNEL = 'social';
/** Something was added to a shared list (KAN-711). */
const ADDED = 'friend_list_added';

// Screens a notice may open. Anything else opens Notifications, so stored data
// can't take the user somewhere unexpected.
const SCREENS = ['SharedTaskInbox', 'ChallengeDetail', 'PublicProfile', 'SocialHub', 'Today', 'TaskList'];

const itemsRef = (uid: string) => collection(getFirestore(), 'pendingNotifications', uid, 'items');

export async function showNotice(notice: Omit<PendingNotification, 'createdAt'>): Promise<void> {
  // A friend's action changed a list on the server: Today reads it again,
  // whether or not the notice can be shown. One that names its task is read alone (`settle`).
  if (/^(friend|challenge)_/.test(notice.type) && !notice.data?.taskId) { tellListsChanged(); }
  // Added to the list on screen: it shows there.
  if (notice.type === ADDED && AppState.currentState === 'active' && isListOpen(notice.data?.taskId)) { return; }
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

/**
 * Shown, so it goes from the mailbox. Only then is its task read: a change that
 * comes later leaves a new notice, so none is missed.
 */
async function settle(uid: string, notice: Pick<PendingNotification, 'type' | 'data'>, ref: Parameters<typeof deleteDoc>[0]): Promise<void> {
  await deleteDoc(ref);
  // What was added had its own notice already.
  if (notice.data?.taskId && notice.type !== ADDED) { await readSharedTask(uid, notice.data.taskId); }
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
        const notice = { ...(change.doc.data() as Omit<PendingNotification, 'id'>), id: change.doc.id };
        onNotice(notice)
          .then(() => settle(uid, notice, change.doc.ref))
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
  const notice = { ...(waiting.data() as Omit<PendingNotification, 'id'>), id: noticeId };
  await showNotice(notice);
  await settle(uid, notice, waiting.ref);
}
