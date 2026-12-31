/** KAN-706 — the list in the shop. */
import React from 'react';
import { AccessibilityInfo, Keyboard, Platform } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { lightPalette } from '../../src/theme/tokens';

jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: mockPalette, language: 'en' }) }));
const mockPalette = lightPalette;
jest.mock('../../src/components/AppIcon', () => ({ ChevronLeftIcon: () => null, CloseIcon: () => null, PlusIcon: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'u' } }) }));
let mockLeave: () => void = () => {};
const mockNav = {
  goBack: jest.fn(), navigate: jest.fn(), popToTop: jest.fn(), isFocused: () => true,
  addListener: (_event: string, listener: () => void) => { mockLeave = listener; return () => {}; },
};
const mockLeaveList = jest.fn();
const mockListChanged = jest.fn();
jest.mock('../../src/services/leaveList', () => ({
  leaveList: (...a: unknown[]) => mockLeaveList(...a), listChanged: (...a: unknown[]) => mockListChanged(...a),
}));
jest.mock('../../src/services/listRest', () => ({ unsayKept: jest.fn() }));
const mockRoute = { params: { taskId: 't' } };
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNav,
  useRoute: () => mockRoute,
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));
const mockSaved = jest.fn();
const mockPaint = jest.fn();
const mockAddLines = jest.fn();
const mockEditLines = jest.fn();
jest.mock('../../src/services/firestore', () => ({
  getSavedTask: (...a: unknown[]) => mockSaved(...a), getTask: jest.fn(),
  setLinePainted: (...a: unknown[]) => mockPaint(...a), addListLines: (...a: unknown[]) => mockAddLines(...a),
  editListLines: (...a: unknown[]) => mockEditLines(...a),
}));

const mockAsk = jest.fn();
const mockRead = jest.fn();
jest.mock('../../src/services/friends', () => ({ change: (...a: unknown[]) => mockAsk(...a), friendsErrorMessage: () => 'refused', isListFull: (err: any) => !!err?.details?.listFull }));
jest.mock('../../src/services/firestore/tasks', () => ({ getTaskFromServer: (...a: unknown[]) => mockRead(...a) }));
let mockOnline = true;
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true, default: {}, useNetInfo: () => ({ isConnected: mockOnline, isInternetReachable: mockOnline }),
}));

import TaskListScreen from '../../src/screens/TaskListScreen';
import { onTaskListChanged } from '../../src/services/brushSignal';
import { COPY } from '../../src/constants/copy';
import { useToastStore } from '../../src/store/toastStore';
import { isListOpen, readSharedTask } from '../../src/services/sharedTasks';

const task = {
  id: 't', title: 'Go to the supermarket', description: 'Blue pack', poi: 'supermarket', done: false,
  list: { a: { text: 'Milk', at: 1 }, b: { text: 'Eggs', at: 2, painted: true } },
};
beforeEach(() => {
  jest.clearAllMocks();
  mockSaved.mockResolvedValue(task);
  mockLeaveList.mockResolvedValue(undefined);
});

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
  const off = onTaskListChanged(told);
  await open();
  fireEvent.press(screen.getByLabelText('Milk'));
  expect(mockPaint).toHaveBeenLastCalledWith('u', 't', 'a', true);
  expect(told).toHaveBeenLastCalledWith({ id: 't', list: expect.objectContaining({ a: expect.objectContaining({ painted: true }) }) });
  expect(screen.getAllByRole('checkbox').map(line => line.props.accessibilityLabel)).toEqual(['Milk', 'Eggs']);
  fireEvent.press(screen.getByLabelText('Milk'));
  expect(mockPaint).toHaveBeenLastCalledWith('u', 't', 'a', false);
  expect(mockLeaveList).not.toHaveBeenCalled();
  off();
});

it('adds what was forgotten at the end', async () => {
  await open();
  fireEvent.changeText(screen.getByLabelText('Anything else?'), 'Rice');
  fireEvent(screen.getByLabelText('Anything else?'), 'submitEditing');
  expect(added()).toEqual(['Rice']);
  expect(screen.getAllByRole('checkbox').map(line => line.props.accessibilityLabel)).toEqual(['Milk', 'Eggs', 'Rice']);
});

it('painting the last thing stays on the screen; leaving hands over the list as found and as left', async () => {
  await open();
  fireEvent.press(screen.getByLabelText('Milk'));
  expect(mockNav.goBack).not.toHaveBeenCalled();
  expect(mockNav.popToTop).not.toHaveBeenCalled();
  expect(mockLeaveList).not.toHaveBeenCalled();
  act(() => mockLeave());
  expect(mockLeaveList).toHaveBeenCalledTimes(1);
  expect(mockLeaveList).toHaveBeenCalledWith('u', 't', task.list, { ...task.list, a: { text: 'Milk', at: 1, painted: true, paintedAt: expect.any(Number) } });
});

it('words still in the field are a thing too when leaving', async () => {
  await open();
  fireEvent.changeText(screen.getByLabelText('Anything else?'), 'Rice');
  act(() => mockLeave());
  expect(added()).toEqual(['Rice']);
  expect(Object.values(mockLeaveList.mock.calls[0][3]).map((l: any) => l.text)).toEqual(['Milk', 'Eggs', 'Rice']);
});

it('has no button to end the task; "More details" opens the form and ends nothing', async () => {
  await open();
  expect(screen.queryByText('Brush it away')).toBeNull();
  expect(screen.queryByText('Change')).toBeNull();
  fireEvent.press(screen.getByText('More details'));
  expect(mockNav.navigate).toHaveBeenCalledWith('TaskForm', { uid: 'u', task });
  expect(mockLeaveList).not.toHaveBeenCalled();
});

it('goes back to Today when the task is gone', async () => {
  mockSaved.mockResolvedValue(null);
  await open();
  expect(mockNav.popToTop).toHaveBeenCalled();
  act(() => mockLeave());
  expect(mockLeaveList).not.toHaveBeenCalled();
});

it('a task saved for a place with no list goes back to Today, and leaves nothing behind', async () => {
  const { rerender } = await open();
  fireEvent.press(screen.getByLabelText('Milk'));
  fireEvent.changeText(screen.getByLabelText('Anything else?'), 'Rice');
  mockSaved.mockResolvedValue({ ...task, id: 't', poi: 'cafe', list: undefined });
  mockRoute.params = { taskId: 't2' }; // read again, as on every return
  rerender(<TaskListScreen />);
  await act(async () => {});
  expect(mockNav.popToTop).toHaveBeenCalled();
  act(() => mockLeave());
  expect(mockAddLines).not.toHaveBeenCalled();
  expect(mockLeaveList.mock.calls[0][3]).toBeUndefined();
  mockRoute.params = { taskId: 't' };
});

describe('painting a line, as a to-do on Today', () => {
  const lay = () => {
    const layout = (x: number, width: number) => ({ nativeEvent: { layout: { x, y: 0, width, height: 58 } } });
    fireEvent(screen.getByTestId('list-line-a'), 'layout', layout(0, 300));
    fireEvent(screen.getByLabelText('Milk'), 'layout', layout(0, 300));
  };
  const swipe = (by: number) => act(() => {
    fireGestureHandler(getByGestureTestId('brush-swipe-a'), [
      { state: State.BEGAN, x: 20 }, { state: State.ACTIVE, x: 40 }, { state: State.ACTIVE, x: 20 + by }, { state: State.END, x: 20 + by },
    ]);
  });

  it('a swipe across it paints it once', async () => {
    await open();
    lay();
    swipe(200);
    expect(mockPaint.mock.calls).toEqual([['u', 't', 'a', true]]);
    expect(screen.getByLabelText('Milk').props.accessibilityState).toMatchObject({ checked: true });
  });

  it('let go too early, nothing is painted', async () => {
    await open();
    lay();
    swipe(60);
    expect(mockPaint).not.toHaveBeenCalled();
  });

  it('a line already painted does not animate when the screen opens, nor swipe', async () => {
    await open();
    expect(screen.queryByTestId('brush-wash')).toBeNull();
    expect(screen.getAllByTestId('list-line-stroke')).toHaveLength(1);
    expect(getByGestureTestId('brush-swipe-b').config.enabled).toBe(false);
  });
});

it('writes nothing while the next task is still loading', async () => {
  const { rerender } = await open();
  mockSaved.mockReturnValue(new Promise(() => {}));
  mockRoute.params = { taskId: 'next' };
  rerender(<TaskListScreen />);
  fireEvent.press(screen.getByLabelText('Milk'));
  fireEvent.changeText(screen.getByLabelText('Anything else?'), 'Rice');
  fireEvent(screen.getByLabelText('Anything else?'), 'submitEditing');
  expect(mockPaint).not.toHaveBeenCalled();
  expect(mockAddLines).not.toHaveBeenCalled();
  mockRoute.params = { taskId: 't' };
});

it('lifts the field by what the keyboard covers on Android, and by nothing when the window made room', async () => {
  const os = Platform.OS;
  Platform.OS = 'android';
  const on: Record<string, (e?: unknown) => void> = {};
  const spy = jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, fn: () => void) => { on[name] = fn; return { remove: jest.fn() }; }) as never);
  await open();
  const pad = () => [screen.getByTestId('task-list').props.style].flat(3).reduce((all: object, one: object) => ({ ...all, ...one }), {}).paddingBottom;
  await act(async () => { fireEvent(screen.getByTestId('task-list'), 'layout', { persist: () => {}, nativeEvent: { layout: { height: 800 } } }); });
  act(() => on.keyboardDidShow({ endCoordinates: { screenY: 500 } }));
  expect(pad()).toBe(300);
  act(() => on.keyboardDidHide());
  await act(async () => { fireEvent(screen.getByTestId('task-list'), 'layout', { persist: () => {}, nativeEvent: { layout: { height: 500 } } }); });
  act(() => on.keyboardDidShow({ endCoordinates: { screenY: 500 } }));
  expect(pad()).toBe(0);
  spy.mockRestore();
  Platform.OS = os;
});

// KAN-712
describe('taking one thing out', () => {
  const rows = () => screen.getAllByTestId(/^list-(line|out)-(?!stroke)/).map(row => row.props.testID);
  let clock = 0;
  const later = () => { clock += 1_000; };
  beforeEach(() => { clock = 1_800_000_000_000; jest.spyOn(Date, 'now').mockImplementation(() => clock); });
  afterEach(() => { jest.mocked(Date.now).mockRestore(); });
  const takeOut = (thing: string) => { fireEvent.press(screen.getByLabelText(`Remove: ${thing}`)); later(); };
  const three = { ...task, list: { ...task.list, c: { text: 'Rice', at: 3 } } };

  it('goes at once, paints nothing, tells Today, and can be put back where it was', async () => {
    const told = jest.fn();
    const off = onTaskListChanged(told);
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
    await open();
    takeOut('Milk');
    expect(mockEditLines.mock.calls).toEqual([['u', 't', { a: task.list.a }, {}]]);
    expect(told).toHaveBeenLastCalledWith({ id: 't', list: { b: task.list.b } });
    expect(rows()).toEqual(['list-out-a', 'list-line-b']);
    expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus');
    expect(mockPaint).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Put it back: Milk'));
    expect(mockAddLines.mock.calls).toEqual([['u', 't', { a: task.list.a }]]);
    expect(told).toHaveBeenLastCalledWith({ id: 't', list: task.list });
    expect(rows()).toEqual(['list-line-a', 'list-line-b']);
    off();
    focus.mockRestore();
  });

  it('a painted one has no x, until its paint is taken off', async () => {
    await open();
    expect(screen.queryByLabelText('Remove: Eggs')).toBeNull();
    fireEvent.press(screen.getByLabelText('Eggs'));
    expect(screen.getByLabelText('Remove: Eggs')).toBeTruthy();
  });

  it('a double tap takes out one thing and does not put it back', async () => {
    await open();
    fireEvent.press(screen.getByLabelText('Remove: Milk'));
    fireEvent.press(screen.getByLabelText('Put it back: Milk'));
    expect(mockAddLines).not.toHaveBeenCalled();
    expect(rows()).toEqual(['list-out-a', 'list-line-b']);
  });

  it('only the last one keeps its place', async () => {
    mockSaved.mockResolvedValue(three);
    await open();
    takeOut('Milk');
    takeOut('Rice');
    expect(rows()).toEqual(['list-line-b', 'list-out-c']);
  });

  it('the last thing on the list: the screen stays, and leaving hands over an empty list', async () => {
    mockSaved.mockResolvedValue({ ...task, list: { a: task.list.a } });
    await open();
    takeOut('Milk');
    expect(mockNav.popToTop).not.toHaveBeenCalled();
    expect(screen.getByLabelText(COPY.taskList.first)).toBeTruthy();
    act(() => mockLeave());
    expect(mockLeaveList).toHaveBeenCalledWith('u', 't', { a: task.list.a }, {});
  });

  it('the only one not painted: leaving hands over a list with everything painted', async () => {
    await open();
    takeOut('Milk');
    act(() => mockLeave());
    expect(mockLeaveList).toHaveBeenCalledWith('u', 't', task.list, { b: task.list.b });
  });

  describe('on a shared list', () => {
    const shared = { ...three, sharedFrom: { uid: 'ana', taskId: 't0' } };
    const without = { ...shared, list: { b: task.list.b, c: three.list.c } };
    beforeEach(() => {
      mockOnline = true;
      mockSaved.mockResolvedValue(shared);
      mockRead.mockResolvedValue(without);
      mockAsk.mockReset().mockResolvedValue({});
    });
    afterEach(() => { mockOnline = true; });

    it('goes once the server has it, and is put back there too, with no alert for the friend', async () => {
      let answer!: () => void;
      mockAsk.mockReturnValueOnce(new Promise<object>(resolve => { answer = () => resolve({}); }));
      await open();
      takeOut('Milk');
      expect(mockAsk).toHaveBeenLastCalledWith('changeList', expect.objectContaining({ remove: ['a'] }), expect.anything());
      expect(rows()).toEqual(['list-line-a', 'list-line-b', 'list-line-c']);
      fireEvent.press(screen.getByLabelText('Milk'));
      expect(mockPaint).not.toHaveBeenCalled();
      await act(async () => { answer(); });
      expect(rows()).toEqual(['list-out-a', 'list-line-b', 'list-line-c']);
      later();
      mockRead.mockResolvedValue(shared);
      await act(async () => { fireEvent.press(screen.getByLabelText('Put it back: Milk')); });
      expect(mockAsk).toHaveBeenLastCalledWith('changeList', expect.objectContaining({ add: { a: task.list.a }, back: true }), expect.anything());
      expect(rows()).toEqual(['list-line-a', 'list-line-b', 'list-line-c']);
      expect(mockEditLines).not.toHaveBeenCalled();
      expect(mockAddLines).not.toHaveBeenCalled();
    });

    it('with no connection there is no x, and the screen says why', async () => {
      mockOnline = false;
      await open();
      expect(screen.queryByLabelText(/^Remove/)).toBeNull();
      expect(screen.getByText(COPY.taskList.needsConnection)).toBeTruthy();
    });

    it('one the server never got stays, and the screen says why', async () => {
      mockAsk.mockRejectedValue(Object.assign(new Error('x'), { code: 'functions/unavailable' }));
      await open();
      await act(async () => { takeOut('Milk'); });
      expect(rows()).toEqual(['list-line-a', 'list-line-b', 'list-line-c']);
      expect(screen.getByText(COPY.taskList.needsConnection)).toBeTruthy();
    });

    it('left before the server answers: it is not among what is left', async () => {
      let answer!: () => void;
      mockAsk.mockReturnValueOnce(new Promise<object>(resolve => { answer = () => resolve({}); }));
      await open();
      takeOut('Milk');
      act(() => mockLeave());
      expect(mockLeaveList).not.toHaveBeenCalled();
      await act(async () => { answer(); });
      expect(mockLeaveList).toHaveBeenCalledTimes(1);
      expect(Object.keys(mockLeaveList.mock.calls[0][3])).toEqual(['b', 'c']);
    });

    it('filled by the friend meanwhile: there is no room to put it back, and it says so', async () => {
      await open();
      await act(async () => { takeOut('Milk'); });
      const full = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`n${i}`, { text: `Thing ${i}`, at: 10 + i }]));
      mockRead.mockResolvedValue({ ...shared, list: full });
      await act(() => readSharedTask('u', 't'));
      mockAsk.mockClear();
      fireEvent.press(screen.getByLabelText('Put it back: Milk'));
      expect(mockAsk).not.toHaveBeenCalled();
      expect(screen.getByText(COPY.taskList.sharedFull)).toBeTruthy();
    });
  });
});

// KAN-711
describe('shared with a friend', () => {
  const NEEDS = 'I need a connection to change a shared list.';
  const shared = { ...task, sharedFrom: { uid: 'ana', taskId: 't0' } };
  const field = () => screen.queryByLabelText('Anything else?');
  const say = (text: string) => {
    fireEvent.changeText(field()!, text);
    fireEvent(field()!, 'submitEditing');
  };
  const sent = (call = -1) => (mockAsk.mock.calls.at(call)![1] as any).add as Record<string, { text: string }>;
  const things = () => screen.getAllByRole('checkbox').map(line => line.props.accessibilityLabel);
  /** The server puts what it was asked on the list, and the phone reads it. */
  const serve = () => mockAsk.mockImplementation(async (_: string, { add }: any) => {
    mockRead.mockResolvedValue({ ...shared, list: { ...shared.list, ...add } });
    return {};
  });
  beforeEach(() => {
    mockOnline = true;
    mockSaved.mockResolvedValue(shared);
    mockRead.mockResolvedValue(shared);
    serve();
  });

  it('a thing shows once the server has it; until then its words stay in the field', async () => {
    let answer!: () => void;
    mockAsk.mockReturnValue(new Promise<object>(resolve => { answer = () => resolve({}); }));
    await open();
    say('Rice');
    expect(things()).toEqual(['Milk', 'Eggs']);
    expect(field()!.props.value).toBe('Rice');
    mockRead.mockResolvedValue({ ...shared, list: { ...shared.list, ...sent() } });
    await act(async () => { answer(); });
    expect(things()).toEqual(['Milk', 'Eggs', 'Rice']);
    expect(field()!.props.value).toBe('');
    expect(mockAddLines).not.toHaveBeenCalled();
  });

  it('offline the line takes the place of the field, and things still paint', async () => {
    mockOnline = false;
    await open();
    expect(screen.getByText(NEEDS)).toBeTruthy();
    expect(field()).toBeNull();
    fireEvent.press(screen.getByLabelText('Milk'));
    expect(mockPaint).toHaveBeenCalledWith('u', 't', 'a', true);
  });

  it('a list of one\'s own changes offline as always', async () => {
    mockOnline = false;
    mockSaved.mockResolvedValue({ ...task, sharedWith: { uid: 'ana', state: 'waiting' } });
    await open();
    say('Rice');
    expect(added()).toEqual(['Rice']);
    expect(screen.queryByText(NEEDS)).toBeNull();
  });

  it('a change that fails keeps the words, and sending them again is the same thing', async () => {
    mockAsk.mockRejectedValue(Object.assign(new Error('x'), { code: 'functions/unavailable' }));
    await open();
    say('Rice');
    await act(async () => {});
    expect(screen.getByText(NEEDS)).toBeTruthy();
    expect(field()!.props.value).toBe('Rice');
    const first = sent();
    const { changeId } = mockAsk.mock.calls.at(-1)![1] as any;
    expect(changeId).toEqual(expect.any(String));
    serve();
    await act(async () => { fireEvent(field()!, 'submitEditing'); });
    expect(sent()).toEqual(first);
    expect((mockAsk.mock.calls.at(-1)![1] as any).changeId).toBe(changeId);
    expect(screen.queryByText(NEEDS)).toBeNull();
    expect(things()).toEqual(['Milk', 'Eggs', 'Rice']);
  });

  it('a friend\'s change shows in place, with what is being written kept', async () => {
    await open();
    fireEvent.changeText(field()!, 'Ric');
    mockRead.mockResolvedValue({ ...shared, list: { a: { ...shared.list.a, painted: true }, c: { text: 'Butter', at: 9 } } });
    await act(() => readSharedTask('u', 't'));
    expect(things()).toEqual(['Milk', 'Butter']);
    expect(screen.getByLabelText('Milk').props.accessibilityState).toMatchObject({ checked: true });
    expect(field()!.props.value).toBe('Ric');
    // The friend's paint is not this visit's.
    fireEvent.changeText(field()!, '');
    act(() => mockLeave());
    expect(mockLeaveList.mock.calls[0][2]).toMatchObject({ a: { painted: true }, c: { text: 'Butter' } });
  });

  it('goes back to Today when the friend finished it', async () => {
    await open();
    mockRead.mockResolvedValue(null);
    await act(() => readSharedTask('u', 't'));
    expect(mockNav.popToTop).toHaveBeenCalled();
  });

  it.each([['it can read that', () => mockRead.mockResolvedValue(null)], ['it can\'t', () => mockRead.mockRejectedValue(new Error('x'))]])(
    'gone before the words got there: says so and goes back to Today, when %s', async (_, reads) => {
      mockAsk.mockResolvedValue({ gone: true });
      reads();
      await open();
      say('Rice');
      await act(async () => {});
      expect(useToastStore.getState().message).toBe("That one isn't waiting anymore.");
      expect(mockNav.popToTop).toHaveBeenCalled();
      expect(screen.queryByLabelText('Rice')).toBeNull();
    });

  it('left with words in the field: sent first, then the visit ends', async () => {
    await open();
    fireEvent.changeText(field()!, 'Rice');
    await act(async () => mockLeave());
    expect(Object.values(sent()).map(line => line.text)).toEqual(['Rice']);
    expect(Object.values(mockLeaveList.mock.calls[0][3]).map((l: any) => l.text)).toEqual(['Milk', 'Eggs', 'Rice']);
  });

  it('no room for one more: says so and keeps the words; leaving with them says so too', async () => {
    mockAsk.mockRejectedValue(Object.assign(new Error('list_full'), { details: { listFull: true } }));
    const view = await open();
    say('Rice');
    await act(async () => {});
    expect(screen.getByText('refused')).toBeTruthy();
    expect(field()!.props.value).toBe('Rice');
    view.unmount();
    await open();
    fireEvent.changeText(field()!, 'Rice');
    await act(async () => mockLeave());
    expect(useToastStore.getState().message).toBe(COPY.taskList.sharedFull);
    expect(mockLeaveList.mock.calls.at(-1)[3]).toEqual(shared.list);
  });

  describe('at 20 things', () => {
    const FULL = COPY.taskList.sharedFull;
    const many = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`n${i}`, { text: `Thing ${i}`, at: i }]));

    it.each([['accepted', shared], ['still waiting for the friend', { ...task, sharedWith: { uid: 'ana', state: 'waiting' } }]])(
      'adding is not offered, %s, and things still paint', async (_, held) => {
        mockSaved.mockResolvedValue({ ...held, list: many(20) });
        await open();
        expect(screen.getByText(FULL)).toBeTruthy();
        expect(field()).toBeNull();
        fireEvent.press(screen.getByLabelText('Thing 3'));
        expect(mockPaint).toHaveBeenCalledWith('u', 't', 'n3', true);
      });

    it('one of one\'s own has no end', async () => {
      mockSaved.mockResolvedValue({ ...task, list: many(25) });
      await open();
      say('Rice');
      expect(added()).toEqual(['Rice']);
    });

    it('a paste with no room for all of it is not taken, and nothing is asked of the server', async () => {
      mockSaved.mockResolvedValue({ ...shared, list: many(18) });
      await open();
      fireEvent.changeText(field()!, 'Rice, salt, tea');
      expect(screen.getByText(FULL)).toBeTruthy();
      expect(field()!.props.value).toBe('');
      expect(mockAsk).not.toHaveBeenCalled();
      expect(things()).toHaveLength(18);
    });

    it('offered again once the friend takes something out', async () => {
      mockSaved.mockResolvedValue({ ...shared, list: many(20) });
      await open();
      mockRead.mockResolvedValue({ ...shared, list: many(19) });
      await act(() => readSharedTask('u', 't'));
      expect(screen.queryByText(FULL)).toBeNull();
      expect(field()).toBeTruthy();
    });

    it('filled by the friend while words were being written: they stay, and leaving says so', async () => {
      mockSaved.mockResolvedValue({ ...shared, list: many(19) });
      await open();
      fireEvent.changeText(field()!, 'Rice');
      mockRead.mockResolvedValue({ ...shared, list: many(20) });
      await act(() => readSharedTask('u', 't'));
      expect(field()!.props.value).toBe('Rice');
      await act(async () => mockLeave());
      expect(mockAsk).not.toHaveBeenCalled();
      expect(useToastStore.getState().message).toBe(FULL);
      expect(mockLeaveList).toHaveBeenCalledTimes(1);
    });
  });

  it('left offline with words in the field: not added, and all painted still ends the task', async () => {
    const view = await open();
    fireEvent.changeText(field()!, 'Rice');
    fireEvent.press(screen.getByLabelText('Milk'));
    mockOnline = false;
    view.rerender(<TaskListScreen />);
    expect(field()!.props.value).toBe('Rice');
    await act(async () => mockLeave());
    expect(mockAsk).not.toHaveBeenCalled();
    expect(Object.values(mockLeaveList.mock.calls[0][3]).map((l: any) => [l.text, l.painted])).toEqual([['Milk', true], ['Eggs', true]]);
  });

  it('says which list is on screen, for its alert to stay quiet', async () => {
    const view = await open();
    expect(isListOpen('t')).toBe(true);
    view.unmount();
    expect(isListOpen('t')).toBe(false);
  });
});
