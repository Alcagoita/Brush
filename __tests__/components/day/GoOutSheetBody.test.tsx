/**
 * KAN-414 — the Go out card body with its real hook (useGoOut).
 *
 * Covers:
 *   - renders DayCard in `making` (AC 11)
 *   - autocomplete only on submit (AC 10)
 *   - "Around when?" shown ahead, absent when already there, shown with no fix (AC 4, AC 14)
 *   - per-line answers: three, one, none, no answer; one lookup per place and
 *     per new type (AC 12)
 *   - bring along: own open served tasks only, nothing without a tick (AC 13)
 *   - keep: lines carry the day, ticked tasks attach, toast, close (AC 1, AC 5)
 *   - KAN-626: a new day out offline says it needs a connection
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { lightPalette } from '../../../src/theme/tokens';

const mockTheme = { palette: {} as typeof lightPalette, language: 'en' as const };
jest.mock('../../../src/theme', () => ({ useTheme: () => mockTheme }));
// Reanimated's Jest mock leaves the field at its initial opacity of zero.
jest.mock('../../../src/components/day/FadeIn', () => require('react-native').View);
jest.mock('../../../src/components/AppIcon', () => ({
  ChevronRightIcon: () => null, CheckIcon: () => null, CloseIcon: () => null, PlusIcon: () => null,
  PinIcon: () => null, AreaIcon: () => null, PoiIcon: () => null,
}));
let mockPickDays = 2;
jest.mock('../../../src/components/MiniCalendar', () => {
  const { createElement } = require('react');
  const { Pressable } = require('react-native');
  // One tap picks the day `mockPickDays` ahead (two by default).
  return (props: { onChange: (iso: string) => void }) => createElement(Pressable, {
    testID: 'mini-calendar-pick',
    onPress: () => {
      const d = new Date(); d.setDate(d.getDate() + mockPickDays);
      props.onChange(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    },
  });
});
jest.mock('../../../src/services/poiTypeCache', () => ({
  localPoiLabel: (type: string) => ({ atm: 'ATM', florist: 'Florist', pharmacy: 'Pharmacy' } as Record<string, string>)[type] ?? type,
}));

jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'uid-1' } }),
}));
jest.mock('@react-native-firebase/auth', () => ({}));

// KAN-626: the connection the tab sees; a re-render reads it again.
let mockNet: { isConnected: boolean | null; isInternetReachable: boolean | null } = { isConnected: true, isInternetReachable: true };
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: async () => mockNet, addEventListener: () => () => {} },
  useNetInfo: () => mockNet,
}));

const mockAutocomplete = jest.fn();
jest.mock('../../../src/services/maps', () => ({
  searchDestinationAutocomplete: (...args: unknown[]) => mockAutocomplete(...args),
}));

let mockCoords: { lat: number; lng: number } | null = null;
jest.mock('../../../src/services/proximity', () => ({
  getLastSearchCoords: () => mockCoords,
}));

const mockPoiAll = jest.fn();
const mockAreas = jest.fn();
const mockLogTap = jest.fn();
jest.mock('../../../src/services/analytics', () => ({ logTap: (...args: unknown[]) => mockLogTap(...args) }));
jest.mock('../../../src/services/cloudflarePoiFunctions', () => ({
  cloudflarePoiAllProxy: (...args: unknown[]) => mockPoiAll(...args),
  cloudflarePoiAreasProxy: (...args: unknown[]) => mockAreas(...args),
}));
jest.mock('../../../src/services/habitatCache');
const mockLearnDayArea = jest.fn();
const mockMoveDayAreaExpiry = jest.fn();
jest.mock('../../../src/services/dayArea', () => ({
  learnDayArea: (...args: unknown[]) => mockLearnDayArea(...args),
  moveDayAreaExpiry: (...args: unknown[]) => mockMoveDayAreaExpiry(...args),
}));

const mockCreateOuting = jest.fn();
const mockEnsureCurrentDay = jest.fn();
const mockGetOuting = jest.fn();
const mockGetOutingTasks = jest.fn();
const mockUpdateOuting = jest.fn();
const mockGetOutings = jest.fn();
jest.mock('../../../src/services/firestore', () => ({
  getOutings: (...args: unknown[]) => mockGetOutings(...args),
  // KAN-581: Keep's check reads the phone's copy; one list serves both here.
  getSavedOutings: (...args: unknown[]) => mockGetOutings(...args),
  createOuting: (...args: unknown[]) => mockCreateOuting(...args),
  ensureCurrentDay: (...args: unknown[]) => mockEnsureCurrentDay(...args),
  getOuting: (...args: unknown[]) => mockGetOuting(...args),
  getOutingTasks: (...args: unknown[]) => mockGetOutingTasks(...args),
  updateOuting: (...args: unknown[]) => mockUpdateOuting(...args),
}));

const mockEnsurePermission = jest.fn();
const mockScheduleMorning = jest.fn();
const mockCancelMorning = jest.fn();
jest.mock('../../../src/services/notifications', () => ({
  ensureNotificationPermission: (...args: unknown[]) => mockEnsurePermission(...args),
  scheduleDayMorning: (...args: unknown[]) => mockScheduleMorning(...args),
  cancelDayMorning: (...args: unknown[]) => mockCancelMorning(...args),
}));

const mockShowToast = jest.fn();
jest.mock('../../../src/store/toastStore', () => ({
  useToastStore: { getState: () => ({ showToast: mockShowToast }) },
}));

import GoOutSheetBody, { dayWord } from '../../../src/components/day/GoOutSheetBody';
import { useGoOut } from '../../../src/hooks/useGoOut';
import { COPY } from '../../../src/constants/copy';
import { addLocalDays, todayISO } from '../../../src/utils/date';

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
  // Nothing is focused on open: "I know where" opens the field. Once a place is
  // picked, tapping its name in the head returns to the two choices.
  if (!screen.queryByTestId('go-out-place')) {
    if (!screen.queryByTestId('go-out-know')) { fireEvent.press(screen.getByTestId('day-card-place')); }
    fireEvent.press(screen.getByTestId('go-out-know'));
  }
  fireEvent.changeText(screen.getByTestId('go-out-place'), place.name);
  fireEvent(screen.getByTestId('go-out-place'), 'submitEditing');
  await flush();
  fireEvent.press(screen.getByTestId('go-out-suggestion'));
  await flush();
}

// A line is a kind chosen from the chips (KAN-418): tap it, "More" first when it is there.
async function addKind(kind: string) {
  if (!screen.queryByTestId(`go-out-line-kind-${kind}`)) { fireEvent.press(screen.getByTestId('go-out-line-kind-more')); }
  fireEvent.press(screen.getByTestId(`go-out-line-kind-${kind}`));
  await flush();
  await flush();
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockTheme.palette = lightPalette;
  mockPickDays = 2;
  mockNet = { isConnected: true, isInternetReachable: true };
  mockCoords = LISBON;
  mockEnsureCurrentDay.mockResolvedValue({ tasks: [] });
  mockGetOutings.mockResolvedValue([]);
  mockPoiAll.mockResolvedValue({ results: {} });
  mockCreateOuting.mockImplementation((_uid: string, outing: object) => ({ outing: { id: 'o-1', ...outing }, saved: Promise.resolve() }));
  mockLearnDayArea.mockResolvedValue(false);
  mockEnsurePermission.mockResolvedValue(true);
  mockScheduleMorning.mockResolvedValue(undefined);
  mockCancelMorning.mockResolvedValue(undefined);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('paper and ink (KAN-573)', () => {
  it('puts the day in ink and leads with it', async () => {
    render(<Harness />);
    await flush();
    expect(screen.getByTestId('date-block-ink')).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByText(COPY.goOut.dayToday).props.style).fontSize).toBe(22);
  });

  it('shows two filled 80 pt choice rows on bg, never surface', async () => {
    render(<Harness />);
    await flush();
    for (const id of ['go-out-know', 'go-out-not-sure']) {
      const style = StyleSheet.flatten(screen.getByTestId(id).props.style);
      expect(style).toEqual(expect.objectContaining({ minHeight: 80, backgroundColor: lightPalette.bg }));
    }
    expect(StyleSheet.flatten(screen.getByText(COPY.goOut.find.knowSub).props.style).color).toBe(lightPalette.tabBack);
  });

  it('puts the place field on bg with a paper border, never surface', async () => {
    render(<Harness />);
    await flush();
    fireEvent.press(screen.getByTestId('go-out-know'));
    const style = StyleSheet.flatten(screen.getByTestId('go-out-place').props.style);
    expect(style.backgroundColor).toBe(lightPalette.bg);
    expect(style.backgroundColor).not.toBe(lightPalette.surface);
    expect(style.borderColor).toBe(lightPalette.dayPaperLine);
  });
});

describe('the card', () => {
  it('is DayCard in its making state, borderless (AC 11)', async () => {
    render(<Harness />);
    await flush();
    expect(screen.getByTestId('day-card')).toBeTruthy();
    // The question is the sheet's header now; the card head shows the day.
    expect(screen.queryByText(COPY.goOut.title)).toBeNull();
    expect(screen.getByText(COPY.goOut.dayToday)).toBeTruthy();
  });
});

describe('dayWord (KAN-526)', () => {
  it('says Today, Tomorrow, then the full date in sentence case', () => {
    const today = todayISO();
    expect(dayWord(today, 'en')).toBe(COPY.goOut.dayToday);
    expect(dayWord(addLocalDays(today, 1)!, 'en')).toBe(COPY.goOut.dayTomorrow);
    expect(dayWord('2099-12-05', 'en')).toBe('Saturday 5 December');
    expect(dayWord('2099-12-05', 'pt-PT')).toMatch(/^Sábado/);
  });
});

describe('the first screen (KAN-526)', () => {
  it('puts the place field before the card head', async () => {
    render(<Harness />);
    await flush();
    const json = JSON.stringify(screen.toJSON());
    expect(json.indexOf('go-out-place')).toBeLessThan(json.indexOf('day-card'));
  });

  it('changes the day from anywhere on the head row before a place', async () => {
    render(<Harness />);
    await flush();
    const head = screen.getByTestId('day-card-head');
    expect(head.props.accessibilityState).toEqual({ expanded: false });
    fireEvent.press(head);
    expect(screen.getByTestId('day-card-head').props.accessibilityState).toEqual({ expanded: true });
  });

  it('folds the field into the head once a place is picked, the day under the name', async () => {
    render(<Harness />);
    await choose(BELEM);
    expect(screen.queryByTestId('go-out-place')).toBeNull();
    expect(screen.getByText(BELEM.name)).toBeTruthy();
    expect(screen.getByText(COPY.goOut.dayToday)).toBeTruthy();
    expect(screen.getByLabelText(COPY.dayCard.changePlaceA11y(BELEM.name))).toBeTruthy();
  });

  it('returns to the two choices when the name is tapped, the place un-chosen', async () => {
    render(<Harness />);
    await choose(BELEM);
    fireEvent.press(screen.getByTestId('day-card-place'));
    expect(screen.getByTestId('go-out-know')).toBeTruthy();
    expect(screen.getByTestId('go-out-not-sure')).toBeTruthy();
    expect(screen.queryByTestId('go-out-place')).toBeNull();
  });

  it('opens on the two choices with nothing focused, and "I know where" opens the field', async () => {
    render(<Harness />);
    await flush();
    expect(screen.queryByTestId('go-out-place')).toBeNull();
    expect(screen.getByText(COPY.goOut.find.knowTitle)).toBeTruthy();
    expect(screen.getByText(COPY.goOut.find.notSureTitle)).toBeTruthy();
    fireEvent.press(screen.getByTestId('go-out-know'));
    expect(screen.getByTestId('go-out-place')).toBeTruthy();
  });

  it('returns to the two choices when the empty field is left', async () => {
    render(<Harness />);
    await flush();
    fireEvent.press(screen.getByTestId('go-out-know'));
    fireEvent(screen.getByTestId('go-out-place'), 'blur');
    expect(screen.getByTestId('go-out-not-sure')).toBeTruthy();
  });

  it('shows at most five suggestions', async () => {
    mockAutocomplete.mockResolvedValue(Array.from({ length: 7 }, (_, i) => ({ ...BELEM, placeId: `p-${i}`, name: `Belém ${i}` })));
    render(<Harness />);
    await flush();
    fireEvent.press(screen.getByTestId('go-out-know'));
    fireEvent.changeText(screen.getByTestId('go-out-place'), 'Bel');
    fireEvent(screen.getByTestId('go-out-place'), 'submitEditing');
    await flush();
    expect(screen.getAllByTestId('go-out-suggestion')).toHaveLength(5);
  });

  it('shows Keep only once a place is picked, never disabled', async () => {
    render(<Harness />);
    await flush();
    expect(screen.queryByTestId('go-out-keep')).toBeNull();
    await choose(BELEM);
    const keep = screen.getByTestId('go-out-keep');
    expect(keep.props.accessibilityState?.disabled).toBeFalsy();
  });
});

describe('the place field (AC 10)', () => {
  it('asks for suggestions only on submit', async () => {
    mockAutocomplete.mockResolvedValue([]);
    render(<Harness />);
    await flush();
    fireEvent.press(screen.getByTestId('go-out-know'));
    const field = screen.getByTestId('go-out-place');
    fireEvent.changeText(field, 'B');
    act(() => { jest.advanceTimersByTime(100); });
    fireEvent.changeText(field, 'Be');
    act(() => { jest.advanceTimersByTime(100); });
    fireEvent.changeText(field, 'Bel');
    act(() => { jest.advanceTimersByTime(299); });
    expect(mockAutocomplete).not.toHaveBeenCalled();
    act(() => { jest.advanceTimersByTime(1000); });
    expect(mockAutocomplete).not.toHaveBeenCalled();
    fireEvent(field, 'submitEditing');
    await flush();
    expect(screen.getByText(COPY.placeSearch.empty)).toBeVisible();
    expect(mockAutocomplete).toHaveBeenCalledTimes(1);
    // Biased to where the user is, so the nearby Belém comes first.
    expect(mockAutocomplete).toHaveBeenCalledWith('Bel', LISBON.lat, LISBON.lng);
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

describe('a line is a kind of place, never typed (KAN-418)', () => {
  it('a chip tap adds a line with its place type, and a second tap takes it back', async () => {
    render(<Harness />);
    await choose(BELEM);
    await addKind('park');
    expect(screen.getAllByText('Park')).toHaveLength(2);
    expect(screen.getByTestId('go-out-line-kind-park').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    await addKind('park');
    expect(screen.getAllByText('Park')).toHaveLength(1);
    expect(screen.getByTestId('go-out-line-kind-park').props.accessibilityState).toEqual(expect.objectContaining({ checked: false }));
  });

  it('puts the chosen lines below the chips, so nothing under the finger moves', async () => {
    render(<Harness />);
    await choose(BELEM);
    await addKind('park');
    const y = (id: string) => screen.UNSAFE_root.findAll((n: { props: { testID?: string } }) => n.props.testID === id)[0];
    const tree = JSON.stringify(screen.toJSON());
    // The making sheet's rows are only words: no circle that looks tappable.
    expect(y('day-line-circle')).toBeUndefined();
    expect(tree.indexOf('go-out-line-kind-park')).toBeLessThan(tree.lastIndexOf('Park'));
  });

  it('shows the kinds chosen in "Not sure where" as selected', async () => {
    mockAreas.mockResolvedValue({ areas: [AREA('a1', 'Arroios', 'Lisboa', { found: ['park'] })], hasMore: false });
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-park'));
    await settleRequest();
    fireEvent.press(screen.getByTestId('go-out-area-a1'));
    await flush();
    expect(screen.getByTestId('go-out-line-kind-park').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
  });

  it('cannot make a line without a place type: no text field, and no gym or bank chip', async () => {
    render(<Harness />);
    await choose(BELEM);
    expect(screen.queryByTestId('go-out-line')).toBeNull();
    expect(screen.queryByTestId('go-out-add-line')).toBeNull();
    fireEvent.press(screen.getByTestId('go-out-line-kind-more'));
    expect(screen.queryByTestId('go-out-line-kind-gym')).toBeNull();
    expect(screen.queryByTestId('go-out-line-kind-bank')).toBeNull();
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    await addKind('park');
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    expect(mockCreateOuting.mock.calls[0][2].every((line: { poi?: string }) => !!line.poi)).toBe(true);
  });
});

describe('what the app knows under each line (AC 12)', () => {
  it('says three, one and none, and nothing without an answer', async () => {
    mockPoiAll
      .mockResolvedValueOnce({ results: { atm: rows(3) } })
      .mockResolvedValueOnce({ results: { pharmacy: rows(1) } })
      .mockResolvedValueOnce({ results: { bakery: [] } })
      .mockRejectedValueOnce(new Error('offline'));
    render(<Harness />);
    await choose(BELEM);
    // No lines yet: nothing to ask.
    expect(mockPoiAll).not.toHaveBeenCalled();

    await addKind('atm');
    expect(screen.getByText('I know three around Belém.')).toBeTruthy();
    await addKind('pharmacy');
    expect(screen.getByText('I know one around Belém.')).toBeTruthy();
    await addKind('bakery');
    expect(screen.getByText(/I don't know a .* around Belém yet\./)).toBeTruthy();
    expect(mockPoiAll).toHaveBeenCalledTimes(3);
  });

  it('says plenty at the lookup cap, never the capped number (KAN-573)', async () => {
    // The test above leaves an unused once-value queued: start clean.
    mockPoiAll.mockReset();
    mockPoiAll
      .mockResolvedValueOnce({ results: { atm: rows(19) } })
      .mockResolvedValueOnce({ results: { pharmacy: rows(20) } });
    render(<Harness />);
    await choose(BELEM);
    await addKind('atm');
    expect(screen.getByText('I know 19 around Belém.')).toBeTruthy();
    await addKind('pharmacy');
    expect(screen.getByText('I know plenty around Belém.')).toBeTruthy();
    expect(screen.queryByText(/I know 20/)).toBeNull();
  });

  it('speaks its answers in tabBack, not muted (KAN-573)', async () => {
    // The test above leaves an unused once-value queued: start clean.
    mockPoiAll.mockReset();
    mockPoiAll.mockResolvedValueOnce({ results: { atm: rows(3) } });
    render(<Harness />);
    await choose(BELEM);
    await addKind('atm');
    expect(StyleSheet.flatten(screen.getByText('I know three around Belém.').props.style).color).toBe(lightPalette.tabBack);
  });

  it('renders nothing when the lookup fails', async () => {
    mockPoiAll.mockRejectedValue(new Error('offline'));
    render(<Harness />);
    await choose(BELEM);
    await addKind('atm');
    expect(screen.getByTestId('go-out-line-kind-atm').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    expect(screen.queryByText(/I know|I don't know/)).toBeNull();
  });

  it('asks once per new type, never again for one it already asked', async () => {
    mockPoiAll.mockResolvedValue({ results: { atm: rows(2) } });
    render(<Harness />);
    await choose(BELEM);
    await addKind('atm');
    // Taken back and chosen again: the kind was already asked.
    await addKind('atm');
    await addKind('atm');
    expect(mockPoiAll).toHaveBeenCalledTimes(1);
  });

  it('asks once when the place is set, for every kind already on the card', async () => {
    mockPoiAll.mockResolvedValue({ results: {} });
    render(<Harness />);
    await choose(BELEM);
    await addKind('atm');
    await addKind('bakery');
    mockPoiAll.mockClear();
    // Choose another place: one lookup for both kinds.
    await choose(NEAR);
    expect(mockPoiAll).toHaveBeenCalledTimes(1);
    expect(mockPoiAll.mock.calls[0][3].map((r: { key: string }) => r.key)).toEqual(['atm', 'bakery']);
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

describe('Bring along', () => {
  it('starts folded', async () => {
    mockEnsureCurrentDay.mockResolvedValue({
      tasks: [{ id: 'cash', title: 'Get cash', category: 'errands', done: false, poi: 'atm', createdAt: {} }],
    });
    mockPoiAll.mockResolvedValue({ results: { atm: rows(2) } });
    render(<Harness />);
    await choose(BELEM);
    expect(screen.queryByTestId('go-out-tick-cash')).toBeNull();
  });
});

describe('keep this day (AC 1, AC 5)', () => {
  it('saves the day with its lines, shows the toast and closes', async () => {
    render(<Harness />);
    await choose(BELEM);
    fireEvent.press(screen.getByText(COPY.goOut.windowAfternoon));
    await addKind('atm');
    await addKind('park');

    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();

    const [uid, outing, lines, attach] = mockCreateOuting.mock.calls[0];
    expect(uid).toBe('uid-1');
    expect(outing).toEqual({
      destination: 'Belém', centerLat: BELEM.lat, centerLng: BELEM.lng, date: todayISO(), window: 'afternoon',
    });
    expect(lines).toEqual([
      { title: 'ATM', category: 'personal', poi: 'atm' },
      { title: 'Park', category: 'personal', poi: 'park' },
    ]);
    expect(attach).toEqual([]);
    // Today, but not standing there (Lisbon centre is about 6 km away): it shows on Today.
    expect(mockShowToast).toHaveBeenCalledWith('Today in Belém. Leave it with me.');
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('says it will get to know the place only when Keep started learning it (KAN-567)', async () => {
    mockLearnDayArea.mockResolvedValueOnce(true);
    render(<Harness />);
    await choose(BELEM);
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    expect(mockLearnDayArea).toHaveBeenCalledWith('o-1', { lat: BELEM.lat, lng: BELEM.lng }, todayISO());
    expect(mockShowToast).toHaveBeenCalledWith("Today in Belém. I'll get to know it before then.");
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('still keeps the day when learning the place throws (KAN-567)', async () => {
    mockLearnDayArea.mockRejectedValueOnce(new Error('sqlite'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Harness />);
    await choose(BELEM);
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    expect(mockShowToast).toHaveBeenCalledWith('Today in Belém. Leave it with me.');
    expect(onDone).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('keeps the sheet open when the day cannot be written on the phone', async () => {
    mockCreateOuting.mockImplementation(() => { throw new Error('invalid data'); });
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

// ─── KAN-530: "Tell me that morning" ─────────────────────────────────────────

describe('the morning notification switch (KAN-530)', () => {
  const sw = () => screen.getByTestId('go-out-tell-morning');
  /** Chooses a place, then a day two days ahead. */
  async function chooseAhead() {
    await choose(BELEM);
    fireEvent.press(screen.getByLabelText(/change day/));
    fireEvent.press(screen.getByTestId('mini-calendar-pick'));
    await flush();
  }

  it('is absent before a place, and for today, and off by default for a day ahead', async () => {
    render(<Harness />);
    await flush();
    expect(screen.queryByTestId('go-out-tell-morning')).toBeNull();
    await choose(BELEM);
    expect(screen.queryByTestId('go-out-tell-morning')).toBeNull();
    fireEvent.press(screen.getByLabelText(/change day/));
    fireEvent.press(screen.getByTestId('mini-calendar-pick'));
    await flush();
    expect(sw().props.value).toBe(false);
  });

  it('left off: nothing is scheduled, the day does not carry the flag, and any earlier notice is cancelled', async () => {
    render(<Harness />);
    await chooseAhead();
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    expect(mockEnsurePermission).not.toHaveBeenCalled();
    expect(mockScheduleMorning).not.toHaveBeenCalled();
    expect(mockCreateOuting.mock.calls[0][1]).not.toHaveProperty('notifyMorning');
    expect(mockCancelMorning).toHaveBeenCalledWith('o-1');
  });

  it('on, once allowed: the day carries it and exactly one is scheduled for its date', async () => {
    render(<Harness />);
    await chooseAhead();
    await addKind('park');
    await act(async () => { fireEvent(sw(), 'valueChange', true); });
    await flush();
    expect(sw().props.value).toBe(true);
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    const date = mockCreateOuting.mock.calls[0][1].date;
    expect(date > todayISO()).toBe(true);
    expect(mockCreateOuting.mock.calls[0][1]).toMatchObject({ notifyMorning: true });
    expect(mockScheduleMorning).toHaveBeenCalledTimes(1);
    expect(mockScheduleMorning).toHaveBeenCalledWith({ outingId: 'o-1', destination: 'Belém', date, count: 1 });
  });

  it('switched on, then the day moved back to today: no flag kept, no notice', async () => {
    render(<Harness />);
    await chooseAhead();
    await act(async () => { fireEvent(sw(), 'valueChange', true); });
    await flush();
    // Back to today: the switch is gone and the earlier choice is dropped.
    mockPickDays = 0;
    fireEvent.press(screen.getByLabelText(/change day/));
    fireEvent.press(screen.getByTestId('mini-calendar-pick'));
    await flush();
    expect(screen.queryByTestId('go-out-tell-morning')).toBeNull();
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    expect(mockScheduleMorning).not.toHaveBeenCalled();
    expect(mockCreateOuting.mock.calls[0][1]).not.toHaveProperty('notifyMorning');
  });

  it('permission refused: the switch stays off, with no error text, and nothing is scheduled', async () => {
    mockEnsurePermission.mockResolvedValue(false);
    render(<Harness />);
    await chooseAhead();
    await act(async () => { fireEvent(sw(), 'valueChange', true); });
    await flush();
    expect(sw().props.value).toBe(false);
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    expect(mockScheduleMorning).not.toHaveBeenCalled();
    expect(mockCreateOuting.mock.calls[0][1]).not.toHaveProperty('notifyMorning');
  });

  it('is not offered when already there: no morning to wait for', async () => {
    mockCoords = { lat: BELEM.lat, lng: BELEM.lng };
    render(<Harness />);
    await choose(BELEM);
    expect(screen.queryByTestId('go-out-tell-morning')).toBeNull();
  });
});

// ─── KAN-417: editing a waiting day ──────────────────────────────────────────

describe('editing a waiting day (KAN-417, AC 14)', () => {
  const stamp = (ms: number) => ({ toMillis: () => ms, toDate: () => new Date(ms) });
  const waiting = (date: string) => ({
    id: 'o-9', destination: 'Belém', centerLat: BELEM.lat, centerLng: BELEM.lng, date, window: 'afternoon', createdAt: stamp(0),
  });
  const task = (id: string, title: string, ms: number, over: Record<string, unknown> = {}) =>
    ({ id, title, category: 'personal', done: false, outingId: 'o-9', createdAt: stamp(ms), ...over });

  function EditHarness() {
    const goOut = useGoOut({ onDone, language: 'en', editOutingId: 'o-9' });
    return <GoOutSheetBody goOut={goOut} />;
  }

  beforeEach(() => {
    mockUpdateOuting.mockReturnValue({ saved: Promise.resolve() });
    mockGetOutingTasks.mockResolvedValue([
      task('t-cash', 'Withdraw cash', 1, { poi: 'atm' }),
      task('t-hello', 'Say hello', 2),
      task('k-pics', 'Pictures', 3, { kind: 'keepsake' }),
    ]);
  });

  it('opens filled from the day, and saving updates it, never making a second one', async () => {
    const ahead = addLocalDays(todayISO(), 3)!;
    mockGetOuting.mockResolvedValue(waiting(ahead));
    render(<EditHarness />);
    await flush();
    expect(screen.getByText('Belém')).toBeTruthy();
    expect(screen.getByText('Withdraw cash')).toBeTruthy();
    expect(screen.getByText('Say hello')).toBeTruthy();
    // A keepsake is not a line.
    expect(screen.queryByText('Pictures')).toBeNull();

    fireEvent.press(screen.getByLabelText(COPY.goOut.removeLineA11y('Say hello')));
    await addKind('park');
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();

    expect(mockCreateOuting).not.toHaveBeenCalled();
    const [uid, id, changes, lines, release, attach] = mockUpdateOuting.mock.calls[0];
    expect([uid, id]).toEqual(['uid-1', 'o-9']);
    expect(changes).toEqual({ destination: 'Belém', centerLat: BELEM.lat, centerLng: BELEM.lng, date: ahead, window: 'afternoon' });
    // Only the new line is written; the one taken off goes back to the list.
    expect(lines).toEqual([{ title: 'Park', category: 'personal', poi: 'park' }]);
    expect(release).toEqual(['t-hello']);
    expect(attach).toEqual([]);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('lets the place change before the day, and never on the day itself', async () => {
    mockGetOuting.mockResolvedValue(waiting(addLocalDays(todayISO(), 3)!));
    const { unmount } = render(<EditHarness />);
    await flush();
    expect(screen.getByTestId('day-card-place')).toBeTruthy();
    unmount();

    mockGetOuting.mockResolvedValue(waiting(todayISO()));
    render(<EditHarness />);
    await flush();
    expect(screen.getByText('Belém')).toBeTruthy();
    expect(screen.queryByTestId('day-card-place')).toBeNull();
    expect(screen.queryByTestId('go-out-place')).toBeNull();
  });

  it("asks about the day's place once it is in, as picking it would (review)", async () => {
    mockGetOuting.mockResolvedValue(waiting(addLocalDays(todayISO(), 3)!));
    mockPoiAll.mockResolvedValue({ results: { atm: rows(3) } });
    render(<EditHarness />);
    await flush();
    await flush();
    expect(mockPoiAll).toHaveBeenCalledTimes(1);
    expect(screen.getByText(COPY.goOut.knownCount(3, 'Belém'))).toBeTruthy();
  });

  it("keeps the place it had once the day's date arrives with the sheet open (review)", async () => {
    const tomorrow = addLocalDays(todayISO(), 1)!;
    mockGetOuting.mockResolvedValue(waiting(tomorrow));
    render(<EditHarness />);
    await flush();
    await choose(NEAR);
    expect(screen.getByText('Baixa')).toBeTruthy();
    // Midnight passes: the day is today now.
    jest.setSystemTime(new Date(`${tomorrow}T00:05:00`));
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    expect(mockUpdateOuting.mock.calls[0][2]).toMatchObject({ destination: 'Belém', centerLat: BELEM.lat, centerLng: BELEM.lng });
  });

  it('shows a failed read with a retry that reads again, and never saves meanwhile (review)', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockGetOuting.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(waiting(addLocalDays(todayISO(), 3)!));
    render(<EditHarness />);
    await flush();
    expect(screen.getByText(COPY.dayLive.loadFailed)).toBeTruthy();
    expect(screen.queryByTestId('go-out-keep')).toBeNull();
    fireEvent.press(screen.getByTestId('go-out-retry'));
    await flush();
    expect(mockGetOuting).toHaveBeenCalledTimes(2);
    expect(mockGetOutingTasks).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Withdraw cash')).toBeTruthy();
    warn.mockRestore();
  });

  it('closes when the day no longer exists (review)', async () => {
    mockGetOuting.mockResolvedValue(null);
    render(<EditHarness />);
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(mockUpdateOuting).not.toHaveBeenCalled();
  });

  it('does not save before the day has loaded', async () => {
    mockGetOuting.mockReturnValue(new Promise(() => {}));
    render(<EditHarness />);
    await flush();
    expect(screen.queryByTestId('go-out-keep')).toBeNull();
    expect(mockUpdateOuting).not.toHaveBeenCalled();
  });
});


// ─── KAN-528 — "Not sure where?" ──────────────────────────────────────────────
const AREA = (id: string, name: string, city: string | null, over: Record<string, unknown> = {}) => ({
  id, name, city, lat: LISBON.lat, lng: LISBON.lng, distance: 900, found: ['cafe', 'playground'], missing: [], span: 300, ...over,
});

async function openFind() {
  render(<Harness />);
  await flush();
  fireEvent.press(screen.getByTestId('go-out-not-sure'));
}

async function settleRequest() {
  await act(async () => { jest.advanceTimersByTime(800); });
  await flush();
}

describe('not sure where (KAN-528)', () => {
  beforeEach(() => {
    mockAreas.mockResolvedValue({ areas: [AREA('a1', 'Arroios', 'Lisboa')], hasMore: false });
  });

  it('shows the question, the kinds with playground and landmarks, and nothing else: no request, no rows', async () => {
    await openFind();
    expect(screen.getByText(COPY.goOut.find.question)).toBeTruthy();
    expect(screen.getByTestId('go-out-kind-playground')).toBeTruthy();
    expect(screen.getByTestId('go-out-kind-historical_landmark')).toBeTruthy();
    // KAN-578: Historic sites is its own chip beside Landmarks.
    expect(screen.getByTestId('go-out-kind-heritage_landmark')).toBeTruthy();
    // Before any chip the app says what it will do.
    expect(screen.getByText(COPY.goOut.find.pickToLook)).toBeTruthy();
    expect(screen.queryByText(COPY.goOut.find.takesLonger)).toBeNull();
    await act(async () => { jest.advanceTimersByTime(5000); });
    expect(mockAreas).not.toHaveBeenCalled();
  });

  it('asks once, 800 ms after the last change, in the order the kinds were chosen', async () => {
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-playground'));
    await act(async () => { jest.advanceTimersByTime(500); });
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await act(async () => { jest.advanceTimersByTime(799); });
    expect(mockAreas).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(1); });
    await flush();
    expect(mockAreas).toHaveBeenCalledTimes(1);
    expect(mockAreas).toHaveBeenCalledWith(LISBON.lat, LISBON.lng, 5000, ['playground', 'cafe'], 3, [], 0);
    expect(screen.getByTestId('go-out-area-a1')).toBeTruthy();
  });

  it('takes the answer away with the last chip: no rows, no placeholder', async () => {
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    expect(screen.getByTestId('go-out-area-a1')).toBeTruthy();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await flush();
    expect(screen.queryByTestId('go-out-area-a1')).toBeNull();
    expect(screen.queryByTestId('go-out-none')).toBeNull();
  });

  it('puts the city after a short name, and first on the line for a long one', async () => {
    mockAreas.mockResolvedValue({
      areas: [AREA('a1', 'Arroios', 'Lisboa'), AREA('a2', 'Santo Condestável', 'Lisboa')],
      hasMore: false,
    });
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    expect(screen.getByText(', Lisboa')).toBeTruthy();
    expect(screen.getAllByText(/^Lisboa\. /)).toHaveLength(1);
  });

  it('offers other areas only with a full page and more behind it, asking with the ids already shown', async () => {
    mockAreas
      .mockResolvedValueOnce({ areas: [AREA('a1', 'A', null), AREA('a2', 'B', null), AREA('a3', 'C', null)], hasMore: true })
      .mockResolvedValueOnce({ areas: [AREA('a4', 'D', null)], hasMore: false });
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    expect(screen.queryByTestId('go-out-back-to-first')).toBeNull();
    fireEvent.press(screen.getByTestId('go-out-other-areas'));
    await flush();
    expect(mockAreas).toHaveBeenLastCalledWith(LISBON.lat, LISBON.lng, 5000, ['cafe'], 3, ['a1', 'a2', 'a3'], 0);
    expect(screen.getByTestId('go-out-area-a4')).toBeTruthy();
    // A short page the user asked for: the action leaves, one line stays.
    expect(screen.queryByTestId('go-out-other-areas')).toBeNull();
    expect(screen.getByText(COPY.goOut.find.thatsAll)).toBeTruthy();
    fireEvent.press(screen.getByTestId('go-out-back-to-first'));
    expect(screen.getByTestId('go-out-area-a1')).toBeTruthy();
  });

  it('does not offer other areas when fewer than three came back', async () => {
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    expect(screen.queryByTestId('go-out-other-areas')).toBeNull();
    expect(screen.queryByText(COPY.goOut.find.thatsAll)).toBeNull();
  });

  it('says so when nothing matches, with a row back to "I know where"', async () => {
    mockAreas.mockResolvedValue({ areas: [], hasMore: false });
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    expect(screen.getByText("Up to about 5 km from here, I don't know a place with all of that.")).toBeTruthy();
    fireEvent.press(screen.getByTestId('go-out-none-know'));
    expect(screen.getByTestId('go-out-place')).toBeTruthy();
  });

  it('on a failure says it cannot look, and shows the place field', async () => {
    mockAreas.mockRejectedValue(new Error('offline'));
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    expect(screen.getByText(COPY.goOut.find.offline)).toBeTruthy();
    expect(screen.getByTestId('go-out-place')).toBeTruthy();
  });

  it('says it is still looking after 10 seconds', async () => {
    mockAreas.mockReturnValue(new Promise(() => {}));
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await act(async () => { jest.advanceTimersByTime(800); });
    expect(screen.queryByTestId('go-out-still-looking')).toBeNull();
    await act(async () => { jest.advanceTimersByTime(10_000); });
    expect(screen.getByText(COPY.goOut.find.stillLooking)).toBeTruthy();
  });

  it('opens at 5 km, a plain limit, and says what the stop means', async () => {
    await openFind();
    expect(screen.getByTestId('go-out-reach-line').props.children).toBe('Up to about 5 km from here');
    expect(screen.queryByTestId('go-out-include-closer')).toBeNull();
  });

  it('past 5 km a stop is a band: it names its floor and asks only for what is further', async () => {
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    fireEvent.press(screen.getByTestId('go-out-reach-toggle'));
    fireEvent(screen.getByTestId('go-out-reach-slider'), 'layout', { nativeEvent: { layout: { width: 344, height: 70 } } });
    // A drag to the 25 km stop (the fifth of six), ending near it.
    const x = 22 + (344 - 44) * (4 / 5);
    fireEvent(screen.getByTestId('go-out-reach-slider'), 'responderGrant', { nativeEvent: { locationX: x } });
    await settleRequest();
    expect(screen.getByTestId('go-out-reach-line').props.children).toBe('Between about 15 and 25 km from here');
    expect(mockAreas).toHaveBeenLastCalledWith(LISBON.lat, LISBON.lng, 25000, ['cafe'], 3, [], 15000);
  });

  it('drops the floor for this search only when asked, and brings it back with a new reach', async () => {
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    fireEvent.press(screen.getByTestId('go-out-reach-toggle'));
    fireEvent(screen.getByTestId('go-out-reach-slider'), 'layout', { nativeEvent: { layout: { width: 344, height: 70 } } });
    fireEvent(screen.getByTestId('go-out-reach-slider'), 'responderGrant', { nativeEvent: { locationX: 22 + 300 * (2 / 5) } });
    await settleRequest();
    expect(mockAreas).toHaveBeenLastCalledWith(LISBON.lat, LISBON.lng, 10000, ['cafe'], 3, [], 5000);
    fireEvent.press(screen.getByTestId('go-out-include-closer'));
    await settleRequest();
    expect(mockAreas).toHaveBeenLastCalledWith(LISBON.lat, LISBON.lng, 10000, ['cafe'], 3, [], 0);
    expect(screen.getByTestId('go-out-reach-line').props.children).toBe('Up to about 10 km from here');
  });

  it('an empty band says what is true and offers both ways out', async () => {
    mockAreas.mockResolvedValue({ areas: [], hasMore: false });
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    // At 5 km nothing is hidden: the plain sentence, and the app offers to look further.
    expect(screen.getByText("Up to about 5 km from here, I don't know a place with all of that.")).toBeTruthy();
    expect(screen.getByTestId('go-out-look-further')).toBeTruthy();
    expect(screen.queryByTestId('go-out-none-closer')).toBeNull();
    fireEvent.press(screen.getByTestId('go-out-reach-toggle'));
    fireEvent(screen.getByTestId('go-out-reach-slider'), 'layout', { nativeEvent: { layout: { width: 344, height: 70 } } });
    fireEvent(screen.getByTestId('go-out-reach-slider'), 'responderGrant', { nativeEvent: { locationX: 22 + 300 * (2 / 5) } });
    await settleRequest();
    expect(screen.getByText("I don't know a place with all of that between 5 and 10 km.")).toBeTruthy();
    expect(screen.getByTestId('go-out-look-further')).toBeTruthy();
    expect(screen.getByTestId('go-out-none-closer')).toBeTruthy();
  });

  it('keeps telling an empty answer in its own reach while a new one is asked (KAN-573 review)', async () => {
    mockAreas.mockResolvedValue({ areas: [], hasMore: false });
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    expect(screen.getByText("Up to about 5 km from here, I don't know a place with all of that.")).toBeTruthy();
    // Look further: until the 10 km search answers, the line still speaks of 5 km.
    fireEvent.press(screen.getByTestId('go-out-look-further'));
    await flush();
    expect(screen.getByText("Up to about 5 km from here, I don't know a place with all of that.")).toBeTruthy();
    expect(screen.queryByText("I don't know a place with all of that between 5 and 10 km.")).toBeNull();
    await settleRequest();
    expect(screen.getByText("I don't know a place with all of that between 5 and 10 km.")).toBeTruthy();
  });

  it('at the furthest reach says so, with no "Look further" (KAN-573)', async () => {
    mockAreas.mockResolvedValue({ areas: [], hasMore: false });
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    fireEvent.press(screen.getByTestId('go-out-reach-toggle'));
    fireEvent(screen.getByTestId('go-out-reach-slider'), 'layout', { nativeEvent: { layout: { width: 344, height: 70 } } });
    fireEvent(screen.getByTestId('go-out-reach-slider'), 'responderGrant', { nativeEvent: { locationX: 400 } });
    await settleRequest();
    fireEvent.press(screen.getByTestId('go-out-none-closer'));
    await settleRequest();
    expect(screen.getByText("Up to about 50 km from here, I don't know a place with all of that, and that's as far as I look.")).toBeTruthy();
    expect(screen.queryByTestId('go-out-look-further')).toBeNull();
  });

  it('says what it will do before a chip, and that it is on it after (KAN-573)', async () => {
    await openFind();
    expect(screen.getByTestId('go-out-wait-line').props.children).toBe(COPY.goOut.find.pickToLook);
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    expect(screen.getByTestId('go-out-wait-line').props.children).toBe(COPY.goOut.find.takesLonger);
  });

  it('a stop taps and drags to the nearest of six stops', () => {
    const { stopAt } = require('../../../src/components/day/ReachSlider');
    expect(stopAt(0, 344)).toBe(2000);
    expect(stopAt(22, 344)).toBe(2000);
    expect(stopAt(22 + 300 / 5, 344)).toBe(5000);
    expect(stopAt(22 + 300 * 3 / 5 + 10, 344)).toBe(15000);
    expect(stopAt(400, 344)).toBe(50000);
  });

  it('lands on the card with the area as the place and one line for each kind no task covers', async () => {
    mockEnsureCurrentDay.mockResolvedValue({
      tasks: [{ id: 't1', title: 'Coffee beans', done: false, poi: 'cafe', createdAt: { toMillis: () => 1 } }],
    });
    await openFind();
    await flush();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    fireEvent.press(screen.getByTestId('go-out-kind-playground'));
    await settleRequest();
    fireEvent.press(screen.getByTestId('go-out-area-a1'));
    await flush();
    expect(screen.getByText('Arroios')).toBeTruthy();
    // The line and its chip carry the same name; café has only its chip.
    expect(screen.getAllByText('Playground')).toHaveLength(2);
    expect(screen.getAllByText('Café')).toHaveLength(1);
    // Standing there on today's date starts the day now.
    expect(screen.getByText(COPY.goOut.footerHere)).toBeTruthy();
  });

  it('keeps a day the user picked: standing at the area does not make it today', async () => {
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    fireEvent.press(screen.getByLabelText(/change day/));
    fireEvent.press(screen.getByTestId('mini-calendar-pick'));
    fireEvent.press(screen.getByTestId('go-out-area-a1'));
    await flush();
    expect(screen.getByText(COPY.goOut.footerAhead)).toBeTruthy();
  });

  it('records one answered event for each accepted answer, with counts only', async () => {
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    fireEvent.press(screen.getByTestId('go-out-kind-playground'));
    await settleRequest();
    const answered = mockLogTap.mock.calls.filter(call => call[0] === 'find_place_answered');
    expect(answered).toHaveLength(2);
    expect(answered[1][1]).toEqual({ kinds: 2, areas: 1 });
  });

  it('describes rows by the question they answered until the new answer lands', async () => {
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    mockAreas.mockReturnValue(new Promise(() => {}));
    fireEvent.press(screen.getByTestId('go-out-kind-playground'));
    // Two kinds are chosen now, but the row still answers the one that was asked.
    expect(screen.queryByText(/^Both/)).toBeNull();
    expect(screen.getByText(/It's there\./)).toBeTruthy();
  });

  it('lets a superseded answer land nowhere: the change of chips outdates it at once', async () => {
    let finish: (value: { areas: unknown[]; hasMore: boolean }) => void = () => {};
    mockAreas.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await act(async () => { jest.advanceTimersByTime(800); });
    fireEvent.press(screen.getByTestId('go-out-kind-playground'));
    await act(async () => { finish({ areas: [AREA('old', 'Old', null)], hasMore: false }); });
    await flush();
    expect(screen.queryByTestId('go-out-area-old')).toBeNull();
  });

  it('takes at most eight kinds, and a chosen one can always be taken off', async () => {
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-more'));
    const kinds = ['cafe', 'playground', 'historical_landmark', 'bakery', 'park', 'pharmacy', 'supermarket', 'restaurant', 'museum'];
    for (const kind of kinds) { fireEvent.press(screen.getByTestId(`go-out-kind-${kind}`)); }
    expect(screen.getByTestId('go-out-kind-museum').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('go-out-kind-restaurant').props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByTestId('go-out-kind-restaurant'));
    expect(screen.getByTestId('go-out-kind-restaurant').props.accessibilityState.checked).toBe(false);
    await settleRequest();
    expect((mockAreas.mock.calls[0][3] as string[]).length).toBe(7);
  });

  it('does not ask for another page of an older question', async () => {
    mockAreas.mockResolvedValue({ areas: [AREA('a1', 'A', null), AREA('a2', 'B', null), AREA('a3', 'C', null)], hasMore: true });
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    fireEvent.press(screen.getByTestId('go-out-kind-playground'));
    expect(screen.queryByTestId('go-out-other-areas')).toBeNull();
    expect(mockAreas).toHaveBeenCalledTimes(1);
  });

  it('asks again when the find screen is opened after a failure', async () => {
    mockAreas.mockRejectedValueOnce(new Error('offline'));
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    expect(screen.getByTestId('go-out-place')).toBeTruthy();
    // Leave the field empty: back to the choices, then into find again.
    fireEvent(screen.getByTestId('go-out-place'), 'blur');
    fireEvent.press(screen.getByTestId('go-out-not-sure'));
    await flush();
    expect(screen.getByTestId('go-out-find')).toBeTruthy();
    await flush();
    expect(screen.getByTestId('go-out-area-a1')).toBeTruthy();
  });

  it('drops a line made from a kind once a late open task is found to cover it', async () => {
    let finish: (value: { tasks: unknown[] }) => void = () => {};
    mockEnsureCurrentDay.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    await openFind();
    fireEvent.press(screen.getByTestId('go-out-kind-cafe'));
    await settleRequest();
    fireEvent.press(screen.getByTestId('go-out-area-a1'));
    await flush();
    expect(screen.getAllByText('Café')).toHaveLength(2);
    await act(async () => {
      finish({ tasks: [{ id: 't1', title: 'Coffee beans', done: false, poi: 'cafe', createdAt: { toMillis: () => 1 } }] });
    });
    await flush();
    expect(screen.getAllByText('Café')).toHaveLength(1);
  });
});

// ─── Back, at every step (KAN-528) ────────────────────────────────────────────
describe('going back', () => {
  const onBackChange = jest.fn();
  function HarnessWithBack() {
    const goOut = useGoOut({ onDone, language: 'en' });
    return <GoOutSheetBody goOut={goOut} onBackChange={onBackChange} />;
  }
  const lastBack = () => {
    const calls = onBackChange.mock.calls;
    for (let i = calls.length - 1; i >= 0; i -= 1) { if (calls[i][0] !== undefined) { return calls[i][0] as (() => void) | null; } }
    return null;
  };

  beforeEach(() => {
    onBackChange.mockClear();
    mockAreas.mockResolvedValue({ areas: [AREA('a1', 'Arroios', 'Lisboa')], hasMore: false });
  });

  it('has no back on the two choices, and has one from the place field', async () => {
    render(<HarnessWithBack />);
    await flush();
    expect(lastBack()).toBeNull();
    fireEvent.press(screen.getByTestId('go-out-know'));
    expect(lastBack()).toBeInstanceOf(Function);
    act(() => { lastBack()!(); });
    expect(screen.getByTestId('go-out-not-sure')).toBeTruthy();
  });

  it('goes back from a chosen place to the field, the text kept', async () => {
    render(<HarnessWithBack />);
    await flush();
    await choose(BELEM);
    expect(screen.queryByTestId('go-out-place')).toBeNull();
    act(() => { lastBack()!(); });
    expect(screen.getByTestId('go-out-place').props.value).toBe(BELEM.name);
    expect(screen.queryByTestId('go-out-keep')).toBeNull();
  });

  it('goes back from a chosen area to the find screen, chips and answer kept, its lines gone', async () => {
    render(<HarnessWithBack />);
    await flush();
    fireEvent.press(screen.getByTestId('go-out-not-sure'));
    fireEvent.press(screen.getByTestId('go-out-kind-playground'));
    await settleRequest();
    fireEvent.press(screen.getByTestId('go-out-area-a1'));
    await flush();
    expect(screen.getAllByText('Playground')).toHaveLength(2);
    act(() => { lastBack()!(); });
    expect(screen.getByTestId('go-out-find')).toBeTruthy();
    expect(screen.getByTestId('go-out-kind-playground').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('go-out-area-a1')).toBeTruthy();
    expect(screen.queryByTestId('go-out-keep')).toBeNull();
    // Choosing again adds the line once, not twice.
    fireEvent.press(screen.getByTestId('go-out-area-a1'));
    await flush();
    expect(screen.getAllByText('Playground')).toHaveLength(2);
  });

  it('has no back from the place of a day being edited', async () => {
    mockGetOuting.mockResolvedValue({ destination: 'Belém', centerLat: 38.6971, centerLng: -9.2063, date: addLocalDays(todayISO(), 3) });
    mockGetOutingTasks.mockResolvedValue([]);
    function EditHarness() {
      const goOut = useGoOut({ onDone, language: 'en', editOutingId: 'o-1' });
      return <GoOutSheetBody goOut={goOut} onBackChange={onBackChange} />;
    }
    render(<EditHarness />);
    await flush();
    await flush();
    expect(lastBack()).toBeNull();
  });

  it('shows the time pills in the same style as the kind chips', async () => {
    render(<Harness />);
    await choose(BELEM);
    fireEvent.press(screen.getByLabelText(/change day/));
    fireEvent.press(screen.getByTestId('mini-calendar-pick'));
    const morning = screen.getByText(COPY.goOut.windowMorning);
    fireEvent.press(morning);
    const pill = screen.getByText(COPY.goOut.windowMorning).parent!.parent!;
    const flat = Object.assign({}, ...[pill.props.style].flat(2));
    expect(flat.minHeight).toBe(40);
    expect(flat.backgroundColor).toBe(lightPalette.text);
  });
});

// ─── KAN-596: All day by default, one day per date ───────────────────────────

describe('one day per date, All day by default (KAN-596)', () => {
  const { useNewTaskSheetStore } = require('../../../src/store/newTaskSheetStore');
  const stamp = (ms: number) => ({ toMillis: () => ms, toDate: () => new Date(ms) });
  const day = (over: Record<string, unknown>) => ({
    id: 'o-held', destination: 'Sintra', centerLat: 38.8, centerLng: -9.38, date: todayISO(), createdAt: stamp(0), ...over,
  });

  it('starts "Around when?" on All day and saves it', async () => {
    render(<Harness />);
    await choose(BELEM);
    const allDay = screen.getByText(COPY.goOut.windowAllDay).parent!.parent!;
    expect(allDay.props.accessibilityState).toEqual({ selected: true });
    // A second tap keeps a window chosen: there is always one.
    fireEvent.press(screen.getByText(COPY.goOut.windowAllDay));
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    expect(mockCreateOuting.mock.calls[0][1].window).toBe('allDay');
  });

  it('a live day today: the new card starts tomorrow, never "already there"', async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(Date.now()) })]);
    mockCoords = { lat: NEAR.lat, lng: NEAR.lng };
    render(<Harness />);
    await flush();
    await choose(NEAR);
    expect(screen.getByText(COPY.goOut.footerAhead)).toBeTruthy();
    expect(screen.queryByTestId('go-out-held')).toBeNull();
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    await flush();
    expect(mockCreateOuting.mock.calls[0][1].date).toBe(addLocalDays(todayISO(), 1));
  });

  it('a waiting day on the chosen date: its line replaces Keep, and opens that day', async () => {
    const ahead = addLocalDays(todayISO(), 2)!;
    mockGetOutings.mockResolvedValue([day({ date: ahead })]);
    render(<Harness />);
    await flush();
    await choose(BELEM);
    fireEvent.press(screen.getByLabelText(/change day/));
    fireEvent.press(screen.getByTestId('mini-calendar-pick'));
    const weekday = new Date(`${ahead}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' });
    expect(screen.getByText(COPY.goOut.heldOn('Sintra', weekday))).toBeTruthy();
    expect(screen.queryByTestId('go-out-keep')).toBeNull();
    fireEvent.press(screen.getByTestId('go-out-held'));
    expect(useNewTaskSheetStore.getState()).toMatchObject({ visible: true, tab: 'goOut', editOutingId: 'o-held' });
  });

  it('a day kept elsewhere while the card was open: Keep makes nothing and offers its edit', async () => {
    mockGetOutings.mockResolvedValueOnce([]).mockResolvedValue([day({})]);
    render(<Harness />);
    await flush();
    await choose(BELEM);
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    await flush();
    expect(mockCreateOuting).not.toHaveBeenCalled();
    expect(screen.getByText(COPY.goOut.heldToday('Sintra'))).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('a failed read at Keep saves nothing, and Keep stays to try again', async () => {
    mockGetOutings.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]);
    render(<Harness />);
    await flush();
    await choose(BELEM);
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    await flush();
    expect(mockCreateOuting).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    await flush();
    expect(mockCreateOuting).toHaveBeenCalledTimes(1);
  });

  it('editing a day onto a date another day holds: nothing is saved, the line offers that day', async () => {
    const ahead = addLocalDays(todayISO(), 2)!;
    const edited = day({ id: 'o-9', date: addLocalDays(todayISO(), 5)!, destination: 'Belém' });
    mockGetOuting.mockResolvedValue(edited);
    mockGetOutingTasks.mockResolvedValue([]);
    mockGetOutings.mockResolvedValue([edited, day({ date: ahead })]);
    function EditHarness() {
      const goOut = useGoOut({ onDone, language: 'en', editOutingId: 'o-9' });
      return <GoOutSheetBody goOut={goOut} />;
    }
    render(<EditHarness />);
    await flush();
    await flush();
    // Its own date is free to keep.
    expect(screen.queryByTestId('go-out-held')).toBeNull();
    fireEvent.press(screen.getByLabelText(/change day/));
    fireEvent.press(screen.getByTestId('mini-calendar-pick'));
    expect(screen.getByTestId('go-out-held')).toBeTruthy();
    expect(screen.queryByTestId('go-out-keep')).toBeNull();
    expect(mockUpdateOuting).not.toHaveBeenCalled();
  });

  it('an ended day, or one still live from yesterday, leaves today free', async () => {
    const yesterday = addLocalDays(todayISO(), -1)!;
    mockGetOutings.mockResolvedValue([
      day({ arrivedAt: stamp(Date.now()), endedAt: stamp(Date.now()) }),
      day({ id: 'o-y', date: yesterday, arrivedAt: stamp(Date.now() - 86_400_000) }),
    ]);
    render(<Harness />);
    await flush();
    await choose(BELEM);
    expect(screen.queryByTestId('go-out-held')).toBeNull();
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await flush();
    await flush();
    expect(mockCreateOuting.mock.calls[0][1].date).toBe(todayISO());
  });
});

// ─── KAN-626: a new day out needs a connection ───────────────────────────────

describe('no connection (KAN-626)', () => {
  const offline = () => { mockNet = { isConnected: false, isInternetReachable: false }; };

  it('says a new day out needs a connection, with no field, choices or Keep (AC 1)', async () => {
    offline();
    render(<Harness />);
    await flush();
    expect(screen.getByTestId('go-out-no-connection')).toHaveTextContent(COPY.goOut.noConnection);
    expect(screen.queryByTestId('go-out-know')).toBeNull();
    expect(screen.queryByTestId('go-out-not-sure')).toBeNull();
    expect(screen.queryByTestId('go-out-place')).toBeNull();
    expect(screen.queryByTestId('go-out-keep')).toBeNull();
  });

  it('counts a connection that cannot reach the internet as none', async () => {
    mockNet = { isConnected: true, isInternetReachable: false };
    render(<Harness />);
    await flush();
    expect(screen.getByTestId('go-out-no-connection')).toBeTruthy();
  });

  it('comes back by itself when the connection does (AC 2)', async () => {
    offline();
    const view = render(<Harness />);
    await flush();
    expect(screen.getByTestId('go-out-no-connection')).toBeTruthy();
    mockNet = { isConnected: true, isInternetReachable: true };
    view.rerender(<Harness />);
    await flush();
    expect(screen.queryByTestId('go-out-no-connection')).toBeNull();
    expect(screen.getByTestId('go-out-know')).toBeTruthy();
  });

  it('leaves changing a saved day out as it is (AC 3)', async () => {
    const stamp = { toMillis: () => 0, toDate: () => new Date(0) };
    mockGetOuting.mockResolvedValue({
      id: 'o-9', destination: 'Belém', centerLat: BELEM.lat, centerLng: BELEM.lng,
      date: addLocalDays(todayISO(), 3)!, window: 'afternoon', createdAt: stamp,
    });
    mockGetOutingTasks.mockResolvedValue([]);
    function EditHarness() {
      const goOut = useGoOut({ onDone, language: 'en', editOutingId: 'o-9' });
      return <GoOutSheetBody goOut={goOut} />;
    }
    offline();
    render(<EditHarness />);
    await flush();
    expect(screen.queryByTestId('go-out-no-connection')).toBeNull();
    expect(screen.getByText('Belém')).toBeTruthy();
    expect(screen.getByTestId('go-out-keep')).toBeTruthy();
  });

  it('keeps a day whose place was already chosen, since it can be kept offline', async () => {
    const view = render(<Harness />);
    await flush();
    await choose(BELEM);
    offline();
    view.rerender(<Harness />);
    await flush();
    expect(screen.queryByTestId('go-out-no-connection')).toBeNull();
    expect(screen.getByTestId('go-out-keep')).toBeTruthy();
  });

  it('changes nothing online (AC 4)', async () => {
    render(<Harness />);
    await flush();
    expect(screen.queryByTestId('go-out-no-connection')).toBeNull();
    expect(screen.getByTestId('go-out-know')).toBeTruthy();
  });
});
