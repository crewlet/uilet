/**
 * The mail values: `dist/mail/<id>.json` and `@crewlethq/tokens/mail`.
 *
 * A message is painted by a renderer that reads none of the stylesheets, so
 * this holds the published values to them: every palette publishes both
 * modes, every value is opaque hex equal to the slot it is read from in the
 * built sheets (composited over what it is drawn on), and the words a message
 * draws on its grounds clear the floors the palette suite holds them to.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { contrast, flatten, hex, parseHex } from './color.mjs';
import { HIGH_CONTRAST, TEXT_STEPS, paletteStates } from './palette.mjs';
import { DEFAULT_THEME_ID, color, themeRegistry } from '../dist/index.js';
import { mail } from '../dist/mail.js';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const read = (name) => readFileSync(at(`dist/css/${name}`), 'utf8');
const tokensCss = read('tokens.css');
const themesCss = read('themes.css');

/** The sheets that paint one theme: the default palettes, and a named theme's own over them. */
const sourcesOf = (id) =>
  id === DEFAULT_THEME_ID
    ? { tokens: tokensCss, themes: themesCss }
    : { tokens: tokensCss, themes: `${themesCss}\n${read(`themes/${id}.css`)}`, palette: id };

/** [key, the custom property it is read from, the key it is drawn on]: the contract the README documents. */
const SLOTS = [
  ['ground', '--color-surface-frame', null],
  ['card', '--color-surface-background', 'ground'],
  ['panel', '--color-surface-subtle', 'card'],
  ['text', '--color-text-primary', 'card'],
  ['text_secondary', '--color-text-secondary', 'card'],
  ['text_tertiary', '--color-text-tertiary', 'card'],
  ['rule', '--color-border-default', 'card'],
  ['accent', '--color-brand-accent', 'card'],
  ['button_label', '--color-text-on-accent', 'accent'],
  ['link', '--color-brand-accent-ink', 'card'],
  ['track', '--color-meter-track', 'card'],
  ['mark', '--color-brand-mark', 'card'],
];

/** The states each mode is read from: light twice, because a browser reaches it by two routes. */
const STATES = { light: ['light (attribute)', 'light (media query)'], dark: ['dark'] };

/** The grounds a message draws words on. */
const GROUNDS = ['card', 'ground', 'panel'];

/** A custom property's value in one state, through any var() alias. */
function valueOf(values, name) {
  let current = name;
  for (let hops = 0; hops < 8; hops += 1) {
    const value = values.get(current);
    assert.notEqual(value, undefined, `${current} has no value`);
    const alias = /^var\((--[a-z0-9-]+)\)$/i.exec(value.trim());
    if (alias === null) return value;
    current = alias[1];
  }
  throw new Error(`${name} is an alias chain more than 8 deep`);
}

const ratio = (a, b) => contrast(parseHex(a), parseHex(b));

describe('the mail values', () => {
  test('every palette publishes both modes, in one file each and in the typed module', () => {
    const ids = themeRegistry.map((theme) => theme.id);
    assert.deepEqual(Object.keys(mail), ids);
    assert.deepEqual(readdirSync(at('dist/mail')).sort(), ids.map((id) => `${id}.json`).sort());
    for (const id of ids) {
      assert.deepEqual(JSON.parse(readFileSync(at(`dist/mail/${id}.json`), 'utf8')), mail[id], id);
      assert.deepEqual(Object.keys(mail[id]), ['light', 'dark'], id);
      for (const mode of ['light', 'dark']) {
        assert.deepEqual(Object.keys(mail[id][mode]), SLOTS.map(([key]) => key), `${id} ${mode}`);
        for (const [key, value] of Object.entries(mail[id][mode])) assert.match(value, /^#[0-9a-f]{6}$/, `${id} ${mode} ${key}`);
      }
    }
    assert.ok(ids.includes('amethyst'), 'the amethyst palette publishes its mail values');
  });

  test('each value is its slot in the built sheets, composited over what it is drawn on', () => {
    for (const { id } of themeRegistry) {
      const states = paletteStates(sourcesOf(id));
      for (const [mode, names] of Object.entries(STATES)) {
        const published = mail[id][mode];
        for (const state of names) {
          const drift = SLOTS.flatMap(([key, name, on]) => {
            const value = valueOf(states[state], name);
            const rgb = on === null ? parseHex(value) : flatten(value, parseHex(published[on]));
            const expected = rgb === null ? `"${value}", not a colour` : hex(rgb);
            return expected === published[key] ? [] : [`${key}: ${published[key]} published, ${expected} from ${name}`];
          });
          assert.deepEqual(drift, [], `${id} ${state}`);
        }
      }
    }
  });

  test("the mark is the logo's own colour in every palette and mode", () => {
    for (const { id } of themeRegistry) {
      for (const mode of ['light', 'dark']) assert.equal(mail[id][mode].mark, color.brand.mark, `${id} ${mode}`);
    }
  });

  test('the button label clears 4.5:1 on the accent', () => {
    for (const { id } of themeRegistry) {
      for (const mode of ['light', 'dark']) {
        const { accent, button_label: label } = mail[id][mode];
        const measured = ratio(label, accent);
        assert.ok(measured >= 4.5, `${id} ${mode}: ${label} on ${accent} is ${measured.toFixed(2)}:1`);
      }
    }
  });

  test('the link clears its floor on the card, the ground and a panel', () => {
    for (const theme of themeRegistry) {
      const floor = theme.contrast === 'high' ? HIGH_CONTRAST.ink : 4.5;
      for (const mode of ['light', 'dark']) {
        const values = mail[theme.id][mode];
        for (const ground of GROUNDS) {
          const measured = ratio(values.link, values[ground]);
          assert.ok(measured >= floor, `${theme.id} ${mode}: the link on the ${ground} is ${measured.toFixed(2)}:1, under ${floor}`);
        }
      }
    }
  });

  test('every text step clears its floor on the card, the ground and a panel', () => {
    const steps = SLOTS.filter(([key]) => key.startsWith('text'));
    assert.equal(steps.length, TEXT_STEPS.length);
    for (const theme of themeRegistry) {
      for (const [key, name] of steps) {
        const standard = TEXT_STEPS.find(([step]) => step === name)?.[1];
        assert.notEqual(standard, undefined, `${name} is a text step the palette suite holds`);
        const floor = theme.contrast === 'high' ? Math.max(standard, HIGH_CONTRAST.text) : standard;
        for (const mode of ['light', 'dark']) {
          const values = mail[theme.id][mode];
          for (const ground of GROUNDS) {
            const measured = ratio(values[key], values[ground]);
            assert.ok(measured >= floor, `${theme.id} ${mode}: ${key} on the ${ground} is ${measured.toFixed(2)}:1, under ${floor}`);
          }
        }
      }
    }
  });

  test('the package exports them by name', () => {
    const manifest = JSON.parse(readFileSync(at('package.json'), 'utf8'));
    assert.deepEqual(manifest.exports['./mail'], { types: './dist/mail.d.ts', import: './dist/mail.js' });
    assert.equal(manifest.exports['./mail/*'], './dist/mail/*');
    assert.ok(manifest.files.includes('dist'));
  });
});
