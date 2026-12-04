/**
 * KAN-531 — send a memory as a picture.
 *
 * Covers:
 *   - the share version is light-themed while the app is in dark
 *   - it carries no user name, username or avatar, and nothing but the day
 *   - the share handler gets an image file, not a URL
 *   - a render failure shows the toast and opens no share sheet
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { darkPalette, lightPalette } from '../../../src/theme/tokens';

const mockTheme = { palette: darkPalette, dark: true, language: 'en' as const };
jest.mock('../../../src/theme', () => {
  const React = require('react');
  const tokens = require('../../../src/theme/tokens');
  const Scope = React.createContext(null);
  return {
    useTheme: () => React.useContext(Scope) ?? mockTheme,
    // The real scope is tested in ThemeContext.test.tsx; here it is the same idea.
    LightThemeScope: ({ children }: { children: React.ReactNode }) =>
      React.createElement(Scope.Provider, { value: { ...mockTheme, palette: tokens.lightPalette, dark: false } }, children),
  };
});
jest.mock('../../../src/components/AppIcon', () => ({
  ChevronRightIcon: () => null, ShareIcon: () => null, MinusIcon: () => null, PlusIcon: () => null,
}));
jest.mock('react-native-svg', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: View, Path: View };
});

const mockCapture = jest.fn();
jest.mock('react-native-view-shot', () => ({ captureRef: (...args: unknown[]) => mockCapture(...args) }));
const mockShareImage = jest.fn();
jest.mock('../../../src/services/shareImage', () => ({ shareImage: (...args: unknown[]) => mockShareImage(...args) }));
const mockShowToast = jest.fn();
jest.mock('../../../src/store/toastStore', () => ({ useToastStore: { getState: () => ({ showToast: mockShowToast }) } }));

import DayShareButton from '../../../src/components/day/DayShareButton';
import { SHARE_CARD_WIDTH, SHARE_IMAGE_WIDTH } from '../../../src/components/day/DayShareCard';
import { COPY } from '../../../src/constants/copy';
import type { Outing, Task } from '../../../src/types';

const stamp = (hour: number) => {
  const at = new Date(2026, 11, 5, hour);
  return { toMillis: () => at.getTime(), toDate: () => at } as never;
};
const day = {
  id: 'o-1', destination: 'Belém', centerLat: 38.69, centerLng: -9.2, date: '2026-12-05',
  arrivedAt: stamp(14), endedAt: stamp(18), createdAt: stamp(1),
} as Outing;
const lines = [{ id: 'a', title: 'Pastéis', category: 'personal', done: true, completedAt: stamp(15), createdAt: stamp(1) }] as Task[];
const keepsakes = [{ id: 'k', title: 'The light', category: 'personal', kind: 'keepsake', keepsakeCount: 2, done: false, createdAt: stamp(1) }] as Task[];

// The picture is hidden from screen readers on purpose, so queries must look at hidden elements.
const HIDDEN = { includeHiddenElements: true };
const flat = (style: unknown): Record<string, unknown> => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

async function press() {
  render(<DayShareButton day={day} lines={lines} keepsakes={keepsakes} />);
  fireEvent.press(screen.getByTestId('day-share'));
  // The card exists once pressed; laying it out starts the picture.
  await act(async () => {
    fireEvent(screen.getByTestId('day-share-offscreen', HIDDEN), 'layout', { nativeEvent: { layout: { height: 400 } } });
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockCapture.mockResolvedValue('file:///tmp/day.png');
  mockShareImage.mockResolvedValue(undefined);
});

it('starts one picture however many times the card lays out', async () => {
  mockCapture.mockReturnValue(new Promise(() => {}));
  await press();
  await act(async () => {
    fireEvent(screen.getByTestId('day-share-offscreen', HIDDEN), 'layout', { nativeEvent: { layout: { height: 420 } } });
  });
  expect(mockCapture).toHaveBeenCalledTimes(1);
});

it('has the send action, named for screen readers', () => {
  render(<DayShareButton day={day} lines={lines} keepsakes={keepsakes} />);
  expect(screen.getByLabelText(COPY.dayMemory.sendA11y)).toBeTruthy();
  expect(screen.queryByTestId('day-share-card', HIDDEN)).toBeNull();
});

it('hands the system share sheet an image file, 1080 px wide, not a link', async () => {
  await press();
  expect(mockCapture).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    format: 'png', result: 'tmpfile', width: SHARE_IMAGE_WIDTH, height: Math.round(400 * (SHARE_IMAGE_WIDTH / SHARE_CARD_WIDTH)),
  }));
  expect(mockShareImage).toHaveBeenCalledTimes(1);
  expect(mockShareImage).toHaveBeenCalledWith('file:///tmp/day.png');
  expect(mockShareImage.mock.calls[0][0]).not.toMatch(/^https?:/);
  expect(mockShowToast).not.toHaveBeenCalled();
});

it('draws the card in the light theme while the app is in dark', async () => {
  // Held mid-capture: the card is taken away once the picture is done.
  mockCapture.mockReturnValue(new Promise(() => {}));
  await press();
  const card = screen.getByTestId('day-card', HIDDEN);
  expect(flat(card.props.style).backgroundColor).toBe(lightPalette.dayPaper);
  expect(flat(screen.getByTestId('day-share-card', HIDDEN).props.style).backgroundColor).toBe(lightPalette.bg);
  expect(flat(screen.getByTestId('day-share-card', HIDDEN).props.style).backgroundColor).not.toBe(darkPalette.bg);
});

it('shows the day and the wordmark, and nothing about the user', async () => {
  mockCapture.mockReturnValue(new Promise(() => {}));
  await press();
  const picture = screen.getByTestId('day-share-card', HIDDEN);
  expect(screen.getByText('Belém', HIDDEN)).toBeTruthy();
  expect(screen.getByTestId('keepsake-k', HIDDEN)).toBeTruthy();
  expect(screen.getByTestId('wordmark', HIDDEN)).toBeTruthy();
  // Every word in the picture is the day's own: its place, caption, what was brushed and the keepsake.
  const words = screen.getAllByText(/./, HIDDEN).map(node => [node.props.children].flat().join(''));
  expect(words.join(' ')).not.toMatch(/avatar|username|https?:|www\.|\bQR\b|points/i);
  expect(screen.queryByTestId('avatar', HIDDEN)).toBeNull();
  expect(picture).toBeTruthy();
});

it('on a render failure: one toast and no share sheet', async () => {
  mockCapture.mockRejectedValue(new Error('no memory'));
  await press();
  expect(mockShowToast).toHaveBeenCalledWith(COPY.dayMemory.sendFailed);
  expect(mockShareImage).not.toHaveBeenCalled();
  // The card is taken away again, and the button works for another try.
  expect(screen.queryByTestId('day-share-card', HIDDEN)).toBeNull();
});

it('on a share failure: the same toast', async () => {
  mockShareImage.mockRejectedValue(new Error('unavailable'));
  await press();
  expect(mockShowToast).toHaveBeenCalledWith(COPY.dayMemory.sendFailed);
});
