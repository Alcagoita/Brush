/**
 * dayBefore — KAN-530: which waiting day Today shows quietly, its words, and
 * when its one notification fires.
 */
import { setCopyLanguage } from '../../src/constants/copy';
import {
  DAY_SOON_DAYS, dayBeforeRow, heldLine, keptLine, morningFireAt, upcomingDay,
} from '../../src/services/dayBefore';
import type { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import type { Outing } from '../../src/types';

const TODAY = '2026-12-02'; // a Wednesday
const stamp = () => ({ toMillis: () => 1, toDate: () => new Date(2026, 11, 2, 12) }) as unknown as FirebaseFirestoreTypes.Timestamp;
const day = (id: string, date: string, over: Partial<Outing> = {}): Outing => ({
  id, destination: 'Belém', centerLat: 38.6971, centerLng: -9.2063, date, createdAt: stamp(), ...over,
});

afterEach(() => setCopyLanguage('en'));

describe('upcomingDay', () => {
  it('is three days', () => { expect(DAY_SOON_DAYS).toBe(3); });

  it('4 days before: absent; 3 days before: present', () => {
    expect(upcomingDay([day('a', '2026-12-06')], TODAY)).toBeNull();
    expect(upcomingDay([day('a', '2026-12-05')], TODAY)?.id).toBe('a');
  });

  it('the day itself before arrival: present; after arrival: absent (the section takes over)', () => {
    expect(upcomingDay([day('a', TODAY)], TODAY)?.id).toBe('a');
    expect(upcomingDay([day('a', TODAY, { arrivedAt: stamp() })], TODAY)).toBeNull();
  });

  it('two days waiting: the nearer one', () => {
    expect(upcomingDay([day('later', '2026-12-05'), day('sooner', '2026-12-03')], TODAY)?.id).toBe('sooner');
  });

  it('never an ended or past day', () => {
    expect(upcomingDay([day('old', '2026-11-30'), day('done', TODAY, { endedAt: stamp() })], TODAY)).toBeNull();
  });
});

describe('dayBeforeRow', () => {
  it('names the weekday, "tomorrow" and "today"', () => {
    expect(dayBeforeRow(day('a', '2026-12-05'), TODAY, 0, 'en').title).toBe('Belém on Saturday');
    expect(dayBeforeRow(day('a', '2026-12-03'), TODAY, 0, 'en').title).toBe('Belém tomorrow');
    expect(dayBeforeRow(day('a', TODAY), TODAY, 0, 'en').title).toBe('Belém today');
  });

  it('the sub-line counts in words, and is absent for an empty list', () => {
    expect(dayBeforeRow(day('a', TODAY), TODAY, 4, 'en').sub).toBe('Four things');
    expect(dayBeforeRow(day('a', TODAY), TODAY, 1, 'en').sub).toBe('One thing');
    expect(dayBeforeRow(day('a', TODAY), TODAY, 0, 'en')).not.toHaveProperty('sub');
  });

  it('speaks pt-PT', () => {
    setCopyLanguage('pt-PT');
    expect(dayBeforeRow(day('a', '2026-12-05'), TODAY, 4, 'pt-PT')).toMatchObject({ title: 'Belém no sábado', sub: 'Quatro coisas' });
    expect(dayBeforeRow(day('a', '2026-12-03'), TODAY, 0, 'pt-PT').title).toBe('Belém amanhã');
    expect(dayBeforeRow(day('a', TODAY), TODAY, 0, 'pt-PT').title).toBe('Belém hoje');
    expect(dayBeforeRow(day('a', '2026-12-07'), '2026-12-05', 0, 'pt-PT').title).toBe('Belém na segunda-feira');
  });

  it('uses none of the words the brand keeps out', () => {
    const words = [
      dayBeforeRow(day('a', TODAY), TODAY, 4, 'en'),
      dayBeforeRow(day('a', '2026-12-05'), TODAY, 1, 'en'),
    ].flatMap(row => [row.title, row.sub]).join(' ');
    expect(words).not.toMatch(/outing|plan|itinerary|forget|reminder|last chance/i);
  });
});

describe('morningFireAt', () => {
  it('is 09:00 local on the day', () => {
    const at = morningFireAt('2026-12-05', new Date(2026, 11, 2, 12))!;
    expect([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), at.getMinutes()]).toEqual([2026, 11, 5, 9, 0]);
  });

  it('is null once 09:00 has passed, so nothing is scheduled backwards', () => {
    expect(morningFireAt('2026-12-02', new Date(2026, 11, 2, 9, 30))).toBeNull();
  });
});

describe('keptLine (KAN-573): Keep says where the day went', () => {
  it('standing there: the day is on Today now', () => {
    expect(keptLine('Belém', TODAY, true, TODAY, 'en')).toBe('Belém, today. It sits above your list.');
  });

  it('inside the row window: today, tomorrow, or the weekday', () => {
    expect(keptLine('Belém', TODAY, false, TODAY, 'en')).toBe('Today in Belém. Leave it with me.');
    expect(keptLine('Belém', '2026-12-03', false, TODAY, 'en')).toBe('Tomorrow in Belém. Leave it with me.');
    expect(keptLine('Belém', '2026-12-05', false, TODAY, 'en')).toBe('Saturday in Belém. Leave it with me.');
    expect(DAY_SOON_DAYS).toBe(3);
  });

  it('further ahead: the full date, and where it waits', () => {
    expect(keptLine('Belém', '2026-12-06', false, TODAY, 'en')).toBe('Sunday 6 December in Belém. It waits in Places I know.');
  });

  it('when Keep started learning the place, says so instead (KAN-567)', () => {
    expect(keptLine('Belém', '2026-12-05', false, TODAY, 'en', true)).toBe("Saturday in Belém. I'll get to know it before then.");
    expect(keptLine('Belém', '2026-12-06', false, TODAY, 'en', true)).toBe("Sunday 6 December in Belém. I'll get to know it before then.");
    // Standing there, nothing is learned ahead: the line stays.
    expect(keptLine('Belém', TODAY, true, TODAY, 'en', true)).toBe('Belém, today. It sits above your list.');
  });

  it('says the same three in pt-PT', () => {
    setCopyLanguage('pt-PT');
    expect(keptLine('Belém', TODAY, true, TODAY, 'pt-PT')).toBe('Belém, hoje. Fica por cima da tua lista.');
    expect(keptLine('Belém', '2026-12-05', false, TODAY, 'pt-PT')).toBe('Belém, sábado. Deixa comigo.');
    expect(keptLine('Belém', '2026-12-20', false, TODAY, 'pt-PT')).toBe('Belém, domingo, 20 de dezembro. Fica à espera em Sítios que conheço.');
    // KAN-567: "a zona", never a pronoun that must agree with the name.
    expect(keptLine('Ericeira', '2026-12-05', false, TODAY, 'pt-PT', true)).toBe('Ericeira, sábado. Vou conhecer a zona antes disso.');
  });
});

describe('heldLine (KAN-596)', () => {
  it('"You\'re on" only once arrived; a waiting day is one you already have', () => {
    expect(heldLine(day('a', TODAY), TODAY, 'en', true)).toBe("You're on Belém today. Add to it?");
    expect(heldLine(day('a', TODAY), TODAY, 'en', false)).toBe('You already have Belém today. Add to it?');
    expect(heldLine(day('a', '2026-12-03'), TODAY, 'en', false)).toBe('You already have Belém tomorrow. Add to it?');
    expect(heldLine(day('a', '2026-12-05'), TODAY, 'en', false)).toBe('You already have Belém on Saturday. Add to it?');
    expect(heldLine(day('a', '2026-12-19'), TODAY, 'en', false)).toBe('You already have Belém on Saturday 19 December. Add to it?');
  });

  it('pt-PT: the name first, never after "em"; no/na by the weekday', () => {
    setCopyLanguage('pt-PT');
    expect(heldLine(day('a', TODAY), TODAY, 'pt-PT', true)).toBe('Belém, hoje. Já lá estás. Acrescentar?');
    expect(heldLine(day('a', TODAY), TODAY, 'pt-PT', false)).toBe('Já tens Belém hoje. Acrescentar?');
    expect(heldLine(day('a', '2026-12-05'), TODAY, 'pt-PT', false)).toBe('Já tens Belém no sábado. Acrescentar?');
    expect(heldLine(day('a', '2026-12-04'), TODAY, 'pt-PT', false)).toBe('Já tens Belém na sexta-feira. Acrescentar?');
  });
});
