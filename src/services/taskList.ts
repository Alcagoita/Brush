/**
 * taskList.ts — KAN-706: the list inside a task ("Go to the supermarket": milk,
 * eggs…). Only reads and words; the saves are in firestore/taskLists.ts.
 *
 * Lines are a map by id, never an array: each one is painted by its own field,
 * so two phones painting offline keep both changes.
 */

import { COPY } from '../constants/copy';
import type { ListLine, Task } from '../types';
import { insideSentence } from '../utils/insideSentence';
import { normalize } from './poiInference';

/** The places people go to for several things (owner, 2026-12). */
const LIST_POI_TYPES = ['supermarket', 'mini_market', 'pharmacy', 'bakery'] as const;
type ListPoiType = typeof LIST_POI_TYPES[number];

export const LINE_MAX = 200;
/** Things named under a title before "and four more". */
const NAMED = 2;

export function takesList(poi: string | null | undefined): poi is ListPoiType {
  return (LIST_POI_TYPES as readonly string[]).includes(poi ?? '');
}

/** One shopping list for both markets; any other place has its own (owner, 2026-12). */
export const listPlace = (poi: string | null | undefined): string => (poi === 'mini_market' ? 'supermarket' : poi ?? '');

export interface Line extends ListLine { id: string }

export const byWritten = (a: Line, b: Line) => a.at - b.at || a.id.localeCompare(b.id);

/** A line painted or corrected here after another phone took it out is no longer whole, and is no line. */
export const withWords = (list: Task['list']): Record<string, ListLine> =>
  Object.fromEntries(Object.entries(list ?? {}).filter(([, line]) => line.text && line.at != null));

/** Every line, in the order it was written. */
export function listLines(task: Pick<Task, 'list'>): Line[] {
  return Object.entries(withWords(task.list))
    .map(([id, line]) => ({ ...line, id }))
    .sort(byWritten);
}

/** The list as the visit found it, once a friend's changes came in: those are not this visit's. */
export function withTheirs(opened: Task['list'], shown: Task['list'] = {}, now: Task['list'] = {}): Task['list'] {
  const next = { ...opened };
  for (const id of new Set([...Object.keys(shown), ...Object.keys(now)])) {
    if (!!shown[id] === !!now[id] && !!shown[id]?.painted === !!now[id]?.painted) { continue; }
    if (now[id]) { next[id] = now[id]; } else { delete next[id]; }
  }
  return next;
}

export const openLines = (task: Pick<Task, 'list'>) => listLines(task).filter(line => !line.painted);

export const hasList = (task: Pick<Task, 'list'>) => listLines(task).length > 0;

/** Nothing left to get. */
export const allPainted = (task: Pick<Task, 'list'>) => hasList(task) && openLines(task).length === 0;

/** New lines for these words, in their order. */
export function newLines(words: readonly string[]): Record<string, ListLine> {
  const at = Date.now();
  return Object.fromEntries(words
    .map(word => word.trim().slice(0, LINE_MAX))
    .filter(Boolean)
    .map((text, i) => [`l${at.toString(36)}${i.toString(36)}${Math.random().toString(36).slice(2, 8)}`, { text, at: at + i }]));
}

/**
 * The lines in a pasted text, or null when the change was only typing. A comma
 * typed by hand is part of the words, and so is the one in "1,5 l".
 */
export function linesFromPaste(before: string, after: string): string[] | null {
  let start = 0;
  while (start < before.length && before[start] === after[start]) { start++; }
  let end = 0;
  while (end < before.length - start && before[before.length - 1 - end] === after[after.length - 1 - end]) { end++; }
  const put = after.slice(start, after.length - end);
  const separator = /\r?\n|(?<!\d),|,(?!\d)/;
  if (!put.includes('\n') && !(put.trim().length > 1 && separator.test(put))) { return null; }
  return after.split(separator).map(word => word.trim()).filter(Boolean);
}

/** "Milk, eggs and four more", with only what is still to paint, or null. */
export function thingsLine(task: Pick<Task, 'list'>): string | null {
  const [first, ...others] = openLines(task).map(line => line.text);
  if (!first) { return null; }
  const named = [first[0].toUpperCase() + first.slice(1), ...others.slice(0, NAMED - 1).map(insideSentence)];
  return COPY.taskList.things(named, others.length + 1 - named.length);
}

/** "I kept rice and tomatoes for next time." */
export function keptSentence(lines: readonly ListLine[]): string {
  const named = lines.slice(0, NAMED).map(line => insideSentence(line.text));
  return COPY.taskList.kept(named, lines.length - named.length);
}

/** Going there, and nothing about what for. As `normalize` leaves the words. */
const GOING = new Set((
  'go going to the a an at by into in stop pop visit run swing trip i need have must '
  + 'ir vou ao a o no na passar pelo pela um uma dar salto preciso tenho de que'
).split(' '));

/** What is left of a title, or of a place's name, without the words for going there. */
export const withoutGoing = (words: string): string => normalize(words).split(' ').filter(word => !GOING.has(word)).join(' ');

const PLACE_NAMES: Record<ListPoiType, readonly string[]> = {
  supermarket: ['supermarket', 'grocery store', 'supermercado', 'super'],
  mini_market: ['mini market', 'minimarket', 'convenience store', 'corner shop', 'minimercado', 'mini mercado', 'mercearia'],
  pharmacy: ['pharmacy', 'chemist', 'drugstore', 'farmacia'],
  bakery: ['bakery', 'padaria'],
};

/** "Go to the supermarket", "Supermercado": a title that says where and not what. */
export function titleOnlyNamesPlace(title: string, poi: string | undefined): boolean {
  if (!takesList(poi)) { return false; }
  return PLACE_NAMES[poi].includes(withoutGoing(title));
}

/** The task already waiting for this place that new lines can go into. */
export function waitingFor(poi: string, tasks: readonly Task[]): Task | undefined {
  // A shared task has a copy on the friend's phone that would not get them, and
  // one with a day, a trip or a day out is not simply waiting.
  const waiting = tasks.filter(task => task.poi === poi && !task.done
    && !task.sharedWith && !task.sharedFrom && !task.scheduledDate && !task.tripId && !task.outingId);
  return waiting.find(hasList) ?? waiting.find(task => titleOnlyNamesPlace(task.title, poi));
}
