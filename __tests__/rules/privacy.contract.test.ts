/**
 * KAN-650: a user's data is theirs. Asked as another signed-in account, and as
 * the owner, against `firestore.rules` and `storage.rules` on the emulators.
 *
 * Needs them: `npm run test:rules`. Skipped without.
 */
import { request } from 'http';

const store = process.env.FIRESTORE_EMULATOR_HOST;
const pictures = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
if (!(store && pictures) && process.env.REQUIRE_FIRESTORE_EMULATOR) { throw new Error('No emulators to test the rules on'); }

// Its own project: the other rules test empties the shared one between cases.
const PROJECT = 'demo-privacy';
const ROOT = `/v1/projects/${PROJECT}/databases/(default)/documents`;
const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const tokenFor = (uid: string) => `${base64({ alg: 'none', typ: 'JWT' })}.${base64({
  sub: uid, user_id: uid, aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, iat: 0, exp: 4102444800,
})}.`;

function call(host: string, method: string, path: string, body: string | null, headers: Record<string, string>): Promise<number> {
  const [hostname, port] = host.split(':');
  return new Promise((resolve, reject) => {
    const req = request({ hostname, port, method, path, headers }, res => {
      res.resume();
      res.on('end', () => resolve(res.statusCode!));
    });
    req.on('error', reject);
    req.end(body ?? undefined);
  });
}
const firestore = (as: string, method: string, path: string, body?: object) =>
  call(store!, method, encodeURI(`${ROOT}${path}`), body ? JSON.stringify(body) : null, {
    authorization: `Bearer ${as === 'server' ? 'owner' : tokenFor(as)}`, 'content-type': 'application/json',
  });
const text = (fields: Record<string, string>) => ({
  fields: Object.fromEntries(Object.entries(fields).map(([key, stringValue]) => [key, { stringValue }])),
});

(store && pictures ? describe : describe.skip)('what one account can reach of another', () => {
  jest.setTimeout(10_000);

  /** Everything the server or the owner keeps under one account. */
  const OWN = [
    '/users/ana', '/users/ana/friends/bob', '/users/ana/requests/invite_bob', '/users/ana/blocks/eve',
    '/users/ana/achievements/a', '/users/ana/following/bob', '/users/ana/followers/bob', '/users/ana/inbox/bob',
    '/users/ana/tasks/t', '/sharedTasks/ana/incoming/s', '/pendingNotifications/ana/items/n',
  ];
  /** Only the server knows these. */
  const SERVER = ['/shares/ana_t', '/reports/bob_picture_ana', '/_migrations/friends', '/userDiscovery/hash'];

  beforeAll(async () => {
    for (const path of [...OWN, ...SERVER, '/usernames/ana_silva']) {
      expect(await firestore('server', 'PATCH', path, text({ uid: 'ana', email: 'ana@mail.test' }))).toBe(200);
    }
  });

  it.each(OWN)('%s is read by its owner and by nobody else', async path => {
    expect(await firestore('ana', 'GET', path)).toBe(200);
    // bob is a friend: that opens nothing either.
    expect(await firestore('bob', 'GET', path)).toBe(403);
    expect(await firestore('bob', 'PATCH', path, text({ email: 'x' }))).toBe(403);
    expect(await firestore('bob', 'DELETE', path)).toBe(403);
  });

  it.each(SERVER)('%s is the server\'s', async path => {
    expect(await firestore('ana', 'GET', path)).toBe(403);
    expect(await firestore('ana', 'PATCH', path, text({ email: 'x' }))).toBe(403);
  });

  it.each(['/users', '/usernames', '/shares', '/reports', '/users/ana/friends'])('nobody can list %s', async path => {
    expect(await firestore('bob', 'GET', path)).toBe(403);
  });

  it('a challenge is read by those in it, listed only as one\'s own, and written by nobody (KAN-651)', async () => {
    const challenge = { fields: { members: { arrayValue: { values: [{ stringValue: 'ana' }] } } } };
    expect(await firestore('server', 'PATCH', '/challenges/c', challenge)).toBe(200);
    expect(await firestore('server', 'PATCH', '/challenges/old', text({ createdBy: 'ana' }))).toBe(200);
    const mine = (uid: string) => ({ structuredQuery: {
      from: [{ collectionId: 'challenges' }],
      where: { fieldFilter: { field: { fieldPath: 'members' }, op: 'ARRAY_CONTAINS', value: { stringValue: uid } } },
    } });

    expect(await firestore('ana', 'GET', '/challenges/c')).toBe(200);
    expect(await firestore('bob', 'GET', '/challenges/c')).toBe(403);
    expect(await firestore('ana', 'GET', '/challenges/old')).toBe(403);
    expect(await firestore('ana', 'POST', ':runQuery', mine('ana'))).toBe(200);
    expect(await firestore('bob', 'POST', ':runQuery', mine('ana'))).toBe(403);
    expect(await firestore('ana', 'PATCH', '/challenges/c', challenge)).toBe(403);
    expect(await firestore('ana', 'PATCH', '/challenges/new', challenge)).toBe(403);
    expect(await firestore('ana', 'DELETE', '/challenges/c')).toBe(403);
  });

  it('nobody can search users by a field', async () => {
    const query = { structuredQuery: {
      from: [{ collectionId: 'users' }],
      where: { fieldFilter: { field: { fieldPath: 'email' }, op: 'EQUAL', value: { stringValue: 'ana@mail.test' } } },
    } };
    expect(await firestore('bob', 'POST', ':runQuery', query)).toBe(403);
  });

  it('a username can still be checked before taking it', async () => {
    expect(await firestore('bob', 'GET', '/usernames/ana_silva')).toBe(200);
  });

  it.each([
    '/users/ana/friends/eve', '/users/ana/requests/invite_eve', '/users/ana/blocks/bob', '/users/ana/followers/eve',
  ])('not even the owner adds %s', async path => {
    expect(await firestore('ana', 'PATCH', path, text({ username: 'eve' }))).toBe(403);
  });

  it('the picture friends see is the server\'s to set', async () => {
    expect(await firestore('ana', 'PATCH', '/users/ana?updateMask.fieldPaths=photoURL', text({ photoURL: 'https://x' }))).toBe(403);
    expect(await firestore('ana', 'PATCH', '/users/ana?updateMask.fieldPaths=email', text({ email: 'new' }))).toBe(200);
  });

  it('a phone says what it speaks, and nothing else, with its token', async () => {
    const token = (fields: object) => firestore('ana', 'PATCH', '/users/ana/tokens/p', {
      fields: { createdAt: { timestampValue: '2026-12-25T00:00:00Z' }, ...fields },
    });
    expect(await token({ lang: { stringValue: 'pt-PT' } })).toBe(200);
    // Versions before 0.26 send no language.
    expect(await token({})).toBe(200);
    expect(await token({ lang: { stringValue: 'xx' } })).toBe(403);
  });

  describe('pictures', () => {
    const object = (name: string) => `/v0/b/${PROJECT}.appspot.com/o/${encodeURIComponent(name)}`;
    // As the Firebase SDK sends it: what the file is, then the file.
    const upload = (as: string, name: string, type = 'image/jpeg', size = 1000) => call(
      pictures!, 'POST', `/v0/b/${PROJECT}.appspot.com/o?name=${encodeURIComponent(name)}`,
      ['--B', 'Content-Type: application/json', '', JSON.stringify({ name, contentType: type }),
        '--B', `Content-Type: ${type}`, '', 'x'.repeat(size), '--B--'].join('\r\n'),
      {
        authorization: `Firebase ${tokenFor(as)}`,
        'content-type': 'multipart/related; boundary=B',
        'x-goog-upload-protocol': 'multipart',
      },
    );
    const get = (as: string | null, name: string) =>
      call(pictures!, 'GET', object(name), null, as ? { authorization: `Bearer ${tokenFor(as)}` } : {});

    it('are written by their owner and read by anyone signed in', async () => {
      expect(await upload('ana', 'profilePictures/ana/one.jpg')).toBe(200);
      expect(await get('bob', 'profilePictures/ana/one.jpg')).toBe(200);
      expect(await get(null, 'profilePictures/ana/one.jpg')).toBe(403);
    });

    it.each([
      ['someone else\'s', 'bob', 'profilePictures/ana/two.jpg', 'image/jpeg', 1000],
      ['another place', 'ana', 'other/ana/two.jpg', 'image/jpeg', 1000],
      ['another name', 'ana', 'profilePictures/ana/two.html', 'image/jpeg', 1000],
      ['another type', 'ana', 'profilePictures/ana/two.jpg', 'text/html', 1000],
      ['a large file', 'ana', 'profilePictures/ana/two.jpg', 'image/jpeg', 201 * 1024],
    ])('refuse %s', async (_name, as, name, type, size) => {
      expect(await upload(as, name, type, size)).toBe(403);
    });
  });

  /** KAN-685. */
  describe('a surprise painting', () => {
    const file = (name: string) => `/v0/b/${PROJECT}.appspot.com/o/${encodeURIComponent(name)}`;
    const ask = (as: string | null, name: string, method = 'GET') =>
      call(pictures!, method, file(name), null, as ? { authorization: `Bearer ${tokenFor(as)}` } : {});
    const put = (as: string, name: string) => call(
      pictures!, 'POST', `/v0/b/${PROJECT}.appspot.com/o?name=${encodeURIComponent(name)}`,
      ['--B', 'Content-Type: application/json', '', JSON.stringify({ name, contentType: 'image/jpeg' }),
        '--B', 'Content-Type: image/jpeg', '', 'picture', '--B--'].join('\r\n'),
      {
        authorization: as === 'server' ? 'Bearer owner' : `Firebase ${tokenFor(as)}`,
        'content-type': 'multipart/related; boundary=B', 'x-goog-upload-protocol': 'multipart',
      },
    );

    beforeAll(async () => {
      const who = (status: string) => ({ mapValue: text({ status }) });
      const painting = { fields: {
        members: { arrayValue: { values: ['ana', 'bob', 'rui'].map(stringValue => ({ stringValue })) } },
        participants: { mapValue: { fields: { ana: who('accepted'), bob: who('accepted'), rui: who('pending') } } },
      } };
      // The storage rules read the project the emulators were started for.
      for (const project of [PROJECT, 'demo-brush']) {
        expect(await call(store!, 'PATCH', `/v1/projects/${project}/databases/(default)/documents/challenges/paint1`,
          JSON.stringify(painting), { authorization: 'Bearer owner', 'content-type': 'application/json' })).toBe(200);
      }
      expect(await firestore('server', 'PATCH', '/challenges/paint1/secret/idea', text({ createdBy: 'ana', idea: 'x' }))).toBe(200);
      for (const name of ['paintings/paint1.jpg', 'paintings/nobody.jpg', 'readyPictures/r1.jpg']) {
        expect(await put('server', name)).toBe(200);
      }
    });

    it('its idea is read by whoever picked it, and by no friend', async () => {
      expect(await firestore('ana', 'GET', '/challenges/paint1/secret/idea')).toBe(200);
      for (const uid of ['bob', 'rui', 'eve']) { expect(await firestore(uid, 'GET', '/challenges/paint1/secret/idea')).toBe(403); }
      expect(await firestore('bob', 'GET', '/challenges/paint1/secret')).toBe(403);
      expect(await firestore('ana', 'PATCH', '/challenges/paint1/secret/idea', text({ createdBy: 'ana' }))).toBe(403);
    });

    it('its picture is read by those who said yes, and by nobody else', async () => {
      for (const uid of ['ana', 'bob']) { expect(await ask(uid, 'paintings/paint1.jpg')).toBe(200); }
      for (const uid of ['rui', 'eve', null]) { expect(await ask(uid, 'paintings/paint1.jpg')).toBe(403); }
      // One with no challenge behind it, and the shared set.
      expect(await ask('ana', 'paintings/nobody.jpg')).toBe(403);
      expect(await ask('ana', 'readyPictures/r1.jpg')).toBe(403);
    });

    it('is written and deleted by the server only', async () => {
      expect(await put('ana', 'paintings/paint1.jpg')).toBe(403);
      expect(await ask('ana', 'paintings/paint1.jpg', 'DELETE')).toBe(403);
    });

    it.each(['/paintingDays/2027-01-02', '/paintingTurns/ana'])('%s is the server\'s', async path => {
      expect(await firestore('server', 'PATCH', path, text({ used: '1' }))).toBe(200);
      expect(await firestore('ana', 'GET', path)).toBe(403);
      expect(await firestore('ana', 'PATCH', path, text({ used: '0' }))).toBe(403);
    });
  });
});
