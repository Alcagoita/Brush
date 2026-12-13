import { COPY, __getCopyLanguageForTests, setCopyLanguage, countWord } from '../../src/constants/copy';

describe('COPY language switching', () => {
  beforeEach(() => {
    setCopyLanguage('en');
  });

  afterEach(() => {
    setCopyLanguage('en');
  });

  it('reads nested values from the active dictionary and tracks current language', () => {
    expect(__getCopyLanguageForTests()).toBe('en');
    expect(COPY.challenge.goalTypeLabel(3)).toBe('First to brush away 3 tasks');

    setCopyLanguage('pt-PT');
    expect(__getCopyLanguageForTests()).toBe('pt-PT');
    expect(COPY.challenge.goalTypeLabel(3)).toBe('Primeiro a tratar 3 tarefas');

    setCopyLanguage('en');
    expect(__getCopyLanguageForTests()).toBe('en');
    expect(COPY.challenge.goalTypeLabel(3)).toBe('First to brush away 3 tasks');
  });
});

describe('COPY — notification preferences', () => {
  beforeEach(() => {
    setCopyLanguage('en');
  });

  afterEach(() => {
    setCopyLanguage('en');
  });

  it('keeps the English notification preferences block distinct from pt-PT', () => {
    const keys = [
      'screenTitle',
      'backA11y',
      'loadingA11y',
      'sectionWhenOut',
      'sectionDaily',
      'sectionFromPeople',
      'proximityLabel',
      'proximitySublabel',
      'exitPromptLabel',
      'exitPromptSublabel',
      'eodLabel',
      'eodSublabel',
      'reminderTimeLabel',
      'sharedTasksLabel',
      'sharedTasksSublabel',
    ] as const;

    setCopyLanguage('en');
    const englishValues = keys.map(key => COPY.notificationPreferences[key]);
    const englishReminderTime = COPY.notificationPreferences.reminderTimeA11y('20:00');

    setCopyLanguage('pt-PT');
    keys.forEach((key, index) => {
      expect(englishValues[index]).not.toBe(COPY.notificationPreferences[key]);
    });
    expect(englishReminderTime).not.toBe(COPY.notificationPreferences.reminderTimeA11y('20:00'));
  });

  it('renders section labels in sentence case, not ALL CAPS (KAN-303, AC8)', () => {
    for (const lang of ['en', 'pt-PT'] as const) {
      setCopyLanguage(lang);
      for (const label of [
        COPY.notificationPreferences.sectionWhenOut,
        COPY.notificationPreferences.sectionDaily,
        COPY.notificationPreferences.sectionFromPeople,
      ]) {
        expect(label).toMatch(/[a-z]/);
        expect(label).not.toBe(label.toUpperCase());
      }
    }
  });
});

describe('COPY — pt-PT localized count strings', () => {
  beforeEach(() => {
    setCopyLanguage('pt-PT');
  });

  afterEach(() => {
    setCopyLanguage('en');
  });

  it('uses singular and plural forms for Today and Nearby labels', () => {
    expect(COPY.today.leftCount(1)).toBe('Falta 1');
    expect(COPY.today.leftCount(4)).toBe('Faltam 4');
    expect(COPY.today.nearbyCount(1)).toBe('1 Local');
    expect(COPY.today.nearbyCount(3)).toBe('3 Locais');
    expect(COPY.nearbyCard.headerLabel).toBe('Na proximidade');
    expect(COPY.nearbyCard.placesCount(1)).toBe('1 Local');
    expect(COPY.nearbyCard.placesCount(2)).toBe('2 Locais');
    expect(COPY.nearbyCard.openInMaps).toBe('Abrir no Mapas');
    expect(COPY.nearbyCard.openInMapsA11y('Continente')).toBe('Abrir Continente no Mapas');
    expect(COPY.nearbyCard.tryAnotherPlace).toBe('Tentar outro local');
    expect(COPY.nearbyCard.refreshUpdated).toBe('Atualizado');
    expect(COPY.nearbyCard.refreshFailed).toBe('Falhou');
    expect(COPY.nearbyCard.alsoClose).toBe('Também perto');
  });

  it('says pincelada and tratar, and localizes achievements tiers', () => {
    expect(COPY.achievements.earnedSection(3)).toBe('DESBLOQUEADAS · 3');
    expect(COPY.achievements.onItsWay('Bronze')).toBe(' · Bronze está perto');
    expect(COPY.achievements.tierLabel('Tin')).toBe('Estanho');
    expect(COPY.achievements.tierLabel('Silver')).toBe('Prata');
    expect(COPY.achievements.tierLabel('Vibranium')).toBe('Vibrânio');
    expect(COPY.achievements.catalogue.firstBrushLabel).toBe('Primeira pincelada');
    expect(COPY.achievements.catalogue.firstBrushCondition).toBe('Trata da tua primeira tarefa');
    expect(COPY.achievements.catalogue.explorerCondition).toBe('Trata de 10 tarefas ligadas a um sítio');
  });
});

describe('COPY — attribution names every source that ships (KAN-451)', () => {
  afterEach(() => {
    setCopyLanguage('en');
  });

  it.each(['en', 'pt-PT'] as const)('%s credits every source that ships and nothing that no longer does', (language) => {
    setCopyLanguage(language);
    const attribution = COPY.settings.footerAttribution;
    expect(attribution).toContain('Overture Maps Foundation');
    expect(attribution).toContain('OpenStreetMap');
    expect(attribution).toContain('MULTIBANCO');
    // Retired sources must not be credited: the footer is a licence statement, not a history.
    // KAN-605: Google's places are shown while a town is being built.
    expect(attribution).toContain('Google Maps');
    expect(attribution).not.toContain('Foursquare');
  });
});

describe('no English verb and no glyph in the copy (KAN-565)', () => {
  afterEach(() => { setCopyLanguage('en'); });

  /** Every string the dictionary can produce; functions are called with sample values. */
  function strings(node: unknown, out: string[] = []): string[] {
    if (typeof node === 'string') { out.push(node); }
    else if (typeof node === 'function') {
      try { strings((node as (...args: unknown[]) => unknown)(2, 'x', 2), out); } catch { /* needs a richer argument */ }
    } else if (node && typeof node === 'object') {
      Object.keys(node).forEach(key => strings((node as Record<string, unknown>)[key], out));
    }
    return out;
  }

  it('pt-PT never says brush, except in the name Brush Away', () => {
    setCopyLanguage('pt-PT');
    const all = strings(COPY);
    expect(all.length).toBeGreaterThan(500);
    const english = all.filter(s => /\bbrush(ed|es)?\b|unbrush|traço/i.test(s.replace(/Brush Away/g, '')));
    expect(english).toEqual([]);
  });

  it.each(['en', 'pt-PT'] as const)('%s has no emoji or check glyph', (language) => {
    setCopyLanguage(language);
    expect(strings(COPY).filter(s => /[\u{1F300}-\u{1FAFF}\u2713\u2714]/u.test(s))).toEqual([]);
  });

  it('counts friends in Portuguese', () => {
    setCopyLanguage('pt-PT');
    expect(COPY.friendPicker.sendAtLeastOneA11y(1)).toBe('Enviar a 1 amigo');
    expect(COPY.friendPicker.sendAtLeastOneA11y(2)).toBe('Enviar a 2 amigos');
    expect(COPY.friendPicker.sendButton).toBe('Enviar');
  });
});

describe('centre notification copy (KAN-515)', () => {
  afterEach(() => setCopyLanguage('en'));

  it('names the centre and spells the count out, in English', () => {
    setCopyLanguage('en');
    expect(COPY.notification.centreTitle('Alma Shopping')).toBe('Alma Shopping');
    expect(COPY.notification.centreBody(1)).toBe("One waiting here. I'll show you the floor.");
    expect(COPY.notification.centreBody(3)).toBe("Three waiting here. I'll show you the floors.");
    expect(COPY.notification.centreBody(9)).toBe("Nine waiting here. I'll show you the floors.");
    expect(COPY.notification.centreBody(12)).toBe("12 waiting here. I'll show you the floors.");
  });

  it('reads the same in Portuguese (pt-PT)', () => {
    setCopyLanguage('pt-PT');
    expect(COPY.notification.centreBody(1)).toBe('Uma à espera aqui. Mostro-te o piso.');
    expect(COPY.notification.centreBody(2)).toBe('Duas à espera aqui. Mostro-te os pisos.');
    expect(COPY.notification.centreBody(3)).toBe('Três à espera aqui. Mostro-te os pisos.');
    expect(COPY.notification.centreBody(12)).toBe('12 à espera aqui. Mostro-te os pisos.');
  });
});

// KAN-520: British spelling, and "mode" is a banned word.
describe('COPY — no English text says "mall" or "mode"', () => {
  afterEach(() => { setCopyLanguage('en'); });

  it('holds for every string and every template', () => {
    setCopyLanguage('en');
    const offending: string[] = [];
    const walk = (value: unknown, path: string) => {
      if (typeof value === 'string') {
        if (/\b(malls?|mode)\b/i.test(value)) { offending.push(`${path}: ${value}`); }
      } else if (typeof value === 'function') {
        walk((value as (...args: unknown[]) => unknown)('X', 'Y', 2, 3), `${path}()`);
      } else if (value && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) { walk(child, `${path}.${key}`); }
      }
    };
    walk(COPY, 'COPY');
    expect(offending).toEqual([]);
  });
});

describe('countWord (KAN-520)', () => {
  afterEach(() => { setCopyLanguage('en'); });

  it('spells one to nine and uses digits from ten', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 23].map(n => countWord(n, 'en'))).toEqual(
      ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', '10', '23']);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 23].map(n => countWord(n, 'pt-PT'))).toEqual(
      ['Uma', 'Duas', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove', '10', '23']);
  });

  it('writes the centre card count as words, and leaves the notification as it was', () => {
    setCopyLanguage('en');
    expect(COPY.mallNearbyCard.waitingHere(3)).toBe('Three waiting here');
    expect(COPY.mallNearbyCard.waitingHere(12)).toBe('12 waiting here');
    expect(COPY.notification.centreBody(1)).toBe("One waiting here. I'll show you the floor.");
    expect(COPY.notification.centreBody(3)).toBe("Three waiting here. I'll show you the floors.");
    setCopyLanguage('pt-PT');
    expect(COPY.mallNearbyCard.waitingHere(1)).toBe('Uma à espera aqui');
    expect(COPY.notification.centreBody(2)).toBe('Duas à espera aqui. Mostro-te os pisos.');
  });
});

describe('COPY — a day out (KAN-414)', () => {
  afterEach(() => {
    setCopyLanguage('en');
  });

  function strings(): string[] {
    const block = COPY.goOut as Record<string, unknown>;
    const numberFirst = new Set(['knownCount', 'bringAlong']);
    return Object.entries(block).map(([key, value]) => {
      if (typeof value !== 'function') { return String(value); }
      const fn = value as (...a: unknown[]) => string;
      return numberFirst.has(key) ? fn(3, 'Belém') : fn('Florist', 'Belém');
    });
  }

  it('has the same keys in en and pt-PT', () => {
    const en = Object.keys(COPY.goOut).sort();
    setCopyLanguage('pt-PT');
    expect(Object.keys(COPY.goOut).sort()).toEqual(en);
  });

  it.each(['en', 'pt-PT'] as const)('never says outing, plan, planner or itinerary in %s', lang => {
    setCopyLanguage(lang);
    for (const text of strings()) {
      expect(text).not.toMatch(/outing|\bplan|planner|itinerar|passeio|plano|roteiro/i);
    }
  });

  it('counts in words and keeps the singular, around the place (KAN-573)', () => {
    expect(COPY.goOut.knownCount(1, 'Belém')).toBe('I know one around Belém.');
    expect(COPY.goOut.knownCount(3, 'Belém')).toBe('I know three around Belém.');
    expect(COPY.goOut.knownCount(12, 'Belém')).toBe('I know 12 around Belém.');
    expect(COPY.goOut.knownPlenty('Belém')).toBe('I know plenty around Belém.');
    expect(COPY.goOut.noneKnown('Florist', 'Belém')).toBe("I don't know a florist around Belém yet.");
    expect(COPY.goOut.noneKnown('ATM', 'Belém')).toBe("I don't know an ATM around Belém yet.");
    // KAN-578: the landmark kinds are plural on chips, singular in a sentence.
    expect(COPY.goOut.noneKnown(COPY.poiCatalogSingular.heritage_landmark!, 'Belém')).toBe("I don't know a historic place around Belém yet.");
    expect(COPY.goOut.noneKnown(COPY.poiCatalogSingular.historical_landmark!, 'Belém')).toBe("I don't know a landmark around Belém yet.");
    expect(COPY.goOut.bringAlong(1)).toBe('I found one thing on your list you can do there');
    expect(COPY.goOut.bringAlong(2)).toBe('I found two things on your list you can do there');
    setCopyLanguage('pt-PT');
    // No preposition before a name in pt-PT: "por lá" ahead, "por aqui" standing there.
    expect(COPY.goOut.knownCount(1, 'Porto')).toBe('Conheço um sítio por lá.');
    expect(COPY.goOut.knownCount(2, 'Porto', true)).toBe('Conheço dois sítios por aqui.');
    expect(COPY.goOut.knownPlenty('Porto')).toBe('Conheço muitos sítios por lá.');
    expect(COPY.goOut.noneKnown('Farmácia', 'Porto', true)).toBe('Ainda não conheço nenhum sítio destes por aqui.');
    expect(COPY.goOut.bringAlong(1)).toBe('Encontrei uma coisa da tua lista que podes fazer lá');
    expect(COPY.goOut.bringAlong(2)).toBe('Encontrei duas coisas da tua lista que podes fazer lá');
  });

  it.each(['knownCount', 'knownPlenty', 'noneKnown', 'keptHere', 'keptSoon', 'keptLater'] as const)(
    'never puts a preposition right before the place name in pt-PT: %s', key => {
      setCopyLanguage('pt-PT');
      const fn = COPY.goOut[key] as (...a: unknown[]) => string;
      const line = key === 'knownCount' ? fn(3, 'Porto') : key.startsWith('kept') && key !== 'keptHere' ? fn('Sábado', 'Porto') : fn('Porto', 'Porto');
      expect(line).not.toMatch(/\b(em|de|a|por|para|no|na|do|da|ao) Porto\b/);
    });

  it('starts the morning notification with the day itself (KAN-573)', () => {
    expect(COPY.goOut.morningBody(0)).toBe("Today's the day.");
    expect(COPY.goOut.morningBody(2)).toBe("Today's the day. Two things waiting.");
    setCopyLanguage('pt-PT');
    expect(COPY.goOut.morningBody(0)).toBe('É hoje.');
    expect(COPY.addSheetTabs.goOutA11y).toBe('Ir a algum lado');
  });

  it.each(['en', 'pt-PT'] as const)('carries no banned UI word in %s (CLAUDE.md Voice)', lang => {
    setCopyLanguage(lang);
    const banned = /\b(poi|cache|snapshot|mode|geofence|optimi[sz]e|itinerary|overdue|missed|skipped|expired|deadline|edit|manage|archive|history|best|optimal|recommended)\b/i;
    const text = [
      ...strings(),
      ...Object.values(COPY.goOut.find).map(v => {
        if (typeof v !== 'function') { return String(v); }
        const fn = v as (...a: unknown[]) => string;
        // Number-led lines first; the word-led ones (partial, cityFirst, areaA11y) take words.
        try { return fn(3, 10, null, false); } catch { return fn('cafes', 'bakery', 'About 1 km'); }
      }),
    ];
    for (const line of text) {
      expect(line).not.toMatch(banned);
      // "Passeio" only as the tab label.
      expect(line).not.toMatch(/passeio/i);
    }
  });
});

describe('COPY — a day out on its day (KAN-415)', () => {
  afterEach(() => {
    setCopyLanguage('en');
  });

  it('has the same keys in en and pt-PT', () => {
    const en = Object.keys(COPY.dayLive).sort();
    setCopyLanguage('pt-PT');
    expect(Object.keys(COPY.dayLive).sort()).toEqual(en);
  });

  it.each(['en', 'pt-PT'] as const)('never says outing, plan, planner or itinerary in %s (AC 14)', lang => {
    setCopyLanguage(lang);
    const texts = Object.values(COPY.dayLive).flatMap(value => (
      typeof value === 'function' ? (['morning', 'afternoon', 'evening'] as const).map(part => value(part)) : [value]
    ));
    for (const text of texts) {
      expect(text).not.toMatch(/outing|\bplan|planner|itinerar|passeio|plano|roteiro/i);
    }
  });

  it('ends the day in the words of the ticket', () => {
    expect(COPY.dayLive.end).toBe("That's the day");
    expect(COPY.dayLive.windowAfternoon).toBe('This afternoon');
    setCopyLanguage('pt-PT');
    expect(COPY.dayLive.end).toBe('Por hoje é tudo');
    expect(COPY.dayLive.windowAfternoon).toBe('Esta tarde');
    expect(COPY.dayLive.noWindow).toBe('Hoje');
  });
});

describe('COPY — days out in the Trips tab (KAN-417)', () => {
  afterEach(() => { setCopyLanguage('en'); });

  const strings = () => [
    COPY.places.emptyPlanned,
    COPY.places.dayThings(1), COPY.places.dayThings(4), COPY.places.dayThings(12),
    COPY.places.dayWhen('Saturday'), COPY.places.dayWhen('Saturday', 'afternoon'), COPY.places.dayWhen('Saturday', 'allDay'),
    COPY.places.forgetDayConfirm,
  ];

  it.each(['en', 'pt-PT'] as const)('never says outing, plan, planner or itinerary in %s (AC 12)', lang => {
    setCopyLanguage(lang);
    for (const text of strings()) {
      expect(text).toBeTruthy();
      expect(text).not.toMatch(/outing|\bplan|planner|itinerar|passeio|plano|roteiro/i);
    }
  });

  it('says the waiting card in both languages', () => {
    expect(COPY.places.dayThings(4)).toBe('Four things');
    expect(COPY.places.dayThings(1)).toBe('One thing');
    expect(COPY.places.dayWhen('Saturday', 'afternoon')).toBe('Saturday afternoon');
    expect(COPY.places.emptyPlanned).toBe("Tell me where you're going and I'll get to know it first.");
    setCopyLanguage('pt-PT');
    expect(COPY.places.dayThings(4)).toBe('Quatro coisas');
    expect(COPY.places.dayThings(1)).toBe('Uma coisa');
    expect(COPY.places.dayWhen('Sábado', 'afternoon')).toBe('Sábado à tarde');
    expect(COPY.places.emptyPlanned).toBe('Diz-me para onde vais e eu fico a conhecer primeiro.');
  });
});

describe('COPY — the cluster row and the Lantern line (KAN-504)', () => {
  afterEach(() => { setCopyLanguage('en'); });

  it('spells the count as a word up to nine, digits from ten', () => {
    expect(COPY.clusterRow.clusterTitle(2)).toBe('Two of these are close together');
    expect(COPY.clusterRow.clusterTitle(9)).toBe('Nine of these are close together');
    expect(COPY.clusterRow.clusterTitle(10)).toBe('10 of these are close together');
  });

  it('uses the feminine count in pt-PT', () => {
    setCopyLanguage('pt-PT');
    expect(COPY.clusterRow.clusterTitle(2)).toBe('Duas destas ficam perto umas das outras');
    expect(COPY.clusterRow.clusterTitle(3)).toBe('Três destas ficam perto umas das outras');
  });

  it('names the nearest kind with the right article, and none in pt-PT', () => {
    expect(COPY.clusterRow.nearestTitle('Pharmacy')).toBe('Nearest is a pharmacy');
    expect(COPY.clusterRow.nearestTitle('Optician')).toBe('Nearest is an optician');
    expect(COPY.clusterRow.nearestTitle('ATM')).toBe('Nearest is an ATM');
    setCopyLanguage('pt-PT');
    expect(COPY.clusterRow.nearestTitle('Farmácia')).toBe('Mais perto: farmácia');
  });

  it('says every distance loosely and never as travel', () => {
    const lines = (): string[] => [
      COPY.lantern.nothingNear,
      COPY.clusterRow.clusterTitle(3),
      COPY.clusterRow.nearestTitle('Pharmacy'),
      COPY.clusterRow.about('900 m'),
      COPY.clusterRow.clusterA11y(3, '900 m'),
      COPY.clusterRow.nearestA11y('Pharmacy', '600 m'),
    ];
    expect(COPY.clusterRow.about('900 m')).toBe('about 900 m');
    for (const line of lines()) {
      expect(line).not.toMatch(/\baway\b|from here|from home|outing|—/i);
    }
    setCopyLanguage('pt-PT');
    expect(COPY.clusterRow.about('900 m')).toBe('cerca de 900 m');
    for (const line of lines()) {
      expect(line).not.toMatch(/\ba cerca\b|daqui|de casa|—/i);
    }
  });
});

describe('KAN-506 copy — the day the user set', () => {
  afterEach(() => setCopyLanguage('en'));

  it('says what the notification says, in both languages', () => {
    expect(COPY.today.wantedToday(1)).toBe('You wanted this today');
    expect(COPY.today.wantedToday(3)).toBe('You wanted these today');
    expect(COPY.datedTaskHandoff.multipleBody).toBe(COPY.today.wantedToday(2));
    setCopyLanguage('pt-PT');
    expect(COPY.today.wantedToday(1)).toBe('Querias isto hoje');
    expect(COPY.today.wantedToday(3)).toBe('Querias estas coisas hoje');
    expect(COPY.datedTaskHandoff.multipleBody).toBe(COPY.today.wantedToday(2));
  });
});

describe('KAN-507 copy — a trip that starts soon', () => {
  afterEach(() => setCopyLanguage('en'));

  it('says the first half of the subtitle without an end date, in both languages', () => {
    expect(COPY.tripPlanner.tripUpcomingRowSubtitle('15 Dec').startsWith(`${COPY.tripPlanner.tripUpcomingRowSubtitleOpen} · `)).toBe(true);
    expect(COPY.tripPlanner.tripSoonA11y('Faro')).toBe('Off to Faro soon — see your trips');
    setCopyLanguage('pt-PT');
    expect(COPY.tripPlanner.tripUpcomingRowSubtitle('15 dez').startsWith(`${COPY.tripPlanner.tripUpcomingRowSubtitleOpen} · `)).toBe(true);
    expect(COPY.tripPlanner.tripSoonA11y('Faro')).toBe('Vou a Faro em breve — ver as tuas viagens');
  });
});

describe('KAN-508 copy — the light as the door to Places I know', () => {
  afterEach(() => setCopyLanguage('en'));

  it('has the hint and the row sublabel in both languages, never naming the Lantern', () => {
    expect(COPY.lantern.firstDaysHint).toBe('Tap the light to see the places I know.');
    expect(COPY.places.rowSublabel).toBe('Your favourites, your usuals and your trips.');
    setCopyLanguage('pt-PT');
    expect(COPY.lantern.firstDaysHint).toBe('Toca na luz para veres os sítios que conheço.');
    expect(COPY.places.rowSublabel).toBe('Os teus favoritos, os teus habituais e as tuas viagens.');
    expect(COPY.lantern.firstDaysHint.toLowerCase()).not.toMatch(/lanterna/);
    setCopyLanguage('en');
    expect(COPY.lantern.firstDaysHint.toLowerCase()).not.toMatch(/lantern/);
  });
});

describe('KAN-509 copy — the Lantern calls', () => {
  afterEach(() => setCopyLanguage('en'));

  it('names the place first in both languages, with no dash and no number', () => {
    expect(COPY.lantern.favouriteNear('Café Marés')).toBe('Café Marés is close by. One of your favourites.');
    expect(COPY.lantern.newUsual('Café Marés', 'café')).toBe('Café Marés is your usual café now.');
    expect(COPY.lantern.callA11y('Alto do Rio', 'Café Marés is close by. One of your favourites.'))
      .toBe('Alto do Rio. Café Marés is close by. One of your favourites. See the places I know.');
    expect(COPY.lantern.placesPillA11y('Home')).toBe('Home. See the places I know.');
    setCopyLanguage('pt-PT');
    expect(COPY.lantern.favouriteNear('Café Marés')).toBe('Café Marés fica aqui perto. Um dos teus favoritos.');
    expect(COPY.lantern.newUsual('Farmácia Avenida', 'farmácia')).toBe('Farmácia Avenida passou a ser um dos teus habituais.');
    expect(COPY.lantern.callA11y('Casa', 'X fica aqui perto. Um dos teus favoritos.'))
      .toBe('Casa. X fica aqui perto. Um dos teus favoritos. Vê os sítios que conheço.');
    expect(COPY.lantern.placesPillA11y('Casa')).toBe('Casa. Vê os sítios que conheço.');
    for (const line of [COPY.lantern.favouriteNear('X'), COPY.lantern.newUsual('X', 'y'), COPY.lantern.placesPillA11y('X')]) {
      expect(line).not.toMatch(/[—–]|\d/);
    }
  });
});
