/**
 * PlacesTab — the "Places" tab body (KAN-304): Favourites (taught) and Your
 * usuals (inferred), never merged, with the teach CTA under the Favourites
 * list. Presentational; receives data + remove handlers from PlacesScreen.
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { sectionTitleStyle } from '../theme/tokens';
import { StarIcon, FootstepsIcon } from '../components/AppIcon';
import SectionHeader from '../components/places/SectionHeader';
import AddButton from '../components/places/AddButton';
import EmptyPanel from '../components/places/EmptyPanel';
import PlaceRow from '../components/places/PlaceRow';
import type { Palette } from '../components/places/shared';
import { brandKey, type PlaceEntry } from '../services/places';
import { COPY } from '../constants/copy';

export default function PlacesTab({ palette, favourites, usuals, onTeach, onRemoveFavourite, onRemoveUsual, closeByKey = null, onOpenCloseBy }: {
  palette: Palette;
  favourites: PlaceEntry[];
  usuals: PlaceEntry[];
  onTeach: () => void;
  onRemoveFavourite: (id: string) => void;
  onRemoveUsual: (poiType: string, name: string) => void;
  /** KAN-620 — the favourite the Lantern is calling about (brandKey), or null. */
  closeByKey?: string | null;
  onOpenCloseBy?: () => void;
}) {
  // KAN-620 — while the call lives, its favourite sits first: the dot led here.
  const isCloseBy = (p: PlaceEntry) => closeByKey != null && brandKey(p.poiType, p.name) === closeByKey;
  const ordered = closeByKey == null ? favourites
    : [...favourites.filter(isCloseBy), ...favourites.filter(p => !isCloseBy(p))];
  return (
    <>
      <SectionHeader label={COPY.places.sectionFavourites} palette={palette} />
      {favourites.length === 0 ? (
        <EmptyPanel icon={StarIcon} line={COPY.places.emptyFavourites} palette={palette} />
      ) : (
        ordered.map(p => (
          <PlaceRow
            key={`${p.poiType} ${p.name}`}
            place={p}
            palette={palette}
            onRemove={() => onRemoveFavourite(p.id!)}
            onOpenCloseBy={isCloseBy(p) ? onOpenCloseBy : undefined}
          />
        ))
      )}
      {/* Add button UNDER the list, so the items stay the focus. */}
      <View style={styles.favAddWrap}>
        <AddButton label={COPY.places.teachAction} onPress={onTeach} palette={palette} />
      </View>

      {/* Double the gap before the second section. */}
      <SectionHeader label={COPY.places.sectionUsuals} palette={palette} style={styles.secondSection} />
      {usuals.length === 0 ? (
        <EmptyPanel icon={FootstepsIcon} line={COPY.places.emptyUsuals} palette={palette} />
      ) : (
        usuals.map(p => (
          <PlaceRow key={`${p.poiType} ${p.name}`} place={p} palette={palette} onRemove={() => onRemoveUsual(p.poiType, p.name)} />
        ))
      )}
    </>
  );
}

const styles = StyleSheet.create({
  favAddWrap: { marginTop: 12 },
  // 2× the shared section-header top margin, to open up the gap before the
  // second section.
  secondSection: { marginTop: (sectionTitleStyle.marginTop as number) * 2 },
});
