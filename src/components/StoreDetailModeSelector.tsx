import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COPY } from '../constants/copy';
import { useTheme } from '../theme';
import { fonts, radius, spacing } from '../theme/tokens';

/** `name` is only offered where `labels.name` is given: a gym's "Your gym" (KAN-544). */
export type StoreDetailMode = 'type' | 'brand' | 'name';

interface StoreDetailModeSelectorProps {
  value: StoreDetailMode;
  onSelect: (value: StoreDetailMode) => void;
  /** Other words for the same two-way choice, e.g. "Any gym" / "A chain" (KAN-544). */
  labels?: { type: string; typeA11y?: string; brand: string; brandA11y: string; name?: string; nameA11y?: string };
}

/** Shared Store detail choice for quick create and the full task form. */
export default function StoreDetailModeSelector({ value, onSelect, labels }: StoreDetailModeSelectorProps) {
  const { palette } = useTheme();
  const options: Array<{ value: StoreDetailMode; label: string; accessibilityLabel: string }> = [
    {
      value: 'type',
      label: labels?.type ?? COPY.newTaskSheet.storeDetailType,
      accessibilityLabel: labels?.typeA11y ?? labels?.type ?? COPY.newTaskSheet.storeDetailType,
    },
    {
      value: 'brand',
      label: labels?.brand ?? COPY.newTaskSheet.storeDetailBrand,
      accessibilityLabel: labels?.brandA11y ?? COPY.newTaskSheet.storeDetailBrandA11y,
    },
    ...(labels?.name ? [{
      value: 'name' as const,
      label: labels.name,
      accessibilityLabel: labels.nameA11y ?? labels.name,
    }] : []),
  ];

  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map(option => {
        const checked = value === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.accessibilityLabel}
            accessibilityState={{ checked }}
            onPress={() => onSelect(option.value)}
            // Theme tokens vary at runtime; this is not a hardcoded style.
            // eslint-disable-next-line react-native/no-inline-styles
            style={[styles.option, {
              borderColor: palette.line,
              backgroundColor: checked ? palette.surface : 'transparent',
            }]}
          >
            <Text style={[styles.label, { color: checked ? palette.text : palette.muted }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginTop: spacing[2],
    gap: spacing[2],
  },
  option: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.ctaBtn,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  label: {
    fontSize: 13,
    fontFamily: fonts.families.medium,
  },
});
