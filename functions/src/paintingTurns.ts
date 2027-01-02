/**
 * paintingTurns.ts — KAN-685: who may start a surprise painting, and who may
 * write its idea today.
 *
 * Own ideas are made inside Cloudflare's free daily amount, so a day has so many
 * places (`paintingDays/{day}`). The first half is for anyone, the other half for
 * people who have not written one in 30 days, and they open bit by bit, so the
 * evening gets the same chance as the morning. A ready picture takes no place.
 *
 * A day is a UTC day, as Cloudflare counts it. Only the server reads any of this,
 * and the app never hears a number: only yes or no.
 */
import type { DocumentReference, Firestore, Transaction } from 'firebase-admin/firestore';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { isTestProject } from './appCheck';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
export const HOLD_MS = 30 * MINUTE;
export const TURN_MS = 30 * DAY;
/** PICTURES_A_DAY in cloudflare/wrangler.jsonc says the same. */
export const placesADay = () => (isTestProject() ? 10 : 60);

/** `paintingDays/{day}`: places used, and who holds one until when. */
interface Day { used?: number; holds?: Record<string, number> }
/** `paintingTurns/{uid}`: the last day they started one, the ones still going, and their last own idea. */
interface Turn { day?: string; open?: Record<string, true>; ownAt?: Timestamp }

export type Start = 'yes' | 'unfinished' | 'today';
/** What the app asks when the screen opens. */
export interface MyTurn { start: Start; own: boolean }

/** Kept with the idea, to give everything back if the picture never comes. */
export interface Taken { day: string; own: boolean; ownBefore: Timestamp | null }

export const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10);
const dayRef = (db: Firestore, day: string) => db.doc(`paintingDays/${day}`);
const turnRef = (db: Firestore, uid: string) => db.doc(`paintingTurns/${uid}`);

/** How many of the day's places are open by now. What was not used is still there. */
export const openPlaces = (places: number, now: number) =>
  Math.min(places, Math.floor((places * (now % DAY)) / DAY) + 1);

const startOf = (turn: Turn, now: number): Start =>
  (Object.keys(turn.open ?? {}).length > 0 ? 'unfinished' : turn.day === dayOf(now) ? 'today' : 'yes');

const holds = (day: Day, uid: string, now: number) => (day.holds?.[uid] ?? 0) > now;

/** Whether there is a place for this person now: the one they hold, or a free one. */
export function hasPlace(day: Day, turn: Turn, uid: string, now: number, places = placesADay()): boolean {
  if (holds(day, uid, now)) { return true; }
  const taken = (day.used ?? 0) + Object.values(day.holds ?? {}).filter(until => until > now).length;
  const waited = !turn.ownAt || turn.ownAt.toMillis() <= now - TURN_MS;
  return taken < openPlaces(places, now) && (taken < places / 2 || waited);
}

interface Read { turn: Turn; today: Day; yesterday: Day; refs: { turn: DocumentReference; today: DocumentReference } }

async function read(tx: Transaction, db: Firestore, uid: string, now: number): Promise<Read> {
  const refs = { turn: turnRef(db, uid), today: dayRef(db, dayOf(now)) };
  const [turn, today, yesterday] = await tx.getAll(refs.turn, refs.today, dayRef(db, dayOf(now - DAY)));
  return { turn: turn.data() ?? {}, today: today.data() ?? {}, yesterday: yesterday.data() ?? {}, refs };
}

/** A place held before midnight is still theirs after it. */
const mayWrite = ({ turn, today, yesterday }: Read, uid: string, now: number) =>
  holds(yesterday, uid, now) || hasPlace(today, turn, uid, now);

const answer = (held: Read, uid: string, now: number): MyTurn => {
  const start = startOf(held.turn, now);
  return { start, own: start === 'yes' && mayWrite(held, uid, now) };
};

export const myTurn = (db: Firestore, uid: string, now = Date.now()): Promise<MyTurn> =>
  db.runTransaction(async tx => answer(await read(tx, db, uid, now), uid, now), { readOnly: true });

/** "Or write your own" was opened: the place is theirs for half an hour. */
export function holdPlace(db: Firestore, uid: string, now = Date.now()): Promise<MyTurn> {
  return db.runTransaction(async tx => {
    const held = await read(tx, db, uid, now);
    const mine = answer(held, uid, now);
    if (mine.own) {
      const others = Object.entries(held.today.holds ?? {}).filter(([, until]) => until > now);
      tx.set(held.refs.today, { used: held.today.used ?? 0, holds: { ...Object.fromEntries(others), [uid]: now + HOLD_MS } });
    }
    return mine;
  });
}

const refuse = (why: Start | 'own') => new HttpsError('failed-precondition', 'painting', { painting: why });

/** Reads now and refuses, or returns the write that takes the turn. */
export async function takeTurn(
  tx: Transaction, db: Firestore, uid: string, id: string, own: boolean, now: number,
): Promise<{ taken: Taken; write: () => void }> {
  const held = await read(tx, db, uid, now);
  const { turn, today, refs } = held;
  const start = startOf(turn, now);
  if (start !== 'yes') { throw refuse(start); }
  if (own && !mayWrite(held, uid, now)) { throw refuse('own'); }
  const day = dayOf(now);
  return {
    taken: { day, own, ownBefore: turn.ownAt ?? null },
    write: () => {
      tx.set(refs.turn, { day, open: { [id]: true }, ...(own ? { ownAt: Timestamp.fromMillis(now) } : {}) }, { merge: true });
      const others = { ...today.holds };
      const hadHold = uid in others;
      delete others[uid];
      // A ready picture sent instead lets the held place go.
      if (own || hadHold) { tx.set(refs.today, { used: (today.used ?? 0) + (own ? 1 : 0), holds: others }); }
    },
  };
}

/** It is over, or they left it: they may start another, on another day. Only a write. */
export function freeTurn(tx: Transaction, db: Firestore, uid: string, id: string): void {
  tx.set(turnRef(db, uid), { open: { [id]: FieldValue.delete() } }, { merge: true });
}

/** The picture could not be made, so none of it was used. Reads now, writes when called. */
export async function planGiveBack(tx: Transaction, db: Firestore, uid: string, { day, own, ownBefore }: Taken): Promise<() => void> {
  const [turn, held] = await tx.getAll(turnRef(db, uid), dayRef(db, day));
  const mine = turn.data() as Turn | undefined;
  return () => {
    if (mine?.day === day) {
      tx.update(turn.ref, { day: FieldValue.delete(), ...(own ? { ownAt: ownBefore ?? FieldValue.delete() } : {}) });
    }
    if (own && held.exists) { tx.update(held.ref, { used: Math.max(0, ((held.data() as Day).used ?? 0) - 1) }); }
  };
}
