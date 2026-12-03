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

/** Back tab height as drawn; the front tab is one more. */
export const SHEET_TAB_HEIGHT = 40;
/** The row's height: each tab's touch area is 44 pt tall inside it (a touch
 *  outside a parent's bounds never arrives on Android, so no vertical hitSlop).
 *  Exported for the sheet's height cap. */
export const SHEET_TABS_ROW_HEIGHT = 44;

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
            // 44 pt tall inside the row; 3 a side fills the 6 pt gap, still inside the full-width row.
            hitSlop={{ left: 3, right: 3 }}
            accessibilityRole="tab"
            accessibilityLabel={tab.a11yLabel}
            accessibilityState={{ selected: front }}
            style={[styles.touch, front && styles.touchFront]}>
            <View
              testID={`sheet-tab-${tab.key}-face`}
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
            </View>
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
    height:        SHEET_TABS_ROW_HEIGHT,
    zIndex:        1,
  },
  // The touch area: 44 pt tall, the drawn tab sits at its bottom.
  touch: {
    height:         SHEET_TABS_ROW_HEIGHT,
    justifyContent: 'flex-end',
  },
  // The front tab hangs 1 pt below the row, over the card's top border.
  touchFront: {
    height:       SHEET_TABS_ROW_HEIGHT + 1,
    marginBottom: -1,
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
    height: SHEET_TAB_HEIGHT + 1,
  },
  back: {
    height: SHEET_TAB_HEIGHT,
  },
  label: {
    fontSize: 14,
  },
});
