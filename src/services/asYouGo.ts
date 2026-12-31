/**
 * asYouGo.ts — KAN-708: "Just one, or as you go?". One task for a whole walk:
 * each place on the way is marked as seen and the task stays open until the
 * user brushes it on Today. Only rules here: the marks are in
 * seenPlaces.ts, and making one in seenMarks.ts.
 */

import type { NearbyPlace } from './maps';
import type { Task } from '../types';
import { normalize } from './poiInference';
import { isSeen, seenPlaces, type MarkedPlace } from './seenPlaces';

/** The kinds of place people go to only to see. */
const VISIT_POI_TYPES: ReadonlySet<string> = new Set([
  'historical_landmark', 'heritage_landmark', 'tourist_attraction', 'viewpoint', 'bridge', 'lighthouse', 'plaza',
  'museum', 'art_gallery', 'church', 'mosque', 'synagogue', 'cemetery',
  'park', 'botanical_garden', 'nature_preserve', 'beach', 'waterfall', 'lake', 'river', 'mountain', 'island',
]);

/** One of these is usually the whole plan. */
const ONE_IS_THE_PLAN: ReadonlySet<string> = new Set(['museum', 'beach']);

export const asksAsYouGo = (poi: string | null | undefined): boolean => VISIT_POI_TYPES.has(poi ?? '');

/** Its place could have been changed by an app that does not know the answer: then the answer says nothing. */
export const isAsYouGo = (task: Pick<Task, 'asYouGo' | 'poi'>): boolean => task.asYouGo === true && asksAsYouGo(task.poi);

// ─── Which answer comes picked ────────────────────────────────────────────────

const words = (text: string) => text.split(' ').filter(Boolean);
/** Kinds of place, as `normalize` leaves the words. */
const ONE_EN = new Set(words(
  'landmark monument sight attraction place spot site viewpoint lookout bridge lighthouse square museum gallery church cathedral '
  + 'chapel mosque synagogue cemetery park garden reserve beach waterfall lake river mountain island castle palace tower',
));
const ONE_PT = new Set(words(
  'monumento ponto atracao sitio local miradouro ponte farol praca museu galeria igreja catedral capela mesquita sinagoga '
  + 'cemiterio parque jardim reserva praia cascata lago rio montanha ilha castelo palacio torre',
));
const SEVERAL = new Set(words(
  'landmarks monuments sights attractions places spots sites viewpoints lookouts bridges lighthouses squares museums galleries churches '
  + 'cathedrals chapels mosques synagogues cemeteries parks gardens reserves beaches waterfalls lakes rivers mountains islands castles '
  + 'palaces towers '
  + 'monumentos pontos atracoes sitios locais miradouros pontes farois pracas museus galerias igrejas catedrais capelas mesquitas '
  + 'sinagogas cemiterios parques jardins reservas praias cascatas lagos rios montanhas ilhas castelos palacios torres',
));
const EXPLORING = new Set(words('explore wander sightseeing explorar passear turismo'));
/** Going to see, and what says nothing about which one. */
const PLAIN = new Set(words(
  'go going to the a an at by into some any see visit look check out walk stop i want need have must of and old historic historical '
  + 'heritage nature botanical art tourist public city town nice beautiful today tomorrow weekend this '
  + 'ir vou ver visitar conhecer dar passar pelo pela no na um uma o ao de do da dos das e que quero preciso tenho algum alguma '
  + 'interesse historico historica natural botanico arte turistico turistica publico antigo antiga bonito bonita hoje amanha',
));
const THE_PT = new Set(words('o a ao no na pelo pela'));
/** "Landmarks in Belém": from here on it is an area, not the place. */
const AREA = /\b(in|near|around|em|perto|with|com)\b.*$/;

/** "See Torre de Belém", "Go to the park": a title that names one place. Only decides which answer comes picked. */
function namesOnePlace(title: string): boolean {
  const text = normalize(title);
  const all = words(text);
  if (all.some(word => SEVERAL.has(word))) { return false; }
  // "A church" is any of them; "a igreja" is that one.
  if (all.some((word, i) => (ONE_EN.has(word) && all[i - 1] === 'the') || (ONE_PT.has(word) && THE_PT.has(all[i - 1])))) { return true; }
  if (all.some(word => EXPLORING.has(word))) { return false; }
  return words(text.replace(AREA, '')).some(word => !ONE_EN.has(word) && !ONE_PT.has(word) && !PLAIN.has(word));
}

export const asYouGoComesPicked = (title: string, poi: string | null | undefined): boolean =>
  asksAsYouGo(poi) && !ONE_IS_THE_PLAN.has(poi!) && !namesOnePlace(title);

// ─── What is still to see ─────────────────────────────────────────────────────

/** The places this task can still show: on one that stays open, those not marked. */
export const unseenPlaces = <P extends MarkedPlace>(task: Task, places: P[]): P[] =>
  (isAsYouGo(task) && seenPlaces(task.id).length > 0 ? places.filter(place => !isSeen(task.id, place)) : places);

/** The user can go there for this task: not marked already. */
export const canStillSee = (task: Task, place: NearbyPlace): boolean => !isAsYouGo(task) || !isSeen(task.id, place);
