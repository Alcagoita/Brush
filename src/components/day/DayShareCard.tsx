/**
 * DayShareCard — KAN-531
 *
 * The picture of a day that leaves the phone: the memory exactly as the card
 * shows it, in the light theme whatever the phone is set to, with the wordmark
 * under it and nothing else. No name, no avatar, no map, no coordinates, no
 * points, no counts beyond what the memory itself says.
 *
 * Laid out at SHARE_CARD_WIDTH points and captured at SHARE_IMAGE_WIDTH pixels.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LightThemeScope } from '../../theme';
import { lightPalette } from '../../theme/tokens';
import { writeDayMemory } from '../../services/dayMemory';
import type { Outing, Task } from '../../types';
import DayCard, { DayCardText } from './DayCard';
import { KeepsakeLine } from './KeepsakeLine';
import Wordmark from './Wordmark';

/** Layout width in points; the picture is SHARE_IMAGE_WIDTH / this, scaled up. */
export const SHARE_CARD_WIDTH = 360;
/** The picture's width in pixels. */
export const SHARE_IMAGE_WIDTH = 1080;

export interface DayShareCardProps {
  day: Outing;
  /** The day's lines, as the memory writes them. */
  lines: Task[];
  /** The keepsakes the memory shows (counted ones). */
  keepsakes: Task[];
}

export default function DayShareCard({ day, lines, keepsakes }: DayShareCardProps) {
  const memory = writeDayMemory(day, lines, day.nearPlaces ?? []);
  return (
    <LightThemeScope>
      <View testID="day-share-card" style={styles.sheet}>
        <DayCard state="memory" date={day.date} place={day.destination} caption={memory.caption}>
          {memory.text ? <DayCardText>{memory.text}</DayCardText> : null}
          {keepsakes.map(keepsake => <KeepsakeLine key={keepsake.id} keepsake={keepsake} counting={false} />)}
        </DayCard>
        <View style={styles.mark}>
          <Wordmark size={34} />
        </View>
      </View>
    </LightThemeScope>
  );
}

const styles = StyleSheet.create({
  sheet: {
    width:           SHARE_CARD_WIDTH,
    padding:         16,
    backgroundColor: lightPalette.bg,
  },
  mark: {
    marginTop:  18,
    marginLeft: 4,
  },
});
