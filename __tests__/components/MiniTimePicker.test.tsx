import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import MiniTimePicker from '../../src/components/MiniTimePicker';
import { COPY } from '../../src/constants/copy';

jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: {
      bg:       '#fdfdfb',
      surface:  '#f6f5f1',
      surface2: '#efeeea',
      line:     '#ddd',
      muted:    '#999',
      text:     '#111',
      accent:   '#e8a86a',
      onAccent: '#fff',
    },
  }),
}));

function mockHour12(hour12: boolean) {
  jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(((..._args: ConstructorParameters<typeof Intl.DateTimeFormat>) => ({
    resolvedOptions: () => ({ hour12 }),
  })) as unknown as typeof Intl.DateTimeFormat);
}

describe('MiniTimePicker', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders a 24-hour column when the device prefers 24h', () => {
    mockHour12(false);
    render(<MiniTimePicker value="09:30" onChange={jest.fn()} />);
    expect(screen.getByTestId('time-hour24-9')).toBeTruthy();
    expect(screen.getByTestId('time-hour24-23')).toBeTruthy();
    expect(screen.queryByTestId('time-meridiem-AM')).toBeNull();
  });

  it('renders 12-hour columns with AM/PM when the device prefers 12h', () => {
    mockHour12(true);
    render(<MiniTimePicker value="14:00" onChange={jest.fn()} />);
    expect(screen.getByTestId('time-hour12-2')).toBeTruthy();
    expect(screen.getByTestId('time-meridiem-AM')).toBeTruthy();
    expect(screen.getByTestId('time-meridiem-PM')).toBeTruthy();
    expect(screen.queryByTestId('time-hour24-14')).toBeNull();
  });

  it('selecting an hour in 24h mode calls onChange with the new hour, keeping the minute', () => {
    mockHour12(false);
    const onChange = jest.fn();
    render(<MiniTimePicker value="09:30" onChange={onChange} />);
    fireEvent.press(screen.getByTestId('time-hour24-14'));
    expect(onChange).toHaveBeenCalledWith('14:30');
  });

  it('selecting a minute calls onChange with the new minute, keeping the hour', () => {
    mockHour12(false);
    const onChange = jest.fn();
    render(<MiniTimePicker value="09:30" onChange={onChange} />);
    fireEvent.press(screen.getByTestId('time-minute-45'));
    expect(onChange).toHaveBeenCalledWith('09:45');
  });

  it('in 12h mode, selecting PM converts the stored 24h value correctly', () => {
    mockHour12(true);
    const onChange = jest.fn();
    // 09:15 -> 9 AM. Switching to PM should produce 21:15.
    render(<MiniTimePicker value="09:15" onChange={onChange} />);
    fireEvent.press(screen.getByTestId('time-meridiem-PM'));
    expect(onChange).toHaveBeenCalledWith('21:15');
  });

  it('in 12h mode, selecting hour 12 with AM maps to 00 (midnight), not 12', () => {
    mockHour12(true);
    const onChange = jest.fn();
    render(<MiniTimePicker value="01:00" onChange={onChange} />);
    fireEvent.press(screen.getByTestId('time-hour12-12'));
    expect(onChange).toHaveBeenCalledWith('00:00');
  });

  it('defaults to the current hour and :00 when value is null', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-16T09:00:00'));
    try {
      mockHour12(false);
      const onChange = jest.fn();
      render(<MiniTimePicker value={null} onChange={onChange} />);
      const nowHour = new Date().getHours();
      expect(screen.getByTestId(`time-hour24-${nowHour}`)).toBeTruthy();
      fireEvent.press(screen.getByTestId('time-minute-5'));
      expect(onChange).toHaveBeenCalledWith(`${String(nowHour).padStart(2, '0')}:05`);
    } finally {
      jest.useRealTimers();
    }
  });

  it('the format toggle overrides the device default for this picker session', () => {
    mockHour12(false); // device prefers 24h
    render(<MiniTimePicker value="09:30" onChange={jest.fn()} />);
    expect(screen.getByTestId('time-hour24-9')).toBeTruthy();

    fireEvent.press(screen.getByTestId('time-format-toggle'));

    expect(screen.getByTestId('time-hour12-9')).toBeTruthy();
    expect(screen.getByTestId('time-meridiem-AM')).toBeTruthy();
    expect(screen.queryByTestId('time-hour24-9')).toBeNull();
  });

  it('toggling format twice returns to the device default', () => {
    mockHour12(true); // device prefers 12h
    render(<MiniTimePicker value="14:00" onChange={jest.fn()} />);
    expect(screen.getByTestId('time-hour12-2')).toBeTruthy();

    fireEvent.press(screen.getByTestId('time-format-toggle'));
    expect(screen.getByTestId('time-hour24-14')).toBeTruthy();

    fireEvent.press(screen.getByTestId('time-format-toggle'));
    expect(screen.getByTestId('time-hour12-2')).toBeTruthy();
  });

  it('the pill label flips 12h -> 24h -> 12h across taps', () => {
    mockHour12(true); // starts in 12h
    render(<MiniTimePicker value="14:00" onChange={jest.fn()} />);
    expect(screen.getByText('12h')).toBeTruthy();
    expect(screen.queryByText('24h')).toBeNull();

    fireEvent.press(screen.getByTestId('time-format-toggle'));
    expect(screen.getByText('24h')).toBeTruthy();
    expect(screen.queryByText('12h')).toBeNull();

    fireEvent.press(screen.getByTestId('time-format-toggle'));
    expect(screen.getByText('12h')).toBeTruthy();
    expect(screen.queryByText('24h')).toBeNull();
  });

  it('highlights nothing until a time is picked, when asked to', () => {
    mockHour12(false);
    const onChange = jest.fn();
    render(<MiniTimePicker value={null} onChange={onChange} blankUntilPicked />);
    const now = new Date().getHours();
    expect(screen.getByTestId(`time-hour24-${now}`).props.accessibilityState).toEqual({ selected: false });
    expect(screen.getByTestId('time-minute-0').props.accessibilityState).toEqual({ selected: false });
    fireEvent.press(screen.getByTestId('time-hour24-14'));
    expect(onChange).toHaveBeenCalledWith('14:00');
  });

  it('commits the row in the middle of the column, the one it opened on', () => {
    mockHour12(false);
    const onChange = jest.fn();
    render(<MiniTimePicker value="14:30" onChange={onChange} />);
    const hours = screen.getByLabelText(COPY.timePicker.hourA11y);
    fireEvent(hours, 'momentumScrollEnd', { nativeEvent: { contentOffset: hours.props.contentOffset } });
    expect(onChange).toHaveBeenCalledWith('14:30');
  });
});
