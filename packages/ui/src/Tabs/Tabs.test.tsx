/**
 * Keyboard semantics of a row of sections.
 *
 * Ported from the engine dashboard's `ui/controls.a11y.test.tsx` ("a tab
 * row"), which was written for two defects neither of them visible with a
 * mouse: a row that selected on every arrow press, where a tab is a section
 * that pushes a history entry, so Back walked through keypresses; and a row
 * of eight tab stops where there should be one.
 *
 * Enter and Space are not driven here: on a real button the browser turns
 * both into the click this suite does drive, and jsdom does not synthesise it.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRef, useImperativeHandle, useState, type Ref } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { installForcedColors, installSheets, installThemed, pseudoElement, px, themeColour } from '../../../../apps/ui-tests/src/cascade.js';
import { DENSITIES, installSheetsAtDensity } from '../../../../apps/ui-tests/src/density.js';
import { afterEach, expect, test, vi } from 'vitest';
import { SegmentedControl } from '../SegmentedControl/index.js';
import { TABS_MARKER_TONES, TabPanel, Tabs, tabId } from './Tabs.js';

afterEach(cleanup);

const lenses = [
  { value: 'chart', label: 'Chart' },
  { value: 'directory', label: 'Directory' },
  { value: 'charter', label: 'Charter' },
];

function mount(row: 'tabs' | 'segmented') {
  const onChange = vi.fn();
  render(
    <>
      {row === 'tabs' ? (
        <Tabs
          ariaLabel="View"
          value="chart"
          items={lenses}
          onValueChange={onChange}
          panelId="panel"
        />
      ) : (
        <SegmentedControl
          label="View"
          semantics="tabs"
          panelId="panel"
          value="chart"
          options={lenses}
          onValueChange={onChange}
        />
      )}
      <TabPanel id="panel" value="chart">
        content
      </TabPanel>
    </>,
  );
  return onChange;
}

test.each(['tabs', 'segmented'] as const)('%s: arrows move focus and select nothing', (row) => {
  const onChange = mount(row);
  const tabs = screen.getAllByRole('tab');
  tabs[0]!.focus();
  fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(tabs[1]);
  fireEvent.keyDown(tabs[1]!, { key: 'End' });
  expect(document.activeElement).toBe(tabs[2]);
  fireEvent.keyDown(tabs[2]!, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(tabs[0]);
  fireEvent.keyDown(tabs[0]!, { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(tabs[2]);
  // A horizontal row of tabs does not move on Up and Down.
  fireEvent.keyDown(tabs[2]!, { key: 'ArrowDown' });
  expect(document.activeElement).toBe(tabs[2]);
  // NOTHING SELECTED: each of those would have pushed a history entry.
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(tabs[2]!);
  expect(onChange).toHaveBeenCalledWith('charter');
});

test.each(['tabs', 'segmented'] as const)('%s: one tab stop, and the panel it controls', (row) => {
  mount(row);
  const tabs = screen.getAllByRole('tab');
  expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
  expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
  for (const tab of tabs) expect(tab.getAttribute('aria-controls')).toBe('panel');
  const panel = screen.getByRole('tabpanel');
  expect(panel.getAttribute('aria-labelledby')).toBe(tabId('panel', 'chart'));
  expect(document.getElementById(tabId('panel', 'chart'))).toBe(tabs[0]);
  expect(screen.getByRole('tabpanel', { name: 'Chart' })).toBe(panel);
});

test('a tab says it is selected and never that it is the page', () => {
  mount('tabs');
  // `aria-current="page"` on top of `aria-selected` told a screen reader the
  // tab was the page the reader was on, which is what a navigation link says.
  for (const tab of screen.getAllByRole('tab')) expect(tab.getAttribute('aria-current')).toBeNull();
});

test('a disabled tab is stepped over rather than focused', () => {
  render(
    <Tabs
      ariaLabel="View"
      value="chart"
      items={[
        { value: 'chart', label: 'Chart' },
        { value: 'directory', label: 'Directory', disabled: true },
        { value: 'charter', label: 'Charter' },
      ]}
      onValueChange={() => {}}
      panelId="panel"
    />,
  );
  const tabs = screen.getAllByRole('tab');
  tabs[0]!.focus();
  fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(tabs[2]);
});

test('a row whose chosen tab is disabled still has a tab stop somebody can reach', () => {
  render(
    <Tabs
      ariaLabel="View"
      value="chart"
      items={[
        { value: 'chart', label: 'Chart', disabled: true },
        { value: 'directory', label: 'Directory' },
      ]}
      onValueChange={() => {}}
      panelId="panel"
    />,
  );
  const tabs = screen.getAllByRole('tab') as HTMLButtonElement[];
  // A browser refuses a disabled button focus, so the one stop sitting on it
  // was no stop at all and the keyboard could not enter the row.
  expect(tabs.filter((tab) => tab.tabIndex === 0 && !tab.disabled)).toHaveLength(1);
  expect(tabs[1]!.tabIndex).toBe(0);
  // And the chosen one still says it is chosen.
  expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
});

test('a count rides beside the label, and an icon is a node', () => {
  render(
    <Tabs
      ariaLabel="Sections"
      value="turns"
      items={[
        { value: 'turns', label: 'Turns', count: 12, icon: <svg aria-hidden="true" /> },
        { value: 'tools', label: 'Tools', count: 0 },
      ]}
      onValueChange={() => {}}
    />,
  );
  expect(screen.getByRole('tab', { name: /Turns/ }).textContent).toContain('12');
});

test('a router row is a nav of links, with no tab roles at all', () => {
  render(
    <Tabs
      ariaLabel="Wallet sections"
      variant="underline"
      value="/wallet/overview"
      items={[
        { value: '/wallet/overview', label: 'Overview' },
        { value: '/wallet/referrals', label: 'Referrals' },
      ]}
      renderItem={({ item, className, isActive, children }) => (
        <a href={item.value} className={className} aria-current={isActive ? 'page' : undefined}>
          {children}
        </a>
      )}
    />,
  );
  const nav = screen.getByRole('navigation', { name: 'Wallet sections' });
  expect(screen.queryByRole('tablist')).toBeNull();
  expect(screen.queryAllByRole('tab')).toEqual([]);
  expect(screen.getByRole('link', { name: 'Overview', current: 'page' })).toBeTruthy();
  // Every link is its own tab stop, as navigation is.
  expect(nav.querySelectorAll('a')).toHaveLength(2);
});

// A NAVIGATION ROW CARRIES ITS OWN OVERFLOW. A row of sections that folds what
// does not fit into a "More" menu needs that menu inside the landmark, beside
// the links it continues, and needs the row's own box to measure what fits.
test('a router row draws its trailing node inside the nav, and hands over its root', () => {
  const root = createRef<HTMLElement>();
  render(
    <Tabs
      ref={root}
      ariaLabel="Wallet sections"
      variant="underline"
      value="/wallet/overview"
      items={[
        { value: '/wallet/overview', label: 'Overview', count: '1.2k' },
        { value: '/wallet/referrals', label: 'Referrals', count: '' },
      ]}
      renderItem={({ item, className, isActive, children }) => (
        <a href={item.value} className={className} aria-current={isActive ? 'page' : undefined}>
          {children}
        </a>
      )}
      trailing={<button type="button">More</button>}
    />,
  );
  const nav = screen.getByRole('navigation', { name: 'Wallet sections' });
  expect(root.current).toBe(nav);
  // AFTER THE LAST ITEM, inside the landmark.
  expect(nav.lastElementChild).toBe(screen.getByRole('button', { name: 'More' }));
  // A FORMATTED FIGURE IS DRAWN AS GIVEN, and an empty one draws no count.
  const overview = screen.getByRole('link', { name: /Overview/ });
  expect(overview.querySelector('.crewlet-count')?.textContent).toBe('1.2k');
  expect(screen.getByRole('link', { name: /Referrals/ }).querySelector('.crewlet-count')).toBeNull();
});

// A TAB LIST HOLDS TABS ALONE, so a row of in-page sections ignores a trailing
// node rather than putting a stray control inside the tablist.
test('a tab row ignores a trailing node', () => {
  render(
    <Tabs
      ariaLabel="Seat sections"
      variant="underline"
      value="profile"
      onValueChange={() => {}}
      items={[
        { value: 'profile', label: 'Profile' },
        { value: 'work', label: 'Work' },
      ]}
      trailing={<button type="button">More</button>}
    />,
  );
  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
});

test('the sliding bar is measured without a ResizeObserver, where there is none', () => {
  const held = globalThis.ResizeObserver;
  // @ts-expect-error the suite is removing it on purpose, which is the case.
  delete globalThis.ResizeObserver;
  try {
    expect(() =>
      render(
        <Tabs
          ariaLabel="Sections"
          variant="underline"
          value="turns"
          items={[{ value: 'turns', label: 'Turns' }]}
          onValueChange={() => {}}
        />,
      ),
    ).not.toThrow();
  } finally {
    globalThis.ResizeObserver = held;
  }
});

/*
 * THE SCROLLING ROW, and the two things it costs.
 *
 * jsdom lays nothing out, so both cases hand the row and its tabs the
 * rectangles a scrolled row actually has. The rectangles are the only input
 * either behaviour has, and neither has any other symptom: the bar simply
 * draws in the wrong place, or the current section is never shown.
 */
function laidOut(row: DOMRect, tab: DOMRect) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.classList.contains('crewlet-tabs')) return row;
    if (this.classList.contains('is-active')) return tab;
    return new DOMRect(0, 0, 0, 0);
  });
}

function scrollable(start: number) {
  const held = { at: start };
  vi.spyOn(Element.prototype, 'scrollLeft', 'get').mockImplementation(() => held.at);
  vi.spyOn(Element.prototype, 'scrollLeft', 'set').mockImplementation((next: number) => {
    held.at = next;
  });
  return held;
}

function underline(value: string) {
  render(
    <Tabs
      ariaLabel="View"
      variant="underline"
      value={value}
      items={lenses}
      onValueChange={() => {}}
      panelId="panel"
    />,
  );
  return document.querySelector<HTMLElement>('.crewlet-tabs--underline') as HTMLElement;
}

test('the accent bar is placed past the row scroll, so it stays under its tab', () => {
  // A row scrolled 120px whose active tab is painted 80px from its left edge:
  // the tab sits 200px into the CONTENT, and that is where the bar belongs.
  // A viewport difference alone writes 80px, and the scroll then carries the
  // bar another 120px left of the word it underlines.
  scrollable(120);
  laidOut(new DOMRect(0, 0, 300, 36), new DOMRect(80, 0, 90, 36));
  const nav = underline('charter');
  expect(nav.style.getPropertyValue('--crewlet-tabs-slider-left')).toBe('200px');
  expect(nav.style.getPropertyValue('--crewlet-tabs-slider-width')).toBe('90px');
  vi.restoreAllMocks();
});

test('a current section past the end of the row is scrolled into it, and no further', () => {
  // The active tab runs from 340 to 430 on a row that ends at 300: the row
  // moves by exactly the overhang, and nothing asks an ancestor to move.
  const scroll = scrollable(0);
  laidOut(new DOMRect(0, 0, 300, 36), new DOMRect(340, 0, 90, 36));
  underline('charter');
  expect(scroll.at).toBe(130);
  vi.restoreAllMocks();

  // A tab already inside the row leaves the reader's own scroll alone.
  cleanup();
  const settled = scrollable(64);
  laidOut(new DOMRect(0, 0, 300, 36), new DOMRect(80, 0, 90, 36));
  underline('charter');
  expect(settled.at).toBe(64);
  vi.restoreAllMocks();
});

/**
 * WHAT A CHIP ACTUALLY DRAWS, at each of the three densities.
 *
 * The guards below used to match this stylesheet's own text with a regular
 * expression, and one of them read a `min-height` out of a rule while the
 * defect it was written to catch sat in the dimension NEXT to it: the width
 * was floored by nothing, and a row of one-letter chips stood 22px wide at
 * the reader's default density while a green test said the register was safe.
 * A guard that reads a declaration cannot see the rule that wins, the property
 * nobody wrote, or the density the reader is on.
 *
 * So the sheets go into the document and jsdom cascades them, at each of the
 * three density settings, and what is read back is the box model the cascade
 * decided. `apps/ui-tests/src/density.ts` says how, and why `cascade.ts` is
 * not what installs them.
 */
const SHEETS = ['SegmentedControl/SegmentedControl.css', 'Tabs/Tabs.css'];

const drawAt = (density: number) => installSheetsAtDensity(density, ...SHEETS);

/**
 * The first length in a computed value, in px, with a property nothing set
 * read as 0 so a rule that stops matching fails an assertion rather than
 * disappearing from it. It is read off the COMPUTED value: jsdom leaves a
 * resolved `calc()` wearing its own wrapper on a shorthand it does not expand
 * (`calc(7px)`), and the number inside it is what the sheet resolved to.
 */
const length = (element: Element, property: string): number => {
  const found = /-?\d*\.?\d+/.exec(getComputedStyle(element).getPropertyValue(property));
  return found === null ? 0 : Number(found[0]);
};

/** The two shapes the rail's foot draws: a bare glyph, and a one-letter mark. */
function railFoot(size: 'sm' | 'md') {
  return (
    <>
      <SegmentedControl
        label="Theme"
        semantics="radio"
        size={size}
        value="system"
        onValueChange={() => {}}
        options={[
          { value: 'light', icon: <svg aria-hidden="true" />, srLabel: 'Light' },
          { value: 'system', icon: <svg aria-hidden="true" />, srLabel: 'Follow the system' },
          { value: 'dark', icon: <svg aria-hidden="true" />, srLabel: 'Dark' },
        ]}
      />
      <SegmentedControl
        label="Density"
        semantics="radio"
        size={size}
        value="normal"
        onValueChange={() => {}}
        options={[
          { value: 'compact', label: 'S', srLabel: 'Compact' },
          { value: 'normal', label: 'M', srLabel: 'Normal' },
          { value: 'comfortable', label: 'L', srLabel: 'Comfortable' },
        ]}
      />
    </>
  );
}

/*
 * A chip's height is DERIVED from a control step, and a derived height loses
 * the step's own floor: --size-control-sm is `max(24px, calc(26px * density))`
 * and subtracting four from it subtracts from the floor too, which is 20px at
 * the compact setting. Its WIDTH was derived from nothing at all, which is
 * worse: a pad around a glyph or a letter, floored by no rule, measured at
 * 19.3px on the engine's own rail.
 */
test.each(DENSITIES)('%s: a pill chip clears the target floor in both directions', (_name, density) => {
  const remove = drawAt(density);
  try {
    for (const size of ['sm', 'md'] as const) {
      cleanup();
      render(railFoot(size));
      const chips = screen.getAllByRole('radio');
      expect(chips).toHaveLength(6);
      for (const chip of chips) {
        expect(length(chip, 'min-height')).toBeGreaterThanOrEqual(24);
        expect(length(chip, 'min-width')).toBeGreaterThanOrEqual(24);
      }
    }
  } finally {
    remove();
  }
});

test('the register each chip size draws, at the setting it was drawn for', () => {
  const remove = drawAt(1);
  try {
    render(railFoot('sm'));
    const small = screen.getAllByRole('radio')[0]!;
    // The quiet step: the first pad on the scale, the smallest type step, and
    // a glyph one step under the label register's. The chip is square on the
    // floor, so the theme row and the density row draw one cell.
    expect(length(small, 'min-height')).toBe(24);
    expect(length(small, 'min-width')).toBe(24);
    expect([length(small, 'padding-left'), length(small, 'padding-right')]).toEqual([4, 4]);
    expect(length(small, 'font-size')).toBe(11);
    expect(length(small.querySelector('.crewlet-tabs__icon')!, 'font-size')).toBe(12);

    cleanup();
    render(railFoot('md'));
    const medium = screen.getAllByRole('radio')[0]!;
    // The option is the 30px control step less the well's 1px boundary above
    // and below, with its chip drawn a pixel inside it, and 10px inside each end.
    expect(length(medium, 'min-height')).toBe(28);
    expect([length(medium, 'padding-left'), length(medium, 'padding-right')]).toEqual([10, 10]);
    expect(length(medium, 'font-size')).toBe(12);
    expect(length(medium.querySelector('.crewlet-tabs__icon')!, 'font-size')).toBe(14);
  } finally {
    remove();
  }
});

test.each(DENSITIES)('%s: the theme row and the density row draw one cell', (_name, density) => {
  const remove = drawAt(density);
  try {
    render(railFoot('sm'));
    const chips = screen.getAllByRole('radio');
    expect(chips).toHaveLength(6);
    for (const chip of chips) {
      /*
       * WHAT EITHER ROW CAN PUT INSIDE THE CHIP, at its widest. A glyph is an
       * em square by construction (`@crewlethq/icons` draws at `1em` unless a
       * size says otherwise) and a capital letter's advance is under an em in
       * any face this ships with, so an em of the larger of the two type steps
       * bounds the content of both rows. jsdom lays nothing out, and this is
       * the quantity it would have had to lay out to answer.
       *
       * Held under the floor, every cell in both rows is the floor, which is
       * what makes a glyph row and a letter row read as one row of controls.
       * At the 8px pad this chip used to carry it is 28px against a 24px
       * floor, and the rows measured 98px and 79px wide with no two cells in
       * them the same.
       */
      const glyph = chip.querySelector('.crewlet-tabs__icon');
      const content = Math.max(length(chip, 'font-size'), glyph ? length(glyph, 'font-size') : 0);
      const pad = length(chip, 'padding-left') + length(chip, 'padding-right');
      expect(pad + content).toBeLessThanOrEqual(length(chip, 'min-width'));
    }
    // And one rule draws every one of them, so they cannot drift apart.
    const boxes = chips.map((chip) =>
      ['min-width', 'min-height', 'padding-left', 'padding-right']
        .map((property) => length(chip, property))
        .join('x'),
    );
    expect(new Set(boxes).size).toBe(1);
  } finally {
    remove();
  }
});

test('a chip standing on the floor centres what it draws', () => {
  const remove = drawAt(1);
  try {
    render(railFoot('sm'));
    // The chip is wider than its glyph by the floor, so where the content sits
    // is now visible: aligned to the start it stood 4px from one edge and 8px
    // from the other.
    expect(getComputedStyle(screen.getAllByRole('radio')[0]!).justifyContent).toBe('center');

    // A CARD row is the stretched one, and it keeps its common inner edge.
    cleanup();
    render(
      <SegmentedControl
        label="Template"
        semantics="radio"
        value="startup"
        onValueChange={() => {}}
        options={[{ value: 'startup', label: 'Startup', description: 'One unit, three seats.' }]}
      />,
    );
    expect(getComputedStyle(screen.getAllByRole('radio')[0]!).justifyContent).toBe('flex-start');
  } finally {
    remove();
  }
});

test('a chip takes the corner that nests in its well, from the token', () => {
  // 7px is --radius-chip: the well's 8px less its 1px boundary and 1px inset
  // is a 6px concentric curve, and a chip a pixel rounder than that reads as
  // sitting IN the well rather than as a second well inside it. A segmented
  // option draws its chip a pixel inside itself, and takes the curve round it.
  // Through `installSheets`, which stands in for the `::before`.
  const remove = installSheets(...SHEETS);
  try {
    render(railFoot('sm'));
    const option = screen.getAllByRole('radio')[0]!;
    expect(length(pseudoElement(option, 'before'), 'border-radius')).toBe(7);
    expect(length(option, 'border-radius')).toBe(8);
  } finally {
    remove();
  }
});

/*
 * THE STRIP SCROLLS RATHER THAN SQUEEZING, which is the row's own documented
 * contract and came entirely from each tab's automatic minimum resolving to
 * its `nowrap` label. An explicit `min-width` replaces that automatic minimum
 * for EVERY item, not just the narrow ones the 24px target floor is for, so
 * with the default `flex-shrink: 1` the tabs were squeezed until the line
 * fitted, the row stopped scrolling, and the labels spilled over their
 * neighbours. Both declarations have to hold together: `flex: none` alone
 * drops the floor a bare-glyph tab needs.
 *
 * Read off the stylesheet, because this is a layout failure and jsdom lays
 * nothing out.
 */
const tabsCss = (): string =>
  readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'Tabs.css'), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );

test('a tab keeps its target floor and is never shrunk under its label', () => {
  const rule = /\.crewlet-tabs__tab\s*\{([^}]*)\}/.exec(tabsCss())?.[1] ?? '';
  expect(rule).toMatch(/min-width:\s*var\(--size-target-min\)/);
  expect(rule).toMatch(/flex:\s*none/);
});

test('the sliding bar sits inside the box that clips it', () => {
  /*
   * The bar is an absolutely positioned child of the row, and the row is a
   * scroll container — `overflow-x: auto` makes `overflow-y` compute to `auto`
   * too, so there is no axis on which it does not clip. Clipping is to the
   * PADDING edge and the row's 1px border-bottom lies outside it, so a 2px bar
   * at `bottom: -1px` lost the half meant to sit on the baseline rule.
   */
  const rule = /\.crewlet-tabs--underline::after\s*\{([^}]*)\}/.exec(tabsCss())?.[1] ?? '';
  expect(rule).toMatch(/bottom:\s*0/);
  expect(rule).not.toMatch(/bottom:\s*-/);
  // And the row still scrolls: the fix must not have reached for `visible`.
  const row = /\.crewlet-tabs--underline\s*\{([^}]*)\}/.exec(tabsCss())?.[1] ?? '';
  expect(row).toMatch(/overflow-x:\s*auto/);
});

/*
 * AND THE SLIDER FOLLOWS A TAB THAT CHANGES WIDTH. `update` measures the
 * ACTIVE TAB, and neither watcher could see that box change: the mutation
 * observer is filtered to `class`, and the row's own border box is pinned at
 * `width: 100%` with the scrolling inside it, so a tab growing moves only the
 * row's scrollWidth. The slider was therefore correct for changes that arrive
 * as a new `items` array and wrong for every one that does not.
 */
test('every tab is watched for its own size, not only the row', () => {
  const observed: Element[] = [];
  const realRO = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    constructor(_cb: () => void) {}
    observe(el: Element) {
      observed.push(el);
    }
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  try {
    render(
      <Tabs
        ariaLabel="Views"
        variant="underline"
        value="board"
        onValueChange={() => {}}
        items={[
          { value: 'board', label: 'Board' },
          { value: 'list', label: 'List' },
        ]}
      />,
    );
    const tabs = [...document.querySelectorAll('.crewlet-tabs__tab')];
    expect(tabs).toHaveLength(2);
    for (const tab of tabs) expect(observed).toContain(tab);
    // The row stays watched too: its width decides where the tabs sit.
    expect(observed).toContain(document.querySelector('.crewlet-tabs'));
  } finally {
    globalThis.ResizeObserver = realRO;
  }
});

test('a marker says what needs the reader behind a tab, and a danger count replaces the tab\'s count', () => {
  const { container } = render(
    <Tabs
      variant="underline"
      ariaLabel="Sections"
      value="profile"
      items={[
        { value: 'profile', label: 'Profile', marker: { tone: 'danger', count: 2, label: '2 problems' } },
        { value: 'model', label: 'Model', marker: { tone: 'warning', label: 'A warning' } },
        { value: 'work', label: 'Work', count: 3, marker: { tone: 'changed', label: 'Changed' } },
        { value: 'advanced', label: 'Advanced', count: 6 },
      ]}
    />,
  );
  const tabs = screen.getAllByRole('tab');
  expect(tabs.map((tab) => tab.textContent)).toEqual(['Profile22 problems', 'ModelA warning', 'Work3Changed', 'Advanced6']);
  expect(container.querySelector('.crewlet-tabs__marker--danger')?.textContent).toContain('2');
  expect(container.querySelectorAll('.crewlet-tabs__marker--warning, .crewlet-tabs__marker--changed')).toHaveLength(2);
  // A DOT SITS AFTER THE COUNT: how many things are behind the tab, then
  // that one needs the reader.
  const work = tabs[2]!;
  const count = within(work).getByText('3');
  const dot = work.querySelector('.crewlet-tabs__marker--changed')!;
  expect(count.compareDocumentPosition(dot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('a danger count stands in for the tab\'s own count, so two figures never sit side by side', () => {
  render(
    <Tabs
      variant="underline"
      ariaLabel="Sections"
      value="checks"
      items={[{ value: 'checks', label: 'Checks', count: 7, marker: { tone: 'danger', count: 2, label: '2 problems' } }]}
    />,
  );
  const tab = screen.getByRole('tab');
  expect(tab.textContent).toBe('Checks22 problems');
  expect(tab.textContent).not.toContain('7');
});

test('the marker tones are listed most urgent first, and a pass is last', () => {
  expect(TABS_MARKER_TONES).toEqual(['danger', 'warning', 'changed', 'success']);
});

test('a passing tab draws a success dot after its count and says its words', () => {
  render(
    <Tabs
      variant="underline"
      ariaLabel="Sections"
      value="checks"
      items={[{ value: 'checks', label: 'Checks', count: 7, marker: { tone: 'success', label: 'Every check passed' } }]}
    />,
  );
  const tab = screen.getByRole('tab', { name: /Every check passed/ });
  expect(tab.textContent).toBe('Checks7Every check passed');
  const count = within(tab).getByText('7');
  const dot = tab.querySelector('.crewlet-tabs__marker--success')!;
  expect(dot).not.toBeNull();
  expect(count.compareDocumentPosition(dot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

const DOT_TONES = ['warning', 'changed', 'success'] as const;

/** Prefixed at use: the package's variable check reads a quoted custom property in a .tsx file as a declaration. */
const property = (name: string) => `--${name}`;

function mountDots() {
  return render(
    <Tabs
      variant="underline"
      ariaLabel="Sections"
      value="warning"
      items={DOT_TONES.map((tone) => ({ value: tone, label: tone, marker: { tone, label: tone } }))}
    />,
  );
}

test('the success dot is the dots\' 6px circle in the success fill', () => {
  for (const theme of ['dark', 'light'] as const) {
    const uninstall = installThemed(theme, 'Tabs/Tabs.css');
    try {
      const { container } = mountDots();
      const dot = container.querySelector('.crewlet-tabs__marker--success')!;
      const fill = document.createElement('i');
      fill.style.backgroundColor = themeColour(theme, property('color-feedback-success'));
      document.body.append(fill);
      expect(getComputedStyle(dot).backgroundColor, theme).toBe(getComputedStyle(fill).backgroundColor);
      fill.remove();
      expect(getComputedStyle(dot).width, theme).toBe('6px');
      expect(getComputedStyle(dot).height, theme).toBe('6px');
    } finally {
      uninstall();
    }
    cleanup();
  }
});

test('in forced colors every dot is drawn in CanvasText', () => {
  // The mode repaints author backgrounds to Canvas, so a dot drawn in a token
  // would vanish; a system colour survives. jsdom resolves one to a value of its own.
  const system = (keyword: string) => {
    const probe = document.createElement('i');
    probe.style.backgroundColor = keyword;
    document.body.append(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  };
  for (const theme of ['dark', 'light'] as const) {
    const uninstall = installForcedColors('active', theme, 'Tabs/Tabs.css');
    try {
      const { container } = mountDots();
      for (const tone of DOT_TONES) {
        const dot = container.querySelector(`.crewlet-tabs__marker--${tone}`)!;
        expect(getComputedStyle(dot).backgroundColor, `${theme} ${tone}`).toBe(system('CanvasText'));
      }
    } finally {
      uninstall();
    }
    cleanup();
  }
});

test('the chip variant outlines the lens that is on in the accent, and a focused chip draws the ring in its place', () => {
  render(
    <Tabs
      variant="chip"
      ariaLabel="Lens"
      value="about"
      items={[
        { value: 'tasks', label: 'Tasks', count: 2 },
        { value: 'about', label: 'About' },
      ]}
    />,
  );
  const row = screen.getByRole('tablist', { name: 'Lens' });
  expect(row.className).toContain('crewlet-tabs--chip');
  expect(screen.getByRole('tab', { name: /About/ }).className).toContain('is-active');
  expect(screen.getByRole('tab', { name: /Tasks/ }).className).not.toContain('is-active');
  const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'Tabs.css'), 'utf8');
  const on = css.indexOf('.crewlet-tabs--chip .crewlet-tabs__tab.is-active {');
  const ring = css.indexOf('.crewlet-tabs--chip .crewlet-tabs__tab:focus-visible {');
  expect(on).toBeGreaterThan(0);
  // Same weight, so the one declared later wins on a chip that is both.
  expect(ring).toBeGreaterThan(on);
  const rule = css.slice(on, css.indexOf('}', on));
  // The accent's soft pair, as a chosen FilterChip draws it: never the
  // solid accent, the brightest edge in the bar.
  expect(rule).toContain('background: var(--color-brand-accent-soft)');
  expect(rule).toContain('outline: 1px solid var(--color-brand-accent-soft-strong)');
  expect(rule).not.toMatch(/box-shadow/);
  // A lens's count is a figure in the quiet ink, not a pill inside the chip.
  expect(screen.getByRole('tab', { name: /Tasks/ }).querySelector('.crewlet-count')?.textContent).toBe('2');
  const count = /\.crewlet-tabs--chip \.crewlet-count\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(count).toMatch(/background:\s*none/);
  expect(count).toMatch(/padding:\s*0/);
});

/*
 * ACTIONS STAND BESIDE THE ROW, NEVER IN IT. A tab list holds tabs alone, so
 * a screen's own button ("Check now") is the list's next sibling in one bar,
 * and the keyboard meets the tabs (one stop) and then the button.
 */
const SECTIONS_WITH_ACTIONS = [
  { value: 'agents', label: 'Agents' },
  { value: 'activity', label: 'Activity' },
  { value: 'settings', label: 'Settings' },
];

test('actions are the tab list sibling in one bar, and the tab list holds tabs alone', () => {
  render(
    <Tabs
      variant="underline"
      ariaLabel="Datadog sections"
      className="screen-tabs"
      items={SECTIONS_WITH_ACTIONS}
      value="agents"
      actions={<button type="button">Check now</button>}
    />,
  );
  const list = screen.getByRole('tablist', { name: 'Datadog sections' });
  const action = screen.getByRole('button', { name: 'Check now' });
  expect(list.contains(action)).toBe(false);
  for (const child of list.children) expect(child.getAttribute('role')).toBe('tab');
  const bar = list.parentElement!;
  expect(bar.className).toContain('crewlet-tabs-bar');
  expect(bar.className).toContain('crewlet-tabs-bar--underline');
  // The consumer's class lands on the outermost element, the bar.
  expect(bar.className).toContain('screen-tabs');
  expect(list.className).not.toContain('screen-tabs');
  const slot = action.parentElement!;
  expect(slot.className).toBe('crewlet-tabs__actions');
  expect(list.nextElementSibling).toBe(slot);
});

test('the keyboard reaches the tabs at one stop, then each action', () => {
  render(
    <>
      <Tabs
        ariaLabel="Datadog sections"
        items={SECTIONS_WITH_ACTIONS}
        value="activity"
        actions={
          <>
            <button type="button">Check now</button>
            <button type="button">Open Datadog</button>
          </>
        }
      />
    </>,
  );
  const focusable = [...document.querySelectorAll<HTMLElement>('button')].filter((el) => el.tabIndex >= 0);
  expect(focusable.map((el) => el.textContent)).toEqual(['Activity', 'Check now', 'Open Datadog']);
});

test('a row of links keeps its actions outside the navigation landmark', () => {
  render(
    <Tabs
      ariaLabel="Workspace"
      items={SECTIONS_WITH_ACTIONS}
      value="agents"
      actions={<button type="button">New</button>}
      renderItem={({ item, className, children }) => (
        <a key={item.value} href={`#/${item.value}`} className={className}>
          {children}
        </a>
      )}
    />,
  );
  const nav = screen.getByRole('navigation', { name: 'Workspace' });
  const action = screen.getByRole('button', { name: 'New' });
  expect(nav.contains(action)).toBe(false);
  expect(nav.nextElementSibling).toBe(action.parentElement);
});

test('without actions the row is drawn as before, with no bar', () => {
  const { container } = render(
    <Tabs ariaLabel="Plain" className="plain" items={SECTIONS_WITH_ACTIONS} value="agents" />,
  );
  expect(container.querySelector('.crewlet-tabs-bar')).toBeNull();
  expect(screen.getByRole('tablist', { name: 'Plain' }).className).toContain('plain');
});

test('the actions keep their width and the row gives way first', () => {
  // Read off the stylesheet, because this is a layout rule and jsdom lays nothing out.
  const css = tabsCss();
  const actions = /\.crewlet-tabs__actions\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(actions).toMatch(/flex:\s*none/);
  const row = /\.crewlet-tabs-bar > \.crewlet-tabs\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(row).toMatch(/min-width:\s*0/);
  const filling = /\.crewlet-tabs-bar > \.crewlet-tabs--underline,\s*\.crewlet-tabs-bar > \.crewlet-tabs-fold\s*\{([^}]*)\}/.exec(
    css,
  )?.[1] ?? '';
  expect(filling).toMatch(/flex:\s*1 1 auto/);
  expect(filling).toMatch(/min-width:\s*0/);
});

test('ArrowRight on the last tab wraps to the first and stays in the tab list, never on an action', () => {
  render(
    <Tabs
      ariaLabel="Datadog sections"
      items={SECTIONS_WITH_ACTIONS}
      value="settings"
      actions={<button type="button">Check now</button>}
    />,
  );
  const list = screen.getByRole('tablist', { name: 'Datadog sections' });
  const last = screen.getByRole('tab', { name: 'Settings' });
  last.focus();
  fireEvent.keyDown(last, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Agents' }));
  expect(list.contains(document.activeElement)).toBe(true);
});

test('with actions, className lands on the bar in boxed and in router mode', () => {
  const { unmount } = render(
    <Tabs
      overflow="menu"
      variant="underline"
      ariaLabel="Boxed"
      className="screen-tabs"
      items={SECTIONS_WITH_ACTIONS}
      value="agents"
      actions={<button type="button">Check now</button>}
    />,
  );
  const boxed = screen.getByRole('tablist', { name: 'Boxed' });
  const box = boxed.closest('.crewlet-tabs-fold')!;
  expect(box.className).not.toContain('screen-tabs');
  expect(boxed.className).not.toContain('screen-tabs');
  expect(box.parentElement!.className).toContain('crewlet-tabs-bar');
  expect(box.parentElement!.className).toContain('screen-tabs');
  unmount();

  render(
    <Tabs
      ariaLabel="Links"
      className="screen-tabs"
      items={SECTIONS_WITH_ACTIONS}
      value="agents"
      actions={<button type="button">New</button>}
      renderItem={({ item, className, children }) => (
        <a key={item.value} href={`#/${item.value}`} className={className}>
          {children}
        </a>
      )}
    />,
  );
  const nav = screen.getByRole('navigation', { name: 'Links' });
  expect(nav.className).not.toContain('screen-tabs');
  expect(nav.parentElement!.className).toContain('crewlet-tabs-bar');
  expect(nav.parentElement!.className).toContain('screen-tabs');
});

/*
 * ACTIONS THAT ARRIVE LATE DO NOT RE-PARENT THE ROW. A screen's actions often
 * come after a fetch; the row used to move into a new element when they did,
 * which made it a new node: the focused tab lost focus and the slider and the
 * fold kept measuring the node that was gone.
 */
test('toggling actions keeps the tab list node and its focus, in a tab list and a row of links', () => {
  const tabs = (actions?: boolean) => (
    <Tabs
      variant="underline"
      ariaLabel="Toggle"
      className="screen-tabs"
      items={SECTIONS_WITH_ACTIONS}
      value="activity"
      actions={actions ? <button type="button">Check now</button> : undefined}
    />
  );
  const { rerender, unmount } = render(tabs());
  const list = screen.getByRole('tablist', { name: 'Toggle' });
  expect(list.className).toContain('screen-tabs');
  const tab = screen.getByRole('tab', { name: 'Activity' });
  tab.focus();
  rerender(tabs(true));
  expect(screen.getByRole('tablist', { name: 'Toggle' })).toBe(list);
  expect(document.activeElement).toBe(tab);
  expect(list.className).not.toContain('screen-tabs');
  expect(list.parentElement!.className).toContain('screen-tabs');
  rerender(tabs());
  expect(screen.getByRole('tablist', { name: 'Toggle' })).toBe(list);
  expect(document.activeElement).toBe(tab);
  expect(list.className).toContain('screen-tabs');
  unmount();

  const links = (actions?: boolean) => (
    <Tabs
      variant="underline"
      ariaLabel="Toggle links"
      items={SECTIONS_WITH_ACTIONS}
      value="activity"
      actions={actions ? <button type="button">New</button> : undefined}
      renderItem={({ item, className, children }) => (
        <a key={item.value} href={`#/${item.value}`} className={className}>
          {children}
        </a>
      )}
    />
  );
  const second = render(links());
  const nav = screen.getByRole('navigation', { name: 'Toggle links' });
  const link = screen.getByRole('link', { name: 'Activity' });
  link.focus();
  second.rerender(links(true));
  expect(screen.getByRole('navigation', { name: 'Toggle links' })).toBe(nav);
  expect(document.activeElement).toBe(link);
});

test('a pill row scrolls wherever it stands, and a chip row inside a bar, rather than painting past its place', () => {
  const css = tabsCss();
  const pill = /\n\.crewlet-tabs--pill\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  // Capped at its place and scrolling inside it: `fit-content` alone grows past a narrow container.
  expect(pill).toMatch(/max-width:\s*100%/);
  expect(pill).toMatch(/overflow-x:\s*auto/);
  expect(pill).toMatch(/scrollbar-width:\s*none/);
  // A scroller clips an outset ring, so a pill tab's is drawn inside the tab.
  const ring =
    /\.crewlet-tabs--pill \.crewlet-tabs__tab\.crewlet-tabs__tab:focus-visible\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(ring).toMatch(/outline-offset:\s*var\(--size-focus-ring-inset-offset\)/);
  const rule = /\.crewlet-tabs-bar > \.crewlet-tabs--chip\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(rule).toMatch(/overflow-x:\s*auto/);
  expect(rule).toMatch(/scrollbar-width:\s*none/);
  // Every class the bar draws with has a rule; a size modifier had none.
  expect(css).not.toMatch(/crewlet-tabs-bar--(sm|md)/);
  const host = /\.crewlet-tabs-host\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(host).toMatch(/display:\s*contents/);
});

test('a chip past the room a bar leaves is scrolled into view, and only inside a bar', () => {
  // A chip row 320 wide beside its action, the current chip drawn from 400 to
  // 460: the row moves by exactly the overhang.
  const chips = (actions: boolean) => (
    <Tabs
      ariaLabel="Lens"
      variant="chip"
      value="charter"
      items={lenses}
      onValueChange={() => {}}
      actions={actions ? <button type="button">New</button> : undefined}
    />
  );
  const scroll = scrollable(0);
  laidOut(new DOMRect(0, 0, 320, 28), new DOMRect(400, 0, 60, 28));
  render(chips(true));
  expect(scroll.at).toBe(140);
  vi.restoreAllMocks();

  // Without actions a chip row does not scroll, so nothing moves it.
  cleanup();
  const still = scrollable(0);
  laidOut(new DOMRect(0, 0, 320, 28), new DOMRect(400, 0, 60, 28));
  render(chips(false));
  expect(still.at).toBe(0);
  vi.restoreAllMocks();
});

test("the chat density sets an underline row's labels at 13px in the bold weight on a 36px row", () => {
  const uninstall = installSheets('Tabs/Tabs.css');
  try {
    const items = [
      { value: 'about', label: 'About' },
      { value: 'members', label: 'Members', count: 7 },
    ];
    render(
      <>
        <Tabs variant="underline" size="sm" density="chat" ariaLabel="Details" items={items} value="about" />
        <Tabs variant="underline" size="sm" ariaLabel="Plain" items={items} value="about" />
      </>,
    );
    const chat = within(screen.getByRole('tablist', { name: 'Details' })).getByRole('tab', { name: /About/ });
    expect(chat.closest('.crewlet-tabs')?.classList.contains('crewlet-tabs--chat')).toBe(true);
    expect(px(chat, 'font-size')).toBe(13);
    expect(getComputedStyle(chat).fontWeight).toBe('700');
    expect(px(chat, 'min-height')).toBe(36);
    // Without it the row is as it was: the small step's 12px at the medium weight.
    const plain = within(screen.getByRole('tablist', { name: 'Plain' })).getByRole('tab', { name: /About/ });
    expect(plain.closest('.crewlet-tabs')?.classList.contains('crewlet-tabs--chat')).toBe(false);
    expect(px(plain, 'font-size')).toBe(12);
    expect(getComputedStyle(plain).fontWeight).toBe('500');
  } finally {
    uninstall();
  }
});

/* ─── Closable tabs ──────────────────────────────────────────────────────── */

const PAGES: { value: string; label: string; closable?: boolean; loading?: boolean; disabled?: boolean; live?: string }[] = [
  { value: 'docs', label: 'Docs' },
  { value: 'mail', label: 'Mail' },
  { value: 'maps', label: 'Maps' },
];

/** What a test does to a strip from outside the row: a tab arriving, a tab closed elsewhere, a selection. */
interface StripApi {
  setTabs: (update: (was: typeof PAGES) => typeof PAGES) => void;
  setValue: (value: string) => void;
}

/**
 * A caller that owns its tabs, as `onClose` asks: it removes the closed tab
 * and, when that was the selected one, selects the tab the row hands it.
 */
function Strip({
  pages = PAGES,
  start = 'docs',
  spy,
  overflow,
  api,
  defer = false,
  bare = false,
}: {
  pages?: typeof PAGES;
  start?: string;
  spy?: (value: string, next: string | undefined) => void;
  overflow?: 'menu';
  api?: Ref<StripApi>;
  /** Removes nothing when asked, as a caller that asks first or saves first does; the test removes the tab later. */
  defer?: boolean;
  /** No actions beside the row. */
  bare?: boolean;
}) {
  const [tabs, setTabs] = useState(pages);
  const [value, setValue] = useState(start);
  useImperativeHandle(api, () => ({ setTabs, setValue }), []);
  return (
    <Tabs
      ariaLabel="Pages"
      items={tabs}
      value={value}
      onValueChange={setValue}
      overflow={overflow}
      onClose={(closed, next) => {
        spy?.(closed, next);
        if (defer) return;
        setTabs((was) => was.filter((tab) => tab.value !== closed));
        if (closed === value && next !== undefined) setValue(next);
      }}
      actions={bare ? undefined : <button type="button">New tab</button>}
    />
  );
}

const tab = (name: string) => screen.getByRole('tab', { name });
const closer = (name: string) => screen.getByRole('button', { name: `Close ${name}` });
const tabbable = () =>
  [...document.querySelectorAll<HTMLElement>('button')]
    .filter((el) => el.tabIndex >= 0 && !el.hasAttribute('disabled'))
    .map((el) => el.getAttribute('aria-label') ?? el.textContent);

test('a closable row keeps its roles: the tab list holds its tabs alone, and each close button stands beside it', () => {
  render(<Strip />);
  const list = screen.getByRole('tablist', { name: 'Pages' });
  expect([...list.children].map((child) => child.getAttribute('role'))).toEqual(['tab', 'tab', 'tab']);
  const closes = screen.getAllByRole('button', { name: /^Close / });
  expect(closes.map((el) => el.getAttribute('aria-label'))).toEqual(['Close Docs', 'Close Mail', 'Close Maps']);
  for (const close of closes) expect(list.contains(close)).toBe(false);
  // The tab's name is its title alone, never its close button's.
  expect(screen.getAllByRole('tab').map((el) => el.textContent)).toEqual(['Docs', 'Mail', 'Maps']);
  expect(tab('Docs').getAttribute('aria-selected')).toBe('true');
  expect(tab('Mail').getAttribute('aria-selected')).toBe('false');
  // The row the list and its buttons share is the box the row's chrome draws.
  expect(list.parentElement!.className).toContain('crewlet-tabs--closable');
  expect(list.className).toBe('crewlet-tabs__list');
});

test('a close button closes its tab; the selection and focus move to the next one', () => {
  const spy = vi.fn();
  render(<Strip spy={spy} />);
  closer('Docs').focus();
  fireEvent.click(closer('Docs'));
  expect(spy).toHaveBeenCalledWith('docs', 'mail');
  expect(screen.getAllByRole('tab').map((el) => el.textContent)).toEqual(['Mail', 'Maps']);
  expect(tab('Mail').getAttribute('aria-selected')).toBe('true');
  expect(document.activeElement).toBe(tab('Mail'));
});

test('the last tab hands over to the one before it, and a tab that is not selected leaves the selection alone', () => {
  const spy = vi.fn();
  render(<Strip spy={spy} start="maps" />);
  closer('Maps').focus();
  fireEvent.click(closer('Maps'));
  expect(spy).toHaveBeenLastCalledWith('maps', 'mail');
  expect(tab('Mail').getAttribute('aria-selected')).toBe('true');
  expect(document.activeElement).toBe(tab('Mail'));
  fireEvent.click(closer('Docs'));
  expect(spy).toHaveBeenLastCalledWith('docs', 'mail');
  expect(tab('Mail').getAttribute('aria-selected')).toBe('true');
});

test('Delete and Backspace close the focused tab, and focus moves to the next one', () => {
  const spy = vi.fn();
  render(<Strip spy={spy} />);
  tab('Docs').focus();
  fireEvent.keyDown(tab('Docs'), { key: 'Delete' });
  expect(spy).toHaveBeenLastCalledWith('docs', 'mail');
  expect(document.activeElement).toBe(tab('Mail'));
  fireEvent.keyDown(tab('Mail'), { key: 'Backspace' });
  expect(spy).toHaveBeenLastCalledWith('mail', 'maps');
  expect(document.activeElement).toBe(tab('Maps'));
  expect(tab('Maps').getAttribute('aria-selected')).toBe('true');
  // A chord is somebody else's shortcut.
  fireEvent.keyDown(tab('Maps'), { key: 'Backspace', metaKey: true });
  expect(spy).toHaveBeenCalledTimes(2);
});

test('a tab that has to stay draws no close button, and Delete leaves it', () => {
  const spy = vi.fn();
  render(<Strip spy={spy} pages={[{ value: 'home', label: 'Home', closable: false }, ...PAGES]} start="home" />);
  expect(screen.queryByRole('button', { name: 'Close Home' })).toBeNull();
  // Its neighbours close as ever.
  expect(screen.getAllByRole('button', { name: /^Close / }).map((el) => el.getAttribute('aria-label'))).toEqual([
    'Close Docs',
    'Close Mail',
    'Close Maps',
  ]);
  tab('Home').focus();
  fireEvent.keyDown(tab('Home'), { key: 'Delete' });
  expect(spy).not.toHaveBeenCalled();
  expect(screen.getAllByRole('tab')).toHaveLength(4);
});

test('the keyboard reaches the tab, then its close button, then the actions; the stop follows the arrows', () => {
  const spy = vi.fn();
  render(<Strip spy={spy} />);
  expect(tabbable()).toEqual(['Docs', 'Close Docs', 'New tab']);
  tab('Docs').focus();
  fireEvent.keyDown(tab('Docs'), { key: 'ArrowRight' });
  expect(document.activeElement).toBe(tab('Mail'));
  // The close button a reader Tabs to is the one of the tab they are on.
  expect(tabbable()).toEqual(['Mail', 'Close Mail', 'New tab']);
  // The arrows still select nothing and walk the tabs alone, never a close button.
  expect(tab('Docs').getAttribute('aria-selected')).toBe('true');
  fireEvent.keyDown(tab('Mail'), { key: 'End' });
  expect(document.activeElement).toBe(tab('Maps'));
  fireEvent.keyDown(tab('Maps'), { key: 'ArrowRight' });
  expect(document.activeElement).toBe(tab('Docs'));
  expect(spy).not.toHaveBeenCalled();
});

test('a middle click closes a tab, and holds back the press that would start an autoscroll', () => {
  const spy = vi.fn();
  render(<Strip spy={spy} />);
  expect(fireEvent.mouseDown(tab('Mail'), { button: 1 })).toBe(false);
  expect(fireEvent.mouseDown(tab('Mail'), { button: 0 })).toBe(true);
  fireEvent(tab('Mail'), new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 2 }));
  expect(spy).not.toHaveBeenCalled();
  fireEvent(tab('Mail'), new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
  expect(spy).toHaveBeenCalledWith('mail', 'maps');
  expect(screen.getAllByRole('tab').map((el) => el.textContent)).toEqual(['Docs', 'Maps']);
});

const middleClick = (el: HTMLElement) =>
  fireEvent(el, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));

test('a middle click on another tab leaves the tab stop, and its close button, on the tab that has focus', () => {
  const spy = vi.fn();
  render(<Strip spy={spy} />);
  tab('Docs').focus();
  fireEvent.keyDown(tab('Docs'), { key: 'ArrowRight' });
  expect(document.activeElement).toBe(tab('Mail'));
  // A middle click holds back its press, so focus stays on the tab the reader is on.
  middleClick(tab('Maps'));
  expect(spy).toHaveBeenCalledWith('maps', 'mail');
  expect(document.activeElement).toBe(tab('Mail'));
  // Tab then Enter closes the focused tab, never the selected one.
  expect(tabbable()).toEqual(['Mail', 'Close Mail', 'New tab']);
});

test('a middle click on the selected tab, while focus is on another, keeps the stop on the focused tab', () => {
  render(<Strip />);
  tab('Docs').focus();
  fireEvent.keyDown(tab('Docs'), { key: 'End' });
  expect(document.activeElement).toBe(tab('Maps'));
  middleClick(tab('Docs'));
  // The selection moves to the next tab; focus and the stop stay where the reader is.
  expect(tab('Mail').getAttribute('aria-selected')).toBe('true');
  expect(document.activeElement).toBe(tab('Maps'));
  expect(tabbable()).toEqual(['Maps', 'Close Maps', 'New tab']);
});

test('a tab that arrives before the focused one leaves the stop on the focused tab, not on its old place', () => {
  const api = createRef<StripApi>();
  render(<Strip api={api} />);
  tab('Docs').focus();
  fireEvent.keyDown(tab('Docs'), { key: 'ArrowRight' });
  act(() => api.current!.setTabs((was) => [{ value: 'news', label: 'News' }, ...was]));
  expect(document.activeElement).toBe(tab('Mail'));
  expect(tabbable()).toEqual(['Mail', 'Close Mail', 'New tab']);
});

test('a selection made from outside moves the stop only while focus is not in the row', () => {
  const api = createRef<StripApi>();
  render(<Strip api={api} />);
  tab('Docs').focus();
  fireEvent.keyDown(tab('Docs'), { key: 'ArrowRight' });
  act(() => api.current!.setValue('maps'));
  expect(document.activeElement).toBe(tab('Mail'));
  expect(tabbable()).toEqual(['Mail', 'Close Mail', 'New tab']);
  // Away from the row, the stop goes back to the selection, so Tab returns to the chosen tab.
  act(() => tab('Mail').blur());
  act(() => api.current!.setValue('docs'));
  expect(tabbable()).toEqual(['Docs', 'Close Docs', 'New tab']);
});

test('focus on a close button puts the stop on its own tab, so Shift+Tab goes back to that tab', () => {
  render(<Strip />);
  act(() => closer('Maps').focus());
  expect(tabbable()).toEqual(['Maps', 'Close Maps', 'New tab']);
});

test('a loading tab draws the kit spinner in place of its icon and says it is loading', () => {
  render(<Strip pages={[{ value: 'docs', label: 'Docs', loading: true }, PAGES[1]!]} />);
  const loading = tab('Docs, loading');
  expect(loading.querySelector('.crewlet-tabs__icon .crewlet-spinner')).not.toBeNull();
  expect(tab('Mail').querySelector('.crewlet-spinner')).toBeNull();
  // The close button is named by the title, not by what is happening behind it.
  expect(closer('Docs')).toBeTruthy();
});

test('a cut title shows its words alone on hover, without what only a screen reader hears', () => {
  const title = 'Quarterly planning notes for the platform team';
  render(
    <Strip
      pages={[
        { value: 'long', label: title, loading: true },
        { value: 'run', label: `${title}, run`, live: 'running now' },
      ]}
      start="long"
    />,
  );
  for (const [name, words] of [
    [`${title}, loading`, title],
    [`${title}, run, running now`, `${title}, run`],
  ] as const) {
    const label = tab(name).querySelector<HTMLElement>('.crewlet-tabs__label')!;
    // jsdom lays nothing out: the label is drawn cut.
    Object.defineProperty(label, 'scrollWidth', { configurable: true, value: 400 });
    Object.defineProperty(label, 'clientWidth', { configurable: true, value: 160 });
    fireEvent.mouseEnter(label);
    expect(label.getAttribute('title')).toBe(words);
  }
});

test('a closable row cuts a long title with an ellipsis, and keeps the whole of it in the name', () => {
  const title = 'Quarterly planning notes for the platform team, second draft with comments';
  render(<Strip pages={[{ value: 'long', label: title }, PAGES[1]!]} start="long" />);
  expect(tab(title)).toBeTruthy();
  expect(closer(title)).toBeTruthy();
  const css = tabsCss();
  const label = /\.crewlet-tabs--closable \.crewlet-tabs__label\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(label).toMatch(/display:\s*block/);
  expect(label).toMatch(/max-width:\s*var\(--crewlet-tabs-title-max\)/);
  expect(label).toMatch(/overflow:\s*hidden/);
  expect(label).toMatch(/text-overflow:\s*ellipsis/);
});

/**
 * Folding measures widths jsdom does not lay out, so these give every tab 100px (or its width in
 * `widths`, by title), "More" 70px and the box 280px: two 100px tabs are drawn and the rest fold.
 */
function installFoldGeometry(widths: Record<string, number> = {}) {
  const rect = HTMLElement.prototype.getBoundingClientRect;
  const client = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const w = this.classList.contains('crewlet-tabs__tab')
      ? (widths[this.textContent ?? ''] ?? 100)
      : this.hasAttribute('data-tabs-more')
        ? 70
        : 0;
    return { width: w, height: 20, top: 0, left: 0, right: w, bottom: 20, x: 0, y: 0 } as DOMRect;
  };
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.matches('.crewlet-tabs-fold') ? 280 : 0;
    },
  });
  return () => {
    HTMLElement.prototype.getBoundingClientRect = rect;
    if (client) Object.defineProperty(HTMLElement.prototype, 'clientWidth', client);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
  };
}

test('"More" lists a folded tab with its close, and closing it there closes the tab', () => {
  const restore = installFoldGeometry();
  try {
    const spy = vi.fn();
    const pages = [...PAGES, { value: 'code', label: 'Code' }, { value: 'news', label: 'News' }];
    render(<Strip spy={spy} pages={pages} overflow="menu" />);
    expect(screen.getAllByRole('tab', { hidden: true }).filter((el) => el.classList.contains('is-folded'))).toHaveLength(3);
    // A folded tab draws no close button in the row: "More" holds it.
    expect(screen.queryByRole('button', { name: 'Close Maps' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'More of Pages' }));
    const menu = screen.getByRole('menu');
    expect(within(menu).getAllByRole('menuitem').map((el) => el.getAttribute('aria-label') ?? el.textContent)).toEqual([
      'Maps',
      'Close Maps',
      'Code',
      'Close Code',
      'News',
      'Close News',
    ]);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Close Code' }));
    expect(spy).toHaveBeenCalledWith('code', 'news');
    expect(screen.getAllByRole('tab', { hidden: true }).map((el) => el.textContent)).not.toContain('Code');
    // Something is still folded, so focus stays on "More", where the reader was.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'More of Pages' }));
  } finally {
    restore();
  }
});

test('closing the last folded tab from "More" puts focus on the row, as the trigger leaves it', async () => {
  const restore = installFoldGeometry();
  try {
    render(<Strip pages={PAGES} overflow="menu" />);
    const folded = screen.getAllByRole('tab', { hidden: true }).filter((el) => el.classList.contains('is-folded'));
    expect(folded.map((el) => el.textContent)).toEqual(['Maps']);
    fireEvent.click(screen.getByRole('button', { name: 'More of Pages' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Close Maps' }));
    await waitFor(() => expect(document.activeElement).toBe(tab('Docs')));
    expect(screen.getAllByRole('tab')).toHaveLength(2);
  } finally {
    restore();
  }
});

test('closing a folded tab from "More" so the rest fit puts focus on the row, as the trigger leaves it', async () => {
  // A wide "Mail" folds itself and "Maps" after it; without "Mail", "Maps" fits and "More" folds away.
  const restore = installFoldGeometry({ Mail: 150, Maps: 60 });
  try {
    render(<Strip pages={PAGES} overflow="menu" />);
    const folded = () =>
      screen.getAllByRole('tab', { hidden: true }).filter((el) => el.classList.contains('is-folded'));
    expect(folded().map((el) => el.textContent)).toEqual(['Mail', 'Maps']);
    fireEvent.click(screen.getByRole('button', { name: 'More of Pages' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Close Mail' }));
    expect(folded()).toHaveLength(0);
    await waitFor(() => expect(document.activeElement).toBe(tab('Docs')));
  } finally {
    restore();
  }
});

/* A close the caller declines, or carries out later (after asking, or after saving). */

const removeTab = (api: { current: StripApi | null }, value: string) =>
  act(() => api.current!.setTabs((was) => was.filter((page) => page.value !== value)));

test('a close carried out later leaves focus on the tab the reader moved to', () => {
  const api = createRef<StripApi>();
  const spy = vi.fn();
  render(<Strip api={api} spy={spy} defer />);
  tab('Mail').focus();
  fireEvent.keyDown(tab('Mail'), { key: 'Delete' });
  expect(spy).toHaveBeenCalledWith('mail', 'maps');
  // The caller asks first; the reader moves on meanwhile.
  fireEvent.keyDown(tab('Mail'), { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(tab('Docs'));
  removeTab(api, 'mail');
  expect(document.activeElement).toBe(tab('Docs'));
});

test('a close carried out later does not pull focus back into the row once the reader has moved to another tab', () => {
  const api = createRef<StripApi>();
  render(<Strip api={api} defer />);
  tab('Mail').focus();
  fireEvent.keyDown(tab('Mail'), { key: 'Delete' });
  fireEvent.keyDown(tab('Mail'), { key: 'ArrowLeft' });
  // The reader then leaves the row for the page.
  act(() => tab('Docs').blur());
  expect(document.activeElement).toBe(document.body);
  removeTab(api, 'mail');
  expect(document.activeElement).toBe(document.body);
});

test('a close carried out later leaves focus on "More" when the reader moved there', () => {
  const restore = installFoldGeometry();
  try {
    const api = createRef<StripApi>();
    const pages = [...PAGES, { value: 'code', label: 'Code' }, { value: 'news', label: 'News' }];
    render(<Strip api={api} pages={pages} overflow="menu" defer />);
    tab('Mail').focus();
    fireEvent.keyDown(tab('Mail'), { key: 'Delete' });
    const more = screen.getByRole('button', { name: 'More of Pages' });
    act(() => more.focus());
    removeTab(api, 'mail');
    expect(screen.getAllByRole('tab', { hidden: true }).map((el) => el.textContent)).not.toContain('Mail');
    expect(document.activeElement).toBe(more);
  } finally {
    restore();
  }
});

test('a close carried out later leaves focus outside the row where the reader put it', () => {
  const api = createRef<StripApi>();
  render(<Strip api={api} defer />);
  tab('Mail').focus();
  fireEvent.keyDown(tab('Mail'), { key: 'Delete' });
  const add = screen.getByRole('button', { name: 'New tab' });
  act(() => add.focus());
  removeTab(api, 'mail');
  expect(document.activeElement).toBe(add);
});

test('a close carried out later still moves focus on when the closed tab held it to the end', () => {
  const api = createRef<StripApi>();
  render(<Strip api={api} defer />);
  tab('Mail').focus();
  fireEvent.keyDown(tab('Mail'), { key: 'Delete' });
  removeTab(api, 'mail');
  expect(document.activeElement).toBe(tab('Maps'));
});

/* Where focus goes when nothing obvious takes it. */

test('closing the last tab puts focus on the first of the row\'s actions', () => {
  render(<Strip pages={[PAGES[0]!]} />);
  tab('Docs').focus();
  fireEvent.keyDown(tab('Docs'), { key: 'Delete' });
  expect(screen.queryAllByRole('tab')).toHaveLength(0);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'New tab' }));
});

test('closing the last tab of a row with no actions leaves focus to the caller', () => {
  render(<Strip pages={[PAGES[0]!]} bare />);
  tab('Docs').focus();
  fireEvent.keyDown(tab('Docs'), { key: 'Delete' });
  expect(screen.queryAllByRole('tab')).toHaveLength(0);
  expect(document.activeElement).toBe(document.body);
});

test('when the tab that would take over closes along with the closed one, focus goes to the row\'s stop', () => {
  const api = createRef<StripApi>();
  render(<Strip api={api} defer />);
  tab('Mail').focus();
  fireEvent.keyDown(tab('Mail'), { key: 'Delete' });
  act(() => api.current!.setTabs((was) => was.filter((page) => page.value === 'docs')));
  expect(document.activeElement).toBe(tab('Docs'));
});

test('the tab that takes over skips a disabled one, after the closed tab and before it', () => {
  const pages = [
    { value: 'docs', label: 'Docs' },
    { value: 'mail', label: 'Mail', disabled: true },
    { value: 'maps', label: 'Maps' },
    { value: 'code', label: 'Code', disabled: true },
  ];
  const spy = vi.fn();
  render(<Strip spy={spy} pages={pages} />);
  fireEvent.click(closer('Docs'));
  expect(spy).toHaveBeenLastCalledWith('docs', 'maps');
  cleanup();
  render(<Strip spy={spy} pages={pages} start="maps" />);
  fireEvent.click(closer('Maps'));
  expect(spy).toHaveBeenLastCalledWith('maps', 'docs');
});

test('a tab to take over that stays folded hands focus to the row\'s stop', async () => {
  // "Maps" is wider than the row, so it stays in "More" once "Mail" closes.
  const restore = installFoldGeometry({ Maps: 300 });
  try {
    const pages = [...PAGES, { value: 'code', label: 'Code' }];
    render(<Strip pages={pages} overflow="menu" />);
    tab('Mail').focus();
    fireEvent.keyDown(tab('Mail'), { key: 'Delete' });
    const maps = screen.getAllByRole('tab', { hidden: true }).find((el) => el.textContent === 'Maps')!;
    expect(maps.classList.contains('is-folded')).toBe(true);
    await waitFor(() => expect(document.activeElement).toBe(tab('Docs')));
  } finally {
    restore();
  }
});
