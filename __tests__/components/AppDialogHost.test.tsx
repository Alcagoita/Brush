/**
 * KAN-522 — the app's own pop-up: themed, one at a time, never dismissed by
 * a stray tap, and it does what its buttons say.
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Modal, Platform, StyleSheet } from 'react-native';
import { lightPalette } from '../../src/theme/tokens';

jest.mock('../../src/theme', () => ({
  useTheme: () => ({ palette: jest.requireActual('../../src/theme/tokens').lightPalette }),
}));

import AppDialogHost from '../../src/components/AppDialogHost';
import { dismissDialog, getCurrentDialog, showDialog } from '../../src/services/dialog';

afterEach(() => { while (getCurrentDialog()) { act(() => dismissDialog()); } });

const spec = (title: string, onPress?: () => void) => ({
  title,
  body: 'Your phone is low or saving battery.',
  actions: [{ label: 'Not now' }, { label: 'Turn it on', kind: 'primary' as const, onPress }],
});

it('renders nothing until something asks', () => {
  render(<AppDialogHost />);
  expect(screen.queryByTestId('app-dialog')).toBeNull();
});

it('shows the title, the body and both buttons in the app style', () => {
  render(<AppDialogHost />);
  act(() => showDialog(spec('Careful with your battery')));

  expect(screen.getByText('Careful with your battery')).toBeTruthy();
  expect(screen.getByText('Your phone is low or saving battery.')).toBeTruthy();
  const card = StyleSheet.flatten(screen.getByTestId('app-dialog').props.style);
  expect(card.backgroundColor).toBe(lightPalette.bg);
  expect(card.borderColor).toBe(lightPalette.line);
  expect(card.shadowOpacity).toBeUndefined();
  expect(card.elevation).toBeUndefined();
  const primary = StyleSheet.flatten(screen.getByLabelText('Turn it on').props.style);
  expect(primary.backgroundColor).toBe(lightPalette.text);
});

it('closes, then runs the pressed button', () => {
  const onPress = jest.fn();
  render(<AppDialogHost />);
  act(() => showDialog(spec('Careful with your battery', onPress)));

  fireEvent.press(screen.getByLabelText('Turn it on'));
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('app-dialog')).toBeNull();
});

it('closes with no action on Not now', () => {
  const onPress = jest.fn();
  render(<AppDialogHost />);
  act(() => showDialog(spec('Careful with your battery', onPress)));
  fireEvent.press(screen.getByLabelText('Not now'));
  expect(onPress).not.toHaveBeenCalled();
  expect(screen.queryByTestId('app-dialog')).toBeNull();
});

it('shows a second request after the first is answered, never both at once', () => {
  render(<AppDialogHost />);
  act(() => { showDialog(spec('First')); showDialog(spec('Second')); });
  expect(screen.getByText('First')).toBeTruthy();
  expect(screen.queryByText('Second')).toBeNull();

  fireEvent.press(screen.getByLabelText('Not now'));
  expect(screen.getByText('Second')).toBeTruthy();
});

// KAN-558: a Modal cannot show over a screen presented as a modal on iOS, so the
// dialog is drawn in a window overlay there; Android keeps the Modal.
it.each([['ios', 0], ['android', 1]] as const)('on %s shows %i Modal', (os, modals) => {
  const original = Platform.OS;
  Platform.OS = os;
  render(<AppDialogHost />);
  act(() => showDialog(spec('Above the task form')));

  expect(screen.getByTestId('app-dialog')).toBeTruthy();
  expect(screen.UNSAFE_queryAllByType(Modal)).toHaveLength(modals);
  Platform.OS = original;
});

it('tells whoever asked when the back button closes it (KAN-641)', () => {
  const original = Platform.OS;
  Platform.OS = 'android';
  const onDismiss = jest.fn();
  render(<AppDialogHost />);
  act(() => showDialog({ ...spec('Can I see where you are?'), onDismiss }));
  act(() => { screen.UNSAFE_getByType(Modal).props.onRequestClose(); });
  expect(onDismiss).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('app-dialog')).toBeNull();
  Platform.OS = original;
});
