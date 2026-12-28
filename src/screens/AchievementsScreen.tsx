/**
 * AchievementsScreen — KAN-114 / KAN-129 / KAN-136
 *
 * Tier header (KAN-136): flat card with lifetime total, TierMedal (96px),
 * TierLadder scroll strip. Replaces the old ring-based summary card.
 *
 * KAN-684: only earned achievements are listed, 2 to a row. One quiet line says
 * there are more to find, until there are none.
 */

import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { useTheme } from '../theme';
import { radius, spacing } from '../theme/tokens';
import { CheckIcon, ChevronLeftIcon } from '../components/AppIcon';
import {
  getUserPointsSummary,
} from '../services/firestore';
import { ACHIEVEMENTS } from '../services/achievements';
import { deriveTierStanding } from '../constants/tiers';
import TierMedal from '../components/TierMedal';
import TierLadder from '../components/TierLadder';
import type { AchievementsMap } from '../types';
import { AchievementIcon, earnedAchievements, type AchievementDef } from '../components/AchievementTile';
import { COPY } from '../constants/copy';
import { reportHandledError } from '../services/crashlytics';

// ─── Achievement card ─────────────────────────────────────────────────────────

function AchievementCard({ def, palette }: { def: AchievementDef; palette: ReturnType<typeof useTheme>['palette'] }) {
  const points = COPY.achievements.ptsEarned(ACHIEVEMENTS[def.type].points);
  return (
    <View
      style={[styles.card, { backgroundColor: palette.nearTint2, borderColor: palette.nearBorder }]}
      accessible
      accessibilityLabel={`${COPY.achievements.cardA11y(def.label)}. ${def.line} ${points}`}>
      <View style={[styles.cardIconCircle, { backgroundColor: palette.accent + '22' }]}>
        <AchievementIcon icon={def.icon} color={palette.accent} size={22} />
      </View>
      <Text style={[styles.cardLabel, { color: palette.nearText }]}>{def.label}</Text>
      <Text style={[styles.cardDesc, { color: palette.muted }]}>{def.line}</Text>
      <View style={[styles.pointBadge, { backgroundColor: palette.accent + '22' }]}>
        <CheckIcon color={palette.accent} size={10} />
        <Text style={[styles.pointBadgeText, { color: palette.accent }]}>{points}</Text>
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AchievementsScreen() {
  const { palette }  = useTheme();
  const navigation   = useNavigation();
  const insets       = useSafeAreaInsets();
  const uid          = getAuth().currentUser?.uid;

  const [totalPoints,     setTotalPoints]     = useState(0);
  const [achievementsMap, setAchievementsMap] = useState<AchievementsMap>({});
  const [loaded,          setLoaded]          = useState(false);

  // One-shot fetch, re-run on every focus so returning from Today after
  // earning points/achievements shows current data (KAN-218).
  useFocusEffect(useCallback(() => {
    if (!uid) { return; }
    getUserPointsSummary(uid).then(({ totalPoints: tp, achievements: ach }) => {
      setTotalPoints(tp);
      setAchievementsMap(ach);
      setLoaded(true);
    }).catch(err => reportHandledError('[AchievementsScreen] points summary', err));
  }, [uid]));

  // ── Tier standing ─────────────────────────────────────────────────────────────
  const { curTier, nextTier, maxed, bandPct } = deriveTierStanding(totalPoints);

  const earned = earnedAchievements(achievementsMap);
  const moreToFind = earned.length < Object.keys(ACHIEVEMENTS).length;

  // ── Render ────────────────────────────────────────────────────────────────────

  const tierHeader = (
    <View style={[styles.tierCard, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <View style={styles.tierRow}>
        <View style={styles.tierLeft}>
          <Text style={[styles.totalLabel, { color: palette.muted }]}>{COPY.achievements.totalPointsLabel}</Text>
          <Text style={[styles.totalNumber, { color: palette.text }]}>
            <Text style={{ fontVariant: ['tabular-nums'] }}>{totalPoints}</Text>
          </Text>
          <Text style={[styles.totalCaption, { color: palette.muted }]}>{COPY.achievements.totalPointsCaption}</Text>
        </View>
        <View style={styles.tierRight}>
          <TierMedal tier={nextTier} earned={maxed} pct={maxed ? null : bandPct} size={96} />
          {maxed ? (
            <Text style={[styles.medalCaption, { color: palette.muted }]}>
              {COPY.achievements.topTierPrefix}
              <Text style={{ color: nextTier.color, fontWeight: '600' }}>{COPY.achievements.tierLabel(nextTier.name)}</Text>
            </Text>
          ) : (
            <Text style={[styles.medalCaption, { color: palette.muted }]}>
              <Text style={{ color: curTier?.color || palette.muted, fontWeight: '600' }}>
                {curTier?.name ? COPY.achievements.tierLabel(curTier.name) : COPY.achievements.tinFallback}
              </Text>
              {COPY.achievements.onItsWay(COPY.achievements.tierLabel(nextTier.name))}
            </Text>
          )}
        </View>
      </View>
      <View style={[styles.tierDivider, { backgroundColor: palette.line }]} />
      <TierLadder points={totalPoints} />
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top }]}>

      {/* ── Top bar ── */}
      <View style={[styles.topBar, { borderBottomColor: palette.line }]}>
        <Pressable
          style={styles.navBtn}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={COPY.achievements.backA11y}>
          <ChevronLeftIcon color={palette.text} size={22} />
        </Pressable>
        <Text style={[styles.topBarTitle, { color: palette.text }]}>{COPY.achievements.screenTitle}</Text>
        <View style={styles.navBtn} />
      </View>

      <FlatList
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
        data={earned}
        keyExtractor={def => def.type}
        numColumns={2}
        columnWrapperStyle={styles.cardRow}
        ListHeaderComponent={
          <>
            {tierHeader}
            {earned.length > 0 ? (
              <Text style={[styles.sectionLabel, { color: palette.muted }]}>{COPY.achievements.earnedSection(earned.length)}</Text>
            ) : null}
          </>
        }
        renderItem={({ item }) => <AchievementCard def={item} palette={palette} />}
        ListFooterComponent={loaded && moreToFind ? (
          <Text style={[styles.moreToFind, { color: palette.muted }]}>{COPY.achievements.moreToFind}</Text>
        ) : null}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root:  { flex: 1 },

  // ── Top bar ──
  topBar: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingHorizontal: spacing.page,
    paddingVertical:   12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBtn: {
    width:          44,
    height:         44,
    alignItems:     'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    fontSize:   17,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
  },

  // ── Scroll ──
  scroll:  { flex: 1 },
  content: {
    paddingHorizontal: spacing.page,
    paddingTop:        4,
    gap:               16,   // space between tier header, section labels, and card rows
  },

  // ── Tier header card ──
  tierCard: {
    borderRadius: radius.card,
    padding:      18,
    borderWidth:  1,
  },
  tierRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           16,
  },
  tierLeft: {
    flex:     1,
    minWidth: 0,
  },
  totalLabel: {
    fontSize:      11,
    fontWeight:    '500',
    fontFamily:    'Geist-Medium',
    letterSpacing: 0.2,
  },
  totalNumber: {
    fontSize:      58,
    fontWeight:    '500',
    fontFamily:    'Geist-Medium',
    lineHeight:    58,
    letterSpacing: -0.04 * 58,
    marginTop:     8,
  },
  totalCaption: {
    fontSize:   12.5,
    fontFamily: 'Geist-Regular',
    marginTop:  8,
  },
  tierRight: {
    alignItems: 'center',
    gap:        10,
  },
  medalCaption: {
    fontSize:  12.5,
    fontFamily: 'Geist-Regular',
    textAlign: 'center',
  },
  tierDivider: {
    height:           1,
    marginHorizontal: -18,
    marginTop:        16,
    marginBottom:     14,
  },

  // ── Section label ──
  sectionLabel: {
    fontSize:      11,
    fontWeight:    '500',
    fontFamily:    'Geist-Medium',
    letterSpacing: 0.2,
    paddingTop:    24,
  },
  moreToFind: {
    fontSize:   13,
    fontFamily: 'Geist-Regular',
    textAlign:  'center',
    lineHeight: 19,
    marginTop:  8,
  },

  // ── 2-column card row ──
  cardRow: {
    flexDirection: 'row',
    gap:           12,
  },

  // ── Achievement card ──
  card: {
    width:        '47.5%',
    borderRadius: radius.card,
    borderWidth:  StyleSheet.hairlineWidth,
    padding:      14,
    gap:          6,
    alignItems:   'center',
  },
  cardIconCircle: {
    width:          48,
    height:         48,
    borderRadius:   24,
    alignItems:     'center',
    justifyContent: 'center',
    marginBottom:   2,
  },
  cardLabel: {
    fontSize:   13,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
    textAlign:  'center',
  },
  cardDesc: {
    fontSize:   11.5,
    fontFamily: 'Geist-Regular',
    textAlign:  'center',
    lineHeight: 15,
  },

  // ── Point badge ──
  pointBadge: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               4,
    paddingHorizontal: 8,
    paddingVertical:   3,
    borderRadius:      9999,
    marginTop:         4,
  },
  pointBadgeText: {
    fontSize:   10.5,
    fontFamily: 'Geist-Regular',
  },
});
