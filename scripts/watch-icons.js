/**
 * Writes the watch's copy of the app's place icons (KAN-661).
 *
 *   node scripts/watch-icons.js
 *
 * The watch app is Kotlin, so it can't import poi.tsx. This turns every case of
 * PoiIcon into one path. __tests__/wear/watchMatchesApp.test.ts fails when the
 * two drift apart.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(ROOT, 'src/components/AppIcon/poi.tsx');
const TARGET = path.join(ROOT, 'wear/src/main/java/com/brush/wear/ui/PlaceIcons.kt');
const STROKE = 1.6;

const round = n => Number(n.toFixed(3));
const circle = (x, y, r) =>
  `M${round(x - r)} ${y}a${r} ${r} 0 1 0 ${round(2 * r)} 0a${r} ${r} 0 1 0 ${round(-2 * r)} 0`;

// SVG lets arc flags run into the next number ("0 01-16 0"). Android's path
// parser doesn't read that, so arcs are written out with spaces.
function spacedArcs(d) {
  const number = /^[\s,]*(-?(?:\d+\.?\d*|\.\d+))/;
  const flag = /^[\s,]*([01])/;
  return d.replace(/([aA])([^a-zA-Z]+)/g, (_, command, args) => {
    let rest = args;
    const out = [];
    while (rest.trim()) {
      const part = rest.match(out.length % 7 === 3 || out.length % 7 === 4 ? flag : number);
      if (!part) { throw new Error(`Can't read the arc in ${d}`); }
      out.push(part[1]);
      rest = rest.slice(part[0].length);
    }
    return command + out.join(' ');
  });
}

function shape(tag, text) {
  const attr = name => (text.match(new RegExp(`\\b${name}=["{]+([^"}]+)`)) || [])[1];
  const n = (name, fallback = 0) => Number(attr(name) ?? fallback);
  if (tag === 'Path') {
    const d = spacedArcs(attr('d'));
    // Joined to the shape before it, a relative first move would start from there.
    return d.startsWith('m') ? `M0 0${d}` : d;
  }
  if (tag === 'Circle') {
    // A solid dot is drawn as a ring small enough for the stroke to fill it.
    const r = attr('stroke') === 'none' ? Math.max(0.3, round(n('r') - STROKE / 2)) : n('r');
    return circle(n('cx'), n('cy'), r);
  }
  if (tag === 'Line') {
    const line = dy => `M${n('x1')} ${round(n('y1') + dy)}L${n('x2')} ${round(n('y2') + dy)}`;
    const extra = round((n('strokeWidth', STROKE) - STROKE) / 2);
    return extra > 0 ? line(-extra) + line(extra) : line(0);
  }
  if (tag === 'Rect') {
    const [x, y, w, h, r] = [n('x'), n('y'), n('width'), n('height'), n('rx')];
    const arc = (dx, dy) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
    return `M${round(x + r)} ${y}h${round(w - 2 * r)}${arc(r, r)}v${round(h - 2 * r)}${arc(-r, r)}`
      + `h${round(2 * r - w)}${arc(-r, -r)}v${round(2 * r - h)}${arc(r, -r)}z`;
  }
  throw new Error(`Unknown shape ${tag}`);
}

/** [icon key, path] for every icon, with the map pin under 'pin'. */
function icons(source = fs.readFileSync(SOURCE, 'utf8')) {
  const body = source.slice(source.indexOf('switch (resolved)'), source.indexOf('export const SELF_DRAWN_ICON_TYPES'));
  const found = [];
  for (const [, labels, svg] of body.matchAll(/((?:(?:case '\w+'|default):\s*)+)[^<]*<Svg \{\.\.\.p\}>([\s\S]*?)<\/Svg>/g)) {
    const d = [...svg.matchAll(/<(\w+)\s([\s\S]*?)\/>/g)].map(([, tag, text]) => shape(tag, text)).join('');
    const keys = labels.includes('default') ? ['pin'] : [...labels.matchAll(/'(\w+)'/g)].map(m => m[1]);
    keys.forEach(key => found.push([key, d]));
  }
  return found;
}

function kotlin() {
  return `// Made by scripts/watch-icons.js from src/components/AppIcon/poi.tsx. Don't edit.
package com.brush.wear.ui

/** The app's place icons, one 24 by 24 path each. */
internal val PLACE_ICONS: Map<String, String> = mapOf(
${icons().map(([key, d]) => `    "${key}" to "${d}",`).join('\n')}
)
`;
}

if (require.main === module) { fs.writeFileSync(TARGET, kotlin()); }

module.exports = { icons, kotlin, TARGET };
