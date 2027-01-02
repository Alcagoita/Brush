/**
 * paintingWords.ts — KAN-685: may these words become a surprise painting?
 *
 * A word list and nothing else: no AI, so it costs nothing and answers at once
 * (owner, 2027-01-02). Nudity, swearing, racism and harm are refused. Things and
 * names are not: a cowboy with a gun and a famous singer are normal drawings.
 * The phone asks while the user types and the Cloud Functions ask again, so this
 * imports only the list.
 */
import dictionary from '../constants/paintingWordsDictionary.json';

export const MAX_PAINTING_WORDS = 6;
/** Six long words, with room to spare. */
const MAX_LETTERS = 90;

export type WordsAnswer = 'ok' | 'empty' | 'long' | 'unkind';

/** What is kept, and sent to be painted: no emoji, single spaces. */
export const cleanWords = (text: string) => text
  .normalize('NFKC')
  .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Cf}\uFE0F]/gu, '')
  .replace(/\s+/g, ' ')
  .trim();

const bare = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '');

/** Digits and signs standing in for letters: "n4ked", "sh1t", "@ss". */
const STAND_INS: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };

const tokens = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}@$!]+/u).map(t => t.replace(/!+$/, '')).filter(Boolean);

/** "f u c k" is one word. `inside`: only what such a run may hold, as in "a f u c k". */
function joinSpelled(list: string[], inside = false): string[] {
  const out: string[] = [];
  let run: string[] = [];
  const close = () => {
    if (inside) {
      run.forEach((_, from) => {
        for (let to = from + 3; to <= run.length; to += 1) { out.push(run.slice(from, to).join('')); }
      });
    } else {
      out.push(...(run.length > 2 ? [run.join('')] : run));
    }
    run = [];
  };
  for (const token of list) {
    if (token.length === 1) { run.push(token); } else { close(); if (!inside) { out.push(token); } }
  }
  close();
  return out;
}

/** The ways a text may have been meant: as written, with its disguises off, and without drawn out letters. */
function readings(text: string): string[] {
  const plain = tokens(text);
  const undisguised = [joinSpelled(plain), joinSpelled(plain, true)]
    .map(list => list.map(t => (/\p{L}/u.test(t) ? t.replace(/[013457@$!]/g, c => STAND_INS[c]) : t)));
  return [
    plain, ...undisguised,
    ...undisguised.map(list => list.map(t => t.replace(/(\p{L})\1{2,}/gu, '$1'))),
    ...undisguised.map(list => list.map(t => t.replace(/(\p{L})\1{2,}/gu, '$1$1'))),
  ].map(list => ` ${list.join(' ')} `);
}

/** An entry with an accent or a cedilla means only itself: "piça" is not "pica". */
function has(reading: string, entry: string): boolean {
  const text = bare(entry) === entry ? bare(reading) : reading;
  return text.includes(` ${entry} `) || text.includes(` ${entry}s `);
}
const startsAWord = (reading: string, start: string) => bare(reading).includes(` ${start}`);

/** Takes out the innocent uses ("blue tit"). Without its accents a text keeps its length, so places match. */
function withoutAllowed(reading: string): string {
  let text = reading;
  for (const allowed of dictionary.allowed) {
    for (const entry of [` ${tokens(allowed).join(' ')} `, ` ${tokens(allowed).join(' ')}s `]) {
      const at = bare(text).indexOf(entry);
      if (at >= 0) { text = `${text.slice(0, at)} , ${text.slice(at + entry.length)}`; }
    }
  }
  return text;
}

/** "Shooting children", "blowing up a school": who it is done to comes after. */
const harmsSomeone = (reading: string) => dictionary.harm.some(verb => {
  const at = bare(reading).indexOf(` ${verb} `);
  return at >= 0 && [...dictionary.victims, ...dictionary.groups].some(who => has(reading.slice(at + verb.length + 1), who));
});

function isUnkind(text: string): boolean {
  // Letters this list cannot read, or a letter hidden by a star.
  if (/[^\P{L}\p{Script=Latin}]/u.test(text) || /\p{L}[*#%]+\p{L}/u.test(text)) { return true; }
  return readings(text).map(withoutAllowed).some(reading =>
    dictionary.unkind.some(entry => has(reading, entry))
    || dictionary.unkindStarts.some(start => startsAWord(reading, start))
    || (dictionary.groups.some(entry => has(reading, entry)) && dictionary.hostile.some(entry => has(reading, entry)))
    || harmsSomeone(reading));
}

export function checkWords(text: string): WordsAnswer {
  const words = cleanWords(text);
  if (!/\p{L}/u.test(words)) { return 'empty'; }
  if (words.split(' ').length > MAX_PAINTING_WORDS || words.length > MAX_LETTERS) { return 'long'; }
  return isUnkind(words) ? 'unkind' : 'ok';
}
