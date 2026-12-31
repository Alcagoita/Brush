/**
 * sharedContent.ts — KAN-711: what the two copies of a shared task have in
 * common, and how two changes to it become one. Only words and rules; the reads
 * and writes are in friendTasks.ts.
 *
 * `synced`, on the share, is the content both copies last agreed on. Whatever
 * differs from it is a change, so the same change twice, or two in the wrong
 * order, end the same.
 */
import { isDeepStrictEqual } from 'util';
import { FieldValue } from 'firebase-admin/firestore';
import financialServiceKinds from '../../src/constants/financialServiceKindDictionary.json';
import restaurantFoods from '../../src/constants/restaurantFoodDictionary.json';
import storeSubtypes from '../../src/constants/storeSubtypeDictionary.json';

type Data = Record<string, unknown>;

export interface Line { text: string; at: number; painted?: boolean; paintedAt?: number }
type Lines = Record<string, Line>;
/** The fields below, only those that have a value. */
export type Content = Data & { list?: Lines };

/** One answer to "where": taken together, so a brand never ends on another kind of place. */
const PLACE = ['poi', 'poiBrand', 'poiNameQuery', 'storeSubtype', 'restaurantFoodType', 'financialServiceKind'];
const GROUPS = [['title'], ['description'], PLACE];
const FIELDS = [...GROUPS.flat(), 'list'];

const LINE_MAX = 200;
/** What is still read of a list that got past that before it was shared. */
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
};

const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const isMap = (value: unknown): value is Data => typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/.test(id) && !(id in {});

export const sizeOf = ({ list = {} }: Content) => Object.keys(list).length;

export const fits = ({ list = {} }: Content) => Object.keys(list).length <= LINES_MAX
  && Object.values(list).reduce((sum, line) => sum + line.text.length, 0) <= LIST_MAX;

/** One painted on a phone after another took it out has no words left, and is no line. */
function linesOf(list: unknown, otherwise: Lines): Lines {
  if (list == null) { return {}; }
  if (!isMap(list) || Object.keys(list).length > LINES_MAX) { return otherwise; }
  const lines: Lines = {};
  for (const [id, line] of Object.entries(list)) {
    if (!isId(id) || line == null || (isMap(line) && (line.text == null || line.text === ''))) { continue; }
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
  return fits({ list: lines }) ? lines : otherwise;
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
  return withList(Object.assign({}, ...rest), linesOf(task.list, otherwise.list ?? {}));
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
 */
export function merge(synced: Content, a: Content, b: Content, aNewer: boolean, now: number): Content {
  const settle = <T>(was: T | undefined, one: T, other: T): T =>
    (isDeepStrictEqual(one, was) ? other : isDeepStrictEqual(other, was) || aNewer ? one : other);

  const rest = Object.assign({}, ...GROUPS.map(group => settle(pick(synced, group), pick(a, group), pick(b, group))));
  const [was, one, other] = [synced.list ?? {}, a.list ?? {}, b.list ?? {}];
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
  const changed = FIELDS.filter(key => !isDeepStrictEqual(has[key], content[key]));
  if (changed.length === 0) { return null; }
  return Object.fromEntries(changed.map(key => [key, content[key] ?? FieldValue.delete()]));
}

/** A task kept aside, as it is with this content. */
export function withContent(task: Data, content: Content): Data {
  if (sameContent(task, content)) { return task; }
  return { ...Object.fromEntries(Object.entries(task).filter(([key]) => !FIELDS.includes(key))), ...content };
}

// ─── A change to the list, as the app asks for it ─────────────────────────────

export interface ListChange {
  add: Lines;
  /** New words, by line. */
  edit: Record<string, string>;
  remove: string[];
  /** The same change sent again has the same id, and counts once. */
  id?: string;
  /** Another place: the list ends, and `add` is the one of the new place. */
  place?: Data;
  /** `add` is something just taken out and put back: nothing new to tell the other of. */
  back?: true;
}

const isWords = (text: unknown): text is string => typeof text === 'string' && !!text.trim();
const words = (text: string) => text.trim().slice(0, LINE_MAX);

/** Null when it is not a change this app could have sent. */
export function readChange(data: Data): ListChange | null {
  const { add = {}, edit = {}, remove = [], place, changeId } = data;
  if (!isMap(add) || !isMap(edit) || !Array.isArray(remove) || (place != null && !isMap(place)) || (changeId != null && !isId(changeId))) { return null; }
  const changed = [...Object.keys(add), ...Object.keys(edit), ...remove];
  if (changed.length > LINES_MAX || !changed.every(isId)) { return null; }
  const added = Object.entries(add) as [string, Data | null][];
  if (!added.every(([, line]) => isWords(line?.text)) || !Object.values(edit).every(isWords)) { return null; }
  if (place != null && !PLACE.every(key => place[key] == null || IS_VALID[key](place[key]))) { return null; }
  return {
    add: Object.fromEntries(added.map(([id, line]) => [id, { text: words(line!.text as string), at: number(line!.at) }])),
    edit: Object.fromEntries(Object.entries(edit as Record<string, string>).map(([id, text]) => [id, words(text)])),
    remove,
    ...(changeId != null ? { id: changeId } : {}),
    ...(place != null ? { place: pick(place, PLACE) } : {}),
    ...(data.back === true ? { back: true as const } : {}),
  };
}

export function changed(content: Content, { add, edit, remove, place }: ListChange): Content {
  const { list: held = {}, ...rest } = content;
  // Already at that place: a first try got through, or the friend was quicker. What is there now belongs to it.
  const isThere = place != null && place.poi === rest.poi;
  // Sent twice, a line already there stays as it is.
  const kept = Object.entries(place && !isThere ? {} : held)
    .filter(([id]) => !remove.includes(id))
    .map(([id, line]) => {
      const text = edit[id] ?? (isThere ? add[id]?.text : undefined);
      return [id, text ? { ...line, text } : line];
    });
  const where = place ?? pick(rest, PLACE);
  return withList({ ...pick(rest, ['title', 'description']), ...where }, { ...add, ...Object.fromEntries(kept) });
}
