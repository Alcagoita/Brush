import React from 'react';
import { render, screen } from '@testing-library/react-native';
import FoodTypeSelector from '../../src/components/FoodTypeSelector';
import StoreSubtypeSelector from '../../src/components/StoreSubtypeSelector';
import { restaurantFoodTypeDisplayLabel } from '../../src/services/restaurantFoodTypes';
import { storeSubtypeDisplayLabel } from '../../src/services/storeSubtypes';

jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    language: 'en',
    palette: {
      surface: '#fff', surface2: '#eee', line: '#ddd', text: '#000', muted: '#999',
      nearTint: '#fee', nearTint2: '#fdd', nearBorder: '#fcc', nearText: '#900',
    },
  }),
}));

const labels = () => screen.getAllByRole('radio').map(pill => pill.props.accessibilityLabel);
const food = (type: Parameters<typeof restaurantFoodTypeDisplayLabel>[0]) => restaurantFoodTypeDisplayLabel(type, 'en');
const shop = (type: Parameters<typeof storeSubtypeDisplayLabel>[0]) => storeSubtypeDisplayLabel(type, 'en');
const onSelect = jest.fn();

describe('type pickers lead with the chosen type (KAN-647)', () => {
  it('puts a saved cuisine first, and follows a new choice', () => {
    const view = render(<FoodTypeSelector selected="gluten_free" onSelect={onSelect} />);
    expect(labels()[0]).toBe(food('gluten_free'));

    view.rerender(<FoodTypeSelector selected="sushi" onSelect={onSelect} />);
    expect(labels().slice(0, 2)).toEqual([food('sushi'), food('portuguese')]);
  });

  it('keeps the usual order when no cuisine is chosen', () => {
    render(<FoodTypeSelector selected={null} onSelect={onSelect} />);
    expect(labels()[0]).toBe(food('portuguese'));
  });

  it('puts a saved shop kind first, and follows a new choice', () => {
    const view = render(<StoreSubtypeSelector selected="jewelry" onSelect={onSelect} />);
    expect(labels()[0]).toBe(shop('jewelry'));

    view.rerender(<StoreSubtypeSelector selected="pet" onSelect={onSelect} />);
    expect(labels().slice(0, 2)).toEqual([shop('pet'), shop('clothing')]);
  });

  it('puts the chosen shop kind ahead of the guessed one', () => {
    render(<StoreSubtypeSelector selected="pet" suggested="books" onSelect={onSelect} />);
    expect(labels().slice(0, 2)).toEqual([shop('pet'), shop('books')]);
  });
});
