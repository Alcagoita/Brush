/**
 * PlacesScreen — KAN-304
 *
 * Behind the Lantern's "Places I know" pill (shares its name). Orchestration
 * only: theme/insets/navigation, usePlaces(), tab state, the top bar and
 * TabControl, and the teach sheet. The two tab bodies (PlacesTab, TripsTab) and
 * every row/card live in their own files; this screen just wires data and
 * handlers down.
 *
 * KAN-417: it also hosts the add sheet, so "Going somewhere?" and a tap on a
 * waiting day open its Go out tab here, over this screen.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../theme';
import { spacing } from '../theme/tokens';
import { ChevronLeftIcon, PinIcon, TripMapIcon } from '../components/AppIcon';
import TabControl from '../components/TabControl';
import TeachSheet from '../components/TeachSheet';
import FavouriteNearSheet from '../components/FavouriteNearSheet';
import { useFavouriteCallStore } from '../store/favouriteCallStore';
import { logTap } from '../services/analytics';
import PlacesTab from './PlacesTab';
import TripsTab from './TripsTab';
import NewTaskSheetHost from '../components/NewTaskSheetHost';
import { usePlaces } from '../hooks/usePlaces';
import { getCategories } from '../services/firestore';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import type { Category } from '../types';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { COPY } from '../constants/copy';
import { reportHandledError } from '../services/crashlytics';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Places'>;

export default function PlacesScreen() {
  const { palette } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<RootStackParamList, 'Places'>>();
  const insets = useSafeAreaInsets();
  const {
    loading, favourites, activeTrips, pastTripGroups,
    addPlace, removePlace, forgetTrip, refreshTrip,
    waitingDays, pastDayGroups, dayTasks, tripTasks, forgetDay, refresh,
  } = usePlaces();
  const uid = getAuth().currentUser?.uid ?? '';
  // The sheet's To do tab offers the user's own categories, as on Today.
  const [categories, setCategories] = useState<Category[]>([]);
  useEffect(() => {
    if (!uid) { return; }
    getCategories(uid).then(setCategories).catch(err => reportHandledError('[PlacesScreen] categories failed', err));
  }, [uid]);
  const [tab, setTab] = useState<'places' | 'trips'>(route.params?.tab ?? 'places');
  const [teaching, setTeaching] = useState(false);
  // KAN-620 — the favourite the Lantern is calling about, from Today (no location here).
  const closeBy = useFavouriteCallStore(state => state.favourite);
  const dismissCloseBy = useFavouriteCallStore(state => state.dismiss);
  // The sheet belongs to the call that opened it: ended or replaced, it closes.
  const [closeBySheetKey, setCloseBySheetKey] = useState<string | null>(null);
  const closeByKey = closeBy?.key ?? null;
  useEffect(() => { setCloseBySheetKey(key => (key === closeByKey ? key : null)); }, [closeByKey]);
  // A trip screen that returns here names the tab; this screen may already be open.
  useEffect(() => {
    if (route.params?.tab) { setTab(route.params.tab); }
  }, [route.params]);

  return (
    <View style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      <View style={[styles.topBar, { borderBottomColor: palette.line }]}>
        <Pressable style={styles.navBtn} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel={COPY.places.backA11y}>
          <ChevronLeftIcon color={palette.text} size={22} />
        </Pressable>
        <Text style={[styles.title, { color: palette.text }]}>{COPY.places.screenTitle}</Text>
        <View style={styles.navBtn} />
      </View>

      <View style={styles.tabWrap}>
        <TabControl
          tabs={[
            { key: 'places', label: COPY.places.tabPlaces, icon: PinIcon },
            { key: 'trips', label: COPY.places.tabTrips, icon: TripMapIcon },
          ]}
          activeKey={tab}
          onChange={k => setTab(k as 'places' | 'trips')}
        />
      </View>

      {loading ? (
        <View style={styles.loadingWrap}><ActivityIndicator color={palette.accent} /></View>
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
          {tab === 'places' ? (
            <PlacesTab
              palette={palette}
              favourites={favourites}
              onTeach={() => setTeaching(true)}
              onRemoveFavourite={removePlace}
              closeByKey={closeByKey}
              onOpenHome={() => navigation.navigate('HomeAddress')}
              onOpenCloseBy={() => { logTap('favourite_near_open', { from: 'places' }); setCloseBySheetKey(closeByKey); }}
            />
          ) : (
            <TripsTab
              palette={palette}
              activeTrips={activeTrips}
              pastTripGroups={pastTripGroups}
              onForget={forgetTrip}
              onRetryTrip={refreshTrip}
              waitingDays={waitingDays}
              pastDayGroups={pastDayGroups}
              dayTasks={dayTasks}
              tripTasks={tripTasks}
              onForgetDay={forgetDay}
            />
          )}
        </ScrollView>
      )}

      <NewTaskSheetHost uid={uid} customCategories={categories} onTaskAdded={() => { void refresh(); }} />

      <FavouriteNearSheet
        favourite={closeBy && closeBy.key === closeBySheetKey ? closeBy : null}
        onClose={() => setCloseBySheetKey(null)}
        onNotToday={() => { setCloseBySheetKey(null); dismissCloseBy(); }}
      />

      <TeachSheet
        visible={teaching}
        onClose={() => setTeaching(false)}
        onSave={(poiType, name) => { addPlace(poiType, name); setTeaching(false); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.page, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '600', fontFamily: 'Geist-SemiBold' },
  tabWrap: { paddingHorizontal: spacing.page, marginTop: 12 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.page, paddingTop: 12 },
});
