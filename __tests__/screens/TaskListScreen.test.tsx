/** KAN-706 — the list in the shop. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { lightPalette } from '../../src/theme/tokens';

jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: mockPalette, language: 'en' }) }));
const mockPalette = lightPalette;
jest.mock('../../src/components/AppIcon', () => ({ ChevronLeftIcon: () => null, PlusIcon: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'u' } }) }));
const mockNav = { goBack: jest.fn(), navigate: jest.fn(), popToTop: jest.fn() };
const mockRoute = { params: { taskId: 't' } };
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNav,
  useRoute: () => mockRoute,
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));
const mockSaved = jest.fn();
const mockPaint = jest.fn();
const mockAddLines = jest.fn();
jest.mock('../../src/services/firestore', () => ({
  getSavedTask: (...a: unknown[]) => mockSaved(...a), getTask: jest.fn(),
  setLinePainted: (...a: unknown[]) => mockPaint(...a), addListLines: (...a: unknown[]) => mockAddLines(...a),
}));

import TaskListScreen from '../../src/screens/TaskListScreen';
import { onBrushAsked, onTasksChanged } from '../../src/services/brushSignal';

const task = {
  id: 't', title: 'Go to the supermarket', description: 'Blue pack', poi: 'supermarket', done: false,
  list: { a: { text: 'Milk', at: 1 }, b: { text: 'Eggs', at: 2, painted: true } },
};
const mockBrush = jest.fn();
let stop: () => void;
beforeEach(() => {
  jest.clearAllMocks();
  mockSaved.mockResolvedValue(task);
  mockBrush.mockResolvedValue(true);
  stop = onBrushAsked(mockBrush);
});
afterEach(() => stop());

const open = async () => { const view = render(<TaskListScreen />); await act(async () => {}); return view; };
const added = () => Object.values(mockAddLines.mock.calls.at(-1)[2]).map((l: any) => l.text);

it('says each thing and whether it is painted, with the notes under the title', async () => {
  await open();
  expect(screen.getByText('Blue pack')).toBeTruthy();
  expect(screen.getByLabelText('Milk').props.accessibilityState).toMatchObject({ checked: false });
  expect(screen.getByLabelText('Eggs').props.accessibilityState).toMatchObject({ checked: true });
});

it('paints a line, takes it back, keeps its place and tells Today', async () => {
  const told = jest.fn();
  const off = onTasksChanged(told);
  await open();
  fireEvent.press(screen.getByLabelText('Milk'));
  expect(mockPaint).toHaveBeenLastCalledWith('u', 't', 'a', true);
  expect(told).toHaveBeenLastCalledWith({ patch: { id: 't', list: expect.objectContaining({ a: expect.objectContaining({ painted: true }) }) } });
  expect(screen.getAllByRole('checkbox').map(line => line.props.accessibilityLabel)).toEqual(['Milk', 'Eggs']);
  fireEvent.press(screen.getByLabelText('Milk'));
  expect(mockPaint).toHaveBeenLastCalledWith('u', 't', 'a', false);
  expect(mockBrush).not.toHaveBeenCalled();
  off();
});

it('adds what was forgotten at the end', async () => {
  await open();
  fireEvent.changeText(screen.getByLabelText('Anything else?'), 'Rice');
  fireEvent(screen.getByLabelText('Anything else?'), 'submitEditing');
  expect(added()).toEqual(['Rice']);
  expect(screen.getAllByRole('checkbox').map(line => line.props.accessibilityLabel)).toEqual(['Milk', 'Eggs', 'Rice']);
});

it('"Brush it away" saves words still in the field, brushes through Today and goes back there', async () => {
  await open();
  fireEvent.changeText(screen.getByLabelText('Anything else?'), 'Rice');
  await act(async () => { fireEvent.press(screen.getByText('Brush it away')); });
  expect(added()).toEqual(['Rice']);
  expect(mockAddLines).toHaveBeenCalledTimes(1);
  expect(mockBrush).toHaveBeenCalledWith('t');
  expect(mockNav.popToTop).toHaveBeenCalled();
});

it('never loses words by leaving', async () => {
  const { unmount } = await open();
  fireEvent.changeText(screen.getByLabelText('Anything else?'), 'Rice');
  unmount();
  expect(added()).toEqual(['Rice']);
});

it('"Change" opens the full form; a task that is gone goes back to Today', async () => {
  await open();
  fireEvent.press(screen.getByText('Change'));
  expect(mockNav.navigate).toHaveBeenCalledWith('TaskForm', { uid: 'u', task });
  mockSaved.mockResolvedValue(null);
  await open();
  expect(mockNav.popToTop).toHaveBeenCalled();
});
