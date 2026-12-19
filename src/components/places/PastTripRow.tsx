/**
 * Past-trip row ("Where you've been", KAN-304). A trip with brushed things opens
 * to list them, with the place each was brushed at when one was recorded
 * (KAN-604). With none, it is a plain row.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRightIcon, SuitcaseIcon } from '../AppIcon';
import { RemoveX, rowStyles, type Palette } from './shared';
import { tripDates } from '../../services/placesFormat';
import type { Task, Trip } from '../../types';
import { COPY } from '../../constants/copy';

/** A trip's brushed tasks, as brushed; one without a time goes last. */
export function brushedForTrip(tasks: Task[]): Task[] {
  const at = (task: Task) => task.completedAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
  return tasks.filter(task => task.done && task.kind !== 'keepsake').sort((a, b) => at(a) - at(b));
}

export default function PastTripRow({ trip, palette, onRemove, tasks = [], open = false, onToggle }: {
  trip: Trip; palette: Palette; onRemove: () => void;
  tasks?: Task[]; open?: boolean; onToggle?: () => void;
}) {
  const brushed = brushedForTrip(tasks);
  const tile = (
    <View style={[rowStyles.iconTile, { backgroundColor: palette.surface2 }]}>
      <SuitcaseIcon color={palette.muted} size={20} />
    </View>
  );
  const remove = <RemoveX onPress={onRemove} label={COPY.places.forgetA11y(trip.destination)} palette={palette} />;
  const dates = <Text style={[rowStyles.rowSub, { color: palette.muted }]} numberOfLines={1}>{tripDates(trip)}</Text>;

  if (brushed.length === 0) {
    return (
      <View style={[rowStyles.row, { borderBottomColor: palette.line }]}>
        {tile}
        <View style={rowStyles.rowText}>
          <Text style={[rowStyles.rowTitle, { color: palette.text }]} numberOfLines={1}>{trip.destination}</Text>
          {dates}
        </View>
        {remove}
      </View>
    );
  }

  const summary = COPY.tripMemory.brushed(brushed.length);
  return (
    <View style={[styles.wrap, { borderBottomColor: palette.line }]}>
      <View style={styles.head}>
        {tile}
        <Pressable
          onPress={onToggle}
          style={[rowStyles.rowText, styles.toggle]}
          accessibilityRole="button"
          accessibilityLabel={`${trip.destination}, ${tripDates(trip)}`}
          accessibilityState={{ expanded: open }}>
          <View style={styles.nameLine}>
            <Text style={[rowStyles.rowTitle, styles.name, { color: palette.text }]} numberOfLines={1}>{trip.destination}</Text>
            <View style={open ? styles.turned : undefined}>
              <ChevronRightIcon color={open ? palette.muted : palette.faint} size={14} />
            </View>
          </View>
          {dates}
        </Pressable>
        {remove}
      </View>
      {open ? (
        <View
          testID={`trip-memory-${trip.id}`}
          accessible
          accessibilityLabel={[summary, ...brushed.map(task => COPY.tripMemory.lineA11y(task.title, task.completedPlaceName))].join(' ')}
          style={styles.memory}>
          <Text style={[styles.summary, { color: palette.text }]}>{summary}</Text>
          {brushed.map(task => (
            <View key={task.id} style={styles.thing}>
              <Text style={[styles.thingTitle, { color: palette.text }]} numberOfLines={2}>{task.title}</Text>
              {task.completedPlaceName ? <Text style={[styles.thingPlace, { color: palette.muted }]}>{task.completedPlaceName}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  toggle: { minHeight: 44, justifyContent: 'center' },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { flexShrink: 1 },
  turned: { transform: [{ rotate: '90deg' }] },
  // Under the text, past the icon tile and its gap.
  memory: { marginLeft: 48, marginTop: 8, gap: 6 },
  summary: { fontSize: 14.5, lineHeight: 20, fontFamily: 'Geist-Regular', marginBottom: 2 },
  thing: { gap: 1 },
  thingTitle: { fontSize: 14.5, lineHeight: 20, fontFamily: 'Geist-Regular' },
  thingPlace: { fontSize: 12.5, lineHeight: 17, fontFamily: 'Geist-Regular' },
});
