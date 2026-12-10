/**
 * The theme a reader chooses here is the theme `@crewlethq/tokens/boot/theme`
 * puts on the root on the next load: the script reads the value the
 * preference hook writes, under the key the application gives both.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { ThemeSwitcher } from './ThemeSwitcher.js';

const bootSource = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../../tokens/boot/theme.js'), 'utf8');

/** A fresh load: the served root, then the boot script from a tag naming `key`. */
function load(key: string) {
  document.documentElement.removeAttribute('data-theme');
  const tag = document.createElement('script');
  tag.setAttribute('data-storage-key', key);
  Object.defineProperty(document, 'currentScript', { configurable: true, value: tag });
  try {
    new Function(bootSource)();
  } finally {
    Reflect.deleteProperty(document, 'currentScript');
  }
  return document.documentElement.getAttribute('data-theme');
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('data-theme');
});

test('the boot script applies the choice the theme control kept, before anything renders', () => {
  render(<ThemeSwitcher storageKey="app_theme" />);
  fireEvent.click(screen.getByRole('radio', { name: 'Light' }));
  cleanup();
  expect(load('app_theme')).toBe('light');

  render(<ThemeSwitcher storageKey="app_theme" />);
  fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
  cleanup();
  expect(load('app_theme')).toBe('dark');
  // Another key is another application's choice.
  expect(load('other_theme')).toBeNull();

  render(<ThemeSwitcher storageKey="app_theme" />);
  fireEvent.click(screen.getByRole('radio', { name: 'Follow the system' }));
  cleanup();
  document.documentElement.setAttribute('data-theme', 'dark');
  expect(load('app_theme')).toBeNull();
});
