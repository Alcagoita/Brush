import { create } from 'zustand';

/**
 * newTaskSheetStore — visibility state for the New Task bottom sheet.
 *
 * Deliberately NOT screen state. Opening/closing the sheet must never
 * re-render TodayScreen (ring, header, FlatList, all derived values). Only a
 * thin host that subscribes here re-renders on toggle. Callers that just need
 * to open/close (FAB, empty-state CTA) use `useNewTaskSheetStore.getState()`
 * so they never subscribe and never re-render.
 *
 * KAN-526: the sheet has two tabs. It opens on `todo` unless the caller asks
 * for `goOut`; it never remembers the last tab. `openCount` changes on every
 * open, so the host can start each open with fresh drafts.
 */
export type AddSheetTab = 'todo' | 'goOut';

export interface OpenNewTaskSheetOptions {
  tab?: AddSheetTab;
  /** Text for the Go out place field ("Belém"); the user still picks the place. */
  prefillPlace?: string;
  /** KAN-417: the waiting day the Go out tab edits instead of making a new one. */
  editOutingId?: string;
}

interface NewTaskSheetStore {
  visible:      boolean;
  tab:          AddSheetTab;
  prefillPlace: string | undefined;
  editOutingId: string | undefined;
  openCount:    number;
  /** KAN-706: the sheet whose list More details has just saved, so that one, and no other, lets it go. */
  savedList:    { sheet: string } | null;
  listSaved: (sheet: string) => void;
  open:   (options?: OpenNewTaskSheetOptions) => void;
  close:  () => void;
  setTab: (tab: AddSheetTab) => void;
}

export const useNewTaskSheetStore = create<NewTaskSheetStore>((set) => ({
  visible:      false,
  tab:          'todo',
  prefillPlace: undefined,
  editOutingId: undefined,
  openCount:    0,
  savedList:    null,
  listSaved: (sheet) => set({ savedList: { sheet } }),
  open: (options) => set(state => ({
    visible:      true,
    tab:          options?.tab ?? 'todo',
    prefillPlace: options?.prefillPlace,
    editOutingId: options?.editOutingId,
    openCount:    state.openCount + 1,
  })),
  close:  () => set({ visible: false }),
  setTab: (tab) => set({ tab }),
}));
