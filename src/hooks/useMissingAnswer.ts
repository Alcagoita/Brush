/**
 * useMissingAnswer — KAN-704
 *
 * "Add it" always answers: it saves, or it points at the one thing still missing.
 * Shared by the quick to-do and the full form, which say where each line goes and
 * how to bring it into view.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, type LayoutChangeEvent, type View } from 'react-native';
import { COPY } from '../constants/copy';
import { isCanonicalBrandForType, poiTypeAllowsAnyBrand, poiTypeRequiresBrand } from '../services/brandDictionary';
import type { StoreSubtype } from '../services/storeSubtypes';

export type MissingAnswer = 'title' | 'place' | 'shop' | 'bank' | 'gym';

interface PlaceAnswer {
  poi: string | null;
  storeDetailMode: 'type' | 'brand';
  storeSubtype: StoreSubtype | null;
  poiBrand: string | null;
  gymChoice: 'any' | 'chain' | 'name';
  gymName: string;
}

/** What the "where" still needs before the to-do can be saved, or null. */
export function missingPlaceAnswer(
  { poi, storeDetailMode, storeSubtype, poiBrand, gymChoice, gymName }: PlaceAnswer,
): Exclude<MissingAnswer, 'title'> | null {
  if (!poi) { return 'place'; }
  if (poi === 'store') {
    const answered = storeDetailMode === 'brand'
      ? isCanonicalBrandForType('store', poiBrand)
      : Boolean(storeSubtype && storeSubtype !== 'any');
    return answered ? null : 'shop';
  }
  if (!poiTypeRequiresBrand(poi) || isCanonicalBrandForType(poi, poiBrand)) { return null; }
  if (!poiTypeAllowsAnyBrand(poi)) { return 'bank'; }
  // "Any gym", or "Your gym" with a name typed, needs no chain (KAN-544).
  return gymChoice === 'any' || (gymChoice === 'name' && gymName.trim()) ? null : 'gym';
}

function lineFor(missing: MissingAnswer, matches: number): string {
  const copy = COPY.newTaskSheet.missing;
  if (missing !== 'place') { return copy[missing]; }
  return matches === 2 ? copy.either : matches > 2 ? copy.several : copy.place;
}

interface Options {
  title: string;
  /** The form is on show. It keeps nothing between two openings, and never saves while away. */
  open?: boolean;
  /** The guess has answered for this title, and what follows from it is filled in. */
  guessed: boolean;
  /** What the place still needs, or null. */
  missing: Exclude<MissingAnswer, 'title'> | null;
  /** How many places fit this title, when the app would not choose. */
  matches: number;
  /** "Add it" was tapped before the guess had answered. The form keeps this, so
   *  that anything the user answers after the tap calls it off. */
  waiting: boolean;
  setWaiting: (waiting: boolean) => void;
  /** Everything is there: save it. */
  save: () => void;
  /** Bring the question into view (or, for the title, put the cursor in it). */
  pointAt: (missing: MissingAnswer) => void;
}

export interface MissingLineState {
  at: MissingAnswer;
  text: string;
  /** "Add it" was tapped with this missing. */
  strong: boolean;
  /** The guess is being worked out again: the line keeps its room and says nothing. */
  silent: boolean;
}

export function useMissingAnswer({ title, open = true, guessed, missing, matches, waiting, setWaiting, save, pointAt }: Options) {
  const written = title.trim().length > 0;
  const current: MissingAnswer | null = written ? missing : 'title';
  /** What "Add it" last pointed at. */
  const [pointed, setPointed] = useState<MissingAnswer | null>(null);

  // Still writing: an earlier tap no longer speaks for this title.
  useEffect(() => {
    setPointed(null);
    setWaiting(false);
  }, [title, open, setWaiting]);

  const answer = useCallback(() => {
    if (!current) { save(); return; }
    setPointed(current);
    pointAt(current);
    AccessibilityInfo.announceForAccessibility(lineFor(current, matches));
  }, [current, matches, save, pointAt]);

  const add = useCallback(() => {
    if (written && missing && !guessed) { setWaiting(true); return; }
    answer();
  }, [written, missing, guessed, setWaiting, answer]);

  useEffect(() => {
    if (!waiting || !guessed || !open) { return; }
    setWaiting(false);
    answer();
  }, [waiting, guessed, open, setWaiting, answer]);

  // Without this the sheet, which stands on its bottom edge, would jump at every pause in the typing.
  const lastRef = useRef<MissingLineState | null>(null);
  let line: MissingLineState | null = null;
  if (current && (current === 'title' ? pointed === 'title' : guessed)) {
    line = { at: current, text: lineFor(current, matches), strong: pointed === current, silent: false };
  } else if (written && !guessed && lastRef.current && lastRef.current.at !== 'title') {
    line = { ...lastRef.current, strong: false, silent: true };
  }
  useEffect(() => { lastRef.current = line; });

  return { add, line };
}

/**
 * Scrolls to the open question about the shop, bank or gym. It can be so new that
 * it has no position yet: then the scroll waits for its layout. `scrollTo` must be stable.
 */
export function useDetailTarget(scrollTo: (y: number) => void) {
  const yRef = useRef<number | null>(null);
  const dueRef = useRef(false);

  const ref = useCallback((view: View | null) => {
    if (view) { return; }
    yRef.current = null;
    dueRef.current = false;
  }, []);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    yRef.current = e.nativeEvent.layout.y;
    if (!dueRef.current) { return; }
    dueRef.current = false;
    scrollTo(yRef.current);
  }, [scrollTo]);
  const reach = useCallback(() => {
    if (yRef.current === null) { dueRef.current = true; return; }
    scrollTo(yRef.current);
  }, [scrollTo]);

  return { ref, onLayout, reach };
}
