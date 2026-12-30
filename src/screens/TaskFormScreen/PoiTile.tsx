import React from 'react';
import { Pressable, Text } from 'react-native';
import { useTheme } from '../../theme';
import { PoiIcon } from '../../components/AppIcon';
import type { PoiType } from '../../types';
import { styles } from './styles';

interface PoiTileProps {
  type: PoiType;
  label: string;
  selected: boolean;
  /** One of several places that fit the title; none is picked (KAN-704). */
  match?: boolean;
  onPress: () => void;
  palette: ReturnType<typeof useTheme>['palette'];
}

export function PoiTile({ type, label, selected, match, onPress, palette }: PoiTileProps) {
  const iconColor = selected ? palette.nearText : palette.muted;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[
        styles.poiTile,
        {
          backgroundColor: selected ? palette.nearTint2  : palette.surface,
          borderColor:     selected || match ? palette.nearBorder : palette.line,
        },
      ]}>
      <PoiIcon type={type} color={iconColor} size={22} />
      <Text
        style={[styles.poiTileLabel, { color: iconColor }]}
        numberOfLines={1}
        ellipsizeMode="tail">
        {label}
      </Text>
    </Pressable>
  );
}
