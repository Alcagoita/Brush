import React from 'react';
import { Pressable, Text } from 'react-native';
import { useTheme } from '../../theme';
import { PoiIcon } from '../../components/AppIcon';
import type { PoiType } from '../../types';
import { COPY } from '../../constants/copy';
import { styles } from './styles';

interface PoiTileProps {
  type: PoiType;
  label: string;
  selected: boolean;
  suggested?: boolean;
  onPress: () => void;
  palette: ReturnType<typeof useTheme>['palette'];
  /** Live tile width from getPoiTileWidth(useWindowDimensions().width) — kept
   *  out of the static StyleSheet so rotation/split-screen/fold reflow it. */
  width: number;
}

export function PoiTile({ type, label, selected, suggested, onPress, palette, width }: PoiTileProps) {
  const iconColor = selected ? palette.nearText : palette.muted;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={suggested ? `${label}, ${COPY.newTaskSheet.poiSuggestionHint}` : label}
      accessibilityState={{ selected }}
      style={[
        styles.poiTile,
        suggested && styles.poiTileSuggested,
        {
          width,
          backgroundColor: selected ? palette.nearTint2  : palette.surface,
          borderColor:     selected || suggested ? palette.nearBorder : palette.line,
        },
      ]}>
      <PoiIcon type={type} color={iconColor} size={22} />
      <Text style={[styles.poiTileLabel, { color: iconColor }]}>{label}</Text>
      {suggested && (
        <Text style={[styles.poiTileHint, { color: palette.nearText }]}>{COPY.newTaskSheet.poiSuggestionHint}</Text>
      )}
    </Pressable>
  );
}
