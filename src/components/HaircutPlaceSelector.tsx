import React from 'react';
import SubtypePills from './SubtypePills';
import { PoiIcon } from './AppIcon/poi';
import { COPY } from '../constants/copy';
import { poiCatalogLabel, type PoiType } from '../types';

/**
 * KAN-475. The pills under Haircut: which kind of place, never whose hair.
 * Either is the default and keeps the task on `haircut`, which searches both;
 * tapping the selected Barbershop or Hairdresser goes back to Either.
 */
export type HaircutPlace = Extract<PoiType, 'haircut' | 'barber' | 'hairdresser'>;

interface HaircutPlaceSelectorProps {
  selected: HaircutPlace;
  onSelect: (place: HaircutPlace) => void;
}

export default function HaircutPlaceSelector({ selected, onSelect }: HaircutPlaceSelectorProps) {
  const options = [
    ...(['barber', 'hairdresser'] as const).map(place => ({
      value: place as HaircutPlace,
      label: poiCatalogLabel(place),
      renderIcon: (color: string) => <PoiIcon type={place} color={color} size={15} />,
    })),
    { value: 'haircut' as HaircutPlace, label: COPY.newTaskSheet.haircutEither },
  ];
  return (
    <SubtypePills
      options={options}
      selected={selected}
      onSelect={place => onSelect(place ?? 'haircut')}
    />
  );
}
