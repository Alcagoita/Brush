/**
 * KAN-605 — the places shown while we are still getting to know a town.
 *
 * The Worker asks Google and hands them over with the coverage answer. They are
 * kept here only until our own data for the town is ready (30 days at most),
 * apart from the habitat cache: never merged with our places, never synced.
 */
import * as SQLite from 'expo-sqlite';
import { getDistanceMeters } from './geoDistance';
import type { NearbyPlace } from './maps';
import { reportHandledError } from './crashlytics';

export interface FirstPlace { id: string; name: string; lat: number; lng: number }

export interface HeldTown {
  placeId: string;
  /** Where the first answer was asked from. */
  lat: number;
  lng: number;
  savedAt: number;
  places: Record<string, FirstPlace[]>;
}

const DB_NAME = 'first_places.db';
const KEEP_MS = 30 * 24 * 60 * 60 * 1_000;
/** The radius the Worker searched: further than this, they say nothing about where the user is. */
const TOWN_REACH_M = 5_000;

let db: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    const database = SQLite.openDatabaseSync(DB_NAME);
    database.execSync('CREATE TABLE IF NOT EXISTS first_places (id INTEGER PRIMARY KEY CHECK (id = 1), town_json TEXT NOT NULL);');
    db = database;
  }
  return db;
}

function read(): HeldTown | null {
  try {
    const row = getDb().getFirstSync<{ town_json: string }>('SELECT town_json FROM first_places WHERE id = 1');
    return row ? (JSON.parse(row.town_json) as HeldTown) : null;
  } catch (err) {
    reportHandledError('[firstPlaces] load failed', err);
    return null;
  }
}

/** The held town around this position, or null. Forgets one that is too old. */
export function loadTown(lat: number, lng: number): HeldTown | null {
  const town = read();
  if (!town) { return null; }
  if (Date.now() - town.savedAt > KEEP_MS) {
    forgetTown();
    return null;
  }
  return getDistanceMeters(lat, lng, town.lat, town.lng) <= TOWN_REACH_M ? town : null;
}

/** Keeps what the Worker sent. Each type arrives whole, so it replaces the held list. */
export function keepTown(placeId: string, lat: number, lng: number, places: Record<string, FirstPlace[]>): HeldTown {
  const held = read();
  const same = held?.placeId === placeId ? held : null;
  const town: HeldTown = {
    placeId,
    lat: same?.lat ?? lat,
    lng: same?.lng ?? lng,
    savedAt: same?.savedAt ?? Date.now(),
    places: { ...same?.places, ...places },
  };
  try {
    getDb().runSync(
      'INSERT INTO first_places (id, town_json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET town_json = excluded.town_json',
      [JSON.stringify(town)],
    );
  } catch (err) {
    reportHandledError('[firstPlaces] save failed', err);
  }
  return town;
}

export function forgetTown(): void {
  try {
    getDb().runSync('DELETE FROM first_places');
  } catch (err) {
    reportHandledError('[firstPlaces] delete failed', err);
  }
}

/** One type's held places within reach of the user, nearest first. */
export function townPlacesAround(
  town: HeldTown, type: string, lat: number, lng: number, radiusMeters: number, limit: number,
): NearbyPlace[] {
  return (town.places[type] ?? [])
    .map(p => ({
      placeId: `google:${p.id}`,
      name: p.name,
      nameOriginal: p.name,
      lat: p.lat,
      lng: p.lng,
      distanceMeters: getDistanceMeters(lat, lng, p.lat, p.lng),
      brand: null,
    }))
    .filter(p => p.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);
}

/** Test-only: drops the cached db handle. */
export function __resetFirstPlacesDbForTests(): void {
  db = null;
}
