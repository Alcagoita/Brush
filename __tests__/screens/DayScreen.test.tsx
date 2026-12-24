/**
 * DayScreen — KAN-415: the opened day. Add a line, brush, end it.
 */
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { lightPalette } from '../../src/theme/tokens';

const mockTheme = { palette: lightPalette, language: 'en' as const };
jest.mock('../../src/theme', () => ({ useTheme: () => mockTheme }));
jest.mock('../../src/components/AppIcon', () => ({
  ChevronLeftIcon: () => null, ChevronRightIcon: () => null, PlusIcon: () => null, PoiIcon: () => null,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('../../src/services/poiTypeCache', () => ({ localPoiLabel: (t: string) => t }));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'u1' } }) }));
jest.mock('@react-native-firebase/firestore', () => ({ Timestamp: { now: () => ({ toMillis: () => Date.now(), toDate: () => new Date() }) } }));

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
const mockBrushTask = jest.fn();
jest.mock('../../src/services/brushTask', () => ({ brushTask: (...a: unknown[]) => mockBrushTask(...a) }));
const mockMarkDirty = jest.fn();
jest.mock('../../src/services/taskMutationSignal', () => ({ markTasksDirty: () => mockMarkDirty() }));
jest.mock('../../src/hooks/useGoOut', () => ({ resolveLine: async () => ({ poi: 'icecream' }) }));
const mockOpenSheet = jest.fn();
jest.mock('../../src/store/newTaskSheetStore', () => ({
  useNewTaskSheetStore: { getState: () => ({ open: mockOpenSheet }) },
}));

import DayScreen from '../../src/screens/DayScreen';
import { COPY } from '../../src/constants/copy';
import { todayISO } from '../../src/utils/date';
import { writeDayMemory } from '../../src/services/dayMemory';
import { dayLiveCaption } from '../../src/components/day/DaySection';
import type { Outing, Task } from '../../src/types';

// Now: a moment on today's date.
const stamp = { toMillis: () => Date.now(), toDate: () => new Date() };
const live = { id: 'o-1', destination: 'Belém', centerLat: 1, centerLng: 1, date: todayISO(), arrivedAt: stamp, createdAt: stamp };
const lines = [
  { id: 'cash', title: 'Withdraw cash', category: 'personal', done: false, outingId: 'o-1', createdAt: stamp },
  { id: 'pasteis', title: 'Pastéis', category: 'personal', done: true, outingId: 'o-1', createdAt: stamp, completedAt: stamp },
];

beforeEach(() => {
  jest.clearAllMocks();
  mockGetOuting.mockResolvedValue(live);
  mockGetOutingTasks.mockResolvedValue(lines);
  mockEndOuting.mockResolvedValue({ saved: Promise.resolve() });
  mockBrushTask.mockResolvedValue({ synced: Promise.resolve() });
  mockAddLine.mockReturnValue({ id: 'new-1', saved: Promise.resolve() });
});

async function open() {
  render(<DayScreen />);
  await waitFor(() => expect(screen.getByText('Withdraw cash')).toBeTruthy());
}

it("ends the day with \"That's the day\", sending open lines home (AC 10)", async () => {
  await open();
  await act(async () => { fireEvent.press(screen.getByText(COPY.dayLive.end)); });
  expect(mockEndOuting).toHaveBeenCalledWith('u1', 'o-1');
  expect(mockMarkDirty).toHaveBeenCalled();
  expect(mockGoBack).toHaveBeenCalled();
});

it('adds a line to the day from a kind chip, always with its place type', async () => {
  await open();
  await act(async () => { fireEvent.press(screen.getByTestId('day-add-kind-cafe')); });
  expect(mockAddLine).toHaveBeenCalledWith('u1', 'o-1', { title: 'Café', category: 'personal', poi: 'cafe' });
  // The chip, the new line's title and its kind underneath.
  expect(screen.getAllByText('Café')).toHaveLength(3);
  // Shown selected once on the day, and not added a second time.
  expect(screen.getByTestId('day-add-kind-cafe').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
  await act(async () => { fireEvent.press(screen.getByTestId('day-add-kind-cafe')); });
  expect(mockAddLine).toHaveBeenCalledTimes(1);
});

it('offers no free text for a line, and no gym or bank chip', async () => {
  await open();
  expect(screen.queryByTestId('day-add-line')).toBeNull();
  fireEvent.press(screen.getByTestId('day-add-kind-more'));
  expect(screen.queryByTestId('day-add-kind-gym')).toBeNull();
  expect(screen.queryByTestId('day-add-kind-bank')).toBeNull();
  expect(screen.getByTestId('day-add-kind-museum')).toBeTruthy();
});

it('ends the day when the last open line is brushed here (AC 9)', async () => {
  await open();
  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.taskRow.brushAway('Withdraw cash'))); });
  // The same brush as Today: points, reminders and the dated handoff.
  expect(mockBrushTask).toHaveBeenCalledWith('u1', 'cash', true, { task: expect.objectContaining({ id: 'cash' }) });
  expect(mockEndOuting).toHaveBeenCalledWith('u1', 'o-1');
});

it('offers no place or date change, and nothing to end on an ended day', async () => {
  mockGetOuting.mockResolvedValue({ ...live, endedAt: stamp });
  render(<DayScreen />);
  await waitFor(() => expect(screen.getByText('Pastéis')).toBeTruthy());
  expect(screen.queryByText(COPY.dayLive.end)).toBeNull();
  expect(screen.queryByTestId('day-add-kind-cafe')).toBeNull();
  expect(screen.queryByText('Withdraw cash')).toBeNull();
  // The memory's caption, as Today's card shows it, never the live one.
  const ended = { ...live, endedAt: stamp } as unknown as Outing;
  expect(screen.getByText(writeDayMemory(ended, lines as unknown as Task[], []).caption)).toBeTruthy();
  expect(screen.queryByText(dayLiveCaption(ended, todayISO()))).toBeNull();
});

it('shows the line brushed at once, and puts it back when the write fails', async () => {
  mockGetOutingTasks.mockResolvedValue([...lines, { id: 'flowers', title: 'Flowers', category: 'personal', done: false, outingId: 'o-1', createdAt: stamp }]);
  let fail: (e: Error) => void = () => {};
  mockBrushTask.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await open();

  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.taskRow.brushAway('Withdraw cash'))); });
  expect(screen.getByLabelText(COPY.taskRow.unbrush('Withdraw cash')).props.accessibilityState).toEqual({ checked: true });

  await act(async () => { fail(new Error('offline')); });
  expect(screen.getByLabelText(COPY.taskRow.brushAway('Withdraw cash')).props.accessibilityState).toEqual({ checked: false });
  expect(mockEndOuting).not.toHaveBeenCalled();
  warn.mockRestore();
});

it('ends the day offline: neither the brush nor the end waits for the server (KAN-580, KAN-581)', async () => {
  mockBrushTask.mockResolvedValue({ synced: new Promise<void>(() => {}) });
  mockEndOuting.mockResolvedValue({ saved: new Promise<void>(() => {}) });
  await open();

  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.taskRow.brushAway('Withdraw cash'))); });

  expect(mockEndOuting).toHaveBeenCalledWith('u1', 'o-1');
  expect(mockGoBack).toHaveBeenCalled();
});

it('puts the line back when the server refuses the brush later (KAN-580)', async () => {
  mockGetOutingTasks.mockResolvedValue([...lines, { id: 'flowers', title: 'Flowers', category: 'personal', done: false, outingId: 'o-1', createdAt: stamp }]);
  let refuse: (e: Error) => void = () => {};
  mockBrushTask.mockResolvedValueOnce({ synced: new Promise<void>((_, reject) => { refuse = reject; }) });
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await open();

  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.taskRow.brushAway('Withdraw cash'))); });
  expect(screen.getByLabelText(COPY.taskRow.unbrush('Withdraw cash')).props.accessibilityState).toEqual({ checked: true });

  await act(async () => { refuse(new Error('permission-denied')); });
  expect(screen.getByLabelText(COPY.taskRow.brushAway('Withdraw cash')).props.accessibilityState).toEqual({ checked: false });
  warn.mockRestore();
});

it('says when the day could not be opened, and tries again on a tap', async () => {
  mockGetOuting.mockRejectedValueOnce(new Error('offline'));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  render(<DayScreen />);
  await waitFor(() => expect(screen.getByText(COPY.dayLive.loadFailed)).toBeTruthy());

  await act(async () => { fireEvent.press(screen.getByTestId('day-retry')); });
  await waitFor(() => expect(screen.getByText('Withdraw cash')).toBeTruthy());
  expect(screen.queryByText(COPY.dayLive.loadFailed)).toBeNull();
  warn.mockRestore();
});

it('shows a new line at once with the server silent, and takes it away if the server refuses it (KAN-581)', async () => {
  let refuse: (e: Error) => void = () => {};
  mockAddLine.mockReturnValueOnce({ id: 'new-1', saved: new Promise<void>((_, reject) => { refuse = reject; }) });
  await open();
  await act(async () => { fireEvent.press(screen.getByTestId('day-add-kind-cafe')); });
  // The chip, the new line's title and its kind underneath.
  expect(screen.getAllByText('Café')).toHaveLength(3);

  await act(async () => { refuse(new Error('permission-denied')); });
  expect(screen.getAllByText('Café')).toHaveLength(1);
});

it('shows a keepsake quietly below the lines, with nothing to brush (KAN-416)', async () => {
  mockGetOutingTasks.mockResolvedValue([...lines, { id: 'k', title: 'Take some pictures', category: 'personal', kind: 'keepsake', done: false, outingId: 'o-1', createdAt: stamp }]);
  await open();
  expect(screen.getByTestId('keepsake-k')).toBeTruthy();
  expect(screen.queryByLabelText(COPY.taskRow.brushAway('Take some pictures'))).toBeNull();
  // Brushing the last real line still ends the day.
  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.taskRow.brushAway('Withdraw cash'))); });
  expect(mockEndOuting).toHaveBeenCalledWith('u1', 'o-1');
});

describe('the memory of a day nobody set up (KAN-532)', () => {
  const unplanned = { id: 'unplanned-x', destination: 'Sintra', centerLat: 1, centerLng: 1, date: todayISO(), unplanned: true, endedAt: stamp, createdAt: stamp };

  it('says once that the day can be set up first, and "Show me how" opens Go out', async () => {
    mockGetOuting.mockResolvedValue(unplanned);
    render(<DayScreen />);
    await waitFor(() => expect(screen.getByText(COPY.goOut.unplannedNext)).toBeTruthy());
    expect(screen.queryByText(COPY.dayLive.end)).toBeNull();
    fireEvent.press(screen.getByText(COPY.goOut.unplannedShowMe));
    expect(mockGoBack).toHaveBeenCalled();
    expect(mockOpenSheet).toHaveBeenCalledWith({ tab: 'goOut' });
  });

  it('a day the user set up has neither', async () => {
    mockGetOuting.mockResolvedValue({ ...live, endedAt: stamp });
    render(<DayScreen />);
    await waitFor(() => expect(screen.getByText('Pastéis')).toBeTruthy());
    expect(screen.queryByText(COPY.goOut.unplannedNext)).toBeNull();
    expect(screen.queryByText(COPY.goOut.unplannedShowMe)).toBeNull();
  });
});
