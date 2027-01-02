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
import { insideSentence } from '../../src/utils/insideSentence';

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

/**
 * KAN-711: a pharmacy task a friend sends. Its title and things would show on a
 * locked phone (owner, 2026-12-31), so neither is in the notice.
 */
export const PHARMACY_SENT_WORDS: Record<Lang, (name: string, hasList: boolean) => { title: string; body: string }> = {
  en: (name, hasList) => ({ title: `@${name} shared a Pharmacy task with you`, body: hasList ? 'It has a list.' : '' }),
  'pt-PT': (name, hasList) => ({ title: `@${name} partilhou contigo uma tarefa de Farmácia`, body: hasList ? 'Tem uma lista.' : '' }),
};

export type ChallengeNoticeKind =
  | 'challenge_invite'
  | 'challenge_joined'
  | 'challenge_started'
  | 'challenge_won'
  | 'challenge_lost'
  | 'challenge_tied'
  | 'challenge_tie'
  | 'challenge_no_winner'
  | 'challenge_not_started'
  | 'challenge_cancelled'
  | PaintingNoticeKind;

/** A surprise painting (KAN-685) says all of its own, and only these. */
type PaintingNoticeKind = 'challenge_finished' | 'challenge_no_picture';

/** The number to reach, or the last day. */
type Kind = { type: string; goalCount?: number; until?: string };
/** `who` is one or more @usernames; `n` the number, or none when it ends on a `day`. */
type ChallengeWords = (who: string, n: number | undefined, day: string) => { title: string; body: string };

export const CHALLENGE_WORDS: Record<Lang, Record<Exclude<ChallengeNoticeKind, PaintingNoticeKind>, ChallengeWords>> = {
  en: {
    challenge_invite:      (who, n, day) => ({
      title: `${who} has a challenge for you`,
      body:  n ? `First to brush ${n} tasks wins. Up for it?` : `Whoever brushes the most by the end of ${day} wins. Up for it?`,
    }),
    challenge_joined:      who => ({ title: `${who} is in`, body: 'The challenge has started.' }),
    challenge_started:     (_who, n, day) => ({
      title: 'The challenge has started',
      body:  n ? `First to brush ${n} tasks wins.` : `Whoever brushes the most by the end of ${day} wins.`,
    }),
    challenge_won:         (_who, n) => ({ title: n ? `You got to ${n} first` : 'You brushed the most', body: 'The challenge is yours.' }),
    challenge_lost:        (who, n) => ({ title: n ? `${who} got to ${n} first` : `${who} brushed the most`, body: 'That’s the challenge done.' }),
    challenge_tied:        who => ({ title: `You tied with ${who}`, body: 'Nobody wins this one.' }),
    challenge_tie:         who => ({ title: `${who} tied`, body: 'Nobody wins this one.' }),
    challenge_no_winner:   () => ({ title: 'The challenge has ended', body: 'Nobody wins this one.' }),
    challenge_not_started: () => ({ title: 'Your challenge didn’t start', body: 'It needs at least two people.' }),
    challenge_cancelled:   who => ({ title: `${who} cancelled the challenge`, body: 'What you brushed stays brushed.' }),
  },
  'pt-PT': {
    challenge_invite:      (who, n, day) => ({
      title: `${who} tem um desafio para ti`,
      body:  n ? `Ganha quem chegar primeiro às ${n} tarefas. Alinhas?` : `Ganha quem tratar de mais tarefas até ao fim do dia ${day}. Alinhas?`,
    }),
    challenge_joined:      who => ({ title: `${who} alinha`, body: 'O desafio já começou.' }),
    challenge_started:     (_who, n, day) => ({
      title: 'O desafio já começou',
      body:  n ? `Ganha quem chegar primeiro às ${n} tarefas.` : `Ganha quem tratar de mais tarefas até ao fim do dia ${day}.`,
    }),
    challenge_won:         (_who, n) => ({ title: n ? `Chegaste primeiro às ${n} tarefas` : 'Trataste de mais tarefas', body: 'O desafio é teu.' }),
    challenge_lost:        (who, n) => ({ title: n ? `${who} chegou primeiro às ${n} tarefas` : `${who} tratou de mais tarefas`, body: 'E assim acaba o desafio.' }),
    challenge_tied:        who => ({ title: `Empataste com ${who}`, body: 'Desta vez, ninguém ganha.' }),
    challenge_tie:         who => ({ title: `${who} empataram`, body: 'Desta vez, ninguém ganha.' }),
    challenge_no_winner:   () => ({ title: 'O desafio terminou', body: 'Desta vez, ninguém ganha.' }),
    challenge_not_started: () => ({ title: 'O teu desafio não começou', body: 'São precisas pelo menos duas pessoas.' }),
    challenge_cancelled:   who => ({ title: `${who} cancelou o desafio`, body: 'O que já trataste continua tratado.' }),
  },
};

/** Never what it is, how many are left, or a push to brush more: it is no race (KAN-685). */
export const PAINTING_WORDS: Record<Lang, Partial<Record<ChallengeNoticeKind, (who: string) => { title: string; body: string }>>> = {
  en: {
    challenge_invite:      who => ({ title: `${who} has a surprise painting for you`, body: 'Each task any of you brushes shows a bit more. Can you guess what it is?' }),
    challenge_joined:      who => ({ title: `${who} is in`, body: 'Your painting has started.' }),
    challenge_finished:    () => ({ title: 'Your painting is finished', body: 'Come and see the whole picture. I’ll keep it for 7 days.' }),
    challenge_cancelled:   who => ({ title: `${who} cancelled the painting`, body: 'What you brushed stays brushed.' }),
    challenge_not_started: () => ({ title: 'Your painting didn’t start', body: 'It needs at least two people.' }),
    challenge_no_picture:  () => ({ title: 'I couldn’t make the picture', body: 'So the painting ends here. What you brushed stays brushed.' }),
  },
  'pt-PT': {
    challenge_invite:      who => ({ title: `${who} tem uma pintura surpresa para ti`, body: 'Cada pincelada mostra mais um bocado. Consegues adivinhar o que é?' }),
    challenge_joined:      who => ({ title: `${who} alinha`, body: 'A vossa pintura já começou.' }),
    challenge_finished:    () => ({ title: 'A vossa pintura está pronta', body: 'Vem ver a imagem completa. Fica disponível durante 7 dias.' }),
    challenge_cancelled:   who => ({ title: `${who} cancelou a pintura`, body: 'O que já trataste continua tratado.' }),
    challenge_not_started: () => ({ title: 'A tua pintura ainda não começou', body: 'São precisas pelo menos duas pessoas.' }),
    challenge_no_picture:  () => ({ title: 'Não consegui fazer a imagem', body: 'Por isso a pintura acaba aqui. O que já trataste continua tratado.' }),
  },
};

const COUNTS: Record<Lang, string[]> = {
  en: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
  'pt-PT': ['uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'],
};

/** KAN-711: "Butter, bread and two more", first word as written on a line of its own. */
export const LIST_ADDED_WORDS: Record<Lang, { title: (name: string) => string; body: (things: string[]) => string }> = {
  en: {
    title: name => `@${name} added to your shared list`,
    body:  things => sayThings(things, 'and', n => `${COUNTS.en[n - 1] ?? n} more`),
  },
  'pt-PT': {
    title: name => `@${name} acrescentou algo à vossa lista`,
    body:  things => sayThings(things, 'e', n => `mais ${COUNTS['pt-PT'][n - 1] ?? n} ${n === 1 ? 'coisa' : 'coisas'}`),
  },
};

function sayThings([first, second, ...more]: string[], and: string, others: (n: number) => string): string {
  if (!first) { return ''; }
  const start = first[0].toUpperCase() + first.slice(1);
  if (!second) { return start; }
  return more.length > 0
    ? `${start}, ${insideSentence(second)} ${and} ${others(more.length)}`
    : `${start} ${and} ${insideSentence(second)}`;
}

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
 * it is open, that its lists changed. With `taskId` it reads only that task (KAN-711).
 */
export function prepareNotice(
  db: Firestore,
  to: string,
  kind: NoticeKind,
  id: string,
  name: string,
  task = '',
  taskId?: string,
): Promise<(tx: admin.firestore.Transaction) => void> {
  return prepare(db, to, id, lang => NOTICE_WORDS[lang][kind](name, task), { type: kind, screen: SCREEN[kind], ...(taskId ? { taskId } : {}) });
}

/** A pharmacy task sent to a friend: says only that, and whether it has a list. */
export function preparePharmacySent(
  db: Firestore, to: string, id: string, name: string, hasList: boolean,
): Promise<(tx: admin.firestore.Transaction) => void> {
  return prepare(db, to, id, lang => PHARMACY_SENT_WORDS[lang](name, hasList), { type: 'friend_task', screen: SCREEN.friend_task });
}

/** Things added to a shared list (KAN-711). A tap opens the list. */
export function prepareListAdded(
  db: Firestore,
  to: string,
  { id, taskId, name, things, title }: { id: string; taskId: string; name: string; things: string[]; title: string },
): Promise<(tx: admin.firestore.Transaction) => void> {
  const say = (lang: Lang) => {
    const { title: head, body } = LIST_ADDED_WORDS[lang];
    return { title: head(name), body: [body(things), title].filter(Boolean).join(' · ') };
  };
  return prepare(db, to, id, say, { type: 'friend_list_added', screen: 'TaskList', taskId });
}

/** The same for a challenge. `names` are the usernames it speaks of. */
export function prepareChallengeNotice(
  db: Firestore,
  to: string,
  kind: ChallengeNoticeKind,
  id: string,
  challengeId: string,
  { type, goalCount, until }: Kind,
  names: string[],
): Promise<(tx: admin.firestore.Transaction) => void> {
  const say = (lang: Lang) => {
    const locale = lang === 'en' ? 'en-GB' : lang;
    const handles = names.map(name => `@${name}`);
    const last = handles.slice(-2).join(lang === 'en' ? ' and ' : ' e ');
    const who = [...handles.slice(0, -2), last].join(', ');
    const day = until
      ? new Date(`${until}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' })
      : '';
    const painting = type === 'painting' ? PAINTING_WORDS[lang][kind]?.(who) : undefined;
    return painting ?? CHALLENGE_WORDS[lang][kind as keyof typeof CHALLENGE_WORDS.en]?.(who, goalCount, day) ?? { title: '', body: '' };
  };
  return prepare(db, to, id, say, {
    type: kind, challengeId, screen: kind === 'challenge_invite' ? 'SharedTaskInbox' : 'ChallengeDetail',
  });
}

async function prepare(
  db: Firestore,
  to: string,
  id: string,
  say: (lang: Lang) => { title: string; body: string },
  data: { type: string } & Record<string, string>,
): Promise<(tx: admin.firestore.Transaction) => void> {
  const [prefs, lang] = await Promise.all([
    db.doc(`users/${to}/userPreferences/prefs`).get(),
    languageOf(db, to),
  ]);
  const notice = {
    type: data.type,
    ...say(lang),
    ...(prefs.data()?.sharedTasks === false ? { silent: true } : {}),
    data,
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

/**
 * KAN-711: one shared task changed. The phone reads that one again and nothing
 * else. Many changes while the phone is away leave one notice.
 */
export function tellTaskChanged(tx: admin.firestore.Transaction, db: Firestore, to: string, taskId: string): void {
  tx.set(noticeRef(db, to, `changed_${taskId}`), {
    type: 'friend_lists', title: '', body: '', silent: true,
    data: { type: 'friend_lists', taskId },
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
  if (!notice || notice.silent || !/^(friend|challenge)_/.test(String(notice.type))) { return; }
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
