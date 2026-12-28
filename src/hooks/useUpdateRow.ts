/**
 * useUpdateRow — KAN-682: Today's quiet row "I need an update", while something
 * was refused because this Brush is too old. Hidden with the ×, it stays hidden
 * for this version, and a mark beside the greeting takes its place (`hidden`):
 * the user can always see why something isn't working (owner, 2026-12-27).
 */
import { useCallback, useMemo, useState } from 'react';
import { APP_VERSION, openStore, useUpdateNeeded } from '../services/appUpdate';
import { readPrompt, writePrompt } from '../services/dayPrompts';

const KEY = 'updateRowHidden';

export interface UpdateRow {
  open: () => void;
  hide: () => void;
}

export function useUpdateRow(): { row: UpdateRow | null; hidden: boolean } {
  const { any } = useUpdateNeeded();
  const [hidden, setHidden] = useState(() => readPrompt<string | null>(KEY, null) === APP_VERSION);
  const hide = useCallback(() => {
    setHidden(true);
    writePrompt(KEY, APP_VERSION);
  }, []);
  const show = any && !hidden;
  const row = useMemo(() => (show ? { open: openStore, hide } : null), [show, hide]);
  return { row, hidden: any && hidden };
}
