/**
 * The theme boot script: what it writes on the root for each stored value,
 * that it never takes a page down over storage, and that the published copy
 * is the source, reachable through the exports map as a classic script.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

const file = (path) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');
const source = file('boot/theme.js');
const manifest = JSON.parse(file('package.json'));

/** Runs the script against a root holding `served`, a script tag naming `key`, and a store. */
function boot({ key = 'app-theme', stored, served, storage } = {}) {
  const attributes = new Map(served === undefined ? [] : [['data-theme', served]]);
  const documentElement = {
    setAttribute: (name, value) => attributes.set(name, String(value)),
    removeAttribute: (name) => attributes.delete(name),
  };
  const currentScript = { getAttribute: (name) => (name === 'data-storage-key' ? (key ?? null) : null) };
  const localStorage = storage ?? { getItem: (asked) => (asked === key && stored !== undefined ? stored : null) };
  runInNewContext(source, { document: { currentScript, documentElement }, window: { localStorage } });
  return attributes.get('data-theme');
}

describe('the theme boot script', () => {
  test('a stored light or dark is written as data-theme', () => {
    assert.equal(boot({ stored: 'light' }), 'light');
    assert.equal(boot({ stored: 'dark', served: 'light' }), 'dark');
  });

  test('a stored system removes the attribute, so the document follows the system', () => {
    assert.equal(boot({ stored: 'system', served: 'dark' }), undefined);
  });

  test('nothing stored, or a value that names no theme, leaves the document as served', () => {
    assert.equal(boot({}), undefined);
    assert.equal(boot({ served: 'light' }), 'light');
    assert.equal(boot({ stored: 'sepia', served: 'dark' }), 'dark');
    assert.equal(boot({ stored: '"><script>' }), undefined);
  });

  test('reads only the key its script element names', () => {
    const asked = [];
    boot({ key: 'console-theme', storage: { getItem: (key) => (asked.push(key), 'dark') } });
    assert.deepEqual(asked, ['console-theme']);
  });

  test('storage that refuses access leaves the document as served, and does not throw', () => {
    const refusing = {
      getItem() {
        throw new Error('SecurityError');
      },
    };
    assert.equal(boot({ storage: refusing, served: 'light' }), 'light');
  });

  test('a script element with no storage key says so', () => {
    assert.throws(() => boot({ key: null }), /set data-storage-key on the script element/);
  });

  test('is a small classic script: no module syntax, no request, no inline evaluation', () => {
    assert.doesNotMatch(source, /^\s*(import|export)\b/m);
    assert.doesNotMatch(source, /\b(fetch|XMLHttpRequest|eval|Function)\s*\(/);
    assert.ok(Buffer.byteLength(source) < 2048, `${Buffer.byteLength(source)} bytes`);
  });

  test('is published as written, at the path the exports map gives', () => {
    assert.equal(manifest.exports['./boot/theme'], './dist/boot/theme.js');
    assert.equal(file('dist/boot/theme.js'), source);
  });
});
