/**
 * dayPrompts — KAN-532: never throws, and a failed first open is tried again.
 */
const mockExec = jest.fn();
const mockClose = jest.fn();
const mockFirst = jest.fn();
const mockRun = jest.fn();
const mockOpen = jest.fn(() => ({ execSync: mockExec, closeSync: mockClose, getFirstSync: mockFirst, runSync: mockRun }));
jest.mock('expo-sqlite', () => ({ openDatabaseSync: () => mockOpen() }));

import { __resetDayPromptsForTests, readPrompt, writePrompt } from '../../src/services/dayPrompts';

beforeEach(() => {
  jest.clearAllMocks();
  __resetDayPromptsForTests();
});

it('reads what was written', () => {
  writePrompt('k', { a: 1 });
  expect(mockRun).toHaveBeenCalledWith(expect.stringContaining('INSERT OR REPLACE'), ['k', '{"a":1}']);
  mockFirst.mockReturnValue({ value: '{"a":1}' });
  expect(readPrompt('k', null)).toEqual({ a: 1 });
});

it('a failed table setup is not kept: the next call opens and tries again (review)', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockExec.mockImplementationOnce(() => { throw new Error('disk full'); });
  expect(readPrompt('k', 'fallback')).toBe('fallback');
  expect(mockClose).toHaveBeenCalledTimes(1);
  mockFirst.mockReturnValue({ value: '"saved"' });
  expect(readPrompt('k', 'fallback')).toBe('saved');
  expect(mockOpen).toHaveBeenCalledTimes(2);
  expect(mockExec).toHaveBeenCalledTimes(2);
  warn.mockRestore();
});
