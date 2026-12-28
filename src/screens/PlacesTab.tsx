/**
 * PlacesTab — the "Places" tab body (KAN-304): home (KAN-678), then the favourites the user picked,
 * with the teach CTA under the list. Presentational; receives data + remove
 * handlers from PlacesScreen.
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PinIcon } from '../components/AppIcon';
import SectionHeader from '../components/places/SectionHeader';
import AddButton from '../components/places/AddButton';
import EmptyPanel from '../components/places/EmptyPanel';
import HomeRow from '../components/places/HomeRow';
import PlaceRow from '../components/places/PlaceRow';
import type { Palette } from '../components/places/shared';
import { brandKey, type PlaceEntry } from '../services/places';
import { COPY } from '../constants/copy';

export default function PlacesTab({ palette, favourites, onTeach, onRemoveFavourite, closeByKey = null, onOpenCloseBy, onOpenHome }: {
  palette: Palette;
  favourites: PlaceEntry[];
  onTeach: () => void;
  onRemoveFavourite: (id: string) => void;
  /** KAN-620 — the favourite the Lantern is calling about (brandKey), or null. */
  closeByKey?: string | null;
  onOpenCloseBy?: () => void;
  onOpenHome: () => void;
}) {
  // KAN-620 — while the call lives, its favourite sits first: the dot led here.
  const isCloseBy = (p: PlaceEntry) => closeByKey != null && brandKey(p.poiType, p.name) === closeByKey;
  const ordered = closeByKey == null ? favourites
    : [...favourites.filter(isCloseBy), ...favourites.filter(p => !isCloseBy(p))];
  return (
    <>
      <HomeRow palette={palette} onPress={onOpenHome} />
      <SectionHeader label={COPY.places.sectionFavourites} palette={palette} />
      {favourites.length === 0 ? (
        <EmptyPanel icon={PinIcon} line={COPY.places.emptyFavourites} palette={palette} />
      ) : (
        ordered.map(p => (
          <PlaceRow
            key={`${p.poiType} ${p.name}`}
            place={p}
            palette={palette}
            onRemove={() => onRemoveFavourite(p.id)}
            onOpenCloseBy={isCloseBy(p) ? onOpenCloseBy : undefined}
          />
        ))
      )}
      {/* Add button UNDER the list, so the items stay the focus. */}
      <View style={styles.favAddWrap}>
        <AddButton label={COPY.places.teachAction} onPress={onTeach} palette={palette} />
      </View>

    </>
  );
}

const styles = StyleSheet.create({
  favAddWrap: { marginTop: 12 },
});
