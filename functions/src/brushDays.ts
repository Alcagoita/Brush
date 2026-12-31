import type { DocumentData, Firestore } from 'firebase-admin/firestore';

/** Only real calendar dates can become document IDs. Never infer the phone's day from UTC. */
function day(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) { return null; }
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

/**
 * KAN-632: one contribution per task. The event wakes the transaction, but
 * the current task decides. Only a deletion can tell us its final state when
 * the task is gone. A delayed update must never resurrect a deleted brush.
 */
export async function syncBrushDay(
  db: Firestore, uid: string, taskId: string,
  before: DocumentData | undefined, after: DocumentData | undefined,
): Promise<void> {
  if (after && before?.done === after.done && before?.completedDay === after.completedDay) { return; }
  // Old clients supply neither a local day nor an explicit null on undo.
  if (before?.completedDay === undefined && after?.completedDay === undefined) { return; }

  const user = db.collection('users').doc(uid);
  const claim = user.collection('brushDayClaims').doc(taskId);
  const days = user.collection('brushDays');
  await db.runTransaction(async tx => {
    const current = await tx.get(user.collection('tasks').doc(taskId));
    const task = current.data() ?? (after ? undefined : before);
    if (!task || task.kind === 'keepsake' || typeof task.done !== 'boolean') { return; }
    const next = task.done ? day(task.completedDay) : null;
    if (task.done && (!next || typeof task.completedAt?.toMillis !== 'function')) { return; }

    const record = await tx.get(claim);
    // An updated phone can undo an older app's brush. Once adopted, even a
    // null claim takes precedence over that old marker, which the app leaves alone.
    const previous = record.exists ? day(record.get('date')) : day(task.countedOn);
    if (!record.exists && !task.done && task.completedDay !== null) { return; }
    if (previous === next) { return; }

    const changes: [string, number][] = [];
    if (previous) { changes.push([previous, -1]); }
    if (next) { changes.push([next, 1]); }
    const totals = await tx.getAll(...changes.map(([date]) => days.doc(date)));
    changes.forEach(([date, delta], i) => {
      const count = totals[i].get('count');
      const held = Number.isSafeInteger(count) && count > 0 ? count : 0;
      tx.set(days.doc(date), { date, count: Math.max(0, held + delta) }, { merge: true });
    });
    tx.set(claim, { date: next });
  });
}
