/** KAN-707 — which two tasks can go together, and what they become. */
import { joined, placeTitle, taskToJoin, titleNamesPlace } from '../../src/services/joinTasks';
import { COPY, setCopyLanguage } from '../../src/constants/copy';
import { POI_CATALOG, type Task } from '../../src/types';
import { listStoreSubtypes } from '../../src/services/storeSubtypes';
import { listRestaurantFoodTypes } from '../../src/services/restaurantFoodTypes';
import { listFinancialServiceKinds } from '../../src/services/financialServiceKinds';

jest.mock('../../src/services/poiTypeCache', () => ({ localPoiLabel: (type: string) => `label of ${type}` }));

const at = (ms: number) => ({ toMillis: () => ms }) as Task['createdAt'];
const waiting = (over: Partial<Task> = {}): Task =>
  ({ id: 'w', title: 'Cough medicine', poi: 'pharmacy', done: false, createdAt: at(1), ...over } as Task);
const list = (...words: string[]) => Object.fromEntries(words.map((text, i) => [`l${i}`, { text, at: i }]));
const asked = (draft: Partial<Task>, ...tasks: Task[]) =>
  taskToJoin({ title: 'Toothpaste', poi: 'pharmacy', ...draft }, tasks)?.id;

afterEach(() => setCopyLanguage('en'));

describe('when it is offered', () => {
  it.each<[string, Partial<Task>, Partial<Task>]>([
    ['two things from a pharmacy', {}, {}],
    ['a kind of place with no list of its own', { poi: 'post' }, { poi: 'post' }],
    ['two sushi restaurants', { poi: 'restaurant', restaurantFoodType: 'sushi' }, { poi: 'restaurant', restaurantFoodType: 'sushi' }],
    ['two shoe shops', { poi: 'store', storeSubtype: 'shoes' }, { poi: 'store', storeSubtype: 'shoes' }],
    ['a shop kind an older task says only in its title', { poi: 'store', storeSubtype: 'shoes' }, { poi: 'store', title: 'Buy shoes' }],
    ['the same bank', { poi: 'bank', poiBrand: 'Santander' }, { poi: 'bank', poiBrand: 'Santander' }],
    ['the same shop', { poi: 'store', poiBrand: 'FNAC' }, { poi: 'store', poiBrand: 'FNAC' }],
    ['any gym, twice', { poi: 'gym' }, { poi: 'gym' }],
    ['the same gym name', { poi: 'gym', poiNameQuery: 'Ginásio Azul' }, { poi: 'gym', poiNameQuery: 'ginasio azul' }],
    ['the same gym name in another alphabet', { poi: 'gym', poiNameQuery: 'Спортзал №1' }, { poi: 'gym', poiNameQuery: 'спортзал 1' }],
    ['a title as long as a line', {}, { title: 'a'.repeat(200) }],
    ['the same financial service', { poi: 'financial_service', financialServiceKind: 'insurance' }, { poi: 'financial_service', financialServiceKind: 'insurance' }],
  ])('%s', (_, draft, other) => { expect(asked(draft, waiting(other))).toBe('w'); });

  it.each<[string, Partial<Task>, Partial<Task>]>([
    ['two kinds of place', {}, { poi: 'supermarket' }],
    ['sushi and pizza', { poi: 'restaurant', restaurantFoodType: 'sushi' }, { poi: 'restaurant', restaurantFoodType: 'pizza' }],
    ['two restaurants with no kind of food', { poi: 'restaurant', title: 'Dinner with Ana' }, { poi: 'restaurant', title: 'Lunch with Rui' }],
    ['shoes and books', { poi: 'store', storeSubtype: 'shoes' }, { poi: 'store', storeSubtype: 'books' }],
    ['a shop and a kind of shop', { poi: 'store', poiBrand: 'FNAC' }, { poi: 'store', storeSubtype: 'books' }],
    ['two different banks', { poi: 'bank', poiBrand: 'Santander' }, { poi: 'bank', poiBrand: 'BPI' }],
    ['a chain and any gym', { poi: 'gym', poiBrand: 'Solinca' }, { poi: 'gym' }],
    ['two gym names in another alphabet', { poi: 'gym', poiNameQuery: 'Спортзал' }, { poi: 'gym', poiNameQuery: 'Атлет' }],
    ['a gym name in another alphabet and any gym', { poi: 'gym', poiNameQuery: '健身房' }, { poi: 'gym' }],
    ['a gym name with no letters and any gym', { poi: 'gym', poiNameQuery: '+++' }, { poi: 'gym' }],
    ['an imported title too long for a line', {}, { title: 'a'.repeat(201) }],
    ['two financial services', { poi: 'financial_service', financialServiceKind: 'insurance' }, { poi: 'financial_service', financialServiceKind: 'central_bank' }],
    ['two castles', { poi: 'historical_landmark', title: 'Castle of Leiria' }, { poi: 'historical_landmark', title: 'Castle of Tomar' }],
    ['two museums', { poi: 'museum' }, { poi: 'museum' }],
    ['a brushed task', {}, { done: true }],
    ['one with a day', {}, { scheduledDate: '2027-01-02' }],
    ['one with a time', {}, { time: '10:00' }],
    ['one for a trip', {}, { tripId: 't' }],
    ['one for a day out', {}, { outingId: 'o' }],
    ['one sent to a friend', {}, { sharedWith: { uid: 'f', username: 'f', state: 'waiting' } }],
    ['one from a friend', {}, { sharedFrom: { uid: 'f', username: 'f', taskId: 'x' } }],
    ['a new title that only names the place', { title: 'Go to the pharmacy' }, {}],
  ])('never %s', (_, draft, other) => { expect(asked(draft, waiting(other))).toBeUndefined(); });

  it('offers the one with a list, else the newest', () => {
    const old = waiting({ id: 'old', createdAt: at(1) });
    const recent = waiting({ id: 'recent', createdAt: at(3) });
    const listed = waiting({ id: 'listed', title: 'Pharmacy', list: list('Plasters'), createdAt: at(2) });
    expect(asked({}, old, recent)).toBe('recent');
    expect(asked({}, old, listed, recent)).toBe('listed');
  });
});

describe('what the two become', () => {
  it('takes the place for a title and keeps both titles as things', () => {
    expect(joined(waiting(), 'Toothpaste')).toEqual({ title: 'Pharmacy', things: ['Cough medicine', 'Toothpaste'], place: { poi: 'pharmacy' } });
  });

  describe('with a list, only its things go in the one list, and its title goes to the notes', () => {
    const pills = { title: 'Fill a prescription', list: list('Pills') };

    it('the waiting one', () => {
      expect(joined(waiting(pills), 'Grab cough medicine'))
        .toEqual({ title: 'Pharmacy', things: ['Grab cough medicine'], notes: 'Fill a prescription', place: { poi: 'pharmacy' } });
    });

    it('the new one', () => {
      expect(joined(waiting(), 'Toothpaste', ['Plasters', 'Soap']))
        .toMatchObject({ things: ['Cough medicine', 'Plasters', 'Soap'], notes: 'Toothpaste' });
    });

    it('both, after the notes it had', () => {
      expect(joined(waiting({ ...pills, description: 'the blue ones' }), 'For the trip', ['Plasters']))
        .toMatchObject({ things: ['Plasters'], notes: 'the blue ones\nFill a prescription\nFor the trip' });
    });

    it('also when everything on it is painted', () => {
      const painted = { l1: { text: 'Pills', at: 1, painted: true, paintedAt: 2 } };
      expect(joined(waiting({ ...pills, list: painted }), 'Soap')).toMatchObject({ things: ['Soap'], notes: 'Fill a prescription' });
    });

    it('a title that names the place stays, and is no note', () => {
      const result = joined(waiting({ title: 'Pharmacy', list: list('Pills') }), 'Soap');
      expect(result).toMatchObject({ title: 'Pharmacy', things: ['Soap'] });
      expect(result).not.toHaveProperty('notes');
    });
  });

  it('keeps a title that already names the place, in either language, so a third thing joins the same task', () => {
    for (const title of ['Pharmacy', 'Go to the pharmacy', 'Farmácia']) {
      expect(joined(waiting({ title }), 'Toothpaste')).toMatchObject({ title, things: ['Toothpaste'] });
    }
  });

  it('keeps the kind an older task said only in the title that goes', () => {
    expect(joined(waiting({ title: 'Buy shoes', poi: 'store' }), 'Laces'))
      .toMatchObject({ title: 'Shoe shop', place: { poi: 'store', storeSubtype: 'shoes' } });
  });

  it.each([
    [{ poi: 'pharmacy' }, 'Pharmacy', 'Farmácia'],
    [{ poi: 'post' }, 'Post office', 'Correios'],
    [{ poi: 'bank', poiBrand: 'Santander' }, 'Santander', 'Santander'],
    [{ poi: 'gym', poiNameQuery: 'Ginásio Azul' }, 'Ginásio Azul', 'Ginásio Azul'],
    [{ poi: 'store', storeSubtype: 'shoes' }, 'Shoe shop', 'Sapataria'],
    [{ poi: 'restaurant', restaurantFoodType: 'portuguese' }, 'Portuguese restaurant', 'Restaurante português'],
    [{ poi: 'dentist' }, 'label of dentist', 'label of dentist'],
  ])('%j is titled in both languages', (place, en, pt) => {
    expect(placeTitle(place)).toBe(en);
    setCopyLanguage('pt-PT');
    expect(placeTitle(place)).toBe(pt);
  });

  it.each(['en', 'pt-PT'] as const)('every kind has a title in %s', lang => {
    setCopyLanguage(lang);
    const { shops, restaurants, financial } = COPY.placeTitles;
    expect(listStoreSubtypes().filter(kind => kind !== 'any' && !shops[kind])).toEqual([]);
    expect(listRestaurantFoodTypes().filter(kind => !restaurants[kind])).toEqual([]);
    expect(listFinancialServiceKinds().filter(kind => !financial[kind])).toEqual([]);
    expect(POI_CATALOG.filter(({ type }) => placeTitle({ poi: type }).startsWith('label of'))).toEqual([]);
  });
});

it.each([
  [{ title: 'Go to the shoe shop', poi: 'store', storeSubtype: 'shoes' }, true],
  [{ title: 'Go to the bank', poi: 'bank', poiBrand: 'Santander' }, true],
  [{ title: 'Go to the chemist', poi: 'pharmacy' }, true],
  [{ title: 'Buy shoes', poi: 'store', storeSubtype: 'shoes' }, false],
  [{ title: 'Cough medicine', poi: 'pharmacy' }, false],
  [{ title: 'Pharmacy' }, false],
])('%j names its place: %s', (task, names) => { expect(titleNamesPlace(task)).toBe(names); });
