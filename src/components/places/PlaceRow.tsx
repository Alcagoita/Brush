/**
 * Brand row (Favourites / Your usuals) — TaskRow geometry, two lines (KAN-304).
 * KAN-620: the favourite the Lantern is calling about carries the Lantern's
 * dot and "Close by", and the whole row opens its sheet. Never amber.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PoiIcon } from '../AppIcon';
import { RemoveX, rowStyles, type Palette } from './shared';
import { placeEntryTitle, placeEntryTypeLabel } from '../../services/placesFormat';
import type { PlaceEntry } from '../../services/places';
import { COPY } from '../../constants/copy';
import { useTheme } from '../../theme';

export default function PlaceRow({ place, palette, onRemove, onOpenCloseBy }: {
  place: PlaceEntry;
  palette: Palette;
  onRemove: () => void;
  /** KAN-620 — set only on the favourite close by: the row opens its sheet. */
  onOpenCloseBy?: () => void;
}) {
  const { language } = useTheme();
  const title = placeEntryTitle(place.name, language);
  const type = placeEntryTypeLabel(place.poiType, place.name);
  const secondary = place.taught ? type : COPY.places.usualSecondary(type);
  const closeBy = onOpenCloseBy != null;
  const body = (
    <>
      <View style={[rowStyles.iconTile, { backgroundColor: palette.surface2 }]}>
        <PoiIcon type={place.poiType} color={palette.muted} size={20} />
      </View>
      <View style={rowStyles.rowText}>
        <View style={styles.titleLine}>
          <Text style={[rowStyles.rowTitle, styles.title, { color: palette.text }]} numberOfLines={1}>{title}</Text>
          {closeBy && <View testID="place-row-dot" style={[styles.dot, { backgroundColor: palette.accent, borderColor: palette.bg }]} />}
        </View>
        <Text style={[rowStyles.rowSub, { color: palette.muted }]} numberOfLines={1}>
          {secondary}
          {closeBy && <Text style={{ color: palette.text }}>{` · ${COPY.places.closeBy}`}</Text>}
        </Text>
      </View>
    </>
  );
  return (
    <View style={[rowStyles.row, { borderBottomColor: palette.line }]}>
      {closeBy ? (
        <Pressable
          testID="place-row-close-by"
          style={({ pressed }) => [styles.press, { opacity: pressed ? 0.6 : 1 }]}
          onPress={onOpenCloseBy}
          accessibilityRole="button"
          accessibilityLabel={COPY.places.closeByA11y(title)}>
          {body}
        </Pressable>
      ) : body}
      <RemoveX onPress={onRemove} label={COPY.places.forgetA11y(title)} palette={palette} />
    </View>
  );
}

const styles = StyleSheet.create({
  // The row's own vertical padding moves inside, so the target is the full row (≥ 44).
  press: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: -14, paddingVertical: 14 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flexShrink: 1 },
  // The Lantern's dot (KAN-509), inline after the name.
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
});
