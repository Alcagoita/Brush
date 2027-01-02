/** KAN-712 — Return adds what is written, on every keyboard. */
import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { lightPalette as mockPalette } from '../../src/theme/tokens';

jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: mockPalette }) }));

import ListField from '../../src/components/ListField';

const onAdd = jest.fn();
function Field() {
  const [value, setValue] = useState('');
  return <ListField value={value} onChange={setValue} onAdd={onAdd} placeholder="Anything else?" />;
}
const field = () => screen.getByLabelText('Anything else?');
beforeEach(() => { onAdd.mockClear(); render(<Field />); });

const RETURNS: [string, (words: string) => void][] = [
  ['sends it', () => fireEvent(field(), 'submitEditing')],
  ['writes a line break', words => fireEvent.changeText(field(), `${words}\n`)],
  ['writes a line break inside the words', words => fireEvent.changeText(field(), `${words[0]}\n${words.slice(1)}`)],
];

describe.each(RETURNS)('a keyboard whose Return %s', (_, press) => {
  it.each(['Rice', 'Pá'])('adds "%s" and empties the field', words => {
    fireEvent.changeText(field(), words);
    press(words);
    expect(onAdd.mock.calls).toEqual([[[words]]]);
    expect(field().props.value).toBe('');
  });

  it('does nothing with one letter, which stays', () => {
    fireEvent.changeText(field(), 'R');
    press('R');
    expect(onAdd).not.toHaveBeenCalled();
    expect(field().props.value).toBe('R');
  });
});

it('a pasted list still becomes several things', () => {
  fireEvent.changeText(field(), 'Rice\nSalt');
  expect(onAdd.mock.calls).toEqual([[['Rice', 'Salt']]]);
});
