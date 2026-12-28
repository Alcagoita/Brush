/**
 * AchievementsScreen tests — KAN-114 / KAN-129 / KAN-136
 *
 * KAN-136 changes tested:
 *   - Tier header card: "Total points" label, point number, "points earned so far" caption
 *   - TierMedal caption: "{toGo} pts to {name}" / maxed state
 *   - TierLadder renders
 *   - Earned, still to find and secret achievements (KAN-684)
 */

import React from 'react';
import { SectionList, View } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { AchievementsMap } from '../../src/types';
import { COPY, setCopyLanguage } from '../../src/constants/copy';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockGetUserPointsSummary = jest.fn();

jest.mock('../../src/services/firestore', () => ({
  getUserPointsSummary: (...args: unknown[]) => mockGetUserPointsSummary(...args),
}));

jest.mock('../../src/constants/tiers', () => ({
  deriveTierStanding: (pts: number) => {
    const tin = { name: 'Tin', at: 0, color: '#9b9690' };
    if (pts < 50)   { return { curTier: tin,                                            nextTier: { name: 'Bronze',     at: 50,   color: '#b3793f' }, maxed: false, bandPct: pts        / 50,  toGo: 50   - pts }; }
    if (pts < 200)  { return { curTier: { name: 'Bronze',     color: '#b3793f' },       nextTier: { name: 'Silver',     at: 200,  color: '#7d93a4' }, maxed: false, bandPct: (pts-50)  / 150,  toGo: 200  - pts }; }
    if (pts < 500)  { return { curTier: { name: 'Silver',     color: '#7d93a4' },       nextTier: { name: 'Gold',       at: 500,  color: '#c0972d' }, maxed: false, bandPct: (pts-200) / 300,  toGo: 500  - pts }; }
    if (pts < 1200) { return { curTier: { name: 'Gold',       color: '#c0972d' },       nextTier: { name: 'Adamantium', at: 1200, color: '#5e788c' }, maxed: false, bandPct: (pts-500) / 700,  toGo: 1200 - pts }; }
    if (pts < 3000) { return { curTier: { name: 'Adamantium', color: '#5e788c' },       nextTier: { name: 'Vibranium',  at: 3000, color: '#7256a6' }, maxed: false, bandPct: (pts-1200)/1800,  toGo: 3000 - pts }; }
    return           { curTier: { name: 'Vibranium',           color: '#7256a6' },       nextTier: { name: 'Vibranium',  at: 3000, color: '#7256a6' }, maxed: true,  bandPct: 1, toGo: 0 };
  },
}));

jest.mock('../../src/components/TierMedal', () => () => null);
jest.mock('../../src/components/TierLadder', () => () => null);

jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({
    currentUser: { uid: 'test-uid' },
  }),
}));

const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => {
  const actualReact = require('react');
  return {
    useNavigation: () => ({ goBack: mockGoBack }),
    // Mirrors focus-on-mount for tests — no blur/refocus cycle exercised here.
    useFocusEffect: (cb: () => void | (() => void)) => actualReact.useEffect(cb, []),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: {
      bg:         '#fff',
      surface:    '#f6f5f1',
      surface2:   '#efeeea',
      text:       '#1a1a18',
      muted:      '#8a8a85',
      faint:      '#bdbdb7',
      line:       'rgba(20,20,18,0.08)',
      accent:     '#e8a86a',
      nearTint:   '#fdf7f0',
      nearTint2:  '#f9ede0',
      nearBorder: '#e8c9a0',
      nearText:   '#7a4a20',
      ringTrack:  'rgba(20,20,18,0.08)',
    },
  }),
}));

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Stub = (props: React.ComponentProps<typeof View>) => React.createElement(View, props);
  return { __esModule: true, default: Stub, Circle: Stub, Path: Stub };
});

jest.mock('../../src/components/AppIcon', () => ({
  ChevronLeftIcon: () => null,
  CheckIcon:       () => null,
  SunIcon:         () => null,
  FlameIcon:       () => null,
  PinIcon:         () => null,
  StarIcon:        () => null,
  MedalIcon:       () => null,
  UsersIcon:       () => null,
  LevelIcon:       () => null,
  EyeOffIcon:      () => null,
}));

// ─── Import ───────────────────────────────────────────────────────────────────

import { ACHIEVEMENTS } from '../../src/services/achievements';
import AchievementsScreen from '../../src/screens/AchievementsScreen';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function setupDefaultMocks() {
  mockGetUserPointsSummary.mockResolvedValue({ totalPoints: 0, achievements: {} });
}

/** Renders the screen and flushes the one-shot getUserPointsSummary fetch (KAN-218). */
async function renderScreen() {
  const utils = render(<AchievementsScreen />);
  await act(async () => {});
  return utils;
}

beforeEach(() => {
  jest.clearAllMocks();
  setupDefaultMocks();
  setCopyLanguage('en');
});

afterEach(() => {
  setCopyLanguage('en');
});

// ─── Basic render ─────────────────────────────────────────────────────────────

describe('AchievementsScreen — basic render', () => {
  it('renders without crashing', async () => {
    await renderScreen();
    expect(screen.getByText('Achievements')).toBeTruthy();
  });

  it('renders the back button', async () => {
    await renderScreen();
    expect(screen.getByLabelText('Back')).toBeTruthy();
  });
});

// ─── One-shot fetch (KAN-218) ─────────────────────────────────────────────────

describe('AchievementsScreen — one-shot fetch (KAN-218)', () => {
  it('fetches the points summary with the correct uid', async () => {
    await renderScreen();
    expect(mockGetUserPointsSummary).toHaveBeenCalledWith('test-uid');
  });
});

// ─── Tier header card (KAN-136) ───────────────────────────────────────────────

describe('AchievementsScreen — KAN-136: tier header card', () => {
  it('shows Total points label', async () => {
    await renderScreen();
    expect(screen.getByText('Total points')).toBeTruthy();
  });

  it('shows "points earned so far" caption', async () => {
    await renderScreen();
    expect(screen.getByText('points earned so far')).toBeTruthy();
  });

  it('shows 0 before the fetch resolves', () => {
    mockGetUserPointsSummary.mockReturnValue(new Promise(() => {})); // never resolves
    render(<AchievementsScreen />);
    expect(screen.getAllByText('0').length).toBeGreaterThanOrEqual(1);
  });

  it('shows the point total once the fetch resolves', async () => {
    mockGetUserPointsSummary.mockResolvedValue({ totalPoints: 42, achievements: {} });
    await renderScreen();
    expect(screen.getAllByText('42').length).toBeGreaterThanOrEqual(1);
  });

  it('shows "Tin · Bronze is on its way" when not maxed (KAN-150: no countdown)', async () => {
    mockGetUserPointsSummary.mockResolvedValue({ totalPoints: 10, achievements: {} });
    await renderScreen();
    // 10 pts → curTier = Tin, nextTier = Bronze
    expect(screen.getByText(/Tin/)).toBeTruthy();
    expect(screen.getByText(/Bronze is on its way/)).toBeTruthy();
    expect(screen.queryByText(/pts to/)).toBeNull(); // no countdown number
  });

  it('shows "Top tier · {name}" when maxed', async () => {
    mockGetUserPointsSummary.mockResolvedValue({ totalPoints: 3000, achievements: {} });
    await renderScreen();
    expect(screen.getByText(/Top tier/)).toBeTruthy();
    expect(screen.getByText(/Vibranium/)).toBeTruthy();
  });
});

// ─── Earned, still to find, secret (KAN-684) ─────────────────────────────────

describe('AchievementsScreen — earned, still to find, secret (KAN-684)', () => {
  const got = { earnCount: 1, progress: 1, target: 1, earnedAt: null };
  const all = Object.keys(ACHIEVEMENTS).length;
  const holding = async (achievements: AchievementsMap) => {
    mockGetUserPointsSummary.mockResolvedValue({ totalPoints: 0, achievements });
    await renderScreen();
    // The list draws only the first rows here: draw them all.
    const list = screen.UNSAFE_getByType(SectionList).props;
    render(<>{list.sections.map((section: { title: string; data: unknown[] }) => (
      <View key={section.title}>
        {list.renderSectionHeader({ section })}
        {section.data.map((item, i) => <View key={i}>{list.renderItem({ item, section })}</View>)}
      </View>
    ))}</>);
  };

  it('says how to get one that needs being there', async () => {
    await holding({});
    expect(screen.queryByText(/Earned ·/)).toBeNull();
    expect(screen.getByText('Roll with it')).toBeTruthy();
    expect(screen.getByText('Brush a task near a Japanese restaurant.')).toBeTruthy();
  });

  it('keeps one that tapping could bring secret, name and all, until it is earned', async () => {
    await holding({ first_brush: got, three_in_one: { ...got, earnCount: 0, progress: 0 } });
    const secrets = Object.values(ACHIEVEMENTS).filter(def => def.secret).length;
    expect(screen.getAllByText(COPY.achievements.secretLabel)).toHaveLength(secrets);
    expect(screen.queryByText('While you were at it')).toBeNull();
    expect(screen.queryByText(/three tasks/)).toBeNull();
    expect(screen.queryByLabelText(/While you were at it|three tasks/)).toBeNull();
  });

  it('shows it whole, number included, once earned', async () => {
    await holding({ three_in_one: got });
    expect(screen.getByText(COPY.achievements.earnedSection(1))).toBeTruthy();
    expect(screen.getByText(COPY.achievements.toFindSection(all - 1))).toBeTruthy();
    expect(screen.getByText('While you were at it')).toBeTruthy();
    expect(screen.getByText('You brushed three tasks within an hour.')).toBeTruthy();
    expect(screen.getByText('20 pts earned')).toBeTruthy();
  });

  it('has nothing still to find once all are earned, nor before the answer is in', async () => {
    await holding(Object.fromEntries(Object.keys(ACHIEVEMENTS).map(id => [id, got])));
    expect(screen.queryByText(/^More to find/)).toBeNull();
    screen.unmount();
    mockGetUserPointsSummary.mockReturnValue(new Promise(() => {}));
    await renderScreen();
    expect(screen.queryByText(/^More to find/)).toBeNull();
  });
});

it('says when it could not load, claims nothing unearned, and tries again (KAN-684)', async () => {
  mockGetUserPointsSummary.mockRejectedValueOnce(new Error('offline'));
  await renderScreen();
  expect(screen.getByText(COPY.achievements.loadError)).toBeTruthy();
  expect(screen.queryByText(/^More to find/)).toBeNull();
  await act(async () => { fireEvent.press(screen.getByText(COPY.achievements.retry)); });
  expect(screen.queryByText(COPY.achievements.loadError)).toBeNull();
  expect(screen.getByText(/^More to find/)).toBeTruthy();
});

describe('AchievementsScreen — pt-PT localization', () => {
  beforeEach(() => {
    setCopyLanguage('pt-PT');
  });

  afterEach(() => {
    setCopyLanguage('en');
  });

  it('localizes the tier copy and says pincelada', async () => {
    mockGetUserPointsSummary.mockResolvedValue({
      totalPoints: 10,
     
      achievements: {
        first_brush: { earnCount: 1, progress: 1, target: 1, earnedAt: null },
      },
    });

    await renderScreen();

    expect(screen.getByText(/Estanho/)).toBeTruthy();
    expect(screen.getByText(/Bronze está perto/)).toBeTruthy();
    expect(screen.getByText(/Desbloqueadas · 1/)).toBeTruthy();
    expect(screen.getByText('Primeira pincelada')).toBeTruthy();
  });
});
