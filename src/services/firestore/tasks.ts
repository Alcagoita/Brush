import {
  getFirestore,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  getDocsFromCache,
  getDocsFromServer,
  updateDoc,
  deleteDoc,
  deleteField,
  setDoc,
  writeBatch,
  query,
  where,
  orderBy,
  Timestamp,
  increment,
} from '@react-native-firebase/firestore';
import { getCurrentWeekBoundaries, localDateISO, todayISO } from '../../utils/date';
import type { PoiType, Task, User } from '../../types';
import { tasksRef, taskRef, userRef, learnedPlaceCountsRef, learnedPlaceCountRef, brushDayRef } from './refs';
import { mapSnapshotDocs } from './snapshot';
import type { LearnedPlace } from '../learnedPlaces';
import { markTasksDirty } from '../taskMutationSignal';

/** Firestore caps a single batch at 500 writes — chunk any bulk write to stay under it. */
const BATCH_LIMIT = 500;

/**
 * Shared chunk-and-commit helper for bulk writes (KAN-240 review — this
 * logic was previously duplicated across rolloverIncompleteTasks,
 * markAllPoiAlertsSeen, and backfillLearnedPlaceCounts). `writeItem` may be
 * async so callers can do a read-before-write per item (e.g. merging against
 * the latest value of a doc) without leaving the batch API.
 */
async function commitInChunks<T>(
  items: T[],
  writeItem: (batch: ReturnType<typeof writeBatch>, item: T) => void | Promise<void>,
): Promise<void> {
  const db = getFirestore();
  for (let i = 0; i < items.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const item of items.slice(i, i + BATCH_LIMIT)) {
      await writeItem(batch, item);
    }
    await batch.commit();
  }
}

/** Coerces a possibly-corrupted stored visitCount into a safe non-negative integer. */
function toSafeVisitCount(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function buildTaskDonePatch(
  done: boolean,
  completedPlace?: { placeId: string; name: string; poiType: string },
  completedTripId?: string,
) {
  const hasPlace = done && !!completedPlace;
  return {
    done,
    // KAN-580 review: removed on undo, never null — the rules take a timestamp
    // or no field, and refused every undo that wrote null.
    completedAt: done ? Timestamp.now() : deleteField(),
    completedPlaceId: hasPlace ? completedPlace!.placeId : deleteField(),
    completedPlaceName: hasPlace ? completedPlace!.name : deleteField(),
    completedPoiType: hasPlace ? completedPlace!.poiType : deleteField(),
    // KAN-304 — stamp the active trip id (groundwork; never surfaced yet).
    completedTripId: done && completedTripId ? completedTripId : deleteField(),
  };
}

/**
 * KAN-604: what a brush or an undo does to the day's brushed count. A task is
 * counted once, and says where (`countedOn`), so an undo takes from that day.
 */
function dayCountChange(
  done: boolean,
  task: Task | undefined,
  brushedOn: string,
): { patch: Record<string, unknown>; date: string; by: 1 | -1 } | null {
  const counted = task?.countedOn;
  if (done && !counted) {
    return { patch: { countedOn: brushedOn }, date: brushedOn, by: 1 };
  }
  if (!done && counted) {
    return { patch: { countedOn: deleteField() }, date: counted, by: -1 };
  }
  return null;
}

/**
 * KAN-604: a brushed task about to be deleted with its day or trip may never
 * have been counted (an older one, or brushed on the watch). Its day is added
 * in the same batch.
 */
export function countBeforeDelete(batch: ReturnType<typeof writeBatch>, uid: string, task: Task): void {
  if (!task.done || task.kind === 'keepsake' || task.countedOn || !task.completedAt) { return; }
  const date = localDateISO(task.completedAt.toDate());
  batch.set(brushDayRef(uid, date), { date, count: increment(1) }, { merge: true });
}

/**
 * Add a new task for the given user.
 * Returns the auto-generated Firestore document ID.
 */

/**
 * KAN-475 / KAN-477. Before the picker was keyed on catalog types, a task was
 * saved under Google's spelling (`hair_care`, `gas_station`, …). The offline
 * cache and the centre inventory only know our type, so those tasks found
 * nothing offline. Read them as our type; the stored document is left as it is.
 */
const LEGACY_TASK_POI: Record<string, PoiType> = {
  hair_care: 'hairdresser',
  gas_station: 'gas', post_office: 'post', coffee_shop: 'cafe', grocery_store: 'supermarket',
  fitness_center: 'gym', pub: 'bar', ice_cream_shop: 'ice_cream', beauty_salon: 'salon',
  bus_station: 'bus', doctor: 'clinic',
};

export function normalizeLegacyTaskPoi(task: Task): Task {
  const poi = task.poi && Object.prototype.hasOwnProperty.call(LEGACY_TASK_POI, task.poi)
    ? LEGACY_TASK_POI[task.poi]
    : undefined;
  return poi ? { ...task, poi } : task;
}

function mapTaskDocs(snap: Parameters<typeof mapSnapshotDocs>[0]): Task[] {
  return mapSnapshotDocs<Task>(snap).map(normalizeLegacyTaskPoi);
}

export async function addTask(
  uid: string,
  data: Omit<Task, 'id' | 'createdAt' | 'completedAt' | 'pendingSync'>,
): Promise<string> {
  // KAN-580: the id is made on the phone and the write lands in the phone's
  // copy at once. Offline the server's answer waits for the next connection,
  // so the caller never waits for it.
  const ref = doc(tasksRef(uid));
  setDoc(ref, {
    ...data,
    done: false,
    createdAt: Timestamp.now(),
  }).catch(syncFailed('add'));
  markTasksDirty();
  return ref.id;
}

/** Fetch tasks explicitly scheduled for a specific date (YYYY-MM-DD). */
export async function getScheduledTasksForDate(uid: string, date: string): Promise<Task[]> {
  const q = query(
    tasksRef(uid),
    where('scheduledDate', '==', date),
    orderBy('createdAt', 'asc'),
  );
  const snap = await getDocs(q);
  return mapTaskDocs(snap);
}

/**
 * @deprecated Use getScheduledTasksForDate for date-specific work, or
 * ensureCurrentDay for the active task list. Kept for source compatibility.
 */
export const getTasksForDate = getScheduledTasksForDate;

/** Read one task, including locally cached data when the device is offline. */
export async function getTask(uid: string, taskId: string): Promise<Task | null> {
  const snap = await getDoc(taskRef(uid, taskId));
  return snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<Task, 'id'>) }) : null;
}

/**
 * Persist a deliberate response to a dated-task handoff. updateDoc is used
 * intentionally: normal Firestore writes are queued by the SDK while offline,
 * unlike a transaction that may reject before it can be queued.
 */
export function resolveDatedTaskHandoff(
  uid: string,
  taskId: string,
  scheduledDate: string,
  outcome: 'forgotten' | 'tomorrow',
  nextScheduledDate?: string,
  originalScheduledDate?: string,
): Promise<void> {
  const patch: Record<string, unknown> = {
    dateHandoff: {
      date: scheduledDate,
      outcome,
      resolvedAt: Timestamp.now(),
    },
  };
  if (nextScheduledDate) {
    patch.scheduledDate = nextScheduledDate;
  }
  if (originalScheduledDate) {
    patch.originalScheduledDate = originalScheduledDate;
  }
  // A normal write is persisted locally immediately and queues while offline.
  // Do not hold a notification action open waiting for a remote acknowledgement;
  // Firestore will roll the local mutation back if the server later rejects it.
  updateDoc(taskRef(uid, taskId), patch).catch(error =>
    console.warn('[tasks] dated handoff sync failed', error),
  );
  markTasksDirty();
  return Promise.resolve();
}

export interface CurrentDayTasks {
  /** Incomplete tasks that are still active on the device's local day. */
  tasks: Task[];
  /** Kept for callers during the KAN-363 transition; no rollover write occurs. */
  persistence: Promise<void>;
}

function sortTasksByCreatedAt(tasks: Task[]): Task[] {
  return tasks.sort((a, b) => {
    const aMillis = a.createdAt?.toMillis?.() ?? 0;
    const bMillis = b.createdAt?.toMillis?.() ?? 0;
    return aMillis - bMillis;
  });
}

/** Filter an already-fetched task list using the active-list date rule. */
export function filterActiveTasksForDate(tasks: Task[], today: string): Task[] {
  // KAN-416: a keepsake lives only inside its day, never in the active list.
  return tasks.filter(task => !task.done && task.kind !== 'keepsake'
    && (!task.scheduledDate || task.scheduledDate >= today)
    // KAN-601: a trip task waits for the trip's first day.
    && (!task.tripStartDate || task.tripStartDate <= today));
}

function activeTasksQuery(uid: string) {
  return query(
    tasksRef(uid),
    where('done', '==', false),
    orderBy('createdAt', 'asc'),
  );
}

/**
 * Resolves the active task list for the device's current local calendar day.
 *
 * KAN-363 deliberately does no date mutation here. Legacy `date` fields are
 * ignored, so pre-existing tasks remain active. Only an explicit
 * `scheduledDate` hides an incomplete task after its selected day has passed.
 */
export async function ensureCurrentDay(
  uid: string,
  today: string = todayISO(),
): Promise<CurrentDayTasks> {
  const snap = await getDocs(activeTasksQuery(uid));
  const tasks = sortTasksByCreatedAt(filterActiveTasksForDate(mapTaskDocs(snap), today));

  return { tasks, persistence: Promise.resolve() };
}

/**
 * KAN-611: the same list from the phone's own copy, without asking the server.
 * `getDocs` asks the server first and can take longer than Today waits on a weak
 * signal. Empty when the phone holds nothing.
 */
export async function getSavedActiveTasks(uid: string, today: string = todayISO()): Promise<Task[]> {
  const snap = await getDocsFromCache(activeTasksQuery(uid));
  return sortTasksByCreatedAt(filterActiveTasksForDate(mapTaskDocs(snap), today));
}

/**
 * @deprecated KAN-363 removed rollover. Kept as a no-op compatibility export
 * while callers move to ensureCurrentDay's active-list query.
 */
export async function rolloverIncompleteTasks(_uid: string, _today: string = todayISO()): Promise<void> {
  return Promise.resolve();
}

/**
 * Fetch all tasks for the given calendar month once.
 *
 * @param uid        - User ID
 * @param yearMonth  - 'YYYY-MM' (e.g. '2026-05')
 */
export async function getTasksForMonth(uid: string, yearMonth: string): Promise<Task[]> {
  const [year, month] = yearMonth.split('-').map(Number);
  const start = `${yearMonth}-01`;
  // First day of next month as exclusive upper bound (ISO string comparison works)
  const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;

  // New tasks use scheduledDate. The two legacy fields remain queried solely
  // so existing documents continue to appear without a destructive migration.
  // Separate range queries avoid a broad `or()` composite index.
  const [byScheduledDate, byDate, byOriginDate] = await Promise.all([
    getDocs(query(tasksRef(uid), where('scheduledDate', '>=', start), where('scheduledDate', '<', nextMonth))),
    getDocs(query(tasksRef(uid), where('date', '>=', start), where('date', '<', nextMonth))),
    getDocs(query(tasksRef(uid), where('originDate', '>=', start), where('originDate', '<', nextMonth))),
  ]);

  const byId = new Map<string, Task>();
  for (const t of mapTaskDocs(byScheduledDate)) { byId.set(t.id, t); }
  for (const t of mapTaskDocs(byDate))       { byId.set(t.id, t); }
  for (const t of mapTaskDocs(byOriginDate)) { byId.set(t.id, t); }
  return [...byId.values()];
}

/**
 * KAN-580: a refused write has been undone on the phone by Firestore, so the
 * task list changed again: Today reads it afresh on its next focus.
 */
function syncFailed(what: string): (error: unknown) => void {
  return error => {
    console.warn(`[tasks] ${what} sync failed`, error);
    markTasksDirty();
  };
}

/**
 * KAN-580: a task write as the caller sees it. The change is already in the
 * phone's copy when this is returned; `synced` settles when the server has it.
 * Offline it stays open until the phone reconnects, which can be days. It
 * rejects only when the server refuses the write, and Firestore has then
 * undone it on the phone as well.
 */
export interface TaskWrite {
  synced: Promise<void>;
}

/**
 * Mark a task as done or undone.
 * Sets completedAt to now when marking done; clears it when marking undone.
 *
 * `completedPlace` is the hero/nearby place snapshotted at brush time
 * (KAN-226). It's a snapshot of the current completion, not sticky history —
 * `completedPlaceId` / `completedPlaceName` / `completedPoiType` are written
 * when passed on a `done: true` call, and deleted from the doc in every
 * other case (`done: false`, or `done: true` with no matching place), so a
 * later re-completion without a place can never resurrect stale metadata.
 *
 * KAN-580: offline first. The task is read from the phone's copy, which holds
 * every change not yet sent, and nothing waits for the server. The task and
 * its day count (KAN-604, `/users/{uid}/brushDays/{date}`) go in one batch,
 * whose server answer is `synced`.
 *
 * The per-place visit counters (KAN-240) move by `increment(±1)`, with no read,
 * in a batch of their own: a refused counter must never undo a brush. A count
 * may fall to 0 or below; `getLearnedPlaceCounts` skips those.
 */
export async function setTaskDone(
  uid: string,
  taskId: string,
  done: boolean,
  completedPlace?: { placeId: string; name: string; poiType: string },
  completedTripId?: string,
): Promise<TaskWrite> {
  const db   = getFirestore();
  const tRef = taskRef(uid, taskId);
  const taskPatch = buildTaskDonePatch(done, completedPlace, completedTripId);
  // Taken with `completedAt`, before the read: the read can cross midnight.
  const brushedOn = todayISO();

  let task: Task | undefined;
  try {
    task = (await getDocFromCache(tRef)).data() as Task | undefined;
  } catch {
    // Not on the phone: write the task without moving any count.
    task = undefined;
  }
  const dayCount = dayCountChange(done, task, brushedOn);

  const batch = writeBatch(db);
  batch.update(tRef, { ...taskPatch, ...dayCount?.patch });
  if (dayCount) {
    batch.set(brushDayRef(uid, dayCount.date), { date: dayCount.date, count: increment(dayCount.by) }, { merge: true });
  }
  const synced = batch.commit();
  synced.catch(syncFailed('brush'));

  moveLearnedPlaceCounts(uid, task, done ? completedPlace : undefined);
  markTasksDirty();
  return { synced };
}

/**
 * KAN-580: takes one visit from the place the task counted toward and adds one
 * to the place it counts toward now. Re-brushing at the same place moves
 * nothing. Not awaited; a failure is only logged.
 */
function moveLearnedPlaceCounts(
  uid: string,
  task: Task | undefined,
  next: { placeId: string; name: string; poiType: string } | undefined,
): void {
  const prevPlaceId = task?.completedPlaceId;
  if (prevPlaceId === next?.placeId) { return; }

  const batch = writeBatch(getFirestore());
  let writes = 0;
  // The name and type come from the task, so the write is valid even when the
  // counter doc is gone (a forgotten brand). Without them, nothing is taken.
  if (prevPlaceId && task?.completedPlaceName && task.completedPoiType) {
    batch.set(learnedPlaceCountRef(uid, prevPlaceId), {
      placeId:    prevPlaceId,
      name:       task.completedPlaceName,
      poiType:    task.completedPoiType,
      visitCount: increment(-1),
    }, { merge: true });
    writes += 1;
  }
  if (next) {
    batch.set(learnedPlaceCountRef(uid, next.placeId), {
      placeId:    next.placeId,
      name:       next.name,
      poiType:    next.poiType,
      visitCount: increment(1),
    }, { merge: true });
    writes += 1;
  }
  if (writes === 0) { return; }
  batch.commit().catch(error => console.warn('[tasks] learned place count sync failed', error));
}

/**
 * Update any mutable fields on a task (title, category, time, poi, date…).
 * KAN-580: lands on the phone at once; the server's answer is not awaited.
 */
export async function updateTask(
  uid: string,
  taskId: string,
  data: Partial<Omit<Task, 'id' | 'createdAt'>>,
): Promise<void> {
  updateDoc(taskRef(uid, taskId), data).catch(syncFailed('update'));
  markTasksDirty();
}

/** Permanently delete a task. KAN-580: as `updateTask`, never waits for the server. */
export async function deleteTask(uid: string, taskId: string): Promise<void> {
  deleteDoc(taskRef(uid, taskId)).catch(syncFailed('delete'));
  markTasksDirty();
}

/**
 * Mark that a POI proximity alert was shown for this task today (KAN-24).
 * Subsequent calls on the same date are no-ops in the proximity service.
 * Pass `date` as a YYYY-MM-DD string (use todayISO() from the caller).
 */
export async function markPoiAlertSeen(
  uid: string,
  taskId: string,
  date: string,
): Promise<void> {
  await updateDoc(taskRef(uid, taskId), { poiAlertSeenDate: date });
}

/**
 * Mark ALL undone tasks of a given POI type as having seen a proximity alert
 * today (KAN-142). Ensures at most one notification fires per POI type per day,
 * even when multiple tasks share the same type.
 */
export async function markAllPoiAlertsSeen(
  uid: string,
  taskIds: string[],
  date: string,
): Promise<void> {
  if (taskIds.length === 0) { return; }

  await commitInChunks(taskIds, (batch, id) => {
    batch.update(taskRef(uid, id), { poiAlertSeenDate: date });
  });
}

/**
 * Record that a geofence-exit prompt was shown for `taskId` on `date`.
 * Updates `exitPromptSeenDate` to suppress repeat exit prompts on the same
 * day (KAN-119).
 */
export async function markExitPromptSeen(
  uid: string,
  taskId: string,
  date: string,
): Promise<void> {
  await updateDoc(taskRef(uid, taskId), { exitPromptSeenDate: date });
}

/**
 * Returns the number of tasks completed during the current calendar week
 * (Monday 00:00 – Sunday 23:59:59 local time).
 *
 * Used by KAN-123 to build the weekly-recap notification copy.
 */
export async function getWeeklyCompletedCount(uid: string): Promise<number> {
  const { monday, sunday } = getCurrentWeekBoundaries();

  const q = query(
    tasksRef(uid),
    where('completedAt', '>=', Timestamp.fromDate(monday)),
    where('completedAt', '<=', Timestamp.fromDate(sunday)),
  );

  const snap = await getDocs(q);
  return snap.docs.length;
}

/**
 * KAN-532: the tasks brushed on one local date. One range on `completedAt`,
 * so no composite index; served from the phone's copy when offline.
 */
export async function getTasksBrushedOn(uid: string, date: string): Promise<Task[]> {
  const [y, m, d] = date.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const end = new Date(y, m - 1, d + 1);
  const snap = await getDocs(query(
    tasksRef(uid),
    where('completedAt', '>=', Timestamp.fromDate(start)),
    where('completedAt', '<', Timestamp.fromDate(end)),
  ));
  return mapTaskDocs(snap).filter(task => task.done);
}

/**
 * Fetch the per-place visit-count ranking source for learnedPlaces.ts
 * (KAN-240). Reads `/users/{uid}/learnedPlaceCounts/{placeId}` — one small
 * doc per distinct venue the user has ever brushed a task at, kept current by
 * setTaskDone's counter batch — instead of re-scanning the user's entire
 * completed-task history on every call (the previous getCompletedTasksWithPlace
 * behaviour, unbounded and called on every task toggle).
 */
/** KAN-583: `fromPhone` reads only the phone's copy, so a first screen never waits for the server. */
export async function getLearnedPlaceCounts(uid: string, fromPhone = false): Promise<LearnedPlace[]> {
  const snap = await (fromPhone ? getDocsFromCache : getDocs)(learnedPlaceCountsRef(uid));
  // KAN-580: counts move by increment and are never deleted by a brush, so a
  // place whose visits were all undone stays at 0 (or below) and is skipped.
  return mapSnapshotDocs<LearnedPlace>(snap, 'placeId')
    .filter(count => toSafeVisitCount(count.visitCount) > 0);
}

/**
 * KAN-304 — forget a learned brand: delete every per-place-id visit tally that
 * shares this (POI type, name), across branches. The brand may re-learn later
 * if the user keeps brushing there; that's fine.
 */
export async function removeLearnedBrand(uid: string, poiType: string, name: string): Promise<void> {
  // Every branch, spent ones included (KAN-580): a count left at 0 or below
  // would otherwise survive the forget and hide the brand's next visit.
  const snap = await getDocs(learnedPlaceCountsRef(uid));
  const matches = mapSnapshotDocs<LearnedPlace>(snap, 'placeId').filter(c => c.poiType === poiType && c.name === name);
  await Promise.all(matches.map(c => deleteDoc(learnedPlaceCountRef(uid, c.placeId))));
}

/**
 * One-time migration (KAN-240): tallies every historical `completedPlaceId`
 * brush (the same unbounded scan getCompletedTasksWithPlace used to run on
 * every toggle) into `/users/{uid}/learnedPlaceCounts/{placeId}`, for users
 * who brushed tasks before the incremental counter existed.
 *
 * Gated by `learnedPlaceCountsBackfilled` on the user doc, so this full scan
 * runs at most once per user — safe to call unconditionally on every boot.
 * The flag is only set after every counter write below has committed
 * successfully, so a failure partway through leaves the flag unset and the
 * migration simply retries in full on the next boot.
 *
 * Race note: a setTaskDone() increment can land on the same placeId while
 * this is still tallying. Each counter write below re-reads the doc
 * immediately beforehand and keeps whichever value is higher — the tally
 * (source of truth for everything up to the initial scan) or the current
 * doc (which may already reflect a newer, concurrent increment) — instead of
 * blindly overwriting with the possibly-stale tallied value. This narrows
 * the race to the read-to-write gap of a single doc rather than the whole
 * scan-to-commit window.
 */
export async function backfillLearnedPlaceCounts(uid: string): Promise<void> {
  const userSnap = await getDoc(userRef(uid));
  if ((userSnap.data() as User | undefined)?.learnedPlaceCountsBackfilled) { return; }

  // From the server: the flag below must not be set from a partial local copy,
  // and brushed tasks are removed once this has run (KAN-604).
  const q = query(tasksRef(uid), where('completedPlaceId', '!=', null));
  const snap = await getDocsFromServer(q);
  const tasks = mapTaskDocs(snap);

  const counts = new Map<string, { name: string; poiType: string; visitCount: number }>();
  for (const task of tasks) {
    if (!task.completedPlaceId) { continue; }
    const existing = counts.get(task.completedPlaceId);
    if (existing) {
      existing.visitCount += 1;
    } else {
      counts.set(task.completedPlaceId, {
        name:       task.completedPlaceName ?? '',
        poiType:    task.completedPoiType ?? '',
        visitCount: 1,
      });
    }
  }

  await commitInChunks([...counts.entries()], async (batch, [placeId, info]) => {
    const ref = learnedPlaceCountRef(uid, placeId);
    const existingSnap = await getDoc(ref);
    const existingCount = existingSnap.exists() ? toSafeVisitCount((existingSnap.data() as LearnedPlace).visitCount) : 0;
    batch.set(ref, { placeId, ...info, visitCount: Math.max(info.visitCount, existingCount) });
  });

  // setDoc + merge, not updateDoc — the user doc may not exist yet (getUser
  // returns null in that case elsewhere), and updateDoc throws on a missing
  // doc, which would otherwise strand this flag unset and force the full
  // scan to re-run on every boot.
  await setDoc(userRef(uid), { learnedPlaceCountsBackfilled: true }, { merge: true });
}
