/**
 * DayScreen — KAN-415: the opened day. Add a line, brush, end it.
 */
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { lightPalette } from '../../src/theme/tokens';

const mockTheme = { palette: lightPalette, language: 'en' as const };
jest.mock('../../src/theme', () => ({ useTheme: () => mockTheme }));
jest.mock('../../src/components/AppIcon', () => ({
  ChevronLeftIcon: () => null, ChevronRightIcon: () => null, PlusIcon: () => null,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('../../src/services/poiTypeCache', () => ({ localPoiLabel: (t: string) => t }));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'u1' } }) }));
jest.mock('@react-native-firebase/firestore', () => ({ Timestamp: { now: () => ({ toMillis: () => Date.now() }) } }));

const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockGoBack }),
  useRoute: () => ({ params: { outingId: 'o-1' } }),
}));

const mockGetOuting = jest.fn();
const mockGetOutingTasks = jest.fn();
const mockEndOuting = jest.fn();
const mockAddLine = jest.fn();
jest.mock('../../src/services/firestore/outings', () => ({
  getOuting: (...a: unknown[]) => mockGetOuting(...a),
  getOutingTasks: (...a: unknown[]) => mockGetOutingTasks(...a),
  endOuting: (...a: unknown[]) => mockEndOuting(...a),
  addOutingLine: (...a: unknown[]) => mockAddLine(...a),
}));
const mockSetTaskDone = jest.fn();
jest.mock('../../src/services/firestore/tasks', () => ({ setTaskDone: (...a: unknown[]) => mockSetTaskDone(...a) }));
const mockMarkDirty = jest.fn();
jest.mock('../../src/services/taskMutationSignal', () => ({ markTasksDirty: () => mockMarkDirty() }));
jest.mock('../../src/hooks/useGoOut', () => ({ resolveLine: async () => ({ poi: 'icecream' }) }));

import DayScreen from '../../src/screens/DayScreen';
import { COPY } from '../../src/constants/copy';
import { todayISO } from '../../src/utils/date';

const stamp = { toMillis: () => 1 };
const live = { id: 'o-1', destination: 'Belém', centerLat: 1, centerLng: 1, date: todayISO(), arrivedAt: stamp, createdAt: stamp };
const lines = [
  { id: 'cash', title: 'Withdraw cash', category: 'personal', done: false, outingId: 'o-1', createdAt: stamp },
  { id: 'pasteis', title: 'Pastéis', category: 'personal', done: true, outingId: 'o-1', createdAt: stamp, completedAt: stamp },
];

beforeEach(() => {
  jest.clearAllMocks();
  mockGetOuting.mockResolvedValue(live);
  mockGetOutingTasks.mockResolvedValue(lines);
  mockEndOuting.mockResolvedValue(undefined);
  mockSetTaskDone.mockResolvedValue(undefined);
  mockAddLine.mockResolvedValue('new-1');
});

async function open() {
  render(<DayScreen />);
  await waitFor(() => expect(screen.getByText('Withdraw cash')).toBeTruthy());
}

it("ends the day with \"That's the day\", sending open lines home (AC 10)", async () => {
  await open();
  await act(async () => { fireEvent.press(screen.getByText(COPY.dayLive.end)); });
  expect(mockEndOuting).toHaveBeenCalledWith('u1', 'o-1', ['cash']);
  expect(mockMarkDirty).toHaveBeenCalled();
  expect(mockGoBack).toHaveBeenCalled();
});

it('adds a line to the day with the kind of place it names', async () => {
  await open();
  fireEvent.changeText(screen.getByTestId('day-add-line'), 'Ice cream');
  await act(async () => { fireEvent.press(screen.getByTestId('day-add-line-button')); });
  expect(mockAddLine).toHaveBeenCalledWith('u1', 'o-1', { title: 'Ice cream', category: 'personal', poi: 'icecream' });
  expect(screen.getByText('Ice cream')).toBeTruthy();
});

it('ends the day when the last open line is brushed here (AC 9)', async () => {
  await open();
  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.taskRow.brushAway('Withdraw cash'))); });
  expect(mockSetTaskDone).toHaveBeenCalledWith('u1', 'cash', true);
  expect(mockEndOuting).toHaveBeenCalledWith('u1', 'o-1', []);
});

it('offers no place or date change, and nothing to end on an ended day', async () => {
  mockGetOuting.mockResolvedValue({ ...live, endedAt: stamp });
  render(<DayScreen />);
  await waitFor(() => expect(screen.getByText('Pastéis')).toBeTruthy());
  expect(screen.queryByText(COPY.dayLive.end)).toBeNull();
  expect(screen.queryByTestId('day-add-line')).toBeNull();
  expect(screen.queryByText('Withdraw cash')).toBeNull();
});
