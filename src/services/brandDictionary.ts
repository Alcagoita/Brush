import type { PoiType } from '../types';
import { normalize } from './poiInference';

export type BrandDefinition = {
  /** Canonical value persisted in tasks and in D1's poi.brand column. */
  name: string;
  /** Recognised source/title variants. They always resolve to `name`. */
  aliases: string[];
  /** Omit from free-form task-title inference, but keep available to pick. */
  ambiguousInTitle?: boolean;
};

const BRAND_DICTIONARY = require('../constants/brandDictionary.json') as Partial<Record<PoiType, BrandDefinition[]>>;

export const BRAND_SUGGESTION_LIMIT = 6;

function definitionsForType(poiType: string | null | undefined): BrandDefinition[] {
  if (!poiType) { return []; }
  return BRAND_DICTIONARY[poiType as PoiType] ?? [];
}

/** Canonical persisted/display values, in the curated order from the shared JSON. */
export function brandsForType(poiType: string | null | undefined): string[] {
  return definitionsForType(poiType).map(brand => brand.name);
}

function compact(value: string): string {
  return normalize(value).replace(/\s/g, '');
}

function matchScore(value: string, query: string): number | null {
  const normalizedValue = normalize(value);
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) { return 0; }

  const compactValue = compact(value);
  const compactQuery = compact(query);
  const words = normalizedValue.split(' ');

  if (normalizedValue === normalizedQuery || compactValue === compactQuery) { return 0; }
  if (words.some(word => word.startsWith(normalizedQuery))) { return 1; }
  if (normalizedValue.startsWith(normalizedQuery) || compactValue.startsWith(compactQuery)) { return 2; }
  if (words.some(word => word.includes(normalizedQuery))) { return 3; }
  if (normalizedValue.includes(normalizedQuery) || compactValue.includes(compactQuery)) { return 4; }
  return null;
}

export function getBrandSuggestions(
  poiType: string | null | undefined,
  query: string,
  limit: number = BRAND_SUGGESTION_LIMIT,
): string[] {
  const brands = brandsForType(poiType);
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) { return brands.slice(0, limit); }

  return brands
    .map((brand, index) => ({ brand, index, score: matchScore(brand, query) }))
    .filter((match): match is { brand: string; index: number; score: number } => match.score != null)
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map(match => match.brand)
    .slice(0, limit);
}

export function getCanonicalBrand(
  poiType: string | null | undefined,
  value: string,
): string | null {
  const normalizedValue = normalize(value);
  if (!normalizedValue) { return null; }
  const compactValue = compact(value);
  return definitionsForType(poiType).find(brand =>
    [brand.name, ...brand.aliases].some(candidate => (
      normalize(candidate) === normalizedValue || compact(candidate) === compactValue
    )),
  )?.name ?? null;
}

/** True only for a canonical value valid for this exact POI type. */
export function isCanonicalBrandForType(
  poiType: string | null | undefined,
  value: string | null | undefined,
): boolean {
  return typeof value === 'string' && definitionsForType(poiType).some(brand => brand.name === value);
}

/**
 * Resolves a canonical brand when one of its explicit aliases occurs as a
 * whole word/phrase in human text. Longest match wins so a full legal bank
 * name is never shadowed by a short abbreviation.
 */
export function findBrandInText(
  poiType: string | null | undefined,
  text: string,
): string | null {
  const normalizedText = normalize(text);
  if (!normalizedText) { return null; }
  const haystack = ` ${normalizedText} `;
  let best: { name: string; length: number } | null = null;
  for (const brand of definitionsForType(poiType)) {
    if (poiType === 'store' && brand.ambiguousInTitle) { continue; }
    for (const candidate of [brand.name, ...brand.aliases]) {
      const normalizedCandidate = normalize(candidate);
      if (!normalizedCandidate || !haystack.includes(` ${normalizedCandidate} `)) { continue; }
      if (!best || normalizedCandidate.length > best.length) {
        best = { name: brand.name, length: normalizedCandidate.length };
      }
    }
  }
  return best?.name ?? null;
}

/** The two task kinds that require a canonical chain instead of generic nearby results. */
export function poiTypeRequiresBrand(poiType: string | null | undefined): poiType is 'gym' | 'bank' {
  return poiType === 'gym' || poiType === 'bank';
}

/**
 * A gym may be saved with no chain at all: "any gym" (KAN-544). A bank may not,
 * because a bank task is about your bank.
 */
export function poiTypeAllowsAnyBrand(poiType: string | null | undefined): poiType is 'gym' {
  return poiType === 'gym';
}

/** Store brands are optional, unlike the required Gym/Bank choices. */
export function poiTypeSupportsBrand(poiType: string | null | undefined): poiType is 'gym' | 'bank' | 'store' {
  return poiTypeRequiresBrand(poiType) || poiType === 'store';
}

/** Detects a Gym/Bank brand title and returns both the type and canonical value. */
export function findRequiredBrandInText(text: string): { poiType: 'gym' | 'bank'; brand: string } | null {
  for (const poiType of ['gym', 'bank'] as const) {
    const brand = findBrandInText(poiType, text);
    if (brand) return { poiType, brand };
  }
  return null;
}

type BrandTaskLike = { poi?: string | null; poiBrand?: string | null; poiNameQuery?: string | null };
type BrandPlaceLike = { brand?: string | null; name?: string | null };

/** Longest name a user may type for "Your gym" (KAN-544). */
export const GYM_NAME_MAX = 60;

/**
 * Does a served place name answer what the user typed? Every word typed must
 * be a whole word of the name, ignoring case, accents and punctuation:
 * "Walk to Fitness" finds "Walk to Fitness", "Fitness" finds "Fitness UP
 * Odivelas" but not "Fitnessworx". This reads the user's own words; it never
 * rewrites what the API served (KAN-544).
 */
export function placeNameMatchesQuery(name: string | null | undefined, query: string | null | undefined): boolean {
  const wanted = normalize(query ?? '').split(' ').filter(Boolean);
  if (wanted.length === 0) { return false; }
  const words = new Set(normalize(name ?? '').split(' ').filter(Boolean));
  return wanted.every(word => words.has(word));
}

/** Uses the canonical value already returned by the Worker; never guesses from a place name. */
export function brandTaskMatchesPlace(task: BrandTaskLike, place: BrandPlaceLike): boolean {
  if (!poiTypeSupportsBrand(task.poi)) { return true; }
  if (typeof task.poiBrand === 'string' && task.poiBrand.length > 0) {
    return task.poiBrand === place.brand;
  }
  // "Your gym": the name the user typed, matched against the served name.
  if (poiTypeAllowsAnyBrand(task.poi) && typeof task.poiNameQuery === 'string' && task.poiNameQuery.trim().length > 0) {
    return placeNameMatchesQuery(place.name, task.poiNameQuery);
  }
  // No brand on the task: a store or an "any gym" task takes every place of
  // the type; a bank task never does.
  return !poiTypeRequiresBrand(task.poi) || poiTypeAllowsAnyBrand(task.poi);
}

export function filterBrandPlacesForTasks<T extends BrandPlaceLike>(
  poiType: string,
  places: T[],
  tasks: readonly BrandTaskLike[],
): T[] {
  if (!poiTypeSupportsBrand(poiType)) { return places; }
  const relevantTasks = tasks.filter(task => task.poi === poiType);
  return places.filter(place => relevantTasks.some(task => brandTaskMatchesPlace(task, place)));
}
