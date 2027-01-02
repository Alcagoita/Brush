/**
 * useLookingLine — KAN-720. What the Lantern says while Nearby is empty only
 * because nothing has answered yet: that I am checking, or that I couldn't.
 * Saying nothing there reads as "there is nothing around you".
 */
import { useCallback, useEffect, useState } from 'react';

/** A search that answers sooner than this says nothing, so the line never flashes. */
export const LOOKING_DELAY_MS = 600;

export function useLookingLine({ waiting, looking, noAnswer, search }: {
  /** Nearby is empty, and an open task with a place has no answer yet. */
  waiting: boolean;
  looking: boolean;
  noAnswer: boolean;
  search: () => Promise<boolean>;
}): { line: 'looking' | 'noAnswer' | null; tryAgain: () => void } {
  const [late, setLate] = useState(false);
  // A tap is answered at once, without the delay.
  const [retrying, setRetrying] = useState(false);
  const checking = waiting && looking;

  useEffect(() => {
    if (!checking) { return; }
    const timer = setTimeout(() => setLate(true), LOOKING_DELAY_MS);
    return () => { clearTimeout(timer); setLate(false); };
  }, [checking]);

  const tryAgain = useCallback(() => {
    setRetrying(true);
    void search().finally(() => setRetrying(false));
  }, [search]);

  if (checking && (late || retrying)) { return { line: 'looking', tryAgain }; }
  return { line: waiting && noAnswer ? 'noAnswer' : null, tryAgain };
}
