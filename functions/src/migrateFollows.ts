/**
 * migrateFollows.ts — KAN-650: follows become friends, once.
 *
 * Two people who follow each other become friends; a one-way follow becomes a
 * waiting invite; a task still waiting in the old inbox becomes a request. It
 * runs when `_migrations/friends` is created in the console, writes its counts
 * there, tells nobody, and can run again: it only adds what is missing.
 */
import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';

type Firestore = admin.firestore.Firestore;

export async function migrateFollows(db: Firestore = admin.firestore()) {
  const [follows, incoming, users] = await Promise.all([
    db.collectionGroup('following').get(),
    // Not filtered here: a filter across users needs an index of its own.
    db.collectionGroup('incoming').get(),
    db.collection('users').select('username').get(),
  ]);
  const usernames = new Map(users.docs
    .filter(user => typeof user.data().username === 'string')
    .map(user => [user.id, user.data().username as string]));
  const pairs = new Set(follows.docs.map(follow => `${follow.ref.parent.parent!.id}/${follow.id}`));
  const counts = { friends: 0, invites: 0, tasks: 0 };

  // Fails when the document is there already, so a second run changes nothing.
  const add = async (path: string, data: object, kind: keyof typeof counts) => {
    try {
      await db.doc(path).create(data);
      counts[kind] += 1;
    } catch (err) {
      if ((err as { code?: number }).code !== 6) { throw err; }
    }
  };

  for (const pair of pairs) {
    const [from, to] = pair.split('/');
    if (from === to || !usernames.has(from) || !usernames.has(to)) { continue; }
    if (pairs.has(`${to}/${from}`)) {
      // The other direction of the pair writes the other side.
      await add(`users/${from}/friends/${to}`, {
        username: usernames.get(to), photoURL: null, since: FieldValue.serverTimestamp(),
      }, 'friends');
    } else {
      await add(`users/${to}/requests/invite_${from}`, {
        type: 'invite', from, username: usernames.get(from), photoURL: null, createdAt: FieldValue.serverTimestamp(),
      }, 'invites');
    }
  }

  for (const sent of incoming.docs) {
    const to = sent.ref.parent.parent!.id;
    const { sentBy, title, category, poi, sentAt, status } = sent.data();
    if (status !== 'pending' || !usernames.has(sentBy) || !usernames.has(to)) { continue; }
    await add(`users/${to}/requests/task_${sentBy}_${sent.id}`, {
      type: 'task', from: sentBy, username: usernames.get(sentBy), photoURL: null, taskId: sent.id,
      task: { title, category, ...(poi ? { poi } : {}) }, createdAt: sentAt ?? FieldValue.serverTimestamp(),
    }, 'tasks');
  }
  return counts;
}

export const onMigrationAsked = onDocumentCreated(
  { document: '_migrations/friends', retry: true, timeoutSeconds: 300 },
  async event => { await event.data?.ref.update({ ...(await migrateFollows()), doneAt: FieldValue.serverTimestamp() }); },
);
