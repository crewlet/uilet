import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { installMotion } from '../../../../apps/ui-tests/src/cascade.js';
import { Skyline, type SkylineItem } from './index.js';

afterEach(cleanup);

const css = () => readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'Skyline.css'), 'utf8');

const items: SkylineItem[] = [
  { id: 'alder', label: 'Alder Works', value: 16, live: 3 },
  { id: 'birch', label: 'Birch Studio', value: 4, live: 0, attention: true },
  { id: 'cedar', label: 'Cedar Labs', value: 0, live: 0, state: 'quiet' },
  { id: 'dune', label: 'Dune Freight', value: 1, live: 1, attention: 'danger', state: 'gone' },
];

/**
 * Whether a click on a link is left for the browser to follow. The page's own
 * listener reads the answer and then stops the follow, which jsdom cannot do.
 */
function followed(link: HTMLElement, init: MouseEventInit = {}): boolean {
  let left = false;
  const listen = (event: Event) => {
    left = !event.defaultPrevented;
    event.preventDefault();
  };
  document.addEventListener('click', listen);
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
  document.removeEventListener('click', listen);
  return left;
}

function towers() {
  const nav = screen.getByRole('navigation', { name: 'Your companies' });
  return within(nav).getAllByRole('button');
}

describe('Skyline', () => {
  test('names each tower by its label and its state', () => {
    render(<Skyline label="Your companies" items={items} layout="towers" />);
    expect(towers().map((tower) => tower.getAttribute('aria-label'))).toEqual([
      'Alder Works, 3 running',
      'Birch Studio, nothing running, needs you',
      'Cedar Labs, paused',
      'Dune Freight, being removed, 1 running, stopped, needs you',
    ]);
  });

  test('takes the caller words for the state, item by item or as labels', () => {
    render(
      <Skyline
        label="Your companies"
        layout="towers"
        items={[{ ...items[0]!, status: 'Working on 3 things' }, items[1]!]}
        labels={{ idle: 'resting', attention: 'waiting on you' }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Alder Works, Working on 3 things' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Birch Studio, resting, waiting on you' })).toBeTruthy();
  });

  test('stands each tower in whole floors against the largest value, and lights a window per running task', () => {
    const { container } = render(<Skyline label="Your companies" items={items} layout="towers" />);
    const buildings = [...container.querySelectorAll('.crewlet-skyline__building')];
    // The largest stands six floors; nothing stands under one.
    expect(buildings.map((building) => building.getAttribute('data-floors'))).toEqual(['6', '4', '1', '2']);
    expect(buildings.map((building) => building.querySelectorAll('.crewlet-skyline__window').length)).toEqual([3, 0, 0, 1]);
    expect(buildings.map((building) => building.classList.contains('is-lit'))).toEqual([true, false, false, true]);
    expect(buildings[1]!.querySelector('.crewlet-skyline__cap:not(.is-danger)')).not.toBeNull();
    expect(buildings[3]!.querySelector('.crewlet-skyline__cap.is-danger')).not.toBeNull();
    expect(towers()[2]!.classList.contains('is-quiet')).toBe(true);
    expect(towers()[3]!.classList.contains('is-gone')).toBe(true);
  });

  test('never lights more windows than its floors hold, and draws the same markup for the same numbers', () => {
    const many = [
      { id: 'a', label: 'A', value: 10, live: 40 },
      { id: 'b', label: 'B', value: 0, live: 9 },
    ];
    const first = render(<Skyline label="Your companies" items={many} layout="towers" />);
    const windows = [...first.container.querySelectorAll('.crewlet-skyline__building')].map(
      (building) => building.querySelectorAll('.crewlet-skyline__window').length,
    );
    expect(windows).toEqual([12, 2]);
    const markup = first.container.innerHTML;
    first.unmount();
    expect(render(<Skyline label="Your companies" items={many} layout="towers" />).container.innerHTML).toBe(markup);
  });

  test('a set with nothing to measure stands every tower on one floor', () => {
    const { container } = render(
      <Skyline label="Your companies" layout="towers" items={[{ id: 'a', label: 'A', value: Number.NaN, live: -2 }]} />,
    );
    expect(container.querySelector('.crewlet-skyline__building')!.getAttribute('data-floors')).toBe('1');
    expect(screen.getByRole('button', { name: 'A, nothing running' })).toBeTruthy();
  });

  test('is one tab stop, on the current place, and the arrows move without selecting', () => {
    const onSelect = vi.fn();
    render(<Skyline label="Your companies" items={items} layout="towers" currentId="birch" onSelect={onSelect} />);
    const row = towers();
    expect(row.map((tower) => tower.tabIndex)).toEqual([-1, 0, -1, -1]);
    expect(row[1]!.getAttribute('aria-current')).toBe('page');
    expect(row.filter((tower) => tower.hasAttribute('aria-current'))).toHaveLength(1);

    row[1]!.focus();
    fireEvent.keyDown(row[1]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(row[2]);
    fireEvent.keyDown(row[2]!, { key: 'End' });
    expect(document.activeElement).toBe(row[3]);
    fireEvent.keyDown(row[3]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(row[0]);
    fireEvent.keyDown(row[0]!, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(row[3]);
    fireEvent.keyDown(row[3]!, { key: 'Home' });
    expect(document.activeElement).toBe(row[0]);
    expect(onSelect).not.toHaveBeenCalled();
    // The stop follows focus, so Tab comes back to where the reader left.
    expect(towers().map((tower) => tower.tabIndex)).toEqual([0, -1, -1, -1]);
  });

  test('Enter, Space and a press select', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Skyline label="Your companies" items={items} layout="towers" onSelect={onSelect} />);
    const row = towers();
    expect(row[0]!.tabIndex).toBe(0);
    await user.tab();
    expect(document.activeElement).toBe(row[0]);
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenLastCalledWith('alder');
    await user.keyboard('{ArrowRight} ');
    expect(onSelect).toHaveBeenLastCalledWith('birch');
    await user.click(row[3]!);
    expect(onSelect).toHaveBeenLastCalledWith('dune');
  });

  test('a place with an href is a link: a press selects, a modified press is the browser’s, Space selects', () => {
    const onSelect = vi.fn();
    render(
      <Skyline
        label="Your companies"
        layout="towers"
        onSelect={onSelect}
        items={[{ ...items[0]!, href: '/alder' }, items[1]!]}
      />,
    );
    const link = screen.getByRole('link', { name: 'Alder Works, 3 running' });
    expect(link.getAttribute('href')).toBe('/alder');

    const press = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
    expect(onSelect).toHaveBeenLastCalledWith('alder');

    onSelect.mockClear();
    expect(followed(link, { metaKey: true })).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();

    link.focus();
    const space = fireEvent.keyDown(link, { key: ' ' });
    expect(space).toBe(false);
    expect(onSelect).toHaveBeenLastCalledWith('alder');
  });

  test('a link with no onSelect is followed', () => {
    render(<Skyline label="Your companies" layout="towers" items={[{ ...items[0]!, href: '/alder' }]} />);
    expect(followed(screen.getByRole('link'))).toBe(true);
  });

  test('a current place changed from outside takes the stop back', () => {
    const { rerender } = render(<Skyline label="Your companies" items={items} layout="towers" currentId="alder" />);
    const row = towers();
    row[0]!.focus();
    fireEvent.keyDown(row[0]!, { key: 'ArrowRight' });
    expect(towers()[1]!.tabIndex).toBe(0);
    rerender(<Skyline label="Your companies" items={items} layout="towers" currentId="cedar" />);
    expect(towers().map((tower) => tower.tabIndex)).toEqual([-1, -1, 0, -1]);
  });

  test('the narrow form is a strip of chips with the same names, the short name drawn and a dot for the state', () => {
    const { container } = render(
      <Skyline
        label="Your companies"
        layout="chips"
        currentId="alder"
        items={items.map((item, index) => (index === 0 ? { ...item, shortLabel: 'Alder' } : item))}
      />,
    );
    expect(container.querySelector('.crewlet-skyline__building')).toBeNull();
    const chips = towers();
    expect(chips.map((chip) => chip.getAttribute('aria-label'))).toEqual([
      'Alder Works, 3 running',
      'Birch Studio, nothing running, needs you',
      'Cedar Labs, paused',
      'Dune Freight, being removed, 1 running, stopped, needs you',
    ]);
    expect(chips[0]!.textContent).toBe('Alder');
    expect(chips.map((chip) => chip.tabIndex)).toEqual([0, -1, -1, -1]);
    // The current place on the accent's pair; a running one with the live mark.
    expect(chips[0]!.querySelector('.crewlet-tag--brand')).not.toBeNull();
    expect(chips[0]!.querySelector('.crewlet-status-dot--live')).not.toBeNull();
    expect(chips[1]!.querySelector('.crewlet-status-dot--brand')).not.toBeNull();
    expect(chips[2]!.querySelector('.crewlet-tag--outline')).not.toBeNull();
    expect(chips[3]!.querySelector('.crewlet-status-dot--danger')).not.toBeNull();

    chips[0]!.focus();
    fireEvent.keyDown(chips[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(chips[1]);
  });

  test('auto draws both forms and lets the width of its own box choose', () => {
    const { container } = render(<Skyline label="Your companies" items={items} />);
    const nav = container.querySelector('nav')!;
    expect(nav.classList.contains('crewlet-skyline--auto')).toBe(true);
    expect(nav.querySelector('.crewlet-skyline__row--towers')).not.toBeNull();
    expect(nav.querySelector('.crewlet-skyline__row--chips')).not.toBeNull();
    const sheet = css();
    expect(sheet).toMatch(/\.crewlet-skyline--auto \{[^}]*\bflex: 1;[^}]*container: crewlet-skyline \/ inline-size;/);
    expect(sheet).toMatch(/@container crewlet-skyline \(width < 24rem\)/);
  });

  test("the chips draw from the kit's own parts: the dot's live tone and the tag's public hover line", () => {
    const sheet = css();
    expect(sheet).not.toMatch(/\.crewlet-status-dot/);
    expect(sheet).not.toMatch(/--crewlet-tag-line\b/);
    expect(sheet).toMatch(/\.crewlet-skyline__chip:hover \.crewlet-tag \{\s*border-color: var\(--crewlet-tag-hover-line\);/);
    const tag = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../Tag/Tag.css'), 'utf8');
    expect(tag).toMatch(/--crewlet-tag-hover-line: var\(--crewlet-tag-line\);/);
  });

  test('the windows light once, and not at all under reduced motion', () => {
    for (const [preference, moves] of [
      ['no-preference', true],
      ['reduce', false],
    ] as const) {
      const uninstall = installMotion(preference, 'Skyline/Skyline.css');
      const { container } = render(<Skyline label="Your companies" items={items} layout="towers" />);
      const window = container.querySelector('.crewlet-skyline__window')!;
      const animation = getComputedStyle(window).animation;
      expect(animation === 'none', preference).toBe(!moves);
      if (moves) expect(animation).not.toMatch(/infinite/);
      cleanup();
      uninstall();
    }
  });

  test('carries no axe violation in either form', async () => {
    for (const layout of ['towers', 'chips'] as const) {
      const { container } = render(
        <main>
          <Skyline label="Your companies" items={items} layout={layout} currentId="alder" />
        </main>,
      );
      const result = await axe.run(container, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
        rules: { 'color-contrast': { enabled: false } },
        resultTypes: ['violations'],
      });
      expect(result.violations.map((violation) => violation.id), layout).toEqual([]);
      cleanup();
    }
  });
});
