/** KAN-706 — writing, pasting and naming the things in a list. */
import {
  keptSentence, keptTaskId, linesFromPaste, listLines, newLines, openLines, thingsLine, titleOnlyNamesPlace, waitingFor,
} from '../../src/services/taskList';
import { setCopyLanguage } from '../../src/constants/copy';
import type { ListLine, Task } from '../../src/types';

const list = (...words: string[]): Record<string, ListLine> =>
  Object.fromEntries(words.map((word, i) => [`l${i}`, { text: word.replace(/^✓/, ''), at: i, ...(word.startsWith('✓') && { painted: true }) }]));
const task = (over: Partial<Task>): Task => ({ id: 't', title: 'Buy', done: false, poi: 'supermarket', ...over } as Task);

afterEach(() => setCopyLanguage('en'));

it('keeps the order things were written in, each with its own id', () => {
  const lines = newLines(['Milk', '  ', 'Eggs ', 'Bread']);
  expect(listLines({ list: lines }).map(l => l.text)).toEqual(['Milk', 'Eggs', 'Bread']);
});

describe('linesFromPaste', () => {
  it.each([
    ['commas', '', 'milk, eggs,bread', ['milk', 'eggs', 'bread']],
    ['line breaks', '', 'milk\neggs\r\n\nbread', ['milk', 'eggs', 'bread']],
    ['after words already there', 'oat ', 'oat milk, eggs', ['oat milk', 'eggs']],
    ['a number with a comma stays whole', '', '1,5 l de leite, ovos', ['1,5 l de leite', 'ovos']],
  ])('%s', (_, before, after, lines) => { expect(linesFromPaste(before, after)).toEqual(lines); });

  it.each([
    ['a comma typed by hand', 'milk', 'milk,'],
    ['a word completed by the keyboard', 'milk, eg', 'milk, eggs'],
    ['plain pasted words', '', 'oat milk'],
  ])('leaves %s alone', (_, before, after) => { expect(linesFromPaste(before, after)).toBeNull(); });
});

describe('the text under the title', () => {
  const six = { list: list('Milk', 'Eggs', 'Bread', 'Soap', 'Rice', 'Tomatoes') };
  it('names two things and counts the rest, in both languages', () => {
    expect(thingsLine(six)).toBe('Milk, eggs and four more');
    expect(thingsLine({ list: list('milk', 'Coca-Cola', 'Rice') })).toBe('Milk, Coca-Cola and one more');
    setCopyLanguage('pt-PT');
    expect(thingsLine({ list: list('Leite', 'Ovos', 'Pão', 'Sal', 'Arroz', 'Tomates') })).toBe('Leite, ovos e mais quatro coisas');
    expect(thingsLine({ list: list('Leite', 'Ovos', 'Pão') })).toBe('Leite, ovos e mais uma coisa');
  });

  it('counts only what is not painted, and says nothing once all is', () => {
    expect(thingsLine({ list: list('✓Milk', 'Eggs', '✓Bread', 'Rice') })).toBe('Eggs, rice');
    expect(thingsLine({ list: list('✓Milk') })).toBeNull();
    expect(thingsLine({})).toBeNull();
  });

  it('says what was kept', () => {
    const kept = (...words: string[]) => keptSentence(openLines({ list: list(...words) }));
    expect(kept('Rice', 'Tomatoes')).toBe('I kept rice and tomatoes for next time.');
    expect(kept('Rice')).toBe('I kept rice for next time.');
    expect(kept('Rice', 'Tomatoes', 'Salt', 'Oil')).toBe('I kept rice, tomatoes and two more for next time.');
    setCopyLanguage('pt-PT');
    expect(kept('Arroz', 'Tomates')).toBe('Guardei para a próxima: arroz e tomates.');
    expect(kept('Arroz', 'Tomates', 'Sal')).toBe('Guardei para a próxima: arroz, tomates e mais uma coisa.');
  });
});

it.each([
  ['Go to the supermarket', 'supermarket', true],
  ['Supermarket', 'supermarket', true],
  ['Ir ao supermercado', 'supermarket', true],
  ['Passar pela farmácia', 'pharmacy', true],
  ['Mini-market', 'mini_market', true],
  ['Buy milk at the supermarket', 'supermarket', false],
  ['Go to the supermarket', 'pharmacy', false],
  ['Go to the café', 'cafe', false],
])('"%s" for %s only names the place: %s', (title, poi, only) => { expect(titleOnlyNamesPlace(title, poi)).toBe(only); });

describe('waitingFor', () => {
  it('prefers the task that already has a list', () => {
    const plain = task({ id: 'plain', title: 'Go to the supermarket' });
    const listed = task({ id: 'listed', title: 'Dinner', list: list('Rice') });
    expect(waitingFor('supermarket', [plain, listed])?.id).toBe('listed');
    expect(waitingFor('supermarket', [plain])?.id).toBe('plain');
  });
  it.each([
    ['another place', { poi: 'pharmacy' }], ['a brushed one', { done: true }], ['one with a day', { scheduledDate: '2027-01-02' }],
    ['a friend\'s', { sharedFrom: { uid: 'f', username: 'f', taskId: 'x' } }], ['one for something else', { title: 'Buy a cake', list: undefined }],
  ])('never %s', (_, over) => {
    expect(waitingFor('supermarket', [task({ title: 'Supermarket', list: list('Rice'), ...over } as Partial<Task>)])).toBeUndefined();
  });
});

it('gives a kept task the same id on every phone, and a new one each time', () => {
  expect(keptTaskId('abc')).toBe('abc~2');
  expect(keptTaskId('abc~2')).toBe('abc~3');
});
