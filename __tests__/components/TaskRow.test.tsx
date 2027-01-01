/**
 * Unit tests for src/components/TaskRow.tsx — KAN-61 / KAN-109
 *
 * Covers:
 *   - Built-in category chip renders correctly
 *   - Custom category ID resolved from customCategories prop
 *   - Fallback 'Other' chip shown for orphaned/unknown category IDs
 *   - Built-in categories still work when customCategories prop is provided
 *   - No textDecorationLine strikethrough (replaced by paint in KAN-109)
 *   - TitleBristles rendered with measured width after onLayout fires
 *   - TitleBristles absent for undone tasks even after layout fires
 *   - strokeScale initialised to 1 for already-done tasks (no animation on mount)
 *   - onToggle callback fired on press
 */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import TaskRow from '../../src/components/TaskRow';
import { COPY } from '../../src/constants/copy';
import type { Task, Category } from '../../src/types';
import { Timestamp } from '@react-native-firebase/firestore';

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: {
      bg: '#fdfdfb', surface: '#f6f5f1', surface2: '#efeeea',
      line: 'rgba(20,20,18,0.08)', text: '#1a1a18', muted: '#8a8a85',
      faint: '#bdbdb7', accent: '#e8a86a',
    },
  }),
}));

jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

jest.mock('../../src/components/PoiChip', () => {
  const { View } = require('react-native');
  return () => <View testID="poi-chip" />;
});

// KAN-279 — mocked at the service boundary: openTakeMeThereMaps/getTakeMeThereA11yLabel
// live in services/takeMeThere.ts, which pulls in proximity.ts (notifee/NetInfo/
// expo-sqlite, unavailable under Jest).
const mockOpenTakeMeThereMaps = jest.fn().mockResolvedValue(undefined);
const mockGetTakeMeThereA11yLabel = jest.fn((poiType: string) => `Take me to a ${poiType}`);
jest.mock('../../src/services/takeMeThere', () => ({
  openTakeMeThereMaps:     (...args: unknown[]) => mockOpenTakeMeThereMaps(...args),
  getTakeMeThereA11yLabel: (...args: unknown[]) => mockGetTakeMeThereA11yLabel(...(args as [string])),
  getPlacePillA11yLabel:   (poi: string, closed: boolean) => (closed ? `Closed ${poi}` : `Far ${poi}`),
}));

jest.mock('../../src/components/BrushCircle', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: ({ done }: { done: boolean }) => <View testID={done ? 'circle-done' : 'circle-open'} /> };
});

// TitleBristles is mocked with a testID so tests can assert presence/absence
// and verify the size received. The real SVG component cannot render
// in the Jest/JSDOM environment.
jest.mock('../../src/components/TitleBristles', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ width, height }: { width: number; height: number }) =>
      width > 0 ? <View testID="brush-stroke" accessibilityLabel={`stroke-${width}x${height}`} /> : null,
  };
});

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const BASE_TASK: Task = {
  id: 'task-1',
  title: 'Buy groceries',
  category: 'errands',
  done: false,
  createdAt: { toDate: () => new Date() } as unknown as Timestamp,
  date: '2026-05-31',
};

const CUSTOM_CATEGORIES: Category[] = [
  { id: 'custom-gym',    name: 'Gym',    color: '#ff6b6b', isBuiltIn: false },
  { id: 'custom-study',  name: 'Study',  color: '#4ecdc4', isBuiltIn: false },
];

const onToggle = jest.fn();

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => jest.clearAllMocks());

describe('TaskRow — category colour (KAN-60)', () => {
  it('applies the category brand colour to the chip label text', () => {
    render(<TaskRow task={BASE_TASK} onToggle={onToggle} />);
    // Errands colour is #8b6bc4 (muted purple) per tokens.ts.
    const label = screen.getByText('Errands');
    const styles = [label.props.style].flat();
    const hasColor = styles.some((s: any) => s?.color === '#8b6bc4');
    expect(hasColor).toBe(true);
  });

  it('applies a different colour for a different category', () => {
    render(<TaskRow task={{ ...BASE_TASK, category: 'health' }} onToggle={onToggle} />);
    // Health colour is #5ba87a (sage) per tokens.ts.
    const label = screen.getByText('Health');
    const styles = [label.props.style].flat();
    const hasColor = styles.some((s: any) => s?.color === '#5ba87a');
    expect(hasColor).toBe(true);
  });
});

describe('TaskRow — built-in categories', () => {
  it('renders the task title', () => {
    render(<TaskRow task={BASE_TASK} onToggle={onToggle} />);
    expect(screen.getByText('Buy groceries')).toBeTruthy();
  });

  it('renders the built-in category label', () => {
    render(<TaskRow task={BASE_TASK} onToggle={onToggle} />);
    expect(screen.getByText('Errands')).toBeTruthy();
  });

  it('renders Work label for work category', () => {
    render(<TaskRow task={{ ...BASE_TASK, category: 'work' }} onToggle={onToggle} />);
    expect(screen.getByText('Work')).toBeTruthy();
  });

  it('renders Health label for health category', () => {
    render(<TaskRow task={{ ...BASE_TASK, category: 'health' }} onToggle={onToggle} />);
    expect(screen.getByText('Health')).toBeTruthy();
  });

  it('renders Personal label for personal category', () => {
    render(<TaskRow task={{ ...BASE_TASK, category: 'personal' }} onToggle={onToggle} />);
    expect(screen.getByText('Personal')).toBeTruthy();
  });
});

describe('TaskRow — subtype accessibility', () => {
  it('includes the rendered subtype in the editable row label', () => {
    const onPress = jest.fn();
    render(<TaskRow task={{ ...BASE_TASK, poi: 'restaurant', restaurantFoodType: 'vegetarian' }} onToggle={onToggle} onPress={onPress} />);
    expect(screen.getByLabelText(/Vegetarian/)).toBeTruthy();
  });
});

describe('TaskRow — birthday tasks (KAN-248)', () => {
  it('renders the cake glyph for a kind:birthday task', () => {
    render(<TaskRow task={{ ...BASE_TASK, category: 'personal', kind: 'birthday' }} onToggle={onToggle} />);
    expect(screen.getByTestId('birthday-cake-icon')).toBeTruthy();
  });

  it('does not render the cake glyph for a normal task', () => {
    render(<TaskRow task={BASE_TASK} onToggle={onToggle} />);
    expect(screen.queryByTestId('birthday-cake-icon')).toBeNull();
  });
});

describe('TaskRow — custom categories (KAN-61)', () => {
  it('renders custom category name when ID matches customCategories prop', () => {
    render(
      <TaskRow
        task={{ ...BASE_TASK, category: 'custom-gym' }}
        onToggle={onToggle}
        customCategories={CUSTOM_CATEGORIES}
      />,
    );
    expect(screen.getByText('Gym')).toBeTruthy();
  });

  it('renders second custom category correctly', () => {
    render(
      <TaskRow
        task={{ ...BASE_TASK, category: 'custom-study' }}
        onToggle={onToggle}
        customCategories={CUSTOM_CATEGORIES}
      />,
    );
    expect(screen.getByText('Study')).toBeTruthy();
  });

  it('shows fallback "Other" chip for unknown/orphaned category ID', () => {
    render(
      <TaskRow
        task={{ ...BASE_TASK, category: 'deleted-category-id' }}
        onToggle={onToggle}
        customCategories={CUSTOM_CATEGORIES}
      />,
    );
    expect(screen.getByText('Other')).toBeTruthy();
  });

  it('shows fallback "Other" when customCategories is empty and category is unknown', () => {
    render(
      <TaskRow
        task={{ ...BASE_TASK, category: 'unknown-id' }}
        onToggle={onToggle}
        customCategories={[]}
      />,
    );
    expect(screen.getByText('Other')).toBeTruthy();
  });

  it('shows no category chip when nobody chose one (KAN-705)', () => {
    render(<TaskRow task={{ ...BASE_TASK, category: undefined, poi: 'supermarket' }} onToggle={onToggle} />);
    expect(screen.getByText('Buy groceries')).toBeTruthy();
    for (const label of ['Other', 'Personal', 'Errands']) { expect(screen.queryByText(label)).toBeNull(); }
  });

  it('built-in categories still resolve correctly when customCategories prop is provided', () => {
    render(
      <TaskRow
        task={{ ...BASE_TASK, category: 'work' }}
        onToggle={onToggle}
        customCategories={CUSTOM_CATEGORIES}
      />,
    );
    expect(screen.getByText('Work')).toBeTruthy();
  });

  it('prefers built-in over custom if IDs collide', () => {
    const colliding: Category[] = [
      { id: 'work', name: 'My Work Override', color: '#000', isBuiltIn: false },
    ];
    render(
      <TaskRow
        task={{ ...BASE_TASK, category: 'work' }}
        onToggle={onToggle}
        customCategories={colliding}
      />,
    );
    // Built-in 'Work' takes priority
    expect(screen.getByText('Work')).toBeTruthy();
    expect(screen.queryByText('My Work Override')).toBeNull();
  });
});

describe('TaskRow — done state (KAN-109: brushstroke replaces strikethrough)', () => {
  it('never applies textDecorationLine: line-through (brushstroke is used instead)', () => {
    render(<TaskRow task={{ ...BASE_TASK, done: true }} onToggle={onToggle} />);
    const title = screen.getByText('Buy groceries');
    const styles = [title.props.style].flat();
    const hasLineThrough = styles.some(
      (s: any) => s?.textDecorationLine === 'line-through',
    );
    expect(hasLineThrough).toBe(false);
  });

  it('does not apply textDecorationLine on undone tasks either', () => {
    render(<TaskRow task={BASE_TASK} onToggle={onToggle} />);
    const title = screen.getByText('Buy groceries');
    const styles = [title.props.style].flat();
    const hasTextDecoration = styles.some(
      (s: any) => s?.textDecorationLine != null && s.textDecorationLine !== 'none',
    );
    expect(hasTextDecoration).toBe(false);
  });

  it('renders TitleBristles after onLayout fires on a done task', () => {
    render(<TaskRow task={{ ...BASE_TASK, done: true }} onToggle={onToggle} />);

    // No stroke visible yet — width not measured
    expect(screen.queryByTestId('brush-stroke')).toBeNull();

    // Simulate the layout measurement for the title Text
    const title = screen.getByText('Buy groceries');
    fireEvent(title, 'layout', { nativeEvent: { layout: { width: 180, height: 20 } } });

    // TitleBristles should now be present with the measured width
    expect(screen.getByTestId('brush-stroke')).toBeTruthy();
    expect(screen.getByLabelText('stroke-180x20')).toBeTruthy();
  });

  it('does not render TitleBristles for an undone task even after layout fires', () => {
    render(<TaskRow task={BASE_TASK} onToggle={onToggle} />);
    const title = screen.getByText('Buy groceries');
    fireEvent(title, 'layout', { nativeEvent: { layout: { width: 180, height: 20 } } });

    // Width is measured but task is not done — TitleBristles should have width=0 and return null
    expect(screen.queryByTestId('brush-stroke')).toBeNull();
  });

  it('keeps the title in the text colour when done, readable on its paint (KAN-703)', () => {
    render(<TaskRow task={{ ...BASE_TASK, done: true }} onToggle={onToggle} />);
    const title = screen.getByText('Buy groceries');
    const styles = [title.props.style].flat();
    expect(styles.some((s: any) => s?.color === '#1a1a18')).toBe(true);
  });

  it('uses text colour when task is not done', () => {
    render(<TaskRow task={BASE_TASK} onToggle={onToggle} />);
    const title = screen.getByText('Buy groceries');
    const styles = [title.props.style].flat();
    // palette.text in the mock is '#1a1a18'
    const hasTextColor = styles.some((s: any) => s?.color === '#1a1a18');
    expect(hasTextColor).toBe(true);
  });
});

describe('TaskRow — interaction', () => {
  it('calls onToggle with taskId and toggled done value when pressed', () => {
    render(<TaskRow task={BASE_TASK} onToggle={onToggle} />);
    // KAN-110: accessibility label uses "Brush away X" for undone tasks
    fireEvent.press(screen.getByRole('checkbox', { name: 'Brush away Buy groceries' }));
    expect(onToggle).toHaveBeenCalledWith('task-1', true);
  });

  it('calls onToggle with false when task is already done', () => {
    render(<TaskRow task={{ ...BASE_TASK, done: true }} onToggle={onToggle} />);
    // KAN-110: accessibility label uses "Unbrush X" for done tasks
    fireEvent.press(screen.getByRole('checkbox', { name: 'Unbrush Buy groceries' }));
    expect(onToggle).toHaveBeenCalledWith('task-1', false);
  });
});

describe('TaskRow — the place pill (KAN-279, KAN-616)', () => {
  it('does NOT render when isFar is false', () => {
    render(<TaskRow task={{ ...BASE_TASK, poi: 'pharmacy' }} onToggle={onToggle} isFar={false} closedNearby />);
    expect(screen.queryByTestId('place-pill-far')).toBeNull();
    expect(screen.queryByTestId('place-pill-closed')).toBeNull();
  });

  it('does NOT render when isFar is true but the task has no poi', () => {
    render(<TaskRow task={BASE_TASK} onToggle={onToggle} isFar />);
    expect(screen.queryByTestId('place-pill-far')).toBeNull();
  });

  it('says "Far" when nothing matching is close by', () => {
    render(<TaskRow task={{ ...BASE_TASK, poi: 'pharmacy' }} onToggle={onToggle} isFar />);
    const pill = screen.getByTestId('place-pill-far');
    expect(pill.props.accessibilityLabel).toBe('Far pharmacy');
    expect(screen.getByText(COPY.takeMeThere.farLabel)).toBeTruthy();
    expect(screen.queryByText(COPY.takeMeThere.closedLabel)).toBeNull();
  });

  it('says "Closed?" when a matching place is close by but closed', () => {
    render(<TaskRow task={{ ...BASE_TASK, poi: 'pharmacy' }} onToggle={onToggle} isFar closedNearby />);
    const pill = screen.getByTestId('place-pill-closed');
    expect(pill.props.accessibilityLabel).toBe('Closed pharmacy');
    expect(screen.getByText(COPY.takeMeThere.closedLabel)).toBeTruthy();
    expect(screen.queryByText(COPY.takeMeThere.farLabel)).toBeNull();
  });

  it('the pill\'s tap area reaches 44', () => {
    render(<TaskRow task={{ ...BASE_TASK, poi: 'pharmacy' }} onToggle={onToggle} isFar />);
    const { hitSlop } = screen.getByTestId('place-pill-far').props;
    expect(hitSlop.top + hitSlop.bottom).toBeGreaterThanOrEqual(22);
  });

  it.each([false, true])('tapping it opens a Maps search without triggering the row\'s onPress (closed: %s)', closed => {
    const onPress = jest.fn();
    render(<TaskRow task={{ ...BASE_TASK, poi: 'pharmacy' }} onToggle={onToggle} onPress={onPress} isFar closedNearby={closed} />);

    fireEvent.press(screen.getByTestId(closed ? 'place-pill-closed' : 'place-pill-far'));

    expect(mockOpenTakeMeThereMaps).toHaveBeenCalledWith(expect.objectContaining({ poi: 'pharmacy' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('the trip tag (KAN-601)', () => {
  it('marks a task that belongs to a trip', () => {
    render(<TaskRow task={{ ...BASE_TASK, tripId: 'trip-1', tripStartDate: '2026-07-01' }} onToggle={jest.fn()} />);
    expect(screen.getByTestId('trip-tag')).toBeTruthy();
    expect(screen.getByText(COPY.taskRow.tripTag)).toBeTruthy();
  });

  it('is read out with the task', () => {
    render(<TaskRow task={{ ...BASE_TASK, tripId: 'trip-1' }} onToggle={jest.fn()} />);
    expect(screen.getByLabelText(`${BASE_TASK.title}, ${COPY.taskRow.tripTag}`)).toBeTruthy();
  });

  it('is not on an ordinary task', () => {
    render(<TaskRow task={BASE_TASK} onToggle={jest.fn()} />);
    expect(screen.queryByTestId('trip-tag')).toBeNull();
  });
});

describe('TaskRow — a task shared with a friend (KAN-650)', () => {
  const row = (over: Partial<Task>) => render(
    <TaskRow task={{ id: 't', title: 'Buy bread', category: 'errands', done: false, ...over } as Task} onToggle={jest.fn()} />,
  );

  it.each([
    ['sent', { sharedWith: { uid: 'u', username: 'ana', state: 'waiting' } }, 'To @ana', 'Sent to @ana'],
    ['accepted', { sharedWith: { uid: 'u', username: 'ana', state: 'accepted' } }, 'To @ana', 'Sent to @ana'],
    ['received', { sharedFrom: { uid: 'u', username: 'ana', taskId: 'x' } }, 'From @ana', 'From @ana'],
  ] as const)('%s: names the friend, and a screen reader hears it', (_, over, label, a11y) => {
    row(over);
    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByLabelText(`Buy bread, ${a11y}`)).toBeTruthy();
  });

  it('an ordinary task has no tag', () => {
    row({});
    expect(screen.queryByTestId('friend-tag')).toBeNull();
  });
});

describe('TaskRow — the list inside a task (KAN-706)', () => {
  const listed = { ...BASE_TASK, poi: 'supermarket', list: { a: { text: 'Milk', at: 1 }, b: { text: 'Eggs', at: 2 }, c: { text: 'Bread', at: 3, painted: true } } } as Task;
  it('shows what is still to get in place of the place, and says it', () => {
    render(<TaskRow task={listed} onToggle={onToggle} onPress={jest.fn()} />);
    expect(screen.getByText('Milk, eggs')).toBeTruthy();
    expect(screen.queryByTestId('poi-chip')).toBeNull();
    expect(screen.getByLabelText(/^Buy groceries, Milk, eggs/)).toBeTruthy();
  });
  it('does not repeat it while the Nearby card shows it', () => {
    render(<TaskRow task={listed} onToggle={onToggle} onCard />);
    expect(screen.queryByText('Milk, eggs')).toBeNull();
    expect(screen.getByTestId('poi-chip')).toBeTruthy();
  });
});

describe('tasks put together, titled by their place (KAN-707)', () => {
  const shoes = { ...BASE_TASK, title: 'Shoe shop', poi: 'store', storeSubtype: 'shoes', list: { a: { text: 'Trainers', at: 1 }, b: { text: 'Laces', at: 2 } } } as Task;
  it('says the place once: in the title, with the things under it', () => {
    const { rerender } = render(<TaskRow key="row" task={shoes} onToggle={onToggle} />);
    expect(screen.getByText('Trainers, laces')).toBeTruthy();
    expect(screen.queryByText('Shoes')).toBeNull();
    for (const row of [<TaskRow key="row" task={shoes} onToggle={onToggle} onCard />, <TaskRow key="row" task={{ ...shoes, done: true }} onToggle={onToggle} />]) {
      rerender(row);
      expect(screen.queryByTestId('poi-chip')).toBeNull();
      expect(screen.queryByText('Shoes')).toBeNull();
    }
  });
  it('a title of the user\'s own keeps the kind beside it', () => {
    render(<TaskRow task={{ ...shoes, title: 'For the wedding' }} onToggle={onToggle} />);
    expect(screen.getByText('Shoes')).toBeTruthy();
  });
});

describe('a task that stays open for a walk (KAN-708)', () => {
  const walk = { id: 'w', title: 'See landmarks', category: 'personal', done: false, poi: 'historical_landmark', asYouGo: true } as unknown as Task;
  const row = (seen: string | null) => render(<TaskRow task={walk} onToggle={jest.fn()} onPress={jest.fn()} seen={seen} />);

  it('says what was seen, and no longer that a tap changes it', () => {
    row("You've seen two landmarks today");
    expect(screen.getByText("You've seen two landmarks today")).toBeTruthy();
    expect(screen.getByLabelText(/^See landmarks, You've seen two landmarks today/)).toBeTruthy();
  });

  it('with only a friend\'s marks it says no count, and still opens the list', () => {
    row('');
    expect(screen.queryByText(/seen/)).toBeNull();
    expect(screen.getByLabelText(/^See landmarks/)).toBeTruthy();
  });

  it('with nothing marked it can be changed', () => {
    row(null);
    expect(screen.getByLabelText(new RegExp(`^${COPY.taskRow.editA11y('See landmarks')}`))).toBeTruthy();
  });
});
