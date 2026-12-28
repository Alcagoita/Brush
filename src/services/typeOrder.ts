/**
 * KAN-647. The order cuisines and shop kinds are offered in. The API ranks them
 * by what the user's country has (typeOrderRefresh.ts asks); the phone keeps
 * the last answer, so the pickers work offline and never wait for it. The
 * pickers import this file only, so it stays free of location and network.
 */
import * as SQLite from 'expo-sqlite';
import { reportHandledError } from './crashlytics';

export interface TypeOrder {
  food_cuisine: readonly string[];
  store_kind: readonly string[];
}

/** Used until the API has answered once, and where a country has no order yet. */
export const DEFAULT_TYPE_ORDER: TypeOrder = {
  food_cuisine: [
    'portuguese', 'mediterranean', 'asian', 'bbq', 'pizza', 'burger', 'seafood', 'italian', 'sushi',
    'brazilian', 'indian', 'steak', 'vegetarian', 'mexican', 'healthy', 'thai', 'fondue', 'gluten_free',
  ],
  store_kind: [
    'clothing', 'electronics', 'hardware', 'furniture', 'jewelry', 'shoes', 'home', 'eyewear_and_optician',
    'beauty', 'phone', 'sports', 'books', 'music_and_dvd', 'pet', 'wine_and_spirits', 'bicycle', 'toys', 'gift',
    'cards_and_stationery', 'discount_store', 'household_supplies', 'coffee_supplies', 'club_store',
  ],
};

const DB_NAME = 'type_order.db';
export interface HeldOrder extends TypeOrder {
  lat: number;
  lng: number;
  fetchedAt: number;
}

let db: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    const database = SQLite.openDatabaseSync(DB_NAME);
    database.execSync('CREATE TABLE IF NOT EXISTS type_order (id INTEGER PRIMARY KEY, json TEXT NOT NULL);');
    db = database;
  }
  return db;
}

export function readHeldTypeOrder(): HeldOrder | null {
  try {
    const row = getDb().getFirstSync<{ json: string }>('SELECT json FROM type_order WHERE id = 1');
    const held = row ? JSON.parse(row.json) as HeldOrder : null;
    return held && Array.isArray(held.food_cuisine) && Array.isArray(held.store_kind) ? held : null;
  } catch (err) {
    reportHandledError('[typeOrder] read failed', err);
    return null;
  }
}

/** The order to show now. Never waits and never throws. */
export function getTypeOrder(): TypeOrder {
  const held = readHeldTypeOrder();
  return {
    food_cuisine: held?.food_cuisine.length ? held.food_cuisine : DEFAULT_TYPE_ORDER.food_cuisine,
    store_kind: held?.store_kind.length ? held.store_kind : DEFAULT_TYPE_ORDER.store_kind,
  };
}

export function saveTypeOrder(held: HeldOrder): void {
  getDb().runSync(
    'INSERT INTO type_order (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json',
    [JSON.stringify(held)],
  );
}

/** `items` in the ranked order; anything unranked keeps its place at the end. */
export function inOrder<T extends string>(items: readonly T[], ranked: readonly string[]): T[] {
  const place = (item: T) => {
    const index = ranked.indexOf(item);
    return index === -1 ? ranked.length : index;
  };
  return [...items].sort((a, b) => place(a) - place(b));
}

/** Test-only: drops the cached db handle so the next call re-opens fresh. */
export function __resetTypeOrderDbForTests(): void {
  db = null;
}
