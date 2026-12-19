/**
 * KAN-620 — the favourite the Lantern is calling about, in Places I know.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { COPY } from '../../../src/constants/copy';
import PlacesTab from '../../../src/screens/PlacesTab';
import { brandKey } from '../../../src/services/places';

jest.mock('../../../src/theme', () => ({ useTheme: () => ({ language: 'en' }) }));
jest.mock('../../../src/components/AppIcon', () => ({ PoiIcon: () => null, StarIcon: () => null, FootstepsIcon: () => null, PlusIcon: () => null }));

const palette = { bg: '#fff', surface2: '#eee', text: '#000', muted: '#999', line: '#ddd', accent: '#e8a86a' } as never;
const FAVS = [
  { poiType: 'pharmacy', name: 'Farmácia Sol', taught: true, id: 'a' },
  { poiType: 'cafe', name: 'Starbucks', taught: true, id: 'b' },
];

const renderTab = (closeByKey: string | null, onOpenCloseBy = jest.fn()) => render(
  <PlacesTab palette={palette} favourites={FAVS} usuals={[]} onTeach={jest.fn()} onRemoveFavourite={jest.fn()} onRemoveUsual={jest.fn()}
    closeByKey={closeByKey} onOpenCloseBy={onOpenCloseBy} />,
);

describe('Places I know — the favourite close by (KAN-620)', () => {
  it('with no call: the usual order, no dot, no "Close by"', () => {
    renderTab(null);
    expect(screen.queryByTestId('place-row-dot')).toBeNull();
    expect(screen.queryByText(new RegExp(COPY.places.closeBy))).toBeNull();
    const names = screen.getAllByText(/Farmácia Sol|Starbucks/).map(n => n.props.children);
    expect(names).toEqual(['Farmácia Sol', 'Starbucks']);
  });

  it('pins the close-by favourite first, with the dot and "Close by"', () => {
    renderTab(brandKey('cafe', 'Starbucks'));
    const names = screen.getAllByText(/^(Farmácia Sol|Starbucks)$/).map(n => n.props.children);
    expect(names).toEqual(['Starbucks', 'Farmácia Sol']);
    expect(screen.getAllByTestId('place-row-dot')).toHaveLength(1);
    expect(screen.getByText(` · ${COPY.places.closeBy}`)).toBeTruthy();
  });

  it('its row opens the sheet; the others are no buttons', () => {
    const onOpen = jest.fn();
    renderTab(brandKey('cafe', 'Starbucks'), onOpen);
    const rows = screen.getAllByTestId('place-row-close-by');
    expect(rows).toHaveLength(1);
    expect(rows[0].props.accessibilityLabel).toBe(COPY.places.closeByA11y('Starbucks'));
    fireEvent.press(rows[0]);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('× still forgets it', () => {
    const onRemove = jest.fn();
    render(
      <PlacesTab palette={palette} favourites={FAVS} usuals={[]} onTeach={jest.fn()} onRemoveFavourite={onRemove} onRemoveUsual={jest.fn()}
        closeByKey={brandKey('cafe', 'Starbucks')} onOpenCloseBy={jest.fn()} />,
    );
    fireEvent.press(screen.getByLabelText(COPY.places.forgetA11y('Starbucks')));
    expect(onRemove).toHaveBeenCalledWith('b');
  });
});
