/**
 * A shortcut hint names the key the reader actually presses, and is read as
 * words rather than as glyph names.
 *
 * Ported from the engine dashboard's `ui/Kbd.test.tsx`.
 */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { themes } from '@crewlethq/tokens';
import { parseHex } from '@crewlethq/tokens/test/palette';
import { channels, installThemed } from '../../../../apps/ui-tests/src/cascade.js';
import { Kbd, keyGlyph } from './index.js';

afterEach(cleanup);

test('a quieter cap gives up its frame, never its ink', () => {
  /*
   * An opacity multiplies the TEXT as well as the border, and the cap's text
   * is the whole point of it: the reader is being told which key to press.
   * 0.7 of a text step measures 3.43:1 on the panel, so the one thing on the
   * row a reader had to read was the one they could not. Quieting is a flatter
   * frame over a measured ink step, and the palette suite is what holds the
   * step.
   *
   * BOTH RULES, because the ink is declared once now: the cap itself carries
   * the tertiary step, measured at 4.5:1 on every surface, and the quiet
   * modifier only drops the frame. An opacity creeping into either one is the
   * same defect wherever it lands.
   */
  const here = dirname(fileURLToPath(import.meta.url));
  const css = readFileSync(join(here, 'Kbd.css'), 'utf8');
  const cap = /\.crewlet-kbd\s*\{([^}]*)\}/.exec(css);
  const subtle = /\.crewlet-kbd--subtle\s*\{([^}]*)\}/.exec(css);
  expect(cap).not.toBeNull();
  expect(subtle).not.toBeNull();
  expect(cap?.[1]).toMatch(/color:\s*var\(--color-text-tertiary\)/);
  expect(cap?.[1]).not.toMatch(/opacity\s*:/);
  expect(subtle?.[1]).not.toMatch(/opacity\s*:/);
});

test('a key inside a chord takes no box of its own, whatever the page says about kbd', () => {
  /*
   * ONE CHORD, ONE CAP. An application rule drawing every bare `kbd` as a cap
   * reached the keys inside a chord and framed each one inside the chord's
   * own frame. The key states its whole box, so no rule of that kind can.
   */
  const here = dirname(fileURLToPath(import.meta.url));
  const key = /\.crewlet-kbd__key\s*\{([^}]*)\}/.exec(readFileSync(join(here, 'Kbd.css'), 'utf8'))?.[1] ?? '';
  for (const declaration of ['padding: 0', 'background: none', 'border: 0', 'border-radius: 0', 'color: inherit']) {
    expect(key).toContain(declaration);
  }
});

test('a cap is set on the line it sits in, not on a line of its own', () => {
  /*
   * A keycap is drawn INSIDE a run of text and never beside it: a hint at the
   * end of a search field, a key named in a sentence, a shortcut at the end of
   * a menu row. On a tighter step than the line around it the cap stood a
   * pixel short, and every row that held one sat a pixel off the rows that did
   * not. It is read off the document's own rule rather than named here, so the
   * two cannot be changed apart.
   *
   * It is ROUNDED TO A WHOLE PIXEL: unrounded, Chromium floored the leading
   * above the text to nothing and every key stood a pixel high in its cap.
   */
  const here = dirname(fileURLToPath(import.meta.url));
  const cap = /\.crewlet-kbd\s*\{([^}]*)\}/.exec(readFileSync(join(here, 'Kbd.css'), 'utf8'))?.[1] ?? '';
  const base = readFileSync(resolve(here, '../../../tokens/dist/css/base.css'), 'utf8');
  const documentLeading = /(?:^|\})\s*body\s*\{[^}]*line-height:\s*var\((--[\w-]+)\)/.exec(base)?.[1];
  expect(documentLeading).toBeTruthy();
  expect(cap).toContain(`line-height: round(nearest, calc(var(${documentLeading ?? ''}) * 1em), 1px)`);
});

test('Mod is Command on Apple platforms and Control everywhere else', () => {
  expect(keyGlyph('Mod', true)).toEqual({ glyph: '⌘', spoken: 'Command' });
  expect(keyGlyph('Mod', false)).toEqual({ glyph: 'Ctrl', spoken: 'Control' });
  expect(keyGlyph('Alt', true).spoken).toBe('Option');
  expect(keyGlyph('Backspace', true)).toEqual({ glyph: '⌫', spoken: 'Delete' });
});

test('a letter is printed in capitals, and an unknown key as itself', () => {
  expect(keyGlyph('z', false)).toEqual({ glyph: 'Z', spoken: 'Z' });
  expect(keyGlyph('F10', false)).toEqual({ glyph: 'F10', spoken: 'F10' });
});

test('the glyphs are hidden and one sentence is read instead', () => {
  // A screen reader handed the glyphs reads "place of interest sign Z", which
  // names nothing anybody presses.
  const { container } = render(<Kbd keys={['Mod', 'Shift', 'z']} apple />);
  const drawn = container.querySelector("[aria-hidden='true']")!;
  expect([...drawn.querySelectorAll('kbd')].map((key) => key.textContent)).toEqual(['⌘', '⇧', 'Z']);
  expect(container.querySelector('.crewlet-visually-hidden')?.textContent).toBe('Command plus Shift plus Z');
});

test('a chord is one cap, printed in the platform notation', () => {
  /*
   * The keys of a shortcut are pressed together, so they are printed on ONE
   * cap, as the approved design draws every shortcut it shows: `⌘K`. A cap per
   * key read as a sequence to press one after another. On an Apple platform
   * the menus run a chord's symbols together; everywhere else they join the
   * names with a plus. Each key is still a `kbd` inside the cap, which is how a
   * key combination is marked up.
   */
  const { container, rerender } = render(<Kbd keys={['Mod', 'k']} apple />);
  const cap = () => [...container.querySelectorAll('.crewlet-kbd')];
  expect(cap().map((one) => one.textContent)).toEqual(['⌘K']);
  expect([...cap()[0]!.querySelectorAll('kbd')].map((key) => key.textContent)).toEqual(['⌘', 'K']);
  expect(cap()[0]!.getAttribute('aria-hidden')).toBe('true');

  rerender(<Kbd keys={['Mod', 'Shift', 'z']} apple={false} />);
  expect(cap().map((one) => one.textContent)).toEqual(['Ctrl+Shift+Z']);
  expect([...cap()[0]!.querySelectorAll('kbd')].map((key) => key.textContent)).toEqual(['Ctrl', 'Shift', 'Z']);
  expect(container.querySelector('.crewlet-visually-hidden')?.textContent).toBe('Control plus Shift plus Z');
});

test('a cap is the raised rung inside the strong hairline, and a quiet one gives up the fill', () => {
  /*
   * The approved design's keycap, as the cascade paints it: the raised rung,
   * the strong hairline and the tertiary ink, which the palette suite holds
   * at 4.5:1 on every rung. The quiet cap drops the fill and takes the plain
   * hairline, and keeps the ink.
   */
  const transparent = (value: string) => value === '' || value === 'transparent' || /^rgba\(0, 0, 0, 0\)$/.test(value);
  for (const theme of ['dark', 'light'] as const) {
    const uninstall = installThemed(theme, 'Kbd/Kbd.css');
    const { unmount } = render(
      <>
        <Kbd>Esc</Kbd>
        <Kbd subtle>Enter</Kbd>
      </>,
    );
    const palette = themes[theme].color;
    const cap = getComputedStyle(screen.getByText('Esc'));
    expect(channels(cap.backgroundColor), theme).toEqual(parseHex(palette.surface.elevated));
    expect(channels(cap.borderTopColor), theme).toEqual(parseHex(palette.border.strong));
    // Flat on every side: the heavier bottom edge said "raised" a second time.
    expect(cap.borderBottomWidth, theme).toBe(cap.borderTopWidth);
    expect(channels(cap.color), theme).toEqual(parseHex(palette.text.tertiary));
    const quiet = getComputedStyle(screen.getByText('Enter'));
    expect(transparent(quiet.backgroundColor), `${theme}: ${quiet.backgroundColor}`).toBe(true);
    expect(channels(quiet.borderTopColor), theme).toEqual(parseHex(palette.border.default));
    expect(channels(quiet.color), theme).toEqual(parseHex(palette.text.tertiary));
    unmount();
    uninstall();
  }
});

test('the inherit tone draws the keys as text in the ink around them, with no frame and no fill', () => {
  /*
   * For a hint inside a control that paints its own ground: a cap there is a
   * second box in colours of its own. The keys take the surrounding ink, the
   * one pair already measured against that ground, and never fade it.
   */
  const transparent = (value: string) => value === '' || value === 'transparent' || /^rgba\(0, 0, 0, 0\)$/.test(value);
  for (const theme of ['dark', 'light'] as const) {
    const uninstall = installThemed(theme, 'Kbd/Kbd.css');
    const { container, unmount } = render(
      <span style={{ color: 'rgb(1, 2, 3)', fontFamily: 'serif', fontSize: '17px' }}>
        <Kbd keys={['Mod', 'Enter']} tone="inherit" subtle apple={false} />
      </span>,
    );
    const cap = container.querySelector('.crewlet-kbd')!;
    expect(cap.classList.contains('crewlet-kbd--subtle'), theme).toBe(false);
    const style = getComputedStyle(cap);
    expect(channels(style.color), theme).toEqual({ r: 1, g: 2, b: 3 });
    expect(style.fontFamily, theme).toBe('serif');
    expect(style.fontSize, theme).toBe('17px');
    expect(transparent(style.backgroundColor), `${theme}: ${style.backgroundColor}`).toBe(true);
    expect(style.borderTopWidth === '' || style.borderTopWidth === '0px', `${theme}: ${style.borderTopWidth}`).toBe(true);
    expect(style.paddingLeft === '' || style.paddingLeft === '0px', `${theme}: ${style.paddingLeft}`).toBe(true);
    unmount();
    uninstall();
  }
  const here = dirname(fileURLToPath(import.meta.url));
  const inherit = /\.crewlet-kbd--inherit\s*\{([^}]*)\}/.exec(readFileSync(join(here, 'Kbd.css'), 'utf8'))?.[1] ?? '';
  expect(inherit).toContain('color: inherit');
  expect(inherit).not.toMatch(/opacity\s*:/);
});

test('a shortcut its caller hides draws the cap and reads nothing', () => {
  // Its control names the keys in aria-keyshortcuts, so a sentence inside a
  // hidden hint is text nothing reads, which copy and find-in-page still meet.
  const { container } = render(<Kbd keys={['Mod', 'Enter']} apple aria-hidden="true" />);
  expect(container.querySelector('.crewlet-kbd')?.textContent).toBe('⌘↵');
  expect(container.querySelector('.crewlet-visually-hidden')).toBeNull();
  expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
});

test('one key with no shortcut is still one keycap, read as itself', () => {
  // The hint inside a field: "Enter" beside a box that adds a value to a list.
  render(<Kbd>Enter</Kbd>);
  const cap = screen.getByText('Enter');
  expect(cap.tagName).toBe('KBD');
  expect(cap.getAttribute('aria-hidden')).toBeNull();
});
