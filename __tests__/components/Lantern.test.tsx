/**
 * Lantern.tsx — KAN-301 component tests.
 *
 * Covers AC1 (every state renders the right label), KAN-508 (the whole light
 * is the tap target, a chevron after the word), and
 * the collapsed layout. State-resolution and hysteresis live in
 * utils/lantern.test.ts; the halo-tint palette in theme/contrast.test.ts.
 */
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, render, screen, fireEvent, within } from '@testing-library/react-native';
import Lantern, { AREA_TURN_MS, HOME_TURN_MS, TURN_FADE_MS, nameLineProps, restLabelSize } from '../../src/components/Lantern';
import type { LanternState } from '../../src/utils/lantern';
import { COPY } from '../../src/constants/copy';
import { SECTION_H_COLLAPSED, SECTION_H_REST } from '../../src/screens/TodayScreen/constants';

jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: {
      bg: '#fff', surface: '#f6f5f1', surface2: '#efeeea',
      text: '#000', muted: '#999', faint: '#ccc', line: '#ddd', accent: '#e8a86a',
      nearTint: '#fdf7f0', nearTint2: '#f9ede0', nearBorder: '#e8c9a0', nearText: '#7a4a20',
      ringFill: '#db9657', haloHome: '#db9657', haloPlace: '#e8a86a', haloMall: '#8a8540',haloUnset: '#8b857a',
    },
  }),
}));

// KAN-508 — the chevron, made findable; every other icon stays real.
jest.mock('../../src/components/AppIcon', () => {
  const { createElement } = require('react');
  const { View } = require('react-native');
  return {
    ...jest.requireActual('../../src/components/AppIcon'),
    ChevronRightIcon: () => createElement(View, { testID: 'chevron-right-icon' }),
  };
});

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: { View } };
});

const PLACES = COPY.tripPlanner.placesIKnowTitle;
const RESOLVED: LanternState[] = [
  { kind: 'home' }, { kind: 'outside', cityName: 'Porto' }, { kind: 'mall', name: 'Colombo' },
  { kind: 'trip', destination: 'Faro' }, { kind: 'locating' }, { kind: 'unavailable' },
];
const BOTH_LAYERS = { restStyle: { opacity: 1 }, collapsedStyle: { opacity: 1 } };

describe('Lantern — one word is never split over two lines (KAN-619)', () => {
  it('steps the size down for a long word, not only a long name', () => {
    expect(restLabelSize('Manzanares')).toBe(26);
    expect(restLabelSize('Montemor-o-Novo')).toBe(22);
    expect(restLabelSize('Bela Vista')).toBe(32.4);
  });

  it('keeps a one-word name on one line, shrinking to fit; two words may take two', () => {
    expect(nameLineProps('Manzanares')).toEqual({ numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.5 });
    expect(nameLineProps('Montemor-o-Novo')).toMatchObject({ numberOfLines: 1 });
    expect(nameLineProps('Bela Vista')).toEqual({ numberOfLines: 2 });
  });

  it('holds the name to one line at rest and collapsed', () => {
    render(<Lantern state={{ kind: 'outside', cityName: 'Manzanares' }} {...BOTH_LAYERS} reduceMotionOverride />);
    for (const id of ['lantern-name', 'lantern-name-collapsed']) {
      const name = screen.getByTestId(id);
      expect(name.props.numberOfLines).toBe(1);
      expect(name.props.adjustsFontSizeToFit).toBe(true);
    }
  });

  it('lets a two-word name use two lines', () => {
    render(<Lantern state={{ kind: 'outside', cityName: 'Bela Vista' }} {...BOTH_LAYERS} reduceMotionOverride />);
    expect(screen.getByTestId('lantern-name').props.numberOfLines).toBe(2);
    expect(screen.getByTestId('lantern-name').props.adjustsFontSizeToFit).toBeUndefined();
  });
});

describe('Lantern — an area name that is long (KAN-569)', () => {
  it('steps the rest label down in size, 32.4 then 26 then a floor of 22', () => {
    expect(restLabelSize('Belém')).toBe(32.4);
    expect(restLabelSize('Alcobaça')).toBe(32.4);
    expect(restLabelSize('Vila Nova de Gaia')).toBe(26);
    expect(restLabelSize('União das freguesias de Santo António')).toBe(22);
    expect(restLabelSize('A'.repeat(200))).toBe(22);
  });

  it('applies the step to the area word and keeps the full name on screen and for a screen reader', () => {
    const long = 'União das freguesias de Santo António';
    render(<Lantern state={{ kind: 'outside', cityName: long }} reduceMotionOverride />);
    const flat = StyleSheet.flatten(screen.getByText(long).props.style);
    expect(flat.fontSize).toBe(22);
    expect(flat.lineHeight).toBe(23);
    expect(screen.getByLabelText(COPY.lantern.placesPillA11y(long))).toBeTruthy();
  });

  it('leaves a short name, and every other state, at the full size', () => {
    render(<Lantern state={{ kind: 'outside', cityName: 'Belém' }} reduceMotionOverride />);
    expect(StyleSheet.flatten(screen.getByText('Belém').props.style).fontSize).toBe(32.4);
  });

  it('never fits the Home word: it keeps its own size', () => {
    render(<Lantern state={{ kind: 'home' }} reduceMotionOverride />);
    expect(StyleSheet.flatten(screen.getByText(COPY.lantern.home).props.style).fontSize).toBe(32.4);
  });

  it('says "Out and about" (pt-PT "Por aí") when no name is known, never the old status word', () => {
    expect(COPY.lantern.outside).toBe('Out and about');
    render(<Lantern state={{ kind: 'outside', cityName: null }} reduceMotionOverride />);
    expect(screen.getByText('Out and about')).toBeTruthy();
  });
});

describe('Lantern — states (KAN-301 AC1, KAN-508)', () => {
  const cases: Array<{ name: string; state: LanternState; label: string }> = [
    { name: 'home',    state: { kind: 'home' },                label: COPY.lantern.home },
    { name: 'outside', state: { kind: 'outside', cityName: 'Porto' }, label: 'Porto' },
    { name: 'outside offline', state: { kind: 'outside', cityName: null }, label: COPY.lantern.outside },
    { name: 'mall',    state: { kind: 'mall', name: 'Colombo' }, label: 'Colombo' },
    { name: 'trip',    state: { kind: 'trip', destination: 'Faro' }, label: 'Faro' },
    { name: 'locating',    state: { kind: 'locating' },        label: COPY.lantern.lookingAround },
    { name: 'unavailable', state: { kind: 'unavailable' },     label: COPY.lantern.cantFindYou },
  ];

  it('a day out shows the place, and says it is the day to a screen reader (KAN-595)', () => {
    render(<Lantern state={{ kind: 'day', name: 'Viseu' }} reduceMotionOverride />);
    expect(screen.getByText('Viseu')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Viseu. Your day out. See the places I know.' })).toBeTruthy();
  });

  it.each(cases)('$name renders its label and exactly one tap target', ({ state, label }) => {
    render(<Lantern state={state} reduceMotionOverride />);
    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it.each(RESOLVED.map(s => [s.kind, s] as const))('%s has no pill, only the light', (_kind, state) => {
    render(<Lantern state={state} reduceMotionOverride />);
    expect(screen.queryByText(PLACES)).toBeNull();
    expect(screen.queryByTestId('lantern-pill')).toBeNull();
    expect(screen.getByTestId('lantern-light')).toBeTruthy();
  });

});

describe('Lantern — the light is the door (KAN-508)', () => {
  it('follows the word with a chevron', () => {
    render(<Lantern state={{ kind: 'home' }} reduceMotionOverride />);
    expect(within(screen.getByTestId('lantern-light')).getAllByTestId('chevron-right-icon')).toHaveLength(1);
  });

  it('presses as a whole: halo, word and chevron sit inside the one button', () => {
    const onPress = jest.fn();
    render(<Lantern state={{ kind: 'outside', cityName: 'Porto' }} onPress={onPress} reduceMotionOverride />);
    const light = screen.getByTestId('lantern-light');
    expect(within(light).getByText('Porto')).toBeTruthy();
    expect(within(light).getByTestId('chevron-right-icon')).toBeTruthy();
    fireEvent.press(within(light).getByText('Porto'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(light.props.accessibilityRole).toBe('button');
    expect(light.props.accessibilityLabel).toBe(COPY.lantern.placesPillA11y('Porto'));
  });

  it('never covers the zone: the button is sized to its content, not absolutely filled', () => {
    render(<Lantern state={{ kind: 'home' }} {...BOTH_LAYERS} reduceMotionOverride />);
    for (const id of ['lantern-light', 'lantern-light-collapsed']) {
      const flat = StyleSheet.flatten(screen.getByTestId(id).props.style);
      expect(flat.position).toBeUndefined();
      expect(flat.flex).toBeUndefined();
      expect(flat.width).toBeUndefined();
      expect(flat.height).toBeUndefined();
    }
    // The layers themselves still let touches through to the list.
    expect(screen.getByTestId('lantern-rest').props.pointerEvents).toBe('box-none');
  });

  it('collapsed: one pressable group with the chevron, no pill', () => {
    const onPress = jest.fn();
    render(<Lantern state={{ kind: 'mall', name: 'Colombo' }} {...BOTH_LAYERS} collapsed onPress={onPress} reduceMotionOverride />);
    const collapsed = within(screen.getByTestId('lantern-collapsed'));
    expect(collapsed.queryByTestId('lantern-pill')).toBeNull();
    fireEvent.press(collapsed.getByText('Colombo'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the first-days hint at rest only', () => {
    render(<Lantern state={{ kind: 'home' }} notice="firstDaysHint" {...BOTH_LAYERS} reduceMotionOverride />);
    expect(within(screen.getByTestId('lantern-rest')).getByText(COPY.lantern.firstDaysHint)).toBeTruthy();
    expect(within(screen.getByTestId('lantern-collapsed')).queryByText(COPY.lantern.firstDaysHint)).toBeNull();
  });
});

describe('Lantern — no offline mark, in any state (KAN-349 removal)', () => {
  // The dot is gone as a product decision, not a bug: its gate meant it could
  // only ever appear when everything was already fine, so it never showed
  // against a contrast and never acquired meaning. Offline is named by the
  // app-bar cloud-off glyph; the cases that need words get the notice lines.
  // Nothing replaces it — do not reintroduce a mark here.
  const allStates: LanternState[] = [
    { kind: 'home' },
    { kind: 'outside', cityName: 'Porto' },
    { kind: 'outside', cityName: null },
    { kind: 'mall', name: 'Colombo' },
    { kind: 'trip', destination: 'Faro' },
    { kind: 'locating' },
  ];

  /** Every View in the tree that has no children — the shape a dot would take. */
  const markLikeViews = (node: ReturnType<typeof screen.toJSON>): number => {
    let count = 0;
    const walk = (n: unknown): void => {
      if (!n || typeof n !== 'object') { return; }
      const el = n as { type?: string; children?: unknown[]; props?: { style?: unknown } };
      if (Array.isArray(el.children)) { el.children.forEach(walk); }
      else if (el.type === 'View') {
        const flat = StyleSheet.flatten(el.props?.style as never) as { width?: number; height?: number } | undefined;
        // A childless View carrying explicit small square dimensions.
        if (flat?.width != null && flat.width <= 12 && flat.height === flat.width) { count++; }
      }
    };
    walk(node);
    return count;
  };

  it.each(allStates.map(s => [s.kind, s] as const))(
    '%s renders no offline mark and no offline label, at rest', (_kind, state) => {
      render(<Lantern state={state} reduceMotionOverride />);
      expect(markLikeViews(screen.toJSON())).toBe(0);
      expect(screen.queryByLabelText(/offline/i)).toBeNull();
      expect(screen.queryByLabelText(/conheço esta zona/i)).toBeNull();
    },
  );

  it.each(allStates.map(s => [s.kind, s] as const))(
    '%s renders no offline mark in the collapsed layout either', (_kind, state) => {
      render(
        <Lantern
          state={state}
          restStyle={{ opacity: 1 }}
          collapsedStyle={{ opacity: 1 }}
          collapsed
          reduceMotionOverride
        />,
      );
      expect(markLikeViews(screen.toJSON())).toBe(0);
      expect(screen.queryByLabelText(/offline/i)).toBeNull();
    },
  );

  it('leaves the icon and label layout untouched', () => {
    render(<Lantern state={{ kind: 'mall', name: 'Colombo' }} reduceMotionOverride />);
    expect(screen.getByText('Colombo')).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('keeps the zone height it always had — the removal moves nothing', () => {
    expect(SECTION_H_REST).toBe(240);
    expect(SECTION_H_COLLAPSED).toBe(150);
  });

  it('no offline copy key survives for a mark to use', () => {
    const chip = COPY.contextChip as Record<string, unknown>;
    expect(chip.offlineDotA11y).toBeUndefined();
    expect(chip.offlineGlyphA11y).toBeUndefined();
  });
});

describe('Lantern — the area notice (KAN-349)', () => {
  const HOME: LanternState = { kind: 'home' };

  it('renders distinct lines for building and degraded, neither naming a source (AC1)', () => {
    const { unmount } = render(<Lantern state={HOME} notice="building" reduceMotionOverride />);
    expect(screen.getByText(COPY.lantern.buildingArea)).toBeTruthy();
    unmount();

    render(<Lantern state={HOME} notice="degraded" reduceMotionOverride />);
    expect(screen.getByText(COPY.lantern.degradedArea)).toBeTruthy();
    expect(COPY.lantern.buildingArea).not.toBe(COPY.lantern.degradedArea);

    for (const line of [COPY.lantern.buildingArea, COPY.lantern.degradedArea]) {
      expect(line.toLowerCase()).not.toMatch(/api|server|servidor|osm|cloudflare|foursquare|cache|list[ai]?\b/);
    }
  });

  it('says a centre solves nothing on the list, at rest only (KAN-519)', () => {
    render(
      <Lantern state={HOME} notice="nothingInCentre" restStyle={{ opacity: 1 }}
        collapsedStyle={{ opacity: 1 }} collapsed reduceMotionOverride />,
    );
    expect(screen.getAllByText(COPY.lantern.nothingInCentre)).toHaveLength(1);
  });

  it('says nothing on the list is close by, at rest only (KAN-504)', () => {
    render(
      <Lantern state={HOME} notice="nothingNear" restStyle={{ opacity: 1 }}
        collapsedStyle={{ opacity: 1 }} collapsed reduceMotionOverride />,
    );
    expect(within(screen.getByTestId('lantern-rest')).getByText(COPY.lantern.nothingNear)).toBeTruthy();
    expect(within(screen.getByTestId('lantern-collapsed')).queryByText(COPY.lantern.nothingNear)).toBeNull();
  });

  it('says it is still checking, with nothing to tap (KAN-720)', () => {
    render(<Lantern state={HOME} notice="looking" onTryAgain={jest.fn()} reduceMotionOverride />);
    expect(screen.getByText(COPY.lantern.looking).props.accessibilityLiveRegion).toBe('polite');
    expect(screen.queryByTestId('lantern-try-again')).toBeNull();
  });

  it('says it could not check, and tries again on a tap, apart from the light (KAN-720)', () => {
    const onPress = jest.fn();
    const onTryAgain = jest.fn();
    render(<Lantern state={HOME} notice="noAnswer" onPress={onPress} onTryAgain={onTryAgain} reduceMotionOverride />);
    expect(screen.getByText(COPY.lantern.noAnswer)).toBeTruthy();
    fireEvent.press(screen.getByText(COPY.lantern.tryAgain));
    expect(onTryAgain).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('says what is close by is probably closed, with no dot (KAN-616)', () => {
    render(<Lantern state={HOME} notice="closedNear" reduceMotionOverride />);
    expect(screen.getByText(COPY.lantern.closedNear)).toBeTruthy();
    expect(screen.queryByTestId('lantern-dot')).toBeNull();
  });

  it('says when I am saving battery (KAN-516)', () => {
    render(<Lantern state={HOME} notice="saving" reduceMotionOverride />);
    expect(screen.getByText(COPY.lantern.savingBattery)).toBeTruthy();
  });

  it('renders no line, and no empty placeholder, when there is nothing to say (AC4)', () => {
    render(<Lantern state={HOME} reduceMotionOverride />);
    expect(screen.queryByText(COPY.lantern.buildingArea)).toBeNull();
    expect(screen.queryByText(COPY.lantern.degradedArea)).toBeNull();
    // The zone's own structure is unchanged: same label, one tap target.
    expect(screen.getByText(COPY.lantern.home)).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('keeps the Lantern intact — the line never replaces the place name or the light (AC3)', () => {
    render(<Lantern state={{ kind: 'outside', cityName: 'Porto' }} notice="building" reduceMotionOverride />);
    expect(screen.getByText('Porto')).toBeTruthy();
    expect(screen.getByTestId('lantern-light')).toBeTruthy();
    expect(screen.getByText(COPY.lantern.buildingArea)).toBeTruthy();
  });

  it('is a quiet aside — muted text, no warning colour, no icon (AC10)', () => {
    render(<Lantern state={HOME} notice="degraded" reduceMotionOverride />);
    const flat = StyleSheet.flatten(screen.getByText(COPY.lantern.degradedArea).props.style);
    expect(flat.color).toBe('#999');            // palette.muted from the mock above
    expect(flat.backgroundColor).toBeUndefined(); // no surface of its own
    expect(flat.borderWidth).toBeUndefined();
  });

  it('stays out of the collapsed layer, and the zone height is untouched (AC5)', () => {
    render(
      <Lantern
        state={HOME}
        notice="building"
        restStyle={{ opacity: 1 }}
        collapsedStyle={{ opacity: 1 }}
        collapsed
        reduceMotionOverride
      />,
    );
    // Both layers render, but the line belongs to the rest layer only — once.
    expect(screen.getAllByText(COPY.lantern.home)).toHaveLength(2);
    expect(screen.getAllByText(COPY.lantern.buildingArea)).toHaveLength(1);
  });

  it('the Lantern zone keeps its existing height, so Nearby cannot be pushed down (AC5)', () => {
    // The line lives inside the zone's existing slack. If a future change needs
    // more room than this, KAN-349 says Nearby wins and the ticket needs a
    // design pass — so these constants moving should fail loudly here.
    expect(SECTION_H_REST).toBe(240);
    expect(SECTION_H_COLLAPSED).toBe(150);
  });
});

describe('Lantern — collapsed layout (AC7)', () => {
  it('renders both the rest and collapsed layers (icon + label, each one button) when collapse styles are supplied', () => {
    render(
      <Lantern
        state={{ kind: 'home' }}
        restStyle={{ opacity: 1 }}
        collapsedStyle={{ opacity: 1 }}
        collapsed
        reduceMotionOverride
      />,
    );
    // Both layers render the label — the collapsed row is present.
    expect(screen.getAllByText(COPY.lantern.home)).toHaveLength(2);
    expect(screen.queryByText(PLACES)).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });
});

// KAN-509 — the light calls: a dot beside the halo and one warm line.
describe('Lantern — the light calls (KAN-509)', () => {
  const OUTSIDE: LanternState = { kind: 'outside', cityName: 'Alto do Rio' };
  const favourite = COPY.lantern.favouriteNear('Café Marés');

  it('shows the dot at rest and collapsed, and the line, for favouriteNear', () => {
    render(<Lantern state={OUTSIDE} notice="favouriteNear" callName="Café Marés" {...BOTH_LAYERS} reduceMotionOverride />);
    expect(within(screen.getByTestId('lantern-rest')).getByTestId('lantern-dot')).toBeTruthy();
    expect(within(screen.getByTestId('lantern-collapsed')).getByTestId('lantern-dot-collapsed')).toBeTruthy();
    expect(screen.getByTestId('lantern-call-line').props.children).toBe(favourite);
    expect(within(screen.getByTestId('lantern-collapsed')).queryByText(favourite)).toBeNull();
  });

  it.each(['updateNeeded', 'saving', 'building', 'degraded', 'firstDaysHint', 'nothingInCentre', 'nothingNear', null] as const)(
    'no dot for %s',
    notice => {
      render(<Lantern state={OUTSIDE} notice={notice} callName="Café Marés" {...BOTH_LAYERS} reduceMotionOverride />);
      expect(screen.queryByTestId('lantern-dot')).toBeNull();
      expect(screen.queryByTestId('lantern-dot-collapsed')).toBeNull();
    },
  );

  it('a call without a name is no call: no dot, no line', () => {
    render(<Lantern state={OUTSIDE} notice="favouriteNear" {...BOTH_LAYERS} reduceMotionOverride />);
    expect(screen.queryByTestId('lantern-dot')).toBeNull();
    expect(screen.queryByTestId('lantern-call-line')).toBeNull();
  });

  it('the dot is a plain View beside the halo, never a child of the icon, and carries no number', () => {
    render(<Lantern state={OUTSIDE} notice="favouriteNear" callName="Café Marés" {...BOTH_LAYERS} reduceMotionOverride />);
    const dot = screen.getByTestId('lantern-dot');
    expect(dot.type).toBe('View');
    expect(dot.props.children).toBeUndefined();
    const style = StyleSheet.flatten(dot.props.style);
    expect(style.width).toBe(14);
    expect(style.borderWidth).toBe(2);
    expect(style.backgroundColor).toBe('#e8a86a');
    expect(style.borderColor).toBe('#fff');
    expect(screen.getByTestId('lantern-call-line').props.children).not.toMatch(/\d/);
  });

  it('the line reads warmer than the quiet lines', () => {
    render(<Lantern state={OUTSIDE} notice="favouriteNear" callName="Café Marés" reduceMotionOverride />);
    expect(StyleSheet.flatten(screen.getByTestId('lantern-call-line').props.style).color).toBe('#7a4a20');
  });

  it('says the call to a screen reader, and the tap still opens Places', () => {
    const onPress = jest.fn();
    render(<Lantern state={OUTSIDE} notice="favouriteNear" callName="Café Marés" onPress={onPress} reduceMotionOverride />);
    const light = screen.getByTestId('lantern-light');
    expect(light.props.accessibilityLabel).toBe(COPY.lantern.favouriteCallA11y('Alto do Rio'));
    fireEvent.press(light);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('the favourite line is its own button: it opens the sheet, not Places (KAN-620)', () => {
    const onPress = jest.fn();
    const onCallPress = jest.fn();
    render(<Lantern state={OUTSIDE} notice="favouriteNear" callName="Café Marés" onPress={onPress} onCallPress={onCallPress} reduceMotionOverride />);
    const line = screen.getByTestId('lantern-call-press');
    expect(line.props.accessibilityLabel).toBe(COPY.lantern.favouriteLineA11y('Café Marés'));
    fireEvent.press(line);
    expect(onCallPress).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

});

describe('Lantern — the area and "Where\'s home?" take turns (KAN-678)', () => {
  const area = { kind: 'outside', cityName: 'Porto' } as const;
  const name = () => screen.getByTestId('lantern-name').props.children;
  const after = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows the area first and for longer, then the question, over and over', () => {
    expect(AREA_TURN_MS).toBeGreaterThan(HOME_TURN_MS);
    render(<Lantern state={area} onAskHome={jest.fn()} reduceMotionOverride />);
    for (let round = 0; round < 3; round++) {
      expect(name()).toBe('Porto');
      after(AREA_TURN_MS - 1);
      expect(name()).toBe('Porto');
      after(1);
      expect(name()).toBe(COPY.lantern.whereIsHome);
      expect(screen.getByText(COPY.lantern.tellMe)).toBeTruthy();
      after(HOME_TURN_MS);
    }
  });

  it('swaps with a fade when motion is allowed', () => {
    render(<Lantern state={area} onAskHome={jest.fn()} reduceMotionOverride={false} />);
    after(AREA_TURN_MS + TURN_FADE_MS * 3);
    expect(name()).toBe(COPY.lantern.whereIsHome);
  });

  it('a tap does what is on the screen: Places on the area, the pop-up on the question', () => {
    const onPress = jest.fn();
    const onAskHome = jest.fn();
    render(<Lantern state={area} onPress={onPress} onAskHome={onAskHome} reduceMotionOverride />);
    fireEvent.press(screen.getByTestId('lantern-light'));
    expect([onPress.mock.calls.length, onAskHome.mock.calls.length]).toEqual([1, 0]);
    after(AREA_TURN_MS);
    fireEvent.press(screen.getByLabelText(COPY.lantern.whereIsHomeA11y));
    expect([onPress.mock.calls.length, onAskHome.mock.calls.length]).toEqual([1, 1]);
  });

  it('gives the pill the line\'s place, and the line back with the area', () => {
    render(<Lantern state={area} notice="nothingNear" onAskHome={jest.fn()} reduceMotionOverride />);
    expect(screen.getByText(COPY.lantern.nothingNear)).toBeTruthy();
    after(AREA_TURN_MS);
    expect(screen.queryByText(COPY.lantern.nothingNear)).toBeNull();
    after(HOME_TURN_MS);
    expect(screen.getByText(COPY.lantern.nothingNear)).toBeTruthy();
  });

  it('goes back to the area at once when answered', () => {
    const { rerender } = render(<Lantern state={area} onAskHome={jest.fn()} reduceMotionOverride />);
    after(AREA_TURN_MS);
    rerender(<Lantern state={area} reduceMotionOverride />);
    expect(name()).toBe('Porto');
    after(60_000);
    expect(name()).toBe('Porto');
  });

  it('keeps the area while scrolled down', () => {
    render(<Lantern state={area} onAskHome={jest.fn()} collapsed {...BOTH_LAYERS} reduceMotionOverride />);
    after(AREA_TURN_MS);
    expect(screen.queryByText(COPY.lantern.whereIsHome)).toBeNull();
  });
});

describe('Lantern — "Can\'t find you" offers to turn location on (KAN-695)', () => {
  it('shows the pill in place of the line, and the tap turns it on instead of opening Places', () => {
    const onPress = jest.fn();
    const onTurnOn = jest.fn();
    render(<Lantern state={{ kind: 'unavailable' }} notice="nothingNear" onPress={onPress} onTurnOnLocation={onTurnOn} reduceMotionOverride />);
    expect(screen.getByText(COPY.lantern.cantFindYou)).toBeTruthy();
    expect(screen.getByText(COPY.lantern.turnOnLocation)).toBeTruthy();
    expect(screen.queryByText(COPY.lantern.nothingNear)).toBeNull();
    fireEvent.press(screen.getByLabelText(COPY.lantern.turnOnLocationA11y));
    expect([onPress.mock.calls.length, onTurnOn.mock.calls.length]).toEqual([0, 1]);
  });

  it('scrolled down, the tap does the same', () => {
    const onTurnOn = jest.fn();
    render(<Lantern state={{ kind: 'unavailable' }} onTurnOnLocation={onTurnOn} collapsed {...BOTH_LAYERS} reduceMotionOverride />);
    fireEvent.press(screen.getByTestId('lantern-light-collapsed'));
    expect(onTurnOn).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['nothing to offer', { kind: 'unavailable' } as const, undefined],
    ['the area is known', { kind: 'outside', cityName: 'Porto' } as const, jest.fn()],
  ])('no pill, and the tap opens Places: %s', (_when, state, onTurnOn) => {
    const onPress = jest.fn();
    render(<Lantern state={state} onPress={onPress} onTurnOnLocation={onTurnOn} reduceMotionOverride />);
    expect(screen.queryByTestId('lantern-pill')).toBeNull();
    fireEvent.press(screen.getByTestId('lantern-light'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
