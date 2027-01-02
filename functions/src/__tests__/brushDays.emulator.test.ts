import * as admin from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { syncBrushDay } from '../brushDays';

const live = !!process.env.FIRESTORE_EMULATOR_HOST;
if (!live && process.env.REQUIRE_FIRESTORE_EMULATOR) { throw new Error('No Firestore emulator.'); }

(live ? describe : describe.skip)('two phones on the same account', () => {
  const apps: admin.app.App[] = [];
  beforeAll(() => {
    for (const name of ['phone-a', 'phone-b', 'server']) {
      apps.push(admin.initializeApp({ projectId: 'demo-brush-days' }, name));
    }
  });
  afterAll(async () => { await Promise.all(apps.map(app => app.delete())); });

  it.each([0, 1])('counts once when phone %i reconnects first, then undoes once', async first => {
    const uid = `brush-${first}-${Date.now()}`;
    const path = `users/${uid}/tasks/milk`;
    const db = apps[2].firestore();
    const phones = [apps[first].firestore().doc(path), apps[1 - first].firestore().doc(path)];
    const count = async (date: string) => (await db.doc(`users/${uid}/brushDays/${date}`).get()).get('count') ?? 0;
    const days = ['2026-12-30', '2026-12-31'];
    const brushes = days.map(completedDay => {
      const completedDayAtMs = Date.parse(completedDay);
      return { done: true, completedDay, completedDayAtMs, completedAt: Timestamp.fromMillis(completedDayAtMs) };
    });
    const open = { done: false };
    const undo = { done: false, completedDay: null };
    await db.doc(`users/${uid}`).set({});
    await db.doc(path).set(open);

    // Both phones queued a brush from the same open task. Deliver the jobs in reverse and in parallel.
    await phones[0].update(brushes[first]);
    await phones[1].update(brushes[1 - first]);
    const sync = (before: object, after: object) => syncBrushDay(db, uid, 'milk', before, after);
    await Promise.all([sync(open, brushes[1 - first]), sync(open, brushes[first])]);
    expect(await count(days[first])).toBe(0);
    expect(await count(days[1 - first])).toBe(1);

    for (const phone of phones) { await phone.update({ ...undo, completedAt: FieldValue.delete(), completedDayAtMs: FieldValue.delete() }); }
    await Promise.all(brushes.map(brush => sync(brush, undo)));
    await sync(open, brushes[first]);
    expect(await count(days[0])).toBe(0);
    expect(await count(days[1])).toBe(0);

    await phones[0].update(brushes[first]);
    await sync(undo, brushes[first]);
    await phones[1].update(brushes[1 - first]);
    await sync(brushes[first], brushes[1 - first]);
    await phones[0].delete();
    await syncBrushDay(db, uid, 'milk', brushes[1 - first], undefined);
    expect(await count(days[first])).toBe(0);
    expect(await count(days[1 - first])).toBe(1);
  }, 30000);
});
