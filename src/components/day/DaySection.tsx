/**
 * DaySection — KAN-415
 *
 * Today's section for a day out: the day card in its live state, above the
 * task list. The head row (date block, place, window) explains why these
 * things come first and opens the day. Lines brushed today stay, struck,
 * above the open ones. No count, no fraction, no bar: the strokes are the
 * only picture of progress.
 *
 * Once the day has ended, the struck lines stay until the day rolls over (the
 * memory, KAN-416, takes this place later) — never an empty gap.
 *
 * Fades in over seconds, not frames (opacity only, KAN-157); Reanimated skips
 * it when Reduce Motion is on.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { COPY } from '../../constants/copy';
import type { Outing, OutingWindow, Task } from '../../types';
import DayCard from './DayCard';
import DayLine from './DayLine';
import { placeTypeLabel } from './placeTypeLabel';

/** How long the section takes to appear. */
export const DAY_SECTION_FADE_MS = 1200;

export function dayLiveCaption(window: OutingWindow | undefined): string {
  switch (window) {
    case 'morning':   return COPY.dayLive.windowMorning;
    case 'afternoon': return COPY.dayLive.windowAfternoon;
    case 'evening':   return COPY.dayLive.windowEvening;
    case 'allDay':    return COPY.dayLive.windowAllDay;
    default:          return COPY.dayLive.noWindow;
  }
}

interface DaySectionProps {
  day: Outing;
  state: 'live' | 'ended';
  lines: Task[];
  onToggle: (taskId: string, done: boolean) => void;
  onOpen: () => void;
}

export default function DaySection({ day, state, lines, onToggle, onOpen }: DaySectionProps) {
  const live = state === 'live';
  return (
    <Animated.View testID="day-section" entering={FadeIn.duration(DAY_SECTION_FADE_MS)} style={styles.wrap}>
      <DayCard
        state="live"
        date={day.date}
        place={day.destination}
        caption={dayLiveCaption(day.window)}
        onPressHead={live ? onOpen : undefined}>
        {lines.map(line => (
          <DayLine
            key={line.id}
            title={line.title}
            sub={line.poi ? placeTypeLabel(line.poi) : undefined}
            brushed={line.done}
            onToggle={live ? () => onToggle(line.id, !line.done) : undefined}
          />
        ))}
      </DayCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: 22,
    marginTop:        14,
  },
});
