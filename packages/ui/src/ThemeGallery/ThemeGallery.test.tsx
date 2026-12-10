/**
 * The theme gallery: a radio group of cards, grouped, that previews the card
 * the pointer rests on and applies the one chosen.
 *
 * What it has to get right is the radio group's keyboard (one stop, arrows
 * that choose as they move, across the groups), what each card is called, and
 * that a pointer crossing the grid previews only where it stops.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { themeGroups, themeRegistry } from '@crewlethq/tokens';
import { contrast, flatten, OPAQUE_SURFACES } from '@crewlethq/tokens/test/palette';
import { channels, installThemed, themeColour, themeColours } from '../../../../apps/ui-tests/src/cascade.js';
import { HIGHLIGHT_REST_MS } from '../Listbox/index.js';
import { ThemeGallery, type ThemeGalleryTheme } from './index.js';

/** A token's custom-property name, spelt so the stylesheet checks read no declaration here. */
const token = (name: string) => `--${name}`;

afterEach(cleanup);

function Gallery({ onPreview, initial = 'crewlet' }: { onPreview?: (id: string | null) => void; initial?: string }) {
  const [value, setValue] = useState<string>(initial);
  return (
    <>
      <ThemeGallery value={value} onValueChange={setValue} onPreview={onPreview} />
      <output data-testid="value">{value}</output>
    </>
  );
}

const applied = () => screen.getByTestId('value').textContent;
const card = (name: RegExp | string) => screen.getByRole('radio', { name });

test('every theme the registry lists is a card, in the order of its groups, named with its tag', () => {
  render(<Gallery />);
  const group = screen.getByRole('radiogroup', { name: 'Theme' });
  const cards = within(group).getAllByRole('radio');
  const order = themeGroups.flatMap((g) => themeRegistry.filter((theme) => theme.group === g.id));
  expect(cards.map((el) => el.getAttribute('aria-label'))).toEqual(order.map((theme) => `${theme.name}, ${theme.tag}`));
  // Its group's heading describes it, so a reader hears where it sits.
  const abyss = card('Abyss, Vivid violet');
  expect(document.getElementById(abyss.getAttribute('aria-describedby')!)?.textContent).toBe('Purple');
  // The drawing is decoration: the name is printed under it.
  expect(abyss.querySelector('.crewlet-theme-swatch')?.getAttribute('aria-hidden')).toBe('true');
  expect(within(abyss).getByText('Abyss')).toBeTruthy();
});

test('the chosen card is the one stop, and the arrows choose as they move across the groups', () => {
  render(<Gallery />);
  const cards = screen.getAllByRole('radio');
  expect(cards.filter((el) => el.tabIndex === 0)).toEqual([card(/^Crewlet,/)]);
  expect(card(/^Crewlet,/).getAttribute('aria-checked')).toBe('true');

  card(/^Crewlet,/).focus();
  fireEvent.keyDown(card(/^Crewlet,/), { key: 'ArrowRight' });
  expect(applied()).toBe('violet');
  expect(document.activeElement).toBe(card(/^Violet,/));
  // From the last card of one group to the first of the next.
  fireEvent.keyDown(card(/^Violet,/), { key: 'ArrowDown' });
  fireEvent.keyDown(card(/^Origin,/), { key: 'ArrowDown' });
  fireEvent.keyDown(card(/^Amethyst,/), { key: 'ArrowDown' });
  expect(applied()).toBe('abyss');
  // End, then round the end back to the start.
  fireEvent.keyDown(card(/^Abyss,/), { key: 'End' });
  expect(applied()).toBe('high-contrast');
  fireEvent.keyDown(card(/^High contrast,/), { key: 'ArrowRight' });
  expect(applied()).toBe('crewlet');
  fireEvent.keyDown(card(/^Crewlet,/), { key: 'ArrowUp' });
  expect(applied()).toBe('high-contrast');
  // And the stop follows the choice.
  expect(screen.getAllByRole('radio').filter((el) => el.tabIndex === 0)).toEqual([card(/^High contrast,/)]);
});

test('a click chooses, and a value nobody offers leaves the first card the stop', () => {
  render(<Gallery initial="gone" />);
  expect(screen.getAllByRole('radio').filter((el) => el.tabIndex === 0)).toEqual([card(/^Crewlet,/)]);
  expect(screen.getAllByRole('radio').some((el) => el.getAttribute('aria-checked') === 'true')).toBe(false);
  fireEvent.click(card(/^Ledger,/));
  expect(applied()).toBe('ledger');
  expect(card(/^Ledger,/).getAttribute('aria-checked')).toBe('true');
});

test('the pointer previews the card it rests on, and leaving the gallery is nowhere', () => {
  vi.useFakeTimers();
  try {
    const told: (string | null)[] = [];
    const { container } = render(<Gallery onPreview={(id) => told.push(id)} />);
    fireEvent.mouseEnter(card(/^Violet,/));
    act(() => vi.advanceTimersByTime(HIGHLIGHT_REST_MS / 2));
    fireEvent.mouseEnter(card(/^Iris,/));
    act(() => vi.advanceTimersByTime(HIGHLIGHT_REST_MS));
    expect(told).toEqual(['iris']);
    // Pointing is not choosing.
    expect(applied()).toBe('crewlet');
    fireEvent.mouseLeave(container.querySelector('.crewlet-theme-gallery')!);
    expect(told).toEqual(['iris', null]);
  } finally {
    vi.useRealTimers();
  }
});

test('disabled, nothing can be chosen and the group says so', () => {
  const onValueChange = vi.fn();
  render(<ThemeGallery value="crewlet" onValueChange={onValueChange} disabled />);
  expect(screen.getByRole('radiogroup').getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(card(/^Abyss,/));
  fireEvent.keyDown(card(/^Crewlet,/), { key: 'ArrowRight' });
  expect(onValueChange).not.toHaveBeenCalled();
});

test('a theme whose group is not listed is still offered, after the groups and under no heading', () => {
  const swatch = themeRegistry[0]!.swatch;
  const themes: ThemeGalleryTheme[] = [
    { id: 'a', name: 'Alpha', tag: 'First', group: 'one', swatch },
    { id: 'b', name: 'Beta', tag: 'Loose', group: 'elsewhere', swatch },
  ];
  render(<ThemeGallery value="a" onValueChange={() => {}} themes={themes} groups={[{ id: 'one', name: 'One' }]} columns={2} />);
  expect(screen.getAllByRole('radio').map((el) => el.getAttribute('aria-label'))).toEqual(['Alpha, First', 'Beta, Loose']);
  expect(card('Beta, Loose').getAttribute('aria-describedby')).toBeNull();
});

test('a caller-drawn preview takes the swatch\'s place, hidden as decoration, with no groups needed', () => {
  const themes: ThemeGalleryTheme[] = [
    { id: 'ink', name: 'Ink', tag: 'Navy and paper', group: 'deck' },
    { id: 'grove', name: 'Grove', tag: 'Deep green', group: 'deck' },
  ];
  const onValueChange = vi.fn();
  const { container } = render(
    <ThemeGallery
      label="Deck theme"
      value="ink"
      onValueChange={onValueChange}
      themes={themes}
      groups={[]}
      renderPreview={(theme) => <span data-testid={`cover-${theme.id}`}>{theme.name} cover</span>}
    />,
  );
  const cards = within(screen.getByRole('radiogroup', { name: 'Deck theme' })).getAllByRole('radio');
  expect(cards.map((c) => c.getAttribute('aria-label'))).toEqual(['Ink, Navy and paper', 'Grove, Deep green']);
  expect(screen.getByTestId('cover-grove').closest('[aria-hidden="true"]')).not.toBeNull();
  expect(container.querySelector('.crewlet-theme-swatch')).toBeNull();
  expect(container.querySelector('.crewlet-theme-gallery__heading')).toBeNull();
  cards[0]!.focus();
  fireEvent.keyDown(cards[0]!, { key: 'ArrowRight' });
  expect(onValueChange).toHaveBeenCalledWith('grove');
});

test('draws a tag only for a theme that sets its tone, and says every tag once in the name', () => {
  const themes: ThemeGalleryTheme[] = [
    { id: 'brand', name: 'Acme', tag: 'Your company brand', tagTone: 'brand', group: 'deck' },
    { id: 'ink', name: 'Ink', tag: 'Navy and paper', tagTone: 'quiet', group: 'deck' },
    { id: 'grove', name: 'Grove', tag: 'Deep green', group: 'deck' },
    { id: 'paper', name: 'Paper', group: 'deck' },
  ];
  render(<ThemeGallery label="Deck theme" value="brand" onValueChange={() => {}} themes={themes} groups={[]} renderPreview={() => null} />);
  // `brand`: the accent's pill, visible.
  const brand = card('Acme, Your company brand');
  expect(brand.querySelector('.crewlet-theme-gallery__tag--brand .crewlet-tag')?.textContent).toBe('Your company brand');
  // `quiet`: a caption under the name, with the whole of it on hover.
  const ink = card('Ink, Navy and paper');
  const quiet = ink.querySelector('.crewlet-theme-gallery__tag');
  expect(quiet?.textContent).toBe('Navy and paper');
  expect(quiet?.getAttribute('title')).toBe('Navy and paper');
  const name = ink.querySelector('.crewlet-theme-gallery__name')!;
  expect(name.compareDocumentPosition(quiet!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  // A tag with no tone is said with the name and drawn nowhere.
  const grove = card('Grove, Deep green');
  expect(grove.querySelector('.crewlet-theme-gallery__tag')).toBeNull();
  expect(grove.textContent).not.toContain('Deep green');
  // No tag: the card is its name alone.
  const paper = card('Paper');
  expect(paper.getAttribute('aria-label')).toBe('Paper');
  expect(paper.querySelector('.crewlet-theme-gallery__tag')).toBeNull();
});

test("the product's theme picker draws no tag: every registry theme is said with its tag and shows its name alone", () => {
  render(<ThemeGallery value="crewlet" onValueChange={() => {}} />);
  expect(document.querySelector('.crewlet-theme-gallery__tag')).toBeNull();
  for (const theme of themeRegistry) {
    const drawn = card(`${theme.name}, ${theme.tag}`);
    expect(drawn.textContent, theme.id).not.toContain(theme.tag);
  }
});

test('the gallery carries no accessibility violation', async () => {
  const { container } = render(
    <main>
      <h1>Appearance</h1>
      <Gallery />
    </main>,
  );
  const result = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
    resultTypes: ['violations'],
  });
  expect(result.violations.map((violation) => violation.id)).toEqual([]);
});

/*
 * ONE LINE ROUND A CARD IN EVERY STATE. The chosen card is its own border in
 * the selected edge (a tint of the accent, never the full accent a focus ring
 * is drawn in) over the selected fill, never a frame round a card, and the
 * focus ring is drawn over that border rather than as a second line outside
 * it. The tint is calm on purpose, so the chosen card also carries a check,
 * and only the chosen card does.
 */
test('the chosen card is its own border in the selected edge, marked by a check, and focus draws over it', () => {
  const uninstall = installThemed('dark', 'ThemeGallery/ThemeGallery.css');
  try {
    render(<Gallery />);
    const colours = themeColours('dark');
    const chosen = getComputedStyle(card(/^Crewlet,/));
    const resting = getComputedStyle(card(/^Violet,/));
    // Compared as strings, alpha included: the tint shares the accent's
    // channels, so a comparison of channels alone would pass the full accent.
    expect(chosen.borderTopColor).toBe(colours.get(token('color-border-selected')));
    expect(chosen.borderTopColor).not.toBe(colours.get(token('color-brand-accent')));
    expect(card(/^Crewlet,/).querySelector('.crewlet-theme-gallery__check')).not.toBeNull();
    expect(card(/^Violet,/).querySelector('.crewlet-theme-gallery__check')).toBeNull();
    expect(channels(resting.borderTopColor)).toEqual(channels(colours.get(token('color-border-default'))!));
    expect(chosen.borderTopWidth).toBe(resting.borderTopWidth);
    expect(chosen.outlineStyle === '' || chosen.outlineStyle === 'none').toBe(true);
  } finally {
    uninstall();
  }
});

/*
 * THE CHOSEN CARD KEEPS ITS ACCENT UNDER THE POINTER. jsdom matches no
 * :hover, so the stylesheet's own rule is read: the hover border is never
 * drawn on the chosen card, which would otherwise outrank its accent.
 */
test('the chosen card stands on the selected fill', () => {
  // Read off the stylesheet: the fill is an alias of the accent's soft tint,
  // and jsdom does not resolve a custom property whose value is a var().
  const here = dirname(fileURLToPath(import.meta.url));
  const css = readFileSync(resolve(here, 'ThemeGallery.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const chosen = /\.crewlet-theme-gallery__card\.is-chosen\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(chosen).toMatch(/background:\s*var\(--color-surface-selected\)/);
});

test('the hover border is never drawn on the chosen card', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const css = readFileSync(resolve(here, 'ThemeGallery.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const hover = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector]) => selector!.includes(':hover'));
  expect(hover.length).toBeGreaterThan(0);
  for (const [, selector] of hover) expect(selector, selector).toContain(':not(.is-chosen)');
});

/*
 * THE BRAND'S PILL ON THE CHOSEN CARD. The pill's fill and the chosen card's
 * ground are the same soft tint of the accent, and the palette suite measures
 * the accent's ink on that tint once, over each opaque rung, never on the tint
 * laid over itself. So on the chosen card the pill is drawn in its outline
 * appearance, which drops its fill and keeps its edge, and what its words
 * then stand on is a ground the palette holds.
 */
// Mutation: draw the pill in its soft appearance on the chosen card, and its words stand at 4.47:1 in the light palette.
test("the brand's pill is outlined on the chosen card, where its own tint would put its words under 4.5:1", () => {
  const themes: ThemeGalleryTheme[] = [
    { id: 'brand', name: 'Company brand', tag: 'Your company brand', tagTone: 'brand', group: 'deck' },
    { id: 'other', name: 'Other brand', tag: 'Another brand', tagTone: 'brand', group: 'deck' },
  ];
  const { rerender } = render(
    <ThemeGallery label="Deck theme" value="brand" onValueChange={() => {}} themes={themes} groups={[]} renderPreview={() => null} />,
  );
  const pill = (name: string) => card(name).querySelector<HTMLElement>('.crewlet-tag')!;
  expect(pill('Company brand, Your company brand').classList.contains('crewlet-tag--outline')).toBe(true);
  // A card that is not chosen stands on no tint, and keeps the filled pill.
  expect(pill('Other brand, Another brand').classList.contains('crewlet-tag--soft')).toBe(true);
  rerender(<ThemeGallery label="Deck theme" value="other" onValueChange={() => {}} themes={themes} groups={[]} renderPreview={() => null} />);
  expect(pill('Company brand, Your company brand').classList.contains('crewlet-tag--soft')).toBe(true);
  expect(pill('Other brand, Another brand').classList.contains('crewlet-tag--outline')).toBe(true);

  // The outline draws no fill of its own: the words stand on the card's tint.
  const tagCss = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../Tag/Tag.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  expect(/\.crewlet-tag--outline\s*\{([^}]*)\}/.exec(tagCss)?.[1] ?? '').toMatch(/background:\s*transparent;/);

  const white = { r: 255, g: 255, b: 255 };
  let tintOnTint = Infinity;
  for (const theme of ['light', 'dark'] as const) {
    const colour = (name: string) => themeColour(theme, token(name));
    const page = flatten(colour('color-surface-background'), white);
    for (const rung of OPAQUE_SURFACES) {
      const ground = flatten(themeColour(theme, rung), page);
      const chosen = flatten(colour('color-surface-selected'), ground);
      // What the outlined pill's words stand on: the chosen card's tint alone.
      expect(contrast(flatten(colour('color-brand-accent-ink'), chosen), chosen)).toBeGreaterThanOrEqual(4.5);
      const filled = flatten(colour('color-brand-accent-soft'), chosen);
      tintOnTint = Math.min(tintOnTint, contrast(flatten(colour('color-brand-accent-ink'), filled), filled));
    }
  }
  // And why the fill goes: the pill's own tint over the card's does not clear it.
  expect(tintOnTint).toBeLessThan(4.5);
});
