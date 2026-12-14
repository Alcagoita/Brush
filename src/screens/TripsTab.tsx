/**
 * TripsTab — the "Trips" tab body (KAN-304): planned trips ("Where you're
 * going", nearest flagged Next up), a separation band, then past trips by year
 * ("Where you've been"). Owns its own trip navigation and the forget-confirm
 * dialog; PlacesScreen only hands it data + the raw forget action.
 *
 * KAN-417: days out take this tab. A waiting day is the day card in its
 * `waiting` state (tap: the Go out sheet, editing that day); a day that left
 * a memory is the card in its `memory` state. Everything in "Where you've
 * been" starts closed, opens on a tap, and is forgotten by its × (KAN-604).
 * Nothing here shows a radius, an area size or a download figure.
 */
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SuitcaseIcon } from '../components/AppIcon';
import { sectionTitleStyle } from '../theme/tokens';
import SectionHeader from '../components/places/SectionHeader';
import AddButton from '../components/places/AddButton';
import EmptyPanel from '../components/places/EmptyPanel';
import TripCard from '../components/places/TripCard';
import PastTripRow from '../components/places/PastTripRow';
import DayCard, { DayCardText } from '../components/day/DayCard';
import DayLine from '../components/day/DayLine';
import DayShareButton from '../components/day/DayShareButton';
import { KeepsakeLine } from '../components/day/KeepsakeLine';
import { RemoveX, type Palette } from '../components/places/shared';
import { nextUp, type OutingYearGroup } from '../services/places';
import { isKeepsake, weekdayOf, writeDayMemory } from '../services/dayMemory';
import { useNewTaskSheetStore } from '../store/newTaskSheetStore';
import type { TripYearGroup } from '../hooks/useWhereWeveBeen';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { Outing, Task, Trip } from '../types';
import { COPY } from '../constants/copy';
import { showDialog } from '../services/dialog';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Places'>;

/** A waiting day: its window as the caption, then one line — how many things,
 *  and the promise. With no lines yet, the promise alone. */
function WaitingDay({ day, tasks, onPress }: { day: Outing; tasks: Task[]; onPress: () => void }) {
  const lines = tasks.filter(task => !isKeepsake(task)).length;
  const promise = COPY.goOut.footerAhead;
  return (
    <DayCard
      state="waiting"
      date={day.date}
      place={day.destination}
      caption={COPY.places.dayWhen(weekdayOf(day.date), day.window)}
      onPress={onPress}
      accessibilitySummary={lines > 0 ? `${COPY.places.dayThings(lines)}. ${promise}` : promise}>
      {lines > 0 ? <DayLine title={COPY.places.dayThings(lines)} sub={promise} /> : <DayLine title={promise} />}
    </DayCard>
  );
}

/** A day's memory, as Today showed it once the day was over. */
function DayMemory({ day, tasks, palette, open, onToggle, onForget }: {
  day: Outing; tasks: Task[]; palette: Palette; open: boolean; onToggle: () => void; onForget: () => void;
}) {
  const memory = writeDayMemory(day, tasks, day.nearPlaces ?? []);
  const keepsakes = tasks.filter(task => isKeepsake(task) && (task.keepsakeCount ?? 0) > 0);
  return (
    <DayCard
      state="memory"
      date={day.date}
      place={day.destination}
      caption={memory.caption}
      open={open}
      onPressHead={onToggle}
      headAction={<RemoveX onPress={onForget} label={COPY.places.forgetA11y(day.destination)} palette={palette} />}
      footer={open ? <DayShareButton day={day} lines={tasks} keepsakes={keepsakes} /> : undefined}>
      {open ? (
        <>
          {memory.text ? <DayCardText>{memory.text}</DayCardText> : null}
          {keepsakes.map(keepsake => <KeepsakeLine key={keepsake.id} keepsake={keepsake} counting={false} />)}
        </>
      ) : null}
    </DayCard>
  );
}

type Going = { kind: 'outing'; day: Outing; at: string } | { kind: 'trip'; trip: Trip; at: string };
type Been = { kind: 'outing'; day: Outing; at: string } | { kind: 'trip'; trip: Trip; at: string };

export default function TripsTab({
  palette, activeTrips, pastTripGroups, onForget, onRetryTrip,
  waitingDays = [], pastDayGroups = [], dayTasks = {}, tripTasks = {}, onForgetDay,
}: {
  palette: Palette;
  activeTrips: Trip[];
  pastTripGroups: TripYearGroup[];
  onForget: (trip: Trip) => void;
  /** KAN-600: learn a trip's area again after it could not finish. */
  onRetryTrip?: (trip: Trip) => void;
  /** KAN-417: days still waiting, soonest first. */
  waitingDays?: Outing[];
  /** KAN-417: days that left a memory, by year. */
  pastDayGroups?: OutingYearGroup[];
  /** KAN-417: each day's tasks, by day id. */
  dayTasks?: Record<string, Task[]>;
  /** KAN-604: each trip's tasks, by trip id. */
  tripTasks?: Record<string, Task[]>;
  onForgetDay?: (day: Outing) => void;
}) {
  const navigation = useNavigation<Nav>();
  const flagged = nextUp(activeTrips, waitingDays);
  // KAN-604: everything in "Where you've been" starts closed; nothing is saved.
  const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (key: string) => setOpenKeys(current => {
    const next = new Set(current);
    if (!next.delete(key)) { next.add(key); }
    return next;
  });

  // KAN-597: "Going somewhere?" opens the Trip planner, as it did before the days out.
  // A waiting day (below) still opens its own Go out card.
  const addTrip = () => navigation.navigate('TripPlanner', { doneReturnTo: 'Places' });
  const editDay = (day: Outing) => useNewTaskSheetStore.getState().open({ tab: 'goOut', editOutingId: day.id });
  const editDates = (trip: Trip) =>
    navigation.navigate('TripPlanner', { editTripId: trip.id, initialStep: 'dates', doneReturnTo: 'Places' });
  const editArea = (trip: Trip) =>
    navigation.navigate('TripPlanner', { editTripId: trip.id, initialStep: 'radius', doneReturnTo: 'Places' });

  const confirmForget = (trip: Trip) => {
    showDialog({
      title: COPY.places.forgetTripTitle(trip.destination),
      body: COPY.places.forgetTripBody,
      actions: [
        { label: COPY.places.forgetTripCancel, kind: 'primary' },
        { label: COPY.places.forgetTripConfirm, onPress: () => onForget(trip) },
      ],
    });
  };
  // The same promise as a trip's: the memory goes; nothing else changes.
  const confirmForgetDay = (day: Outing) => {
    showDialog({
      title: COPY.places.forgetTripTitle(day.destination),
      body: COPY.places.forgetTripBody,
      actions: [
        { label: COPY.places.forgetTripCancel, kind: 'primary' },
        { label: COPY.places.forgetDayConfirm, onPress: () => onForgetDay?.(day) },
      ],
    });
  };

  // Days and trips in one list, soonest first; a day before a trip on the same date.
  const going: Going[] = [
    ...waitingDays.map(day => ({ kind: 'outing' as const, day, at: day.date })),
    ...activeTrips.map(trip => ({ kind: 'trip' as const, trip, at: trip.startDate ?? '9999' })),
  ].sort((a, b) => a.at.localeCompare(b.at) || (a.kind === b.kind ? 0 : a.kind === 'outing' ? -1 : 1));

  // Each year holds its days and trips together, most recent first.
  const years = new Map<string, Been[]>();
  for (const group of pastDayGroups) {
    years.set(group.year, [...(years.get(group.year) ?? []), ...group.outings.map(day => ({ kind: 'outing' as const, day, at: day.date }))]);
  }
  for (const group of pastTripGroups) {
    years.set(group.year, [...(years.get(group.year) ?? []), ...group.trips.map(trip => ({ kind: 'trip' as const, trip, at: trip.endDate ?? '' }))]);
  }
  const been = [...years.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([year, items]) => ({ year, items: items.sort((a, b) => b.at.localeCompare(a.at)) }));

  return (
    <>
      {/* Waiting days and planned trips */}
      <SectionHeader label={COPY.places.sectionWhereGoing} palette={palette} />
      <Text style={[styles.subLine, { color: palette.faint }]}>{COPY.places.whereGoingSub}</Text>
      {going.length === 0 ? (
        <EmptyPanel
          icon={SuitcaseIcon}
          line={COPY.places.emptyPlanned}
          palette={palette}
          action={{ label: COPY.places.tripsAddAction, onPress: addTrip }}
        />
      ) : (
        <>
          {going.map(item => (item.kind === 'outing' ? (
            <View key={`day-${item.day.id}`} testID={`waiting-day-${item.day.id}`} style={styles.dayWrap}>
              {flagged?.kind === 'outing' && flagged.id === item.day.id ? (
                <Text style={[styles.nextUp, { color: palette.muted }]}>{COPY.places.nextUp}</Text>
              ) : null}
              <WaitingDay day={item.day} tasks={dayTasks[item.day.id] ?? []} onPress={() => editDay(item.day)} />
            </View>
          ) : (
            <TripCard
              key={item.trip.id}
              trip={item.trip}
              nextUp={flagged?.kind === 'trip' && flagged.id === item.trip.id}
              palette={palette}
              onEditDates={() => editDates(item.trip)}
              onEditArea={() => editArea(item.trip)}
              onThings={() => navigation.navigate('TripThings', { tripId: item.trip.id })}
              onRemove={() => confirmForget(item.trip)}
              onRetry={onRetryTrip ? () => onRetryTrip(item.trip) : undefined}
            />
          )))}
          {/* Add button AFTER the bounded list. */}
          <View style={styles.tripsAddWrap}>
            <AddButton label={COPY.places.tripsAddAction} onPress={addTrip} palette={palette} />
          </View>
        </>
      )}

      {/* Double the gap before the second section. */}
      <SectionHeader label={COPY.places.sectionWhereBeen} palette={palette} style={styles.secondSection} />
      {been.length === 0 ? (
        <EmptyPanel icon={SuitcaseIcon} line={COPY.places.emptyPastTrips} palette={palette} />
      ) : (
        been.map(group => (
          <View key={group.year}>
            <Text style={[styles.yearLabel, { color: palette.faint }]}>{group.year}</Text>
            {group.items.map(item => (item.kind === 'outing' ? (
              <View key={`day-${item.day.id}`} testID={`past-day-${item.day.id}`} style={styles.dayWrap}>
                <DayMemory
                  day={item.day}
                  tasks={dayTasks[item.day.id] ?? []}
                  palette={palette}
                  open={openKeys.has(`day-${item.day.id}`)}
                  onToggle={() => toggle(`day-${item.day.id}`)}
                  onForget={() => confirmForgetDay(item.day)}
                />
              </View>
            ) : (
              <PastTripRow
                key={item.trip.id}
                trip={item.trip}
                palette={palette}
                tasks={tripTasks[item.trip.id]}
                open={openKeys.has(`trip-${item.trip.id}`)}
                onToggle={() => toggle(`trip-${item.trip.id}`)}
                onRemove={() => confirmForget(item.trip)}
              />
            )))}
          </View>
        ))
      )}
    </>
  );
}

const styles = StyleSheet.create({
  subLine: { fontSize: 14, fontFamily: 'Geist-Medium', fontWeight: '500', marginTop: 10, fontVariant: ['tabular-nums'] },
  yearLabel: { fontSize: 12, fontFamily: 'Geist-Medium', fontWeight: '500', marginTop: 10, fontVariant: ['tabular-nums'] },
  tripsAddWrap: { marginTop: 10 },
  dayWrap: { marginTop: 10 },
  nextUp: { fontSize: 12, fontFamily: 'Geist-Medium', fontWeight: '500', marginBottom: 6 },
  secondSection: { marginTop: (sectionTitleStyle.marginTop as number) * 2 },
});
