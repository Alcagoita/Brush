/**
 * friendNotices.ts — KAN-650: what friends' actions tell the other phone.
 *
 * A notice is stored in `pendingNotifications/{uid}/items/{id}` in the same
 * transaction as the action it tells of, and stays there until the phone shows
 * it and deletes it. The push only wakes the phone: a lost one is made up on
 * the next open, when the app reads what is still stored.
 */
import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';

type Firestore = admin.firestore.Firestore;
type Lang = 'en' | 'pt-PT';

export type NoticeKind =
  | 'friend_invite'
  | 'friend_accepted'
  | 'friend_task'
  | 'friend_task_accepted'
  | 'friend_task_declined'
  | 'friend_task_brushed'
  | 'friend_task_taken_back';

/** `name` is the @username without the @; `task` is the task's title. */
type Words = (name: string, task: string) => { title: string; body: string };

export const NOTICE_WORDS: Record<Lang, Record<NoticeKind, Words>> = {
  en: {
    friend_invite:          name => ({ title: `@${name} wants to be your friend`, body: 'Answer whenever you like.' }),
    friend_accepted:        name => ({ title: `You and @${name} are friends`, body: '' }),
    friend_task:            (name, task) => ({ title: `@${name} sent you a task`, body: task }),
    friend_task_accepted:   (name, task) => ({ title: `@${name} said yes to your task`, body: task }),
    friend_task_declined:   (name, task) => ({ title: `@${name} left this one with you`, body: `${task} is still on your list.` }),
    friend_task_brushed:    (name, task) => ({ title: `@${name} brushed it away`, body: `${task} is off your list.` }),
    friend_task_taken_back: (name, task) => ({ title: `@${name} took a task back`, body: `${task} is off your list.` }),
  },
  'pt-PT': {
    friend_invite:          name => ({ title: `@${name} quer adicionar-te aos amigos`, body: 'Responde quando quiseres.' }),
    friend_accepted:        name => ({ title: `@${name} aceitou o teu convite`, body: '' }),
    friend_task:            (name, task) => ({ title: `@${name} enviou-te uma tarefa`, body: task }),
    friend_task_accepted:   (name, task) => ({ title: `@${name} aceitou a tua tarefa`, body: task }),
    friend_task_declined:   (name, task) => ({ title: `@${name} deixou esta contigo`, body: `${task} continua na tua lista.` }),
    friend_task_brushed:    (name, task) => ({ title: `@${name} já deu a pincelada`, body: `${task} já saiu da tua lista.` }),
    friend_task_taken_back: (name, task) => ({ title: `@${name} retirou uma tarefa`, body: `${task} já saiu da tua lista.` }),
  },
};

/** The screen a tap opens. The app keeps its own list of allowed ones. */
const SCREEN: Record<NoticeKind, string> = {
  friend_invite:          'SharedTaskInbox',
  friend_accepted:        'SocialHub',
  friend_task:            'SharedTaskInbox',
  friend_task_accepted:   'Today',
  friend_task_declined:   'Today',
  friend_task_brushed:    'Today',
  friend_task_taken_back: 'Today',
};

export function noticeRef(db: Firestore, uid: string, id: string) {
  return db.collection('pendingNotifications').doc(uid).collection('items').doc(id);
}

/**
 * The language chosen in Settings, or else the one the newest phone speaks:
 * someone who never chose has nothing saved but their phone's own answer.
 */
async function languageOf(db: Firestore, uid: string): Promise<Lang> {
  const user = db.collection('users').doc(uid);
  const chosen = (await user.get()).data()?.language;
  if (chosen === 'en' || chosen === 'pt-PT') { return chosen; }
  const phones = (await user.collection('tokens').get()).docs.map(phone => phone.data());
  phones.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  return phones[0]?.lang === 'pt-PT' ? 'pt-PT' : 'en';
}

/**
 * Reads what a notice needs and returns the write for it, so a transaction can
 * call this before its first write. With "From people" switched off the notice
 * is silent: nothing is shown or pushed, and the phone still learns, next time
 * it is open, that its lists changed.
 */
export async function prepareNotice(
  db: Firestore,
  to: string,
  kind: NoticeKind,
  id: string,
  name: string,
  task = '',
): Promise<(tx: admin.firestore.Transaction) => void> {
  const [prefs, lang] = await Promise.all([
    db.doc(`users/${to}/userPreferences/prefs`).get(),
    languageOf(db, to),
  ]);
  const notice = {
    type: kind,
    ...NOTICE_WORDS[lang][kind](name, task),
    ...(prefs.data()?.sharedTasks === false ? { silent: true } : {}),
    data: { type: kind, screen: SCREEN[kind] },
    createdAt: FieldValue.serverTimestamp(),
  };
  return tx => { tx.set(noticeRef(db, to, id), notice); };
}

/** The id of the quiet notice that takes back one already shown. */
export const undoneNoticeId = (shown: string) => `undone_${shown}`;

/**
 * For a change nobody is told of in words: the phone only reads its lists
 * again. `shown` names a notice that no longer holds, to be taken off the phone.
 */
export function tellQuietly(tx: admin.firestore.Transaction, db: Firestore, to: string, shown?: string): void {
  const ref = shown
    ? noticeRef(db, to, undoneNoticeId(shown))
    : db.collection('pendingNotifications').doc(to).collection('items').doc();
  tx.set(ref, {
    type: 'friend_lists', title: '', body: '', silent: true,
    data: shown ? { type: 'friend_lists', undoes: shown } : { type: 'friend_lists' },
    createdAt: FieldValue.serverTimestamp(),
  });
}

const GONE = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

/**
 * Wakes every phone of this user. Android gets data only, so the app shows the
 * notice itself, once, and deletes the stored copy; iOS shows the alert.
 */
export async function pushNotice(
  uid: string,
  id: string,
  db: Firestore = admin.firestore(),
  messaging: Pick<admin.messaging.Messaging, 'send'> = admin.messaging(),
): Promise<void> {
  const notice = (await noticeRef(db, uid, id).get()).data();
  // Already shown on the phone, or taken back.
  if (!notice || notice.silent || !String(notice.type).startsWith('friend_')) { return; }
  const { title, body } = notice as { title: string; body: string };
  const phones = await db.collection(`users/${uid}/tokens`).get();

  const sent = await Promise.allSettled(phones.docs.map(async phone => {
    try {
      await messaging.send({
        token: phone.id,
        data: { ...notice.data, noticeId: id, uid, title, body },
        android: { priority: 'high' },
        apns: {
          headers: { 'apns-collapse-id': id.slice(0, 64) },
          payload: { aps: { alert: { title, body }, sound: 'default' } },
        },
      });
    } catch (err) {
      if (!GONE.has((err as { code?: string }).code ?? '')) { throw err; }
      await phone.ref.delete();
    }
  }));
  // Run again by Firebase. A phone that already has it shows the same id once.
  const failed = sent.find(result => result.status === 'rejected') as PromiseRejectedResult | undefined;
  if (failed) { throw failed.reason; }
}

export const onFriendNotice = onDocumentCreated(
  { document: 'pendingNotifications/{uid}/items/{id}', retry: true, maxInstances: 10 },
  event => pushNotice(event.params.uid, event.params.id),
);
