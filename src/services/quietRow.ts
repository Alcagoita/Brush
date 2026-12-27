/**
 * quietRow.ts — KAN-504: Today's quiet-row slot, between Nearby and the list.
 * It shows at most one row. Each ticket that adds a row adds a candidate
 * here, never a second row.
 *
 * The order, highest first (KAN-504, owner 2026-12-08):
 *   update         — "I need an update", first so nothing hides why a feature is not working (KAN-682)
 *   friend         — a friend brushed something your way (KAN-505)
 *   location       — "I can't see where you are" (KAN-641)
 *   tripOffer      — far from home, "On a trip?" (KAN-524)
 *   comingUp       — the days before a day out (KAN-530) or a trip (KAN-507)
 *   unplannedDay   — the memory of a day nobody set up (KAN-532)
 *   favourite      — the favourite question (KAN-525)
 *   notifications  — "Shall I tell you when you're near?" (KAN-656)
 *   cluster        — things close together, or the nearest place (KAN-504)
 */

export const QUIET_ROW_ORDER = [
  'update', 'friend', 'location', 'tripOffer', 'comingUp', 'unplannedDay', 'favourite', 'notifications', 'cluster',
] as const;

export type QuietRowKind = typeof QUIET_ROW_ORDER[number];

export interface QuietRowCandidate {
  kind: QuietRowKind;
}

function rank(kind: QuietRowKind): number {
  return QUIET_ROW_ORDER.indexOf(kind);
}

/** The one row the slot shows, or null. Absent candidates are null. */
export function pickQuietRow<T extends QuietRowCandidate>(candidates: ReadonlyArray<T | null | undefined>): T | null {
  let best: T | null = null;
  for (const candidate of candidates) {
    if (candidate && (!best || rank(candidate.kind) < rank(best.kind))) { best = candidate; }
  }
  return best;
}

/** No candidate above `kind` wants the slot — a row that paces itself only counts a day it really showed. */
export function quietSlotFreeFor(kind: QuietRowKind, candidates: ReadonlyArray<QuietRowCandidate | null | undefined>): boolean {
  return candidates.every(candidate => !candidate || rank(candidate.kind) >= rank(kind));
}
