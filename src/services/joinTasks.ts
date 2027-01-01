/**
 * joinTasks.ts — KAN-707: two tasks one place can solve go together, if the user
 * says yes. Only the rule and the title here: the quick to-do asks, and the save
 * is in firestore/taskLists.ts.
 */

import { COPY, copyIn } from '../constants/copy';
import type { Task } from '../types';
import { asksAsYouGo } from '../utils/visitTypes';
import { financialServiceTaskKind } from './financialServiceKinds';
import { localPoiLabel } from './poiTypeCache';
import { restaurantTaskFoodType } from './restaurantFoodTypes';
import { storeTaskSubtype } from './storeSubtypes';
import { hasList, LINE_MAX, titleOnlyNamesPlace, withoutGoing } from './taskList';

/** What a task says about where it is solved. */
export type TaskPlace = Pick<Task, 'poi' | 'storeSubtype' | 'restaurantFoodType' | 'financialServiceKind' | 'poiBrand' | 'poiNameQuery'>;
type PlacedTask = TaskPlace & Pick<Task, 'title'>;

/**
 * The place one visit would solve this task at, with what older tasks only say
 * in their title. Null when it is never put together with another: a place to
 * visit, or a shop, restaurant or bank that does not say which kind.
 */
export function placeToJoin(task: PlacedTask): TaskPlace | null {
  const { poi, poiBrand, poiNameQuery } = task;
  if (!poi || asksAsYouGo(poi)) { return null; }
  if (poi === 'restaurant') {
    const restaurantFoodType = restaurantTaskFoodType(task);
    return restaurantFoodType ? { poi, restaurantFoodType } : null;
  }
  if (poiBrand) { return { poi, poiBrand }; }
  if (poi === 'store') {
    const storeSubtype = storeTaskSubtype(task);
    return storeSubtype && storeSubtype !== 'any' ? { poi, storeSubtype } : null;
  }
  if (poi === 'bank') { return null; }
  if (poi === 'financial_service') {
    const financialServiceKind = financialServiceTaskKind(task);
    return { poi, ...(financialServiceKind ? { financialServiceKind } : {}) };
  }
  return { poi, ...(poiNameQuery ? { poiNameQuery } : {}) };
}

/** A gym's name in any alphabet, without accents or punctuation. Never empty for a name that is there. */
const nameKey = (name = '') => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim() || name.trim();

const samePlace = (a: TaskPlace | null, b: TaskPlace | null) => !!a && !!b
  && a.poi === b.poi && a.poiBrand === b.poiBrand && a.storeSubtype === b.storeSubtype
  && a.restaurantFoodType === b.restaurantFoodType && a.financialServiceKind === b.financialServiceKind
  && nameKey(a.poiNameQuery) === nameKey(b.poiNameQuery);

function titleIn(copy: typeof COPY, { poi, poiBrand, poiNameQuery, storeSubtype, restaurantFoodType, financialServiceKind }: TaskPlace): string | undefined {
  const names = copy.placeTitles;
  return poiBrand ?? poiNameQuery
    ?? (storeSubtype ? names.shops[storeSubtype] : undefined)
    ?? (restaurantFoodType ? names.restaurants[restaurantFoodType] : undefined)
    ?? (financialServiceKind ? names.financial[financialServiceKind] : undefined)
    ?? names.kinds[poi!] ?? copy.poiCatalogSingular[poi!] ?? (copy.poiCatalog as Record<string, string>)[poi!];
}

/** "Pharmacy", "Shoe shop", "Fnac": the title of a task for everything to do there. */
export const placeTitle = (place: TaskPlace): string => titleIn(COPY, place) ?? localPoiLabel(place.poi!);

/** "Pharmacy", "Go to the shoe shop", in either language: a title that says where and not what. */
export function titleNamesPlace(task: PlacedTask): boolean {
  if (titleOnlyNamesPlace(task.title, task.poi)) { return true; }
  const place = placeToJoin(task) ?? (task.poi ? { poi: task.poi } : null);
  const title = withoutGoing(task.title);
  if (!place || !title) { return false; }
  return [copyIn('en'), copyIn('pt-PT')].some(copy =>
    [titleIn(copy, place), titleIn(copy, { poi: place.poi })].some(name => !!name && withoutGoing(name) === title));
}

/** A day, a time, a trip, a day out or a friend makes it more than simply waiting. */
const simplyWaiting = (task: Task) => !task.done && !task.scheduledDate && !task.time && !task.tripId && !task.outingId
  && !task.sharedWith && !task.sharedFrom;

const writtenAt = (task: Task) => task.createdAt?.toMillis?.() ?? 0;

/** The waiting task a new one can go with: the one with a list, else the newest. */
export function taskToJoin(task: PlacedTask, tasks: readonly Task[]): Task | undefined {
  const place = placeToJoin(task);
  // "Go to the pharmacy" says nothing to put on a list.
  if (!place || titleNamesPlace(task)) { return undefined; }
  return tasks
    // An imported title can be longer than a line, which would cut it.
    .filter(other => simplyWaiting(other) && other.title.trim().length <= LINE_MAX && samePlace(place, placeToJoin(other)))
    .sort((a, b) => Number(hasList(b)) - Number(hasList(a)) || writtenAt(b) - writtenAt(a))[0];
}

/** What a waiting task becomes once another goes with it. */
export interface JoinedTask {
  title: string;
  /** New lines for its one list. */
  things: string[];
  /** Its notes, when they change. */
  notes?: string;
  place: TaskPlace;
}

/**
 * One task and one list. A task with a list gives only its things: its title
 * would say the same errand twice, so it goes to the notes and nothing written
 * is lost. One without a list gives its title. A title that already names the
 * place stays. `listed`: the things written with the new task.
 */
export function joined(waiting: Task, title: string, listed: readonly string[] = []): JoinedTask {
  const stays = titleNamesPlace(waiting);
  const listHeld = hasList(waiting);
  const noted = [!stays && listHeld ? waiting.title : '', listed.length > 0 ? title : ''].filter(Boolean);
  const place = placeToJoin(waiting)!;
  return {
    title: stays ? waiting.title : placeTitle(place),
    things: [...(stays || listHeld ? [] : [waiting.title]), ...(listed.length > 0 ? listed : [title])],
    ...(noted.length > 0 ? { notes: [waiting.description, ...noted].filter(Boolean).join('\n') } : {}),
    place,
  };
}
