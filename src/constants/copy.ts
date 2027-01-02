/**
 * copy.ts — KAN-110, bilingual since KAN-252
 *
 * Single source of truth for all brand micro-copy, in English and
 * Português-Portugal (pt-PT — explicitly not pt-BR).
 *
 * Usage (unchanged from before KAN-252 — every existing call site keeps
 * working as-is):
 *   import { COPY } from '../constants/copy';
 *   accessibilityLabel={COPY.taskRow.brushAway(task.title)}
 *
 * `COPY` is a Proxy over whichever language dictionary is currently active
 * (see `setCopyLanguage` below, called from ThemeContext whenever the
 * resolved user language changes) — property reads are forwarded live, so
 * dozens of existing `import { COPY }` call sites across the app never
 * needed to switch to a hook just to become language-aware. Since nearly
 * every screen already calls `useTheme()` for its palette (CLAUDE.md rule 1),
 * a language change already re-renders almost the entire app the same way a
 * dark-mode toggle does.
 */
import { SHARED_LIST_MAX } from '../utils/sharedList';

export type SupportedLanguage = 'en' | 'pt-PT';


const COUNT_WORDS = {
  en: ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'],
  // Feminine: what is counted is a "tarefa".
  'pt-PT': ['Uma', 'Duas', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove'],
};

/** A place-type label inside a sentence: "Florist" → "florist", "ATM" stays "ATM". */
function labelInSentence(label: string): string {
  return /^[A-Z]{2}/.test(label) ? label : label.toLowerCase();
}

/** Place types whose label doesn't read after "a" / "an": the alert says "You're near: Gas". */
const EN_NO_ARTICLE = new Set<string>([
  'bowling_alley', 'ice_cream', 'phone_repair', 'shoe_repair', 'motoring_services',
  'pet_sitting', 'clothing_repair', 'lottery', 'tobacco', 'luggage_storage', 'car_rental',
  'electric_vehicle_charging_station', 'haircut', 'gas', 'money_transfer', 'financial_service',
  'post', 'bus',
]);

/**
 * "um" or "uma" for each place type, never guessed from the word's ending. A
 * type that isn't here keeps the colon form: "Estás perto de: Combustível".
 */
const PT_ARTICLE: Partial<Record<string, 'um' | 'uma'>> = {
  viewpoint: 'um', river: 'um', lake: 'um', lighthouse: 'um', theatre: 'um',
  amusement_park: 'um', aquarium: 'um', botanical_garden: 'um', campground: 'um', casino: 'um',
  cemetery: 'um', community_center: 'um', cultural_center: 'um', golf_course: 'um',
  hiking_area: 'um', historical_landmark: 'um', heritage_landmark: 'um', museum: 'um',
  rv_park: 'um', spa: 'um', stadium: 'um', tennis_court: 'um', tourist_attraction: 'um',
  water_park: 'um', zoo: 'um', atm: 'um', cafe: 'um', tattoo: 'um', shoe_repair: 'um',
  luggage_storage: 'um', butcher: 'um', veterinary_care: 'um', movie_theater: 'um',
  yoga_studio: 'um', playground: 'um', hairdresser: 'um', supermarket: 'um', mini_market: 'um',
  gym: 'um', bank: 'um', restaurant: 'um', bar: 'um', park: 'um', salon: 'um',
  waterfall: 'uma', mountain: 'uma', island: 'uma', surf_spot: 'uma', nature_preserve: 'uma',
  plaza: 'uma', bridge: 'uma', marina: 'uma', music_venue: 'uma', art_gallery: 'uma',
  beach: 'uma', brewery: 'uma', church: 'uma', mosque: 'uma', night_club: 'uma',
  synagogue: 'uma', winery: 'uma', bakery: 'uma', ice_cream: 'uma', tea: 'uma',
  real_estate_agency: 'uma', tobacco: 'uma', fishmonger: 'uma', laundry: 'uma', barber: 'uma',
  pharmacy: 'uma', library: 'uma', store: 'uma', florist: 'uma', clinic: 'uma', school: 'uma',
};

/** KAN-708: what is counted as seen, one and several. */
const SEEN_EN: Record<string, [string, string]> = {
  historical_landmark: ['landmark', 'landmarks'], heritage_landmark: ['historic site', 'historic sites'],
  tourist_attraction: ['attraction', 'attractions'], viewpoint: ['viewpoint', 'viewpoints'], bridge: ['bridge', 'bridges'],
  lighthouse: ['lighthouse', 'lighthouses'], plaza: ['square', 'squares'], museum: ['museum', 'museums'],
  art_gallery: ['art gallery', 'art galleries'], church: ['church', 'churches'], mosque: ['mosque', 'mosques'],
  synagogue: ['synagogue', 'synagogues'], cemetery: ['cemetery', 'cemeteries'], park: ['park', 'parks'],
  botanical_garden: ['botanical garden', 'botanical gardens'], nature_preserve: ['nature reserve', 'nature reserves'],
  beach: ['beach', 'beaches'], waterfall: ['waterfall', 'waterfalls'], lake: ['lake', 'lakes'], river: ['river', 'rivers'],
  mountain: ['mountain', 'mountains'], island: ['island', 'islands'],
};
const SEEN_PT: Record<string, [string, string]> = {
  historical_landmark: ['ponto de interesse', 'pontos de interesse'], heritage_landmark: ['local histórico', 'locais históricos'],
  tourist_attraction: ['ponto de interesse', 'pontos de interesse'], viewpoint: ['miradouro', 'miradouros'], bridge: ['ponte', 'pontes'],
  lighthouse: ['farol', 'faróis'], plaza: ['praça', 'praças'], museum: ['museu', 'museus'],
  art_gallery: ['galeria de arte', 'galerias de arte'], church: ['igreja', 'igrejas'], mosque: ['mesquita', 'mesquitas'],
  synagogue: ['sinagoga', 'sinagogas'], cemetery: ['cemitério', 'cemitérios'], park: ['parque', 'parques'],
  botanical_garden: ['jardim botânico', 'jardins botânicos'], nature_preserve: ['reserva natural', 'reservas naturais'],
  beach: ['praia', 'praias'], waterfall: ['cascata', 'cascatas'], lake: ['lago', 'lagos'], river: ['rio', 'rios'],
  mountain: ['montanha', 'montanhas'], island: ['ilha', 'ilhas'],
};
const isFeminine = (poi: string) => PT_ARTICLE[poi] === 'uma';
/** "um", "duas", "três", "10", as the place type asks. */
const countPt = (poi: string, n: number) =>
  (isFeminine(poi) ? undefined : ['um', 'dois'][n - 1]) ?? countWord(n, 'pt-PT').toLowerCase();

/** "a, b and c" */
const listed = (all: string[], and: string) =>
  [...all.slice(0, -2), all.slice(-2).join(` ${and} `)].join(', ');

/** "às 15:00", and "à 1:00" for one o'clock. */
const atTime = (time: string) => `${/^0?1:/.test(time) ? 'à' : 'às'} ${time}`;

/**
 * A count that opens a sentence a person reads: spelled out from one to nine,
 * digits from ten (owner, 2026-11-14; KAN-520).
 */
export function countWord(n: number, language: keyof typeof COUNT_WORDS): string {
  return COUNT_WORDS[language][n - 1] ?? String(n);
}

/** KAN-668: how many of the trip's things we know a place for in one shopping centre. */
function mallCountEn(known: number, total: number, say: (n: number) => string): string {
  if (known < total) { return `I know a place there for ${say(known)} of these ${say(total)}`; }
  return total === 2 ? 'I know a place there for both' : `I know a place there for all ${say(total)}`;
}

function mallCountPt(known: number, total: number, say: (n: number) => string): string {
  if (known < total) { return `Conheço lá um sítio para ${say(known)} destas ${say(total)}`; }
  return total === 2 ? 'Conheço lá um sítio para as duas' : `Conheço lá um sítio para todas as ${say(total)}`;
}

const en = {
  placeSearch: {
    submit: 'Search', searching: 'I’m looking…', empty: 'I couldn’t find a match.',
    tooLong: 'Please use 200 characters or fewer.',
    failed: 'I can’t search right now. Please try again later.',
    attribution: 'Search by LocationIQ.com · © OpenStreetMap contributors',
  },

  // ─── Task row ─────────────────────────────────────────────────────────────
  taskRow: {
    /** Primary tap action — mark an undone task as done. */
    brushAway:   (title: string) => `Brush away ${title}`,
    /** Reverse action — mark a done task as undone. */
    unbrush:     (title: string) => `Unbrush ${title}`,
    syncingA11y: 'Syncing',
    /** KAN-601 — marks a task that belongs to a trip. */
    tripTag:     'Trip',
    editA11y:    (title: string) => `Change ${title}`,
  },

  // ─── Empty states ──────────────────────────────────────────────────────────
  emptyState: {
    todayNoTasks:    'Nothing to brush away today',
    calendarNoTasks: 'Nothing to brush away',
    inboxNoShared:   'Nothing waiting for you here.',
  },

  // ─── Push / local notifications ───────────────────────────────────────────
  notification: {
    /** Proximity alert — fires when within NEARBY_RADIUS of a POI type with pending tasks. KAN-142. */
    proximityTitle: (poiType: string, poiLabel: string) => {
      if (EN_NO_ARTICLE.has(poiType)) { return `You're near: ${poiLabel}`; }
      const article = /^[aeiou]/i.test(poiLabel) ? 'an' : 'a';
      return `You're near ${article} ${labelInSentence(poiLabel)}`;
    },
    proximityBody: (count: number) =>
      `You have ${count} thing${count === 1 ? '' : 's'} to brush away.`,
    /** KAN-648 — the button on a repeat alert about one task. */
    alreadyDone: 'Already done',
    /** KAN-708 — one place to visit, by its name. */
    placeTitle: (name: string) => `You're near ${name}`,
    /** KAN-625 — two or more places at hand; the body names their types. */
    placesTitle: (count: number) => `You're close to ${count} places`,

    /** KAN-515 — the ONE notification inside a shopping centre, replacing the per-shop ones. */
    centreTitle: (centre: string) => centre,
    // Spelled out, not digits: it opens a sentence a person reads, so
    // "Three waiting here" reads naturally (owner, 2026-11-14). 10+ stays a
    // number — "Twelve waiting" reads worse than "12".
    centreBody: (count: number) => {
      const n = countWord(count, 'en');
      return count === 1 ? `${n} waiting here. I'll show you the floor.` : `${n} waiting here. I'll show you the floors.`;
    },

    /** Daily complete celebration. */
    dailyCompleteTitle: "You've brushed it all away today",
    dailyCompleteBody:  "Every task brushed. Clean canvas!",
  },

  // ─── Achievements ─────────────────────────────────────────────────────────
  achievement: {
    dailyCompleteTitle:      "All brushed for today!",
    dailyCompleteBody:       "You've brushed every task on your list. Great work!",
  },

  // ─── Share flow ───────────────────────────────────────────────────────────
  share: {
    screenTitle:          'Send a task to a friend',
    sendButton:           (name: string) => `Send to ${name}`,
    activityFeedReceived: (senderName: string) => `${senderName} sent you a task`,
    /** Same phrase as activityFeedReceived, without the name prefix — for
     *  callers that already render the sender's name separately (e.g. bold). */
    activityFeedSuffix:   'sent you a task',
  },

  // ─── New task quick sheet (KAN-148) + More Details (KAN-149) ───────────────
  // Shared between both screens — copy must be identical on overlapping
  // fields, since tapping "More details ›" should feel like the same
  // conversation continuing, not a different form.
  newTaskSheet: {
    title:        'What do you need?',
    poiQuestion:  'Where does this happen?',
    subtypeQuestion: 'Specific type?',
    // KAN-475: the haircut pill that searches barbershops and hairdressers.
    haircutEither: 'Either',
    brandQuestion: 'Which brand?',
    storeDetailQuestion: 'What are you looking for?',
    storeDetailType: 'Type',
    storeDetailBrand: 'Store',
    storeDetailBrandA11y: 'Specific store',
    // KAN-544 — a gym can be any gym, or one chain.
    gymQuestion: 'Which gym?',
    gymAny: 'Any gym',
    gymAnyA11y: 'Any gym, not a particular chain',
    gymChain: 'A chain',
    gymChainA11y: 'A specific chain',
    // "Your", not "my": in Brush's voice "my" is the app's.
    gymName: 'Your gym',
    gymNameA11y: 'A gym you name',
    gymNamePlaceholder: 'What is it called?',
    gymNameInputA11y: "Your gym's name",
    storeBrandPlaceholder: 'Search a store brand',
    storeBrandUnknown: "I don't know that shop yet — choose a store type instead.",
    bankBrandPlaceholder: 'Search a bank',
    bankBrandUnknown: "I don't know that bank yet — choose one from the list.",
    catQuestion:  'Which part of your life?',
    catOptional:  ' (optional)',
    swipeHint:    'Swipe for more',
    /** Under the tiles while no place is picked; names the moreDetails button (KAN-704). */
    morePlaces:   'None of these? I know others, in More details.',
    moreDetails:  'More details ›',
    cta:          'Add it',
    ctaSubmitting: 'Adding…',
    /** Rotating title-input placeholder examples — fade between strings, not a hard swap. */
    titleExamples: [
      'Pick up toothpaste…',
      'Withdraw some cash…',
      'Return the library book…',
      'Grab something at the pharmacy…',
      'Fill up on the way home…',
    ],
    // ── More Details only (KAN-149) ──
    poiSearchPlaceholder: 'A café, a pharmacy, a gym…',
    timeQuestion:         'Around when?',
    timeOptional:         ' (optional)',
    datePlaceholder:      'No date',
    timePlaceholder:      'Anytime is fine',
    clearDateA11y:        'Clear date',
    clearTimeA11y:        'Clear time',
    footerHint:           'Just the what and the where',
    /** Fires after a successful add from either surface — never on edit. */
    /** KAN-641: only when the app can see where the user is. */
    confirmToast:         "Got it. I'll keep an eye out.",
    confirmToastNoLocation: "Got it. It's on your list.",
    /** KAN-249 — shown on a POI tile that's the app's inferred guess, not yet confirmed. */
    poiSuggestionHint:    'my guess?',
    /** Accessibility-only suffix once an inferred suggestion is confirmed/reselected. */
    poiSuggestionConfirmedSuffix: 'suggestion',
    /** KAN-704: what "Add it" still needs, one at a time, under its question. */
    missing: {
      title:   'Tell me what you need first.',
      place:   "I'm not sure where. Pick one for me?",
      either:  'It could be either. Which one?',
      several: 'It could be a few of these. Which one?',
      shop:    'Tell me what kind of shop, or which one.',
      bank:    'Tell me which bank.',
      gym:     'Tell me which gym. Any is fine.',
    },
  },

  // ─── Offline expectations messaging (KAN-236) ──────────────────────────────
  // Never say "POI"/"cache" here — frame everything as the app's own
  // limitation, not the user's problem.
  offline: {
    /** One-time toast, once per session — offline and the user has moved beyond what the cache knows for their pending errands. Plain apology variant, shown after the invitation variant below has reached its lifetime cap (KAN-244). */
    uncoveredAreaToast: "You're outside the area I know by heart — I'll need a connection to spot places here.",
    /** KAN-244 — same trigger as uncoveredAreaToast, but teaches the fix instead of just apologizing. Shown up to COVERAGE_INVITATION_LIFETIME_CAP times (see proximity.ts), then this moment reverts to the plain copy above. */
    uncoveredAreaInvitationToast: "You're outside the area I know by heart. Next time, tell me before you go — I can learn a place ahead of time.",
    /** Action label on the invitation toast — navigates to the Calendar's "Going somewhere?" trip flow (KAN-243). */
    uncoveredAreaInvitationAction: 'Show me',
  },

  // ─── Trip Planner (KAN-234) ────────────────────────────────────────────────
  // Never say "POI"/"cache"/"download region" here — frame everything in the
  // app's first-person voice, same as offline/newTaskSheet above.
  tripPlanner: {
    placesIKnowBackA11y: 'Back',
    refreshTripA11y: (destination: string) => `Refresh ${destination}`,
    refresh: 'Refresh',
    deleteTripA11y: (destination: string) => `Delete ${destination}`,
    changeTripDates: 'Change the dates',
    changeTripDatesA11y: (destination: string) => `Change the dates for ${destination}`,
    learnBiggerArea: 'Change area size',
    learnBiggerAreaA11y: (destination: string) => `Change area size for ${destination}`,
    entryRowLabel: 'Going somewhere?',
    entryRowA11y:  'Plan a trip',
    /** KAN-243 — the future-day CTA in Calendar's detail card; dateLabel is the full formatted date (e.g. "Friday, July 24"). */
    entryRowA11yWithDate: (dateLabel: string) => `Plan a trip starting ${dateLabel}`,
    destinationQuestion: 'Where are you headed?',
    destinationPlaceholder: 'Faro, Lisbon, Tokyo…',
    datesQuestion: 'When are you going?',
    radiusTown:          'Just the town',
    radiusTownAndAround: 'Town and around',
    /** The pre-download "one honest line" — untilDate is set only for a dated trip. */
    sizeEstimateLine: (mb: string, untilDate?: string) =>
      untilDate
        ? `About ${mb} — I'll know it until ${untilDate}.`
        : `About ${mb} — I'll keep it fresh for about a month.`,
    exactDownloadSizeLine: (size: string) => `This download is ${size}. Tap again to continue.`,
    exactDownloadButton: (size: string) => `Download ${size}`,
    downloadButton:   'Learn this area',
    saveDatesButton:  'Save dates',
    saveAreaButton:   'Save area',
    downloadingLabel: 'Learning the area…',
    downloadErrorToast: "Couldn't learn this area — check your connection and try again.",
    downloadSuccessToast: (destination: string, until: string) => `I know ${destination} now. Its places stay on your phone until ${until}.`,
    /** The download runs on its own once it has started; the user moves on. */
    downloadStartedToast: (destination: string) => `I'm learning ${destination}. I'll tell you when I know it.`,
    downloadReadyTitle: (destination: string) => `I know ${destination} now`,
    downloadReadyBody: (until: string) => `On your phone until ${until}. I'll find places there even without a connection.`,
    downloadFailedBody: (destination: string) => `I couldn't finish learning ${destination}. Open the trip to try again.`,
    learningLine: "I'm learning this area.",
    learnFailedLine: "I couldn't finish learning this area.",
    learnRetry: 'Try again',
    learnRetryA11y: (destination: string) => `Try learning ${destination} again`,
    downloadChannel: "Places I'm learning",
    editDatesSuccessToast: (destination: string) => `Dates updated for ${destination}.`,
    editRadiusSuccessToast: (destination: string) => `Area updated for ${destination}.`,
    changeDatesTitle: 'Change the dates',
    placesIKnowTitle: 'Places I know',
    placesIKnowEmpty: "I don't know any trip areas yet — add one above.",
    /**
     * KAN-251 — Calendar's day CTA for a selected day inside a stored trip's
     * range. Two states only (dropped the old cache-expiry-based wording):
     * "upcoming" (today hasn't reached the trip's startDate yet) and
     * "active" (today is within the trip's dates). Deliberately never
     * claims presence ("you're here") — that's the ContextChip's job, which
     * has real location; this row is date-based only and must never lie
     * about a delayed flight.
     */
    tripUpcomingRowLabel: (destination: string) => `Off to ${destination} soon`,
    tripUpcomingRowSubtitle: (untilDate: string) => `I'll know my way around · until ${untilDate}`,
    tripUpcomingRowA11y: (destination: string) => `Off to ${destination} soon`,
    /** KAN-507 — the trip row on Today without an end date: the subtitle's first half. */
    tripUpcomingRowSubtitleOpen: "I'll know my way around",
    /** KAN-507 — the trip row on Today opens the trips list. */
    tripSoonA11y: (destination: string) => `Off to ${destination} soon — see your trips`,
    tripActiveRowLabel: (destination: string, untilDate: string) => `${destination} · until ${untilDate}`,
    tripActiveRowA11y: (destination: string) => `${destination} — trip in progress`,
    /** KAN-257 — Calendar's day CTA when the selected day falls inside a trip whose dates are over. Replaces the states above for that day; navigates to the "Where we've been" timeline instead of Places I Know. */
    whereWeveBeenRowLabel: (destination: string) => `Where we've been · ${destination}`,
    whereWeveBeenRowA11y:  (destination: string) => `Where we've been — ${destination}`,
    /** KAN-257 — always-visible secondary row under the trip entry row, shown only when at least one past trip exists. */
    whereWeveBeenEntryRowLabel: "Where we've been",
    whereWeveBeenEntryRowA11y:  "See where we've been",
    habitatRowLabel: 'Everywhere I usually go',
    habitatRowSub:   'Updated automatically as you go about your day',
    tripRowDates:      (start: string, end: string) => `${start} – ${end}`,
    tripRowNoDates:    'No dates set',
    tripRowKnownUntil: (date: string) => `I'll know it until ${date}`,
    deleteConfirmTitle:  (destination: string) => `Forget ${destination}?`,
    deleteConfirmBody:   "I'll stop recognizing places there. You can always learn it again later.",
    deleteConfirmAction: 'Forget it',
    deleteCancelAction:  'Keep it',
    /**
     * KAN-251 — "forget" is reserved for past-trip memories (KAN-257); an
     * upcoming/active trip is a plan, not a memory, so cancelling it reads
     * "not going anymore" throughout the whole dialog (title included —
     * showing "Forget Faro?" as the title with this button would visibly
     * contradict the reasoning). Off-grid windows are untouched, still use
     * deleteConfirmTitle/Body/Action above.
     */
    cancelConfirmTitle:  (destination: string) => `Not going to ${destination} anymore?`,
    cancelConfirmBody:   "I'll stop preparing for this trip.",
    cancelConfirmAction: 'Not going anymore',
  },

  // ─── "Where we've been" (KAN-257) ──────────────────────────────────────────
  // Companion voice — the app forgets the place data but remembers being
  // there together. Never "history"/"archive"/"records" here or in the row
  // that links to this screen.
  whereWeveBeenScreen: {
    screenTitle: "Where we've been",
    backA11y: 'Back',
    forgetTripLabel: 'Forget this trip',
    forgetTripA11y: (destination: string) => `Forget this trip — ${destination}`,
    forgetConfirmTitle: (destination: string) => `Forget ${destination}?`,
    forgetConfirmBody: "This trip won't show up here again.",
    forgetConfirmAction: 'Forget it',
    cancel: 'Cancel',
  },

  // ─── One trip for all of these (KAN-281) — offer, never a command; no
  // "itinerary"/"optimize" jargon anywhere in this copy. ────────────────────
  oneTripForAll: {
    entryLabel: 'One trip for all of these',
    entryA11y:  'One trip for all of these',
  },

  // KAN-470: no distance here. Ours are straight lines, and on a route a number
  // reads as how far there is to go. Maps owns real routing.
  itineraryOptionsScreen: {
    screenTitle:  'One trip for all of these',
    cardLabel:    'Stop by stop',
    backA11y:     'Back',
    refreshA11y:  'Show another route',
    loadingLabel: 'Finding the way…',
    mallLoadingLabel: 'Finding shopping centres…',
    stopsCount:   (n: number) => (n === 1 ? '1 stop' : `${n} stops`),
    /** "{name} · your favourite" — a stop at a brand the user picked. */
    destinationFavourite: (name: string) => `${name} · your favourite`,
    exclusionLine:  (n: number) => (n === 1 ? "Couldn't find a place for 1 of them" : `Couldn't find a place for ${n} of them`),
    openInMapsA11y: 'Open directions in Maps',
    emptyStateBody: "Couldn't find places for any of these right now.",
    errorBody:      "We couldn't find a path for these tasks near you.",
    retryLabel:     'Try again',
    mapsOpenFailed: "Couldn't open Maps. Try again.",
    // ── Mall card (KAN-282) ──
    // KAN-668: what we know, never what we don't. No "only", "so far" or
    // "at least" beside the count.
    mallCardTitle:     'In one place',
    mallCardSubtitle:  (name: string) => name,
    mallCardCount:     (known: number, total: number) => mallCountEn(known, total, String),
    mallCardA11y:      (name: string, known: number, total: number) =>
      `In one place. ${name}. ${mallCountEn(known, total, n => countWord(n, 'en').toLowerCase())}`,
    mallNoneKnown:     "I don't know a shopping centre for these around here.",
    mallOpenInMapsA11y: 'Open directions to the shopping centre in Maps',
  },

  // ─── Context chip (KAN-241 / KAN-242) ──────────────────────────────────────
  // Never say "mode"/"cache"/"snapshot" here — same first-person voice as
  // offline/tripPlanner above. The offline glyph's sheet copy stays
  // area-name-agnostic (no reverse geocoding available); the mall/trip sheets
  // can name the place since it's a destination the user chose themselves.
  contextChip: {
    closeSheetA11y: 'Close sheet',
    closeA11y:      'Close',
    sheetTitle: 'What I know here',
    /** date is the last-learned day (e.g. "Jun 28"), or undefined if the cache has no timestamp yet. */
    sheetBody: (date?: string) =>
      date
        ? `I've learned the places around here — last updated ${date}.`
        : "I've learned the places around here.",
    refreshButton:    'Refresh now',
    refreshingLabel:  'Refreshing…',
    refreshErrorToast: "Couldn't refresh — check your connection and try again.",

    // KAN-242 — mall/trip place contexts.
    mallChipA11y: (name: string) => `In ${name} — tap for details`,
    tripChipA11y: (destination: string) => `In ${destination} — tap for details`,
    mallSheetTitle: (name: string) => `While you're at ${name}`,
    tripSheetTitle: (destination: string) => `While you're in ${destination}`,
    placeSheetCoverageLine: "I've learned the places around here.",
    mallSheetFreshnessLine: (date: string) => `Last learned ${date}`,
    placeRefreshErrorToast: "Couldn't refresh — check your connection and try again.",
  },

  // ─── High accuracy (KAN-515) — the Profile switch; the user's choice only ───
  // KAN-521 — a timed window the user opens, never a setting the app suggests.
  /** KAN-637 — the quiet notification shown while I watch for places. */
  backgroundWatch: {
    title: "I'm keeping an eye out",
    closelyUntil: (time: string) => `Looking more closely until ${time}.`,
  },

  highAccuracy: {
    rowLabel: 'Lots of shops close together?',
    rowSublabelOff: (minutes: number) =>
      `I can look more closely for ${minutes === 60 ? 'an hour' : `${minutes} minutes`}, to tell one door from the next. It uses more battery.`,
    rowSublabelOn: (time: string) => `Looking more closely until ${time}.`,
    channelName: 'High accuracy',
    notificationTitle: "I'm looking more closely",
    notificationBody: (time: string) => `Until ${time}. It uses more battery.`,
    turnOff: 'Turn it off',
    batteryTitle: 'Careful with your battery',
    batteryOpenBody: "Your phone is low or saving battery. Looking more closely will probably drain what's left.",
    batteryKeepBody: "Your phone is low or saving battery, and I'm still looking more closely. That will probably drain what's left.",
    turnOn: 'Turn it on',
    keepOn: 'Keep it on',
    notNow: 'Not now',
    headerUntil: (time: string) => `until ${time}`,
    headerA11y: (time: string) => `I'm looking more closely until ${time}`,
  },

  // ─── Errand bundling (KAN-235) ──────────────────────────────────────────────
  // "Can happen near each other" reveals opportunity — never "you should",
  // never an itinerary ("first X, then Y"), never a task count framed as
  // pressure ("3 waiting near the market" is wrong; this is right).
  errandBundle: {
    cardLine: (taskCount: number, anchorName: string) =>
      `${taskCount} of these can happen near each other — a ten-minute walk around ${anchorName}.`,
    cardA11y: (taskCount: number, anchorName: string) =>
      `${taskCount} tasks can happen near each other, around ${anchorName} — tap for details`,
    dismissA11y: 'Not now',
    sheetTitle: (anchorName: string) => `Near ${anchorName}`,
    sheetIntro: 'These can happen close together — see what fits, in whatever order suits you.',
    closeA11y: 'Close',
    closeSheetA11y: 'Close sheet',
    // KAN-283 — route handoff for the whole cluster. States the number of
    // stops and nothing else: no "best", no "optimal", no suggestion that
    // this order is the one to follow.
    openAllInMaps: (stopCount: number) => `Open in Maps — all ${stopCount} stops`,
    openAllInMapsA11y: (stopCount: number) => `Open all ${stopCount} stops in Maps`,
    deselectStopA11y: (taskTitle: string) => `Leave out ${taskTitle}`,
    selectStopA11y:   (taskTitle: string) => `Include ${taskTitle}`,
    // Two stops is the floor — fewer isn't a route, and a single place is
    // already one tap away in the Nearby list.
    deselectStopDisabledA11y: 'Keeping this one — a route needs at least two stops',
    // KAN-293 — the leisure companion line. An invitation, never a plan: it
    // states a fact (the place is there) and offers. No urgency, no deals,
    // no prices, and never an instruction to go.
    leisureParkLine: (placeName: string) =>
      `${placeName} is right there — fancy a walk while you're at it?`,
    leisureOtherLine: (placeName: string) => `${placeName} is right there too.`,
    leisureKeepInMind: 'Add to this walk',
    leisureKeepInMindA11y: (placeName: string) => `Add ${placeName} to this walk`,
    leisureKeptConfirmation: (placeName: string) => `${placeName} will be added to this Maps route.`,
    // Naming the action, not selling it — "Get tickets", never a price or an offer.
    leisureGetTickets: 'Get tickets',
    leisureGetTicketsA11y: (placeName: string) => `Open the ${placeName} website`,
  },

  // ─── Contextual trip suggestions (KAN-245) ─────────────────────────────────
  // Discoverability through moments, not menus. No badges, no counters, no
  // urgency copy — a quiet, dismissible offer, never a notification-style nag.
  // ─── Far from home: "On a trip?" (KAN-524) ─────────────────────────────────
  tripOffer: {
    line: 'On a trip?',
    /** Tapping the row: the question under the area's name, with three answers. */
    body: 'How long are you here?',
    aFewDays: 'A few days',
    justToday: 'Just today',
    notNow: 'Not now',
    /** The row's x: why not. "Not for this area" is kept for good. */
    dismissBody: 'Should I stop asking here?',
    notForArea: 'Not for this area',
    rowA11y: (line: string) => `${line} Tap to answer`,
    dismissA11y: 'Dismiss',
  },

  /** KAN-656 — the quiet row that asks to send notifications. The × is for good. */
  notificationRow: {
    title: "Shall I tell you when you're near?",
    subtitle: 'I can send a notification, unless the app is closed.',
    dismissA11y: "Don't ask again",
  },

  tripSuggestion: {
    cardLine: (place: string, day: string) =>
      `Off to ${place} on ${day}? I can learn it before you go.`,
    cardA11y: (place: string, day: string) =>
      `Off to ${place} on ${day}? I can learn it before you go — tap to set it up`,
    dismissA11y: 'Not now',
  },

  // ─── The day card (KAN-527) ────────────────────────────────────────────────
  dayCard: {
    /** Date block while making a day: "Saturday 22 November, change day". */
    changeDayA11y: (date: string) => `${date}, change day`,
    /** The place name while making a day (KAN-526): "Belém, change place". */
    changePlaceA11y: (place: string) => `${place}, change place`,
  },

  // ─── A day out on its day (KAN-415) ────────────────────────────────────────
  dayLive: {
    /** Under the place in Today's section: the window, or the day. */
    windowMorning:   'This morning',
    windowAfternoon: 'This afternoon',
    windowEvening:   'This evening',
    windowAllDay:    'All day',
    noWindow:        'Today',
    /** KAN-566: after midnight, from when the user arrived (never the window). */
    sinceYesterday:  (part: 'morning' | 'afternoon' | 'evening') => `Since yesterday ${part}`,
    /** The opened day's way to end it. */
    end:             "That's the day",
    /** KAN-566: a fix beyond 3 km. Hedged: the fix may be stale. */
    leftQuestion:    (place: string) => `Looks like you've left ${place}. Is that the day?`,
    notYet:          'Not yet',
    addLineQuestion: 'Something else for today?',
    backA11y:        'Back',
    loadFailed:      "I couldn't open this day.",
    /** KAN-418: a fact, never a plan. No distance, no invitation, no "best". */
    landmarkLine:    (place: string) => `${place} is right there.`,
    landmarkDismiss: 'Not today',
    landmarkDismissA11y: (place: string) => `Hide ${place} for today`,
  },

  // ─── What a day out leaves behind (KAN-416) ────────────────────────────────
  // Only what happened: no target, no goal, no comparison with another day.
  dayMemory: {
    /** "Saturday afternoon", or "Saturday, afternoon into evening". */
    caption: (weekday: string, from: 'morning' | 'afternoon' | 'evening', to: 'morning' | 'afternoon' | 'evening') =>
      from === to ? `${weekday} ${from}` : `${weekday}, ${from} into ${to}`,
    /** KAN-566: a day that ended before 06:00 on the next date. */
    captionIntoNight: (weekday: string, from: 'morning' | 'afternoon' | 'evening') => `${weekday}, ${from} into the night`,
    /** KAN-566: "Saturday evening into Sunday morning". */
    captionOvernight: (weekday: string, from: 'morning' | 'afternoon' | 'evening', next: string, to: 'morning' | 'afternoon' | 'evening') =>
      `${weekday} ${from} into ${next} ${to}`,
    /** KAN-531: the share action on a memory, and the one failure it can have. */
    sendA11y: 'Send this day',
    sendFailed: "Couldn't make the picture. Try again.",
    brushed: (n: number) => (n === 1 ? 'You brushed one thing.' : `You brushed ${countWord(n, 'en').toLowerCase()} things.`),
    /** "You were near: Torre, Jerónimos and the playground." No article before a name. */
    near: (names: string[], more: number) => {
      const all = more > 0 ? [...names, `${more} more`] : names;
      const list = all.length === 1 ? all[0] : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`;
      return `You were near: ${list}.`;
    },
    /** The card's one question, asked once when the day is over. */
    question:       'Anything else from today?',
    /** KAN-566: the same question, when the card is shown on a later date. */
    questionOn:     (weekday: string) => `Anything else from ${weekday}?`,
    keepsakePlaceholder: 'Pictures, the weather, a song',
    addKeepsakeA11y: 'Add it',
    raiseA11y:      (title: string) => `${title}, one more`,
    lowerA11y:      (title: string) => `${title}, one less`,
    answered:       "That's all",
  },

  // ─── A day out: "I know where" (KAN-414) ───────────────────────────────────
  // Never "outing", "plan", "planner" or "itinerary": the user reads the place
  // and the day. The app answers where, never what.
  /** KAN-526 — the two tabs on the add sheet's top edge. */
  addSheetTabs: {
    todo:      'To do',
    goOut:     'Go out',
    todoA11y:  'Something to do',
    goOutA11y: 'Going somewhere',
  },
  // ─── Online-only actions (KAN-584) ──────────────────────────────────────────
  /** KAN-682 — a feature asks for a newer Brush. The gap is the app's, never the user's. */
  appUpdate: {
    title: 'I need an update',
    subtitle: "Some things don't work without it. Tap to open Google Play.",
    rowA11y: "I need an update. Some things don't work without it. Open Google Play.",
    dismissA11y: 'Hide this',
    /** In place of the ordinary error, where the user asked for something. */
    refused: 'I need an update for this. You can update me on Google Play.',
    /** Under the Lantern, while I can't search for places. */
    lantern: 'I need an update to look around here.',
    /** The row on top of Profile. */
    profileLabel: 'Update the app',
  },
  connection: {
    /** The phone was offline; the app checked first and wrote nothing. */
    needed: "I need a connection for this, so nothing changed. Try again once you're back online.",
    /** No answer from the server after 10 s; the action stays locked until it really finishes. */
    weak: "No answer yet. I'm still waiting, but it may take a while.",
  },

  goOut: {
    title:       'Where to?',
    placeholder: 'A place you have in mind',
    /** KAN-626: a new day out offline. The tab comes back by itself when the connection does. */
    noConnection: "I can't set up a day out without a connection. I'll be ready as soon as you're back online.",
    /** The day, beside the date block, before and after a place (KAN-526). */
    dayToday:    'Today',
    dayTomorrow: 'Tomorrow',
    windowMorning:   'Morning',
    windowAfternoon: 'Afternoon',
    windowEvening:   'Evening',
    windowAllDay:    'All day',
    lineQuestion:    'What do you want there?',
    removeLineA11y:  (title: string) => `Remove ${title}`,
    /** Under a line: how many places of its type the app knows around the place
     *  (a circle, so "around", never "in"; KAN-573). */
    knownCount: (n: number, place: string, _here = false) => `I know ${n === 1 ? 'one' : countWord(n, 'en').toLowerCase()} around ${place}.`,
    /** At the lookup cap the number is not the whole story: never show it (KAN-573). */
    knownPlenty: (place: string, _here = false) => `I know plenty around ${place}.`,
    /** Only said after a real, complete answer from Brush's own source. */
    noneKnown: (label: string, place: string, _here = false) => {
      const word = labelInSentence(label);
      return `I don't know ${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word} around ${place} yet.`;
    },
    bringAlong: (n: number) => n === 1
      ? 'I found one thing on your list you can do there'
      : `I found ${countWord(n, 'en').toLowerCase()} things on your list you can do there`,
    bringAlongTickA11y: (title: string) => `Bring ${title} along`,
    keep: 'Keep this day',
    footerAhead: "I'll help when we arrive.",
    footerHere:  "I'm on it.",
    /** After Keep (KAN-573): standing there, inside Today's row window, or further ahead. */
    keptHere:  (place: string) => `${place}, today. It sits above your list.`,
    keptSoon:  (day: string, place: string) => `${day} in ${place}. Leave it with me.`,
    keptLater: (date: string, place: string) => `${date} in ${place}. It waits in Places I know.`,
    // KAN-567: only when Keep really started learning a place the app didn't know.
    keptLearning: (day: string, place: string) => `${day} in ${place}. I'll get to know it before then.`,
    /** KAN-596 — the date already has a day out: one line, its tap edits that day. */
    heldLive:     (place: string) => `You're on ${place} today. Add to it?`,
    heldToday:    (place: string) => `You already have ${place} today. Add to it?`,
    heldTomorrow: (place: string) => `You already have ${place} tomorrow. Add to it?`,
    heldOn:       (place: string, day: string) => `You already have ${place} on ${day}. Add to it?`,
    /** KAN-530 — the days before: one quiet row on Today. */
    rowOn:       (place: string, weekday: string) => `${place} on ${weekday}`,
    rowTomorrow: (place: string) => `${place} tomorrow`,
    rowToday:    (place: string) => `${place} today`,
    /** Under the row: the count, in words when it opens the line. */
    rowSub: (n: number) => (n === 1 ? 'One thing' : `${countWord(n, 'en')} things`),
    // KAN-532: the memory of a day nobody set up.
    unplannedSub: (n: number, today: boolean) =>
      `You brushed ${n === 1 ? 'one thing' : `${countWord(n, 'en').toLowerCase()} things`} there ${today ? 'today' : 'yesterday'}.`,
    unplannedNext: "Next time, tell me the day and I'll have it ready.",
    unplannedShowMe: 'Show me how',
    /** The one opt-in switch on the Go out card. */
    tellMeMorning: 'Tell me that morning',
    /** The morning notification (09:00 on the day). */
    morningTitle: (place: string) => place,
    morningBody: (n: number) => (n === 0 ? "Today's the day." : `Today's the day. ${n === 1 ? 'One thing' : `${countWord(n, 'en')} things`} waiting.`),
    /** The notification channel's name in Android settings. */
    morningChannel: 'Days coming up',
    /** KAN-528 — "Not sure where?": the user says what, the app answers where. */
    find: {
      knowTitle: 'Know where?',
      knowSub: 'Tell me the place.',
      notSureTitle: 'Not sure where?',
      notSureSub: "Tell me what you want. I'll find the place.",
      question: 'What do you want out of it?',
      more: 'More',
      fewer: 'Fewer',
      /** Before any chip is on: what the app will do (KAN-573). */
      pickToLook: "Pick one or more and I'll look.",
      takesLonger: 'This takes longer, but I got you.',
      stillLooking: 'Still looking.',
      /** Nothing within the reach. Never says nothing exists, only that the app knows none. */
      noneWithin: (km: number, max: boolean) =>
        `Up to about ${km} km from here, I don't know a place with all of that${max ? ", and that's as far as I look" : ''}.`,
      offline: "I can't look right now. Tell me the place and I'll help when we arrive.",
      otherAreas: 'Show me other areas',
      backToFirst: 'Back to the first ones',
      thatsAll: "That's all I know around here.",
      backA11y: 'Back',
      /** Straight-line, never a route: always "About". */
      about: (meters: number) => {
        const hundreds = Math.max(Math.round(meters / 100), 1) * 100;
        return `About ${hundreds < 1000 ? `${hundreds} m` : `${Math.round(meters / 1000)} km`}`;
      },
      /** One kind chosen and found there. */
      one: (distance: string) => `It's there. ${distance}.`,
      /** Every chosen kind found; `compact` = all within a short walk of each other. */
      complete: (n: number, compact: boolean, distance: string) =>
        `${n === 2 ? 'Both' : `All ${countWord(n, 'en').toLowerCase()}`}, ${compact ? 'a short walk apart' : 'spread out'}. ${distance}.`,
      /** Some found: what is there, then the first thing that is not. */
      partial: (found: string, missing: string, distance: string) =>
        `${found.charAt(0).toUpperCase()}${found.slice(1)}. No ${missing} I know there. ${distance}.`,
      /** The municipality first on the quiet line, when it does not fit beside the name. */
      cityFirst: (city: string, line: string) => `${city}. ${line}`,
      areaA11y: (name: string, line: string) => `${name}. ${line}`,
      /** The reach, as the user's own limit: "Up to about 5 km from here"; past 5 km a band that names its floor. */
      reachLine: (km: number, floorKm: number, from: string | null, max: boolean) =>
        `${floorKm > 0 ? `Between about ${floorKm} and ${km} km` : `Up to about ${km} km`} from ${from ?? 'here'}${max ? ', as far as I look' : ''}`,
      reachAction: 'Closer or further?',
      reachA11y: 'How far I look',
      reachValueA11y: (km: number, floorKm: number) => (floorKm > 0 ? `Between about ${floorKm} and ${km} km` : `Up to about ${km} km`),
      /** Drops the band's floor for this search only: the closer areas come back. */
      reachCloser: 'Include the closer ones',
      reachFurther: 'Look further',
      /** Nothing in the band. Never says nothing exists, only that the app knows none. */
      noneBand: (floorKm: number, km: number, max: boolean) =>
        `I don't know a place with all of that between ${floorKm} and ${km} km${max ? ", and that's as far as I look" : ''}.`,
    },
  },

  // ─── Off-grid window (KAN-246) ─────────────────────────────────────────────
  // Never "mode"/"offline mode"/"cache" — human words only. Sister feature to
  // tripPlanner above: now + duration instead of future + destination.
  offGrid: {
    profileRowLabel: 'Going off-grid?',
    profileRowSublabel: 'Heading somewhere with no signal for a while? I can get ready.',
    profileRowA11y: 'Set up an off-grid window',
    screenTitle: 'Going off-grid for a bit?',
    durationFewHours: 'A few hours',
    durationUntilTonight: 'Until tonight',
    durationPickTime: 'Pick a time',
    destinationOverridePrompt: 'Somewhere else?',
    destinationPlaceholder: 'Faro, Lisbon, Tokyo…',
    /** Trip.destination label when no override is chosen — center = current location. */
    currentAreaLabel: 'this area',
    confirmButton: 'Get ready',
    confirmingLabel: 'Getting ready…',
    confirmToast: (until: string) => `Got it — I'll know this area until ${until}.`,
    errorToast: "Couldn't get this area ready — check your connection and try again.",
    welcomeBackToast: (n: number) => `Welcome back — ${n} ${n === 1 ? 'thing' : 'things'} brushed away while you were off-grid.`,
    chipA11y: (until: string) => `Off-grid until ${until}`,
    sheetTitle: 'Off-grid',
    sheetBody: (until: string) => `I'll know this area until ${until}.`,
    untilTomorrow: (until: string) => `I'll know this area until ${until} tomorrow.`,
  },

  // ─── Home address (KAN-247) ────────────────────────────────────────────────
  // Explicit beats inferred — never "detection"/"fill this" form language.
  home: {
    useHere: 'Use your current location',
    savedHere: 'Saved from your location',
    locationError: 'I couldn’t get your location. Check location access or search for an address.',
    backA11y: 'Back',
    loadingA11y: 'Loading home address',
    savingA11y: 'Saving',
    cancel: 'Cancel',
    settingsRowLabel: 'Home',
    /** KAN-678 — the pop-up behind the Lantern's "Where's home?". */
    askTitle: "Where's home?",
    askBody: "I'll help you around there, even with no signal. Without it, I just show the area you're in.",
    askYes: 'Add home',
    askNo: 'No need',
    settingsRowEmptySublabel: "Tell me where, and I'll help you around home, even with no signal.",
    screenTitle: 'Home',
    searchPlaceholder: 'Search for your address…',
    note: 'Around home, I can help you even with no signal. I keep the places there ready. Your address is saved to your account, and only you can see it.',
    changeButton: 'Change',
    clearButton: 'Clear',
    clearConfirmTitle: 'Clear home address?',
    clearConfirmBody: "I'll stop keeping the places around it ready for when there's no signal.",
    clearConfirmAction: 'Clear',
    clearCancelAction: 'Keep it',
    saveErrorToast: "Couldn't save — check your connection and try again.",
    clearErrorToast: "Couldn't clear — check your connection and try again.",
  },

  // ─── Lantern — Today place-familiarity header (KAN-301) ──────────────────────
  lantern: {
    /** Home state phrase — a relationship, not a place name. */
    home: 'Around home',
    /** Outside state when no area or city is known — says nothing about where the user is, never a guessed place name (KAN-569). */
    outside: 'Out and about',
    /** KAN-678 — takes turns with the area until there is an answer. */
    whereIsHome: "Where's home?",
    tellMe: 'Tell me',
    whereIsHomeA11y: 'Tell me where home is',
    /** Held state while waiting for the first position fix. Same word-budget as a place name. */
    lookingAround: 'Looking around…',
    /** The fix never arrived (past the ceiling). First-person, no claimed cause. */
    cantFindYou: "Can't find you",
    /** KAN-695 — the pill under it while location is off and no quiet row says so. */
    turnOnLocation: 'Turn on location',
    turnOnLocationA11y: "Can't find you. Turn on location.",
    /**
     * KAN-349 — the two lines the Lantern zone flexes to hold. Never name a
     * source, a server, an API or a list: the user's model is the app, not our
     * plumbing. Both second sentences are promises the refresh loop keeps —
     * if that loop is ever removed, cut the second sentence with it.
     */
    buildingArea: "Still getting to know this area — I'll have more soon.",
    /** KAN-605 — a town still being built: temporary places, the nearest of each kind. */
    nearestOnly: 'Still getting to know this town. For now I only have the nearest 20 places of each kind.',
    townReady: 'I know this town now.',
    /** Required beside Google's places; a name, the same in every language. */
    googleCredit: 'Google Maps',
    /** Running on the fallback source. A fault, not progress — but still calm. */
    degradedArea: "I know less than usual around here right now. I'll top it up when I can.",
    /** KAN-516 — the battery saver is on. */
    savingBattery: "Saving battery, so I'm looking less often.",
    /** KAN-519 — inside a centre that solves nothing on the list. */
    nothingInCentre: 'Nothing on your list in here.',
    /** KAN-504 — outside a centre, nothing on the list within Nearby's reach. */
    nothingNear: 'Nothing on your list close by.',
    /** KAN-720 — places are being searched and Nearby is empty. "Looking around…" is about finding the user; this is about the list. */
    looking: "Checking what's close by for your list…",
    /** KAN-720 — the search got no answer. No cause, and no promise to try again by itself. */
    noAnswer: "I couldn't check what's close by.",
    tryAgain: 'Try again',
    /** KAN-616 — Nearby is silent because what matches close by is closed. */
    closedNear: "What's close by is probably closed now.",
    /** KAN-508 — the first-days hint: what tapping the light opens. */
    firstDaysHint: 'Tap the light to see the places I know.',
    // KAN-509 — the Lantern's two calls, the place named first.
    favouriteNear: (name: string) => `${name} is close by. One of your favourites.`,
    /** KAN-620 — the light while a favourite is close by (the line is its own button). */
    favouriteCallA11y: (label: string) => `${label}. One of your favourites is close by. See the places I know.`,
    /** KAN-620 — the favourite's line, which opens its sheet. */
    favouriteLineA11y: (name: string) => `${name} is close by. One of your favourites. Open it.`,
    /** The light's a11y in the resolved states (label = current place word). */
    placesPillA11y: (label: string) => `${label}. See the places I know.`,
    /** KAN-595 — a live day out; the word alone is the day's place. */
    dayOutA11y: (place: string) => `${place}. Your day out. See the places I know.`,
  },

  // ─── Cluster row — Today's quiet row when Nearby is silent (KAN-504) ─────────
  // Straight-line distances only, always after "about", never with a travel
  // word (KAN-470).
  clusterRow: {
    clusterTitle: (n: number) => `${countWord(n, 'en')} of these are close together`,
    nearestTitle: (poiLabel: string) => {
      const label = labelInSentence(poiLabel);
      const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
      return `Nearest is ${article} ${label}`;
    },
    about: (distance: string) => `about ${distance}`,
    clusterA11y: (n: number, distance: string) =>
      `${countWord(n, 'en')} of these are close together, about ${distance}. One trip for all of these.`,
    nearestA11y: (poiLabel: string, distance: string) => {
      const label = labelInSentence(poiLabel);
      const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
      return `Nearest is ${article} ${label}, about ${distance}. Open in Maps.`;
    },
  },

  // ─── Places — screen behind the Lantern pill (KAN-304) ───────────────────────
  places: {
    screenTitle: 'Places I know',
    /** KAN-508 — the Settings and Profile rows into this screen. */
    rowSublabel: 'Your home, your favourites and your trips.',
    backA11y: 'Back',
    // Tabs
    tabPlaces: 'Places',
    tabTrips: 'Trips',
    // Places tab
    teachAction: 'Somewhere you like?',
    sectionFavourites: 'Favourites',
    // Trips tab
    tripsAddAction: 'Going somewhere?',
    nextUp: 'Next up',
    sectionWhereGoing: "Where you're going",
    whereGoingSub: "I'll know my way around, even with no signal.",
    sectionWhereBeen: "Where you've been",
    // Empty states (one icon + line each)
    emptyFavourites: "Tell me somewhere you like and it'll wait here for you.",
    /** KAN-417: nothing waiting yet. */
    emptyPlanned: "Tell me where you're going and I'll get to know it first.",
    emptyPastTrips: "Trips you've finished come to rest here.",
    // Teach flow (TeachSheet)
    teachTitle: 'Somewhere you like?',
    teachSubtitle: "When there's more than one, I'll pick yours.",
    teachTypeLabel: 'What kind of place?',
    teachFoodType: 'Food type',
    teachStoreType: 'Store type',
    teachNameLabel: 'Which one do you go to?',
    teachNamePlaceholder: 'Type a brand — like Whole Foods',
    teachFoodTypeNameLabel: 'What kind of food?',
    teachFoodTypePlaceholder: 'Type a food type — like Sushi',
    teachStoreTypeNameLabel: 'What kind of store?',
    teachStoreTypePlaceholder: 'Type a store type — like Clothing',
    teachSaveAction: 'Add it',
    teachCancelA11y: 'Cancel',
    // Long-press forget
    forgetA11y: (name: string) => `Forget ${name}`,
    /** KAN-620 — the favourite the Lantern is calling about, after its type. */
    closeBy: 'Close by',
    closeByA11y: (name: string) => `${name}, one of your favourites. Close by.`,
    forgetPlaceTitle: (name: string) => `Forget ${name}?`,
    forgetPlaceBody: "I'll stop putting it first.",
    forgetPlaceConfirm: 'Forget it',
    forgetPlaceCancel: 'Keep it',
    forgetTripTitle: (dest: string) => `Forget ${dest}?`,
    forgetTripBody: 'The memory goes, and what you brushed for it.',
    forgetTripConfirm: 'Forget this trip',
    forgetTripCancel: 'Keep it',
    // KAN-417 — a day out in this tab. Never "outing", "plan" or "itinerary".
    /** The waiting card's one line: how many things the day holds. */
    dayThings: (n: number) => (n === 1 ? 'One thing' : `${countWord(n, 'en')} things`),
    /** The waiting card's caption: "Saturday afternoon", "Saturday, all day". */
    dayWhen: (weekday: string, window?: 'morning' | 'afternoon' | 'evening' | 'allDay') =>
      !window ? weekday : window === 'allDay' ? `${weekday}, all day` : `${weekday} ${window}`,
    forgetDayConfirm: 'Forget this day',
  },

  // ─── Settings (KAN-252) ─────────────────────────────────────────────────────
  settings: {
    screenTitle: 'Settings',
    backA11y: 'Back',
    sectionTasks: 'Tasks',
    sectionAppearance: 'Appearance',
    sectionLocationBattery: 'Location & battery',
    sectionImportTasks: 'Import tasks',
    sectionAccount: 'Account',
    sectionApp: 'The app',
    manageCategories: 'Categories',
    notificationPreferences: 'Notifications',
    themeRowLabel: 'Theme',
    themeSheetTitle: 'Light or dark?',
    themeSystem: 'Same as your phone',
    themeLight: 'Light',
    themeDark: 'Dark',
    saveBattery: "Save battery when it's low",
    saveBatterySublabel: 'When your battery runs low, I look for places less often.',
    saveBatteryToggleA11y: "Save battery when it's low toggle",
    /**
     * KAN-366 — restraint, not permission. The download itself has no switch;
     * this only makes it wait. The size is stated because it is the one real
     * concern behind the setting, and because knowing it is roughly 30 KB is
     * what tells someone they can safely leave this off.
     */
    wifiOnlyDownloads: 'Only download on Wi-Fi',
    wifiOnlyDownloadsSublabel: 'I learn the places around you before you need them — about 30 KB for an area. Leave this off and I do it on any connection.',
    wifiOnlyDownloadsToggleA11y: 'Only download on Wi-Fi toggle',
    languageRowLabel: 'Language',
    languageSheetTitle: 'Choose a language',
    placeNamesRowLabel: 'Place names',
    placeNamesSheetTitle: 'Choose place-name language',
    placeNamesNative: 'Country native',
    placeNamesSource: 'As I found it',
    languageEnglish: 'English',
    languagePortuguese: 'Português',
    languageCancel: 'Cancel',
    importGoogleTasks: 'Google Tasks',
    importGoogleCalendar: 'Google Calendar',
    importReminders: 'Reminders',
    importCalendar: 'Calendar',
    importInProgressA11y: 'Import in progress',
    importedCount: (count: number) => `${count} imported`,
    importFailedRetry: 'Failed · retry',
    importErrorMessage: 'Import failed. Please try again.',
    feedback: 'Something wrong?',
    feedbackSub: 'Or an idea? Send me an email.',
    feedbackSubject: 'Brush Away: a problem or an idea',
    feedbackPhone: 'About this phone:',
    feedbackErrorTitle: "I couldn't open your email app",
    feedbackErrorBody: (address: string) => `You can write to me at ${address}.`,
    signOutConfirmTitle: 'Sign out',
    signOutConfirmBody: "You'll need to sign back in to see your tasks.",
    signOutConfirmAction: 'Sign out',
    signOutCancelAction: 'Cancel',
    signOutErrorTitle: 'Error',
    signOutErrorBody: 'Failed to sign out. Please try again.',
    /** KAN-653: the page explains how to ask; nothing is deleted from the app. */
    deleteAccount: 'Delete your account or data',
    deleteAccountSublabel: 'Opens a page on brushaway.app that explains how.',
    deleteAccountErrorTitle: "I couldn't open the page",
    deleteAccountErrorBody: 'You can find it at brushaway.app/delete-account.',
    footerVersion: (version: string) => `Brush Away · v${version}`,
    footerAttribution: 'Place & location data © Overture Maps Foundation (CDLA-Permissive 2.0) and OpenStreetMap contributors (ODbL), with Brush community corrections and official MULTIBANCO ATM data. Address search by LocationIQ. Google Maps while I get to know a new town',
  },

  // ─── Login (KAN-252) ────────────────────────────────────────────────────────
  login: {
    tagline: 'Brush away your to-dos, as you pass them.',
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    passwordLabel: 'Password',
    forgotPassword: 'Forgot password?',
    showPassword: 'Show',
    hidePassword: 'Hide',
    showPasswordA11y: 'Show password',
    hidePasswordA11y: 'Hide password',
    passwordPlaceholderSignup: 'Min. 6 characters',
    passwordPlaceholderSignin: '••••••••',
    orDivider: 'or',
    continueWithGoogle: 'Continue with Google',
    createAccount: 'Create account',
    signIn: 'Sign in',
    createAccountA11y: 'Create account',
    signInA11y: 'Sign in',
    alreadyHaveAccount: 'Already have an account? ',
    dontHaveAccount: "Don't have an account? ",
    signInLink: 'Sign in',
    signUpLink: 'Sign up',
    errorInvalidEmail: 'Please enter a valid email address.',
    errorUserNotFound: 'No account found with this email.',
    errorInvalidCredential: 'Invalid email or password. Please check your credentials.',
    errorWrongPassword: 'Incorrect password. Please try again.',
    errorEmailInUse: 'An account already exists with this email.',
    errorWeakPassword: 'Password must be at least 6 characters.',
    errorTooManyRequests: 'Too many attempts. Please wait a moment and try again.',
    errorNetwork: 'Network error — check your connection.',
    errorCreateAccountGeneric: 'Could not create account. Please try again.',
    errorSignInGeneric: 'Sign in failed. Please try again.',
    errorEmailRequired: 'Please enter your email address.',
    errorPasswordRequired: 'Please enter your password.',
    errorGoogleSignIn: 'Google sign-in failed. Please try again.',
  },

  // ─── Username setup (KAN-97, KAN-252) ──────────────────────────────────────
  usernameSetup: {
    title: 'Choose a username',
    subtitle: "It's how friends find you and send you tasks.",
    placeholder: 'yourhandle',
    inputA11y: 'Username',
    hint: '3–20 chars · letters, numbers, underscores only',
    continueButton: 'Continue',
    note: 'You can change your username once every 30 days.',
    errorTaken: (value: string) => `@${value} is already taken. Please choose another.`,
    errorGeneric: 'Something went wrong. Please try again.',
    errorTooShort: (min: number) => `At least ${min} characters required.`,
    errorTooLong: (max: number) => `Maximum ${max} characters.`,
    errorInvalidChars: 'Only lowercase letters, numbers, and underscores.',
  },

  // ─── Notification preferences (KAN-80, KAN-252) ────────────────────────────
  notificationPreferences: {
    screenTitle: 'Notifications',
    backA11y: 'Back',
    loadingA11y: 'Loading preferences',
    /** KAN-656 — whether the phone lets Brush notify at all. */
    allowedLabel: 'Allow notifications',
    allowedOffSublabel: "While this is off, I can't send you notifications.",
    sectionWhenOut: "When you're out",
    sectionDaily: 'Daily',
    sectionFromPeople: 'From people',
    proximityLabel: 'Nearby nudges',
    proximitySublabel: "When you're near a place a task belongs to, I'll let you know.",
    eodLabel: 'Morning check-in',
    eodSublabel: "One calm nudge each morning to picture what you might need while you're out.",
    reminderTimeLabel: 'Reminder time',
    reminderTimeA11y: (time: string) => `Reminder time: ${time}`,
    sharedTasksLabel: 'Friends',
    sharedTasksSublabel: "I'll let you know about invites, tasks and challenges between you and your friends.",
  },

  // ─── Onboarding (KAN-641): a practice run. Nothing in it is saved. ──────────
  onboarding: {
    logoA11y: 'Brush Away',
    welcomeTitle: 'Tell me what you need.',
    welcomeBody: "I'll show you when you're near a place for it.",
    letsBegin: "Let's begin",
    nothingSaved: 'Try it first. Nothing is saved.',
    pickTitle: "Let's try it.",
    pickBody: 'Say you need one of these. Which one?',
    /** The four things to pick. The headline is a whole sentence: never build the article in code. */
    picks: {
      supermarket: { task: 'Buy milk', place: 'Any supermarket', near: "You're near a supermarket." },
      atm: { task: 'Withdraw cash', place: 'Any ATM', near: "You're near an ATM." },
      pharmacy: { task: 'Pick up toothpaste', place: 'Any pharmacy', near: "You're near a pharmacy." },
      cafe: { task: 'Have a coffee', place: 'Any café', near: "You're near a café." },
    },
    waitingTitle: 'On your list.\nYou can forget it now.',
    waitingBody: "Now imagine you're out, thinking of something else. I'll keep an eye out.",
    walk: "Let's take a walk",
    you: 'This is you',
    walkSceneA11y: (place: string) => `A street. This is you. Further along: ${place}.`,
    walkingA11y: "You're walking.",
    nearBody: 'So here it is.',
    swipeHint: 'Done? Swipe across it to brush it away.',
    doneTitle: "That's how it works.",
    doneBody: "You tell me, you forget it, and I show you when you're near.",
    onlyPractice: 'That was only practice. Nothing was saved.',
    addSomething: 'Add something you need',
    later: 'Later',
  },

  // ─── Built-in category labels (KAN-252) — read live by theme/tokens.ts's
  // `categories` object (a getter per key) so every existing
  // `categories.work.label` / `categories[key].label` call site across the
  // app stays language-aware without changing. ──────────────────────────────
  categories: {
    work: 'Work',
    health: 'Health',
    errands: 'Errands',
    personal: 'Personal',
  },

  // ─── Built-in POI catalog labels (KAN-252) — read live via
  // poiCatalogLabel(type) in types/index.ts, same reasoning as categories
  // above. ─────────────────────────────────────────────────────────────────
  // KAN-578. The two landmark kinds read as plurals on chips ("Landmarks", "Historic sites");
  // a sentence about one place needs the singular. Types not listed read as their catalog label.
  poiCatalogSingular: {
    historical_landmark: 'Landmark',
    heritage_landmark:   'Historic place',
  } as Partial<Record<string, string>>,
  poiCatalog: {
    // KAN-408 — Nature and Landmarks.
    viewpoint:                            'Viewpoint',
    waterfall:                            'Waterfall',
    river:                                'River',
    mountain:                             'Mountain',
    lake:                                 'Lake',
    island:                               'Island',
    surf_spot:                            'Surf spot',
    hot_spring:                           'Hot spring',
    nature_preserve:                      'Nature reserve',
    plaza:                                'Square',
    bridge:                               'Bridge',
    lighthouse:                           'Lighthouse',
    marina:                               'Marina',
    theatre:                              'Theatre',
    music_venue:                          'Music venue',
    amusement_park:                       'Amusement park',
    aquarium:                             'Aquarium',
    art_gallery:                          'Art gallery',
    beach:                                'Beach',
    botanical_garden:                     'Botanical garden',
    bowling_alley:                        'Bowling',
    brewery:                              'Brewery',
    campground:                           'Campsite',
    casino:                               'Casino',
    cemetery:                             'Cemetery',
    church:                               'Church',
    community_center:                     'Community centre',
    cultural_center:                      'Cultural centre',
    golf_course:                          'Golf course',
    hiking_area:                          'Hiking area',
    historical_landmark:                  'Landmarks',
    heritage_landmark:                    'Historic sites',
    mosque:                               'Mosque',
    museum:                               'Museum',
    night_club:                           'Night club',
    rv_park:                              'Motorhome park',
    spa:                                  'Spa',
    stadium:                              'Stadium',
    synagogue:                            'Synagogue',
    tennis_court:                         'Tennis court',
    tourist_attraction:                   'Attraction',
    water_park:                           'Water park',
    winery:                               'Winery',
    zoo:                                  'Zoo',
    atm: 'ATM',
    cafe: 'Café',
    bakery: 'Bakery',
    ice_cream: 'Ice cream',
    tea: 'Tea room',
    juice: 'Juice bar',
    tattoo: 'Tattoo studio',
    phone_repair: 'Phone repair',
    shoe_repair: 'Shoe repair',
    locksmith: 'Locksmith',
    motoring_services: 'Motoring services',
    pet_sitting: 'Pet sitting',
    real_estate_agency: 'Estate agency',
    clothing_repair: 'Clothing alterations',
    lottery: 'Lottery',
    tobacco: 'Tobacco',
    luggage_storage: 'Luggage storage',
    butcher: 'Butcher',
    fishmonger: 'Fishmonger',
    laundry: 'Laundry',
    veterinary_care: 'Vet',
    car_wash: 'Car wash',
    car_rental: 'Car rental',
    movie_theater: 'Cinema',
    yoga_studio: 'Yoga studio',
    playground: 'Playground',
    electric_vehicle_charging_station: 'EV charging',
    haircut: 'Haircut',
    barber: 'Barbershop',
    hairdresser: 'Hairdresser',
    nail_salon: 'Nail salon',
    supermarket: 'Supermarket',
    mini_market: 'Mini-market',
    pharmacy: 'Pharmacy',
    gas: 'Gas',
    gym: 'Gym',
    bank: 'Bank',
    currency_exchange: 'Currency exchange',
    money_transfer: 'Money transfer',
    financial_service: 'Financial service',
    restaurant: 'Restaurant',
    bar: 'Bar',
    park: 'Park',
    library: 'Library',
    post: 'Post',
    store: 'Store',
    florist: 'Florist',
    clinic: 'Clinic',
    salon: 'Salon',
    bus: 'Bus',
    school: 'School',
  },

  // KAN-558: the app's own dialog, where a system pop-up used to be.
  dialog: {
    ok: 'OK',
    newMessage: 'New notification',
  },
  /** KAN-641 — said once, before the phone's own location question. */
  locationAsk: {
    title: 'Can I see where you are?',
    body: 'So I can show you when something on your list is nearby. I look while the app is running, even behind other apps. Close it and I stop.',
    continue: 'Continue',
  },
  /** KAN-641 — Today's quiet row and the Settings row while location is off. */
  locationRow: {
    title: "I can't see where you are",
    subtitle: "Turn on location and I'll show you what's close.",
    dismissA11y: 'Hide this',
  },
  // ─── Categories screen (KAN-16, KAN-252) ───────────────────────────────────
  categoriesScreen: {
    deleteTitle: (name: string) => `Delete "${name}"?`,
    deleteBody: 'Tasks in it stay as they are.',
    deleteCancel: 'Keep it',
    deleteConfirm: 'Delete',
    screenTitle: 'Categories',
    backA11y: 'Back',
    sectionBuiltIn: 'Built-in',
    sectionCustom: 'Custom',
    loadError: 'Could not load categories. Please try again.',
    retry: 'Try again',
    loading: 'Loading…',
    emptyCustom: 'No custom categories yet',
    addCategory: '+ Add category',
    addCategoryA11y: 'Add category',
    sheetTitleNew: 'New category',
    sheetTitleEdit: 'Change category',
    nameFieldLabel: 'Name',
    namePlaceholder: 'Category name',
    nameA11y: 'Category name',
    nameRequiredError: 'Please enter a category name.',
    colorFieldLabel: 'Colour',
    swatchA11y: (hex: string) => `Color ${hex}`,
    hexPlaceholder: '#rrggbb',
    hexA11y: 'Custom hex colour',
    dismissSheetA11y: 'Dismiss category sheet',
    cancel: 'Cancel',
    save: 'Save',
    saveA11y: 'Save category',
    rowA11y: (name: string) => `${name} category`,
    editButton: 'Change',
    editA11y: (name: string) => `Change ${name}`,
    deleteA11y: (name: string) => `Delete ${name}`,
  },

  // ─── Today screen (KAN-45, KAN-252) ─────────────────────────────────────────
  today: {
    /** KAN-506 — the tasks set for today, on top. Same words as datedTaskHandoff. */
    wantedToday: (n: number): string => (n === 1 ? 'You wanted this today' : 'You wanted these today'),
    /** KAN-505 — several shared to-dos waiting; one uses share.activityFeedReceived. */
    sharedWaitingMany: (n: number) => `${countWord(n, 'en')} tasks sent your way`,
    sharedFromAndOthers: (name: string) => `${name} and others`,
    sharedRowA11y: (title: string, subtitle: string) => `${title}. ${subtitle}. Open shared tasks.`,
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    emptyMessages: [
      'Nothing on today. That doesn’t mean nothing matters.',
      'Don’t you feel the need for bread?',
      'Maybe today’s a good day for coffee outside.',
      'Might be worth grabbing some cash while you’re out.',
      'Anything in the cabinet running low?',
      'Something in the fridge is probably asking to be replaced.',
      'A clear day is a gift. What will you do with it?',
      'What’s the one thing future-you will thank you for?',
      'Going somewhere soon?',
    ],
    sectionTitlePrefix: 'What you need',
    retry: 'Try again',
    addSomething: 'Add something',
    addSomethingHelper: 'Those are just passing thoughts. Add what’s actually yours.',
    openCalendarA11y: (weekday: string, day: number) => `Open calendar for ${weekday} ${day}`,
    addTaskA11y: 'Add task',
  },

  // ─── Header (KAN-252) ───────────────────────────────────────────────────────
  header: {
    goodMorning: 'Good morning',
    goodAfternoon: 'Good afternoon',
    goodEvening: 'Good evening',
    goodNight: 'Good night',
    openProfileA11y: 'Open profile',
    pointsA11y: (points: number) => `${points} achievement points · view achievements`,
    pointsSuffix: (points: number) => `${points} pts`,
    socialA11y: (badge: number) => `Social, ${badge} pending`,
    socialA11yNoBadge: 'Social',
    notificationsA11yUnread: 'Sent to you, waiting for your answer',
    notificationsA11y: 'Sent to you',
    offlineA11y: 'No internet connection',
    /** KAN-641 — the mark once Today's location row was hidden; it opens the phone's location settings. */
    locationOffA11y: 'Location is off. Open settings.',
    /** KAN-656 — the crossed-out bell on the greeting line. */
    notificationsOffA11y: 'Notifications are off. Open notification settings.',
  },

  // ─── Achievements (KAN-114, KAN-252) ────────────────────────────────────────
  achievements: {
    screenTitle: 'Achievements',
    backA11y: 'Back',
    totalPointsLabel: 'Total points',
    totalPointsCaption: 'points earned so far',
    newNotificationTitle: 'New achievement',
    newNotificationBody: (label: string, line: string) => `${label}. ${line}`,
    topTierPrefix: 'Top tier · ',
    tinFallback: 'Tin',
    tierLabel: (name: string) => name,
    onItsWay: (nextTierName: string) => ` · ${nextTierName} is on its way`,
    earnedSection: (count: number) => `Earned · ${count}`,
    cardA11y: (label: string) => `${label} achievement`,
    ptsEarned: (total: number) => `${total} pts earned`,
    toFindSection: (count: number) => `More to find · ${count}`,
    ptsToFind: (points: number) => `${points} pts`,
    loadError: "I couldn't load your achievements.",
    retry: 'Try again',
    secretLabel: 'Secret achievement',
    secretLine: "I'll tell you what it is once it's yours.",
    moreToFind: "There are more to find. They'll turn up on their own.",
    // `line` once earned, `goal` before. The secret ones have no goal (KAN-684).
    catalogue: {
      first_task: { label: 'Off your mind', line: 'You added your first task.', goal: 'Add your first task.' },
      first_brush: { label: 'First brush', line: 'You brushed away your first task.', goal: 'Brush away your first task.' },
      right_place: { label: 'Right place, right time', line: 'You brushed a task near where it happens.', goal: 'Brush a task near where it happens.' },
      worth_wait: { label: 'Worth the wait', line: 'You brushed a task that had waited three days or more.' },
      custom_cat: { label: 'Make it yours', line: 'You made a category of your own.' },
      out_about: { label: 'Out and about', line: 'You brushed tasks for three kinds of place, like a café, a bank or a park.' },
      challenge_winner: { label: "This one's yours", line: 'You won a challenge with friends.', goal: 'Win a challenge with friends.' },
      challenge_tie: { label: 'So close', line: 'You tied in a challenge with friends.' },
      task_shared: { label: 'In good hands', line: 'A friend accepted a task you sent.' },
      friend_task: { label: 'Helping hand', line: 'You brushed a task a friend sent you.' },
      sushi: { label: 'Roll with it', line: 'You brushed a task near a Japanese restaurant.', goal: 'Brush a task near a Japanese restaurant.' },
      pizza: { label: 'A slice of the day', line: 'You brushed a task near an Italian restaurant.', goal: 'Brush a task near an Italian restaurant.' },
      bakery: { label: 'Fresh out of the oven', line: 'You brushed a task near a bakery.', goal: 'Brush a task near a bakery.' },
      ice_cream: { label: 'Sprinkles on top', line: 'You brushed a task near an ice cream place.', goal: 'Brush a task near an ice cream place.' },
      coffee_first: { label: 'Coffee first', line: 'You brushed a task near a café before 9:00.', goal: 'Brush a task near a café before 9:00.' },
      the_usual: { label: 'Smells like coffee', line: 'You brushed five tasks near cafés.' },
      full_cupboards: { label: 'Milk, eggs, bread', line: 'You brushed five tasks near supermarkets.' },
      flowers: { label: 'In bloom', line: 'You brushed a task near a florist.', goal: 'Brush a task near a florist.' },
      library: { label: 'Shh', line: 'You brushed a task near a library.', goal: 'Brush a task near a library.' },
      park: { label: 'Fresh air', line: 'You brushed a task near a park.', goal: 'Brush a task near a park.' },
      post: { label: 'Signed, sealed, brushed', line: 'You brushed a task near a post office.', goal: 'Brush a task near a post office.' },
      fresh_cut: { label: 'A little off the top', line: 'You brushed a task near a barber or a salon.', goal: 'Brush a task near a barber or a salon.' },
      beach: { label: 'By the water', line: 'You brushed a task near a beach.', goal: 'Brush a task near a beach.' },
      museum: { label: 'A bit of culture', line: 'You brushed a task near a museum.', goal: 'Brush a task near a museum.' },
      landmark: { label: 'Picture postcard', line: 'You brushed a task near a landmark.', goal: 'Brush a task near a landmark.' },
      gym: { label: 'Warm-up', line: 'You brushed a task near a gym.', goal: 'Brush a task near a gym.' },
      ten_kinds: { label: 'All sorts', line: 'You brushed tasks for 10 kinds of place, like a café, a bank or a park.' },
      twenty_kinds: { label: 'Jack of all errands', line: 'You brushed tasks for 20 kinds of place, like a café, a bank or a park.' },
      before_birds: { label: 'Before the birds', line: 'You brushed a task before 7 in the morning.' },
      night_owl: { label: 'Night owl', line: 'You brushed a task after 10 at night.' },
      long_wait: { label: 'No rush', line: 'You brushed a task that had waited 30 days or more.' },
      three_in_one: { label: 'While you were at it', line: 'You brushed three tasks within an hour.' },
      far_10: { label: 'Change of scene', line: 'You brushed a task more than 10 km from home.', goal: 'Brush a task more than 10 km from home.' },
      far_100: { label: 'Long way from home', line: 'You brushed a task more than 100 km from home.', goal: 'Brush a task more than 100 km from home.' },
      all_over: { label: 'Here and there', line: 'You brushed two tasks in one day, more than 8 km apart.', goal: 'Brush two tasks in one day, more than 8 km apart.' },
      trip_task: { label: 'Souvenir', line: 'You brushed a task you kept for a trip.' },
      day_out: { label: 'Out for the day', line: 'You brushed a task from a day out.' },
      friends_3: { label: 'Good company', line: 'You brushed three tasks friends sent you.' },
      strokes_10: { label: 'First coat', line: 'You brushed 10 tasks. The colours are showing.' },
      strokes_50: { label: 'Wet paint', line: "You brushed 50 tasks. The paint's still fresh." },
      strokes_100: { label: 'Quite a picture', line: "You brushed 100 tasks. It's starting to look like a painting." },
      strokes_250: { label: 'Your own gallery', line: 'You brushed 250 tasks. That would fill a few walls.' },
    },
  },

  // ─── Moments (KAN-684) ──────────────────────────────────────────────────────
  // One line right after a brush. Never "walked", "travelled" or "you ate":
  // the app knows a straight line and what is near, nothing more.
  moments: {
    food: (food: string, distance: string) => [
      `${food}, about ${distance} from home. Good choice.`,
      `About ${distance} from home. ${food} was the right call.`,
    ],
    fromHome: (distance: string) => [
      `Brushed about ${distance} from home. That task got some fresh air.`,
      `About ${distance} from home, and just the right spot for it.`,
    ],
    fromFirst: (distance: string) => [
      `Your first stroke today was about ${distance} from here. What a day.`,
      `About ${distance} between today's first stroke and this one. Big canvas.`,
    ],
    waited: (days: number) => [
      `That one waited ${days} days for the right moment. This was it.`,
      `${days} days, no rush, and there it goes.`,
    ],
    threeInAnHour: [
      'Three strokes within the hour. Look at all that paint.',
      'Three within the hour. Your list just got lighter.',
    ],
  },

  // ─── Compare achievements (KAN-105, KAN-252) ────────────────────────────────
  compareAchievements: {
    backA11y: 'Back',
    screenTitle: 'Compare',
    loadError: 'Could not load comparison. Try again later.',
    you: 'You',
    totalPoints: 'Total points',
    achievements: 'Achievements',
  },

  // ─── Social hub (KAN-100, KAN-252) ──────────────────────────────────────────
  socialHub: {
    backA11y: 'Back',
    screenTitle: 'Friends',
    refreshA11y: 'Refresh',
    retry: 'Try again',
    brushToDoAction: 'Send a task',
    challengeAction: 'Challenge',
    sectionSharedTasks: 'Shared tasks',
    sharedTaskA11y: (handle: string) => `Task from ${handle}`,
  },

  // ─── Friends (KAN-650) ──────────────────────────────────────────────────────
  // A handle is always passed with its @, except where a name says otherwise.
  friends: {
    addA11y: 'Find a friend',
    closeSearchA11y: 'Close search',
    searchPlaceholder: 'Their @username',
    searchHint: "Three letters or more and I'll start looking.",
    /** The same on a profile, and for someone who blocked the user: any difference would tell. */
    nobody: (handle: string) => `I couldn't find anyone called ${handle}.`,
    searchFailed: "I couldn't look right now. Try again.",
    add: 'Add',
    addPersonA11y: (handle: string) => `Add ${handle}`,
    invited: 'Invited',
    isFriend: 'Friends',
    section: 'Friends',
    none: 'Just you and me here for now. Find someone by their username.',
    loadError: "I couldn't load your friends. Try again.",
    pictureA11y: (handle: string) => `${handle}'s picture`,
    openA11y: (handle: string) => `Open ${handle}'s profile`,
    blockedSection: 'Blocked',
    unblock: 'Unblock',
    unblockA11y: (handle: string) => `Unblock ${handle}`,
    accept: 'Accept',
    decline: 'Decline',
    acceptInviteA11y: (handle: string) => `Accept invite from ${handle}`,
    declineInviteA11y: (handle: string) => `Decline invite from ${handle}`,
    /** After the handle, which is shown in bold. */
    inviteSuffix: ' wants to be your friend',
    remove: 'Remove friend',
    removeTitle: (handle: string) => `Remove ${handle}?`,
    removeBody: "You'll stop seeing each other here. Tasks you've sent each other stay on the lists they're on. If you're in a challenge together, you won't be anymore.",
    removeConfirm: 'Remove',
    block: 'Block',
    blockTitle: (handle: string) => `Block ${handle}?`,
    blockBody: "They won't find you, invite you or send you tasks. If you're in a challenge together, you won't be anymore. I won't say it was a block.",
    report: 'Report',
    reportTitle: "What's wrong?",
    reportPicture: 'The picture',
    reportUsername: 'The username',
    reportThanks: 'Thanks. A person will look at it.',
    cancel: 'Cancel',
    actionFailed: "That didn't work. Try again.",
    tooMany: "That's a lot at once for me. Try again later.",
    requestGone: "That one isn't waiting anymore.",
    /** On a task the user sent, before and after the yes. */
    taskTo: (handle: string) => `To ${handle}`,
    taskToA11y: (handle: string) => `Sent to ${handle}`,
    taskFrom: (handle: string) => `From ${handle}`,
  },

  friendPicker: {
    title: "Who's it for?",
    closeA11y: 'Close',
    taskLabel: 'Task',
    searchPlaceholder: 'Search friends…',
    searchA11y: 'Search friends',
    loadingA11y: 'Loading friends',
    noMatches: (query: string) => `No friends match "${query}".`,
    sent: (handle: string) => `Sent to ${handle}`,
    sendFailed: (handle: string) => `I couldn't send it to ${handle}. Try again.`,
  },

  // ─── Challenges (KAN-651) ───────────────────────────────────────────────────
  // A handle is always passed with its @.
  challenges: {
    section: 'Challenges',
    screenTitle: 'Challenge',
    goalTitle: (n: number) => `First to ${n} tasks`,
    dayTitle: (day: string) => `Most tasks by ${day}`,
    /** "@ana, @rui and @eva" */
    handles: (all: string[]) => listed(all, 'and'),
    you: 'you',
    youRow: (username: string) => `${username} (you)`,
    // Making one
    newTitle: 'New challenge',
    goalKind: 'First to a number',
    goalLine: 'Pick a number. Whoever brushes that many first wins.',
    dayKind: 'Most tasks by a day',
    dayLine: 'Pick a day. Whoever has brushed the most by the end of it wins.',
    howMany: 'How many tasks?',
    otherNumber: 'Other',
    otherNumberA11y: 'Another number of tasks',
    goalRange: (min: number, max: number) => `Anything from ${min} to ${max}.`,
    whatDay: 'Until what day?',
    who: 'Who do you want to challenge?',
    tooMany: (max: number) => `I can invite up to ${max} friends at once.`,
    oneStart: (handle: string) => `It starts as soon as ${handle} accepts.`,
    groupStart: (handles: string) => `I'll invite ${handles}. It starts in 24 hours, or sooner if everyone answers.`,
    send: 'Send challenge',
    notFriend: (handle: string) => `${handle} isn't among your friends here, so I can't send this.`,
    // The invite
    inviteSuffix: ' has a challenge for you',
    alsoInvited: (handles: string) => `with ${handles}`,
    acceptA11y: (handle: string) => `Accept the challenge from ${handle}`,
    declineA11y: (handle: string) => `Decline the challenge from ${handle}`,
    // How it stands
    waiting: 'Waiting for someone to accept',
    waitingFor: (handle: string) => `Waiting for ${handle}`,
    startsToday: (time: string) => `Starts today at ${time}`,
    startsTomorrow: (time: string) => `Starts tomorrow at ${time}`,
    startsOn: (day: string, time: string) => `Starts on ${day} at ${time}`,
    countsFrom: "Tasks count from the start, or from when you join, if that's later.",
    dayOver: "The day is over. I'll tell you the result as soon as I have it.",
    notAnswered: 'no answer yet',
    isIn: 'is in',
    countA11y: (n: number) => (n === 1 ? '1 task' : `${n} tasks`),
    gone: "This challenge isn't here anymore.",
    // How it ended
    youWonGoal: (n: number) => `You got to ${n} first. The challenge is yours.`,
    youWonDay: 'You brushed the most. The challenge is yours.',
    wonGoal: (handle: string, n: number) => `${handle} got to ${n} first.`,
    wonDay: (handle: string) => `${handle} brushed the most.`,
    youTied: (handles: string) => `You tied with ${handles}. Nobody wins this one.`,
    tied: (handles: string) => `${handles} tied. Nobody wins this one.`,
    noWinner: 'The challenge has ended. Nobody wins this one.',
    notStarted: "It didn't start. It needs at least two people.",
    cancelled: 'This challenge was cancelled.',
    // The way out
    leave: 'Leave challenge',
    leaveTitle: 'Leave this challenge?',
    leaveBodyTwo: 'It ends for both of you, and nobody wins.',
    leaveBodyWaiting: "It hasn't started yet. The others can still go ahead.",
    leaveBodyGroup: 'The others carry on without you.',
    leaveYes: 'Leave',
    leaveNo: 'Stay',
    cancel: 'Cancel for everyone',
    cancelTitle: 'Cancel this challenge?',
    cancelBody: 'It ends for everyone, and nobody wins.',
    cancelBodyWaiting: "Nobody has accepted yet. I'll take the invite back.",
    cancelYes: 'Cancel challenge',
    cancelNo: 'Keep it',
  },

  shareReceive: {
    poiNone: 'None',
    poiLabelAtm: 'ATM',
    poiLabelCafe: 'Café',
    poiLabelSupermarket: 'Supermarket',
    poiLabelPharmacy: 'Pharmacy',
    discardA11y: 'Discard',
    navTitle: 'Add from message',
    parsingMessage: 'Parsing message…',
    couldntParse: "I couldn't read the details. Add them yourself.",
    tryAgainA11y: 'Try again',
    tryAgain: 'Try again',
    aiSuggestion: 'AI suggestion — tap to change',
    titlePlaceholder: 'What do you need to do?',
    titleA11y: 'Title',
    titleRequired: 'Title is required.',
    sectionLocation: 'Location',
    sectionTime: 'Time',
    sectionDueDate: 'When by',
    sectionCategory: 'Category',
    clearTimeA11y: 'Clear time',
    setTimeA11y: 'Set time',
    setTime: 'Set time',
    clearDateA11y: 'Clear date',
    setDateA11y: 'Set date',
    setDate: 'Set date',
    addBrushA11y: 'Add a task',
    addBrush: 'Add a task',
    saving: 'Saving…',
    discard: 'Discard',
  },

  shareProfileSheet: {
    closeSheetA11y: 'Close sheet',
    headerTitle: 'Share my profile',
    closeA11y: 'Close',
    profilePhotoA11y: 'Profile photo',
    pointsPill: (n: number) => `${n} pts`,
    setUsernameFirst: 'Set a username first',
    setUsernameBody: 'Your profile link uses your username — add one to share your profile.',
    setUsernameA11y: 'Set username',
    setUsername: 'Set username',
    linkCopiedA11y: 'Link copied',
    copyLinkA11y: 'Copy link',
    copied: 'Copied!',
    copyLink: 'Copy link',
    shareViaMessageA11y: 'Share via message',
    message: 'Message',
    qrCodeComingSoonA11y: 'Show QR code (coming soon)',
    qrCode: 'QR code',
    moreSharingA11y: 'More sharing options',
    more: 'More',
  },

  publicProfile: {
    backA11y: 'Back',
    points: 'Points',
    compareAchievementsA11y: (name: string) => `Compare achievements with ${name}`,
    compareAchievements: 'Compare achievements',
  },

  profile: {
    usernameTaken: (username: string) => `@${username} is already taken.`,
    cooldownError: (days: number) => `You can change your username in ${days} day${days !== 1 ? 's' : ''}.`,
    saveFailed: 'Failed to save. Please try again.',
    backA11y: 'Back',
    screenTitle: 'Profile',
    profilePhotoA11y: 'Profile photo',
    editingProfile: 'Changing your profile',
    closeEditA11y: 'Close your profile details',
    editProfileA11y: 'Change your profile',
    nameLabel: 'Name',
    editNameA11y: 'Name',
    usernameLabel: 'Username',
    editUsernameA11y: 'Username',
    cooldownRemaining: (days: number) => `${days}d cooldown remaining`,
    cancelA11y: 'Cancel',
    cancel: 'Cancel',
    saveProfileA11y: 'Save profile',
    saving: 'Saving…',
    save: 'Save',
    shareMyProfileA11y: 'Share my profile',
    shareMyProfile: 'Share my profile',
    sectionCommunity: 'Community',
    suggestMissingPlaceErrorTitle: 'Error',
    suggestMissingPlace: 'Suggest a missing place',
    suggestMissingPlaceSub: 'Help improve nearby results',
    suggestMissingPlaceError: 'Could not open the suggestion page. Please try again.',
    pointsAndAchievements: 'Points & achievements',
    totalPointsLabel: 'Total points',
    totalPointsA11y: (n: number) => `${n} points`,
    topTierPrefix: 'Top tier · ',
    ptsToGo: (n: number) => `${n} pts`,
    toGoSuffix: (tierName: string) => ` to ${tierName}`,
    achievements: 'Achievements',
    achievementsCount: (earned: number) => ` · ${earned}`,
    seeAllA11y: 'See all achievements',
    seeAll: 'See all ›',
    settingsA11y: 'Settings',
    settingsTitle: 'Settings',
    settingsSub: 'App & account',
    changePicture: 'Change picture',
    removePicture: 'Remove picture',
    pictureFailed: "I couldn't save that picture. Try again.",
    pictureHint: 'People who look you up see your picture and username, never your name.',
  },

  taskFormScreen: {
    deleteConfirmTitle: 'Delete this task?',
    cancel: 'Cancel',
    delete: 'Delete',
    goBackA11y: 'Go back',
    editTaskTitle: 'Change task',
    taskTitleA11y: 'Task title',
    clearSearchA11y: 'Clear search',
    createNewCategoryA11y: 'Create new category',
    categoryNamePlaceholder: 'Category name',
    notesLabel: 'Notes',
    notesOptional: '(optional)',
    notesPlaceholder: 'Add a note, link, or reminder…',
    deleteTaskA11y: 'Delete task',
    /** On a done task (KAN-713). */
    birthday: 'Birthday',
    birthdayToggleLabel: "It's a birthday",
    birthdayToggleSublabel: 'No place needed, and it clears itself the day after.',
    birthdayToggleA11y: 'Mark as a birthday',
    birthdayWarningTitle: 'Mark this as a birthday?',
    birthdayWarningBody: "This removes any place it's tied to. A birthday gives no points and leaves your list by itself the day after.",
    birthdayWarningConfirm: 'Mark as birthday',
    birthdayUnsetWarningTitle: 'Unmark this birthday?',
    birthdayUnsetWarningBody: "This task becomes a normal task again — you'll need to give it a place before you can save.",
    birthdayUnsetWarningConfirm: 'Unmark',
  },

  takeMeThere: {
    /** KAN-616 — the row pill and the task form's top bar: a place close by, probably closed. */
    closedLabel: 'Closed?',
    /** KAN-616 — nothing close by: the place is further away. */
    farLabel: 'Far',
    closedA11y: (poiLabel: string) => {
      const article = /^[aeiou]/i.test(poiLabel) ? 'an' : 'a';
      return `What's close by is probably closed now. Find ${article} ${poiLabel} in Maps`;
    },
    farA11y: (poiLabel: string) => {
      const article = /^[aeiou]/i.test(poiLabel) ? 'an' : 'a';
      return `Nothing close by. Find ${article} ${poiLabel} in Maps`;
    },
    /** Never "Navigate to nearest POI" — no jargon, no urgency (KAN-279). */
    a11yFor: (poiLabel: string) => {
      const article = /^[aeiou]/i.test(poiLabel) ? 'an' : 'a';
      return `Take me to ${article} ${poiLabel}`;
    },
    /** What the Maps search asks for when the thing to do names a kind of shop or food. */
    storeSearch: {
      discount_store: 'Discount store',
      coffee_supplies: 'Coffee shop supplies',
      household_supplies: 'Household goods store',
      clothing: 'Clothing store',
      shoes: 'Shoe store',
      electronics: 'Electronics store',
      eyewear_and_optician: 'Optician',
      books: 'Bookstore',
      cards_and_stationery: 'Stationery store',
      furniture: 'Furniture store',
      hardware: 'Hardware store',
      bicycle: 'Bicycle shop',
      jewelry: 'Jewelry store',
      toys: 'Toy store',
      pet: 'Pet store',
      club_store: 'Warehouse club',
      sports: 'Sports store',
      home: 'Home goods store',
      beauty: 'Beauty store',
      wine_and_spirits: 'Wine shop',
      phone: 'Phone store',
      gift: 'Gift shop',
    } as Record<string, string>,
    restaurantSearch: (cuisine: string) => `${cuisine} restaurant`,
  },

  pointsHistoryScreen: {
    backA11y: 'Back',
    loadingA11y: 'Loading your points',
    loadMoreA11y: 'Load older points',
  },

  // ─── The list inside a task (KAN-706) ──────────────────────────────────────
  taskList: {
    offerShopping: 'Want to add a shopping list?',
    offerOther:    'What do you need from there?',
    heading:       'Your shopping list',
    first:         'Write one thing',
    next:          'Anything else?',
    removeA11y:    (thing: string) => `Remove: ${thing}`,
    /** KAN-712: where a thing just taken out was. */
    putBack:       'Put it back',
    putBackA11y:   (thing: string) => `Put it back: ${thing}`,
    backA11y:      'Back',
    /** Under a title: the first things to get, and how many more. */
    things: (named: string[], more: number) =>
      named.join(', ') + (more > 0 ? ` and ${countWord(more, 'en').toLowerCase()} more` : ''),
    kept: (named: string[], more: number) =>
      `I kept ${listed(more > 0 ? [...named, `${countWord(more, 'en').toLowerCase()} more`] : named, 'and')} for next time.`,
    noNeed: 'No need',
    /** KAN-711: a list shared with a friend, and no internet. */
    needsConnection: 'I need a connection to add or remove things on a shared list.',
    /** KAN-713: a done task, while something that was painted no longer is. */
    waitsAgain: 'When you leave here, this goes back to waiting on your list.',
    /** KAN-713: in place of the picker, once something on the list is painted. */
    placeStays: 'Something on this list is already brushed, so the place stays as it is.',
    sharedFull: `A shared list holds up to ${SHARED_LIST_MAX} things.`,
  },

  /** KAN-707 — two tasks one place can solve, put together. */
  joinTasks: {
    question: (title: string) => `Put it with "${title}"?`,
    yes:      'Yes, together',
    no:       'Keep it apart',
    together: (title: string) => `Got it. They're together: ${title}.`,
  },
  /** KAN-707 — the title of a task for everything to do at one place: where, never what ("Shoe shop", not "Shoes"). */
  placeTitles: {
    /** Only the kinds whose label in `poiCatalog` does not name a place, in one language or the other. */
    kinds: {
      ice_cream: 'Ice cream shop',
      phone_repair: 'Phone repair shop',
      shoe_repair: 'Shoe repair shop',
      tobacco: 'Tobacconist',
      gas: 'Petrol station',
      post: 'Post office',
      // Where a type covers two kinds of place, the title says both.
      bus: 'Bus stop or station',
      haircut: 'Barber or hairdresser',
      laundry: 'Launderette or dry cleaner',
      clothing_repair: 'Alterations shop',
      lottery: 'Lottery shop',
      money_transfer: 'Money transfer shop',
      salon: 'Beauty salon',
      pet_sitting: 'Pet hotel and daycare',
      motoring_services: 'Motoring club',
      car_rental: 'Car hire office',
      financial_service: 'Financial services office',
      bowling_alley: 'Bowling alley',
      electric_vehicle_charging_station: 'EV charging station',
      juice: 'Juice bar',
      currency_exchange: 'Currency exchange',
      nail_salon: 'Nail salon',
      locksmith: 'Locksmith',
    } as Partial<Record<string, string>>,
    shops: {
      discount_store: 'Discount store',
      coffee_supplies: 'Coffee capsule shop',
      household_supplies: 'Household goods shop',
      clothing: 'Clothes shop',
      shoes: 'Shoe shop',
      electronics: 'Electronics shop',
      eyewear_and_optician: 'Optician',
      books: 'Bookshop',
      music_and_dvd: 'Music and film shop',
      cards_and_stationery: 'Stationery shop',
      furniture: 'Furniture shop',
      hardware: 'Hardware shop',
      bicycle: 'Bike shop',
      jewelry: 'Jewellery shop',
      toys: 'Toy shop',
      pet: 'Pet shop',
      club_store: 'Club shop',
      sports: 'Sports shop',
      home: 'Homeware shop',
      beauty: 'Beauty shop',
      wine_and_spirits: 'Wine shop',
      phone: 'Phone shop',
      gift: 'Gift shop',
    } as Partial<Record<string, string>>,
    restaurants: {
      sushi: 'Japanese restaurant',
      vegetarian: 'Vegetarian restaurant',
      gluten_free: 'Gluten-free restaurant',
      fondue: 'Fondue restaurant',
      portuguese: 'Portuguese restaurant',
      italian: 'Italian restaurant',
      burger: 'Burger restaurant',
      healthy: 'Healthy food restaurant',
      indian: 'Indian restaurant',
      thai: 'Thai restaurant',
      mexican: 'Mexican restaurant',
      steak: 'Steakhouse',
      pizza: 'Pizzeria',
      seafood: 'Seafood restaurant',
      bbq: 'Barbecue restaurant',
      brazilian: 'Brazilian restaurant',
      mediterranean: 'Mediterranean restaurant',
      asian: 'Asian restaurant',
    } as Partial<Record<string, string>>,
    financial: {
      consumer_credit: 'Credit office',
      insurance: 'Insurance office',
      financial_intermediary: 'Financial intermediary',
      leasing_factoring: 'Leasing company',
      central_bank: 'Central bank',
      public_finance: 'Tax office',
    } as Partial<Record<string, string>>,
  },

  /** KAN-602 — the things added to a trip: the last screen of the trip flow, and from a saved trip. */
  tripThings: {
    question:      "Anything to sort out while you're there?",
    fieldA11y:     'Write a kind of place',
    lineA11y:      (type: string) => `What to do: ${type}`,
    removeA11y:    (title: string) => `Remove ${title}`,
    nothing:       'Nothing for now',
    keep:          'Keep them for the trip',
    goingAway: {
      homeAhead:      "These wait until the trip starts. Once you're back home after it, I take them off your list, done or not.",
      noHomeAhead:    'These wait until the trip starts. A day after it ends, I take them off your list, done or not.',
      homeStarted:    "Once you're back home after the trip, I take them off your list, done or not.",
      noHomeStarted:  'A day after the trip ends, I take them off your list, done or not.',
    },
    entry:         'Things for the trip',
    entryA11y:     (destination: string) => `Things for the trip: ${destination}`,
    tagA11y:       (destination: string) => `For your trip: ${destination}`,
    loadFailed:    "I couldn't get the things for this trip.",
    saveFailed:    "I couldn't keep that for your trip.",
  },

  /** KAN-604 — what was brushed on a past trip, under its row. */
  tripMemory: {
    brushed: (n: number) => (n === 1 ? 'You brushed one thing for the trip.' : `You brushed ${countWord(n, 'en').toLowerCase()} things for the trip.`),
    lineA11y: (title: string) => `Brushed: ${title}.`,
  },

  tripPlannerScreen: {
    backA11y: 'Back',
    startDateA11y: 'Start date',
    endDateA11y: 'End date',
    continueA11y: 'Continue',
    continue: 'Continue',
  },

  // ─── KAN-620 — the favourite close by, opened from the Lantern or Places ───
  favouriteNearSheet: {
    fact: "One of your favourites. It's close by.",
    /** Opens a Maps route; no copy says walk (no travel mode is set). */
    route: 'Show me the way',
    routeA11y: (name: string) => `Route to ${name} in Maps`,
    notToday: 'Not today',
    notTodayA11y: (name: string) => `Hide ${name} for today`,
    closeA11y: 'Close',
  },

  nearbyCard: {
    headerLabel: 'Nearby',
    headerNowLabel: 'Nearby · now',
    openInMaps: 'Open in Maps',
    openInMapsA11y: (placeName: string) => `Open ${placeName} in Maps`,
    tryAnotherPlace: 'Try another place',
    tryAnotherPlaceA11y: 'Try another place',
    refreshLocationA11y: 'Refresh location',
    refreshUpdated: 'Updated',
    refreshFailed: 'Failed',
    alsoClose: 'Also close',
  },

  // ── One task for a whole walk (KAN-708) ──
  asYouGo: {
    question:   (_poi: string) => 'Just one, or as you go?',
    asYouGo:    'As you go',
    justOne:    (_poi: string) => 'Just one',
    seenIt:     'Seen it',
    seenItA11y: (name: string) => `Mark ${name} as seen. The task stays open.`,
    showAnother: (_poi: string) => 'Show me another',
    undo:       'Undo',
    /** Nothing at zero, and "today" only while every mark is from today. */
    count: (poi: string, n: number, today: boolean) =>
      `You've seen ${countWord(n, 'en').toLowerCase()} ${SEEN_EN[poi][n === 1 ? 0 : 1]}${today ? ' today' : ''}`,
    markedA11y: (name: string, next?: string) =>
      `${name} marked as seen. ${next ? `Next: ${next}.` : "I don't know anything else close by for this task."}`,
    /** Under a done task's title. */
    named: (_poi: string, names: string[], more: number) => listed(more > 0 ? [...names, `${countWord(more, 'en').toLowerCase()} more`] : names, 'and'),
  },

  // ── Mall Nearby card (KAN-514) — inside a shopping centre: floors, never distances ──
  mallNearbyCard: {
    title: (centre: string) => `While you're at ${centre}`,
    waitingHere: (n: number) => `${countWord(n, 'en')} waiting here`,
    floor: (floor: string) => `Floor ${floor}`,
    /** Two floors, lowest first: "Floors 0 and 2". */
    floors: (a: string, b: string) => `Floors ${a} and ${b}`,
    /** More than two: "Floors -1, 0 and one more". */
    moreFloors: (a: string, b: string, n: number) => `Floors ${a}, ${b} and ${n === 1 ? 'one' : n} more`,
    tryAnotherPlace: 'Try another place',
    tryAnotherPlaceA11y: (task: string) => `Try another place for ${task}`,
    rowA11y: (task: string, place: string) => `${task}, ${place}`,
    pageA11y: (page: number, total: number) => `Page ${page} of ${total}`,
  },

  newTaskSheet2: {
    closeA11y: 'Close',
    moreDetailsA11y: 'More details',
  },

  importTasksSection: {
    inProgressA11y: 'Import in progress',
    cancelledA11y: 'Import cancelled',
    sectionA11y: 'Import tasks section',
  },

  errorBoundary: {
    tryAgainA11y: 'Try again',
  },

  timePicker: {
    hourA11y: 'Hour',
    minuteA11y: 'Minute',
    formatToggleTo24: 'Clock format: 12 hour. Switch to 24 hour.',
    formatToggleTo12: 'Clock format: 24 hour. Switch to 12 hour.',
  },

  taskReminder: {
    /** notifee trigger notification fired at the task's user-set time (KAN-280). Never "due"/"deadline"/"overdue" — the user asked for this, it's service, not pressure. */
    title: (time: string) => `You wanted this at ${time}`,
    body: (taskTitle: string) => taskTitle,
  },

  datedTaskHandoff: {
    title: 'Brush Away',
    sheetTitle: 'What would you like to do?',
    body: (taskTitle: string) => `You wanted this today — ${taskTitle}`,
    multipleBody: 'You wanted these today',
    forget: 'Forget it',
    tomorrow: 'Tomorrow instead',
    loadError: 'Could not load these tasks. Please try again.',
    tryAgain: 'Try again',
  },

  dailyCheckin: {
    /** KAN-303: the morning "Daily" notification. Intention, not a verdict — no count, no "left"/"overdue"/"unfinished". Echoes the app's own question. */
    title: 'Morning',
    body: "Anything you need while you're out today?",
  },

  calendar: {
    weekdayLabels: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    monthNamesFull: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ],
    fullWeekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    dayCellA11y: (day: number, isToday: boolean, isSelected: boolean) =>
      `${day}${isToday ? ', today' : ''}${isSelected ? ', selected' : ''}`,
    loadError: 'Could not load tasks. Check your connection.',
    loadErrorRetry: 'Could not load tasks. Please try again.',
    statusToday: 'Today',
    statusUpcoming: 'Upcoming',
    statusComplete: 'Day complete',
    statusPast: 'Past',
    noTasks: 'No tasks',
    tasksPlanned: (n: number) => `${n} task${n === 1 ? '' : 's'} planned`,
    tasksNoneCompleted: (n: number) => `${n} task${n === 1 ? '' : 's'} · none completed`,
    tasksDoneStats: (done: number, total: number, pct: number) => `${done} of ${total} done · ${pct}%`,
    backA11y: 'Back',
    screenTitle: 'Calendar',
    jumpToTodayA11y: 'Jump to today',
    today: 'Today',
    previousMonthA11y: 'Previous month',
    nextMonthA11y: 'Next month',
    tryAgainA11y: 'Try again',
    tryAgain: 'Try again',
    dayRun: (n: number) => `${n}-day run`,
    unlockedSuffix: (label: string) => `${label} · unlocked`,
    nothingOnThisDay: 'Nothing on this day.',
    openTodayA11y: 'Open today',
    openToday: 'Open today',
    /** KAN-264 — shown under a rolled task on its origin day, once it's later brushed. Neutral/redemptive — never "missed"/"expired"/"overdue". */
    brushedAwayOn: (weekday: string) => `Brushed away on ${weekday}`,
  },

  shareToDo: {
    shareA11y: (title: string) => `Share ${title}`,
    backA11y: 'Back',
    subtitle: 'Send this to a friend',
    noOpenTasks: 'Nothing waiting to send.',
  },

  sharedTaskInbox: {
    acceptTaskA11y: 'Accept task',
    accept: 'Accept',
    declineTaskA11y: 'Decline task',
    decline: 'Decline',
    backA11y: 'Back',
    notifications: 'Sent to you',
    unreadSuffix: (n: number) => ` (${n})`,
    allCaughtUp: 'All caught up',
  },

};

const ptPT: typeof en = {
  placeSearch: {
    submit: 'Procurar', searching: 'Estou a procurar…', empty: 'Não encontrei nada.',
    tooLong: 'Usa até 200 caracteres.',
    failed: 'Não consigo procurar agora. Tenta outra vez mais tarde.',
    attribution: 'Pesquisa por LocationIQ.com · © colaboradores do OpenStreetMap',
  },

  // In Portuguese "Brush Away" is the app's name and stays in English; the verb
  // never does. Finishing a task is a "pincelada", or "tratar" once done
  // (owner, KAN-498 and KAN-565).
  taskRow: {
    brushAway: (title: string) => `Dar a pincelada: ${title}`,
    unbrush:   (title: string) => `Desfazer a pincelada: ${title}`,
    syncingA11y: 'A sincronizar',
    tripTag:     'Viagem',
    editA11y:    (title: string) => `Alterar: ${title}`,
  },

  emptyState: {
    todayNoTasks:    'Nada para tratar hoje',
    calendarNoTasks: 'Nada para tratar',
    inboxNoShared:   'Nada à tua espera aqui.',
  },

  notification: {
    proximityTitle: (poiType: string, poiLabel: string) => {
      const article = PT_ARTICLE[poiType];
      return article
        ? `Estás perto de ${article} ${labelInSentence(poiLabel)}`
        : `Estás perto de: ${poiLabel}`;
    },
    proximityBody: (count: number) =>
      `Tens ${count} coisa${count === 1 ? '' : 's'} para tratar.`,
    alreadyDone: 'Já está',
    // A colon: no preposition touches a served name (KAN-574).
    placeTitle: (name: string) => `Estás perto de: ${name}`,
    placesTitle: (count: number) => `Estás perto de ${count} locais`,

    centreTitle: (centre: string) => centre,
    // Feminine forms ("Uma", "Duas"): what's waiting is tarefas.
    centreBody: (count: number) => {
      const n = countWord(count, 'pt-PT');
      return count === 1 ? `${n} à espera aqui. Mostro-te o piso.` : `${n} à espera aqui. Mostro-te os pisos.`;
    },

    dailyCompleteTitle: 'Já trataste de tudo hoje',
    dailyCompleteBody:  'Todas as tarefas tratadas. Tela limpa!',
  },

  achievement: {
    dailyCompleteTitle:      'Tudo tratado por hoje!',
    dailyCompleteBody:       'Trataste de todas as tarefas da tua lista. Bom trabalho!',
  },

  share: {
    screenTitle:          'Envia uma tarefa a um amigo',
    sendButton:           (name: string) => `Enviar para ${name}`,
    activityFeedReceived: (senderName: string) => `${senderName} enviou-te uma tarefa`,
    activityFeedSuffix:   'enviou-te uma tarefa',
  },

  newTaskSheet: {
    title:        'O que precisas de fazer?',
    poiQuestion:  'Onde é que isto acontece?',
    subtypeQuestion: 'Tipo específico?',
    haircutEither: 'Qualquer um',
    brandQuestion: 'Que marca?',
    storeDetailQuestion: 'O que procuras?',
    storeDetailType: 'Tipo',
    storeDetailBrand: 'Loja',
    storeDetailBrandA11y: 'Loja específica',
    // KAN-544 — um ginásio pode ser qualquer um, ou de uma cadeia.
    gymQuestion: 'Que ginásio?',
    gymAny: 'Qualquer ginásio',
    gymAnyA11y: 'Qualquer ginásio, não de uma cadeia em particular',
    gymChain: 'Uma cadeia',
    gymChainA11y: 'Uma cadeia específica',
    gymName: 'O teu ginásio',
    gymNameA11y: 'Um ginásio que indicas',
    gymNamePlaceholder: 'Como se chama?',
    gymNameInputA11y: 'Nome do teu ginásio',
    storeBrandPlaceholder: 'Procurar marca de loja',
    storeBrandUnknown: 'Ainda não conheço essa loja — escolhe antes um tipo de loja.',
    bankBrandPlaceholder: 'Procurar banco',
    bankBrandUnknown: 'Ainda não conheço esse banco — escolhe um da lista.',
    catQuestion:  'Que parte da tua vida?',
    catOptional:  ' (opcional)',
    swipeHint:    'Desliza para ver mais',
    morePlaces:   'Nenhum destes? Conheço outros, em Mais detalhes.',
    moreDetails:  'Mais detalhes ›',
    cta:          'Adicionar',
    ctaSubmitting: 'A adicionar…',
    titleExamples: [
      'Comprar pasta de dentes…',
      'Levantar dinheiro…',
      'Devolver o livro à biblioteca…',
      'Passar pela farmácia…',
      'Atestar o depósito a caminho de casa…',
    ],
    poiSearchPlaceholder: 'Um café, uma farmácia, um ginásio…',
    timeQuestion:         'Para quando, mais ou menos?',
    timeOptional:         ' (opcional)',
    datePlaceholder:      'Sem data',
    timePlaceholder:      'Qualquer altura serve',
    clearDateA11y:        'Limpar data',
    clearTimeA11y:        'Limpar hora',
    footerHint:           'Só o quê e o onde',
    confirmToast:         'Entendido. Eu fico atento.',
    confirmToastNoLocation: 'Entendido. Está na tua lista.',
    poiSuggestionHint:    'o meu palpite?',
    poiSuggestionConfirmedSuffix: 'sugestão',
    missing: {
      title:   'Primeiro, diz-me do que precisas.',
      place:   'Não sei bem onde. Escolhes tu?',
      either:  'Pode ser um ou outro. Qual?',
      several: 'Pode ser em vários sítios. Qual?',
      shop:    'Diz-me que tipo de loja, ou qual.',
      bank:    'Diz-me qual é o banco.',
      gym:     'Diz-me que ginásio. Pode ser qualquer um.',
    },
  },

  offline: {
    uncoveredAreaToast: 'Estás fora da zona que já conheço bem — vou precisar de ligação para encontrar sítios aqui.',
    uncoveredAreaInvitationToast: 'Estás fora da zona que já conheço bem. Para a próxima, diz-me antes de saíres — posso aprender um sítio com antecedência.',
    uncoveredAreaInvitationAction: 'Mostra-me',
  },

  tripPlanner: {
    placesIKnowBackA11y: 'Voltar',
    refreshTripA11y: (destination: string) => `Atualizar ${destination}`,
    refresh: 'Atualizar',
    deleteTripA11y: (destination: string) => `Eliminar ${destination}`,
    changeTripDates: 'Alterar as datas',
    changeTripDatesA11y: (destination: string) => `${destination}, alterar as datas`,
    learnBiggerArea: 'Alterar tamanho da zona',
    learnBiggerAreaA11y: (destination: string) => `${destination}, alterar tamanho da zona`,
    entryRowLabel: 'Vais a algum lado?',
    entryRowA11y:  'Planear uma viagem',
    entryRowA11yWithDate: (dateLabel: string) => `Planear uma viagem a partir de ${dateLabel}`,
    destinationQuestion: 'Para onde vais?',
    destinationPlaceholder: 'Faro, Lisboa, Tóquio…',
    datesQuestion: 'Quando vais?',
    radiusTown:          'Só a cidade',
    radiusTownAndAround: 'Cidade e arredores',
    sizeEstimateLine: (mb: string, untilDate?: string) =>
      untilDate
        ? `Cerca de ${mb} — vou saber até ${untilDate}.`
        : `Cerca de ${mb} — vou manter isto atualizado durante cerca de um mês.`,
    exactDownloadSizeLine: (size: string) => `Esta transferência tem ${size}. Toca novamente para continuar.`,
    exactDownloadButton: (size: string) => `Descarregar ${size}`,
    downloadButton:   'Aprender esta zona',
    saveDatesButton:  'Guardar datas',
    saveAreaButton:   'Guardar zona',
    downloadingLabel: 'A aprender a zona…',
    downloadErrorToast: 'Não consegui aprender esta zona — verifica a tua ligação e tenta outra vez.',
    downloadSuccessToast: (destination: string, until: string) => `Já conheço ${destination}. Os sítios de lá ficam no teu telemóvel até ${until}.`,
    downloadStartedToast: (destination: string) => `Estou a aprender ${destination}. Aviso-te quando a conhecer.`,
    downloadReadyTitle: (destination: string) => `Já conheço ${destination}`,
    downloadReadyBody: (until: string) => `No teu telemóvel até ${until}. Encontro os sítios de lá mesmo sem ligação.`,
    downloadFailedBody: (destination: string) => `Não consegui acabar de aprender ${destination}. Abre a viagem para tentar outra vez.`,
    learningLine: 'Estou a aprender esta zona.',
    learnFailedLine: 'Não consegui acabar de aprender esta zona.',
    learnRetry: 'Tentar outra vez',
    learnRetryA11y: (destination: string) => `Tentar aprender ${destination} outra vez`,
    downloadChannel: 'Zonas que estou a aprender',
    editDatesSuccessToast: (destination: string) => `${destination}: datas atualizadas.`,
    editRadiusSuccessToast: (destination: string) => `${destination}: zona atualizada.`,
    changeDatesTitle: 'Alterar as datas',
    placesIKnowTitle: 'Sítios que conheço',
    placesIKnowEmpty: 'Ainda não conheço nenhuma zona de viagem — adiciona uma acima.',
    tripUpcomingRowLabel: (destination: string) => `${destination}, em breve`,
    tripUpcomingRowSubtitle: (untilDate: string) => `Vou saber orientar-me · até ${untilDate}`,
    tripUpcomingRowA11y: (destination: string) => `${destination}, em breve`,
    tripUpcomingRowSubtitleOpen: 'Vou saber orientar-me',
    tripSoonA11y: (destination: string) => `${destination}, em breve — ver as tuas viagens`,
    tripActiveRowLabel: (destination: string, untilDate: string) => `${destination} · até ${untilDate}`,
    tripActiveRowA11y: (destination: string) => `${destination} — viagem em curso`,
    whereWeveBeenRowLabel: (destination: string) => `Onde já estivemos · ${destination}`,
    whereWeveBeenRowA11y:  (destination: string) => `Onde já estivemos — ${destination}`,
    whereWeveBeenEntryRowLabel: 'Onde já estivemos',
    whereWeveBeenEntryRowA11y:  'Ver onde já estivemos',
    habitatRowLabel: 'Onde costumo andar',
    habitatRowSub:   'Atualizado automaticamente ao longo do teu dia',
    tripRowDates:      (start: string, end: string) => `${start} – ${end}`,
    tripRowNoDates:    'Sem datas definidas',
    tripRowKnownUntil: (date: string) => `Vou saber até ${date}`,
    deleteConfirmTitle:  (destination: string) => `Esquecer ${destination}?`,
    deleteConfirmBody:   'Vou deixar de reconhecer sítios aí. Podes sempre voltar a aprender mais tarde.',
    deleteConfirmAction: 'Esquecer',
    deleteCancelAction:  'Manter',
    cancelConfirmTitle:  (destination: string) => `${destination}: afinal já não vais?`,
    cancelConfirmBody:   'Vou deixar de me preparar para esta viagem.',
    cancelConfirmAction: 'Já não vou',
  },

  // ─── "Onde já estivemos" (KAN-257) ─────────────────────────────────────────
  whereWeveBeenScreen: {
    screenTitle: 'Onde já estivemos',
    backA11y: 'Voltar',
    forgetTripLabel: 'Esquecer esta viagem',
    forgetTripA11y: (destination: string) => `Esquecer esta viagem — ${destination}`,
    forgetConfirmTitle: (destination: string) => `Esquecer ${destination}?`,
    forgetConfirmBody: 'Esta viagem deixa de aparecer aqui.',
    forgetConfirmAction: 'Esquecer',
    cancel: 'Cancelar',
  },

  oneTripForAll: {
    entryLabel: 'Uma viagem para todas estas',
    entryA11y:  'Uma viagem para todas estas',
  },

  itineraryOptionsScreen: {
    screenTitle:  'Uma viagem para todas estas',
    cardLabel:    'Paragem a paragem',
    backA11y:     'Voltar',
    refreshA11y:  'Mostrar outro percurso',
    loadingLabel: 'A encontrar o caminho…',
    mallLoadingLabel: 'A procurar centros comerciais…',
    stopsCount:   (n: number) => (n === 1 ? '1 paragem' : `${n} paragens`),
    destinationFavourite: (name: string) => `${name} · o teu favorito`,
    exclusionLine:  (n: number) => (n === 1 ? 'Não encontrei um local para 1 delas' : `Não encontrei um local para ${n} delas`),
    openInMapsA11y: 'Abrir o caminho no mapa',
    emptyStateBody: 'Não encontrei locais para nenhuma delas agora.',
    errorBody:      'Não conseguimos encontrar um percurso para estas tarefas perto de si.',
    retryLabel:     'Tentar novamente',
    mapsOpenFailed: 'Não consegui abrir o mapa. Tenta outra vez.',
    // ── Mall card (KAN-282) ──
    mallCardTitle:     'Num só sítio',
    mallCardSubtitle:  (name: string) => name,
    mallCardCount:     (known: number, total: number) => mallCountPt(known, total, String),
    mallCardA11y:      (name: string, known: number, total: number) =>
      `Num só sítio. ${name}. ${mallCountPt(known, total, n => countWord(n, 'pt-PT').toLowerCase())}`,
    mallNoneKnown:     'Para isto, não conheço nenhum centro comercial por aqui.',
    mallOpenInMapsA11y: 'Abrir o caminho para o centro comercial no mapa',
  },

  contextChip: {
    closeSheetA11y: 'Fechar painel',
    closeA11y:      'Fechar',
    sheetTitle: 'O que conheço aqui',
    sheetBody: (date?: string) =>
      date
        ? `Aprendi os sítios aqui perto — última atualização a ${date}.`
        : 'Aprendi os sítios aqui perto.',
    refreshButton:    'Atualizar agora',
    refreshingLabel:  'A atualizar…',
    refreshErrorToast: 'Não consegui atualizar — verifica a tua ligação e tenta outra vez.',

    mallChipA11y: (name: string) => `${name} — toca para detalhes`,
    tripChipA11y: (destination: string) => `${destination} — toca para detalhes`,
    mallSheetTitle: (name: string) => `${name}, enquanto cá estás`,
    tripSheetTitle: (destination: string) => `${destination}, enquanto cá estás`,
    placeSheetCoverageLine: 'Aprendi os sítios aqui perto.',
    mallSheetFreshnessLine: (date: string) => `Última aprendizagem a ${date}`,
    placeRefreshErrorToast: 'Não consegui atualizar — verifica a tua ligação e tenta outra vez.',
  },

  backgroundWatch: {
    title: 'Estou atento',
    closelyUntil: (time: string) => `A ver com mais atenção até às ${time}.`,
  },

  highAccuracy: {
    rowLabel: 'Muitas lojas juntas?',
    rowSublabelOff: (minutes: number) =>
      `Posso ver com mais atenção durante ${minutes === 60 ? 'uma hora' : `${minutes} minutos`}, para distinguir uma porta da outra. Gasta mais bateria.`,
    rowSublabelOn: (time: string) => `A ver com mais atenção até às ${time}.`,
    channelName: 'Alta precisão',
    notificationTitle: 'Estou a ver com mais atenção',
    notificationBody: (time: string) => `Até às ${time}. Gasta mais bateria.`,
    turnOff: 'Desligar',
    batteryTitle: 'Cuidado com a bateria',
    batteryOpenBody: 'O telemóvel está com pouca bateria ou a poupar. Ver com mais atenção deve gastar o que resta.',
    batteryKeepBody: 'O telemóvel está com pouca bateria ou a poupar, e eu continuo a ver com mais atenção. Isso deve gastar o que resta.',
    turnOn: 'Ligar',
    keepOn: 'Manter ligado',
    notNow: 'Agora não',
    headerUntil: (time: string) => `até às ${time}`,
    headerA11y: (time: string) => `Estou a ver com mais atenção até às ${time}`,
  },

  errandBundle: {
    cardLine: (taskCount: number, anchorName: string) =>
      `${anchorName}: ${taskCount} destas tarefas podem acontecer perto umas das outras — dez minutos a pé à volta daqui.`,
    cardA11y: (taskCount: number, anchorName: string) =>
      `${anchorName}, aqui perto: ${taskCount} tarefas podem acontecer perto umas das outras — toca para detalhes`,
    dismissA11y: 'Agora não',
    sheetTitle: (anchorName: string) => `${anchorName}, aqui perto`,
    sheetIntro: 'Estas podem acontecer perto umas das outras — vê o que encaixa, pela ordem que preferires.',
    closeA11y: 'Fechar',
    closeSheetA11y: 'Fechar painel',
    // KAN-283 — ver nota na versão EN: indica apenas o número de paragens.
    openAllInMaps: (stopCount: number) => `Abrir no Maps — as ${stopCount} paragens`,
    openAllInMapsA11y: (stopCount: number) => `Abrir as ${stopCount} paragens no Maps`,
    deselectStopA11y: (taskTitle: string) => `Deixar ${taskTitle} de fora`,
    selectStopA11y:   (taskTitle: string) => `Incluir ${taskTitle}`,
    deselectStopDisabledA11y: 'Esta fica — uma rota precisa de pelo menos duas paragens',
    // KAN-293 — ver nota na versão EN: convite, nunca plano. Sem urgência,
    // sem promoções, sem preços.
    leisureParkLine: (placeName: string) =>
      `${placeName} fica mesmo ali — que tal um passeio, já que estás por perto?`,
    leisureOtherLine: (placeName: string) => `${placeName} também fica mesmo ali.`,
    leisureKeepInMind: 'Juntar à rota',
    leisureKeepInMindA11y: (placeName: string) => `Juntar ${placeName} a esta rota`,
    leisureKeptConfirmation: (placeName: string) => `${placeName} vai entrar nesta rota do Maps.`,
    leisureGetTickets: 'Comprar bilhetes',
    leisureGetTicketsA11y: (placeName: string) => `${placeName}, abrir o site`,
  },

  tripOffer: {
    line: 'Estás em viagem?',
    body: 'Quanto tempo ficas?',
    aFewDays: 'Uns dias',
    justToday: 'Só hoje',
    notNow: 'Agora não',
    dismissBody: 'Paro de perguntar aqui?',
    notForArea: 'Aqui não',
    rowA11y: (line: string) => `${line} Toca para responder`,
    dismissA11y: 'Dispensar',
  },

  notificationRow: {
    title: 'Aviso-te quando estiveres perto?',
    subtitle: 'Posso mandar-te uma notificação, se a app não estiver fechada.',
    dismissA11y: 'Não voltar a perguntar',
  },

  tripSuggestion: {
    cardLine: (place: string, day: string) =>
      `${place}, no dia ${day}? Posso aprender o sítio antes de saíres.`,
    cardA11y: (place: string, day: string) =>
      `${place}, no dia ${day}? Posso aprender o sítio antes de saíres — toca para configurar`,
    dismissA11y: 'Agora não',
  },

  dayCard: {
    changeDayA11y: (date: string) => `${date}, mudar o dia`,
    changePlaceA11y: (place: string) => `${place}, mudar o sítio`,
  },

  dayLive: {
    windowMorning:   'Esta manhã',
    windowAfternoon: 'Esta tarde',
    windowEvening:   'Esta noite',
    windowAllDay:    'Todo o dia',
    noWindow:        'Hoje',
    sinceYesterday:  (part: 'morning' | 'afternoon' | 'evening') =>
      ({ morning: 'Desde ontem de manhã', afternoon: 'Desde ontem à tarde', evening: 'Desde ontem à noite' })[part],
    end:             'Por hoje é tudo',
    leftQuestion:    (place: string) => `${place}: parece que já saíste. Acabou o dia por lá?`,
    notYet:          'Ainda não',
    addLineQuestion: 'Mais alguma coisa para hoje?',
    backA11y:        'Voltar',
    loadFailed:      'Não consegui abrir este dia.',
    landmarkLine:    (place: string) => `${place} fica mesmo ali.`,
    landmarkDismiss: 'Hoje não',
    landmarkDismissA11y: (place: string) => `Esconder ${place} por hoje`,
  },

  dayMemory: {
    caption: (weekday: string, from: 'morning' | 'afternoon' | 'evening', to: 'morning' | 'afternoon' | 'evening') => {
      const at = { morning: 'de manhã', afternoon: 'à tarde', evening: 'à noite' };
      const since = { morning: 'da manhã', afternoon: 'da tarde', evening: 'da noite' };
      const until = { morning: 'à manhã', afternoon: 'à tarde', evening: 'à noite' };
      return from === to ? `${weekday} ${at[from]}` : `${weekday}, ${since[from]} ${until[to]}`;
    },
    captionIntoNight: (weekday: string, from: 'morning' | 'afternoon' | 'evening') => {
      const since = { morning: 'da manhã', afternoon: 'da tarde', evening: 'da noite' };
      return `${weekday}, ${since[from]} à madrugada`;
    },
    // Weekdays are lower case inside a pt-PT sentence.
    captionOvernight: (weekday: string, from: 'morning' | 'afternoon' | 'evening', next: string, to: 'morning' | 'afternoon' | 'evening') => {
      const at = { morning: 'de manhã', afternoon: 'à tarde', evening: 'à noite' };
      return `De ${weekday.toLocaleLowerCase('pt-PT')} ${at[from]} a ${next.toLocaleLowerCase('pt-PT')} ${at[to]}`;
    },
    sendA11y: 'Enviar este dia',
    sendFailed: 'Não consegui fazer a imagem. Tenta outra vez.',
    // pt-PT says "pincelada", never the English verb (feminine count words).
    brushed: (n: number) => (n === 1 ? 'Deste uma pincelada.' : `Deste ${countWord(n, 'pt-PT').toLowerCase()} pinceladas.`),
    near: (names: string[], more: number) => {
      const all = more > 0 ? [...names, `mais ${more}`] : names;
      const list = all.length === 1 ? all[0] : `${all.slice(0, -1).join(', ')} e ${all[all.length - 1]}`;
      return `Passaste perto de: ${list}.`;
    },
    question:       'Mais alguma coisa de hoje?',
    questionOn:     (weekday: string) => `Mais alguma coisa de ${weekday.toLocaleLowerCase('pt-PT')}?`,
    keepsakePlaceholder: 'Fotografias, o tempo, uma música',
    addKeepsakeA11y: 'Acrescentar',
    raiseA11y:      (title: string) => `${title}, mais um`,
    lowerA11y:      (title: string) => `${title}, menos um`,
    answered:       'É tudo',
  },

  addSheetTabs: {
    todo:      'Fazer',
    // The one permitted use of "Passeio" in the UI (KAN-413, Naming).
    goOut:     'Passeio',
    todoA11y:  'Algo para fazer',
    goOutA11y: 'Ir a algum lado',
  },
  appUpdate: {
    title: 'Preciso de uma atualização',
    subtitle: 'Há coisas que não funcionam sem ela. Toca para abrir o Google Play.',
    rowA11y: 'Preciso de uma atualização. Há coisas que não funcionam sem ela. Abrir o Google Play.',
    dismissA11y: 'Esconder isto',
    refused: 'Preciso de uma atualização para isto. Podes atualizar-me no Google Play.',
    lantern: 'Preciso de uma atualização para ver o que há por aqui.',
    profileLabel: 'Atualizar a app',
  },
  connection: {
    needed: 'Preciso de ligação para isto, por isso nada mudou. Tenta outra vez quando voltares a estar online.',
    weak: 'Ainda não tive resposta. Continuo à espera, mas pode demorar.',
  },

  goOut: {
    title:       'Para onde?',
    placeholder: 'Um sítio que tens em mente',
    noConnection: 'Sem ligação, não consigo preparar uma saída. Fico pronto assim que voltares a estar online.',
    dayToday:    'Hoje',
    dayTomorrow: 'Amanhã',
    windowMorning:   'Manhã',
    windowAfternoon: 'Tarde',
    windowEvening:   'Noite',
    windowAllDay:    'Todo o dia',
    lineQuestion:    'O que queres fazer lá?',
    removeLineA11y:  (title: string) => `Tirar ${title}`,
    // Masculine: what is counted is a "sítio".
    // Owner, 2026-12-07: no preposition ever touches a place name in pt-PT (the
    // article belongs to each name: o Porto, a Amadora). The card's head already
    // names the place, so the line says "por lá", or "por aqui" when standing there.
    knownCount: (n: number, _place: string, here = false) => {
      const word = n === 1 ? 'um' : n === 2 ? 'dois' : countWord(n, 'pt-PT').toLowerCase();
      return `Conheço ${word} ${n === 1 ? 'sítio' : 'sítios'} ${here ? 'por aqui' : 'por lá'}.`;
    },
    knownPlenty: (_place: string, here = false) => `Conheço muitos sítios ${here ? 'por aqui' : 'por lá'}.`,
    noneKnown: (_label: string, _place: string, here = false) => `Ainda não conheço nenhum sítio destes ${here ? 'por aqui' : 'por lá'}.`,
    bringAlong: (n: number) => n === 1
      ? 'Encontrei uma coisa da tua lista que podes fazer lá'
      : `Encontrei ${countWord(n, 'pt-PT').toLowerCase()} coisas da tua lista que podes fazer lá`,
    bringAlongTickA11y: (title: string) => `Levar ${title}`,
    keep: 'Guardar este dia',
    footerAhead: 'Ajudo quando chegarmos.',
    footerHere:  'Estou a tratar disso.',
    keptHere:  (place: string) => `${place}, hoje. Fica por cima da tua lista.`,
    // The name first, never after "em" (owner, 2026-12-07).
    keptSoon:  (day: string, place: string) => `${place}, ${day.charAt(0).toLowerCase()}${day.slice(1)}. Deixa comigo.`,
    keptLater: (date: string, place: string) => `${place}, ${date.charAt(0).toLowerCase()}${date.slice(1)}. Fica à espera em Sítios que conheço.`,
    // "a zona": a pronoun would have to agree with the place name.
    keptLearning: (day: string, place: string) => `${place}, ${day.charAt(0).toLowerCase()}${day.slice(1)}. Vou conhecer a zona antes disso.`,
    // KAN-596. The name first, never after "em" (owner, 2026-12-07).
    heldLive:     (place: string) => `${place}, hoje. Já lá estás. Acrescentar?`,
    heldToday:    (place: string) => `Já tens ${place} hoje. Acrescentar?`,
    heldTomorrow: (place: string) => `Já tens ${place} amanhã. Acrescentar?`,
    heldOn:       (place: string, day: string) => `Já tens ${place} ${/^(s[áa]bado|domingo)/i.test(day) ? 'no' : 'na'} ${day}. Acrescentar?`,
    rowOn:       (place: string, weekday: string) => `${place} ${/^(s[áa]bado|domingo)/i.test(weekday) ? 'no' : 'na'} ${weekday}`,
    rowTomorrow: (place: string) => `${place} amanhã`,
    rowToday:    (place: string) => `${place} hoje`,
    rowSub: (n: number) => (n === 1 ? 'Uma coisa' : `${countWord(n, 'pt-PT')} coisas`),
    unplannedSub: (n: number, today: boolean) =>
      `Deste ${n === 1 ? 'uma pincelada' : `${countWord(n, 'pt-PT').toLowerCase()} pinceladas`} lá ${today ? 'hoje' : 'ontem'}.`,
    unplannedNext: 'Da próxima vez, diz-me o dia e eu deixo tudo pronto.',
    unplannedShowMe: 'Mostra-me como',
    tellMeMorning: 'Avisa-me nessa manhã',
    morningTitle: (place: string) => place,
    morningBody: (n: number) => (n === 0 ? 'É hoje.' : `É hoje. ${n === 1 ? 'Uma coisa' : `${countWord(n, 'pt-PT')} coisas`} à espera.`),
    morningChannel: 'Dias que aí vêm',
    // KAN-528 — draft, owner to review. "zona", never "bairro".
    find: {
      knowTitle: 'Já sabes onde?',
      knowSub: 'Diz-me o sítio.',
      notSureTitle: 'Não sabes bem onde?',
      notSureSub: 'Diz-me o que queres. Eu encontro o sítio.',
      question: 'O que procuras?',
      more: 'Mais',
      fewer: 'Menos',
      pickToLook: 'Escolhe um ou mais e eu procuro.',
      takesLonger: 'Isto demora mais um pouco, mas eu trato disso.',
      stillLooking: 'Ainda à procura.',
      noneWithin: (km: number, max: boolean) =>
        `Até cerca de ${km} km daqui, não conheço nenhum sítio com tudo isso${max ? ', e é o mais longe que procuro' : ''}.`,
      offline: 'Agora não consigo procurar. Diz-me o sítio e ajudo quando chegarmos.',
      otherAreas: 'Mostrar outras zonas',
      backToFirst: 'Voltar às primeiras',
      thatsAll: 'É tudo o que conheço por aqui.',
      backA11y: 'Voltar',
      about: (meters: number) => {
        const hundreds = Math.max(Math.round(meters / 100), 1) * 100;
        return `Cerca de ${hundreds < 1000 ? `${hundreds} m` : `${Math.round(meters / 1000)} km`}`;
      },
      one: (distance: string) => `Está lá. ${distance}.`,
      // Masculine: what is counted agrees with "sítios".
      complete: (n: number, compact: boolean, distance: string) => {
        const word = ['um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'][n - 1] ?? String(n);
        return `Os ${word}, ${compact ? 'a poucos passos uns dos outros' : 'espalhados'}. ${distance}.`;
      },
      partial: (found: string, missing: string, distance: string) =>
        `${found.charAt(0).toUpperCase()}${found.slice(1)}. Sem ${missing} que eu conheça. ${distance}.`,
      cityFirst: (city: string, line: string) => `${city}. ${line}`,
      areaA11y: (name: string, line: string) => `${name}. ${line}`,
      reachLine: (km: number, floorKm: number, from: string | null, max: boolean) =>
        `${from ? `${from}, ` : ''}${floorKm > 0 ? `${from ? 'entre' : 'Entre'} cerca de ${floorKm} e ${km} km` : `${from ? 'até' : 'Até'} cerca de ${km} km`} ${from ? 'à volta' : 'daqui'}${max ? ', o mais longe que procuro' : ''}`,
      reachAction: 'Mais perto ou mais longe?',
      reachA11y: 'Até onde procuro',
      reachValueA11y: (km: number, floorKm: number) => (floorKm > 0 ? `Entre cerca de ${floorKm} e ${km} km` : `Até cerca de ${km} km`),
      reachCloser: 'Incluir as mais perto',
      reachFurther: 'Procurar mais longe',
      noneBand: (floorKm: number, km: number, max: boolean) =>
        `Não conheço nenhum sítio com tudo isso entre ${floorKm} e ${km} km${max ? ', e é o mais longe que procuro' : ''}.`,
    },
  },

  offGrid: {
    profileRowLabel: 'Vais ficar sem rede?',
    profileRowSublabel: 'Vais para algum sítio sem rede por umas horas? Posso preparar-me.',
    profileRowA11y: 'Configurar um período sem rede',
    screenTitle: 'Vais ficar sem rede por umas horas?',
    durationFewHours: 'Umas horas',
    durationUntilTonight: 'Até logo à noite',
    durationPickTime: 'Escolher uma hora',
    destinationOverridePrompt: 'Noutro sítio?',
    destinationPlaceholder: 'Faro, Lisboa, Tóquio…',
    currentAreaLabel: 'esta zona',
    confirmButton: 'Preparar',
    confirmingLabel: 'A preparar…',
    confirmToast: (until: string) => `Entendido — vou conhecer esta zona até às ${until}.`,
    errorToast: 'Não consegui preparar esta zona — verifica a tua ligação e tenta outra vez.',
    welcomeBackToast: (n: number) => `Bem-vindo de volta — ${n} ${n === 1 ? 'coisa foi' : 'coisas foram'} riscada${n === 1 ? '' : 's'} enquanto estavas sem rede.`,
    chipA11y: (until: string) => `Sem rede até às ${until}`,
    sheetTitle: 'Sem rede',
    sheetBody: (until: string) => `Vou conhecer esta zona até às ${until}.`,
    untilTomorrow: (until: string) => `Vou conhecer esta zona até às ${until} de amanhã.`,
  },

  home: {
    useHere: 'Usar a tua localização atual',
    savedHere: 'Guardada a partir da tua localização',
    locationError: 'Não consegui obter a tua localização. Verifica o acesso à localização ou procura uma morada.',
    backA11y: 'Voltar',
    loadingA11y: 'A carregar morada',
    savingA11y: 'A guardar',
    cancel: 'Cancelar',
    settingsRowLabel: 'Casa',
    /** KAN-678 — the pop-up behind the Lantern's "Where's home?". */
    askTitle: 'Onde é casa?',
    askBody: 'Ajudo-te por lá, mesmo sem rede. Sem isso, mostro só a zona em que estás.',
    askYes: 'Indicar a morada',
    askNo: 'Não é preciso',
    settingsRowEmptySublabel: 'Diz-me onde é e ajudo-te perto de casa, mesmo sem rede.',
    screenTitle: 'Casa',
    searchPlaceholder: 'Procura a tua morada…',
    note: 'Perto de casa, posso ajudar-te mesmo sem rede. Tenho os sítios de lá à mão. A tua morada fica guardada na tua conta e só tu a podes ver.',
    changeButton: 'Alterar',
    clearButton: 'Limpar',
    clearConfirmTitle: 'Limpar morada de casa?',
    clearConfirmBody: 'Deixo de ter os sítios à volta à mão para quando não há rede.',
    clearConfirmAction: 'Limpar',
    clearCancelAction: 'Manter',
    saveErrorToast: 'Não consegui guardar — verifica a tua ligação e tenta outra vez.',
    clearErrorToast: 'Não consegui limpar — verifica a tua ligação e tenta outra vez.',
  },

  // ─── Lantern — cabeçalho de familiaridade do Hoje (KAN-301) ──────────────────
  lantern: {
    home: 'À volta de casa',
    outside: 'Por aí',
    /** KAN-678 — takes turns with the area until there is an answer. */
    whereIsHome: 'Onde é casa?',
    tellMe: 'Diz-me',
    whereIsHomeA11y: 'Diz-me onde é casa',
    lookingAround: 'À procura…',
    cantFindYou: 'Não te encontro',
    turnOnLocation: 'Ligar a localização',
    turnOnLocationA11y: 'Não te encontro. Ligar a localização.',
    buildingArea: 'Ainda estou a conhecer esta zona — em breve sei mais.',
    nearestOnly: 'Ainda estou a conhecer esta zona. Para já só tenho os 20 sítios de cada tipo mais próximos.',
    townReady: 'Já conheço esta zona.',
    googleCredit: 'Google Maps',
    degradedArea: 'Neste momento conheço menos por aqui do que é costume. Vou completar quando puder.',
    savingBattery: 'A poupar bateria, por isso procuro menos vezes.',
    nothingInCentre: 'Nada da tua lista aqui dentro.',
    nothingNear: 'Nada da tua lista aqui perto.',
    looking: 'A ver o que há aqui perto para a tua lista…',
    noAnswer: 'Não consegui ver o que há aqui perto.',
    tryAgain: 'Tentar outra vez',
    closedNear: 'O que há aqui perto deve estar fechado agora.',
    firstDaysHint: 'Toca na luz para veres os sítios que conheço.',
    favouriteNear: (name: string) => `${name} fica aqui perto. Um dos teus favoritos.`,
    favouriteCallA11y: (label: string) => `${label}. Um dos teus favoritos fica aqui perto. Vê os sítios que conheço.`,
    favouriteLineA11y: (name: string) => `${name} fica aqui perto. Um dos teus favoritos. Abrir.`,
    placesPillA11y: (label: string) => `${label}. Vê os sítios que conheço.`,
    dayOutA11y: (place: string) => `${place}. O teu dia fora. Vê os sítios que conheço.`,
  },

  clusterRow: {
    // Feminino: o que se conta são tarefas (countWord pt-PT).
    clusterTitle: (n: number) => `${countWord(n, 'pt-PT')} destas ficam perto umas das outras`,
    // Sem artigo, como notification.proximityTitle.
    nearestTitle: (poiLabel: string) => `Mais perto: ${labelInSentence(poiLabel)}`,
    about: (distance: string) => `cerca de ${distance}`,
    clusterA11y: (n: number, distance: string) =>
      `${countWord(n, 'pt-PT')} destas ficam perto umas das outras, cerca de ${distance}. Uma viagem para todas estas.`,
    nearestA11y: (poiLabel: string, distance: string) =>
      `Mais perto: ${labelInSentence(poiLabel)}, cerca de ${distance}. Abrir no mapa.`,
  },

  // ─── Places — ecrã atrás do botão da Lanterna (KAN-304) ──────────────────────
  places: {
    screenTitle: 'Sítios que conheço',
    rowSublabel: 'A tua casa, os teus favoritos e as tuas viagens.',
    backA11y: 'Voltar',
    tabPlaces: 'Sítios',
    tabTrips: 'Viagens',
    teachAction: 'Um sítio de que gostas?',
    sectionFavourites: 'Favoritos',
    tripsAddAction: 'Vais a algum lado?',
    nextUp: 'A seguir',
    sectionWhereGoing: 'Onde vais',
    whereGoingSub: 'Vou saber orientar-me, mesmo sem rede.',
    sectionWhereBeen: 'Onde estiveste',
    emptyFavourites: 'Diz-me um sítio de que gostas e ele fica aqui à tua espera.',
    emptyPlanned: 'Diz-me para onde vais e eu fico a conhecer primeiro.',
    emptyPastTrips: 'As viagens que terminaste vêm descansar aqui.',
    teachTitle: 'Um sítio de que gostas?',
    teachSubtitle: 'Quando houver mais do que um, escolho o teu.',
    teachTypeLabel: 'Que tipo de sítio?',
    teachFoodType: 'Tipo de comida',
    teachStoreType: 'Tipo de loja',
    teachNameLabel: 'A qual costumas ir?',
    teachNamePlaceholder: 'Escreve uma marca — tipo Pingo Doce',
    teachFoodTypeNameLabel: 'Que tipo de comida?',
    teachFoodTypePlaceholder: 'Escreve um tipo — tipo Sushi',
    teachStoreTypeNameLabel: 'Que tipo de loja?',
    teachStoreTypePlaceholder: 'Escreve um tipo — tipo Roupa',
    teachSaveAction: 'Adicionar',
    teachCancelA11y: 'Cancelar',
    forgetA11y: (name: string) => `Esquecer ${name}`,
    closeBy: 'Aqui perto',
    closeByA11y: (name: string) => `${name}, um dos teus favoritos. Aqui perto.`,
    forgetPlaceTitle: (name: string) => `Esquecer ${name}?`,
    forgetPlaceBody: 'Deixo de o pôr à frente.',
    forgetPlaceConfirm: 'Esquecer',
    forgetPlaceCancel: 'Manter',
    forgetTripTitle: (dest: string) => `Esquecer ${dest}?`,
    forgetTripBody: 'A memória vai, e o que pincelaste para ela.',
    forgetTripConfirm: 'Esquecer esta viagem',
    forgetTripCancel: 'Manter',
    dayThings: (n: number) => (n === 1 ? 'Uma coisa' : `${countWord(n, 'pt-PT')} coisas`),
    dayWhen: (weekday: string, window?: 'morning' | 'afternoon' | 'evening' | 'allDay') => {
      if (!window) { return weekday; }
      if (window === 'allDay') { return `${weekday}, todo o dia`; }
      return `${weekday} ${({ morning: 'de manhã', afternoon: 'à tarde', evening: 'à noite' })[window]}`;
    },
    forgetDayConfirm: 'Esquecer este dia',
  },

  settings: {
    screenTitle: 'Definições',
    backA11y: 'Voltar',
    sectionTasks: 'Tarefas',
    sectionAppearance: 'Aparência',
    sectionLocationBattery: 'Localização e bateria',
    sectionImportTasks: 'Importar tarefas',
    sectionAccount: 'Conta',
    sectionApp: 'A aplicação',
    manageCategories: 'Categorias',
    notificationPreferences: 'Notificações',
    themeRowLabel: 'Tema',
    themeSheetTitle: 'Claro ou escuro?',
    themeSystem: 'Como no teu telemóvel',
    themeLight: 'Claro',
    themeDark: 'Escuro',
    saveBattery: 'Poupar bateria quando está fraca',
    saveBatterySublabel: 'Com pouca bateria, procuro sítios menos vezes.',
    saveBatteryToggleA11y: 'Alternar poupança de bateria fraca',
    wifiOnlyDownloads: 'Só descarregar com Wi-Fi',
    wifiOnlyDownloadsSublabel: 'Aprendo os sítios à tua volta antes de precisares deles — cerca de 30 KB por zona. Se deixares desligado, faço-o em qualquer ligação.',
    wifiOnlyDownloadsToggleA11y: 'Alternar descarregar só com Wi-Fi',
    languageRowLabel: 'Idioma',
    languageSheetTitle: 'Escolhe um idioma',
    placeNamesRowLabel: 'Nomes dos locais',
    placeNamesSheetTitle: 'Escolhe o idioma dos locais',
    placeNamesNative: 'Idioma nativo do país',
    placeNamesSource: 'Como encontrei',
    languageEnglish: 'English',
    languagePortuguese: 'Português',
    languageCancel: 'Cancelar',
    importGoogleTasks: 'Google Tasks',
    importGoogleCalendar: 'Google Calendar',
    importReminders: 'Lembretes',
    importCalendar: 'Calendário',
    importInProgressA11y: 'Importação em curso',
    importedCount: (count: number) => `${count} importada${count === 1 ? '' : 's'}`,
    importFailedRetry: 'Falhou · tentar novamente',
    importErrorMessage: 'Falha na importação. Tenta outra vez.',
    feedback: 'Alguma coisa não está bem?',
    feedbackSub: 'Ou tens uma ideia? Manda-me um email.',
    feedbackSubject: 'Brush Away: um problema ou uma ideia',
    feedbackPhone: 'Sobre este telemóvel:',
    feedbackErrorTitle: 'Não consegui abrir a tua app de email',
    feedbackErrorBody: (address: string) => `Podes escrever-me para ${address}.`,
    signOutConfirmTitle: 'Terminar sessão?',
    signOutConfirmBody: 'Vais precisar de iniciar sessão novamente para ver as tuas tarefas.',
    signOutConfirmAction: 'Terminar sessão',
    signOutCancelAction: 'Cancelar',
    signOutErrorTitle: 'Erro',
    signOutErrorBody: 'Falha ao terminar sessão. Tenta outra vez.',
    deleteAccount: 'Eliminar a conta ou os dados',
    deleteAccountSublabel: 'Abre uma página em brushaway.app que explica como.',
    deleteAccountErrorTitle: 'Não consegui abrir a página',
    deleteAccountErrorBody: 'Podes encontrá-la em brushaway.app/pt/delete-account.',
    footerVersion: (version: string) => `Brush Away · v${version}`,
    footerAttribution: 'Dados de locais e localização © Overture Maps Foundation (CDLA-Permissive 2.0) e colaboradores do OpenStreetMap (ODbL), com correções da comunidade Brush Away e dados oficiais de caixas MULTIBANCO. Pesquisa de moradas por LocationIQ. Google Maps enquanto conheço uma zona nova',
  },

  login: {
    tagline: 'Uma pincelada de cada vez, pelo caminho.',
    emailLabel: 'Email',
    emailPlaceholder: 'tu@exemplo.com',
    passwordLabel: 'Palavra-passe',
    forgotPassword: 'Esqueceste-te da palavra-passe?',
    showPassword: 'Ver',
    hidePassword: 'Ocultar',
    showPasswordA11y: 'Ver palavra-passe',
    hidePasswordA11y: 'Ocultar palavra-passe',
    passwordPlaceholderSignup: 'Mín. 6 caracteres',
    passwordPlaceholderSignin: '••••••••',
    orDivider: 'ou',
    continueWithGoogle: 'Continuar com Google',
    createAccount: 'Criar conta',
    signIn: 'Entrar',
    createAccountA11y: 'Criar conta',
    signInA11y: 'Entrar',
    alreadyHaveAccount: 'Já tens conta? ',
    dontHaveAccount: 'Não tens conta? ',
    signInLink: 'Entrar',
    signUpLink: 'Criar conta',
    errorInvalidEmail: 'Introduz um endereço de email válido.',
    errorUserNotFound: 'Não encontrámos nenhuma conta com este email.',
    errorInvalidCredential: 'Email ou palavra-passe inválidos. Verifica as tuas credenciais.',
    errorWrongPassword: 'Palavra-passe incorreta. Tenta outra vez.',
    errorEmailInUse: 'Já existe uma conta com este email.',
    errorWeakPassword: 'A palavra-passe deve ter pelo menos 6 caracteres.',
    errorTooManyRequests: 'Demasiadas tentativas. Espera um momento e tenta outra vez.',
    errorNetwork: 'Erro de rede — verifica a tua ligação.',
    errorCreateAccountGeneric: 'Não foi possível criar a conta. Tenta outra vez.',
    errorSignInGeneric: 'Falha ao entrar. Tenta outra vez.',
    errorEmailRequired: 'Introduz o teu endereço de email.',
    errorPasswordRequired: 'Introduz a tua palavra-passe.',
    errorGoogleSignIn: 'Falha ao entrar com Google. Tenta outra vez.',
  },

  usernameSetup: {
    title: 'Escolhe um nome de utilizador',
    subtitle: 'É assim que os amigos te encontram e te enviam tarefas.',
    placeholder: 'oteuidentificador',
    inputA11y: 'Nome de utilizador',
    hint: '3–20 carateres · letras, números e underscores apenas',
    continueButton: 'Continuar',
    note: 'Podes alterar o teu nome de utilizador uma vez cada 30 dias.',
    errorTaken: (value: string) => `@${value} já está a ser usado. Escolhe outro.`,
    errorGeneric: 'Algo correu mal. Tenta outra vez.',
    errorTooShort: (min: number) => `São necessários pelo menos ${min} carateres.`,
    errorTooLong: (max: number) => `Máximo de ${max} carateres.`,
    errorInvalidChars: 'Apenas letras minúsculas, números e underscores.',
  },

  notificationPreferences: {
    screenTitle: 'Notificações',
    backA11y: 'Voltar',
    loadingA11y: 'A carregar preferências',
    allowedLabel: 'Permitir notificações',
    allowedOffSublabel: 'Enquanto isto estiver desligado, não te posso mandar notificações.',
    sectionWhenOut: 'Quando estás fora',
    sectionDaily: 'Diário',
    sectionFromPeople: 'De pessoas',
    proximityLabel: 'Avisos por perto',
    proximitySublabel: 'Quando estiveres perto de um sítio a que uma tarefa pertence, eu aviso-te.',
    eodLabel: 'Ponto da manhã',
    eodSublabel: 'Um toque calmo de manhã para imaginares o que podes precisar quando saíres.',
    reminderTimeLabel: 'Hora do lembrete',
    reminderTimeA11y: (time: string) => `Hora do lembrete: ${time}`,
    sharedTasksLabel: 'Amigos',
    sharedTasksSublabel: 'Aviso-te de convites, tarefas e desafios entre ti e os teus amigos.',
  },

  onboarding: {
    logoA11y: 'Brush Away',
    welcomeTitle: 'Diz-me do que precisas.',
    welcomeBody: 'Quando estiveres perto de um sítio para isso, eu mostro-te.',
    letsBegin: 'Vamos começar',
    nothingSaved: 'Experimenta primeiro. Nada fica guardado.',
    pickTitle: 'Vamos experimentar.',
    pickBody: 'Imagina que precisas de uma destas coisas. Qual?',
    picks: {
      supermarket: { task: 'Comprar leite', place: 'Qualquer supermercado', near: 'Estás perto de um supermercado.' },
      atm: { task: 'Levantar dinheiro', place: 'Qualquer multibanco', near: 'Estás perto de um multibanco.' },
      pharmacy: { task: 'Comprar pasta de dentes', place: 'Qualquer farmácia', near: 'Estás perto de uma farmácia.' },
      cafe: { task: 'Beber um café', place: 'Qualquer café', near: 'Estás perto de um café.' },
    },
    waitingTitle: 'Está na tua lista.\nJá podes esquecer.',
    waitingBody: 'Agora imagina que andas na rua, a pensar noutra coisa. Eu fico atento.',
    walk: 'Vamos dar uma volta',
    you: 'És tu',
    walkSceneA11y: (place: string) => `Uma rua. És tu. Mais à frente: ${place}.`,
    walkingA11y: 'Vais a andar.',
    nearBody: 'Por isso, aqui está.',
    swipeHint: 'Já está? Passa o dedo para dar a pincelada.',
    doneTitle: 'É assim que funciona.',
    doneBody: 'Dizes-me, esqueces, e eu mostro-te quando estiveres perto.',
    onlyPractice: 'Isto foi só para experimentar. Nada ficou guardado.',
    addSomething: 'Adiciona algo de que precisas',
    later: 'Mais tarde',
  },

  categories: {
    work: 'Trabalho',
    health: 'Saúde',
    errands: 'Recados',
    personal: 'Pessoal',
  },

  poiCatalogSingular: {
    historical_landmark: 'Ponto de interesse',
    heritage_landmark:   'Local histórico',
  } as Partial<Record<string, string>>,
  poiCatalog: {
    // KAN-408 — Nature and Landmarks.
    viewpoint:                            'Miradouro',
    waterfall:                            'Cascata',
    river:                                'Rio',
    mountain:                             'Montanha',
    lake:                                 'Lago',
    island:                               'Ilha',
    surf_spot:                            'Praia de surf',
    hot_spring:                           'Termas',
    nature_preserve:                      'Reserva natural',
    plaza:                                'Praça',
    bridge:                               'Ponte',
    lighthouse:                           'Farol',
    marina:                               'Marina',
    theatre:                              'Teatro',
    music_venue:                          'Sala de espetáculos',
    amusement_park:                       'Parque de diversões',
    aquarium:                             'Aquário',
    art_gallery:                          'Galeria de arte',
    beach:                                'Praia',
    botanical_garden:                     'Jardim botânico',
    bowling_alley:                        'Bowling',
    brewery:                              'Cervejaria artesanal',
    campground:                           'Parque de campismo',
    casino:                               'Casino',
    cemetery:                             'Cemitério',
    church:                               'Igreja',
    community_center:                     'Centro comunitário',
    cultural_center:                      'Centro cultural',
    golf_course:                          'Campo de golfe',
    hiking_area:                          'Percurso pedestre',
    historical_landmark:                  'Pontos de interesse',
    heritage_landmark:                    'Locais históricos',
    mosque:                               'Mesquita',
    museum:                               'Museu',
    night_club:                           'Discoteca',
    rv_park:                              'Parque de autocaravanas',
    spa:                                  'Spa',
    stadium:                              'Estádio',
    synagogue:                            'Sinagoga',
    tennis_court:                         'Court de ténis',
    tourist_attraction:                   'Ponto de interesse',
    water_park:                           'Parque aquático',
    winery:                               'Adega',
    zoo:                                  'Jardim zoológico',
    atm: 'Multibanco',
    cafe: 'Café',
    bakery: 'Padaria',
    ice_cream: 'Geladaria',
    tea: 'Casa de chá',
    // "Sumos", not a translation of "juice bar" — a Portuguese sign says
    // Sumos e Batidos, never "bar de sumos".
    juice: 'Sumos',
    tattoo: 'Estúdio de tatuagens',
    phone_repair: 'Reparação de telemóveis',
    shoe_repair: 'Sapateiro',
    // KAN-476. How the shops sign themselves; chaveiro is pt-BR, and
    // serralheiro also means the metalworker who makes gates.
    locksmith: 'Chaves e fechaduras',
    // KAN-502. Licences, travel documents and roadside help, as ACP offers them.
    motoring_services: 'Serviços ao automobilista',
    // KAN-510. Daycare and pet hotel, for any animal.
    pet_sitting: 'Creche e hotel para animais',
    // KAN-511.
    real_estate_agency: 'Imobiliária',
    clothing_repair: 'Arranjos de roupa',
    lottery: 'Jogos e lotarias',
    tobacco: 'Tabacaria',
    luggage_storage: 'Depósito de bagagem',
    butcher: 'Talho',
    fishmonger: 'Peixaria',
    // Covers the launderette and the dry cleaner alike — one type, because
    // OSM's own shop=dry_cleaning carries 113 elements against 1,232
    // shop=laundry, a split the data does not reliably hold.
    laundry: 'Lavandaria',
    veterinary_care: 'Veterinário',
    car_wash: 'Lavagem auto',
    car_rental: 'Aluguer de carros',
    movie_theater: 'Cinema',
    yoga_studio: 'Estúdio de ioga',
    playground: 'Parque infantil',
    electric_vehicle_charging_station: 'Carregamento elétrico',
    haircut: 'Corte de cabelo',
    barber: 'Barbearia',
    hairdresser: 'Cabeleireiro',
    nail_salon: 'Manicure',
    supermarket: 'Supermercado',
    mini_market: 'Minimercado',
    pharmacy: 'Farmácia',
    gas: 'Combustível',
    gym: 'Ginásio',
    bank: 'Banco',
    currency_exchange: 'Câmbio',
    money_transfer: 'Transferência de dinheiro',
    financial_service: 'Serviço financeiro',
    restaurant: 'Restaurante',
    bar: 'Bar',
    park: 'Parque',
    library: 'Biblioteca',
    post: 'Correios',
    store: 'Loja',
    florist: 'Florista',
    clinic: 'Clínica',
    salon: 'Salão',
    bus: 'Autocarro',
    school: 'Escola',
  },

  dialog: {
    ok: 'OK',
    newMessage: 'Nova notificação',
  },
  locationAsk: {
    title: 'Posso ver onde estás?',
    body: 'Assim mostro-te quando algo da tua lista estiver perto. Consigo ajudar-te enquanto a app está a correr, mesmo com outra à frente. Fechas e eu paro.',
    continue: 'Continuar',
  },
  locationRow: {
    title: 'Não consigo ver onde estás',
    subtitle: 'Liga a localização e mostro-te o que está perto.',
    dismissA11y: 'Esconder isto',
  },
  categoriesScreen: {
    deleteTitle: (name: string) => `Eliminar "${name}"?`,
    deleteBody: 'As tarefas desta categoria ficam como estão.',
    deleteCancel: 'Manter',
    deleteConfirm: 'Eliminar',
    screenTitle: 'Categorias',
    backA11y: 'Voltar',
    sectionBuiltIn: 'Predefinidas',
    sectionCustom: 'Personalizadas',
    loadError: 'Não consegui carregar as categorias. Tenta outra vez.',
    retry: 'Tentar outra vez',
    loading: 'A carregar…',
    emptyCustom: 'Ainda não tens categorias personalizadas',
    addCategory: '+ Adicionar categoria',
    addCategoryA11y: 'Adicionar categoria',
    sheetTitleNew: 'Nova categoria',
    sheetTitleEdit: 'Alterar categoria',
    nameFieldLabel: 'Nome',
    namePlaceholder: 'Nome da categoria',
    nameA11y: 'Nome da categoria',
    nameRequiredError: 'Introduz um nome para a categoria.',
    colorFieldLabel: 'Cor',
    swatchA11y: (hex: string) => `Cor ${hex}`,
    hexPlaceholder: '#rrggbb',
    hexA11y: 'Cor hexadecimal personalizada',
    dismissSheetA11y: 'Fechar painel de categoria',
    cancel: 'Cancelar',
    save: 'Guardar',
    saveA11y: 'Guardar categoria',
    rowA11y: (name: string) => `Categoria ${name}`,
    editButton: 'Alterar',
    editA11y: (name: string) => `Alterar ${name}`,
    deleteA11y: (name: string) => `Eliminar ${name}`,
  },

  today: {
    /** KAN-506 — as datedTaskHandoff.body / multipleBody. */
    wantedToday: (n: number) => (n === 1 ? 'Querias isto hoje' : 'Querias estas coisas hoje'),
    sharedWaitingMany: (n: number) => `Enviaram-te ${countWord(n, 'pt-PT').toLowerCase()} tarefas`,
    sharedFromAndOthers: (name: string) => `${name} e outros`,
    sharedRowA11y: (title: string, subtitle: string) => `${title}. ${subtitle}. Abrir tarefas partilhadas.`,
    weekdays: ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
    months: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
    emptyMessages: [
      'Nada para hoje. Isso não significa que nada importa.',
      'Não sentes falta de pão?',
      'Talvez hoje seja um bom dia para um café na rua.',
      'Pode valer a pena levantar dinheiro enquanto sais.',
      'Falta alguma coisa no armário?',
      'Provavelmente há algo no frigorífico que precisa de ser reposto.',
      'Um dia livre é um presente. O que vais fazer com ele?',
      'Qual é a coisa pela qual o teu eu futuro te vai agradecer?',
      'Vais a algum lado em breve?',
    ],
    sectionTitlePrefix: 'Do que precisas',
    retry: 'Tentar outra vez',
    addSomething: 'Adiciona algo',
    addSomethingHelper: 'Isso são só pensamentos passageiros. Adiciona o que é realmente teu.',
    openCalendarA11y: (weekday: string, day: number) => `Abrir calendário de ${weekday} ${day}`,
    addTaskA11y: 'Adicionar tarefa',
  },

  header: {
    goodMorning: 'Bom dia',
    goodAfternoon: 'Boa tarde',
    goodEvening: 'Boa noite',
    goodNight: 'Boa noite',
    openProfileA11y: 'Abrir perfil',
    pointsA11y: (points: number) => `${points} pontos de conquistas · ver conquistas`,
    pointsSuffix: (points: number) => `${points} pts`,
    socialA11y: (badge: number) => `Social, ${badge} pendentes`,
    socialA11yNoBadge: 'Social',
    notificationsA11yUnread: 'Enviado para ti, à espera da tua resposta',
    notificationsA11y: 'Enviado para ti',
    offlineA11y: 'Sem ligação à internet',
    locationOffA11y: 'Localização desligada. Abrir as definições.',
    notificationsOffA11y: 'Notificações desligadas. Abrir as definições de notificações.',
  },

  achievements: {
    screenTitle: 'Conquistas',
    backA11y: 'Voltar',
    totalPointsLabel: 'Pontos totais',
    totalPointsCaption: 'pontos ganhos até agora',
    newNotificationTitle: 'Nova conquista',
    newNotificationBody: (label: string, line: string) => `${label}. ${line}`,
    topTierPrefix: 'Nível máximo · ',
    tinFallback: 'Estanho',
    tierLabel: (name: string) => ({
      Tin: 'Estanho',
      Bronze: 'Bronze',
      Silver: 'Prata',
      Gold: 'Ouro',
      Adamantium: 'Adamantina',
      Vibranium: 'Vibrânio',
    }[name] ?? name),
    onItsWay: (nextTierName: string) => ` · ${nextTierName} está perto`,
    earnedSection: (count: number) => `Desbloqueadas · ${count}`,
    cardA11y: (label: string) => `Conquista ${label}`,
    ptsEarned: (total: number) => `${total} pts ganhos`,
    toFindSection: (count: number) => `Por descobrir · ${count}`,
    ptsToFind: (points: number) => `${points} pts`,
    loadError: 'Não consegui carregar as tuas conquistas.',
    retry: 'Tentar outra vez',
    secretLabel: 'Conquista secreta',
    secretLine: 'Conto-te o que é quando for tua.',
    moreToFind: 'Há mais por descobrir. Vão aparecendo por si.',
    catalogue: {
      first_task: { label: 'Tirado da cabeça', line: 'Adicionaste a tua primeira tarefa.', goal: 'Adiciona a tua primeira tarefa.' },
      first_brush: { label: 'Primeira pincelada', line: 'Trataste da tua primeira tarefa.', goal: 'Trata da tua primeira tarefa.' },
      right_place: { label: 'No sítio certo, à hora certa', line: 'Trataste de uma tarefa perto do sítio onde ela acontece.', goal: 'Trata de uma tarefa perto do sítio onde ela acontece.' },
      worth_wait: { label: 'Valeu a pena esperar', line: 'Trataste de uma tarefa que esperou três dias ou mais.' },
      custom_cat: { label: 'Torna-a tua', line: 'Criaste uma categoria só tua.' },
      out_about: { label: 'Por aí fora', line: 'Trataste de tarefas para três tipos de sítio, como café, banco ou parque.' },
      challenge_winner: { label: 'Este é teu', line: 'Ganhaste um desafio entre amigos.', goal: 'Ganha um desafio entre amigos.' },
      challenge_tie: { label: 'Foi por pouco', line: 'Empataste num desafio entre amigos.' },
      task_shared: { label: 'Em boas mãos', line: 'Um amigo aceitou uma tarefa que enviaste.' },
      friend_task: { label: 'Uma mãozinha', line: 'Trataste de uma tarefa que um amigo te enviou.' },
      sushi: { label: 'Sem espinhas', line: 'Trataste de uma tarefa perto de um restaurante japonês.', goal: 'Trata de uma tarefa perto de um restaurante japonês.' },
      pizza: { label: 'Uma fatia do dia', line: 'Trataste de uma tarefa perto de um restaurante italiano.', goal: 'Trata de uma tarefa perto de um restaurante italiano.' },
      bakery: { label: 'A sair do forno', line: 'Trataste de uma tarefa perto de uma padaria.', goal: 'Trata de uma tarefa perto de uma padaria.' },
      ice_cream: { label: 'A cereja no topo', line: 'Trataste de uma tarefa perto de uma gelataria.', goal: 'Trata de uma tarefa perto de uma gelataria.' },
      coffee_first: { label: 'Primeiro, café', line: 'Trataste de uma tarefa perto de um café antes das 9:00.', goal: 'Trata de uma tarefa perto de um café antes das 9:00.' },
      the_usual: { label: 'Cheira a café', line: 'Trataste de cinco tarefas perto de cafés.' },
      full_cupboards: { label: 'Leite, ovos e pão', line: 'Trataste de cinco tarefas perto de supermercados.' },
      flowers: { label: 'Em flor', line: 'Trataste de uma tarefa perto de uma florista.', goal: 'Trata de uma tarefa perto de uma florista.' },
      library: { label: 'Chiu', line: 'Trataste de uma tarefa perto de uma biblioteca.', goal: 'Trata de uma tarefa perto de uma biblioteca.' },
      park: { label: 'Ar fresco', line: 'Trataste de uma tarefa perto de um parque.', goal: 'Trata de uma tarefa perto de um parque.' },
      post: { label: 'Com selo e tudo', line: 'Trataste de uma tarefa perto de uma estação de correios.', goal: 'Trata de uma tarefa perto de uma estação de correios.' },
      fresh_cut: { label: 'Só as pontas', line: 'Trataste de uma tarefa perto de um barbeiro ou salão.', goal: 'Trata de uma tarefa perto de um barbeiro ou salão.' },
      beach: { label: 'À beira da água', line: 'Trataste de uma tarefa perto de uma praia.', goal: 'Trata de uma tarefa perto de uma praia.' },
      museum: { label: 'Um toque de cultura', line: 'Trataste de uma tarefa perto de um museu.', goal: 'Trata de uma tarefa perto de um museu.' },
      landmark: { label: 'Vista de postal', line: 'Trataste de uma tarefa perto de um ponto de interesse.', goal: 'Trata de uma tarefa perto de um ponto de interesse.' },
      gym: { label: 'Aquecimento', line: 'Trataste de uma tarefa perto de um ginásio.', goal: 'Trata de uma tarefa perto de um ginásio.' },
      ten_kinds: { label: 'De tudo um pouco', line: 'Trataste de tarefas para 10 tipos de sítio, como café, banco ou parque.' },
      twenty_kinds: { label: 'Pau para toda a obra', line: 'Trataste de tarefas para 20 tipos de sítio, como café, banco ou parque.' },
      before_birds: { label: 'Antes dos pássaros', line: 'Trataste de uma tarefa antes das 7 da manhã.' },
      night_owl: { label: 'Noctívago', line: 'Trataste de uma tarefa depois das 10 da noite.' },
      long_wait: { label: 'Sem pressa', line: 'Trataste de uma tarefa que esperou 30 dias ou mais.' },
      three_in_one: { label: 'Já agora', line: 'Trataste de três tarefas numa hora.' },
      far_10: { label: 'Outros ares', line: 'Trataste de uma tarefa a mais de 10 km de casa.', goal: 'Trata de uma tarefa a mais de 10 km de casa.' },
      far_100: { label: 'Bem longe de casa', line: 'Trataste de uma tarefa a mais de 100 km de casa.', goal: 'Trata de uma tarefa a mais de 100 km de casa.' },
      all_over: { label: 'Aqui e ali', line: 'Trataste de duas tarefas no mesmo dia, a mais de 8 km uma da outra.', goal: 'Trata de duas tarefas no mesmo dia, a mais de 8 km uma da outra.' },
      trip_task: { label: 'Recordação', line: 'Trataste de uma tarefa guardada para uma viagem.' },
      day_out: { label: 'Dia fora', line: 'Trataste de uma tarefa de um dia fora.' },
      friends_3: { label: 'Em boa companhia', line: 'Trataste de três tarefas que amigos te enviaram.' },
      strokes_10: { label: 'Primeira demão', line: 'Trataste de 10 tarefas. Já se veem as cores.' },
      strokes_50: { label: 'Tinta fresca', line: 'Trataste de 50 tarefas. A tinta ainda está fresca.' },
      strokes_100: { label: 'Que pintura', line: 'Trataste de 100 tarefas. Já começa a parecer uma pintura.' },
      strokes_250: { label: 'Uma galeria tua', line: 'Trataste de 250 tarefas. Já dava para encher umas paredes.' },
    },
  },

  moments: {
    food: (food: string, distance: string) => [
      `${food}, a cerca de ${distance} de casa. Boa escolha.`,
      `A cerca de ${distance} de casa. ${food} foi boa ideia.`,
    ],
    fromHome: (distance: string) => [
      `Pincelada a cerca de ${distance} de casa. Esta tarefa apanhou ar.`,
      `A cerca de ${distance} de casa, e mesmo no sítio certo.`,
    ],
    fromFirst: (distance: string) => [
      `A primeira pincelada de hoje foi a cerca de ${distance} daqui. Que dia.`,
      `Cerca de ${distance} entre a primeira pincelada de hoje e esta. Que grande tela.`,
    ],
    waited: (days: number) => [
      `Esta esperou ${days} dias pelo momento certo. Foi agora.`,
      `${days} dias, com toda a calma, e lá foi ela.`,
    ],
    threeInAnHour: [
      'Três pinceladas numa hora. Tanta tinta.',
      'Três numa hora. A tua lista ficou mais leve.',
    ],
  },

  compareAchievements: {
    backA11y: 'Voltar',
    screenTitle: 'Comparar',
    loadError: 'Não consegui carregar a comparação. Tenta mais tarde.',
    you: 'Tu',
    totalPoints: 'Pontos totais',
    achievements: 'Conquistas',
  },

  socialHub: {
    backA11y: 'Voltar',
    screenTitle: 'Amigos',
    refreshA11y: 'Atualizar',
    retry: 'Tentar outra vez',
    brushToDoAction: 'Enviar uma tarefa',
    challengeAction: 'Desafio',
    sectionSharedTasks: 'Tarefas partilhadas',
    sharedTaskA11y: (handle: string) => `Tarefa de ${handle}`,
  },

  friends: {
    addA11y: 'Encontrar um amigo',
    closeSearchA11y: 'Fechar a procura',
    searchPlaceholder: 'O @nome de quem procuras',
    searchHint: 'A partir de três letras, começo a procurar.',
    nobody: (handle: string) => `Não encontrei ninguém com o nome ${handle}.`,
    searchFailed: 'Não consegui procurar agora. Tenta outra vez.',
    add: 'Adicionar',
    addPersonA11y: (handle: string) => `Adicionar ${handle}`,
    invited: 'Convite enviado',
    isFriend: 'Amigos',
    section: 'Amigos',
    none: 'Por agora, somos só nós. Procura alguém pelo nome de utilizador.',
    loadError: 'Não consegui carregar os teus amigos. Tenta outra vez.',
    pictureA11y: (handle: string) => `Foto de ${handle}`,
    openA11y: (handle: string) => `Abrir o perfil de ${handle}`,
    blockedSection: 'Pessoas bloqueadas',
    unblock: 'Desbloquear',
    unblockA11y: (handle: string) => `Desbloquear ${handle}`,
    accept: 'Aceitar',
    decline: 'Recusar',
    acceptInviteA11y: (handle: string) => `Aceitar convite de ${handle}`,
    declineInviteA11y: (handle: string) => `Recusar convite de ${handle}`,
    inviteSuffix: ' quer adicionar-te aos amigos',
    remove: 'Remover dos amigos',
    removeTitle: (handle: string) => `Remover ${handle}?`,
    removeBody: 'Deixam de se ver aqui. As tarefas que já trocaram ficam nas listas onde estão. Se estiverem no mesmo desafio, deixam de estar.',
    removeConfirm: 'Remover',
    block: 'Bloquear',
    blockTitle: (handle: string) => `Bloquear ${handle}?`,
    blockBody: 'Não vai conseguir encontrar-te, convidar-te nem enviar-te tarefas. Se estiverem no mesmo desafio, deixam de estar. Não lhe digo que foi um bloqueio.',
    report: 'Denunciar',
    reportTitle: 'O que está mal?',
    reportPicture: 'A foto',
    reportUsername: 'O nome de utilizador',
    reportThanks: 'Já recebi. Uma pessoa vai ver isto.',
    cancel: 'Cancelar',
    actionFailed: 'Não resultou. Tenta outra vez.',
    tooMany: 'É muita coisa de uma vez para mim. Tenta mais tarde.',
    requestGone: 'Essa já não está à espera.',
    taskTo: (handle: string) => `Para ${handle}`,
    taskToA11y: (handle: string) => `Enviada para ${handle}`,
    taskFrom: (handle: string) => `De ${handle}`,
  },

  friendPicker: {
    title: 'Para quem é?',
    closeA11y: 'Fechar',
    taskLabel: 'Tarefa',
    searchPlaceholder: 'Procurar amigos…',
    searchA11y: 'Procurar amigos',
    loadingA11y: 'A carregar amigos',
    noMatches: (query: string) => `Nenhum amigo corresponde a "${query}".`,
    sent: (handle: string) => `Enviada para ${handle}`,
    sendFailed: (handle: string) => `Não consegui enviar para ${handle}. Tenta outra vez.`,
  },

  challenges: {
    section: 'Desafios',
    screenTitle: 'Desafio',
    goalTitle: (n: number) => `Chegar primeiro às ${n} tarefas`,
    dayTitle: (day: string) => `Mais tarefas até ${day}`,
    handles: (all: string[]) => listed(all, 'e'),
    you: 'tu',
    youRow: (username: string) => `${username} (tu)`,
    newTitle: 'Novo desafio',
    goalKind: 'Chegar primeiro a um número',
    goalLine: 'Escolhe um número. Ganha quem lá chegar primeiro.',
    dayKind: 'Mais tarefas até um dia',
    dayLine: 'Escolhe um dia. Ganha quem tiver tratado de mais tarefas até ao fim.',
    howMany: 'Quantas tarefas?',
    otherNumber: 'Outro',
    otherNumberA11y: 'Outro número de tarefas',
    goalRange: (min: number, max: number) => `Pode ser de ${min} a ${max}.`,
    whatDay: 'Até que dia?',
    who: 'Quem queres desafiar?',
    tooMany: (max: number) => `Consigo convidar até ${max} amigos de cada vez.`,
    oneStart: (handle: string) => `Começa assim que ${handle} aceitar.`,
    groupStart: (handles: string) => `Vou convidar ${handles}. Começa daqui a 24 horas, ou antes, se toda a gente responder.`,
    send: 'Enviar desafio',
    notFriend: (handle: string) => `${handle} não está nos teus amigos, por isso não consigo enviar o desafio.`,
    inviteSuffix: ' tem um desafio para ti',
    alsoInvited: (handles: string) => `com ${handles}`,
    acceptA11y: (handle: string) => `Aceitar o desafio de ${handle}`,
    declineA11y: (handle: string) => `Recusar o desafio de ${handle}`,
    waiting: 'À espera que alguém aceite',
    waitingFor: (handle: string) => `À espera de ${handle}`,
    startsToday: (time: string) => `Começa hoje ${atTime(time)}`,
    startsTomorrow: (time: string) => `Começa amanhã ${atTime(time)}`,
    startsOn: (day: string, time: string) => `Começa a ${day} ${atTime(time)}`,
    countsFrom: 'As tarefas contam desde o início, ou desde que entras, se for depois.',
    dayOver: 'O dia acabou. Digo-te o resultado assim que o souber.',
    notAnswered: 'ainda sem resposta',
    isIn: 'alinha',
    countA11y: (n: number) => (n === 1 ? '1 tarefa' : `${n} tarefas`),
    gone: 'Este desafio já não está aqui.',
    youWonGoal: (n: number) => `Chegaste primeiro às ${n} tarefas. O desafio é teu.`,
    youWonDay: 'Trataste de mais tarefas. O desafio é teu.',
    wonGoal: (handle: string, n: number) => `${handle} chegou primeiro às ${n} tarefas.`,
    wonDay: (handle: string) => `${handle} tratou de mais tarefas.`,
    youTied: (handles: string) => `Empataste com ${handles}. Desta vez, ninguém ganha.`,
    tied: (handles: string) => `${handles} empataram. Desta vez, ninguém ganha.`,
    noWinner: 'O desafio terminou. Desta vez, ninguém ganha.',
    notStarted: 'Não começou. São precisas pelo menos duas pessoas.',
    cancelled: 'Este desafio foi cancelado.',
    leave: 'Sair do desafio',
    leaveTitle: 'Sair deste desafio?',
    leaveBodyTwo: 'Acaba para os dois lados, e ninguém ganha.',
    leaveBodyWaiting: 'Ainda não começou. As outras pessoas ainda podem avançar.',
    leaveBodyGroup: 'O resto do grupo continua sem ti.',
    leaveYes: 'Sair',
    leaveNo: 'Ficar',
    cancel: 'Cancelar para todos',
    cancelTitle: 'Cancelar este desafio?',
    cancelBody: 'Acaba para todos, e ninguém ganha.',
    cancelBodyWaiting: 'Ainda ninguém aceitou. Retiro o convite.',
    cancelYes: 'Cancelar desafio',
    cancelNo: 'Manter',
  },

  shareReceive: {
    poiNone: 'Nenhum',
    poiLabelAtm: 'ATM',
    poiLabelCafe: 'Café',
    poiLabelSupermarket: 'Supermercado',
    poiLabelPharmacy: 'Farmácia',
    discardA11y: 'Descartar',
    navTitle: 'Adicionar a partir de mensagem',
    parsingMessage: 'A analisar mensagem…',
    couldntParse: 'Não conseguimos analisar automaticamente. Adiciona os detalhes manualmente.',
    tryAgainA11y: 'Tentar novamente',
    tryAgain: 'Tentar novamente',
    aiSuggestion: 'Sugestão da IA — toca para mudar',
    titlePlaceholder: 'O que precisas de fazer?',
    titleA11y: 'Título',
    titleRequired: 'O título é obrigatório.',
    sectionLocation: 'Localização',
    sectionTime: 'Hora',
    sectionDueDate: 'Para quando',
    sectionCategory: 'Categoria',
    clearTimeA11y: 'Limpar hora',
    setTimeA11y: 'Definir hora',
    setTime: 'Definir hora',
    clearDateA11y: 'Limpar data',
    setDateA11y: 'Definir data',
    setDate: 'Definir data',
    addBrushA11y: 'Adicionar tarefa',
    addBrush: 'Adicionar tarefa',
    saving: 'A guardar…',
    discard: 'Descartar',
  },

  shareProfileSheet: {
    closeSheetA11y: 'Fechar folha',
    headerTitle: 'Partilhar o meu perfil',
    closeA11y: 'Fechar',
    profilePhotoA11y: 'Foto de perfil',
    pointsPill: (n: number) => `${n} pts`,
    setUsernameFirst: 'Define um nome de utilizador primeiro',
    setUsernameBody: 'O link do teu perfil usa o teu nome de utilizador — adiciona um para partilhar o teu perfil.',
    setUsernameA11y: 'Definir nome de utilizador',
    setUsername: 'Definir nome de utilizador',
    linkCopiedA11y: 'Link copiado',
    copyLinkA11y: 'Copiar link',
    copied: 'Copiado!',
    copyLink: 'Copiar link',
    shareViaMessageA11y: 'Partilhar por mensagem',
    message: 'Mensagem',
    qrCodeComingSoonA11y: 'Mostrar código QR (brevemente)',
    qrCode: 'Código QR',
    moreSharingA11y: 'Mais opções de partilha',
    more: 'Mais',
  },

  publicProfile: {
    backA11y: 'Voltar',
    points: 'Pontos',
    compareAchievementsA11y: (name: string) => `Comparar conquistas com ${name}`,
    compareAchievements: 'Comparar conquistas',
  },

  profile: {
    usernameTaken: (username: string) => `@${username} já está em uso.`,
    cooldownError: (days: number) => `Podes mudar o teu nome de utilizador em ${days} dia${days !== 1 ? 's' : ''}.`,
    saveFailed: 'Falha ao guardar. Tenta novamente.',
    backA11y: 'Voltar',
    screenTitle: 'Perfil',
    profilePhotoA11y: 'Foto de perfil',
    editingProfile: 'A alterar o teu perfil',
    closeEditA11y: 'Fechar os dados do perfil',
    editProfileA11y: 'Alterar o teu perfil',
    nameLabel: 'Nome',
    editNameA11y: 'Nome',
    usernameLabel: 'Nome de utilizador',
    editUsernameA11y: 'Nome de utilizador',
    cooldownRemaining: (days: number) => `${days}d de espera restantes`,
    cancelA11y: 'Cancelar',
    cancel: 'Cancelar',
    saveProfileA11y: 'Guardar perfil',
    saving: 'A guardar…',
    save: 'Guardar',
    shareMyProfileA11y: 'Partilhar o meu perfil',
    shareMyProfile: 'Partilhar o meu perfil',
    sectionCommunity: 'Comunidade',
    suggestMissingPlaceErrorTitle: 'Erro',
    suggestMissingPlace: 'Sugerir um local em falta',
    suggestMissingPlaceSub: 'Ajuda a melhorar os resultados próximos',
    suggestMissingPlaceError: 'Não foi possível abrir a página de sugestões. Tenta outra vez.',
    pointsAndAchievements: 'Pontos e conquistas',
    totalPointsLabel: 'Pontos totais',
    totalPointsA11y: (n: number) => `${n} pontos`,
    topTierPrefix: 'Nível máximo · ',
    ptsToGo: (n: number) => `${n} pts`,
    toGoSuffix: (tierName: string) => ` para ${tierName}`,
    achievements: 'Conquistas',
    achievementsCount: (earned: number) => ` · ${earned}`,
    seeAllA11y: 'Ver todas as conquistas',
    seeAll: 'Ver todas ›',
    settingsA11y: 'Definições',
    settingsTitle: 'Definições',
    settingsSub: 'Aplicação e conta',
    changePicture: 'Mudar foto',
    removePicture: 'Remover foto',
    pictureFailed: 'Não consegui guardar essa foto. Tenta outra vez.',
    pictureHint: 'Quem te procurar vê a tua foto e o teu nome de utilizador, nunca o teu nome.',
  },

  taskFormScreen: {
    deleteConfirmTitle: 'Eliminar esta tarefa?',
    cancel: 'Cancelar',
    delete: 'Eliminar',
    goBackA11y: 'Voltar',
    editTaskTitle: 'Alterar tarefa',
    taskTitleA11y: 'Título da tarefa',
    clearSearchA11y: 'Limpar pesquisa',
    createNewCategoryA11y: 'Criar nova categoria',
    categoryNamePlaceholder: 'Nome da categoria',
    notesLabel: 'Notas',
    notesOptional: '(opcional)',
    notesPlaceholder: 'Adiciona uma nota, link ou lembrete…',
    deleteTaskA11y: 'Eliminar tarefa',
    birthday: 'Aniversário',
    birthdayToggleLabel: 'É um aniversário',
    birthdayToggleSublabel: 'Não precisa de local, nunca afeta os teus dias seguidos e desaparece sozinho no dia seguinte.',
    birthdayToggleA11y: 'Marcar como aniversário',
    birthdayWarningTitle: 'Marcar isto como aniversário?',
    birthdayWarningBody: 'Isto remove o local associado, se houver. Um aniversário não dá pontos, não conta para os teus dias seguidos e sai da lista sozinho no dia seguinte.',
    birthdayWarningConfirm: 'Marcar como aniversário',
    birthdayUnsetWarningTitle: 'Desmarcar este aniversário?',
    birthdayUnsetWarningBody: 'Esta tarefa volta a ser uma tarefa normal — vais precisar de lhe dar um local antes de conseguires guardar.',
    birthdayUnsetWarningConfirm: 'Desmarcar',
  },

  takeMeThere: {
    closedLabel: 'Fechado?',
    farLabel: 'Longe',
    closedA11y: (poiLabel: string) => `O que há aqui perto deve estar fechado agora. Procurar ${poiLabel} no mapa`,
    farA11y: (poiLabel: string) => `Nada aqui perto. Procurar ${poiLabel} no mapa`,
    /** "até" sidesteps o/a gender agreement on the POI label. */
    a11yFor: (poiLabel: string) => `Leva-me até ${poiLabel}`,
    storeSearch: {
      discount_store: 'Loja de descontos',
      coffee_supplies: 'Loja de café',
      household_supplies: 'Loja de utilidades domésticas',
      clothing: 'Loja de roupa',
      shoes: 'Sapataria',
      electronics: 'Loja de eletrónica',
      eyewear_and_optician: 'Ótica',
      books: 'Livraria',
      cards_and_stationery: 'Papelaria',
      furniture: 'Loja de móveis',
      hardware: 'Loja de ferragens',
      bicycle: 'Loja de bicicletas',
      jewelry: 'Ourivesaria',
      toys: 'Loja de brinquedos',
      pet: 'Loja de animais',
      club_store: 'Clube de compras',
      sports: 'Loja de desporto',
      home: 'Loja de artigos para o lar',
      beauty: 'Perfumaria',
      wine_and_spirits: 'Garrafeira',
      phone: 'Loja de telemóveis',
      gift: 'Loja de presentes',
    } as Record<string, string>,
    restaurantSearch: (cuisine: string) => `Restaurante ${cuisine}`,
  },

  pointsHistoryScreen: {
    backA11y: 'Voltar',
    loadingA11y: 'A carregar os teus pontos',
    loadMoreA11y: 'Carregar pontos mais antigos',
  },

  taskList: {
    offerShopping: 'Queres fazer uma lista de compras?',
    offerOther:    'O que precisas de lá?',
    heading:       'A tua lista de compras',
    first:         'Escreve uma coisa',
    next:          'Mais alguma coisa?',
    removeA11y:    (thing: string) => `Tirar: ${thing}`,
    putBack:       'Voltar a pôr',
    putBackA11y:   (thing: string) => `Voltar a pôr: ${thing}`,
    backA11y:      'Voltar',
    things: (named: string[], more: number) =>
      named.join(', ') + (more > 0 ? ` e mais ${countWord(more, 'pt-PT').toLowerCase()} ${more === 1 ? 'coisa' : 'coisas'}` : ''),
    kept: (named: string[], more: number) =>
      `Guardei para a próxima: ${listed(more > 0 ? [...named, `mais ${countWord(more, 'pt-PT').toLowerCase()} ${more === 1 ? 'coisa' : 'coisas'}`] : named, 'e')}.`,
    noNeed: 'Não é preciso',
    needsConnection: 'Para acrescentar ou tirar coisas de uma lista partilhada, é preciso internet.',
    waitsAgain: 'Quando saíres daqui, isto volta a ficar à espera na tua lista.',
    placeStays: 'Já há uma pincelada nesta lista, por isso o sítio fica como está.',
    sharedFull: `Numa lista partilhada cabem até ${SHARED_LIST_MAX} coisas.`,
  },

  joinTasks: {
    question: (title: string) => `Juntar com "${title}"?`,
    yes:      'Sim, juntar',
    no:       'Manter separadas',
    together: (title: string) => `Entendido. Ficaram juntas: ${title}.`,
  },
  placeTitles: {
    kinds: {
      ice_cream: 'Geladaria',
      phone_repair: 'Loja de reparação de telemóveis',
      shoe_repair: 'Sapateiro',
      tobacco: 'Tabacaria',
      gas: 'Posto de combustível',
      post: 'Correios',
      bus: 'Paragem ou estação de autocarros',
      haircut: 'Barbearia ou cabeleireiro',
      laundry: 'Lavandaria',
      clothing_repair: 'Loja de arranjos de roupa',
      lottery: 'Casa de lotarias',
      money_transfer: 'Loja de transferências de dinheiro',
      salon: 'Salão de beleza',
      pet_sitting: 'Creche e hotel para animais',
      motoring_services: 'Clube automóvel',
      car_rental: 'Rent-a-car',
      financial_service: 'Serviços financeiros',
      bowling_alley: 'Bowling',
      electric_vehicle_charging_station: 'Posto de carregamento',
      juice: 'Casa de sumos',
      currency_exchange: 'Casa de câmbio',
      nail_salon: 'Salão de manicure',
      locksmith: 'Loja de chaves e fechaduras',
    },
    shops: {
      discount_store: 'Loja de descontos',
      coffee_supplies: 'Loja de cápsulas de café',
      household_supplies: 'Drogaria',
      clothing: 'Loja de roupa',
      shoes: 'Sapataria',
      electronics: 'Loja de eletrónica',
      eyewear_and_optician: 'Ótica',
      books: 'Livraria',
      music_and_dvd: 'Loja de música e filmes',
      cards_and_stationery: 'Papelaria',
      furniture: 'Loja de móveis',
      hardware: 'Loja de ferragens',
      bicycle: 'Loja de bicicletas',
      jewelry: 'Joalharia',
      toys: 'Loja de brinquedos',
      pet: 'Loja de animais',
      club_store: 'Loja do clube',
      sports: 'Loja de desporto',
      home: 'Loja de artigos para a casa',
      beauty: 'Perfumaria',
      wine_and_spirits: 'Garrafeira',
      phone: 'Loja de telemóveis',
      gift: 'Loja de presentes',
    },
    restaurants: {
      sushi: 'Restaurante japonês',
      vegetarian: 'Restaurante vegetariano',
      gluten_free: 'Restaurante sem glúten',
      fondue: 'Restaurante de fondue',
      portuguese: 'Restaurante português',
      italian: 'Restaurante italiano',
      burger: 'Hamburgueria',
      healthy: 'Restaurante de comida saudável',
      indian: 'Restaurante indiano',
      thai: 'Restaurante tailandês',
      mexican: 'Restaurante mexicano',
      steak: 'Restaurante de carnes',
      pizza: 'Pizzaria',
      seafood: 'Marisqueira',
      bbq: 'Churrasqueira',
      brazilian: 'Restaurante brasileiro',
      mediterranean: 'Restaurante mediterrânico',
      asian: 'Restaurante asiático',
    },
    financial: {
      consumer_credit: 'Empresa de crédito',
      insurance: 'Seguradora',
      financial_intermediary: 'Intermediário financeiro',
      leasing_factoring: 'Empresa de leasing',
      central_bank: 'Banco central',
      public_finance: 'Finanças',
    },
  },

  tripThings: {
    question:      'Alguma coisa a tratar enquanto lá estás?',
    fieldA11y:     'Escreve um tipo de sítio',
    lineA11y:      (type: string) => `O que fazer: ${type}`,
    removeA11y:    (title: string) => `Tirar ${title}`,
    nothing:       'Nada, por agora',
    keep:          'Guardar para a viagem',
    goingAway: {
      homeAhead:      'Ficam à espera até a viagem começar. Quando voltares a casa, tiro-as da lista, tratadas ou não.',
      noHomeAhead:    'Ficam à espera até a viagem começar. Um dia depois de a viagem acabar, tiro-as da lista, tratadas ou não.',
      homeStarted:    'Quando voltares a casa depois da viagem, tiro-as da lista, tratadas ou não.',
      noHomeStarted:  'Um dia depois de a viagem acabar, tiro-as da lista, tratadas ou não.',
    },
    entry:         'Coisas para a viagem',
    entryA11y:     (destination: string) => `Coisas para a viagem: ${destination}`,
    tagA11y:       (destination: string) => `Para a viagem: ${destination}`,
    loadFailed:    'Não consegui ir buscar as coisas desta viagem.',
    saveFailed:    'Não consegui guardar isso para a viagem.',
  },

  tripMemory: {
    brushed: (n: number) => (n === 1 ? 'Deste uma pincelada para a viagem.' : `Deste ${countWord(n, 'pt-PT').toLowerCase()} pinceladas para a viagem.`),
    lineA11y: (title: string) => `Pincelada: ${title}.`,
  },

  tripPlannerScreen: {
    backA11y: 'Voltar',
    startDateA11y: 'Data de início',
    endDateA11y: 'Data de fim',
    continueA11y: 'Continuar',
    continue: 'Continuar',
  },

  favouriteNearSheet: {
    fact: 'Um dos teus favoritos. Fica aqui perto.',
    route: 'Mostra-me o caminho',
    routeA11y: (name: string) => `${name}: caminho no mapa`,
    notToday: 'Hoje não',
    notTodayA11y: (name: string) => `Esconder ${name} por hoje`,
    closeA11y: 'Fechar',
  },

  nearbyCard: {
    headerLabel: 'Perto',
    headerNowLabel: 'Perto · agora',
    openInMaps: 'Abrir no mapa',
    openInMapsA11y: (placeName: string) => `${placeName}: abrir no mapa`,
    tryAnotherPlace: 'Tentar outro local',
    tryAnotherPlaceA11y: 'Tentar outro local',
    refreshLocationA11y: 'Atualizar localização',
    refreshUpdated: 'Atualizado',
    refreshFailed: 'Falhou',
    alsoClose: 'Também perto',
  },

  asYouGo: {
    question:   (poi: string) => `${isFeminine(poi) ? 'Só uma' : 'Só um'}, ou pelo caminho?`,
    asYouGo:    'Pelo caminho',
    justOne:    (poi: string) => (isFeminine(poi) ? 'Só uma' : 'Só um'),
    seenIt:     'Já vi',
    // Starts with the words on the button.
    seenItA11y: (name: string) => `Já vi: ${name}. A tarefa continua à espera.`,
    showAnother: (poi: string) => `Mostra-me ${isFeminine(poi) ? 'outra' : 'outro'}`,
    undo:       'Desfazer',
    count: (poi: string, n: number, today: boolean) =>
      `${today ? 'Hoje já' : 'Já'} viste ${countPt(poi, n)} ${SEEN_PT[poi][n === 1 ? 0 : 1]}`,
    markedA11y: (name: string, next?: string) =>
      `${name}: já viste. ${next ? `A seguir: ${next}.` : 'Não conheço mais nada aqui perto para esta tarefa.'}`,
    named: (poi: string, names: string[], more: number) => listed(more > 0 ? [...names, `mais ${countPt(poi, more)}`] : names, 'e'),
  },

  // ── Mall Nearby card (KAN-514) ──
  mallNearbyCard: {
    // The name goes first: no preposition touches a served name (KAN-574).
    title: (centre: string) => `${centre}, enquanto cá estás`,
    waitingHere: (n: number) => `${countWord(n, 'pt-PT')} à espera aqui`,
    floor: (floor: string) => `Piso ${floor}`,
    floors: (a: string, b: string) => `Pisos ${a} e ${b}`,
    moreFloors: (a: string, b: string, n: number) => `Pisos ${a}, ${b} e mais ${n === 1 ? 'um' : n}`,
    tryAnotherPlace: 'Tentar outro local',
    tryAnotherPlaceA11y: (task: string) => `Tentar outro local para ${task}`,
    rowA11y: (task: string, place: string) => `${task}, ${place}`,
    pageA11y: (page: number, total: number) => `Página ${page} de ${total}`,
  },

  newTaskSheet2: {
    closeA11y: 'Fechar',
    moreDetailsA11y: 'Mais detalhes',
  },

  importTasksSection: {
    inProgressA11y: 'Importação em curso',
    cancelledA11y: 'Importação cancelada',
    sectionA11y: 'Secção de importação de tarefas',
  },

  errorBoundary: {
    tryAgainA11y: 'Tentar novamente',
  },

  timePicker: {
    hourA11y: 'Hora',
    minuteA11y: 'Minuto',
    formatToggleTo24: 'Formato do relógio: 12 horas. Mudar para 24 horas.',
    formatToggleTo12: 'Formato do relógio: 24 horas. Mudar para 12 horas.',
  },

  taskReminder: {
    title: (time: string) => `Querias isto às ${time}`,
    body: (taskTitle: string) => taskTitle,
  },

  datedTaskHandoff: {
    title: 'Brush Away',
    sheetTitle: 'O que gostavas de fazer?',
    body: (taskTitle: string) => `Querias isto hoje — ${taskTitle}`,
    multipleBody: 'Querias estas coisas hoje',
    forget: 'Esquecer',
    tomorrow: 'Amanhã em vez disso',
    loadError: 'Não foi possível carregar estas tarefas. Tenta novamente.',
    tryAgain: 'Tentar novamente',
  },

  dailyCheckin: {
    title: 'Bom dia',
    body: 'Precisas de alguma coisa enquanto estás fora hoje?',
  },

  calendar: {
    weekdayLabels: ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'],
    monthNamesFull: [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
    ],
    fullWeekdays: ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'],
    dayCellA11y: (day: number, isToday: boolean, isSelected: boolean) =>
      `${day}${isToday ? ', hoje' : ''}${isSelected ? ', selecionado' : ''}`,
    loadError: 'Não foi possível carregar as tarefas. Verifica a tua ligação.',
    loadErrorRetry: 'Não foi possível carregar as tarefas. Tenta novamente.',
    statusToday: 'Hoje',
    statusUpcoming: 'Em breve',
    statusComplete: 'Dia concluído',
    statusPast: 'Passado',
    noTasks: 'Sem tarefas',
    tasksPlanned: (n: number) => `${n} tarefa${n === 1 ? '' : 's'} planeada${n === 1 ? '' : 's'}`,
    tasksNoneCompleted: (n: number) => `${n} tarefa${n === 1 ? '' : 's'} · nenhuma concluída`,
    tasksDoneStats: (done: number, total: number, pct: number) => `${done} de ${total} concluídas · ${pct}%`,
    backA11y: 'Voltar',
    screenTitle: 'Calendário',
    jumpToTodayA11y: 'Ir para hoje',
    today: 'Hoje',
    previousMonthA11y: 'Mês anterior',
    nextMonthA11y: 'Mês seguinte',
    tryAgainA11y: 'Tentar novamente',
    tryAgain: 'Tentar novamente',
    dayRun: (n: number) => `${n} dias seguidos`,
    unlockedSuffix: (label: string) => `${label} · desbloqueado`,
    nothingOnThisDay: 'Nada para este dia.',
    openTodayA11y: 'Abrir hoje',
    openToday: 'Abrir hoje',
    brushedAwayOn: (weekday: string) => `Pincelada de ${weekday.toLowerCase()}`,
  },

  shareToDo: {
    shareA11y: (title: string) => `Partilhar ${title}`,
    backA11y: 'Voltar',
    subtitle: 'Envia isto a um amigo',
    noOpenTasks: 'Nada à espera para enviar.',
  },

  sharedTaskInbox: {
    acceptTaskA11y: 'Aceitar tarefa',
    accept: 'Aceitar',
    declineTaskA11y: 'Recusar tarefa',
    decline: 'Recusar',
    backA11y: 'Voltar',
    notifications: 'Enviado para ti',
    unreadSuffix: (n: number) => ` (${n})`,
    allCaughtUp: 'Tudo em dia',
  },

};

const DICTIONARIES: Record<SupportedLanguage, typeof en> = { en, 'pt-PT': ptPT };

let currentLang: SupportedLanguage = 'en';

/**
 * Switches which language dictionary COPY reads from. Call once whenever the
 * resolved user language changes (see theme/ThemeContext.tsx) — never call
 * this per-render.
 */
export function setCopyLanguage(lang: SupportedLanguage): void {
  currentLang = lang;
}

/** Read the currently-active copy language outside React render paths. */
export function getCopyLanguage(): SupportedLanguage {
  return currentLang;
}

/** Test-only: read back the active language without a full render cycle. */
export function __getCopyLanguageForTests(): SupportedLanguage {
  return currentLang;
}

/** The words in one language, whichever is active: what the user wrote may be in the other. */
export const copyIn = (lang: SupportedLanguage): typeof en => DICTIONARIES[lang];

export const COPY: typeof en = new Proxy(en, {
  get(_target, prop: string) {
    return (DICTIONARIES[currentLang] as Record<string, unknown>)[prop];
  },
});
