/**
 * KindChips — KAN-418
 *
 * The one way to add a line to a day: pick a kind of place from chips, never
 * type one. The same chips and limit as the find screen ("Not sure where"),
 * so every line carries a place type. Gym and bank need a brand a label cannot
 * give, so they are not offered here.
 */

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { fonts, radius } from '../../theme/tokens';
import { COPY } from '../../constants/copy';
import { placeTypeLabel } from './placeTypeLabel';
import { FIND_BASE_KINDS, FIND_MAX_KINDS, FIND_MORE_KINDS } from '../../services/findWhere';
import { poiTypeRequiresBrand } from '../../services/brandDictionary';
import { PoiIcon } from '../AppIcon';

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

interface KindChipsProps {
  /** Kinds already on the day: they show selected. */
  selected: readonly string[];
  onToggle: (kind: string) => void;
  /** Kinds that cannot be taken back from here (lines already saved on an open day). */
  locked?: readonly string[];
  /** Nothing can be changed (the day is ending). */
  frozen?: boolean;
  /** Prefix of the chips' testIDs. */
  idPrefix: string;
  /** The chips shown first, and the ones behind "More". Go out's unless given. */
  base?: readonly string[];
  more?: readonly string[];
}

export default function KindChips({ selected, onToggle, locked = [], frozen = false, idPrefix, base = FIND_BASE_KINDS, more = FIND_MORE_KINDS }: KindChipsProps) {
  const { palette } = useTheme();
  const [moreOpen, setMoreOpen] = useState(false);
  const kinds = [...base, ...(moreOpen ? more : [])].filter(kind => !poiTypeRequiresBrand(kind));

  return (
    <View style={styles.chips}>
      {kinds.map(kind => {
        const on = selected.includes(kind);
        // At the limit only deselecting works; a saved line stays.
        const disabled = (!on && selected.length >= FIND_MAX_KINDS) || locked.includes(kind) || frozen;
        return (
          <Pressable
            key={kind}
            testID={`${idPrefix}-${kind}`}
            onPress={() => { if (!disabled) { onToggle(kind); } }}
            hitSlop={{ top: 2, bottom: 2 }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on, disabled }}
            style={[
              !on && disabled && styles.dim,
              styles.chip,
              on
                ? { backgroundColor: palette.text, borderColor: palette.text }
                : { backgroundColor: palette.bg, borderColor: palette.dayPaperLine },
            ]}>
            <PoiIcon type={kind} color={on ? palette.bg : palette.muted} size={16} />
            <Text style={[styles.label, { color: on ? palette.bg : palette.text }]}>
              {cap(placeTypeLabel(kind))}
            </Text>
          </Pressable>
        );
      })}
      <Pressable
        testID={`${idPrefix}-more`}
        onPress={() => setMoreOpen(open => !open)}
        hitSlop={{ top: 2, bottom: 2 }}
        accessibilityRole="button"
        accessibilityState={{ expanded: moreOpen }}
        style={[styles.chip, styles.moreChip, { backgroundColor: palette.bg, borderColor: palette.dayPaperLine }]}>
        <Text style={[styles.label, styles.moreLabel, { color: palette.text }]}>
          {moreOpen ? COPY.goOut.find.fewer : COPY.goOut.find.more}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // KAN-573: a place icon leads each chip, so the left side is a little tighter.
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.chip, paddingLeft: 12, paddingRight: 14, minHeight: 40 },
  // "More" carries no icon: even padding.
  moreChip: { paddingLeft: 14 },
  label: { fontSize: 14, fontFamily: fonts.families.medium },
  // "More" is the odd one out: same chip, regular weight.
  moreLabel: { fontFamily: fonts.families.regular },
  dim: { opacity: 0.6 },
});
