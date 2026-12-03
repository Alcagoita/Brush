/**
 * NewTaskSheetHost — render boundary for the New Task sheet.
 *
 * Subscribes to `useNewTaskSheetStore` so that opening/closing the sheet
 * re-renders ONLY this host (and the sheet), never the parent TodayScreen.
 * TodayScreen renders this once with stable props and is never re-rendered by
 * a sheet toggle — the close-freeze was the whole screen re-committing on a
 * visibility flip that changed nothing on screen.
 *
 * KAN-526: the host renders the two tabs' bodies. The to-do form lives in
 * NewTaskSheet; the Go out body (KAN-414) is mounted the first time its tab
 * is shown in an open, stays mounted until the next open (so its draft
 * survives a switch and the sheet slides out intact), then starts fresh.
 */

import React, { useEffect, useState } from 'react';
import NewTaskSheet from './NewTaskSheet';
import GoOutSheetBody from './day/GoOutSheetBody';
import { useGoOut } from '../hooks/useGoOut';
import { useTheme } from '../theme';
import { useNewTaskSheetStore } from '../store/newTaskSheetStore';
import type { Category } from '../types';

interface Props {
  uid: string;
  customCategories: Category[];
  /** Fired after a task is created so the Today list can refresh. */
  onTaskAdded: () => void;
}

function GoOutTab({ active, prefillPlace, onDone }: { active: boolean; prefillPlace?: string; onDone: () => void }) {
  const { language } = useTheme();
  const goOut = useGoOut({ onDone, language, initialQuery: prefillPlace });
  return <GoOutSheetBody goOut={goOut} active={active} />;
}

export default function NewTaskSheetHost({ uid, customCategories, onTaskAdded }: Props) {
  const visible      = useNewTaskSheetStore(s => s.visible);
  const close        = useNewTaskSheetStore(s => s.close);
  const tab          = useNewTaskSheetStore(s => s.tab);
  const setTab       = useNewTaskSheetStore(s => s.setTab);
  const prefillPlace = useNewTaskSheetStore(s => s.prefillPlace);
  const openCount    = useNewTaskSheetStore(s => s.openCount);

  // The open in which the Go out body was first shown.
  const [goOutOpen, setGoOutOpen] = useState<number | null>(null);
  useEffect(() => {
    if (visible && tab === 'goOut') { setGoOutOpen(openCount); }
  }, [visible, tab, openCount]);
  const goOutMounted = goOutOpen === openCount || (visible && tab === 'goOut');

  // `session` is the open that started the save. A save that lands after the
  // sheet was closed and opened again must not close the new open.
  const onGoOutDone = (session: number) => {
    const state = useNewTaskSheetStore.getState();
    if (state.visible && state.openCount === session) { close(); }
    // A day's new lines are tasks: let Today refresh like after a new task.
    onTaskAdded();
  };

  return (
    <NewTaskSheet
      visible={visible}
      uid={uid}
      onClose={close}
      onTaskAdded={onTaskAdded}
      customCategories={customCategories}
      tab={tab}
      onSelectTab={setTab}
      goOutBody={goOutMounted ? (
        <GoOutTab
          key={openCount}
          active={visible && tab === 'goOut'}
          prefillPlace={prefillPlace}
          onDone={() => onGoOutDone(openCount)}
        />
      ) : <></>}
    />
  );
}
