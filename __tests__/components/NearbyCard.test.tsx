/**
 * KAN-60 — NearbyCard component tests.
 *
 * Covers:
 *   - Returns null when nearbyPoiType is null (service decides when to show)
 *   - Returns null when no matching hero task is found
 *   - Hero state: renders "NEARBY · NOW", place name, task title, CTA
 *   - "Also close" subsection shows remaining POI tasks
 */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions, ScrollView, Text, View as RNView } from 'react-native';
import NearbyCard from '../../src/components/NearbyCard';
import { spacing } from '../../src/theme/tokens';
import type { Task } from '../../src/types';
import { Timestamp } from '@react-native-firebase/firestore';
import { COPY, setCopyLanguage } from '../../src/constants/copy';

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: {
      bg: '#fff', surface: '#f6f5f1', surface2: '#efeeea',
      text: '#000', muted: '#999', faint: '#ccc',
      line: '#ddd', accent: '#e8a86a',
      nearTint: '#fdf7f0', nearTint2: '#f9ede0',
      nearBorder: '#e8c9a0', nearText: '#7a4a20',
    },
  }),
}));

jest.mock('react-native-reanimated', () => {
  const { View, Text: RNText } = require('react-native');
  const noop = () => {};
  return {
    __esModule: true,
    default:          { View, Text: RNText, createAnimatedComponent: (c: unknown) => c },
    useSharedValue:   (v: unknown) => ({ value: v }),
    useAnimatedStyle: () => ({}),
    cancelAnimation:  noop,
    withRepeat:       (v: unknown) => v,
    withSequence:     (...args: unknown[]) => args[0],
    withTiming:       (v: unknown) => v,
    Easing:           { inOut: () => noop, out: () => noop, ease: noop },
  };
});

jest.mock('../../src/services/maps', () => ({
  formatDistance: (m: number) => `${m} m`,
  placeTypeLabel: (t: string) => t === 'pharmacy' ? 'Pharmacy' : t,
  openInMaps:     jest.fn(),
}));

jest.mock('../../src/components/AppIcon', () => ({
  ChevronRightIcon: () => null,
  PoiIcon:          () => null,
  RefreshIcon:      () => null,
}));

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const makeTask = (overrides: Partial<Task> = {}): Task => ({
  id:        'task-1',
  title:     'Pick up prescription',
  category:  'health',
  done:      false,
  poi:       'pharmacy',
  date:      '2026-06-01',
  createdAt: { toDate: () => new Date() } as unknown as Timestamp,
  ...overrides,
});

const NEARBY_PLACE = {
  placeId:        'place-1',
  name:           'Whole Foods',
  lat:            37.7749,
  lng:            -122.4194,
  distanceMeters: 60,   // hero zone (< 100 m)
};

// Approaching but not yet in hero zone (100 m < d < 400 m).
const GREY_PLACE = {
  placeId:        'place-grey',
  name:           'Target',
  lat:            37.7749,
  lng:            -122.4194,
  distanceMeters: 200,
};

const EMPTY_PLACES = {};
const PLACES_MAP   = { pharmacy: [NEARBY_PLACE] };

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('NearbyCard — hidden when service has not triggered', () => {
  beforeEach(() => { setCopyLanguage('en'); });
  afterEach(() => { setCopyLanguage('en'); });

  it('renders nothing when nearbyPoiType is null', () => {
    const { toJSON } = render(
      <NearbyCard
        tasks={[makeTask()]}
        nearbyPoiType={null}
        poiPlaces={EMPTY_PLACES}
      />,
    );
    expect(toJSON()).toBeNull();
  });

  it('renders nothing when all POI tasks are done (no hero task match)', () => {
    const { toJSON } = render(
      <NearbyCard
        tasks={[makeTask({ done: true })]}
        nearbyPoiType="pharmacy"
        poiPlaces={EMPTY_PLACES}
      />,
    );
    expect(toJSON()).toBeNull();
  });

  it('renders nothing when the active POI type has no matching task', () => {
    const { toJSON } = render(
      <NearbyCard
        tasks={[makeTask({ poi: 'supermarket' })]}
        nearbyPoiType="pharmacy"
        poiPlaces={EMPTY_PLACES}
      />,
    );
    expect(toJSON()).toBeNull();
  });
});

describe('NearbyCard — hero state', () => {
  beforeEach(() => { setCopyLanguage('en'); });
  afterEach(() => { setCopyLanguage('en'); });

  it('renders the localized nearby header and count', () => {
    render(
      <NearbyCard
        tasks={[makeTask()]}
        nearbyPoiType="pharmacy"
        poiPlaces={PLACES_MAP}
      />,
    );
    expect(screen.getByText(COPY.nearbyCard.headerNowLabel.toUpperCase())).toBeTruthy();
  });

  it('renders the nearby place name in the hero block', () => {
    render(
      <NearbyCard
        tasks={[makeTask()]}
        nearbyPoiType="pharmacy"
        poiPlaces={PLACES_MAP}
      />,
    );
    expect(screen.getByText(/WHOLE FOODS/i)).toBeTruthy();
  });

  it('renders the task title in the hero block', () => {
    render(
      <NearbyCard
        tasks={[makeTask()]}
        nearbyPoiType="pharmacy"
        poiPlaces={PLACES_MAP}
      />,
    );
    expect(screen.getByText('Pick up prescription')).toBeTruthy();
  });

  it('renders the localized Maps CTA button when place is known', () => {
    render(
      <NearbyCard
        tasks={[makeTask()]}
        nearbyPoiType="pharmacy"
        poiPlaces={PLACES_MAP}
      />,
    );
    expect(screen.getByText(COPY.nearbyCard.openInMaps)).toBeTruthy();
    expect(screen.getByLabelText(COPY.nearbyCard.openInMapsA11y('Whole Foods'))).toBeTruthy();
  });

  it('omits the Maps CTA when no place is available', () => {
    render(
      <NearbyCard
        tasks={[makeTask()]}
        nearbyPoiType="pharmacy"
        poiPlaces={EMPTY_PLACES}
      />,
    );
    expect(screen.queryByText(COPY.nearbyCard.openInMaps)).toBeNull();
  });
});

describe('NearbyCard — also close section', () => {
  beforeEach(() => { setCopyLanguage('en'); });
  afterEach(() => { setCopyLanguage('en'); });

  it('renders the localized also-close label and the secondary task title', () => {
    const heroTask  = makeTask({ id: 'hero', poi: 'pharmacy' });
    const alsoClose = makeTask({ id: 'also', poi: 'supermarket', title: 'Buy groceries' });

    // pharmacy in hero zone (60 m), supermarket approaching but not hero (200 m).
    render(
      <NearbyCard
        tasks={[heroTask, alsoClose]}
        nearbyPoiType="pharmacy"
        poiPlaces={{ pharmacy: [NEARBY_PLACE], supermarket: [GREY_PLACE] }}
      />,
    );

    expect(screen.getByText(COPY.nearbyCard.alsoClose.toUpperCase())).toBeTruthy();
    expect(screen.getByText('Buy groceries')).toBeTruthy();
  });

  it('orders also-close rows by proximity instead of task order', () => {
    const farther = makeTask({ id: 'farther', poi: 'supermarket', title: 'Buy groceries' });
    const nearer = makeTask({ id: 'nearer', poi: 'atm', title: 'Get cash' });

    render(
      <NearbyCard
        tasks={[farther, nearer]}
        nearbyPoiType={null}
        poiPlaces={{
          supermarket: [{ ...GREY_PLACE, name: 'Far market', distanceMeters: 240 }],
          atm: [{ ...GREY_PLACE, placeId: 'atm-place', name: 'Near ATM', distanceMeters: 140 }],
        }}
      />,
    );

    const renderedText = screen.UNSAFE_getAllByType(Text).map(node => node.props.children).flat().join(' ');
    expect(renderedText.indexOf('Get cash')).toBeLessThan(renderedText.indexOf('Buy groceries'));
  });

  it('does not render the also-close label when only one POI task exists', () => {
    render(
      <NearbyCard
        tasks={[makeTask()]}
        nearbyPoiType="pharmacy"
        poiPlaces={PLACES_MAP}
      />,
    );
    expect(screen.queryByText(COPY.nearbyCard.alsoClose.toUpperCase())).toBeNull();
  });
});

describe('NearbyCard — hero carousel page indicator', () => {
  beforeEach(() => { setCopyLanguage('en'); });
  afterEach(() => { setCopyLanguage('en'); });

  const SUPERMARKET_PLACE = { ...NEARBY_PLACE, placeId: 'place-2', name: 'Target', distanceMeters: 80 };

  it('shows page dots (one per hero slide) when multiple POI types are in the hero zone', () => {
    // Two distinct POI types, both with a place < 100 m → two hero slides.
    const pharmacyTask    = makeTask({ id: 'a', poi: 'pharmacy' });
    const supermarketTask = makeTask({ id: 'b', poi: 'supermarket', title: 'Buy groceries' });

    render(
      <NearbyCard
        tasks={[pharmacyTask, supermarketTask]}
        nearbyPoiType="pharmacy"
        poiPlaces={{ pharmacy: [NEARBY_PLACE], supermarket: [SUPERMARKET_PLACE] }}
      />,
    );

    // Two slides → two dots total: one active (widened) pill + one inactive.
    expect(screen.getByTestId('nearby-page-dots')).toBeTruthy();
    expect(screen.getAllByTestId('nearby-page-dot-active')).toHaveLength(1);
    expect(screen.getAllByTestId('nearby-page-dot')).toHaveLength(1);
  });

  it('orders hero slides by proximity instead of task order', () => {
    const fartherHero = makeTask({ id: 'farther', poi: 'pharmacy', title: 'Pick up prescription' });
    const nearerHero = makeTask({ id: 'nearer', poi: 'supermarket', title: 'Buy groceries' });

    render(
      <NearbyCard
        tasks={[fartherHero, nearerHero]}
        nearbyPoiType="pharmacy"
        poiPlaces={{
          pharmacy: [{ ...NEARBY_PLACE, name: 'Far pharmacy', distanceMeters: 90 }],
          supermarket: [{ ...NEARBY_PLACE, placeId: 'market-place', name: 'Near market', distanceMeters: 40 }],
        }}
      />,
    );

    const renderedText = screen.UNSAFE_getAllByType(Text).map(node => node.props.children).flat().join(' ');
    expect(renderedText.indexOf('Buy groceries')).toBeLessThan(renderedText.indexOf('Pick up prescription'));
  });

  it('keeps simultaneous restaurant food-intent hero slides on their matching places', () => {
    const sushiTask = makeTask({ id: 'sushi', poi: 'restaurant', title: 'Go out to sushi' });
    const portugueseTask = makeTask({ id: 'portuguese', poi: 'restaurant', title: 'Comer comida portuguesa' });

    render(
      <NearbyCard
        tasks={[sushiTask, portugueseTask]}
        nearbyPoiType="restaurant"
        poiPlaces={{
          restaurant: [
            { ...NEARBY_PLACE, placeId: 'portugal-place', name: 'Portugália', distanceMeters: 30 },
            { ...NEARBY_PLACE, placeId: 'sushi-place', name: 'Yakuza by Olivier', distanceMeters: 80 },
          ],
        }}
      />,
    );

    expect(screen.getByText('Go out to sushi')).toBeTruthy();
    expect(screen.getByText('Comer comida portuguesa')).toBeTruthy();
    expect(screen.getByTestId('nearby-page-dots')).toBeTruthy();
    expect(screen.getAllByTestId('nearby-page-dot-active')).toHaveLength(1);
    expect(screen.getAllByTestId('nearby-page-dot')).toHaveLength(1);
    expect(screen.queryByText(COPY.nearbyCard.tryAnotherPlace)).toBeNull();
  });

  it('renders no page dots when there is only a single hero slide', () => {
    render(
      <NearbyCard
        tasks={[makeTask()]}
        nearbyPoiType="pharmacy"
        poiPlaces={PLACES_MAP}
      />,
    );
    expect(screen.queryByTestId('nearby-page-dots')).toBeNull();
  });
});

describe('NearbyCard — carousel rewind when the hero set shrinks (KAN-327)', () => {
  beforeEach(() => { setCopyLanguage('en'); });
  afterEach(() => { setCopyLanguage('en'); jest.restoreAllMocks(); });

  const slideWidth = Dimensions.get('window').width - spacing.page * 2;

  const THREE_HERO_TASKS = [
    makeTask({ id: 'a', poi: 'pharmacy',    title: 'Pick up prescription' }),
    makeTask({ id: 'b', poi: 'supermarket', title: 'Buy groceries' }),
    makeTask({ id: 'c', poi: 'atm',         title: 'Withdraw cash' }),
  ];

  const THREE_HERO_PLACES = {
    pharmacy:    [{ ...NEARBY_PLACE, placeId: 'p-1', name: 'Pharmacy',    distanceMeters: 30 }],
    supermarket: [{ ...NEARBY_PLACE, placeId: 'p-2', name: 'Supermarket', distanceMeters: 60 }],
    atm:         [{ ...NEARBY_PLACE, placeId: 'p-3', name: 'ATM',         distanceMeters: 90 }],
  };

  // Swipes the carousel to the slide at `index` by settling its scroll offset.
  const settleOnSlide = (index: number) => {
    fireEvent(
      screen.UNSAFE_getAllByType(ScrollView)[0],
      'momentumScrollEnd',
      { nativeEvent: { contentOffset: { x: slideWidth * index } } },
    );
  };

  it('rewinds the carousel to the first slide when hero slides disappear', () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});

    const { rerender } = render(
      <NearbyCard tasks={THREE_HERO_TASKS} nearbyPoiType="pharmacy" poiPlaces={THREE_HERO_PLACES} />,
    );
    expect(screen.getAllByTestId('nearby-page-dot')).toHaveLength(2); // 3 slides, 1 active

    settleOnSlide(2);
    scrollTo.mockClear();

    // Two of the three places drop out of the hero zone.
    rerender(
      <NearbyCard
        tasks={THREE_HERO_TASKS}
        nearbyPoiType="pharmacy"
        poiPlaces={{ pharmacy: THREE_HERO_PLACES.pharmacy }}
      />,
    );

    expect(scrollTo).toHaveBeenCalledWith({ x: 0, animated: false });
  });

  it('keeps the first dot active after the hero set shrinks', () => {
    jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});

    const { rerender } = render(
      <NearbyCard tasks={THREE_HERO_TASKS} nearbyPoiType="pharmacy" poiPlaces={THREE_HERO_PLACES} />,
    );

    settleOnSlide(2);

    rerender(
      <NearbyCard
        tasks={THREE_HERO_TASKS}
        nearbyPoiType="pharmacy"
        poiPlaces={{
          pharmacy:    THREE_HERO_PLACES.pharmacy,
          supermarket: THREE_HERO_PLACES.supermarket,
        }}
      />,
    );

    // Two slides remain; the active dot must be the first one, not a stale index 2.
    const dots = screen.UNSAFE_getAllByType(RNView).filter(
      n => typeof n.props.testID === 'string' && n.props.testID.startsWith('nearby-page-dot') && n.props.testID !== 'nearby-page-dots',
    );
    expect(dots).toHaveLength(2);
    expect(dots[0].props.testID).toBe('nearby-page-dot-active');
    expect(dots[1].props.testID).toBe('nearby-page-dot');
  });

  it('rewinds when the slide set changes without changing length', () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});

    // The bank task is present in both renders; only its place comes and goes,
    // so the supermarket slide is swapped for a bank one at the same count.
    const tasks = [...THREE_HERO_TASKS, makeTask({ id: 'd', poi: 'bank', title: 'Pay the fee' })];

    const { rerender } = render(
      <NearbyCard tasks={tasks} nearbyPoiType="pharmacy" poiPlaces={THREE_HERO_PLACES} />,
    );
    expect(screen.getAllByTestId('nearby-page-dot')).toHaveLength(2); // 3 slides

    settleOnSlide(1);
    scrollTo.mockClear();

    // Same slide count, different POI types — the old offset would land on an
    // unrelated task's card.
    rerender(
      <NearbyCard
        tasks={tasks}
        nearbyPoiType="pharmacy"
        poiPlaces={{
          pharmacy: THREE_HERO_PLACES.pharmacy,
          atm:      THREE_HERO_PLACES.atm,
          bank:     [{ ...NEARBY_PLACE, placeId: 'p-4', name: 'Bank', distanceMeters: 50 }],
        }}
      />,
    );

    expect(screen.getAllByTestId('nearby-page-dot')).toHaveLength(2); // still 3 slides
    expect(scrollTo).toHaveBeenCalledWith({ x: 0, animated: false });
  });

  it('does not rewind when the hero slides are unchanged', () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});

    const { rerender } = render(
      <NearbyCard tasks={THREE_HERO_TASKS} nearbyPoiType="pharmacy" poiPlaces={THREE_HERO_PLACES} />,
    );

    settleOnSlide(2);
    scrollTo.mockClear();

    // Distances move, but the same tasks stay in the hero zone in the same order.
    rerender(
      <NearbyCard
        tasks={THREE_HERO_TASKS}
        nearbyPoiType="pharmacy"
        poiPlaces={{
          pharmacy:    [{ ...THREE_HERO_PLACES.pharmacy[0],    distanceMeters: 35 }],
          supermarket: [{ ...THREE_HERO_PLACES.supermarket[0], distanceMeters: 65 }],
          atm:         [{ ...THREE_HERO_PLACES.atm[0],         distanceMeters: 95 }],
        }}
      />,
    );

    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('NearbyCard — pt-PT localization', () => {
  beforeEach(() => { setCopyLanguage('pt-PT'); });
  afterEach(() => { setCopyLanguage('en'); });

  it('localizes the nearby header', () => {
    render(
      <NearbyCard
        tasks={[makeTask()]}
        nearbyPoiType="pharmacy"
        poiPlaces={PLACES_MAP}
      />,
    );

    expect(screen.getByText(COPY.nearbyCard.headerNowLabel.toUpperCase())).toBeTruthy();
  });

  it('shows no count, which added up rows and not places (KAN-642)', () => {
    render(
      <NearbyCard
        tasks={[makeTask(), makeTask({ id: 'task-2', title: 'Buy bread', poi: 'supermarket', category: 'errands' })]}
        nearbyPoiType="pharmacy"
        poiPlaces={{
          pharmacy: [NEARBY_PLACE],
          supermarket: [GREY_PLACE, { ...GREY_PLACE, placeId: 'place-2', distanceMeters: 210 }],
        }}
      />,
    );

    expect(screen.queryByText(/^\d+ (Loca(l|is)|Places?)$/)).toBeNull();
  });

  it('localizes the hero actions and also-close label', () => {
    const heroTask = makeTask({ id: 'hero', poi: 'pharmacy' });
    const alsoClose = makeTask({ id: 'also', poi: 'supermarket', title: 'Comprar pão' });
    const secondPharmacy = { ...NEARBY_PLACE, placeId: 'place-2', name: 'Farmácia Central', distanceMeters: 70 };

    render(
      <NearbyCard
        tasks={[heroTask, alsoClose]}
        nearbyPoiType="pharmacy"
        poiPlaces={{
          pharmacy: [NEARBY_PLACE, secondPharmacy],
          supermarket: [GREY_PLACE],
        }}
      />,
    );

    expect(screen.getByText(COPY.nearbyCard.openInMaps)).toBeTruthy();
    expect(screen.getByLabelText(COPY.nearbyCard.openInMapsA11y('Whole Foods'))).toBeTruthy();
    expect(screen.getByText(COPY.nearbyCard.tryAnotherPlace)).toBeTruthy();
    expect(screen.getByText(COPY.nearbyCard.alsoClose.toUpperCase())).toBeTruthy();
  });
});

// KAN-415 — a live day out sorts its things first; Nearby never filters.
// This must fail if anyone adds an outing filter to the Nearby path.
describe('NearbyCard — a live day out (KAN-415)', () => {
  const textOrder = () => screen.UNSAFE_getAllByType(Text).map(node => node.props.children).flat().join(' ');

  it('shows both, the day one first, though the other is closer (AC 4)', () => {
    const closer = makeTask({ id: 'closer', poi: 'atm', title: 'Get cash' });
    const dayTask = makeTask({ id: 'day', poi: 'supermarket', title: 'Buy picnic', outingId: 'o-1' });
    render(
      <NearbyCard
        tasks={[closer, dayTask]}
        nearbyPoiType={null}
        dayId="o-1"
        poiPlaces={{
          supermarket: [{ ...GREY_PLACE, name: 'Far market', distanceMeters: 300 }],
          atm: [{ ...GREY_PLACE, placeId: 'atm-place', name: 'Near ATM', distanceMeters: 140 }],
        }}
      />,
    );
    const text = textOrder();
    expect(text).toContain('Get cash');
    expect(text).toContain('Buy picnic');
    expect(text.indexOf('Buy picnic')).toBeLessThan(text.indexOf('Get cash'));
  });

  it('picks the same hero with or without a live day (AC 5)', () => {
    const tasks = [
      makeTask({ id: 'mine', title: 'Pick up prescription' }),
      makeTask({ id: 'day', title: 'Plasters for the day', outingId: 'o-1' }),
    ];
    // The hero is drawn first, so it is whichever title comes first.
    const heroTitle = (dayId: string | null) => {
      const view = render(<NearbyCard tasks={tasks} nearbyPoiType="pharmacy" poiPlaces={PLACES_MAP} dayId={dayId} />);
      const text = textOrder();
      view.unmount();
      const mine = text.indexOf('Pick up prescription');
      const day = text.indexOf('Plasters for the day');
      expect(mine).toBeGreaterThanOrEqual(0);
      return day < 0 || mine < day ? 'Pick up prescription' : 'Plasters for the day';
    };
    expect(heroTitle(null)).toBe('Pick up prescription');
    expect(heroTitle('o-1')).toBe('Pick up prescription');
  });
});

// KAN-416 — a keepsake has no place: never the hero, never in "also close".
describe('NearbyCard — keepsakes (KAN-416)', () => {
  const keepsake = makeTask({ id: 'k', title: 'Take some pictures', poi: undefined, kind: 'keepsake', outingId: 'o-1' });

  it('is never the hero', () => {
    render(<NearbyCard tasks={[keepsake, makeTask()]} nearbyPoiType="pharmacy" poiPlaces={PLACES_MAP} dayId="o-1" />);
    expect(screen.getByText('Pick up prescription')).toBeTruthy();
    expect(screen.queryByText('Take some pictures')).toBeNull();
  });

  it('is never in "also close"', () => {
    const grey = makeTask({ id: 'grey', poi: 'supermarket', title: 'Buy bread' });
    render(<NearbyCard tasks={[keepsake, grey]} nearbyPoiType={null} poiPlaces={{ supermarket: [GREY_PLACE] }} dayId="o-1" />);
    expect(screen.getByText('Buy bread')).toBeTruthy();
    expect(screen.queryByText('Take some pictures')).toBeNull();
  });

  it('renders no Nearby at all from a keepsake alone', () => {
    const { toJSON } = render(<NearbyCard tasks={[keepsake]} nearbyPoiType="pharmacy" poiPlaces={PLACES_MAP} dayId="o-1" />);
    expect(toJSON()).toBeNull();
  });
});

it('shows the things under the title and opens the list (KAN-706)', () => {
  const onOpenList = jest.fn();
  const task = makeTask({ list: { a: { text: 'Milk', at: 1 }, b: { text: 'Eggs', at: 2 } } });
  render(<NearbyCard tasks={[task]} nearbyPoiType="pharmacy" poiPlaces={PLACES_MAP} onOpenList={onOpenList} />);
  expect(screen.getByText('Milk, eggs')).toBeTruthy();
  fireEvent.press(screen.getByLabelText(/^Pick up prescription, Milk, eggs/));
  expect(onOpenList).toHaveBeenCalledWith(task);
});

describe('NearbyCard — a task that stays open for a walk (KAN-708)', () => {
  const task = makeTask({ title: 'See landmarks', poi: 'historical_landmark', asYouGo: true });
  const at = (name: string, distanceMeters: number) => ({ ...NEARBY_PLACE, placeId: name, name, distanceMeters });
  const [first, second] = [at('Jerónimos', 50), at('Fonte da Boneca', 85)];
  const onSeen = jest.fn();
  const card = (places = [first, second]) =>
    <NearbyCard tasks={[task]} nearbyPoiType="historical_landmark" poiPlaces={{ historical_landmark: places }} onSeen={onSeen} />;
  let now: jest.SpyInstance;
  beforeEach(() => { onSeen.mockClear(); now = jest.spyOn(Date, 'now').mockReturnValue(10_000); });
  afterEach(() => { now.mockRestore(); jest.restoreAllMocks(); setCopyLanguage('en'); });

  it('names the place, with the distance and the task above it', () => {
    render(card());
    expect(screen.getByText('Jerónimos')).toBeTruthy();
    expect(screen.getByText('50 m · See landmarks')).toBeTruthy();
    expect(screen.getByText('Seen it')).toBeTruthy();
    expect(screen.getByLabelText('Mark Jerónimos as seen. The task stays open.')).toBeTruthy();
  });

  it('marks the place on the card, and not the next one with the same double tap', () => {
    const { rerender } = render(card());
    fireEvent.press(screen.getByText('Seen it'));
    expect(onSeen).toHaveBeenCalledWith(task, first);
    rerender(card([second]));
    now.mockReturnValue(10_400);
    fireEvent.press(screen.getByText('Seen it'));
    expect(onSeen).toHaveBeenCalledTimes(1);
    now.mockReturnValue(10_600);
    fireEvent.press(screen.getByText('Seen it'));
    expect(onSeen).toHaveBeenLastCalledWith(task, second);
  });

  it('stays with its task when the next place is further than another slide\'s', () => {
    const scrolled = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    const cafe = makeTask({ id: 'coffee', title: 'Coffee', poi: 'cafe' });
    const two = (places: typeof first[]) => (
      <NearbyCard tasks={[task, cafe]} nearbyPoiType="historical_landmark" onSeen={onSeen}
        poiPlaces={{ historical_landmark: places, cafe: [at('Café', 60)] }} />
    );
    const activeDot = () => screen.getAllByTestId(/^nearby-page-dot(-active)?$/).findIndex(dot => dot.props.testID.endsWith('-active'));
    const { rerender } = render(two([first, second]));
    expect(activeDot()).toBe(0);
    fireEvent.press(screen.getByText('Seen it'));
    rerender(two([second]));
    expect(activeDot()).toBe(1);
    expect((scrolled.mock.calls.at(-1)![0] as { x: number }).x).toBeGreaterThan(0);
  });

  it('"Show me another" counts nothing, and is there only with another one', () => {
    const { rerender } = render(card());
    fireEvent.press(screen.getByText('Show me another'));
    expect(screen.getByText('Fonte da Boneca')).toBeTruthy();
    expect(onSeen).not.toHaveBeenCalled();
    // The second one is marked: the first is the one left.
    rerender(card([first]));
    expect(screen.getByText('Jerónimos')).toBeTruthy();
    expect(screen.queryByText('Show me another')).toBeNull();
  });

  it('puts the buttons one under the other with large text', () => {
    const { StyleSheet } = require('react-native');
    const direction = () => StyleSheet.flatten(screen.getByTestId('seen-actions').props.style).flexDirection;
    const size = jest.spyOn(require('react-native'), 'useWindowDimensions');
    size.mockReturnValue({ width: 390, height: 800, scale: 2, fontScale: 1.15 });
    const { unmount } = render(card());
    expect(direction()).toBe('row');
    unmount();
    size.mockReturnValue({ width: 390, height: 800, scale: 2, fontScale: 1.3 });
    render(card());
    expect(direction()).toBe('column');
  });

  it('a task for just one keeps the card as it was', () => {
    render(<NearbyCard tasks={[{ ...task, asYouGo: undefined }]} nearbyPoiType="historical_landmark" poiPlaces={{ historical_landmark: [first] }} onSeen={onSeen} />);
    expect(screen.queryByText('Seen it')).toBeNull();
    expect(screen.getByText('See landmarks')).toBeTruthy();
  });
});
