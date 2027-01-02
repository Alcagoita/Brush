/**
 * KAN-514 — the mall Nearby card: the centre, a row per task with the place
 * and its floor (never a distance), and "Try another place" per row.
 */
import React from 'react';
import { configure, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import { lightPalette, darkPalette, spacing } from '../../src/theme/tokens';

/** WCAG 2 contrast ratio between two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Pages that are not showing are hidden from the screen reader (KAN-522), which
// RNTL honours by default; these tests look across every page.
beforeAll(() => configure({ defaultIncludeHiddenElements: true }));
afterAll(() => configure({ defaultIncludeHiddenElements: false }));

jest.mock('../../src/theme', () => ({
  useTheme: () => ({ palette: jest.requireActual('../../src/theme/tokens').lightPalette }),
}));
jest.mock('../../src/components/AppIcon', () => ({ PoiIcon: () => null }));

import MallNearbyCard, { chunkRows } from '../../src/components/MallNearbyCard';
import type { MallRow } from '../../src/services/mallSuggestions';
import type { Task } from '../../src/types';

function task(id: string, title: string, poi: string): Task {
  return { id, title, poi, category: 'errands', done: false, date: '2026-11-14', createdAt: {} } as unknown as Task;
}

const ROWS: MallRow[] = [
  {
    task: task('coffee', 'Coffee beans', 'cafe'),
    candidates: [{ key: 'unit:pans', name: 'Café Pans', floors: ['0'], poiType: 'cafe' }],
  },
  {
    task: task('shirt', 'Buy a white shirt', 'store'),
    candidates: [
      { key: 'brand:Zara', name: 'Zara', floors: ['1'], poiType: 'store' },
      { key: 'brand:Mango', name: 'Mango', floors: ['2'], poiType: 'store' },
    ],
  },
  {
    task: task('acai', 'Açaí bowl', 'restaurant'),
    candidates: [{ key: 'brand:OAKBERRY', name: 'OAKBERRY', floors: ['0', '2'], poiType: 'restaurant' }],
  },
  {
    task: task('snack', 'Snack', 'cafe'),
    candidates: [{ key: 'unit:kiosk', name: 'Kiosk', floors: [], poiType: 'cafe' }],
  },
];

describe('MallNearbyCard', () => {
  it('shows the centre, the count, and each place with its floor — no distance anywhere', () => {
    render(<MallNearbyCard centreName="Alma Shopping" rows={ROWS} />);

    expect(screen.getByText("While you're at Alma Shopping")).toBeTruthy();
    expect(screen.getByText('Four waiting here')).toBeTruthy();
    expect(screen.getByText('Café Pans · Floor 0')).toBeTruthy();
    expect(screen.getByText('Zara · Floor 1')).toBeTruthy();
    expect(screen.getByText('OAKBERRY · Floors 0 and 2')).toBeTruthy();
    expect(screen.getByText('Kiosk')).toBeTruthy();
    expect(screen.queryByText(/\d+\s?(m|km)\b/)).toBeNull();
  });

  it('offers "Try another place" only on a row with two or more places', () => {
    render(<MallNearbyCard centreName="Alma Shopping" rows={ROWS} />);
    expect(screen.getAllByText('Try another place')).toHaveLength(1);
    expect(screen.getByLabelText('Try another place for Buy a white shirt')).toBeTruthy();
  });

  it('swaps only that row, and wraps after the last place', () => {
    render(<MallNearbyCard centreName="Alma Shopping" rows={ROWS} />);
    const button = screen.getByLabelText('Try another place for Buy a white shirt');

    fireEvent.press(button);
    expect(screen.getByText('Mango · Floor 2')).toBeTruthy();
    expect(screen.queryByText('Zara · Floor 1')).toBeNull();
    expect(screen.getByText('Café Pans · Floor 0')).toBeTruthy();

    fireEvent.press(button);
    expect(screen.getByText('Zara · Floor 1')).toBeTruthy();
  });

  it('starts over on a new entry (remount)', () => {
    const { unmount } = render(<MallNearbyCard centreName="Alma Shopping" rows={ROWS} />);
    fireEvent.press(screen.getByLabelText('Try another place for Buy a white shirt'));
    unmount();

    render(<MallNearbyCard centreName="Alma Shopping" rows={ROWS} />);
    expect(screen.getByText('Zara · Floor 1')).toBeTruthy();
  });

  it('keeps the chosen place when the candidates are rebuilt around it', () => {
    const { rerender } = render(<MallNearbyCard centreName="Alma Shopping" rows={ROWS} />);
    fireEvent.press(screen.getByLabelText('Try another place for Buy a white shirt'));
    expect(screen.getByText('Mango · Floor 2')).toBeTruthy();

    // An inventory update adds a place before the chosen one.
    const rebuilt = ROWS.map(row => row.task.id !== 'shirt' ? row : {
      ...row,
      candidates: [{ key: 'brand:Bershka', name: 'Bershka', floors: ['0'], poiType: 'store' }, ...row.candidates],
    });
    rerender(<MallNearbyCard centreName="Alma Shopping" rows={rebuilt} />);

    expect(screen.getByText('Mango · Floor 2')).toBeTruthy();
    expect(screen.queryByText('Bershka · Floor 0')).toBeNull();
  });

  it('falls back to the first place when the chosen one is no longer offered', () => {
    const { rerender } = render(<MallNearbyCard centreName="Alma Shopping" rows={ROWS} />);
    fireEvent.press(screen.getByLabelText('Try another place for Buy a white shirt'));

    const withoutMango = ROWS.map(row => row.task.id !== 'shirt' ? row : {
      ...row,
      candidates: row.candidates.filter(c => c.key !== 'brand:Mango'),
    });
    rerender(<MallNearbyCard centreName="Alma Shopping" rows={withoutMango} />);

    expect(screen.getByText('Zara · Floor 1')).toBeTruthy();
  });

  it('is a bordered button with a 44 px touch target (KAN-522)', () => {
    render(<MallNearbyCard centreName="Alma Shopping" rows={ROWS} />);
    const button = screen.getByLabelText('Try another place for Buy a white shirt');
    const style = StyleSheet.flatten(button.props.style);
    expect(style.borderWidth).toBeGreaterThan(0);
    expect(style.borderColor).toBe(lightPalette.mallBorder);
    const { lineHeight } = StyleSheet.flatten(screen.getByText('Try another place').props.style);
    const height = lineHeight + style.paddingVertical * 2 + button.props.hitSlop.top + button.props.hitSlop.bottom;
    expect(height).toBeGreaterThanOrEqual(44);
  });

  it('sits inside the page margin, the same at start and end as NearbyCard', () => {
    render(<MallNearbyCard centreName="Alma Shopping" rows={ROWS} />);
    const style = StyleSheet.flatten(screen.getByTestId('mall-nearby-card').props.style);
    expect(style.marginHorizontal).toBe(spacing.page);
    expect(style.marginLeft).toBeUndefined();
    expect(style.marginRight).toBeUndefined();
  });

  it('renders nothing, and says so, when the centre solves no open task', () => {
    const onHasContent = jest.fn();
    render(<MallNearbyCard centreName="Alma Shopping" rows={[]} onHasContent={onHasContent} />);
    expect(screen.queryByTestId('mall-nearby-card')).toBeNull();
    expect(onHasContent).toHaveBeenLastCalledWith(false);
  });

  it('defines its own colours in both themes', () => {
    for (const palette of [lightPalette, darkPalette]) {
      for (const token of ['mallTint', 'mallTint2', 'mallBorder', 'mallText', 'mallAccent', 'mallTile', 'haloMall'] as const) {
        expect(palette[token]).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
    expect(lightPalette.mallTint).not.toBe(lightPalette.nearTint);
  });

  it('keeps small text readable: ≥ 4.5:1 on both tints, in both themes', () => {
    for (const palette of [lightPalette, darkPalette]) {
      for (const tint of [palette.mallTint, palette.mallTint2]) {
        expect(contrast(palette.mallAccent, tint)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(palette.mallText, tint)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps the card edge and the white tile icon visible (KAN-522)', () => {
    for (const palette of [lightPalette, darkPalette]) {
      expect(contrast(palette.onAccent, palette.mallTile)).toBeGreaterThanOrEqual(3);
    }
    for (const tint of [darkPalette.mallTint, darkPalette.mallTint2]) {
      expect(contrast(darkPalette.mallBorder, tint)).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps the dark halo its own brighter olive, not the light value (KAN-522)', () => {
    expect(darkPalette.haloMall).not.toBe(lightPalette.haloMall);
    expect(lightPalette.haloMall).not.toBe(lightPalette.haloPlace);
  });
});

describe('chunkRows (KAN-522)', () => {
  const make = (n: number) => Array.from({ length: n }, (_, i) => i);

  it.each([[0, 0], [1, 1], [3, 1], [4, 2], [6, 2], [7, 3]])('%i rows → %i pages', (n, pages) => {
    expect(chunkRows(make(n))).toHaveLength(pages);
  });

  it.each([
    [4, [2, 2]], [5, [3, 2]], [6, [3, 3]], [7, [3, 2, 2]], [8, [3, 3, 2]], [10, [3, 3, 2, 2]],
  ])('%i rows are spread evenly: %j', (n, sizes) => {
    expect(chunkRows(make(n)).map(page => page.length)).toEqual(sizes);
  });

  it('never leaves a lone row on the last page, and never holds more than three', () => {
    for (let n = 4; n <= 40; n++) {
      const sizes = chunkRows(make(n)).map(page => page.length);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(3);
      expect(sizes[sizes.length - 1]).toBeGreaterThanOrEqual(2);
    }
  });

  it('keeps the order: 7 rows → 0-2, 3-4, 5-6', () => {
    expect(chunkRows(make(7))).toEqual([[0, 1, 2], [3, 4], [5, 6]]);
  });
});

describe('MallNearbyCard pages of three (KAN-522)', () => {
  const many = (n: number): MallRow[] => Array.from({ length: n }, (_, i) => ({
    task: task(`t${i}`, `Task ${i + 1}`, 'cafe'),
    candidates: [
      { key: `u${i}a`, name: `Place ${i + 1}A`, floors: ['0'], poiType: 'cafe' },
      { key: `u${i}b`, name: `Place ${i + 1}B`, floors: ['1'], poiType: 'cafe' },
    ],
  }));

  it('three rows or fewer: no dots, no pager', () => {
    render(<MallNearbyCard centreName="Alma Shopping" rows={many(3)} />);
    expect(screen.queryByTestId('mall-page-dots')).toBeNull();
    expect(screen.queryByTestId('mall-row-area')).toBeNull();
  });

  it('seven rows: three dots, and the count is the total', () => {
    render(<MallNearbyCard centreName="Alma Shopping" rows={many(7)} />);
    expect(screen.getByTestId('mall-page-dots').children).toHaveLength(3);
    expect(screen.getByText('Seven waiting here')).toBeTruthy();
  });

  it('the solid tile and the active dot use the olive tokens', () => {
    render(<MallNearbyCard centreName="Alma Shopping" rows={many(4)} />);
    const [first, second] = screen.getByTestId('mall-page-dots').children as unknown as Array<{ props: { style: ViewStyle } }>;
    expect(StyleSheet.flatten(first.props.style).backgroundColor).toBe(lightPalette.mallAccent);
    expect(StyleSheet.flatten(second.props.style).backgroundColor).toBe(lightPalette.mallBorder);
  });

  it('a row keeps its "Try another place" choice across a page change', () => {
    render(<MallNearbyCard centreName="Alma Shopping" rows={many(4)} />);
    fireEvent.press(screen.getByLabelText('Try another place for Task 1'));
    expect(screen.getByText('Place 1B · Floor 1')).toBeTruthy();

    const area = screen.getByTestId('mall-page-dots');
    fireEvent(area, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(area.props.accessibilityValue.text).toBe('Page 2 of 2');
    fireEvent(area, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });

    expect(screen.getByText('Place 1B · Floor 1')).toBeTruthy();
  });

  it('a "Try another place" choice survives the card regrouping rows (4 → 3 rows)', () => {
    const { rerender } = render(<MallNearbyCard centreName="Alma Shopping" rows={many(4)} />);
    fireEvent.press(screen.getByLabelText('Try another place for Task 2'));
    expect(screen.getByText('Place 2B · Floor 1')).toBeTruthy();

    rerender(<MallNearbyCard centreName="Alma Shopping" rows={many(3)} />);
    expect(screen.getByText('Place 2B · Floor 1')).toBeTruthy();
  });

  it('the page and its action control do not wrap the row buttons (VoiceOver reachability)', () => {
    render(<MallNearbyCard centreName="Alma Shopping" rows={many(4)} />);
    expect(screen.getByTestId('mall-row-area').props.accessible).toBeUndefined();
    expect(screen.getByTestId('mall-row-area').props.accessibilityRole).toBeUndefined();
    expect(screen.getByTestId('mall-page-dots').props.accessibilityRole).toBe('adjustable');
  });

  it('starts on page one again when rows grow back after dropping to one page', () => {
    const { rerender } = render(<MallNearbyCard centreName="Alma Shopping" rows={many(7)} />);
    const dots = () => screen.getByTestId('mall-page-dots');
    fireEvent(dots(), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    fireEvent(dots(), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });

    rerender(<MallNearbyCard centreName="Alma Shopping" rows={many(2)} />);
    rerender(<MallNearbyCard centreName="Alma Shopping" rows={many(7)} />);
    expect(dots().props.accessibilityValue.text).toBe('Page 1 of 3');
  });

  it('dropping from four rows to three removes the dots', () => {
    const { rerender } = render(<MallNearbyCard centreName="Alma Shopping" rows={many(4)} />);
    expect(screen.getByTestId('mall-page-dots')).toBeTruthy();
    rerender(<MallNearbyCard centreName="Alma Shopping" rows={many(3)} />);
    expect(screen.queryByTestId('mall-page-dots')).toBeNull();
  });

  it('a page that no longer exists sends the card to the last page', () => {
    const { rerender } = render(<MallNearbyCard centreName="Alma Shopping" rows={many(7)} />);
    const area = screen.getByTestId('mall-page-dots');
    fireEvent(area, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    fireEvent(area, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(screen.getByTestId('mall-page-dots').props.accessibilityValue.text).toBe('Page 3 of 3');

    rerender(<MallNearbyCard centreName="Alma Shopping" rows={many(5)} />);
    expect(screen.getByTestId('mall-page-dots').props.accessibilityValue.text).toBe('Page 2 of 2');
  });
});

it('shows the things under the title and opens the list (KAN-706)', () => {
  const onOpenList = jest.fn();
  const listed = { ...ROWS[0].task, list: { a: { text: 'Milk', at: 1 } } };
  render(<MallNearbyCard centreName="Alma Shopping" rows={[{ ...ROWS[0], task: listed }]} onOpenList={onOpenList} />);
  fireEvent.press(screen.getByText('Milk'));
  expect(onOpenList).toHaveBeenCalledWith(listed);
});
