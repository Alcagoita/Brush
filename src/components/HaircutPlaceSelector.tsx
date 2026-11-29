import React from 'react';
import SubtypePills from './SubtypePills';
import { PoiIcon } from './AppIcon/poi';
import { poiCatalogLabel, type PoiType } from '../types';

/**
 * KAN-475. The optional pills under Haircut: which kind of place, never whose
 * hair. Nothing selected keeps the task on `haircut`, which searches both.
 */
export type HaircutPlace = Extract<PoiType, 'barber' | 'hairdresser'>;

const PLACES: HaircutPlace[] = ['barber', 'hairdresser'];

interface HaircutPlaceSelectorProps {
  selected: HaircutPlace | null;
  onSelect: (place: HaircutPlace | null) => void;
}

export default function HaircutPlaceSelector({ selected, onSelect }: HaircutPlaceSelectorProps) {
  return (
    <SubtypePills
      options={PLACES.map(place => ({
        value: place,
        label: poiCatalogLabel(place),
        renderIcon: (color: string) => <PoiIcon type={place} color={color} size={15} />,
      }))}
      selected={selected}
      onSelect={onSelect}
    />
  );
}
