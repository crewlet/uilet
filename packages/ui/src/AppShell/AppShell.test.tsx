/**
 * The shell's landmarks, its skip link, the frame and its floating sheet, and
 * the drawer.
 */

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { breakpoint, radius, size, themes } from '@crewlethq/tokens';
import { parseHex } from '@crewlethq/tokens/test/palette';
import axe from 'axe-core';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRef, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { channels, installAtWidth, px } from '../../../../apps/ui-tests/src/cascade.js';
import { LayerHost, useModalLayer } from '../Layer/index.js';
import { Popover } from '../Popover/index.js';
import { NavGroup, NavItem, SidebarNav } from '../SidebarNav/index.js';
import { StatusDot } from '../StatusDot/index.js';
import { AppShell, useAppShell, type AppShellRailRowProps } from './index.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/**
 * A media query list the test drives: jsdom has no matchMedia, and the suite's
 * stub never matches, so only this one can cross the breakpoint.
 */
function installMedia(initial: boolean): { set: (matches: boolean) => void; restore: () => void } {
  const listeners = new Set<() => void>();
  let matches = initial;
  const had = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');
  Object.defineProperty(globalThis, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      get matches() {
        return matches;
      },
      media: query,
      onchange: null,
      addEventListener: (_: string, listener: () => void) => void listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => void listeners.delete(listener),
      addListener: (listener: () => void) => void listeners.add(listener),
      removeListener: (listener: () => void) => void listeners.delete(listener),
      dispatchEvent: () => false,
    }),
  });
  return {
    set: (next: boolean) => {
      matches = next;
      act(() => {
        for (const listener of [...listeners]) listener();
      });
    },
    restore: () => {
      if (had) Object.defineProperty(globalThis, 'matchMedia', had);
      else delete (globalThis as Record<string, unknown>).matchMedia;
    },
  };
}

/**
 * A media query list that evaluates its width query for one viewport width,
 * refusing any query it cannot read, and records every layout query asked.
 * The motion preference query answers "no preference" and is not recorded.
 */
function installViewport(width: number, asked: string[]): () => void {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');
  const answer = (query: string): boolean => {
    const feature = /^\((?:(width) ([<>]=?) |(max-width|min-width): )(\d*\.?\d+)px\)$/.exec(query.trim());
    if (!feature) throw new Error(`the viewport stub cannot evaluate "${query}"`);
    const limit = Number(feature[4]);
    switch (feature[2] ?? feature[3]) {
      case '<':
        return width < limit;
      case '<=':
      case 'max-width':
        return width <= limit;
      case '>':
        return width > limit;
      default:
        return width >= limit;
    }
  };
  Object.defineProperty(globalThis, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => {
      const motion = query.trim() === '(prefers-reduced-motion: reduce)';
      if (!motion) asked.push(query);
      return {
        matches: motion ? false : answer(query),
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      };
    },
  });
  return () => {
    if (had) Object.defineProperty(globalThis, 'matchMedia', had);
    else delete (globalThis as Record<string, unknown>).matchMedia;
  };
}

/** The smallest surface that holds the keyboard, on the shared layer stack. */
function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children?: ReactNode }) {
  const { panelRef, veilRef } = useModalLayer({ onClose });
  return (
    <div ref={veilRef} role="presentation">
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        {children}
      </div>
    </div>
  );
}

function Rail({ children }: { children?: ReactNode }) {
  return (
    <AppShell.Rail header={<a href="#/">Crewlet</a>} footer={children}>
      <SidebarNav label="Sections">
        <NavItem href="#/" label="Overview" current />
        <NavGroup label="Company">
          <NavItem href="#/people" label="People" />
        </NavGroup>
      </SidebarNav>
    </AppShell.Rail>
  );
}

function Console({
  navigationKey,
  footer,
  banner,
  fill,
}: {
  navigationKey?: string;
  footer?: ReactNode;
  banner?: ReactNode;
  fill?: boolean | 'flush';
}) {
  return (
    <AppShell
      sidebar={<Rail>{footer}</Rail>}
      topbar={<AppShell.Topbar title="Overview" actions={<button>Search</button>} />}
      navigationKey={navigationKey}
      banner={banner}
      fill={fill}
    >
      <h2>The screen</h2>
      <button>Retry</button>
    </AppShell>
  );
}

function press(key: string, init: Partial<KeyboardEventInit> = {}): boolean {
  return fireEvent.keyDown(document.activeElement ?? document.body, { key, ...init });
}

test('the top bar is the page banner, and it is outside main', () => {
  render(<Console />);
  const banner = screen.getByRole('banner');
  const main = screen.getByRole('main');
  // A header inside main is part of the screen rather than the page's own
  // chrome, and a screen reader offered "banner" would land inside the thing
  // it was trying to skip.
  expect(main.contains(banner)).toBe(false);
  expect(within(banner).getByRole('heading', { level: 1, name: 'Overview' })).toBeDefined();
  expect(screen.getByRole('complementary')).toBeDefined();
});

test('a banner is chrome: it sits under the bar and outside the scroller', () => {
  render(<Console banner={<p>Reconnecting to the engine.</p>} />);
  const banner = screen.getByText('Reconnecting to the engine.');
  const main = screen.getByRole('main');
  // Inside the scroller it would scroll away with the screen, which is the
  // one thing a report about the whole page must not do.
  expect(main.contains(banner)).toBe(false);
  expect(screen.getByRole('banner').compareDocumentPosition(banner) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(banner.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('the skip link is first, and it moves focus into main', () => {
  render(<Console />);
  const skip = screen.getByRole('link', { name: 'Skip to content' });
  const main = screen.getByRole('main');
  expect(skip.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  // Focus is moved, not left to the fragment, which a hash router would read as a
  // route. fireEvent answers false when a listener claimed the press; jsdom
  // performs no fragment navigation, so this is the only way to see it refused.
  expect(fireEvent.click(skip)).toBe(false);
  expect(document.activeElement).toBe(main);
  expect(main.getAttribute('id')).toBe(skip.getAttribute('href')?.slice(1));
});

test('the sections drawer is a modal on the stack: focus goes in, Tab stays, Escape closes it', () => {
  render(<Console />);
  const toggle = screen.getByRole('button', { name: 'Sections' });
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(toggle.getAttribute('aria-haspopup')).toBe('dialog');
  toggle.focus();
  fireEvent.click(toggle);

  // Only while it is open is the rail a dialog; beside a wide layout it is the
  // page's own navigation and must not announce itself as modal.
  const drawer = screen.getByRole('dialog', { name: 'Sections' });
  expect(drawer.tagName).toBe('ASIDE');
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(drawer.getAttribute('id')).toBe(toggle.getAttribute('aria-controls'));

  // It opens on the row for the screen the reader is on.
  const overview = within(drawer).getByRole('link', { name: 'Overview' });
  expect(overview.getAttribute('aria-current')).toBe('page');
  expect(document.activeElement).toBe(overview);

  // Shift+Tab from the first control wraps inside rather than leaving for the
  // page behind the veil.
  within(drawer).getByRole('link', { name: 'Crewlet' }).focus();
  press('Tab', { shiftKey: true });
  expect(drawer.contains(document.activeElement)).toBe(true);

  press('Escape');
  expect(screen.queryByRole('dialog', { name: 'Sections' })).toBeNull();
  expect(document.activeElement).toBe(toggle);
  expect(screen.getByRole('navigation', { name: 'Sections' })).toBeDefined();
});

test('a navigation closes the drawer, and focus comes back to the toggle', () => {
  const view = render(<Console navigationKey="#/" />);
  const toggle = screen.getByRole('button', { name: 'Sections' });
  toggle.focus();
  fireEvent.click(toggle);
  const drawer = screen.getByRole('dialog', { name: 'Sections' });
  within(drawer).getByRole('link', { name: 'People' }).focus();

  // A drawer left open over the screen you have just navigated to is the
  // classic mobile navigation defect.
  view.rerender(<Console navigationKey="#/people" />);
  expect(screen.queryByRole('dialog', { name: 'Sections' })).toBeNull();
  expect(document.activeElement).toBe(toggle);
});

test('the drawer closes on its veil, and a dialog raised over it closes first', () => {
  function WithPanel() {
    const [panel, setPanel] = useState(false);
    return (
      <AppShell
        sidebar={
          <Rail>
            <button onClick={() => setPanel(true)}>Engine</button>
          </Rail>
        }
        topbar={<AppShell.Topbar title="Overview" />}
      >
        {panel ? (
          <Dialog title="Engine" onClose={() => setPanel(false)}>
            <button>Set token</button>
          </Dialog>
        ) : null}
      </AppShell>
    );
  }
  render(<WithPanel />);
  const toggle = screen.getByRole('button', { name: 'Sections' });
  toggle.focus();
  fireEvent.click(toggle);
  const drawer = screen.getByRole('dialog', { name: 'Sections' });

  // A dialog opened from the rail sits above it, and Escape reaches only that.
  const pill = within(drawer).getByRole('button', { name: 'Engine' });
  pill.focus();
  fireEvent.click(pill);
  press('Escape');
  expect(screen.queryByRole('dialog', { name: 'Engine' })).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Sections' })).toBe(drawer);
  expect(document.activeElement).toBe(pill);

  const veil = document.querySelector('.crewlet-app-shell__veil')!;
  fireEvent.pointerDown(veil);
  fireEvent.click(veil);
  expect(screen.queryByRole('dialog', { name: 'Sections' })).toBeNull();
  expect(document.activeElement).toBe(toggle);
});

test('the drawer closes when the layout it belongs to ends', () => {
  const media = installMedia(true);
  try {
    render(<Console />);
    fireEvent.click(screen.getByRole('button', { name: 'Sections' }));
    expect(screen.getByRole('dialog', { name: 'Sections' })).toBeDefined();

    // Still narrow: a change that keeps the layout changes nothing.
    media.set(true);
    expect(screen.getByRole('dialog', { name: 'Sections' })).toBeDefined();

    // Past the breakpoint the rail is the page's column again rather than a
    // modal over it, and a tablet turned to landscape is exactly this.
    media.set(false);
    expect(screen.queryByRole('dialog', { name: 'Sections' })).toBeNull();
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeDefined();
  } finally {
    media.restore();
  }
});

test('an open rail is painted one step above its own veil', () => {
  const { container } = render(<Console />);
  const shell = container.firstElementChild as HTMLElement;
  expect(shell.style.getPropertyValue('--crewlet-app-shell-drawer-z')).toBe('');

  fireEvent.click(screen.getByRole('button', { name: 'Sections' }));
  const veil = document.querySelector<HTMLElement>('.crewlet-app-shell__veil')!;
  // The veil's place comes from the layer stack, by DEPTH, so it is not a
  // constant the stylesheet could hold: a drawer opened over something else
  // sits higher than one opened from the page. The rail reads it and adds one.
  expect(veil.style.zIndex).not.toBe('');
  expect(shell.style.getPropertyValue('--crewlet-app-shell-drawer-z')).toBe(veil.style.zIndex);

  press('Escape');
  expect(shell.style.getPropertyValue('--crewlet-app-shell-drawer-z')).toBe('');
});

test('the shell reports the layout and the scroller to what is inside it', () => {
  const media = installMedia(true);
  function Probe() {
    const { narrow, scroller, drawerOpen, openDrawer, closeDrawer } = useAppShell();
    return (
      <div>
        <p>narrow: {String(narrow)}</p>
        <p>open: {String(drawerOpen)}</p>
        <p>scroller: {scroller?.tagName ?? 'none'}</p>
        <button onClick={openDrawer}>Open the rail</button>
        <button onClick={closeDrawer}>Close the rail</button>
      </div>
    );
  }
  try {
    render(
      <AppShell sidebar={<Rail />} topbar={<AppShell.Topbar title="Overview" />}>
        <Probe />
      </AppShell>,
    );
    expect(screen.getByText('narrow: true')).toBeDefined();
    // The one scroll container, which is what a router restores a position on.
    expect(screen.getByText('scroller: MAIN')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Open the rail' }));
    expect(screen.getByText('open: true')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Close the rail' }));
    expect(screen.getByText('open: false')).toBeDefined();
  } finally {
    media.restore();
  }
});

/**
 * `breakpoint.shell` is the rail, the inset and the sheet's floor added up, so
 * the wide layout holds at exactly that width and the drawer takes over under it.
 */
describe('the shell breakpoint', () => {
  const shell = Number.parseFloat(breakpoint.shell);
  const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'AppShell.css'), 'utf8');

  function Probe() {
    return <p>narrow: {String(useAppShell().narrow)}</p>;
  }

  test('it is the rail, the inset and the sheet the two-pane Inbox needs, added up', () => {
    // The arithmetic is asserted rather than commented, so the rail or the
    // inset moving without the breakpoint fails here instead of shipping a
    // wide layout whose sheet is narrower than the panes it has to hold.
    const INBOX_LIST = 320;
    const INBOX_DETAIL = 460;
    const sheetFloor = INBOX_LIST + INBOX_DETAIL;
    expect(sheetFloor).toBe(780);
    expect(Number.parseFloat(size.shell.rail) + Number.parseFloat(size.shell.inset) + sheetFloor).toBe(shell);
    expect(shell).toBe(1024);
  });

  test('the drawer takes over strictly under it, and not at it', () => {
    const asked: string[] = [];
    for (const [width, narrow] of [
      [shell - 1, true],
      [shell, false],
      [shell + 1, false],
    ] as const) {
      const restore = installViewport(width, asked);
      try {
        render(
          <AppShell sidebar={<Rail />} topbar={<AppShell.Topbar title="Overview" />}>
            <Probe />
          </AppShell>,
        );
        expect(screen.getByText(`narrow: ${String(narrow)}`), `at ${width}px`).toBeDefined();
      } finally {
        cleanup();
        restore();
      }
    }
    // One question, asked the same way every time.
    expect(new Set(asked)).toEqual(new Set([`(width < ${breakpoint.shell})`]));
  });

  test('the stylesheet switches on the question the component asks', () => {
    // The stylesheet draws the layout and the component drives the drawer, so
    // both must change shape at the same pixel.
    const asked: string[] = [];
    const restore = installViewport(shell, asked);
    try {
      render(
        <AppShell sidebar={<Rail />} topbar={<AppShell.Topbar title="Overview" />}>
          <Probe />
        </AppShell>,
      );
    } finally {
      restore();
    }
    const rules = cssRules(css);
    const queries = new Set(rules.map((rule) => rule.at).filter((at) => at.startsWith('@media') && !at.includes('prefers-')));
    // The one other step is the phone's, which only the top bar shell's own bar
    // follows and which the component never asks.
    const phone = `@media (width < ${breakpoint.phone})`;
    expect([...queries]).toEqual([`@media ${asked[0] ?? ''}`, phone]);
    const atPhone = rules.filter((rule) => rule.at === phone);
    expect(atPhone.length).toBeGreaterThan(0);
    expect(atPhone.filter((rule) => !rule.selector.startsWith(".crewlet-app-shell[data-variant='topbar'] "))).toEqual([]);
  });

  test('every component that follows the shell switches with it', () => {
    // Every stylesheet that switches "where the rail becomes a drawer" spells the
    // number, since a media query cannot read a token; `max-width` would switch
    // a pixel before the shell does.
    const source = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const found: string[] = [];
    for (const folder of readdirSync(source, { withFileTypes: true })) {
      if (!folder.isDirectory()) continue;
      for (const file of readdirSync(resolve(source, folder.name)).filter((name) => name.endsWith('.css'))) {
        for (const rule of cssRules(readFileSync(resolve(source, folder.name, file), 'utf8'))) {
          if (rule.at.startsWith('@media') && rule.at.includes(breakpoint.shell)) found.push(`${folder.name}/${file}: ${rule.at}`);
        }
      }
    }
    const strict = `@media (width < ${breakpoint.shell})`;
    expect(found.filter((entry) => !entry.endsWith(`: ${strict}`))).toEqual([]);
    // And the scan found the switches it is about, rather than passing over a
    // tree it could not read.
    const files = new Set(found.map((entry) => entry.split(':')[0]));
    expect([...files].sort()).toEqual([
      'AppShell/AppShell.css',
      'ArtifactBar/ArtifactBar.css',
      'Modal/Modal.css',
      'SearchTrigger/SearchTrigger.css',
      'Toolbar/Toolbar.css',
    ]);
  });
});

/**
 * The frame and the sheet either side of the step, in both palettes, through
 * jsdom's cascade: wide, the sheet is inset, rounded and hairlined on the
 * frame; under the step it is the window.
 */
describe('the frame and the sheet', () => {
  const step = Number.parseFloat(breakpoint.shell);
  const inset = size.shell.inset;

  function parts(container: HTMLElement) {
    const root = container.firstElementChild as HTMLElement;
    const sheet = root.querySelector<HTMLElement>('.crewlet-app-shell__sheet');
    if (!sheet) throw new Error('the shell rendered no sheet');
    return { root, sheet, rail: root.querySelector<HTMLElement>('.crewlet-app-shell__rail') };
  }

  test('wide, the rail stands on the frame and the screen on a sheet floated off it', () => {
    for (const theme of ['dark', 'light'] as const) {
      const uninstall = installAtWidth(step, theme, 'AppShell/AppShell.css');
      try {
        const { container } = render(<Console banner={<p>Reconnecting to the engine.</p>} />);
        const { root, sheet, rail } = parts(container);
        const palette = themes[theme].color;
        const where = (what: string) => `${theme}: ${what}`;
        expect(channels(getComputedStyle(root).backgroundColor), where('the frame')).toEqual(parseHex(palette.surface.frame));
        // CLIPPED, NOT SCROLLABLE: `hidden` is a scroll container a focus or a
        // scrollIntoView past the viewport moved, lifting the whole shell over
        // a band of frame that nothing scrolled back.
        expect(getComputedStyle(root).overflow, where('the root')).toBe('clip');
        expect(channels(getComputedStyle(rail!).backgroundColor), where('the rail')).toEqual(parseHex(palette.surface.frame));
        const drawn = getComputedStyle(sheet);
        expect(channels(drawn.backgroundColor), where('the sheet')).toEqual(parseHex(palette.surface.background));
        expect(channels(drawn.borderTopColor), where('the hairline')).toEqual(parseHex(palette.border.default));
        expect([drawn.borderTopStyle, drawn.borderTopWidth], where('the hairline')).toEqual(['solid', '1px']);
        expect(drawn.borderRadius, where('the corner')).toBe(radius.sheet);
        // Held off the frame on three sides; the rail is the gap on the fourth.
        expect([drawn.marginTop, drawn.marginRight, drawn.marginBottom, drawn.marginLeft], where('the inset')).toEqual([
          inset,
          inset,
          inset,
          '0px',
        ]);
        // It clips what it holds to its corner, which is what lets the bar and
        // the scroller run square to its edges.
        expect(drawn.overflow, where('the clip')).toBe('hidden');
        // The rail draws no edge of its own: the sheet's hairline is the one.
        expect(getComputedStyle(rail!).borderRightStyle, where("the rail's edge")).not.toBe('solid');
        cleanup();
      } finally {
        uninstall();
      }
    }
  });

  test('everything the reader reads is on the one sheet, and the rail is not', () => {
    const { container } = render(<Console banner={<p>Reconnecting to the engine.</p>} />);
    const { sheet, rail } = parts(container);
    // One element rather than a background each part paints, because the
    // corner has to clip all of them and the hairline run round all of them.
    expect(sheet.contains(screen.getByRole('banner'))).toBe(true);
    expect(sheet.contains(screen.getByText('Reconnecting to the engine.'))).toBe(true);
    expect(sheet.contains(screen.getByRole('main'))).toBe(true);
    expect(sheet.contains(rail)).toBe(false);
  });

  test('the bar takes the content inset on both sides, and the scroller gutter at its end', () => {
    /*
     * A page's first line starts under the bar's title and its cards end under
     * the bar's last control: the end inset is the content's plus the gutter.
     */
    for (const [width, expected] of [
      [step - 1, 16],
      [step, 20],
    ] as const) {
      const uninstall = installAtWidth(width, 'light', 'AppShell/AppShell.css');
      try {
        const { container, unmount } = render(<Console />);
        const bar = container.querySelector('.crewlet-app-shell__topbar')!;
        const content = container.querySelector('.crewlet-app-shell__content')!;
        expect(px(content, 'padding-left'), `at ${width}`).toBe(expected);
        expect(px(bar, 'padding-left'), `at ${width}`).toBe(expected);
        expect(px(content, 'padding-right'), `at ${width}`).toBe(expected);
        // jsdom reserves no gutter, so the shell measures 0 and the ends agree.
        expect(px(bar, 'padding-right'), `at ${width}`).toBe(expected);
        unmount();
      } finally {
        uninstall();
      }
    }
  });

  test('the shell measures the scroller gutter for the bar, and it is 0 where nothing is reserved', () => {
    // The bar's end inset is the shell's one inset plus the measured gutter,
    // and the inset is 20px wide and 16px under the step.
    const source = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'AppShell.css'), 'utf8').replace(
      /\/\*[\s\S]*?\*\//g,
      '',
    );
    const bar = /\.crewlet-app-shell__topbar\s*\{[^}]*?padding:\s*([^;]+);/.exec(source)?.[1]?.replace(/\s+/g, ' ');
    expect(bar).toBe('0 calc(var(--crewlet-app-shell-inset) + var(--crewlet-app-shell-gutter, 0px)) 0 var(--crewlet-app-shell-inset)');
    const insets = [...source.matchAll(/--crewlet-app-shell-inset:\s*([^;]+);/g)].map((match) => match[1]);
    expect(insets).toEqual(['var(--spacing-5)', 'var(--spacing-4)']);

    const offset = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
    const client = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
    const scrolls = (element: Element) => element.classList.contains('crewlet-app-shell__main');
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get(this: HTMLElement) {
        return scrolls(this) ? 1194 : 0;
      },
    });
    Object.defineProperty(Element.prototype, 'clientWidth', {
      configurable: true,
      get(this: Element) {
        return scrolls(this) ? 1183 : 0;
      },
    });
    try {
      const { container } = render(<Console />);
      const root = container.firstElementChild as HTMLElement;
      // The figures the audit measured at 1440: an 11px classic scrollbar.
      expect(root.style.getPropertyValue('--crewlet-app-shell-gutter')).toBe('11px');
    } finally {
      if (offset) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', offset);
      if (client) Object.defineProperty(Element.prototype, 'clientWidth', client);
    }
    cleanup();
    // jsdom draws no scrollbar, as a platform with overlay scrollbars does not.
    const { container } = render(<Console />);
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue('--crewlet-app-shell-gutter')).toBe('0px');
  });

  test('a fill screen reads the gutter off the gauge, since its scroller reserves none', () => {
    /*
     * A fill screen's scroller reserves no gutter, so the shell reads it off
     * its gauge, an empty scroller that always draws one; a flush screen has
     * none.
     */
    const offset = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
    const client = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
    const gauged = (element: Element) => element.classList.contains('crewlet-app-shell__gauge-ruler');
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get(this: HTMLElement) {
        return gauged(this) ? 1194 : 0;
      },
    });
    Object.defineProperty(Element.prototype, 'clientWidth', {
      configurable: true,
      get(this: Element) {
        return gauged(this) ? 1183 : 0;
      },
    });
    try {
      const { container, rerender } = render(<Console fill />);
      const root = container.firstElementChild as HTMLElement;
      const gauge = root.querySelector('.crewlet-app-shell__gauge')!;
      expect(gauge.getAttribute('aria-hidden')).toBe('true');
      expect(gauge.querySelector('.crewlet-app-shell__gauge-ruler')).not.toBeNull();
      expect(root.style.getPropertyValue('--crewlet-app-shell-gutter')).toBe('11px');

      rerender(<Console fill="flush" />);
      expect(root.querySelector('.crewlet-app-shell__gauge')).toBeNull();
      expect(root.style.getPropertyValue('--crewlet-app-shell-gutter')).toBe('0px');
    } finally {
      if (offset) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', offset);
      if (client) Object.defineProperty(Element.prototype, 'clientWidth', client);
    }
  });

  test('under the step the sheet is the whole window: no inset, no corner, no hairline', () => {
    for (const theme of ['dark', 'light'] as const) {
      const uninstall = installAtWidth(step - 1, theme, 'AppShell/AppShell.css');
      try {
        const { container } = render(<Console />);
        const drawn = getComputedStyle(parts(container).sheet);
        expect([drawn.marginTop, drawn.marginRight, drawn.marginBottom, drawn.marginLeft], theme).toEqual([
          '0px',
          '0px',
          '0px',
          '0px',
        ]);
        expect(px(parts(container).sheet, 'border-radius'), theme).toBe(0);
        expect(drawn.borderTopWidth, theme).toBe('0px');
        cleanup();
      } finally {
        uninstall();
      }
    }
  });

  test('without a rail the sheet is inset from the frame on its left too, and full bleed under the step', () => {
    const shell = (width: number) => {
      const uninstall = installAtWidth(width, 'dark', 'AppShell/AppShell.css');
      try {
        const { container } = render(
          <AppShell topbar={<AppShell.Topbar title="Sign in" />}>
            <p>screen</p>
          </AppShell>,
        );
        const { root, sheet } = parts(container);
        // One column, so the sheet is not dropped into the rail's empty cell.
        expect(root.classList.contains('crewlet-app-shell--no-rail')).toBe(true);
        const measured = [px(root, 'padding-left') + px(sheet, 'margin-left'), px(sheet, 'margin-right')];
        cleanup();
        return measured;
      } finally {
        uninstall();
      }
    };
    expect(shell(step)).toEqual([Number.parseFloat(inset), Number.parseFloat(inset)]);
    expect(shell(step - 1)).toEqual([0, 0]);
  });

  test('a shell with a rail is not the one-column shape', () => {
    const { container } = render(<Console />);
    expect(parts(container).root.classList.contains('crewlet-app-shell--no-rail')).toBe(false);
  });

  test("the rail's head stands beside the bar: under the inset wide, at the window's top narrow", () => {
    const head = (width: number) => {
      const uninstall = installAtWidth(width, 'dark', 'AppShell/AppShell.css');
      try {
        const { container } = render(<Console />);
        const element = container.querySelector('.crewlet-app-shell__rail-head')!;
        const measured = [px(element, 'padding-top'), px(element, 'min-height')];
        cleanup();
        return measured;
      } finally {
        uninstall();
      }
    };
    const bar = Number.parseFloat(size.shell.topbar);
    // Wide, what the head holds is centred on the line the bar's title is on:
    // the inset above it, then the bar's own height.
    expect(head(step)).toEqual([Number.parseFloat(inset), Number.parseFloat(inset) + bar]);
    expect(head(step - 1)).toEqual([0, bar]);
  });
});

test('the scroller is handed to a ref the application owns', () => {
  const seen: (HTMLElement | null)[] = [];
  render(
    <AppShell topbar={<AppShell.Topbar title="Overview" />} mainId="screen-scroll" mainRef={(el) => void seen.push(el)}>
      <p>screen</p>
    </AppShell>,
  );
  expect(seen.at(-1)).toBe(document.getElementById('screen-scroll'));
});

test('a shell with no rail draws no control for one', () => {
  render(
    <AppShell topbar={<AppShell.Topbar title="Overview" />}>
      <p>screen</p>
    </AppShell>,
  );
  expect(screen.queryByRole('button', { name: 'Sections' })).toBeNull();
  expect(screen.queryByRole('complementary')).toBeNull();
});

/**
 * Every rule in a stylesheet, with the at-rule it sits inside; only an `@` block
 * nests here. Read via `fileURLToPath(import.meta.url)`, which Vite does not
 * rewrite into an asset URL.
 */
function cssRules(css: string): { at: string; selector: string; body: string }[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const found: { at: string; selector: string; body: string }[] = [];
  const at: string[] = [];
  let head = '';
  let index = 0;
  while (index < text.length) {
    const character = text[index];
    if (character === '{') {
      const selector = head.trim();
      head = '';
      index += 1;
      if (selector.startsWith('@')) {
        at.push(selector);
        continue;
      }
      const end = text.indexOf('}', index);
      found.push({ at: at.join(' '), selector, body: text.slice(index, end) });
      index = end + 1;
      continue;
    }
    if (character === '}') {
      at.pop();
      head = '';
      index += 1;
      continue;
    }
    head += character;
    index += 1;
  }
  return found;
}

/** The properties a rule body sets, lower-cased. */
function properties(body: string): Set<string> {
  return new Set(
    body
      .split(';')
      .map((declaration) => declaration.split(':')[0]?.trim().toLowerCase() ?? '')
      .filter((property) => property.length > 0),
  );
}

test('nothing the open rail declares can outrank the layout it is drawn in', () => {
  /*
   * The open rail's attribute selector outranks the narrow block's plain one,
   * so a property it sets would beat the drawer's `position: fixed`. jsdom
   * resolves no imported stylesheet, so the file itself is read.
   */
  const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'AppShell.css'), 'utf8');
  const rules = cssRules(css);
  const open = rules.filter((rule) => rule.at === '' && rule.selector === ".crewlet-app-shell__rail[data-open='true']");
  const narrow = rules.filter((rule) => rule.at === `@media (width < ${breakpoint.shell})` && rule.selector === '.crewlet-app-shell__rail');
  // A reading that found neither rule would pass the assertion below for any
  // stylesheet at all.
  expect(open).toHaveLength(1);
  expect(narrow).toHaveLength(1);
  const narrowProperties = properties(narrow[0]?.body ?? '');
  expect([...properties(open[0]?.body ?? '')].filter((property) => narrowProperties.has(property))).toEqual([]);
});

test('the shell has no accessibility violations, with the drawer open or closed', async () => {
  const view = render(<Console />);
  const closed = await axe.run(view.container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
    resultTypes: ['violations'],
  });
  expect(closed.violations.map((violation) => violation.id)).toEqual([]);

  fireEvent.click(screen.getByRole('button', { name: 'Sections' }));
  const open = await axe.run(view.container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
    resultTypes: ['violations'],
  });
  expect(open.violations.map((violation) => violation.id)).toEqual([]);
});

test('a shell the reader can fold has no accessibility violations in either shape', async () => {
  for (const rail of ['full', 'compact'] as const) {
    const view = render(
      <AppShell
        rail={rail}
        onRailChange={() => {}}
        railFoldKeys={['Mod', '\\']}
        sidebar={<Rail />}
        topbar={<AppShell.Topbar title="Overview" />}
      >
        <h2>The screen</h2>
      </AppShell>,
    );
    // The corner control names what pressing it does and says whether the
    // rail is expanded, for the rail it controls.
    const fold = screen.getByRole('button', { name: rail === 'full' ? 'Collapse the sidebar' : 'Expand the sidebar' });
    expect(fold.getAttribute('aria-expanded')).toBe(String(rail === 'full'));
    expect(fold.getAttribute('aria-controls')).toBe(screen.getByRole('complementary').id);
    const result = await axe.run(view.container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      rules: { 'color-contrast': { enabled: false } },
      resultTypes: ['violations'],
    });
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
    view.unmount();
  }
});

/**
 * The rail's foot: the gutter insets the rail and the row pad insets a row's
 * content, and this file and SidebarNav.css must spend the same two tokens.
 */
describe("the rail's foot", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const css = readFileSync(resolve(here, 'AppShell.css'), 'utf8');
  const nav = readFileSync(resolve(here, '../SidebarNav/SidebarNav.css'), 'utf8');

  /**
   * The body of the rule this selector is in, whether it is alone in the
   * selector list or one name in it: the foot's own row and a control dropped
   * into the foot are ONE rule, which is the point of them.
   */
  function body(sheet: string, selector: string): string {
    const escaped = selector.replace(/[.[\]()^$*+?|\\]/g, '\\$&');
    const rule = new RegExp(`${escaped}(?:\\s*,[^{}]*)?\\s*\\{([^}]*)\\}`).exec(sheet);
    if (!rule) throw new Error(`no rule for ${selector}`);
    return rule[1] ?? '';
  }

  /** The horizontal half of a rule's `padding` shorthand. */
  function inset(sheet: string, selector: string): string {
    const padding = /(?:^|;|\s)padding:\s*([^;]*)/.exec(body(sheet, selector));
    if (!padding) throw new Error(`${selector} sets no padding`);
    // Not inside a calc(): `calc(var(--spacing-2) - 1px) var(--pad)` is two
    // values, and a naive split on whitespace reads it as four.
    const parts = (padding[1] ?? '').trim().split(/\s+(?![^(]*\))/);
    return (parts.length === 1 ? parts[0] : parts[1]) ?? '';
  }

  test('the foot and the nav take the same gutter, and their rows the same pad', () => {
    expect(inset(css, '.crewlet-app-shell__rail-foot')).toBe('var(--size-nav-gutter)');
    expect(inset(nav, '.crewlet-sidebar-nav')).toBe('var(--size-nav-gutter)');
    // The foot's row carries a transparent 1px boundary the nav's does not,
    // and the boundary spends a pixel of the pad, so the mark and the words
    // start where the nav's do. Added to the pad, they stood a pixel right.
    expect(inset(css, '.crewlet-app-shell__rail-row')).toBe('calc(var(--size-nav-row-pad) - 1px)');
    expect(body(css, '.crewlet-app-shell__rail-row')).toContain('border: 1px solid transparent');
    expect(inset(nav, '.crewlet-nav-item__row')).toBe('var(--size-nav-row-pad)');
    expect(body(nav, '.crewlet-nav-item__row')).not.toMatch(/border:\s*1px/);
  });

  test('the account row is the one tall row in the foot, around a medium badge', () => {
    /*
     * The reader's row stands half a spacing step under the large control step,
     * around a medium badge inset 6px from the row's start, so a ring drawn 2px
     * outside the badge stays inside the row.
     */
    const row = body(css, '.crewlet-app-shell__rail-foot .crewlet-account-row');
    expect(row).toContain('--crewlet-account-row-badge: 32px');
    expect(row).toContain('--crewlet-account-row-height: calc(var(--size-control-lg) - var(--spacing-1) / 2)');
    // And no lower: the badge's ring, read off its own rule, must stand at
    // least 1.5px clear of the row's fill. At 40px it stood half a pixel
    // clear, which reads as the ring touching the fill.
    const ring = body(readFileSync(resolve(here, '../Avatar/Avatar.css'), 'utf8'), '.crewlet-avatar--ring-brand');
    const px = (property: string) => Number(new RegExp(`${property}:\\s*([\\d.]+)px`).exec(ring)?.[1]);
    const rowHeight = 44 - 4 / 2;
    expect((rowHeight - (32 + 2 * (px('outline-offset') + px('outline-width')))) / 2).toBeGreaterThanOrEqual(1.5);
    expect(row).toContain('--crewlet-account-row-pad: var(--spacing-1)');
    const who = body(css, '.crewlet-app-shell__rail-foot .crewlet-account-row__who');
    expect(who).toContain('min-height: var(--crewlet-account-row-height)');
    // Half a step above and below the two lines, so the row stands at its
    // height rather than at the lines' (34.78px) plus a whole step each side.
    expect(who).toContain('padding-block: calc(var(--spacing-1) / 2)');
    expect(who).toContain('padding-inline: calc(var(--spacing-1) + var(--spacing-1) / 2) calc(var(--spacing-1) / 2)');
    const tokens = readFileSync(resolve(here, '../../../tokens/dist/css/tokens.css'), 'utf8');
    expect(tokens).toMatch(/--size-control-lg:\s*calc\(44px \* var\(--density, 1\)\)/);
    expect(tokens).toMatch(/--spacing-1:\s*calc\(4px \* var\(--density, 1\)\)/);
    // The badge column is the medium step's own width, and the badge is
    // centred in it, so a smaller badge lands where a medium one would.
    const avatars = readFileSync(resolve(here, '../Avatar/Avatar.css'), 'utf8');
    expect(body(avatars, '.crewlet-avatar--md')).toContain('--crewlet-avatar-size: 32px');
    const avatar = body(css, '.crewlet-app-shell__rail-foot .crewlet-account-row__avatar');
    expect(avatar).toContain('width: var(--crewlet-account-row-badge)');
    expect(avatar).toContain('justify-content: center');
    expect(avatar).toContain('margin-inline-end: var(--spacing-2)');
    // The name takes the nav's word size and both lines the body's leading.
    expect(body(css, '.crewlet-app-shell__rail-foot .crewlet-account-row__name')).toContain(
      'font-size: var(--font-size-compact)',
    );
    const text = body(css, '.crewlet-app-shell__rail-foot .crewlet-account-row__text');
    expect(text).toContain('line-height: var(--font-line-height-body)');
    // Every gap after the name stays small, so the words keep the room the
    // controls leave.
    expect(who).toContain('gap: 0');
    expect(text).not.toContain('margin-inline-end');
    expect(body(css, '.crewlet-app-shell__rail-foot .crewlet-account-row__go')).toContain('display: none');
    expect(body(css, '.crewlet-app-shell__rail-foot .crewlet-account-row__actions')).toContain(
      'gap: calc(var(--spacing-1) / 2)',
    );
    // The controls beside it stand as tall as the row, so their fill meets the
    // row's top and bottom, and keep the small step's width and glyph, so the
    // words keep their column.
    const control = body(css, '.crewlet-app-shell__rail-foot .crewlet-account-row__actions .crewlet-icon-btn');
    expect(control).toContain('height: var(--crewlet-account-row-height)');
    expect(control).not.toMatch(/(?:^|[\s;])width:/);
    expect(body(css, `${CONTROL} > .crewlet-app-shell__rail-row-icon`)).toContain('min-width: 14px');
  });

  /** The rule that draws a control in the foot: this package's own row, and a control dropped in. */
  const CONTROL = '.crewlet-app-shell__rail-row--action:not(.crewlet-app-shell__rail-row--block)';

  test("a foot row's target clears 24px at every density", () => {
    // --size-row-sm carries the 24px target floor at every density.
    const row = body(css, '.crewlet-app-shell__rail-row');
    expect(row).toContain('min-height: var(--size-row-sm)');
    const tokens = readFileSync(resolve(here, '../../../tokens/dist/css/tokens.css'), 'utf8');
    expect(tokens).toMatch(/--size-row-sm:\s*max\(24px,/);
    // And the same rule is what a control dropped into the foot takes, so the
    // floor cannot hold for one row in the foot and not the other.
    expect(body(css, '.crewlet-app-shell__rail-foot > .crewlet-btn')).toBe(row);
    // A CONTROL stands on the nav's own step, which needs no floor: 30px at the
    // tightest density the kit ships is still over the 24px a finger can hit.
    expect(body(css, CONTROL)).toContain('min-height: var(--size-nav-row)');
    expect(tokens).toMatch(/--size-nav-row:\s*calc\(30px \* var\(--density, 1\)\)/);
    const densities = readFileSync(resolve(here, '../../../tokens/dist/css/density.css'), 'utf8');
    const tightest = Math.min(...[...densities.matchAll(/--density:\s*([\d.]+)/g)].map((match) => Number(match[1])));
    expect(30 * tightest).toBeGreaterThanOrEqual(24);
  });

  test('the foot is the compact step, and only the foot', () => {
    // Its rows stand on the small control step, which keeps the 24px floor,
    // on a half-step gap and a one-step inset.
    const foot = body(css, '.crewlet-app-shell__rail-foot');
    expect(foot).toContain('--crewlet-rail-foot-row: var(--size-control-sm)');
    expect(foot).toContain('--crewlet-rail-foot-gap: calc(var(--spacing-1) / 2)');
    expect(foot).toMatch(/(?:^|;|\s)padding:\s*var\(--spacing-1\) var\(--size-nav-gutter\)/);
    const tokens = readFileSync(resolve(here, '../../../tokens/dist/css/tokens.css'), 'utf8');
    expect(tokens).toMatch(/--size-control-sm:\s*max\(24px,/);
    // Every row in the foot takes it: this package's row, a control dropped
    // in, and a navigation's rows.
    const step = body(css, `.crewlet-app-shell__rail-foot > ${CONTROL}`);
    expect(step).toBe(body(css, '.crewlet-app-shell__rail-foot .crewlet-nav-item__row'));
    expect(step).toContain('min-height: var(--crewlet-rail-foot-row)');
    // The account row spends a step around itself and half a step around its
    // two lines, so the foot breathes above and below a slimmer row.
    expect(body(css, '.crewlet-app-shell__rail-foot .crewlet-account-row')).toContain(
      '--crewlet-account-row-pad: var(--spacing-1)',
    );
    expect(body(css, '.crewlet-app-shell__rail-foot .crewlet-account-row__who')).toContain(
      'padding-block: calc(var(--spacing-1) / 2)',
    );
    // The nav above keeps the rail's own 30px step.
    expect(body(nav, '.crewlet-nav-item__row')).toContain('min-height: var(--size-nav-row)');
    expect(body(css, CONTROL)).toContain('min-height: var(--size-nav-row)');
  });

  test('a control dropped into the foot is a row in the rail', () => {
    /*
     * The foot also takes an application's own control as a direct child
     * (`> .crewlet-btn`), drawn as a rail row rather than a toolbar button.
     */
    const row = body(css, '.crewlet-app-shell__rail-foot > .crewlet-btn');
    expect(row).toContain('padding: calc(var(--spacing-2) - 1px) calc(var(--size-nav-row-pad) - 1px)');
    expect(row).toContain('justify-content: flex-start');
    expect(row).toContain('text-align: left');
    // And it is drawn as this package's own control is, by ONE rule naming
    // both, so there is no second idea of what a control in the foot is.
    expect(css).toMatch(
      /\.crewlet-app-shell__rail-row--action:not\(\.crewlet-app-shell__rail-row--block\),\s*\.crewlet-app-shell__rail-foot > \.crewlet-btn\s*\{/,
    );
    // It is claimed as a DIRECT child, so the theme and density controls a foot
    // also holds, which sit in a row of their own, keep their own register.
    expect(css).not.toMatch(/\.crewlet-app-shell__rail-foot \.crewlet-btn\b/);
  });

  test("a control in the foot is a row of the rail's own grammar, as the nav's rows are", () => {
    /*
     * A status row in the foot reads as one more nav row: the same height, type
     * and start for its words as the nav row above it.
     */
    const control = body(css, CONTROL);
    const navRow = body(nav, '.crewlet-nav-item__row');
    for (const declaration of [
      'gap: calc(var(--spacing-2) + var(--spacing-1) / 2)',
      'min-height: var(--size-nav-row)',
      'color: var(--color-text-secondary)',
      'font-size: var(--font-size-compact)',
      'font-weight: var(--font-weight-medium)',
      'letter-spacing: var(--font-letter-spacing-snug)',
      'line-height: var(--font-line-height-tight)',
    ]) {
      expect(control, declaration).toContain(declaration);
      expect(navRow, declaration).toContain(declaration);
    }
    // The block inset is the nav's too, none: the step is the row's height.
    expect(control).toContain('padding-block: 0');
    // The mark takes a nav glyph's width, `sm`, so the words start where the nav's do.
    expect(body(css, `${CONTROL} > .crewlet-app-shell__rail-row-icon`)).toContain('min-width: 14px');
    // The status line the rail only states keeps its caption, and the block its card.
    expect(body(css, '.crewlet-app-shell__rail-row')).toContain('color: var(--color-text-tertiary)');
    expect(body(css, '.crewlet-app-shell__rail-row--block')).toContain('background: var(--color-surface-subtle)');
  });

  test('a row that opens a panel is its trigger: it says so, and it is drawn open while it is', () => {
    function EngineRow() {
      return (
        <Popover
          label="Engine"
          side="top"
          trigger={(_open, toggle) => (
            <AppShell.RailRow
              icon={<StatusDot tone="success" />}
              count={{ value: 5, label: 'alarms', mark: <span data-mark="alarm" />, tone: 'warning' }}
              onClick={toggle}
            >
              Engine serving
            </AppShell.RailRow>
          )}
        >
          <button type="button">Open node</button>
        </Popover>
      );
    }
    render(<Console footer={<EngineRow />} />);
    // NAMED BY ITS WORDS AND ITS COUNT, the count read once, in words.
    const row = screen.getByRole('button', { name: 'Engine serving, 5 alarms' });
    // The panel's attributes reach the row's own button, the panel is anchored
    // to it, and nothing is controlled while nothing is open.
    expect(row.getAttribute('aria-haspopup')).toBe('dialog');
    expect(row.getAttribute('aria-expanded')).toBe('false');
    expect(row.hasAttribute('aria-controls')).toBe(false);
    // The chevron says the row opens something, and it is the row's last mark,
    // outside the line its words share, so it never drops under them.
    const opens = row.querySelector('.crewlet-app-shell__rail-row-opens');
    expect(opens?.getAttribute('aria-hidden')).toBe('true');
    expect(opens?.querySelector('svg')).not.toBeNull();
    expect(row.lastElementChild).toBe(opens);

    row.focus();
    fireEvent.click(row);
    const panel = screen.getByRole('dialog', { name: 'Engine' });
    expect(row.getAttribute('aria-expanded')).toBe('true');
    expect(row.getAttribute('aria-controls')).toBe(panel.id);
    expect(document.activeElement).toBe(within(panel).getByRole('button', { name: 'Open node' }));
    // Escape closes the panel, and only the panel, and hands focus back to the row.
    press('Escape');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(row.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(row);
    // OPEN IS DRAWN FROM THE ATTRIBUTE, as the hover's lift, so the picture and
    // what a screen reader is told cannot come apart.
    const open = /\.crewlet-app-shell__rail-row--action:hover,\s*\.crewlet-app-shell__rail-row--action\[aria-expanded='true'\]\s*\{([^}]*)\}/.exec(
      css,
    )?.[1];
    expect(open).toContain('background: var(--color-surface-hover)');
    expect(open).toContain('color: var(--color-text-primary)');
  });

  test('a row with no panel draws no chevron, and a row is handed to a ref', () => {
    const control = createRef<HTMLElement>();
    const line = createRef<HTMLElement>();
    render(
      <Console
        footer={
          <>
            <AppShell.RailRow ref={control} label="Settings" onClick={() => {}}>
              Settings
            </AppShell.RailRow>
            <AppShell.RailRow ref={line}>engine connected</AppShell.RailRow>
          </>
        }
      />,
    );
    expect(control.current).toBe(screen.getByRole('button', { name: 'Settings' }));
    expect(control.current?.querySelector('.crewlet-app-shell__rail-row-opens')).toBeNull();
    expect(line.current?.tagName).toBe('DIV');
    expect(line.current?.textContent).toBe('engine connected');
  });

  test("a row's count is read once, as the end of its name, and drawn in its tone", () => {
    render(
      <Console
        footer={
          <>
            <AppShell.RailRow
              onClick={() => {}}
              count={{ value: 5, label: 'alarms', mark: <span data-mark="alarm" />, tone: 'warning' }}
            >
              Engine serving
            </AppShell.RailRow>
            <AppShell.RailRow count={{ value: 3, label: 'nodes' }}>Fleet</AppShell.RailRow>
          </>
        }
      />,
    );
    const [warning, quiet] = [...document.querySelectorAll('.crewlet-app-shell__rail-row-count')];
    // DRAWN FOR THE EYE AND HIDDEN FROM ASSISTIVE TECHNOLOGY, because what it
    // says is read in words at the end of the row's label: a bare "5" after a
    // name says nothing about what it counts, and read twice it is noise.
    expect(warning?.getAttribute('aria-hidden')).toBe('true');
    expect(warning?.textContent).toBe('5');
    expect(warning?.querySelector('[data-mark="alarm"]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Engine serving, 5 alarms' })).toBeDefined();
    // At the end of the words' line, before any trailing value, where a nav row draws its count.
    expect(warning?.previousElementSibling?.className).toBe('crewlet-app-shell__rail-row-text');
    // The tone is the figure's and its mark's together, and only a warning count has one.
    expect(warning?.classList.contains('crewlet-app-shell__rail-row-count--warning')).toBe(true);
    expect(quiet?.classList.contains('crewlet-app-shell__rail-row-count--warning')).toBe(false);
    // A row nothing presses has no name to end, and still carries the words for a reader walking the text.
    const statement = quiet?.closest('.crewlet-app-shell__rail-row');
    expect(statement?.tagName).toBe('DIV');
    expect(statement?.querySelector('.crewlet-app-shell__rail-row-label')?.textContent).toBe('Fleet, 3 nodes');
    // The quiet count is a nav count's ink, and the warning one the warning ink.
    const count = body(css, '.crewlet-app-shell__rail-row-count');
    expect(count).toContain('color: var(--color-text-tertiary)');
    expect(count).toContain('font-size: var(--font-size-2xs)');
    expect(count).toContain('font-variant-numeric: tabular-nums');
    expect(body(css, '.crewlet-app-shell__rail-row-count--warning')).toContain(
      'color: var(--color-feedback-warning-ink)',
    );
  });

  test('the type refuses a control state on a row nothing presses', () => {
    /*
     * Each `@ts-expect-error` below is an assertion that `npm run typecheck`
     * runs: a row nothing presses takes no `aria-expanded` and no name.
     */
    // @ts-expect-error a row nothing presses opens nothing
    const opensNothing: AppShellRailRowProps = { children: 'Engine', 'aria-expanded': false };
    // @ts-expect-error nor does it name a panel
    const controlsNothing: AppShellRailRowProps = { children: 'Engine', 'aria-haspopup': 'dialog' };
    // @ts-expect-error nor is it named
    const namedNothing: AppShellRailRowProps = { children: 'Engine', label: 'Engine panel' };
    const trigger: AppShellRailRowProps = {
      children: 'Engine',
      onClick: () => {},
      'aria-expanded': false,
      'aria-haspopup': 'dialog',
    };
    expect([opensNothing, controlsNothing, namedNothing, trigger]).toHaveLength(4);
  });

  test('the transparent boundary spends a pixel of the row rather than adding one', () => {
    /*
     * A button carries a transparent border at every variant so a bordered one
     * and a borderless one stand the same height. Left to add to the step, the
     * status line stood 36px beside a 34px row for a border nobody can see.
     */
    const row = body(css, '.crewlet-app-shell__rail-row');
    expect(row).toContain('border: 1px solid transparent');
    expect(row).toContain('padding: calc(var(--spacing-2) - 1px)');
  });

  test('a foot control keeps its ring inside its own box', () => {
    // The shell's root is clipped at exactly the viewport's height,
    // so an outset ring on the last row in the foot is cut off by the window.
    const ring = body(css, '.crewlet-app-shell__rail-foot > .crewlet-btn:focus-visible');
    expect(ring).toContain('outline-offset: var(--size-focus-ring-inset-offset)');
  });

  test('the rail draws no divider under its head', () => {
    // The bar's line belongs to the bar. A second one across the rail at the
    // same height reads as one rule running the width of the window, with the
    // brand and the screen title above it like a second bar.
    const head = /\.crewlet-app-shell__rail-head\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(head).toContain('min-height: calc(var(--size-shell-inset) + var(--crewlet-app-shell-topbar))');
    // A border PROPERTY, not the word: the head is sized as a border box.
    expect(head).not.toMatch(/(?:^|;|\s)border[\w-]*:/);
    // The foot's rule is the one rule inside the rail, and it stays.
    expect(/\.crewlet-app-shell__rail-foot\s*\{([^}]*)\}/.exec(css)?.[1]).toContain('border-top');
  });

  test('a foot row is a control only when it does something', () => {
    render(
      <AppShell
        sidebar={
          <AppShell.Rail
            footer={
              <>
                <AppShell.RailRow icon={<span data-mark="dot" />}>engine connected</AppShell.RailRow>
                <AppShell.RailRow label="What this node is running" onClick={() => {}}>
                  engine connected
                </AppShell.RailRow>
              </>
            }
          >
            <p>rows</p>
          </AppShell.Rail>
        }
      >
        <p>screen</p>
      </AppShell>,
    );
    /*
     * A row the rail only states is text, not a button. Asserted over the rows
     * rather than by name, since the regression is a button with no name.
     */
    const rows = [...document.querySelectorAll('.crewlet-app-shell__rail-row')];
    expect(rows.map((row) => row.tagName)).toEqual(['DIV', 'BUTTON']);
    expect(screen.getAllByRole('button', { name: 'What this node is running' })).toHaveLength(1);
    // And the mark is decoration, because the words beside it say the same.
    expect(document.querySelector('[data-mark="dot"]')?.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  test("a foot row's words are never cut: they wrap, and the trailing value drops under them", () => {
    /*
     * The words and the value share one wrapping line, so the value moves under
     * the words rather than the words being cut.
     */
    const label = body(css, '.crewlet-app-shell__rail-row-label');
    expect(label).not.toMatch(/text-overflow|white-space:\s*nowrap|overflow:\s*hidden/);
    expect(label).toContain('overflow-wrap: anywhere');
    const line = body(css, '.crewlet-app-shell__rail-row-body');
    expect(line).toContain('flex-wrap: wrap');
    // The words take their own width up to the whole line, which is what
    // breaks the line before the value exactly when the two do not fit, and
    // grow into the rest of it, which is what puts a value that fits at the end.
    const words = body(css, '.crewlet-app-shell__rail-row-text');
    expect(words).toContain('flex: 1 0 auto');
    expect(words).toContain('max-width: 100%');
    // No margin pushing the value to the far side: wrapped, it starts under the words.
    expect(body(css, '.crewlet-app-shell__rail-row-trailing')).not.toContain('margin-left: auto');
    // And a control dropped into the foot keeps the same promise.
    const dropped = body(css, '.crewlet-app-shell__rail-foot > .crewlet-btn > .crewlet-btn__label');
    expect(dropped).not.toMatch(/text-overflow|white-space:\s*nowrap/);
    expect(dropped).toContain('white-space: normal');
  });

  test('a row with a detail is the status block: its words over the detail, then the value', () => {
    render(
      <AppShell
        sidebar={
          <AppShell.Rail
            footer={
              <>
                <AppShell.RailRow
                  icon={<span data-mark="dot" />}
                  detail="3 nodes · config epoch 42"
                  trailing={<span data-value>2 turns in flight</span>}
                  onClick={() => {}}
                >
                  Engine healthy
                </AppShell.RailRow>
                <AppShell.RailRow label="Settings" onClick={() => {}}>
                  Settings
                </AppShell.RailRow>
              </>
            }
          >
            <p>rows</p>
          </AppShell.Rail>
        }
      >
        <p>screen</p>
      </AppShell>,
    );
    const [status, settings] = [...document.querySelectorAll('.crewlet-app-shell__rail-row')];
    expect(status!.classList.contains('crewlet-app-shell__rail-row--block')).toBe(true);
    // Only the row that was given one: a row without a detail keeps the row shape.
    expect(settings!.classList.contains('crewlet-app-shell__rail-row--block')).toBe(false);
    expect(settings!.querySelector('.crewlet-app-shell__rail-row-detail')).toBeNull();
    // Title over detail, in one column, and the value after that column.
    const text = status!.querySelector('.crewlet-app-shell__rail-row-text')!;
    expect([...text.children].map((child) => child.className)).toEqual([
      'crewlet-app-shell__rail-row-label',
      'crewlet-app-shell__rail-row-detail',
    ]);
    expect(text.nextElementSibling?.className).toBe('crewlet-app-shell__rail-row-trailing');
    // With no label of its own, the control is named by everything it says.
    expect(screen.getByRole('button', { name: 'Engine healthy 3 nodes · config epoch 42 2 turns in flight' })).toBe(status);
    // The block's shape is the design's: the card rung inside the plain hairline,
    // the words in the primary ink over a detail in the quiet one.
    const block = body(css, '.crewlet-app-shell__rail-row--block');
    expect(block).toContain('background: var(--color-surface-subtle)');
    expect(block).toContain('border-color: var(--color-border-default)');
    expect(body(css, '.crewlet-app-shell__rail-row--block .crewlet-app-shell__rail-row-label')).toContain(
      'color: var(--color-text-primary)',
    );
    // The detail's OWN rule, not the one it shares with the words for wrapping.
    expect(/(?<!,)\n\.crewlet-app-shell__rail-row-detail\s*\{([^}]*)\}/.exec(css)?.[1]).toContain(
      'color: var(--color-text-tertiary)',
    );
  });

  test('a panel opened from the open drawer is drawn above the drawer', () => {
    /*
     * Below the breakpoint the engine's row is in the drawer, so its panel must
     * draw above the drawer it is opened from.
     */
    const media = installMedia(true);
    try {
      const { container } = render(
        <LayerHost>
          <Console
            footer={
              <Popover
                label="Engine"
                side="top"
                trigger={(_open, toggle) => <AppShell.RailRow onClick={toggle}>Engine serving</AppShell.RailRow>}
              >
                <p>The engine</p>
              </Popover>
            }
          />
        </LayerHost>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Sections' }));
      fireEvent.click(screen.getByRole('button', { name: 'Engine serving' }));
      const panel = screen.getByRole('dialog', { name: 'Engine' });
      const shell = container.querySelector<HTMLElement>('.crewlet-app-shell')!;
      const host = container.querySelector<HTMLElement>('.crewlet-layer-host')!;
      expect(host.contains(panel)).toBe(true);
      // Its own step is the rail's at the least ...
      const rail = Number(shell.style.getPropertyValue('--crewlet-app-shell-drawer-z')) + 1;
      expect(Number(panel.style.zIndex)).toBeGreaterThanOrEqual(rail);
      // ... nothing it is drawn inside holds it under that step ...
      const layer = readFileSync(resolve(here, '../Layer/Layer.css'), 'utf8');
      expect(/\.crewlet-layer-host\s*\{([^}]*)\}/.exec(layer)?.[1]).not.toMatch(/z-index|isolation/);
      // ... and the host follows the shell, which is what puts a surface at
      // the rail's own step above the rail.
      expect(shell.compareDocumentPosition(host) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    } finally {
      media.restore();
    }
  });

  test('a row that opens a panel has no accessibility violations, closed or open', async () => {
    const view = render(
      <Console
        footer={
          <Popover
            label="Engine"
            side="top"
            trigger={(_open, toggle) => (
              <AppShell.RailRow
                icon={<StatusDot tone="success" />}
                count={{ value: 1, label: 'alarm', tone: 'warning' }}
                onClick={toggle}
              >
                Engine serving
              </AppShell.RailRow>
            )}
          >
            <p>1 alarm</p>
          </Popover>
        }
      />,
    );
    const run = () =>
      axe.run(document.body, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
        rules: { 'color-contrast': { enabled: false } },
        resultTypes: ['violations'],
      });
    expect((await run()).violations.map((violation) => violation.id)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Engine serving, 1 alarm' }));
    expect(screen.getByRole('dialog', { name: 'Engine' })).toBeDefined();
    expect((await run()).violations.map((violation) => violation.id)).toEqual([]);
    view.unmount();
  });

  test('a foot row that presses has no accessibility violations', async () => {
    const view = render(
      <AppShell
        sidebar={
          <AppShell.Rail
            footer={
              <AppShell.RailRow label="What this node is running" onClick={() => {}} trailing={<span>2 in flight</span>}>
                engine connected
              </AppShell.RailRow>
            }
          >
            <p>rows</p>
          </AppShell.Rail>
        }
      >
        <p>screen</p>
      </AppShell>,
    );
    const result = await axe.run(view.container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      rules: { 'color-contrast': { enabled: false } },
      resultTypes: ['violations'],
    });
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
  });
});

describe('the rail head, its field and the scroller', () => {
  const sheet = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'AppShell.css'), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );
  const rule = (selector: string) => {
    const at = sheet.indexOf(`${selector} {`);
    return at < 0 ? '' : sheet.slice(at, sheet.indexOf('}', at)).replace(/\s+/g, ' ');
  };

  // THE FIELD IS THE RAIL'S OWN SLOT, first in its scrolling middle: an
  // application handed the field over and needs no wrapper or inset of its own.
  test('the rail draws its field first in its middle, in a slot of its own', () => {
    const { container } = render(
      <AppShell
        sidebar={
          <AppShell.Rail header={<a href="#/">Acme</a>} search={<button type="button">Ask or jump to</button>}>
            <nav aria-label="Navigation" />
          </AppShell.Rail>
        }
      >
        content
      </AppShell>,
    );
    const body = container.querySelector('.crewlet-app-shell__rail-body')!;
    const slot = body.firstElementChild!;
    expect(slot.classList.contains('crewlet-app-shell__rail-search')).toBe(true);
    expect(slot.textContent).toBe('Ask or jump to');
    expect(body.querySelector('nav')?.previousElementSibling).toBe(slot);
  });

  // THE HEAD'S STATUS stands after the name, in a slot of its own, so the
  // name takes what the status leaves and truncates there.
  test('the rail draws its status at the end of the head, after the name', () => {
    const { container } = render(
      <AppShell
        sidebar={
          <AppShell.Rail
            header={<a href="#/">Acme</a>}
            status={
              <AppShell.RailStatus icon={<StatusDot tone="success" />} onClick={() => {}}>
                Engine healthy
              </AppShell.RailStatus>
            }
          >
            <nav aria-label="Navigation" />
          </AppShell.Rail>
        }
      >
        content
      </AppShell>,
    );
    const head = container.querySelector('.crewlet-app-shell__rail-head')!;
    expect(head.firstElementChild?.textContent).toBe('Acme');
    expect(head.lastElementChild?.classList.contains('crewlet-app-shell__rail-status')).toBe(true);
    expect(within(head as HTMLElement).getByRole('button', { name: 'Engine healthy' })).toBeTruthy();
  });

  test('a rail with no status draws no slot', () => {
    const { container } = render(
      <AppShell sidebar={<AppShell.Rail header={<a href="#/">Acme</a>}>rows</AppShell.Rail>}>content</AppShell>,
    );
    expect(container.querySelector('.crewlet-app-shell__rail-status')).toBeNull();
  });

  // ITS WORDS ARE ITS NAME AND ITS TITLE, never drawn; the count is drawn as
  // a figure and read once, in words; and it is the trigger of what it opens.
  test('a status that opens a panel is its trigger, named by its words and its count', () => {
    render(
      <Popover
        label="Engine"
        side="bottom"
        trigger={(_open, toggle) => (
          <AppShell.RailStatus
            icon={<StatusDot tone="success" />}
            count={{ value: 1, label: 'alarm', mark: <span data-mark="alarm" />, tone: 'warning' }}
            onClick={toggle}
          >
            Engine serving
          </AppShell.RailStatus>
        )}
      >
        <button type="button">Open node</button>
      </Popover>,
    );
    const status = screen.getByRole('button', { name: 'Engine serving, 1 alarm' });
    expect(status.getAttribute('title')).toBe('Engine serving, 1 alarm');
    expect(status.getAttribute('aria-haspopup')).toBe('dialog');
    expect(status.getAttribute('aria-expanded')).toBe('false');
    // No word is drawn: the figure is the one text, hidden where it is drawn.
    expect(status.textContent).toBe('1');
    const figure = status.querySelector('.crewlet-app-shell__rail-row-count--warning')!;
    expect(figure.getAttribute('aria-hidden')).toBe('true');
    fireEvent.click(status);
    expect(status.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: 'Open node' })).toBeTruthy();
  });

  test('a status nothing presses is a statement: no control, its words still said', () => {
    const { container } = render(
      <AppShell.RailStatus icon={<StatusDot tone="danger" />}>Access refused</AppShell.RailStatus>,
    );
    const status = container.querySelector('.crewlet-app-shell__rail-status-mark')!;
    expect(status.tagName).toBe('SPAN');
    expect(status.getAttribute('title')).toBe('Access refused');
    expect(screen.getByText('Access refused')).toBeTruthy();
    expect(container.querySelector('button, [tabindex]')).toBeNull();
  });

  // A LABEL NAMES WHAT A PRESS DOES where the state is not that.
  test("a status's label replaces its name and its title", () => {
    render(
      <AppShell.RailStatus icon={<StatusDot tone="danger" />} label="Engine signed out. Sign in" onClick={() => {}}>
        Engine signed out
      </AppShell.RailStatus>,
    );
    const status = screen.getByRole('button', { name: 'Engine signed out. Sign in' });
    expect(status.getAttribute('title')).toBe('Engine signed out. Sign in');
  });

  // THE NAME TRUNCATES AT ONE PLACE: the slot reserves a dot and a two-figure count
  // whatever the count says, the status is a 24px target each way, and its
  // ring is drawn inside its own box.
  test('the status reserves its width, keeps the 24px target and draws its ring inside', () => {
    const slot = rule('.crewlet-app-shell__rail-status');
    expect(slot).toContain('flex: none;');
    expect(slot).toContain('min-width: calc(var(--size-target-min) * 2 + var(--spacing-1));');
    // And a lockup beside it gives up its end inset to the head's gap.
    expect(rule('.crewlet-app-shell__rail-head:has(> .crewlet-app-shell__rail-status) > .crewlet-brand')).toContain(
      'padding-inline-end: 0;',
    );
    expect(slot).toContain('margin-inline-end: var(--size-nav-gutter);');
    const mark = rule('.crewlet-app-shell__rail-status-mark');
    expect(mark).toContain('min-width: var(--size-target-min);');
    expect(mark).toContain('min-height: var(--size-target-min);');
    expect(rule('.crewlet-app-shell__rail-status-mark--action:focus-visible')).toContain(
      'outline-offset: var(--size-focus-ring-inset-offset);',
    );
  });

  test('a head with its status carries no accessibility violation', async () => {
    const { container } = render(
      <AppShell
        sidebar={
          <AppShell.Rail
            header={<a href="#/">Acme</a>}
            status={
              <AppShell.RailStatus
                icon={<StatusDot tone="success" />}
                count={{ value: 2, label: 'alarms', tone: 'warning' }}
                aria-haspopup="dialog"
                aria-expanded={false}
                onClick={() => {}}
              >
                Engine serving
              </AppShell.RailStatus>
            }
          >
            <nav aria-label="Navigation" />
          </AppShell.Rail>
        }
      >
        content
      </AppShell>,
    );
    const result = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      rules: { 'color-contrast': { enabled: false } },
      resultTypes: ['violations'],
    });
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
  });

  test('a rail with no field draws no slot', () => {
    const { container } = render(<AppShell sidebar={<AppShell.Rail>rows</AppShell.Rail>}>content</AppShell>);
    expect(container.querySelector('.crewlet-app-shell__rail-search')).toBeNull();
  });

  // The field's glyph stands on the nav's glyph column and its shortcut where a
  // row's words end; the head's first child takes the head's width.
  test("the field stands on the nav's content columns, and the head's first child takes its width", () => {
    const search = rule('.crewlet-app-shell__rail-search');
    // THE FIELD IS A ROW'S WIDTH: its pad is a row's pad less its own edge,
    // so the slot's inset comes to the gutter and the field's edges are a
    // row's highlight edges.
    expect(search).toContain('--crewlet-rail-field-pad: calc(var(--size-nav-row-pad) - 1px);');
    expect(search).toContain(
      'padding: 0 calc(var(--size-nav-gutter) + var(--size-nav-row-pad) - var(--crewlet-rail-field-pad) - 1px);',
    );
    expect(search).not.toMatch(/padding-(bottom|block)/);
    const head = rule('.crewlet-app-shell__rail-head > :first-child');
    expect(head).toContain('flex: 1 1 auto;');
    expect(head).toContain('min-width: 0;');
  });

  // The full rail's middle reserves its scrollbar's gutter at every height and
  // the field and the nav give it back at their end, so scrolling moves nothing.
  // The compact column reserves nothing: its tiles are centred.
  test("the full rail's middle reserves its scrollbar, and the field and the nav give it back at their end", () => {
    const middle = rule('.crewlet-app-shell__rail-body');
    expect(middle).toContain('overflow-y: auto;');
    expect(middle).toContain('scrollbar-gutter: stable;');
    expect(middle).toContain(
      '--crewlet-rail-body-end: max(0px, calc(var(--size-nav-gutter) - var(--crewlet-rail-scrollbar, 0px)));',
    );
    // The field's start is unchanged; its end is the gutter less the bar.
    expect(rule('.crewlet-app-shell__rail-search')).toMatch(
      /padding-inline-end: calc\(\s*var\(--crewlet-rail-body-end\) \+ var\(--size-nav-row-pad\) - var\(--crewlet-rail-field-pad\) - 1px\s*\);/,
    );
    expect(rule('.crewlet-app-shell__rail-body .crewlet-sidebar-nav')).toContain(
      'padding-inline-end: var(--crewlet-rail-body-end);',
    );
    // The compact middle's own rule, not its Firefox bar inside `@supports`.
    const compact = (
      /\n\.crewlet-app-shell\[data-rail='compact'\] \.crewlet-app-shell__rail-body \{([^}]*)\}/.exec(sheet)?.[1] ?? ''
    ).replace(/\s+/g, ' ');
    expect(compact).toContain('scrollbar-gutter: auto;');
    expect(compact).toContain('--crewlet-rail-body-end: var(--size-nav-gutter);');
  });

  // CSS cannot read a scrollbar's width, so the rail measures its middle (border
  // box less client box); the screen's gutter is 0 beside a flush screen.
  test("the rail measures its middle's scrollbar and hands it to the stylesheet", () => {
    const offset = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
    const client = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
    const middle = (element: Element) => element.classList.contains('crewlet-app-shell__rail-body');
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get(this: HTMLElement) {
        return middle(this) ? 236 : 0;
      },
    });
    Object.defineProperty(Element.prototype, 'clientWidth', {
      configurable: true,
      get(this: Element) {
        return middle(this) ? 230 : 0;
      },
    });
    try {
      for (const fill of [false, 'flush'] as const) {
        const { container } = render(<Console fill={fill} />);
        const body = container.querySelector<HTMLElement>('.crewlet-app-shell__rail-body')!;
        expect(body.style.getPropertyValue('--crewlet-rail-scrollbar'), String(fill)).toBe('6px');
        cleanup();
      }
    } finally {
      if (offset) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', offset);
      if (client) Object.defineProperty(Element.prototype, 'clientWidth', client);
    }
    // jsdom draws no scrollbar, as a platform with overlay scrollbars does not.
    const { container } = render(<Console />);
    const body = container.querySelector<HTMLElement>('.crewlet-app-shell__rail-body')!;
    expect(body.style.getPropertyValue('--crewlet-rail-scrollbar')).toBe('0px');
  });

  // The scroller is a size container. A fill screen's scroller reserves no
  // gutter: its column pads its end by the inset and the gutter instead, and a
  // pane can reach past that pad to the sheet's edge.
  test('the scroller is a size container, and a fill screen pads by the gutter rather than reserving it', () => {
    const main = rule('.crewlet-app-shell__main');
    expect(main).toContain('scrollbar-gutter: stable;');
    expect(main).toContain('container-type: size;');
    expect(rule('.crewlet-app-shell--fill .crewlet-app-shell__main')).toContain('scrollbar-gutter: auto;');
    const column = rule('.crewlet-app-shell--fill .crewlet-app-shell__content');
    expect(column).toContain(
      '--crewlet-app-shell-bleed-end: calc(var(--crewlet-app-shell-inset) + var(--crewlet-app-shell-gutter, 0px));',
    );
    expect(column).toContain('padding-right: var(--crewlet-app-shell-bleed-end);');
    expect(column).toContain('max-width: none;');
    expect(rule('.crewlet-app-shell--fill-flush .crewlet-app-shell__content')).toContain(
      '--crewlet-app-shell-bleed-end: 0px;',
    );
    // THE RULER HAS A HEIGHT, inside a clipped row of none: a scroller of no
    // height draws no scrollbar in Firefox, and measured 0 there.
    expect(rule('.crewlet-app-shell__gauge')).toContain('height: 0;');
    expect(rule('.crewlet-app-shell__gauge')).toContain('overflow: hidden;');
    expect(rule('.crewlet-app-shell__gauge-ruler')).toContain('height: var(--size-target-min);');
    expect(rule('.crewlet-app-shell__gauge-ruler')).toContain('overflow-y: scroll;');
  });
});

test("the fill screen's gauge reserves its gutter as the screen's scroller does", () => {
  // An empty overflow: scroll box draws no bar where scrollbars hide or
  // overlay, so the gauge read 0 while the scroller's scrollbar-gutter kept
  // 6px, and a fill screen's bar ended 6px off a scrolling screen's.
  const sheet = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'AppShell.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = (selector: string) => new RegExp(`${selector.replace(/[.]/g, '\\.')}\\s*\\{([^}]*)\\}`).exec(sheet)?.[1] ?? '';
  expect(rule('.crewlet-app-shell__main')).toMatch(/scrollbar-gutter:\s*stable/);
  expect(rule('.crewlet-app-shell__gauge-ruler')).toMatch(/scrollbar-gutter:\s*stable/);
});

describe('the organization console', () => {
  const console_ = (variant?: 'admin') => (
    <AppShell
      variant={variant}
      sidebar={
        <AppShell.Rail header={<span>Northwind</span>}>
          <SidebarNav label="Organization" emphasis="weight">
            <NavItem label="Companies" href="/companies" current />
          </SidebarNav>
        </AppShell.Rail>
      }
      topbar={<AppShell.Topbar narrowOnly title="Northwind" />}
    >
      <p>Screen</p>
    </AppShell>
  );

  test('the admin rail stands in a scope pinned to the dark palette, and the default rail in none', () => {
    const { container, unmount } = render(console_('admin'));
    const shell = container.querySelector('.crewlet-app-shell')!;
    expect(shell.getAttribute('data-variant')).toBe('admin');
    const rail = container.querySelector('.crewlet-app-shell__rail')!;
    const scope = rail.querySelector('.crewlet-brand-scope')!;
    expect(scope.getAttribute('data-mode')).toBe('dark');
    // The whole rail is inside it, and it still holds the page's navigation landmark.
    expect(scope.contains(screen.getByRole('navigation', { name: 'Organization' }))).toBe(true);
    // The tokens' scope by its own two classes: the layer is the scope's child and the rail's ground.
    const ground = scope.querySelector(':scope > .crewlet-brand-scope__layer')!;
    expect(ground.classList.contains('crewlet-app-shell__rail-ground')).toBe(true);
    // The page is outside the scope, so it keeps the reader's own mode.
    expect(scope.contains(screen.getByRole('main'))).toBe(false);
    unmount();

    const plain = render(console_());
    expect(plain.container.querySelector('.crewlet-app-shell')!.hasAttribute('data-variant')).toBe(false);
    expect(plain.container.querySelector('.crewlet-brand-scope')).toBeNull();
  });

  test('the page is flush to the window: no inset, corner or hairline round the sheet', () => {
    const step = parseInt(breakpoint.shell, 10);
    for (const theme of ['light', 'dark'] as const) {
      const uninstall = installAtWidth(step, theme, 'AppShell/AppShell.css');
      try {
        const { container, unmount } = render(console_('admin'));
        const sheet = container.querySelector('.crewlet-app-shell__sheet')!;
        expect(px(sheet, 'margin-right'), theme).toBe(0);
        expect(px(sheet, 'margin-top'), theme).toBe(0);
        expect(px(sheet, 'border-top-width'), theme).toBe(0);
        expect(px(sheet, 'border-top-left-radius'), theme).toBe(0);
        // The page starts at the generous inset a settings list is read at.
        expect(px(container.querySelector('.crewlet-app-shell__content')!, 'padding-left'), theme).toBe(40);
        unmount();
      } finally {
        uninstall();
      }
    }
  });

  test('the rail is on the dark frame on a light page and on a dark one', () => {
    // The ground reads the frame token, which the scope pinned round it re-declares at its dark value.
    const sheet = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'AppShell.css'), 'utf8');
    const ground = /\n\.crewlet-app-shell__rail-ground \{([^}]*)\}/.exec(sheet)?.[1] ?? '';
    expect(ground).toMatch(/background:\s*var\(--color-surface-frame\)/);
    expect(ground).toMatch(/color-scheme:\s*dark/);

    const scopeSheet = readFileSync(
      resolve(dirname(fileURLToPath(import.meta.url)), '../../../tokens/dist/css/brand-scope.css'),
      'utf8',
    );
    // The pinned scope restates the dark palette's own values, which the layer's tokens fall back to.
    const pinned = /\n\.crewlet-brand-scope\[data-mode="dark"\] \{([^}]*)\}/.exec(scopeSheet)?.[1] ?? '';
    const declared = (name: string) => new RegExp(`${name}:\\s*([^;]+);`).exec(pinned)?.[1]?.trim();
    expect(declared('--crewlet-theme-color-surface-frame')).toBe(themes.dark.color.surface.frame);
    expect(declared('--crewlet-theme-color-text-primary')).toBe(themes.dark.color.text.primary);
    expect(scopeSheet).toMatch(/--color-surface-frame:\s*var\(--crewlet-brand-ground, var\(--crewlet-theme-color-surface-frame\)\)/);
    expect(themes.light.color.surface.frame).not.toBe(themes.dark.color.surface.frame);

    // And on either page the ground paints whatever that token resolves to.
    for (const theme of ['light', 'dark'] as const) {
      const uninstall = installAtWidth(parseInt(breakpoint.shell, 10), theme, 'AppShell/AppShell.css');
      try {
        const { container, unmount } = render(console_('admin'));
        const drawn = container.querySelector('.crewlet-app-shell__rail-ground')!;
        expect(channels(getComputedStyle(drawn).backgroundColor), theme).toEqual(parseHex(themes[theme].color.surface.frame));
        expect(getComputedStyle(container.querySelector('.crewlet-app-shell__rail-scope')!).display, theme).toBe('contents');
        unmount();
      } finally {
        uninstall();
      }
    }
  });

  test('a foldable admin rail keeps its fold control inside the scope, centred on the head', () => {
    const uninstall = installAtWidth(parseInt(breakpoint.shell, 10), 'light', 'AppShell/AppShell.css');
    try {
      const { container } = render(
        <AppShell
          variant="admin"
          onRailChange={() => {}}
          sidebar={
            <AppShell.Rail header={<span>Northwind</span>}>
              <SidebarNav label="Organization">
                <NavItem label="Companies" href="/companies" current />
              </SidebarNav>
            </AppShell.Rail>
          }
        >
          <p>Screen</p>
        </AppShell>,
      );
      const fold = container.querySelector('.crewlet-app-shell__fold')!;
      expect(fold.closest('.crewlet-brand-scope')?.getAttribute('data-mode')).toBe('dark');
      // No inset stands over the admin head, so the control centres on the bar's height alone.
      const bar = parseInt(size.shell.topbar, 10);
      const target = parseInt(size.targetMin, 10);
      expect(px(fold, 'top')).toBe((bar - target) / 2);
      expect(px(container.querySelector('.crewlet-app-shell__rail-head')!, 'padding-top')).toBe(0);
      // The control lifts while the rail is pointed at, wherever in the rail it stands.
      const sheet = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'AppShell.css'), 'utf8');
      expect(sheet).toMatch(/\.crewlet-app-shell__rail:hover \.crewlet-app-shell__fold > \.crewlet-icon-btn:not\(:hover\)/);
    } finally {
      uninstall();
    }
  });

  test('a narrow-only bar is drawn under the shell breakpoint and not at it', () => {
    const step = parseInt(breakpoint.shell, 10);
    for (const [width, drawn] of [
      [step - 1, true],
      [step, false],
    ] as const) {
      const uninstall = installAtWidth(width, 'light', 'AppShell/AppShell.css');
      try {
        const { container, unmount } = render(console_('admin'));
        const bar = container.querySelector('.crewlet-app-shell__topbar')!;
        expect(bar.classList.contains('crewlet-app-shell__topbar--narrow-only')).toBe(true);
        expect(getComputedStyle(bar).display === 'none', `at ${width}`).toBe(!drawn);
        unmount();
      } finally {
        uninstall();
      }
    }
  });

  test('a bar that is not narrow-only is drawn at every width', () => {
    const uninstall = installAtWidth(parseInt(breakpoint.shell, 10), 'light', 'AppShell/AppShell.css');
    try {
      const { container } = render(
        <AppShell topbar={<AppShell.Topbar title="Home" />}>
          <p>Screen</p>
        </AppShell>,
      );
      expect(getComputedStyle(container.querySelector('.crewlet-app-shell__topbar')!).display).toBe('flex');
    } finally {
      uninstall();
    }
  });

  test('the admin shell carries no accessibility violation', async () => {
    const { container } = render(console_('admin'));
    const results = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
});
