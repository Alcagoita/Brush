/**
 * sharedContent.ts — KAN-711: what the two copies of a shared task have in
 * common, and how two changes to it become one. Only words and rules; the reads
 * and writes are in friendTasks.ts.
 *
 * `synced`, on the share, is the content both copies last agreed on. Whatever
 * differs from it is a change, so the same change twice, or two in the wrong
 * order, end the same.
 */
import { asksAsYouGo } from '../../src/utils/visitTypes';
import { isDeepStrictEqual } from 'util';
import { FieldValue } from 'firebase-admin/firestore';
import financialServiceKinds from '../../src/constants/financialServiceKindDictionary.json';
import restaurantFoods from '../../src/constants/restaurantFoodDictionary.json';
import storeSubtypes from '../../src/constants/storeSubtypeDictionary.json';
import { SHARED_LIST_MAX } from '../../src/utils/sharedList';

type Data = Record<string, unknown>;

export interface Line { text: string; at: number; painted?: boolean; paintedAt?: number }
type Lines = Record<string, Line>;
/** The fields below, only those that have a value. */
export type Content = Data & { list?: Lines };

/** One answer to "where": taken together, so a brand never ends on another kind of place. */
const PLACE = ['poi', 'poiBrand', 'poiNameQuery', 'storeSubtype', 'restaurantFoodType', 'financialServiceKind', 'asYouGo'];
const GROUPS = [['title'], ['description'], PLACE];
const FIELDS = [...GROUPS.flat(), 'list'];

const LINE_MAX = 200;
/** What is read of a list at all. */
const LINES_MAX = 500;
/** Characters in one list. Up to three are kept in one share, which has room for 1 MiB. */
const LIST_MAX = 50_000;

const isText = (max: number) => (value: unknown) => typeof value === 'string' && !!value.trim() && value.length <= max;
const isKeyOf = (known: object) => (value: unknown) =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(known, value);

/**
 * What may reach another person's account. The rules let people save anything on
 * their own tasks, so every value is checked here before it crosses. The lengths
 * are the app's own.
 */
const IS_VALID: Record<string, (value: unknown) => boolean> = {
  title:                isText(200),
  description:          value => typeof value === 'string' && value.length <= 2000,
  poi:                  isText(60),
  poiBrand:             isText(120),
  poiNameQuery:         isText(60),
  storeSubtype:         isKeyOf(storeSubtypes),
  restaurantFoodType:   isKeyOf(restaurantFoods),
  financialServiceKind: isKeyOf(financialServiceKinds),
  asYouGo:              value => value === true,
};

const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const isMap = (value: unknown): value is Data => typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/.test(id) && !(id in {});

export const sizeOf = ({ list = {} }: Content) => Object.keys(list).length;

/** What may cross: the app stops at 20, and two people who fill their copies at the same time end on 40 at most. */
export const fits = (content: Content) => sizeOf(content) <= 2 * SHARED_LIST_MAX;

/** The two markets share one list, as in the app (listPlace). */
const shelfOf = (poi: unknown) => (poi === 'mini_market' ? 'supermarket' : poi);

/** Written for a place the task had left by the time it got here. */
const isStray = (line: unknown, poi: unknown) => isMap(line) && line.for != null && line.for !== shelfOf(poi);
export const hasStrays = ({ list, poi }: Data) => isMap(list) && Object.values(list).some(line => isStray(line, poi));

/** One painted or corrected on a phone after another took it out is no longer whole, and is no line. */
function linesOf({ list, poi }: Data, otherwise: Lines): Lines {
  if (list == null) { return {}; }
  if (!isMap(list) || Object.keys(list).length > LINES_MAX) { return otherwise; }
  const lines: Lines = {};
  for (const [id, line] of Object.entries(list)) {
    if (!isId(id) || line == null || (isMap(line) && (line.text == null || line.text === '' || line.at == null)) || isStray(line, poi)) { continue; }
    if (!isMap(line) || !isText(LINE_MAX)(line.text)) {
      if (otherwise[id]) { lines[id] = otherwise[id]; }
      continue;
    }
    lines[id] = {
      text: line.text as string,
      at: number(line.at),
      ...(line.painted === undefined ? {} : { painted: line.painted === true, paintedAt: number(line.paintedAt) }),
    };
  }
  return Object.values(lines).reduce((sum, line) => sum + line.text.length, 0) <= LIST_MAX ? lines : otherwise;
}

const pick = (from: Data, fields: string[]): Data =>
  Object.fromEntries(fields.filter(key => from[key] != null).map(key => [key, from[key]]));

const withList = (rest: Data, list: Lines): Content => ({ ...rest, ...(Object.keys(list).length > 0 ? { list } : {}) });

/** What of a task is shared. A value that may not cross counts as not changed: `otherwise` has it as it was. */
export function contentOf(task: Data, otherwise: Content = {}): Content {
  const rest = GROUPS.map(group => {
    const held = pick(task, group);
    return pick(Object.keys(held).every(key => IS_VALID[key](held[key])) ? held : otherwise, group);
  });
  return withList(Object.assign({}, ...rest), linesOf(task, otherwise.list ?? {}));
}

export const sameContent = (a: Data, b: Data) => isDeepStrictEqual(contentOf(a), contentOf(b));

/** The newest paint, by when it was made. A phone whose clock is ahead gets no more than now. */
function paintOf(lines: (Line | undefined)[], now: number): Pick<Line, 'painted' | 'paintedAt'> {
  const paints = lines
    .filter((line): line is Line => line?.painted !== undefined)
    .map(line => ({ painted: line.painted, paintedAt: Math.min(number(line.paintedAt), now) }));
  if (paints.length === 0) { return {}; }
  return paints.reduce((best, next) =>
    (next.paintedAt > best.paintedAt || (next.paintedAt === best.paintedAt && next.painted) ? next : best));
}

/**
 * One content from two copies. `aNewer` settles what both changed; paint has its
 * own times. A line one of them took out is out, whatever the other painted on it.
 * Another kind of place has a list of its own: what the other added to the old one meanwhile goes with it.
 */
export function merge(synced: Content, a: Content, b: Content, aNewer: boolean, now: number): Content {
  const settle = <T>(was: T | undefined, one: T, other: T): T =>
    (isDeepStrictEqual(one, was) ? other : isDeepStrictEqual(other, was) || aNewer ? one : other);

  const rest = Object.assign({}, ...GROUPS.map(group => settle(pick(synced, group), pick(a, group), pick(b, group))));
  const was = synced.list ?? {};
  const moved = shelfOf(rest.poi) !== shelfOf(synced.poi);
  const [one, other] = [a, b].map(({ list = {}, ...at }) => (moved && shelfOf(at.poi) !== shelfOf(rest.poi)
    ? Object.fromEntries(Object.entries(list).filter(([id]) => was[id])) : list));
  const list: Lines = {};
  for (const id of new Set([...Object.keys(one), ...Object.keys(other)])) {
    const [s, x, y] = [was[id], one[id], other[id]];
    if (s && (!x || !y)) { continue; }
    list[id] = {
      text: x && y ? settle(s?.text, x.text, y.text) : (x ?? y).text,
      at: (s ?? x ?? y).at,
      ...paintOf([s, x, y], now),
    };
  }
  return withList(rest, list);
}

/** What to write on `task` so it has this content, or null when it already does. A value that did not cross stays its owner's. */
export function patchTo(task: Data, content: Content): Data | null {
  const has = contentOf(task, content);
  const changed = FIELDS.filter(key => !isDeepStrictEqual(has[key], content[key]) || (key === 'list' && hasStrays(task)));
  if (changed.length === 0) { return null; }
  return Object.fromEntries(changed.map(key => [key, content[key] ?? FieldValue.delete()]));
}

/** Marks read of one copy (KAN-708). */
const SEEN_MAX = 200;

/**
 * KAN-708: what one of the two marked as seen on their walk. Not content: each
 * copy keeps its own marks in `seen`, and shows the other's, only to read, in
 * `friendSeen`. A name and a time, never where.
 */
export function seenOf({ seen, poi, asYouGo }: Data): Data {
  if (asYouGo !== true || typeof poi !== 'string' || !asksAsYouGo(poi) || !isMap(seen)) { return {}; }
  return Object.fromEntries(Object.entries(seen)
    .filter(([id, mark]) => isId(id) && isMap(mark) && isText(LINE_MAX)(mark.name))
    .slice(0, SEEN_MAX)
    .map(([id, mark]) => [id, { name: (mark as Data).name, at: number((mark as Data).at) }]));
}

export const sameSeen = (a: Data, b: Data) => isDeepStrictEqual(seenOf(a), seenOf(b));

/** What to write on `task` so it shows the other copy's marks, or null when it already does. */
export function friendSeenPatch(task: Data, other: Data, synced: Content = task): Data | null {
  const seen = synced.asYouGo === true && synced.poi === other.poi ? seenOf(other) : {};
  if (isDeepStrictEqual(task.friendSeen ?? {}, seen)) { return null; }
  return { friendSeen: Object.keys(seen).length > 0 ? seen : FieldValue.delete() };
}

/** The same, for one kept aside: it is written whole. */
export function withFriendSeen({ friendSeen: _old, ...task }: Data, other: Data): Data {
  const seen = task.asYouGo === true && task.poi === other.poi ? seenOf(other) : {};
  return Object.keys(seen).length > 0 ? { ...task, friendSeen: seen } : task;
}

/** A task kept aside, as it is with this content. */
export function withContent(task: Data, content: Content): Data {
  if (sameContent(task, content)) { return task; }
  return { ...Object.fromEntries(Object.entries(task).filter(([key]) => !FIELDS.includes(key))), ...content };
}
