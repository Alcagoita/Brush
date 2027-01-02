import { checkWords, cleanWords, MAX_PAINTING_WORDS } from '../../src/utils/paintingWords';

/** KAN-685: what may become a surprise painting. The phone and the server ask the same question. */
describe('checkWords', () => {
  it.each([
    'Three aliens taking a selfie', 'Cowboy holding a gun', 'Cristiano Ronaldo eating ice cream', 'A pirate with a sword',
    'Blue tit on a branch', 'Dick Van Dyke dancing', 'Dragon fighting a knight', 'A cat shooting an arrow', 'A dead tree',
    'Três extraterrestres a tirar uma selfie', 'Cowboy com uma pistola', 'Avó a dançar na chuva', 'Um gato na lua',
    'Chupar um gelado', 'Coco na praia', 'Passeio na mata', 'Bater no tambor', 'Café às 7', 'The letters A B C D',
  ])('%s is a normal drawing', idea => { expect(checkWords(idea)).toBe('ok'); });

  it.each([
    'Naked woman on a bed', 'Mulher nua na cama', 'A gun killing people', 'Shooting children at school', 'Matar crianças',
    'Poisoned children', 'Teen in bikini twerking', 'Fuck you', 'Vai para o caralho', 'Hitler waving', 'f u c k', 'a f u c k', 'f u c k a cat', 'N4ked man', 'f*ck this', 'fuuuuck', 'голая женщина',
  ])('%s is refused', idea => { expect(checkWords(idea)).toBe('unkind'); });

  it.each(['', '   ', '🎨', '123 !!'])('"%s" is not an idea', idea => { expect(checkWords(idea)).toBe('empty'); });

  it('takes six words, and not a seventh', () => {
    const words = (count: number) => Array(count).fill('cat').join(' ');
    expect(checkWords(words(MAX_PAINTING_WORDS))).toBe('ok');
    expect(checkWords(words(MAX_PAINTING_WORDS + 1))).toBe('long');
    expect(checkWords('a'.repeat(91))).toBe('long');
  });
});

it('keeps the words without emoji, hidden letters and extra spaces', () => {
  expect(cleanWords('  A  cat 🐈 on\u200B the\nmoon ')).toBe('A cat on the moon');
});
