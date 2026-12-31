import type { DocumentData, Firestore } from 'firebase-admin/firestore';

/** Only real calendar dates can become document IDs. Never infer the phone's day from UTC. */
function day(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) { return null; }
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

function completionMs(task: DocumentData): number | undefined {
  return typeof task.completedAt?.toMillis === 'function' ? task.completedAt.toMillis() : undefined;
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
  if (after && before && before.done === after.done && before.completedDay === after.completedDay
    && before.completedDayAtMs === after.completedDayAtMs && before.countedOn === after.countedOn
    && completionMs(before) === completionMs(after)) { return; }
  // Old clients supply neither a local day nor an explicit null on undo.
  if (before?.completedDay === undefined && after?.completedDay === undefined) { return; }

  const user = db.collection('users').doc(uid);
  const claim = user.collection('brushDayClaims').doc(taskId);
  const days = user.collection('brushDays');
  await db.runTransaction(async tx => {
    const current = await tx.get(user.collection('tasks').doc(taskId));
    const task = current.data() ?? (after ? undefined : before);
    if (!task || task.kind === 'keepsake' || typeof task.done !== 'boolean') { return; }
    // Older phones overwrite completedAt but preserve the newer phone's day.
    const bound = Number.isSafeInteger(task.completedDayAtMs) && completionMs(task) === task.completedDayAtMs;
    const next = task.done && bound ? day(task.completedDay) : null;
    const marker = day(task.countedOn);
    const legacyBrush = task.done && !next;
    if (legacyBrush && !marker) { return; }

    // Account deletion can outlive the task. Never recreate its counts or claims.
    const [account, record] = await Promise.all([tx.get(user), tx.get(claim)]);
    if (!account.exists) { return; }
    if (!record.exists && !task.done && task.completedDay !== null) { return; }
    // A legacy brush already incremented its day. Leave that count alone until
    // a new phone undoes it. Remember the consumed marker across retries.
    const consumed = day(record.get('consumedCountedOn'));
    const unclaimed = !legacyBrush && marker !== consumed ? marker : null;
    const previous = day(record.get('date')) ?? unclaimed;
    if (previous === next) {
      // A removed marker can be written again, even on the same calendar day.
      if (consumed && marker !== consumed) { tx.set(claim, { date: next }); }
      return;
    }

    const changes: [string, number][] = [];
    if (previous) { changes.push([previous, -1]); }
    if (next) { changes.push([next, 1]); }
    const totals = await tx.getAll(...changes.map(([date]) => days.doc(date)));
    changes.forEach(([date, delta], i) => {
      const count = totals[i].get('count');
      const held = Number.isSafeInteger(count) && count > 0 ? count : 0;
      tx.set(days.doc(date), { date, count: Math.max(0, held + delta) }, { merge: true });
    });
    const consumedCountedOn = legacyBrush ? null : marker;
    tx.set(claim, consumedCountedOn ? { date: next, consumedCountedOn } : { date: next });
  });
}
