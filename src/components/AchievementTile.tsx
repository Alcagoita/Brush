/**
 * AchievementTile — reusable tile for the achievements grid.
 *
 * Used in PointsHistoryScreen (own achievements) and PublicProfileScreen
 * (friend's achievements, read-only). KAN-105.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radius } from '../theme/tokens';
import type { AchievementType, AchievementsMap } from '../types';
import { ACHIEVEMENTS, type AchievementIconKey } from '../services/achievements';
import type { useTheme } from '../theme';
import { COPY } from '../constants/copy';
import {
  CheckIcon,
  SunIcon,
  FlameIcon,
  PinIcon,
  StarIcon,
  MedalIcon,
  UsersIcon,
  LevelIcon,
} from './AppIcon';

// ─── Achievement catalogue ────────────────────────────────────────────────────

export function AchievementIcon({ icon, color, size }: { icon: AchievementIconKey; color: string; size: number }) {
  switch (icon) {
    case 'check': return <CheckIcon  color={color} size={size} />;
    case 'sun':   return <SunIcon    color={color} size={size} />;
    case 'flame': return <FlameIcon  color={color} size={size} />;
    case 'pin':   return <PinIcon    color={color} size={size} />;
    case 'star':  return <StarIcon   color={color} size={size} />;
    case 'medal': return <MedalIcon  color={color} size={size} />;
    case 'users': return <UsersIcon  color={color} size={size} />;
    case 'level': return <LevelIcon  color={color} size={size} />;
  }
}

export interface AchievementDef {
  type:      AchievementType;
  label:     string;
  icon:      AchievementIconKey;
  /** What happened, once it is earned. */
  line:      string;
  /** What to do, before it is earned. A secret one has none. */
  goal?:     string;
}

/** Read when called, never at import: the language can change (KAN-252). */
export function buildAchievementCatalogue(): AchievementDef[] {
  const copy = COPY.achievements.catalogue;
  return (Object.keys(ACHIEVEMENTS) as AchievementType[])
    .map(type => ({ type, icon: ACHIEVEMENTS[type].icon, ...copy[type] }));
}

const isEarned = (held: AchievementsMap) => (def: AchievementDef) => (held[def.type]?.earnCount ?? 0) > 0;

export const earnedAchievements = (held: AchievementsMap): AchievementDef[] =>
  buildAchievementCatalogue().filter(isEarned(held));

/** Those not earned yet, the secret ones last (KAN-684). */
export function achievementsToFind(held: AchievementsMap): AchievementDef[] {
  const toFind = buildAchievementCatalogue().filter(def => !isEarned(held)(def));
  return [...toFind.filter(def => def.goal), ...toFind.filter(def => !def.goal)];
}

// ─── Tile ─────────────────────────────────────────────────────────────────────

type Palette = ReturnType<typeof useTheme>['palette'];

interface Props {
  def:     AchievementDef;
  /** What happened, when it was earned, or both. */
  sub?:    string;
  palette: Palette;
}

export default function AchievementTile({ def, sub, palette }: Props) {
  return (
    <View
      style={[styles.tile, { backgroundColor: palette.nearTint2, borderColor: palette.nearBorder }]}
      accessible
      accessibilityLabel={[COPY.achievements.cardA11y(def.label), sub].filter(Boolean).join('. ')}>
      <View style={[styles.iconCircle, { backgroundColor: palette.accent + '22' }]}>
        <AchievementIcon icon={def.icon} color={palette.accent} size={22} />
      </View>
      <Text style={[styles.label, { color: palette.nearText }]}>{def.label}</Text>
      {sub ? <Text style={[styles.sub, { color: palette.muted }]}>{sub}</Text> : null}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

export const achievementsGridStyle = {
  flexDirection: 'row' as const,
  flexWrap:      'wrap' as const,
  gap:           12,
  marginBottom:  8,
};

const styles = StyleSheet.create({
  tile: {
    width:      '47%',
    borderRadius: radius.card,
    borderWidth:  1,
    padding:      16,
    gap:          8,
    alignItems:   'center',
  },
  iconCircle: {
    width:          52,
    height:         52,
    borderRadius:   26,
    alignItems:     'center',
    justifyContent: 'center',
  },
  label: {
    fontSize:   14,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
    textAlign:  'center',
  },
  sub: {
    fontSize:   12,
    fontFamily: 'Geist-Regular',
    textAlign:  'center',
    lineHeight: 16,
  },
});
