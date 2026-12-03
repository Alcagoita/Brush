/**
 * SheetTabs — KAN-526
 *
 * Index tabs standing on the add sheet's top edge, grouped on the left like
 * agenda dividers. A tab always wears its own card's colour, front or back;
 * the front tab is 1 px taller and pulled down 1 px so it covers the card's
 * top border and reads as joined to it.
 *
 * The row spans the full width and is part of the sheet for touch: a tap
 * beside a tab lands here, never on the scrim that closes the sheet.
 *
 * Laid out from an array so a third tab fits without a redesign. No nudge or
 * attention animation (owner, 2026-12-03).
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { fonts } from '../theme/tokens';

export interface SheetTab<K extends string> {
  key: K;
  label: string;
  a11yLabel: string;
  /** The colour of the card this tab opens; the tab wears it front or back. */
  surface: string;
  Icon: React.ComponentType<{ color: string; size?: number }>;
}

interface SheetTabsProps<K extends string> {
  tabs: SheetTab<K>[];
  active: K;
  onSelect: (key: K) => void;
}

/** Back tab height; the front tab is one more. Exported for the sheet's height cap. */
export const SHEET_TAB_HEIGHT = 40;

export default function SheetTabs<K extends string>({ tabs, active, onSelect }: SheetTabsProps<K>) {
  const { palette } = useTheme();

  return (
    <View testID="sheet-tabs" accessibilityRole="tablist" style={styles.row}>
      {tabs.map(tab => {
        const front = tab.key === active;
        const color = front ? palette.text : palette.tabBack;
        return (
          <Pressable
            key={tab.key}
            testID={`sheet-tab-${tab.key}`}
            onPress={() => { if (!front) { onSelect(tab.key); } }}
            // 40 + 4 above = 44 pt tall; 3 a side fills the 6 pt gap.
            hitSlop={{ top: 4, left: 3, right: 3 }}
            accessibilityRole="tab"
            accessibilityLabel={tab.a11yLabel}
            accessibilityState={{ selected: front }}
            style={[
              styles.tab,
              front ? styles.front : styles.back,
              { backgroundColor: tab.surface, borderColor: palette.separatorStrong },
            ]}>
            <tab.Icon color={color} size={15} />
            <Text
              numberOfLines={1}
              style={[styles.label, { color, fontFamily: front ? fonts.families.semibold : fonts.families.medium }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems:    'flex-end',
    gap:           6,
    // Lines the first tab up with the sheet's content margin, so both of the
    // sheet's top corners stay round.
    paddingLeft:   22,
    height:        SHEET_TAB_HEIGHT + 1,
    zIndex:        1,
  },
  tab: {
    flexDirection:        'row',
    alignItems:           'center',
    gap:                  6,
    paddingHorizontal:    15,
    borderTopLeftRadius:  14,
    borderTopRightRadius: 14,
    borderTopWidth:       1,
    borderLeftWidth:      1,
    borderRightWidth:     1,
    borderBottomWidth:    0,
  },
  front: {
    height:       SHEET_TAB_HEIGHT + 1,
    marginBottom: -1,
  },
  back: {
    height: SHEET_TAB_HEIGHT,
  },
  label: {
    fontSize: 14,
  },
});
