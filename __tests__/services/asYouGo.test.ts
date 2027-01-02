/** KAN-708 — which tasks can stay open for a walk, and which answer comes picked. */
import { asksAsYouGo, asYouGoComesPicked, isAsYouGo } from '../../src/services/asYouGo';

it('is asked for places to visit, never for errands', () => {
  ['historical_landmark', 'viewpoint', 'church', 'museum', 'beach', 'park'].forEach(poi => expect(asksAsYouGo(poi)).toBe(true));
  ['supermarket', 'pharmacy', 'restaurant', 'store', undefined, null].forEach(poi => expect(asksAsYouGo(poi)).toBe(false));
});

it('says nothing once the task has moved to another kind of place', () => {
  expect(isAsYouGo({ asYouGo: true, poi: 'historical_landmark' })).toBe(true);
  expect(isAsYouGo({ asYouGo: true, poi: 'cafe' })).toBe(false);
  expect(isAsYouGo({ poi: 'historical_landmark' })).toBe(false);
});

it.each([
  'See landmarks', 'See landmarks in Belém', 'Visit some old churches', 'See a landmark', 'Explore the city', 'Ver pontos de interesse',
  'Ver monumentos no Porto', 'Visitar igrejas', 'Ver um miradouro', 'Passear', '',
])('"%s": as you go', title => expect(asYouGoComesPicked(title, 'historical_landmark')).toBe(true));

it.each([
  'See Torre de Belém', 'Visit the Jerónimos monastery', 'Go to the park', 'Walk in the park', 'Ver a Torre de Belém', 'Ir ao parque', 'Visitar o Castelo de São Jorge',
])('"%s": just one', title => expect(asYouGoComesPicked(title, 'park')).toBe(false));

it.each(['museum', 'beach'])('a %s is usually the whole plan', poi => expect(asYouGoComesPicked('See some', poi)).toBe(false));
