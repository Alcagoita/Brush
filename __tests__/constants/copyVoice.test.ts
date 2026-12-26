/**
 * KAN-591 — the voice rules, checked on every text in copy.ts.
 *
 * The file is read as source, not called: a text behind a condition ("1 task" /
 * "N tasks") is checked in all its branches, and no function is skipped for
 * needing a richer argument. `{}` stands for a value filled in at run time.
 */
import fs from 'fs';
import path from 'path';
import ts from 'typescript';
import { COPY, setCopyLanguage } from '../../src/constants/copy';

type Language = 'en' | 'pt-PT';
interface Text { language: Language; key: string; text: string }

function readTexts(source: string): Text[] {
  const file = ts.createSourceFile('copy.ts', source, ts.ScriptTarget.Latest, true);
  const texts: Text[] = [];
  const visit = (node: ts.Node, language: Language, key: string): void => {
    if (ts.isTypeNode(node)) { return; }
    // A value being compared, or a language passed on, is not a text.
    if (ts.isBinaryExpression(node) && /^[!=]==?$/.test(node.operatorToken.getText())) { return; }
    if (ts.isPropertyAssignment(node)) {
      const name = ts.isStringLiteral(node.name) ? node.name.text : node.name.getText();
      visit(node.initializer, language, key ? `${key}.${name}` : name);
      return;
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (node.text !== 'pt-PT') { texts.push({ language, key, text: node.text }); }
      return;
    }
    if (ts.isTemplateExpression(node)) {
      texts.push({ language, key, text: node.head.text + node.templateSpans.map(s => `{}${s.literal.text}`).join('') });
    }
    ts.forEachChild(node, child => visit(child, language, key));
  };
  for (const statement of file.statements) {
    if (ts.isVariableStatement(statement)) {
      for (const { name, initializer } of statement.declarationList.declarations) {
        const id = name.getText();
        if (!initializer || id === 'DICTIONARIES') { continue; }
        const isDictionary = id === 'en' || id === 'ptPT';
        visit(initializer, /^pt/i.test(id) ? 'pt-PT' : 'en', isDictionary ? '' : id);
      }
    } else if (ts.isFunctionDeclaration(statement) && statement.body) {
      const id = statement.name?.text ?? '';
      visit(statement.body, /Pt$/.test(id) ? 'pt-PT' : 'en', id);
    }
  }
  return texts;
}

// ─── The rules ────────────────────────────────────────────────────────────────

/** Names keep their capitals wherever they stand. */
const NAMES = /Brush Away|brushaway\.app\S*|Google (Maps|Tasks|Calendar)|Google|Apple|\bMaps\b|Wi-Fi/g;
const ACRONYMS = new Set(['AI', 'AM', 'ATM', 'EV', 'IA', 'KB', 'OK', 'PM', 'QR']);

const BANNED = /\b(pois?|caches?|cached|snapshots?|modes?|geofences?|optimi[sz]\w*|itinerar(y|ies)|overdue|missed|skipped|expired|deadlines?|edit|manage|archived?|history|best|optimal|recommended|malls?)\b/i;
const COUNTED_LEFT = /(\{\}|\d|\b(one|two|few|some|tasks?|things?)) left\b/i;
const PT_BRUSH = /brush|traço/i;

const RULES: Record<string, (t: Text) => boolean> = {
  'banned word': t => BANNED.test(t.text),
  '"left" for a count': t => COUNTED_LEFT.test(t.text),
  'ALL CAPS': t => (t.text.match(/(?<![\p{L}])\p{Lu}{2,}(?![\p{L}])/gu) ?? []).some(word => !ACRONYMS.has(word)),
  // A capital after another word of the same sentence.
  'not sentence case': t => /[\p{L}\p{N}},;)] \p{Lu}\p{Ll}/u.test(t.text.replace(NAMES, 'name')),
  'English "brush" in Portuguese': t => t.language === 'pt-PT' && PT_BRUSH.test(t.text.replace(NAMES, '')),
};

/** "language key" of every text that breaks the rule, once each. */
function breaking(rule: string, texts: Text[]): string[] {
  return [...new Set(texts.filter(RULES[rule]).map(t => `${t.language} ${t.key}`))].sort();
}

const both = (...keys: string[]) => keys.flatMap(key => [`en ${key}`, `pt-PT ${key}`]);
const en = (...keys: string[]) => keys.map(key => `en ${key}`);

/** Right as they are: the rule cannot tell a name or a new sentence from a mistake. */
const FINE: Record<string, string[]> = {
  'ALL CAPS': [
    ...both('settings.footerAttribution'), // licence names
  ],
  'not sentence case': [
    ...both('settings.footerAttribution'), // the sources' own names
    ...both('offGrid.destinationPlaceholder', 'tripPlanner.destinationPlaceholder'), // cities
    ...both('places.teachNamePlaceholder', 'places.teachFoodTypePlaceholder', 'places.teachStoreTypePlaceholder'), // an example to type
    ...both('goOut.keptLater'), // the screen "Places I know"
    ...both('locationBlocked.body'), // the phone's Settings
    ...both('tripOffer.rowA11y'), // the value before it is a whole question
  ],
};

/**
 * Older texts that break a rule and wait for new words. A text leaves this list
 * when it is reworded; a new text never joins it.
 */
const TO_REWORD: Record<string, string[]> = {
  'banned word': en(
    'categoriesScreen.editA11y', 'categoriesScreen.editButton', 'categoriesScreen.sheetTitleEdit',
    'createChallenge.selectDeadlineA11y', 'createChallenge.stepTitleDeadline', 'createChallenge.timeTypeTitle',
    'pointsHistoryScreen.loadMoreA11y', 'pointsHistoryScreen.loadingA11y',
    'profile.closeEditA11y', 'profile.editNameA11y', 'profile.editProfileA11y', 'profile.editUsernameA11y',
    'settings.manageCategories',
    'taskFormScreen.birthdayWarningBody', 'taskFormScreen.editTaskTitle', 'taskRow.editA11y',
    'tripPlanner.changeTripDates', 'tripPlanner.learnBiggerArea',
  ),
  '"left" for a count': en('today.leftCount', 'today.progressSummary'),
  'ALL CAPS': [
    ...both(
      'achievements.earnedSection', 'achievements.lockedSection', 'achievements.totalPointsLabel',
      'categoriesScreen.colorFieldLabel', 'categoriesScreen.nameFieldLabel',
      'categoriesScreen.sectionBuiltIn', 'categoriesScreen.sectionCustom',
      'challengeDetail.finalResults', 'challengeDetail.live', 'challengeDetail.participants',
      'profile.pointsAndAchievements', 'profile.sectionCommunity', 'profile.totalPointsLabel',
      'settings.sectionAccount', 'settings.sectionAppearance', 'settings.sectionImportTasks',
      'settings.sectionLocationBattery', 'settings.sectionTasks',
      'shareReceive.sectionCategory', 'shareReceive.sectionLocation', 'shareReceive.sectionTime',
      'today.progressLabel', 'today.sectionTitlePrefix',
    ),
    ...en('onboarding.todayLabel'),
  ],
  'not sentence case': [
    ...both(
      'categoriesScreen.addCategory', 'categoriesScreen.sheetTitleEdit', 'categoriesScreen.sheetTitleNew',
      'locationBlocked.openSettings', 'login.createAccount',
      'settings.manageCategories', 'settings.notificationPreferences', 'today.nearbyCount',
    ),
    ...en('login.signIn'),
  ],
};

// ─── The checks ───────────────────────────────────────────────────────────────

describe('COPY — the voice rules, on every text (KAN-591)', () => {
  const texts = readTexts(fs.readFileSync(path.join(__dirname, '../../src/constants/copy.ts'), 'utf8'));

  it('reads both languages', () => {
    for (const language of ['en', 'pt-PT']) {
      expect(texts.filter(t => t.language === language).length).toBeGreaterThan(900);
    }
  });

  // Exactly the listed ones: a new one fails, and so does one that was reworded
  // and is still listed.
  it.each(Object.keys(RULES))('no text outside the lists breaks: %s', rule => {
    expect(breaking(rule, texts)).toEqual([...(FINE[rule] ?? []), ...(TO_REWORD[rule] ?? [])].sort());
  });

  it.each([
    ['banned word', "a: 'Two tasks are overdue'"],
    ['banned word', "a: (n: number) => (n === 1 ? 'One task' : `Clear the cache of ${n}`)"],
    ['"left" for a count', 'a: (n: number) => `${n} left`'],
    ['ALL CAPS', "a: 'YOUR tasks'"],
    ['ALL CAPS', "a: 'DEFINIÇÕES'"],
    ['not sentence case', "a: 'Save Changes'"],
    ['not sentence case', 'a: (n: number) => `${n} Nearby`'],
    ['English "brush" in Portuguese', "a: 'Faz brush desta tarefa'"],
  ])('catches a text that breaks: %s (%s)', (rule, entry) => {
    expect(breaking(rule, readTexts(`const ptPT = { block: { ${entry} } };`))).toEqual(['pt-PT block.a']);
  });

  it.each([
    "What's left of the day is yours.", 'Open in Google Maps', 'Brush Away · v{}', 'Near an ATM? Say so.', "Done. I'll wait.",
  ])('lets a good text pass: %s', text => {
    const read = readTexts(`const en = { a: ${JSON.stringify(text)} };`);
    expect(Object.keys(RULES).filter(rule => breaking(rule, read).length > 0)).toEqual([]);
  });
});

describe('COPY — the same keys in en and pt-PT (KAN-591)', () => {
  afterEach(() => { setCopyLanguage('en'); });

  /** Every key with what it holds, so a text on one side and a function on the other shows too. */
  function keys(language: Language): string[] {
    setCopyLanguage(language);
    const out: string[] = [];
    const walk = (node: object, prefix: string) => Object.entries(node).forEach(([key, value]) => {
      out.push(`${prefix}${key}: ${typeof value}`);
      if (value && typeof value === 'object') { walk(value, `${prefix}${key}.`); }
    });
    Object.keys(COPY).forEach(block => walk({ [block]: COPY[block as keyof typeof COPY] }, ''));
    return out.sort();
  }

  it('has every text in both languages', () => {
    const english = keys('en');
    expect(english.length).toBeGreaterThan(500);
    expect(keys('pt-PT')).toEqual(english);
  });
});
