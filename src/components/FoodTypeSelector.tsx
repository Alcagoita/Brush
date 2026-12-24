import React, { useState } from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { S } from './AppIcon/shared';
import SubtypePills from './SubtypePills';
import { useTheme } from '../theme';
import {
  listRestaurantFoodTypes,
  restaurantFoodTypeDisplayLabel,
  type RestaurantFoodType,
} from '../services/restaurantFoodTypes';
import { getTypeOrder, inOrder } from '../services/typeOrder';

interface FoodTypeSelectorProps {
  selected: RestaurantFoodType | null;
  onSelect: (foodType: RestaurantFoodType | null) => void;
}

function FoodTypeIcon({ type, color, size = 16 }: { type: RestaurantFoodType; color: string; size?: number }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none' };

  switch (type) {
    case 'vegetarian':
    case 'healthy':
      return (
        <Svg {...p}>
          <Path d="M5 13c5-8 12-8 15-8-1 7-5 12-12 12H5z" stroke={color} strokeWidth={1.6} {...S} />
          <Path d="M5 19c3-4 6-6 11-9" stroke={color} strokeWidth={1.6} {...S} />
        </Svg>
      );
    case 'italian':
      return (
        <Svg {...p}>
          <Circle cx="12" cy="12" r="8" stroke={color} strokeWidth={1.6} {...S} />
          <Circle cx="9" cy="10" r="1" fill={color} stroke="none" />
          <Circle cx="14" cy="14" r="1" fill={color} stroke="none" />
          <Path d="M15 8l2-2" stroke={color} strokeWidth={1.6} {...S} />
        </Svg>
      );
    case 'burger':
      return (
        <Svg {...p}>
          <Path d="M5 11c1-4 13-4 14 0" stroke={color} strokeWidth={1.6} {...S} />
          <Path d="M4 14h16" stroke={color} strokeWidth={1.6} {...S} />
          <Path d="M6 17h12" stroke={color} strokeWidth={1.6} {...S} />
          <Circle cx="10" cy="8" r="0.8" fill={color} stroke="none" />
          <Circle cx="14" cy="8" r="0.8" fill={color} stroke="none" />
        </Svg>
      );
    case 'sushi':
      return (
        <Svg {...p}>
          <Rect x="4" y="7" width="16" height="10" rx="5" stroke={color} strokeWidth={1.6} {...S} />
          <Circle cx="12" cy="12" r="2.5" stroke={color} strokeWidth={1.6} {...S} />
        </Svg>
      );
    case 'mexican':
      return (
        <Svg {...p}>
          <Path d="M5 15a7 7 0 0 1 14 0v2H5v-2z" stroke={color} strokeWidth={1.6} {...S} />
          <Path d="M8 15c1-2 2-3 4-3s3 1 4 3" stroke={color} strokeWidth={1.6} {...S} />
        </Svg>
      );
    case 'indian':
    case 'thai':
      return (
        <Svg {...p}>
          <Path d="M5 11h14l-1 6H6l-1-6z" stroke={color} strokeWidth={1.6} {...S} />
          <Path d="M8 8c1-1 1-2 0-3M12 8c1-1 1-2 0-3M16 8c1-1 1-2 0-3" stroke={color} strokeWidth={1.6} {...S} />
          <Path d="M4 19h16" stroke={color} strokeWidth={1.6} {...S} />
        </Svg>
      );
    case 'steak':
      return (
        <Svg {...p}>
          <Path d="M7 8c3-5 12-2 11 5-1 6-10 8-13 3-2-3 0-6 2-8z" stroke={color} strokeWidth={1.6} {...S} />
          <Circle cx="11" cy="13" r="2" stroke={color} strokeWidth={1.6} {...S} />
        </Svg>
      );
    case 'pizza':
      return (
        <Svg {...p}>
          <Path d="M12 3l9 5-8 13-8-13 7-5z" stroke={color} strokeWidth={1.6} {...S} />
          <Circle cx="10" cy="9" r="0.9" fill={color} stroke="none" />
          <Circle cx="13" cy="12" r="0.9" fill={color} stroke="none" />
        </Svg>
      );
    case 'seafood':
      return (
        <Svg {...p}>
          <Path d="M4 12c4-6 12-6 15 0-3 6-11 6-15 0z" stroke={color} strokeWidth={1.6} {...S} />
          <Path d="M19 12l2-3M19 12l2 3" stroke={color} strokeWidth={1.6} {...S} />
          <Circle cx="9" cy="11" r="0.9" fill={color} stroke="none" />
        </Svg>
      );
    case 'bbq':
      return (
        <Svg {...p}>
          <Path d="M9 4c0 2-2 3-2 5s2 2 2 4M13 4c0 2-2 3-2 5s2 2 2 4" stroke={color} strokeWidth={1.6} {...S} />
          <Path d="M5 15h14a7 7 0 0 1-14 0z" stroke={color} strokeWidth={1.6} {...S} />
        </Svg>
      );
    case 'brazilian':
      return (
        <Svg {...p}>
          <Line x1="5" y1="4" x2="19" y2="18" stroke={color} strokeWidth={1.6} {...S} />
          <Circle cx="9" cy="9" r="2" stroke={color} strokeWidth={1.6} {...S} />
          <Circle cx="13" cy="13" r="2" stroke={color} strokeWidth={1.6} {...S} />
        </Svg>
      );
    case 'mediterranean':
      return (
        <Svg {...p}>
          <Path d="M5 12h14a7 7 0 0 1-14 0z" stroke={color} strokeWidth={1.6} {...S} />
          <Circle cx="12" cy="8" r="2" stroke={color} strokeWidth={1.6} {...S} />
          <Path d="M12 6c2-2 4-1 4-1" stroke={color} strokeWidth={1.6} {...S} />
        </Svg>
      );
    case 'asian':
      return (
        <Svg {...p}>
          <Path d="M5 11h14l-1 3a6 6 0 0 1-12 0l-1-3z" stroke={color} strokeWidth={1.6} {...S} />
          <Path d="M9 8l8-3M11 9l7-2" stroke={color} strokeWidth={1.6} {...S} />
        </Svg>
      );
    case 'portuguese':
    default:
      return (
        <Svg {...p}>
          <Circle cx="12" cy="12" r="8" stroke={color} strokeWidth={1.6} {...S} />
          <Line x1="12" y1="4" x2="12" y2="20" stroke={color} strokeWidth={1.6} {...S} />
          <Line x1="4" y1="12" x2="20" y2="12" stroke={color} strokeWidth={1.6} {...S} />
        </Svg>
      );
  }
}

export default function FoodTypeSelector({ selected, onSelect }: FoodTypeSelectorProps) {
  const { language } = useTheme();
  // Read once, so a newly fetched order never moves the pills being looked at.
  const [order] = useState(getTypeOrder);
  const ranked = selected ? [selected, ...order.food_cuisine] : order.food_cuisine;
  return (
    <SubtypePills
      options={inOrder(listRestaurantFoodTypes(), ranked).map(type => ({
        value: type,
        label: restaurantFoodTypeDisplayLabel(type, language),
        renderIcon: (color: string) => <FoodTypeIcon type={type} color={color} size={15} />,
      }))}
      selected={selected}
      onSelect={onSelect}
    />
  );
}
