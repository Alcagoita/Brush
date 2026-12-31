/**
 * KAN-661 — the watch is Kotlin, so it holds its own copy of the app's icons
 * and colours. These fail when a copy drifts, or when a text breaks the voice.
 */

import fs from 'fs';
import path from 'path';
import { darkPalette } from '../../src/theme/tokens';
import { COPY, setCopyLanguage } from '../../src/constants/copy';
import { poiTypeAllowsAnyBrand, poiTypeRequiresBrand } from '../../src/services/brandDictionary';
import { POI_CATALOG, type PoiType } from '../../src/types';
import { resolvePoiIconType } from '../../src/components/AppIcon/poi';

jest.mock('@react-native-firebase/firestore', () => () => ({}));

const { icons, kotlin, TARGET } = require('../../scripts/watch-icons');
const WEAR = path.join(__dirname, '../../wear/src/main');
const read = (file: string) => fs.readFileSync(path.join(WEAR, file), 'utf8');

it('draws the same icons as the app (run: node scripts/watch-icons.js)', () => {
  expect(fs.readFileSync(TARGET, 'utf8')).toBe(kotlin());
});

it('has an icon for every place type that has one in the app', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/components/AppIcon/poi.tsx'), 'utf8');
  const drawn = [...source.matchAll(/^ {4}case '(\w+)':/gm)].map(m => m[1]);
  const keys = new Set(icons().map(([key]: [string, string]) => key));
  expect(drawn.filter(key => !keys.has(key))).toEqual([]);
  const missing = POI_CATALOG.map(({ type }) => resolvePoiIconType(type)).filter(key => drawn.includes(key) && !keys.has(key));
  expect(missing).toEqual([]);
  icons().forEach(([, d]: [string, string]) => expect(d).toMatch(/^M[-\d.]/));
});

it('uses only colours from the app', () => {
  const app = Object.values(darkPalette).map(value => String(value).toUpperCase());
  const watch = [...read('java/com/brush/wear/ui/BrushWearTheme.kt').matchAll(/Color\(0xFF(\w{6})\)/g)].map(m => `#${m[1]}`);
  expect(watch.length).toBeGreaterThan(5);
  expect(watch.filter(color => !app.includes(color))).toEqual([]);
  for (const file of ['TaskFace.kt', 'WatchScreen.kt', 'QuickTask.kt', 'ThingList.kt', 'TaskSheet.kt']) {
    expect(read(`java/com/brush/wear/ui/${file}`)).not.toMatch(/Color\(0x/);
  }
});

it('has the same launcher icon as the phone', () => {
  const phone = path.join(__dirname, '../../android/app/src/main/res');
  for (const file of [
    'mipmap-anydpi-v26/ic_launcher.xml', 'values/ic_launcher_background.xml',
    ...['hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'].flatMap(size =>
      [`mipmap-${size}/ic_launcher_foreground.png`, `mipmap-${size}/ic_launcher_monochrome.png`]),
  ]) {
    expect(fs.readFileSync(path.join(WEAR, 'res', file)).equals(fs.readFileSync(path.join(phone, file)))).toBe(true);
  }
});

describe('texts', () => {
  const names = (xml: string) => [...xml.matchAll(/<string(?:-array)? name="(\w+)"/g)].map(m => m[1]);
  const words = (xml: string) => [...xml.matchAll(/<(?:string|item)[^>]*>([^<]+)</g)].map(m => m[1]).join('\n');
  const en = read('res/values/strings.xml');
  const pt = read('res/values-pt/strings.xml');

  it('exist in English and Portuguese', () => {
    expect(names(pt)).toEqual(names(en));
    expect(pt.match(/<item>/g)).toHaveLength(en.match(/<item>/g)!.length);
  });

  it('use no banned words', () => {
    expect(words(en)).not.toMatch(/\b(left|overdue|missed|skipped|expired|deadline|edit|manage|archive|history|best|today)\b/i);
    expect(words(pt)).not.toMatch(/\b(atrasado|expirado|prazo|editar|gerir|arquivar|faltam|brush away|falhado)\b/i);
  });

  it('say what was kept, and ask before deleting, as the app does', () => {
    const say = (xml: string, name: string, ...given: string[]) =>
      given.reduce((said, word, i) => said.replace(`%${i + 1}$s`, word), xml.match(new RegExp(`name="${name}">([^<]+)<`))![1]);
    for (const [xml, language] of [[en, 'en'], [pt, 'pt-PT']] as const) {
      setCopyLanguage(language);
      expect(say(xml, 'kept_one', 'rice')).toBe(COPY.taskList.kept(['rice'], 0));
      expect(say(xml, 'kept_two', 'rice', 'tomatoes')).toBe(COPY.taskList.kept(['rice', 'tomatoes'], 0));
      expect(say(xml, 'no_need')).toBe(COPY.taskList.noNeed);
      expect(say(xml, 'delete')).toBe(COPY.taskFormScreen.delete);
      expect(say(xml, 'delete_question')).toBe(COPY.taskFormScreen.deleteConfirmTitle);
      expect(say(xml, 'cancel')).toBe(COPY.taskFormScreen.cancel);
      expect(say(xml, 'delete_task', 'x')).toBe(`${COPY.taskFormScreen.deleteTaskA11y}: x`);
    }
    setCopyLanguage('en');
  });

  it('name the quick kinds as the app does', () => {
    const rings = read('java/com/brush/wear/ui/Faces.kt').match(/QUICK_KINDS = listOf\(([\s\S]*?)\n\)/)![1];
    const kinds = [...rings.matchAll(/"(\w+)"/g)].map(m => m[1] as PoiType);
    expect(kinds).toHaveLength(14);
    // One task is for one landmark, where the catalogue says "Landmarks".
    const singular = () => COPY.poiCatalogSingular as Partial<Record<PoiType, string>>;
    const name = (kind: PoiType) => (kind === 'historical_landmark' ? singular()[kind] : COPY.poiCatalog[kind]);
    for (const [xml, language] of [[en, 'en'], [pt, 'pt-PT']] as const) {
      setCopyLanguage(language);
      for (const kind of kinds) {
        expect([kind, xml.match(new RegExp(`name="kind_${kind}">([^<]+)<`))?.[1]]).toEqual([kind, name(kind)]);
      }
    }
    setCopyLanguage('en');
    // A kind that asks which brand can't be added with one touch.
    expect(kinds.filter(kind => poiTypeRequiresBrand(kind) && !poiTypeAllowsAnyBrand(kind))).toEqual([]);
  });
});
