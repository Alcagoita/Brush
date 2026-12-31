/** KAN-713 — a done task opens as what it was; only the paint on its list changes. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { lightPalette } from '../../src/theme/tokens';

const mockPalette = lightPalette;
jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: mockPalette, language: 'en' }) }));
jest.mock('../../src/components/AppIcon', () => ({
  CakeIcon: () => null, CalendarIcon: () => null, ChevronLeftIcon: () => null, CloseIcon: () => null, PoiIcon: () => null,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'u' } }) }));
jest.mock('../../src/services/poiTypeCache', () => ({ localPoiLabel: (type: string) => type }));
let mockLeave: () => void = () => {};
const mockNav = {
  goBack: jest.fn(), popToTop: jest.fn(),
  addListener: (_event: string, listener: () => void) => { mockLeave = listener; return () => {}; },
};
let mockTask: any;
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: { task: mockTask } }),
}));
const mockLeaveDone = jest.fn();
const mockChanged = jest.fn();
jest.mock('../../src/services/leaveList', () => ({
  paintTakenOff: jest.requireActual('../../src/services/leaveList').paintTakenOff,
  leaveDoneList: (...a: unknown[]) => mockLeaveDone(...a), doneListChanged: (...a: unknown[]) => mockChanged(...a),
}));
const mockPaint = jest.fn();
const mockDelete = jest.fn();
const mockCategories = jest.fn();
jest.mock('../../src/services/firestore', () => ({
  setLinePainted: (...a: unknown[]) => mockPaint(...a), deleteTask: (...a: unknown[]) => mockDelete(...a),
  getCategories: (...a: unknown[]) => mockCategories(...a),
}));
const mockRead = jest.fn();
jest.mock('../../src/services/firestore/tasks', () => ({ getTaskFromServer: (...a: unknown[]) => mockRead(...a) }));
const mockCancel = jest.fn(async (..._a: unknown[]) => {});
jest.mock('../../src/services/notifications', () => ({ cancelTaskReminder: (...a: unknown[]) => mockCancel(...a) }));
jest.mock('../../src/services/datedTaskHandoff', () => ({ refreshDatedTaskHandoff: async () => {} }));

import DoneTaskScreen from '../../src/screens/DoneTaskScreen';
import { COPY } from '../../src/constants/copy';
import { onTaskListChanged } from '../../src/services/brushSignal';
import * as dialog from '../../src/services/dialog';
import { readSharedTask } from '../../src/services/sharedTasks';

const list = { a: { text: 'Milk', at: 1, painted: true }, b: { text: 'Eggs', at: 2, painted: true } };
const full = {
  id: 't', title: 'Weekly shop', poi: 'supermarket', done: true, list, category: 'errands',
  scheduledDate: '2027-01-04', time: '10:30', description: 'Blue pack',
};
beforeEach(() => {
  jest.clearAllMocks();
  mockTask = full;
  mockLeaveDone.mockResolvedValue(undefined);
  mockCategories.mockResolvedValue([{ id: 'mine', name: 'Garden', color: '#123456' }]);
  mockDelete.mockResolvedValue(undefined);
});
const open = async () => { render(<DoneTaskScreen />); await act(async () => {}); };

it('says everything the task had, with nothing to write in', async () => {
  await open();
  ['Weekly shop', 'Supermarket', 'Your shopping list', 'Errands', '4 January · 10:30', 'Blue pack'].forEach(words => {
    expect(screen.getByText(words)).toBeTruthy();
  });
  expect(screen.getAllByRole('checkbox').map(line => line.props.accessibilityState.checked)).toEqual([true, true]);
  expect(screen.queryByLabelText('Save changes')).toBeNull();
  expect(screen.queryByLabelText('Remove: Milk')).toBeNull();
  expect(screen.queryByLabelText('Anything else?')).toBeNull();
});

it('says only what a plain task has', async () => {
  mockTask = { id: 't', title: 'Coffee', poi: 'cafe', done: true };
  await open();
  expect(screen.getByText('Café')).toBeTruthy();
  expect(screen.queryAllByRole('checkbox')).toEqual([]);
  expect(screen.queryByText('Notes')).toBeNull();
  expect(screen.queryByText('Your shopping list')).toBeNull();
});

it('says the brand with the place, and a part of life of the user\'s own', async () => {
  mockTask = { id: 't', title: 'Train', poi: 'gym', poiBrand: 'Solinca', category: 'mine', done: true };
  await open();
  expect(screen.getByText(/ · Solinca$/)).toBeTruthy();
  expect(screen.getByText('Garden')).toBeTruthy();
});

it('a birthday has no place', async () => {
  mockTask = { id: 't', title: 'Ana', kind: 'birthday', category: 'personal', done: true };
  await open();
  expect(screen.getByText('Birthday')).toBeTruthy();
});

it('takes the paint off a thing, tells Today, and hands both lists over on leaving', async () => {
  const told = jest.fn();
  const off = onTaskListChanged(told);
  await open();
  fireEvent.press(screen.getByLabelText('Eggs'));
  const next = { ...list, b: { text: 'Eggs', at: 2, painted: false, paintedAt: expect.any(Number) } };
  expect(mockPaint).toHaveBeenCalledWith('u', 't', 'b', false);
  expect(mockChanged).toHaveBeenCalledWith('u', 't', list, next);
  expect(told).toHaveBeenCalledWith({ id: 't', list: next });
  expect(screen.getByLabelText('Eggs').props.accessibilityState.checked).toBe(false);
  expect(mockLeaveDone).not.toHaveBeenCalled();
  act(() => mockLeave());
  expect(mockLeaveDone).toHaveBeenCalledWith('u', 't', list, next);
  off();
});

it('says the task will wait again only while something that was painted is not', async () => {
  mockTask = { ...full, list: { ...list, c: { text: 'Rice', at: 3 } } };
  await open();
  const waits = () => screen.queryByText(COPY.taskList.waitsAgain);
  expect(waits()).toBeNull();
  fireEvent.press(screen.getByLabelText('Eggs'));
  expect(waits()).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Eggs'));
  expect(waits()).toBeNull();
});

it('a friend\'s change shows, and paint they took off is not this visit\'s', async () => {
  await open();
  fireEvent.press(screen.getByLabelText('Eggs'));
  const theirs = { a: { ...list.a, painted: false }, b: { ...list.b, painted: false }, c: { text: 'Rice', at: 3 } };
  mockRead.mockResolvedValue({ ...full, list: theirs });
  await act(async () => { await readSharedTask('u', 't'); });
  expect(screen.getByLabelText('Rice')).toBeTruthy();
  const opened = { a: theirs.a, b: list.b, c: theirs.c };
  expect(mockChanged).toHaveBeenLastCalledWith('u', 't', opened, theirs);
  expect(screen.getByText(COPY.taskList.waitsAgain)).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Eggs'));
  expect(screen.queryByText(COPY.taskList.waitsAgain)).toBeNull();
  act(() => mockLeave());
  expect(mockLeaveDone).toHaveBeenCalledWith('u', 't', opened, { ...theirs, b: { ...theirs.b, painted: true, paintedAt: expect.any(Number) } });
});

it('deletes only after asking', async () => {
  const ask = jest.spyOn(dialog, 'showDialog').mockImplementation(() => {});
  await open();
  fireEvent.press(screen.getByText('Delete task'));
  expect(mockDelete).not.toHaveBeenCalled();
  const { title, body, actions } = ask.mock.calls[0][0] as any;
  expect([title, body]).toEqual(['Delete this task?', 'Weekly shop']);
  const choose = (label: string) => act(async () => { await actions.find((a: any) => a.label === label).onPress?.(); });
  await choose('Cancel');
  expect(mockDelete).not.toHaveBeenCalled();
  expect(mockNav.goBack).not.toHaveBeenCalled();
  await choose('Delete');
  expect(mockDelete).toHaveBeenCalledWith('u', 't');
  expect(mockCancel).toHaveBeenCalledWith('t');
  expect(mockNav.goBack).toHaveBeenCalled();
});

it.each([[null, 1], [{ ...full, done: false }, 1], [full, 0]])('gone or waiting again from elsewhere: back to Today', async (found, times) => {
  mockRead.mockResolvedValue(found);
  await open();
  await act(async () => { await readSharedTask('u', 't'); });
  expect(mockNav.popToTop).toHaveBeenCalledTimes(times);
});
