/**
 * useSeenLines — KAN-708: what was marked as seen on a task, as lines to paint.
 * One taken back keeps its line until the screen is left, so a second tap
 * brings it back as it was.
 */

import { useEffect, useState } from 'react';
import { Platform, Vibration } from 'react-native';
import { isAsYouGo } from '../services/asYouGo';
import { onTaskListChanged } from '../services/brushSignal';
import { countLine, putBackSeen, seenLines, takeBackSeen, type SeenLine } from '../services/seenMarks';
import type { Line } from '../services/taskList';
import type { Task } from '../types';

export function useSeenLines(uid: string, task: Task) {
  const [takenBack, setTakenBack] = useState<SeenLine[]>([]);
  /** The marks are not state: they are read again when one changes, here or from an alert. */
  const [, read] = useState(0);
  useEffect(() => onTaskListChanged(({ id }) => { if (id === task.id) { read(n => n + 1); } }), [task.id]);

  const now = seenLines(task);
  const all = [...now, ...takenBack.filter(line => !now.some(one => one.id === line.id))].sort((a, b) => a.at - b.at);

  const toggleSeen = ({ id }: Line) => {
    const line = all.find(one => one.id === id);
    if (!line?.mine) { return; }
    Vibration.vibrate(Platform.OS === 'android' ? 18 : 1);
    if (takenBack.some(one => one.id === id)) {
      setTakenBack(prev => prev.filter(one => one.id !== id));
      putBackSeen(uid, task, line.mine);
    } else {
      setTakenBack(prev => [...prev, line]);
      takeBackSeen(uid, task, line.mine);
    }
  };

  return {
    seen: all.map(({ id, name, at, username, mine }) => ({
      line: { id, text: name, at, painted: !takenBack.some(one => one.id === id) } as Line, username, mine: !!mine,
    })),
    count: isAsYouGo(task) ? countLine(task) : null,
    toggleSeen,
  };
}
