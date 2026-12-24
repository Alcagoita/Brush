import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing } from '../theme/tokens';
import { useTheme } from '../theme';

/**
 * The optional "Specific type?" pill row under a place type: restaurant
 * cuisines (FoodTypeSelector) and, since KAN-475, haircut places. Tapping the
 * selected pill clears it; nothing selected means any of them.
 */
export interface SubtypePillOption<T extends string> {
  value: T;
  label: string;
  /** Omitted for a pill that names no single kind (KAN-475's Either). */
  renderIcon?: (color: string) => React.ReactNode;
}

interface SubtypePillsProps<T extends string> {
  options: SubtypePillOption<T>[];
  selected: T | null;
  onSelect: (value: T | null) => void;
}

export default function SubtypePills<T extends string>({ options, selected, onSelect }: SubtypePillsProps<T>) {
  const { palette } = useTheme();
  const scroll = useRef<ScrollView>(null);
  const selectedLeads = selected !== null && options[0]?.value === selected;

  // A chosen pill that sits first is brought into view.
  useEffect(() => {
    if (selectedLeads) { scroll.current?.scrollTo({ x: 0, animated: true }); }
  }, [selectedLeads, selected]);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.row}
      style={styles.mask}>
      {options.map(option => {
        const active = selected === option.value;
        const fg = active ? palette.nearText : palette.text;
        return (
          <Pressable
            key={option.value}
            onPress={() => onSelect(active ? null : option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: active }}
            style={[
              styles.pill,
              {
                backgroundColor: active ? palette.nearTint2 : palette.surface,
                borderColor: active ? palette.nearBorder : palette.line,
              },
            ]}>
            {option.renderIcon && (
              <View style={[styles.iconPill, { backgroundColor: active ? palette.nearTint : palette.surface2 }]}>
                {option.renderIcon(active ? palette.nearText : palette.muted)}
              </View>
            )}
            <Text style={[styles.label, { color: fg }]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  mask: {
    marginRight: -spacing.page,
  },
  row: {
    gap: 8,
    paddingRight: spacing.page,
  },
  pill: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.chip,
    paddingLeft: 7,
    paddingRight: 12,
  },
  iconPill: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 13,
    fontFamily: fonts.families.medium,
    fontWeight: '500',
  },
});
