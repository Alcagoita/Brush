/**
 * Home, first in Places I know (KAN-678): always there, with the address once
 * there is one and what it is good for until then. Opens the Home screen.
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronRightIcon, HomeIcon } from '../AppIcon';
import { rowStyles, type Palette } from './shared';
import { useHome } from '../../services/home';
import { COPY } from '../../constants/copy';

export default function HomeRow({ palette, onPress }: { palette: Palette; onPress: () => void }) {
  const home = useHome();
  // Not read yet: neither "no home" nor an address is known to be true.
  const sub = home === undefined ? null : home?.address ?? COPY.home.settingsRowEmptySublabel;
  return (
    <Pressable
      testID="places-home-row"
      style={({ pressed }) => [rowStyles.row, { borderBottomColor: palette.line, opacity: pressed ? 0.6 : 1 }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={sub ? `${COPY.home.settingsRowLabel}. ${sub}` : COPY.home.settingsRowLabel}>
      <View style={[rowStyles.iconTile, { backgroundColor: palette.surface2 }]}>
        <HomeIcon color={palette.muted} size={20} />
      </View>
      <View style={rowStyles.rowText}>
        <Text style={[rowStyles.rowTitle, { color: palette.text }]}>{COPY.home.settingsRowLabel}</Text>
        {sub ? (
          <Text style={[rowStyles.rowSub, { color: palette.muted }]} numberOfLines={home ? 1 : 2}>{sub}</Text>
        ) : null}
      </View>
      <ChevronRightIcon color={palette.faint} size={14} />
    </Pressable>
  );
}
