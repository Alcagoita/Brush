/**
 * PlacesIKnowScreen — KAN-234
 *
 * "Places I know" — the always-on habitat area (ambient, no delete action)
 * plus every downloaded trip (dates/refresh-date/delete). Expiry framed as
 * memory, not storage. All state/logic lives in usePlacesIKnow.
 */

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../theme';
import { spacing, radius as radii } from '../theme/tokens';
import { ChevronLeftIcon, SuitcaseIcon, CloudOffIcon, RefreshIcon } from '../components/AppIcon';
import { usePlacesIKnow } from '../hooks/usePlacesIKnow';
import { formatTripSizeMb } from '../services/tripDownload';
import { isTripAreaDownloading, useTripAreasLearning } from '../services/tripAreaLearning';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { Trip } from '../types';
import { COPY } from '../constants/copy';
import { showDialog } from '../services/dialog';
import { formatLocalTime, formatDateShort, todayISO } from '../utils/date';

type Nav = NativeStackNavigationProp<RootStackParamList, 'PlacesIKnow'>;

/**
 * The date a trip's places are promised until: its end date. `expiresAt` carries
 * a few days of grace that are never shown; it is the date only for a trip
 * without one.
 */
function formatKnownUntil(trip: Trip): string {
  return COPY.tripPlanner.tripRowKnownUntil(trip.endDate
    ? formatDateShort(trip.endDate)
    : new Date(trip.expiresAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
}

export default function PlacesIKnowScreen() {
  const { palette } = useTheme();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();

  const { loading, habitatSizeBytes, trips, refresh, refreshingTripId, refreshTrip, deleteTrip } = usePlacesIKnow();
  useTripAreasLearning(); // a trip learning from the Trips list shows its spinner here too
  const [refreshing, setRefreshing] = useState(false);

  const onPullToRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  // KAN-251 — cancelling an upcoming/active trip reads "not going anymore"
  // throughout (a plan, not a memory — "forget" stays reserved for past-trip
  // memories, KAN-257). Off-grid windows are untouched, keep the original copy.
  const confirmDelete = (trip: Trip) => {
    const isOffGrid = trip.kind === 'offgrid';
    showDialog({
      title: isOffGrid ? COPY.tripPlanner.deleteConfirmTitle(trip.destination) : COPY.tripPlanner.cancelConfirmTitle(trip.destination),
      body: isOffGrid ? COPY.tripPlanner.deleteConfirmBody : COPY.tripPlanner.cancelConfirmBody,
      actions: [
        { label: COPY.tripPlanner.deleteCancelAction, kind: 'primary' },
        {
          label: isOffGrid ? COPY.tripPlanner.deleteConfirmAction : COPY.tripPlanner.cancelConfirmAction,
          onPress: () => deleteTrip(trip),
        },
      ],
    });
  };

  const editTripDates = (trip: Trip) => {
    navigation.navigate('TripPlanner', { editTripId: trip.id, initialStep: 'dates', doneReturnTo: 'PlacesIKnow' });
  };

  const editTripRadius = (trip: Trip) => {
    navigation.navigate('TripPlanner', { editTripId: trip.id, initialStep: 'radius', doneReturnTo: 'PlacesIKnow' });
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      <View style={[styles.topBar, { borderBottomColor: palette.line }]}>
        <Pressable
          style={styles.navBtn}
          // Not goBack() — this screen has two entry points (TripPlanner's
          // post-download "done" flow, and CalendarScreen's trip-covered-day
          // entry row), and goBack() would land back on whichever of those was
          // current instead of always returning to Calendar.
          onPress={() => navigation.navigate('Calendar')}
          accessibilityRole="button"
          accessibilityLabel={COPY.tripPlanner.placesIKnowBackA11y}>
          <ChevronLeftIcon color={palette.text} size={22} />
        </Pressable>
        <Text style={[styles.title, { color: palette.text }]}>{COPY.tripPlanner.placesIKnowTitle}</Text>
        <View style={styles.navBtn} />
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={palette.accent} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onPullToRefresh} tintColor={palette.accent} />}>

          {/* Always-on habitat row — ambient, no delete action */}
          <View style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.line }]}>
            <View style={[styles.iconTile, { backgroundColor: palette.surface2 }]}>
              <SuitcaseIcon color={palette.muted} size={20} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>{COPY.tripPlanner.habitatRowLabel}</Text>
              <Text style={[styles.rowSub, { color: palette.muted }]} numberOfLines={1}>
                {COPY.tripPlanner.habitatRowSub} · {formatTripSizeMb(habitatSizeBytes)}
              </Text>
            </View>
          </View>

          {trips.length === 0 ? (
            <Text style={[styles.emptyText, { color: palette.muted }]}>{COPY.tripPlanner.placesIKnowEmpty}</Text>
          ) : (
            trips.map(trip => (
              <View key={trip.id} style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                <View style={[styles.iconTile, { backgroundColor: palette.surface2 }]}>
                  {trip.kind === 'offgrid'
                    ? <CloudOffIcon color={palette.muted} size={20} />
                    : <SuitcaseIcon color={palette.muted} size={20} />}
                </View>
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: palette.text }]} numberOfLines={1}>{trip.destination}</Text>
                  <Text style={[styles.rowSub, { color: palette.muted }]} numberOfLines={1}>
                    {trip.kind === 'offgrid'
                      ? COPY.offGrid.sheetBody(formatLocalTime(trip.expiresAt))
                      : (trip.startDate && trip.endDate
                        ? COPY.tripPlanner.tripRowDates(formatDateShort(trip.startDate), formatDateShort(trip.endDate))
                        : COPY.tripPlanner.tripRowNoDates)}
                    {trip.kind !== 'offgrid' && (<>{' · '}{formatKnownUntil(trip)}</>)}
                  </Text>
                  {trip.kind !== 'offgrid' && (
                    <View style={styles.inlineActions}>
                      <Pressable
                        onPress={() => editTripDates(trip)}
                        hitSlop={{ top: 16, bottom: 16, left: 12, right: 12 }}
                        accessibilityRole="button"
                        accessibilityLabel={COPY.tripPlanner.changeTripDatesA11y(trip.destination)}>
                        <Text style={[styles.inlineActionLabel, { color: palette.accent }]}>
                          {COPY.tripPlanner.changeTripDates}
                        </Text>
                      </Pressable>
                      <Text style={[styles.actionDot, { color: palette.faint }]}>·</Text>
                      <Pressable
                        onPress={() => editTripRadius(trip)}
                        hitSlop={{ top: 16, bottom: 16, left: 12, right: 12 }}
                        accessibilityRole="button"
                        accessibilityLabel={COPY.tripPlanner.learnBiggerAreaA11y(trip.destination)}>
                        <Text style={[styles.inlineActionLabel, { color: palette.accent }]}>{COPY.tripPlanner.learnBiggerArea}</Text>
                      </Pressable>
                    </View>
                  )}
                  {trip.kind !== 'offgrid' && !!trip.startDate && !(trip.endDate && trip.endDate < todayISO()) && (
                    <Pressable
                      onPress={() => navigation.navigate('TripThings', { tripId: trip.id })}
                      hitSlop={{ left: 12, right: 12 }}
                      style={styles.things}
                      accessibilityRole="button"
                      accessibilityLabel={COPY.tripThings.entryA11y(trip.destination)}>
                      <Text style={[styles.inlineActionLabel, { color: palette.accent }]}>{COPY.tripThings.entry}</Text>
                    </Pressable>
                  )}
                </View>
                {refreshingTripId === trip.id || isTripAreaDownloading(trip.cacheAreaId) ? (
                  <ActivityIndicator color={palette.muted} size="small" />
                ) : (
                  <>
                    <Pressable
                      onPress={() => refreshTrip(trip)}
                      hitSlop={8}
                      style={[styles.iconActionBtn, { backgroundColor: palette.surface2 }]}
                      accessibilityRole="button"
                      accessibilityLabel={COPY.tripPlanner.refreshTripA11y(trip.destination)}>
                      <RefreshIcon color={palette.accent} size={15} />
                    </Pressable>
                    <Pressable
                      onPress={() => confirmDelete(trip)}
                      hitSlop={8}
                      style={styles.actionBtn}
                      accessibilityRole="button"
                      accessibilityLabel={COPY.tripPlanner.deleteTripA11y(trip.destination)}>
                      <Text style={[styles.deleteX, { color: palette.muted }]}>×</Text>
                    </Pressable>
                  </>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.page, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '600', fontFamily: 'Geist-SemiBold' },

  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.page, paddingTop: 16, gap: 10 },

  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: radii.card, borderWidth: 1, padding: 12,
  },
  iconTile: { width: 36, height: 36, borderRadius: radii.listIcon, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontFamily: 'Geist-Medium', fontWeight: '500' },
  rowSub: { fontSize: 12, fontFamily: 'Geist-Regular', fontVariant: ['tabular-nums'] },
  things: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  inlineActions: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 },
  inlineActionLabel: { fontSize: 12, fontFamily: 'Geist-Medium', fontWeight: '500' },
  actionDot: { fontSize: 13, fontFamily: 'Geist-Regular' },

  actionBtn: { paddingHorizontal: 4, paddingVertical: 4 },
  iconActionBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 13, fontFamily: 'Geist-Medium', fontWeight: '500' },
  deleteX: { fontSize: 22, lineHeight: 22 },

  emptyText: { fontSize: 14, fontFamily: 'Geist-Regular', textAlign: 'center', marginTop: 24 },
});
