/**
 * KAN-414 — the Go out card body with its real hook (useGoOut).
 *
 * Covers:
 *   - renders DayCard in `making` (AC 11)
 *   - autocomplete at most once per 300 ms of typing (AC 10)
 *   - "Around when?" shown ahead, absent when already there, shown with no fix (AC 4, AC 14)
 *   - per-line answers: three, one, none, no answer; one lookup per place and
 *     per new type (AC 12)
 *   - bring along: own open served tasks only, nothing without a tick (AC 13)
 *   - keep: lines carry the day, ticked tasks attach, toast, close (AC 1, AC 5)
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { lightPalette } from '../../../src/theme/tokens';

const mockTheme = { palette: {} as typeof lightPalette, language: 'en' as const };
jest.mock('../../../src/theme', () => ({ useTheme: () => mockTheme }));
jest.mock('../../../src/components/AppIcon', () => ({
  ChevronRightIcon: () => null, CheckIcon: () => null, CloseIcon: () => null, PlusIcon: () => null,
}));
jest.mock('../../../src/components/MiniCalendar', () => () => null);
jest.mock('../../../src/services/takeMeThere', () => ({
  getPoiSearchLabel: (type: string) => ({ atm: 'ATM', florist: 'Florist', pharmacy: 'Pharmacy' } as Record<string, string>)[type] ?? type,
}));

jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'uid-1' } }),
}));
jest.mock('@react-native-firebase/auth', () => ({}));

const mockAutocomplete = jest.fn();
jest.mock('../../../src/services/maps', () => ({
  searchDestinationAutocomplete: (...args: unknown[]) => mockAutocomplete(...args),
}));

let mockCoords: { lat: number; lng: number } | null = null;
jest.mock('../../../src/services/proximity', () => ({
  getLastSearchCoords: () => mockCoords,
}));

const mockInfer = jest.fn();
jest.mock('../../../src/services/poiLlm', () => ({
  inferPoiForQuickAdd: (...args: unknown[]) => mockInfer(...args),
}));

const mockPoiAll = jest.fn();
jest.mock('../../../src/services/cloudflarePoiFunctions', () => ({
  cloudflarePoiAllProxy: (...args: unknown[]) => mockPoiAll(...args),
}));
jest.mock('../../../src/services/habitatCache');

const mockCreateOuting = jest.fn();
const mockEnsureCurrentDay = jest.fn();
jest.mock('../../../src/services/firestore', () => ({
  createOuting: (...args: unknown[]) => mockCreateOuting(...args),
  ensureCurrentDay: (...args: unknown[]) => mockEnsureCurrentDay(...args),
}));

const mockShowToast = jest.fn();
jest.mock('../../../src/store/toastStore', () => ({
  useToastStore: { getState: () => ({ showToast: mockShowToast }) },
}));

import GoOutSheetBody from '../../../src/components/day/GoOutSheetBody';
import { useGoOut } from '../../../src/hooks/useGoOut';
import { COPY } from '../../../src/constants/copy';
import { todayISO } from '../../../src/utils/date';

const LISBON = { lat: 38.7223, lng: -9.1393 };
const BELEM = { placeId: 'n-1', name: 'Belém', address: 'Lisboa', lat: 38.6971, lng: -9.2063 };
const NEAR = { placeId: 'n-2', name: 'Baixa', address: 'Lisboa', lat: 38.7300, lng: -9.1400 };

const onDone = jest.fn();
function Harness() {
  const goOut = useGoOut({ onDone, language: 'en' });
  return <GoOutSheetBody goOut={goOut} />;
}

function rows(n: number) { return Array.from({ length: n }, (_, i) => ({ id: `p${i}` })); }

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
}

async function choose(place: typeof BELEM) {
  mockAutocomplete.mockResolvedValue([place]);
  fireEvent.changeText(screen.getByTestId('go-out-place'), place.name);
  await act(async () => { jest.advanceTimersByTime(300); });
  await flush();
  fireEvent.press(screen.getByTestId('go-out-suggestion'));
  await flush();
}

async function addLine(title: string) {
  fireEvent.changeText(screen.getByTestId('go-out-line'), title);
  fireEvent.press(screen.getByTestId('go-out-add-line'));
  await flush();
  await flush();
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockTheme.palette = lightPalette;
  mockCoords = LISBON;
  mockEnsureCurrentDay.mockResolvedValue({ tasks: [] });
  mockPoiAll.mockResolvedValue({ results: {} });
  mockCreateOuting.mockResolvedValue('o-1');
  mockInfer.mockImplementation(async (title: string) => (
    /cash/i.test(title) ? 'atm' : /flower/i.test(title) ? 'florist' : /meds/i.test(title) ? 'pharmacy' : null
  ));
});

afterEach(() => {
  jest.useRealTimers();
});

describe('the card', () => {
  it('is DayCard in its making state, borderless (AC 11)', async () => {
    render(<Harness />);
    await flush();
    expect(screen.getByTestId('day-card')).toBeTruthy();
    expect(screen.getByText(COPY.goOut.title)).toBeTruthy();
  });
});

describe('the place field (AC 10)', () => {
  it('asks for suggestions at most once per 300 ms of typing', async () => {
    mockAutocomplete.mockResolvedValue([]);
    render(<Harness />);
    await flush();
    const field = screen.getByTestId('go-out-place');
    fireEvent.changeText(field, 'B');
    act(() => { jest.advanceTimersByTime(100); });
    fireEvent.changeText(field, 'Be');
    act(() => { jest.advanceTimersByTime(100); });
    fireEvent.changeText(field, 'Bel');
    act(() => { jest.advanceTimersByTime(299); });
    expect(mockAutocomplete).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(1); });
    expect(mockAutocomplete).toHaveBeenCalledTimes(1);
    expect(mockAutocomplete).toHaveBeenCalledWith('Bel');
  });
});

describe('ahead or already there (AC 4, AC 14)', () => {
  it('offers "Around when?" for a place elsewhere, with the ahead footer', async () => {
    render(<Harness />);
    await choose(BELEM);
    expect(screen.getByTestId('go-out-when')).toBeTruthy();
    expect(screen.getByText(COPY.newTaskSheet.timeQuestion)).toBeTruthy();
    expect(screen.getByText(COPY.goOut.footerAhead)).toBeTruthy();
  });

  it('drops "Around when?" when already there: today, the here footer', async () => {
    render(<Harness />);
    await choose(NEAR);
    expect(screen.queryByTestId('go-out-when')).toBeNull();
    expect(screen.queryByText(COPY.newTaskSheet.timeQuestion)).toBeNull();
    expect(screen.getByText(COPY.goOut.footerHere)).toBeTruthy();

    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    const outing = mockCreateOuting.mock.calls[0][1];
    expect(outing.date).toBe(todayISO());
    expect(outing).not.toHaveProperty('window');
  });

  it('treats no fix as planning ahead', async () => {
    mockCoords = null;
    render(<Harness />);
    await choose(NEAR);
    expect(screen.getByTestId('go-out-when')).toBeTruthy();
  });
});

describe('what the app knows under each line (AC 12)', () => {
  it('says three, one and none, and nothing without an answer', async () => {
    mockPoiAll
      .mockResolvedValueOnce({ results: { atm: rows(3) } })
      .mockResolvedValueOnce({ results: { pharmacy: rows(1) } })
      .mockResolvedValueOnce({ results: { florist: [] } })
      .mockRejectedValueOnce(new Error('offline'));
    render(<Harness />);
    await choose(BELEM);
    // No lines yet: nothing to ask.
    expect(mockPoiAll).not.toHaveBeenCalled();

    await addLine('Withdraw cash');
    expect(screen.getByText('I know three in Belém.')).toBeTruthy();
    await addLine('Pick up meds');
    expect(screen.getByText('I know one in Belém.')).toBeTruthy();
    await addLine('Buy flowers');
    expect(screen.getByText("I don't know a florist there yet.")).toBeTruthy();
    expect(mockPoiAll).toHaveBeenCalledTimes(3);
  });

  it('renders nothing when the lookup fails', async () => {
    mockPoiAll.mockRejectedValue(new Error('offline'));
    render(<Harness />);
    await choose(BELEM);
    await addLine('Withdraw cash');
    expect(screen.getByText('Withdraw cash')).toBeTruthy();
    expect(screen.queryByText(/I know|I don't know/)).toBeNull();
  });

  it('asks once per new type, never again for one it already asked', async () => {
    mockPoiAll.mockResolvedValue({ results: { atm: rows(2) } });
    render(<Harness />);
    await choose(BELEM);
    await addLine('Withdraw cash');
    await addLine('More cash');
    expect(mockPoiAll).toHaveBeenCalledTimes(1);
  });

  it('asks once when the place is set, for every kind already on the card', async () => {
    mockPoiAll.mockResolvedValue({ results: {} });
    render(<Harness />);
    await choose(BELEM);
    await addLine('Withdraw cash');
    await addLine('Buy flowers');
    mockPoiAll.mockClear();
    // Choose another place: one lookup for both kinds.
    await choose(NEAR);
    expect(mockPoiAll).toHaveBeenCalledTimes(1);
    expect(mockPoiAll.mock.calls[0][3].map((r: { key: string }) => r.key)).toEqual(['atm', 'florist']);
  });
});

describe('bring along (AC 13)', () => {
  const open = [
    { id: 'cash', title: 'Get cash', category: 'errands', done: false, poi: 'atm', createdAt: {} },
    { id: 'meds', title: 'Meds', category: 'health', done: false, poi: 'pharmacy', createdAt: {} },
    { id: 'taken', title: 'Cash for Sintra', category: 'errands', done: false, poi: 'atm', outingId: 'o-9', createdAt: {} },
  ];

  it('offers only own open tasks the place serves, and attaches only ticked ones', async () => {
    mockEnsureCurrentDay.mockResolvedValue({ tasks: open });
    mockPoiAll.mockResolvedValue({ results: { atm: rows(2), pharmacy: [] } });
    render(<Harness />);
    await choose(BELEM);

    expect(screen.getByText(COPY.goOut.bringAlong(1))).toBeTruthy();
    fireEvent.press(screen.getByTestId('go-out-bring-along'));
    expect(screen.getByTestId('go-out-tick-cash')).toBeTruthy();
    expect(screen.queryByTestId('go-out-tick-meds')).toBeNull();
    expect(screen.queryByTestId('go-out-tick-taken')).toBeNull();

    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    expect(mockCreateOuting.mock.calls[0][3]).toEqual([]);
  });

  it('attaches a ticked task', async () => {
    mockEnsureCurrentDay.mockResolvedValue({ tasks: open });
    mockPoiAll.mockResolvedValue({ results: { atm: rows(2), pharmacy: [] } });
    render(<Harness />);
    await choose(BELEM);
    fireEvent.press(screen.getByTestId('go-out-bring-along'));
    fireEvent.press(screen.getByTestId('go-out-tick-cash'));
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    expect(mockCreateOuting.mock.calls[0][3]).toEqual(['cash']);
  });
});

describe('keep this day (AC 1, AC 5)', () => {
  it('saves the day with its lines, shows the toast and closes', async () => {
    render(<Harness />);
    await choose(BELEM);
    fireEvent.press(screen.getByText(COPY.goOut.windowAfternoon));
    await addLine('Withdraw cash');
    await addLine('Say hello');

    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();

    const [uid, outing, lines, attach] = mockCreateOuting.mock.calls[0];
    expect(uid).toBe('uid-1');
    expect(outing).toEqual({
      destination: 'Belém', centerLat: BELEM.lat, centerLng: BELEM.lng, date: todayISO(), window: 'afternoon',
    });
    expect(lines).toEqual([
      { title: 'Withdraw cash', category: 'personal', poi: 'atm' },
      { title: 'Say hello', category: 'personal' },
    ]);
    expect(attach).toEqual([]);
    const weekday = new Date(`${todayISO()}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' });
    expect(mockShowToast).toHaveBeenCalledWith(COPY.goOut.keptToast('Belém', weekday));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('keeps the sheet open when saving fails', async () => {
    mockCreateOuting.mockRejectedValue(new Error('denied'));
    render(<Harness />);
    await choose(BELEM);
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    expect(onDone).not.toHaveBeenCalled();
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  it('shows no action before a place is chosen', async () => {
    render(<Harness />);
    await flush();
    expect(screen.queryByTestId('go-out-keep')).toBeNull();
  });
});
