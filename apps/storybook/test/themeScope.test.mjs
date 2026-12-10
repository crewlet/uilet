/**
 * The panels a story draws light beside dark (src/themeScope.ts, BothThemes).
 *
 * They drew the default theme's values whatever the Theme toolbar picked, so
 * a named theme never reached a side-by-side story. These cases hold a panel
 * to the theme it is asked for: the default from the typed export, a named
 * theme from the rules of its own built sheet, read here as the CSSOM reads
 * them in the preview.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DEFAULT_THEME_ID, themeRegistry, themes } from '@crewlethq/tokens';
import { namedPaletteScope, paletteSelector, themeScope } from '../src/themeScope.ts';

/** The top-level style rules of a stylesheet, shaped as the CSSOM gives them; at-rules are skipped whole. */
function styleRules(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  let at = 0;
  while (at < text.length) {
    const open = text.indexOf('{', at);
    if (open === -1) break;
    const selector = text.slice(at, open).trim();
    let depth = 1;
    let close = open + 1;
    for (; depth > 0; close += 1) depth += text[close] === '{' ? 1 : text[close] === '}' ? -1 : 0;
    if (!selector.startsWith('@')) {
      const declared = new Map();
      for (const line of text.slice(open + 1, close - 1).split(';')) {
        const colon = line.indexOf(':');
        if (colon !== -1) declared.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
      }
      rules.push({
        selectorText: selector,
        style: { [Symbol.iterator]: () => declared.keys(), getPropertyValue: (name) => declared.get(name) ?? '' },
      });
    }
    at = close;
  }
  return rules;
}

const sheet = (id) => readFileSync(fileURLToPath(import.meta.resolve(`@crewlethq/tokens/css/themes/${id}`)), 'utf8');
const defaultScope = (theme) => themeScope(theme, DEFAULT_THEME_ID);
const customProperties = (scope) => Object.keys(scope).filter((name) => name.startsWith('--')).sort();

test('the default theme is the typed export, in each mode', () => {
  for (const theme of ['dark', 'light']) {
    const scope = defaultScope(theme);
    assert.equal(scope.colorScheme, theme);
    assert.equal(scope['--color-surface-background'], themes[theme].color.surface.background);
    assert.equal(scope['--color-feedback-live-ink'], themes[theme].color.feedback.liveInk);
  }
});

test('a named theme paints its dark block, and its light block over it', () => {
  const rules = styleRules(sheet('amethyst'));
  const dark = namedPaletteScope(rules, 'amethyst', 'dark');
  const light = namedPaletteScope(rules, 'amethyst', 'light');
  const block = (selector) => rules.find((rule) => rule.selectorText === selector);
  for (const [scope, theme] of [[dark, 'dark'], [light, 'light']]) {
    const own = block(paletteSelector('amethyst', theme));
    assert.ok(own, `the sheet has no ${theme} block`);
    for (const name of own.style) if (name.startsWith('--')) assert.equal(scope[name], own.style.getPropertyValue(name), name);
  }
  // The live state is the theme's own amber in each mode, not the default's.
  assert.notEqual(dark['--color-feedback-live-ink'], themes.dark.color.feedback.liveInk);
  assert.notEqual(light['--color-feedback-live-ink'], dark['--color-feedback-live-ink']);
});

test('every named theme declares each slot the default panel sets, so nothing of the default shows through', () => {
  for (const { id } of themeRegistry.filter((entry) => entry.id !== DEFAULT_THEME_ID)) {
    const rules = styleRules(sheet(id));
    for (const theme of ['dark', 'light']) {
      const named = new Set(customProperties(namedPaletteScope(rules, id, theme)));
      const missing = customProperties(defaultScope(theme)).filter((name) => !named.has(name));
      assert.deepEqual(missing, [], `${id} ${theme}`);
    }
  }
});

test('the rules of other themes, other modes and at-rules are left out', () => {
  const rules = [...styleRules(sheet('abyss')), ...styleRules(sheet('amethyst'))];
  const dark = namedPaletteScope(rules, 'amethyst', 'dark');
  assert.deepEqual(dark, namedPaletteScope(styleRules(sheet('amethyst')), 'amethyst', 'dark'));
  assert.ok(!Object.values(dark).some((value) => value === ''), 'no property is read empty');
});

test('a theme no loaded rule paints is an error, not the root\'s theme under its name', () => {
  assert.throws(() => namedPaletteScope(styleRules(sheet('abyss')), 'amethyst', 'dark'), /data-palette="amethyst"/);
});
