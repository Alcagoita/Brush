/**
 * TripThingsScreen — KAN-602
 *
 * The things the user wants out of a trip: the last screen of the trip flow
 * (`fromFlow`), and reached again from a saved trip's row. Pick a kind of place,
 * or write one; each pick is a line with a title of its own. Nothing is
 * mandatory. What is saved here follows the trip (KAN-601).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import '@react-native-firebase/auth';
import { useTheme } from '../theme';
import { fonts, radius, spacing } from '../theme/tokens';
import { ChevronLeftIcon, PoiIcon } from '../components/AppIcon';
import LoadingDots from '../components/LoadingDots';
import KindChips from '../components/day/KindChips';
import { placeTypeLabel } from '../components/day/placeTypeLabel';
import { getTypeSuggestions } from './TaskFormScreen/poiSuggestions';
import { FIND_MAX_KINDS, TRIP_BASE_KINDS, TRIP_MORE_KINDS } from '../services/findWhere';
import { poiTypeRequiresBrand } from '../services/brandDictionary';
import { getTrip } from '../services/firestore/trips';
import { getUser } from '../services/firestore/users';
import { getTripThings, saveTripThings } from '../services/tripTasks';
import { useTripAreaLearning } from '../services/tripAreaLearning';
import { getScreenKeyboardAvoidingBehavior } from '../utils/keyboardAvoiding';
import { todayISO } from '../utils/date';
import { useToastStore } from '../store/toastStore';
import { COPY } from '../constants/copy';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { Trip } from '../types';
import { reportHandledError } from '../services/crashlytics';

type Nav = NativeStackNavigationProp<RootStackParamList, 'TripThings'>;
type Route = RouteProp<RootStackParamList, 'TripThings'>;

interface Line {
  key: string;
  /** Set for a line already saved on the trip. */
  id?: string;
  poi: string;
  title: string;
}

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const typeName = (poi: string) => cap(placeTypeLabel(poi));
/** A line left blank is saved as its kind of place. */
const savedTitle = (line: Line) => line.title.trim() || typeName(line.poi);

/** Which going-away sentence is true for this trip, if any. */
function goingAwayLine(trip: Trip, hasHome: boolean, today: string): string | null {
  if (!trip.startDate || !trip.endDate || trip.endDate < today) { return null; }
  const lines = COPY.tripThings.goingAway;
  if (trip.startDate > today) { return hasHome ? lines.homeAhead : lines.noHomeAhead; }
  return hasHome ? lines.homeStarted : lines.noHomeStarted;
}

export default function TripThingsScreen() {
  const { palette } = useTheme();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { tripId, fromFlow = false, returnTo = 'Places' } = useRoute<Route>().params;
  const uid = getAuth().currentUser?.uid ?? '';

  const [trip, setTrip] = useState<Trip | null>(null);
  const [hasHome, setHasHome] = useState<boolean | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [query, setQuery] = useState('');
  /** The lines as saved, by id: what a change is measured against. */
  const [saved, setSaved] = useState<Record<string, string>>({});
  const nextKey = useRef(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const learning = useTripAreaLearning(trip?.cacheAreaId ?? '');

  const leave = useCallback(() => {
    if (!fromFlow) { navigation.goBack(); } else if (returnTo === 'Places') {
      navigation.popTo('Places', { tab: 'trips' });
    } else { navigation.popTo(returnTo); }
  }, [fromFlow, navigation, returnTo]);

  // At the end of the flow there is no way back to the area step: Android's
  // back button does what "Nothing for now" does.
  useEffect(() => {
    if (!fromFlow) { return; }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { leave(); return true; });
    return () => sub.remove();
  }, [fromFlow, leave]);

  // Nothing can be picked until the trip and what it already holds are both
  // read: a pick made before that would be saved a second time.
  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    Promise.all([getTrip(uid, tripId), getTripThings(uid, tripId)])
      .then(([found, tasks]) => {
        if (!found) { throw new Error('No such trip'); }
        if (cancelled) { return; }
        const known = tasks.flatMap(task => (task.poi ? [{ key: task.id, id: task.id, poi: task.poi as string, title: task.title }] : []));
        setTrip(found);
        setSaved(Object.fromEntries(known.map(line => [line.id, line.title])));
        setLines(known);
        setStatus('ready');
      })
      .catch(err => {
        reportHandledError('[TripThings] load failed', err);
        if (!cancelled) { setStatus('failed'); }
      });
    // Unknown is not "no home": without an answer no sentence is shown.
    getUser(uid)
      .then(user => { if (!cancelled && user) { setHasHome(!!user.home); } })
      .catch(err => reportHandledError('[TripThings] getUser failed', err));
    return () => { cancelled = true; };
  }, [uid, tripId, attempt]);

  const kinds = [...new Set(lines.map(line => line.poi))];

  const addLine = (poi: string) => {
    setLines(current => (
      current.some(line => line.poi === poi) || new Set(current.map(line => line.poi)).size >= FIND_MAX_KINDS
        ? current
        : [...current, { key: `new-${nextKey.current++}`, poi, title: '' }]
    ));
  };
  const toggleKind = (poi: string) => {
    if (kinds.includes(poi)) { setLines(current => current.filter(line => line.poi !== poi)); } else { addLine(poi); }
  };

  const suggestions = query.trim()
    ? getTypeSuggestions(query).filter(suggestion => !poiTypeRequiresBrand(suggestion.type))
    : [];

  const change = {
    added: lines.filter(line => !line.id).map(line => ({ poi: line.poi, title: savedTitle(line) })),
    renamed: lines.flatMap(line => (line.id && savedTitle(line) !== saved[line.id] ? [{ id: line.id, title: savedTitle(line) }] : [])),
    removed: Object.keys(saved).filter(id => !lines.some(line => line.id === id)),
  };
  const dirty = change.added.length + change.renamed.length + change.removed.length > 0;
  const showKeep = fromFlow ? lines.length > 0 : dirty;

  const keep = () => {
    if (!trip) { return; }
    // The screen is gone by the time a save is refused, so the retry holds what was picked.
    const send = () => {
      saveTripThings(uid, trip, change).catch(err => {
        reportHandledError('[TripThings] save failed', err);
        useToastStore.getState().showToast(COPY.tripThings.saveFailed, { label: COPY.tripPlanner.learnRetry, onPress: send });
      });
    };
    send();
    leave();
  };

  const goingAway = lines.length > 0 && trip && hasHome !== null ? goingAwayLine(trip, hasHome, todayISO()) : null;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: palette.bg }]}
      behavior={getScreenKeyboardAvoidingBehavior()}>
      <View style={[styles.topBar, { borderBottomColor: palette.line, marginTop: insets.top }]}>
        {fromFlow ? <View style={styles.navBtn} /> : (
          <Pressable
            style={styles.navBtn}
            onPress={leave}
            accessibilityRole="button"
            accessibilityLabel={COPY.tripPlannerScreen.backA11y}>
            <ChevronLeftIcon color={palette.text} size={22} />
          </Pressable>
        )}
        <Text style={[styles.title, { color: palette.text }]} numberOfLines={1} accessibilityRole="header">{trip?.destination ?? ''}</Text>
        <View style={styles.navBtn} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]} keyboardShouldPersistTaps="handled">
        {fromFlow && learning && trip ? (
          <Text style={[styles.note, { color: palette.tabBack }]}>{COPY.tripPlanner.downloadStartedToast(trip.destination)}</Text>
        ) : null}
        {status === 'loading' ? <LoadingDots color={palette.accent} size={6} /> : null}
        {status === 'failed' ? (
          <View style={styles.failed}>
            <Text style={[styles.note, { color: palette.text }]} accessibilityLiveRegion="polite">{COPY.tripThings.loadFailed}</Text>
            <Pressable style={styles.retry} onPress={() => setAttempt(n => n + 1)} accessibilityRole="button">
              <Text style={[styles.quietLabel, { color: palette.accent }]}>{COPY.tripPlanner.learnRetry}</Text>
            </Pressable>
          </View>
        ) : null}
        {status === 'ready' ? (
          <>
            <Text style={[styles.question, { color: palette.text }]}>{COPY.tripThings.question}</Text>
            <KindChips selected={kinds} onToggle={toggleKind} idPrefix="trip-kind" base={TRIP_BASE_KINDS} more={TRIP_MORE_KINDS} />

            <View style={[styles.field, { backgroundColor: palette.surface, borderColor: palette.line }]}>
              <PoiIcon type="store" color={palette.faint} size={16} />
              <TextInput
                style={[styles.fieldInput, { color: palette.text }]}
                placeholder={COPY.newTaskSheet.poiSearchPlaceholder}
                placeholderTextColor={palette.muted}
                value={query}
                onChangeText={setQuery}
                returnKeyType="done"
                accessibilityLabel={COPY.tripThings.fieldA11y}
              />
            </View>
            {suggestions.length > 0 && (
              <View style={[styles.dropdown, { backgroundColor: palette.bg, borderColor: palette.line }]}>
                {suggestions.map((suggestion, i) => (
                  <Pressable
                    key={suggestion.type}
                    style={[styles.dropdownRow, i < suggestions.length - 1 && { borderBottomWidth: 1, borderBottomColor: palette.line }]}
                    onPress={() => { addLine(suggestion.type); setQuery(''); }}
                    accessibilityRole="button">
                    <PoiIcon type={suggestion.type} color={palette.muted} size={18} />
                    <Text style={[styles.dropdownLabel, { color: palette.text }]}>{suggestion.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            {lines.length > 0 && (
              <View>
                {lines.map(line => (
                  <View key={line.key} testID={`trip-line-${line.poi}`} style={[styles.line, { borderTopColor: palette.line }]}>
                    <View style={[styles.tile, { backgroundColor: palette.surface2 }]}>
                      <PoiIcon type={line.poi} color={palette.muted} size={20} />
                    </View>
                    <View style={styles.lineText}>
                      <TextInput
                        style={[styles.lineTitle, { color: palette.text }]}
                        value={line.title}
                        placeholder={typeName(line.poi)}
                        placeholderTextColor={palette.muted}
                        onChangeText={title => setLines(current => current.map(l => (l.key === line.key ? { ...l, title } : l)))}
                        maxLength={200}
                        returnKeyType="done"
                        accessibilityLabel={COPY.tripThings.lineA11y(typeName(line.poi))}
                      />
                      <Text style={[styles.lineSub, { color: palette.muted }]}>{typeName(line.poi)}</Text>
                    </View>
                    <Pressable
                      style={styles.remove}
                      onPress={() => setLines(current => current.filter(l => l.key !== line.key))}
                      accessibilityRole="button"
                      accessibilityLabel={COPY.tripThings.removeA11y(savedTitle(line))}>
                      <Text style={[styles.removeX, { color: palette.muted }]}>×</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
            {goingAway ? <Text style={[styles.note, { color: palette.tabBack }]}>{goingAway}</Text> : null}
          </>
        ) : null}
      </ScrollView>

      {(showKeep || fromFlow) && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16, borderTopColor: palette.line, backgroundColor: palette.bg }]}>
          {showKeep ? (
            <Pressable
              style={({ pressed }) => [styles.cta, { backgroundColor: palette.text }, pressed && styles.pressed]}
              onPress={keep}
              accessibilityRole="button">
              <Text style={[styles.ctaLabel, { color: palette.bg }]}>{COPY.tripThings.keep}</Text>
            </Pressable>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
              onPress={leave}
              accessibilityRole="button">
              <Text style={[styles.quietLabel, { color: palette.tabBack }]}>{COPY.tripThings.nothing}</Text>
            </Pressable>
          )}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    paddingHorizontal: spacing.page, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontFamily: fonts.families.semibold },
  content: { paddingHorizontal: spacing.page, paddingTop: 20, gap: 20 },
  note: { fontSize: 13, lineHeight: 18, fontFamily: fonts.families.regular },
  question: { fontSize: 20, lineHeight: 26, fontFamily: fonts.families.medium },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, borderWidth: 1, borderRadius: radius.ctaBtn, paddingHorizontal: 14 },
  fieldInput: { flex: 1, height: '100%', fontSize: 16, fontFamily: fonts.families.regular },
  dropdown: { borderWidth: 1, borderRadius: radius.card, overflow: 'hidden', marginTop: -12 },
  dropdownRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 48 },
  dropdownLabel: { fontSize: 15, fontFamily: fonts.families.medium },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1 },
  tile: { width: 36, height: 36, borderRadius: radius.listIcon, alignItems: 'center', justifyContent: 'center' },
  lineText: { flex: 1, gap: 2 },
  lineTitle: { padding: 0, fontSize: 15, fontFamily: fonts.families.medium },
  lineSub: { fontSize: 13, fontFamily: fonts.families.regular },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  removeX: { fontSize: 22, fontFamily: fonts.families.regular },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.page, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  cta: { height: 52, borderRadius: radius.ctaBtn, alignItems: 'center', justifyContent: 'center' },
  ctaLabel: { fontSize: 16, fontFamily: fonts.families.semibold },
  quietLabel: { fontSize: 15, fontFamily: fonts.families.medium },
  pressed: { opacity: 0.8 },
  failed: { gap: 4 },
  retry: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
});
