/**
 * The top bar shell (`variant="topbar"`): its landmarks and the order Tab
 * reaches them in, the skip link, no rail and one ground, the strip, the
 * docked foot and the room the page keeps for it, the bar under the shell and
 * phone steps through jsdom's cascade, the reader's face, and the default
 * shell's markup, which none of it changes.
 */

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { breakpoint } from '@crewlethq/tokens';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { channels, installAtWidth, px, themeColour } from '../../../../apps/ui-tests/src/cascade.js';
import { Avatar } from '../Avatar/index.js';
import { BrandLockup } from '../BrandLockup/index.js';
import { Skyline, type SkylineItem } from '../Skyline/index.js';
import { StatChip } from '../StatChip/index.js';
import { AppShell, AccountButton } from './index.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const here = dirname(fileURLToPath(import.meta.url));
/** The stylesheet with its comments blanked, so prose about a rule is never read as the rule. */
const code = readFileSync(resolve(here, 'AppShell.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, (comment) =>
  comment.replace(/[^\n]/g, ' '),
);

/** The declarations of the first rule whose selector list holds `selector`. */
function rule(selector: string): string {
  for (const [, list = '', body = ''] of code.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (list.split(',').map((member) => member.trim().replace(/\s+/g, ' ')).includes(selector)) return body;
  }
  throw new Error(`AppShell.css has no rule for ${selector}`);
}

/*
 * Token names are spelled without their leading dashes and prefixed at use:
 * the package's variable check reads a quoted `--name` in a .tsx file as a
 * declaration, and a component may declare only `--crewlet-*` names.
 */
const token = (name: string) => `--${name}`;

const places: SkylineItem[] = [
  { id: 'alder', label: 'Alder Works', value: 12, live: 3 },
  { id: 'birch', label: 'Birch Studio', value: 4, live: 0, attention: true },
];

const mark = (
  <svg viewBox="0 0 24 24">
    <rect width="24" height="24" />
  </svg>
);

/** Towers alone: jsdom draws no container query, so `auto` would hold both forms and two stops. */
function Bar() {
  return (
    <AppShell.Topbar
      brand={<BrandLockup name="Crewlet" href="#/" mark={mark} />}
      place={<a href="#/companies">Companies</a>}
      nav={<Skyline label="Your companies" items={places} currentId="alder" layout="towers" />}
      actions={
        <>
          <StatChip count={3} label="working" dot="live" pressed={false} />
          <StatChip count={2} label="need you" dot="brand" tone="attention" pressed={false} />
          <StatChip count="$12.40" label="this month" href="#/money" />
        </>
      }
      account={
        <AppShell.AccountButton
          avatar={<Avatar name="Robin Vale" size="md" />}
          label="Robin Vale, your account"
          count={2}
          countLabel="2 things to check"
          href="#/you"
        />
      }
    />
  );
}

function TopShell({ foot, strip, sidebar }: { foot?: ReactNode; strip?: ReactNode; sidebar?: ReactNode }) {
  return (
    <AppShell variant="topbar" topbar={<Bar />} banner={strip} foot={foot} footLabel="Ask" sidebar={sidebar}>
      <h1>Companies</h1>
      <button>Start a company</button>
    </AppShell>
  );
}

const ask = <input aria-label="Ask anything" />;

describe('the top bar shell', () => {
  test('the bar is the banner, the page is main, and the foot is a named region outside main', () => {
    render(<TopShell foot={ask} />);
    const banner = screen.getByRole('banner');
    const main = screen.getByRole('main');
    const foot = screen.getByRole('region', { name: 'Ask' });
    expect(banner.contains(main)).toBe(false);
    expect(main.contains(foot)).toBe(false);
    expect(within(foot).getByRole('textbox', { name: 'Ask anything' })).toBeDefined();
    // The skyline is the bar's one navigation: the slot adds no landmark round a landmark.
    const navigation = within(banner).getAllByRole('navigation');
    expect(navigation.map((nav) => nav.getAttribute('aria-label'))).toEqual(['Your companies']);
  });

  test('a centre slot that is not a landmark of its own is named by navLabel', () => {
    render(
      <AppShell variant="topbar" topbar={<AppShell.Topbar nav={<a href="#/a">Alder</a>} navLabel="Places" />}>
        <p>Screen</p>
      </AppShell>,
    );
    const nav = within(screen.getByRole('banner')).getByRole('navigation', { name: 'Places' });
    expect(within(nav).getByRole('link', { name: 'Alder' })).toBeDefined();
  });

  test('Tab reaches the skip link, the brand, the place, the navigation, the chips and the account, in that order', async () => {
    const user = userEvent.setup();
    render(<TopShell />);
    const expected = [
      screen.getByRole('link', { name: 'Skip to content' }),
      screen.getByRole('link', { name: 'Crewlet' }),
      screen.getByRole('link', { name: 'Companies' }),
      screen.getByRole('button', { name: 'Alder Works, 3 running' }),
      screen.getByRole('button', { name: '3 working' }),
      screen.getByRole('button', { name: '2 need you' }),
      screen.getByRole('link', { name: '$12.40 this month' }),
      screen.getByRole('link', { name: 'Robin Vale, your account, 2 things to check' }),
    ];
    const reached: HTMLElement[] = [];
    for (let step = 0; step < expected.length; step += 1) {
      await user.tab();
      reached.push(document.activeElement as HTMLElement);
    }
    expect(reached).toEqual(expected);
  });

  test('the skip link moves focus into main', () => {
    render(<TopShell />);
    fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });

  test('it draws no rail and no control for one, even when handed a rail', () => {
    const { container } = render(
      <TopShell
        sidebar={
          <AppShell.Rail header={<span>Crewlet</span>}>
            <a href="#/">Overview</a>
          </AppShell.Rail>
        }
      />,
    );
    const root = container.querySelector('.crewlet-app-shell')!;
    expect(root.getAttribute('data-variant')).toBe('topbar');
    expect(root.classList.contains('crewlet-app-shell--no-rail')).toBe(true);
    expect(container.querySelector('.crewlet-app-shell__rail')).toBeNull();
    expect(container.querySelector('.crewlet-app-shell__toggle')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Overview' })).toBeNull();
  });

  test('the strip stands under the bar and outside main', () => {
    const { container } = render(<TopShell strip={<p>Alder Works</p>} />);
    const strip = container.querySelector('.crewlet-app-shell__banner')!;
    expect(strip.previousElementSibling?.tagName).toBe('HEADER');
    expect(screen.getByRole('main').contains(strip)).toBe(false);
    expect(strip.textContent).toBe('Alder Works');
  });

  test('the page reserves the foot’s measured height under its last line and as scroll padding', () => {
    const measured = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const height = this.classList.contains('crewlet-app-shell__foot') ? 72.4 : 0;
      return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: height, width: 0, height, toJSON: () => ({}) } as DOMRect;
    });
    const { container, unmount } = render(<TopShell foot={ask} />);
    const root = container.querySelector<HTMLElement>('.crewlet-app-shell')!;
    expect(root.classList.contains('crewlet-app-shell--foot')).toBe(true);
    // Rounded up, so a fractional foot never covers a pixel of the last line.
    expect(root.style.getPropertyValue('--crewlet-app-shell-foot-reserve')).toBe('73px');
    expect(rule('.crewlet-app-shell--foot .crewlet-app-shell__content')).toMatch(
      /padding-bottom:\s*calc\(var\(--crewlet-app-shell-content-end\) \+ var\(--crewlet-app-shell-foot-reserve, 0px\)\)/,
    );
    expect(rule('.crewlet-app-shell--foot .crewlet-app-shell__main')).toMatch(
      /scroll-padding-bottom:\s*var\(--crewlet-app-shell-foot-reserve, 0px\)/,
    );
    unmount();
    measured.mockRestore();

    // No foot: no region, no reserve, no class.
    const plain = render(<TopShell />);
    const shell = plain.container.querySelector<HTMLElement>('.crewlet-app-shell')!;
    expect(shell.classList.contains('crewlet-app-shell--foot')).toBe(false);
    expect(shell.style.getPropertyValue('--crewlet-app-shell-foot-reserve')).toBe('');
    expect(plain.container.querySelector('.crewlet-app-shell__foot')).toBeNull();
  });

  test('the foot stands above the safe area, clear of the scrollbar, and only its content takes a press', () => {
    const foot = rule('.crewlet-app-shell__foot');
    expect(foot).toMatch(/env\(safe-area-inset-bottom, 0px\)/);
    expect(foot).toMatch(/right:\s*var\(--crewlet-app-shell-gutter, 0px\)/);
    expect(foot).toMatch(/pointer-events:\s*none/);
    expect(rule('.crewlet-app-shell__foot > *')).toMatch(/pointer-events:\s*auto/);
  });

  test('one ground: no inset, corner or hairline round the page, and a subtle line under the bar', () => {
    for (const theme of ['light', 'dark'] as const) {
      const uninstall = installAtWidth(1440, theme, 'AppShell/AppShell.css');
      try {
        const { container, unmount } = render(<TopShell strip={<p>Strip</p>} />);
        const root = container.querySelector('.crewlet-app-shell')!;
        const sheet = container.querySelector('.crewlet-app-shell__sheet')!;
        expect(px(root, 'padding-left'), theme).toBe(0);
        expect(px(sheet, 'margin-top'), theme).toBe(0);
        expect(px(sheet, 'margin-right'), theme).toBe(0);
        expect(px(sheet, 'border-top-left-radius'), theme).toBe(0);
        expect(getComputedStyle(sheet).borderTopStyle === 'none' || px(sheet, 'border-top-width') === 0, theme).toBe(true);
        const ground = channels(themeColour(theme, token('color-surface-background')));
        expect(channels(getComputedStyle(root).backgroundColor), theme).toEqual(ground);
        expect(channels(getComputedStyle(sheet).backgroundColor), theme).toEqual(ground);
        const line = channels(themeColour(theme, token('color-border-subtle')));
        for (const part of ['topbar', 'banner']) {
          const element = container.querySelector(`.crewlet-app-shell__${part}`)!;
          expect(channels(getComputedStyle(element).borderBottomColor), `${theme} ${part}`).toEqual(line);
        }
        unmount();
      } finally {
        uninstall();
      }
    }
  });

  test('under the shell step a chip in the bar draws its count, and its word is still its name', () => {
    const step = Number.parseFloat(breakpoint.shell);
    for (const [width, folded] of [
      [step - 1, true],
      [step, false],
    ] as const) {
      const uninstall = installAtWidth(width, 'dark', 'AppShell/AppShell.css', 'StatChip/StatChip.css');
      try {
        const { container, unmount } = render(<TopShell />);
        const word = container.querySelector('.crewlet-stat-chip__label')!;
        expect(getComputedStyle(word).position, `at ${width}px`).toBe(folded ? 'absolute' : 'static');
        expect(px(word, 'width') === 1, `at ${width}px`).toBe(folded);
        expect(screen.getByRole('button', { name: '3 working' })).toBeDefined();
        unmount();
      } finally {
        uninstall();
      }
    }
  });

  test('under the phone step the bar is two rows, and the centre navigation takes the second', () => {
    const step = Number.parseFloat(breakpoint.phone);
    for (const [width, phone] of [
      [step - 1, true],
      [step, false],
    ] as const) {
      const uninstall = installAtWidth(width, 'dark', 'AppShell/AppShell.css', 'BrandLockup/BrandLockup.css');
      try {
        const { container, unmount } = render(<TopShell />);
        const bar = container.querySelector('.crewlet-app-shell__topbar')!;
        const nav = container.querySelector('.crewlet-app-shell__nav')!;
        expect(getComputedStyle(bar).display, `at ${width}px`).toBe(phone ? 'grid' : 'flex');
        expect(getComputedStyle(nav).getPropertyValue('grid-row'), `at ${width}px`).toBe(phone ? '2' : 'auto');
        // The brand keeps its mark and its link keeps the name; the drawn name gives way.
        const name = container.querySelector('.crewlet-brand__name')!;
        expect(getComputedStyle(name).position, `at ${width}px`).toBe(phone ? 'absolute' : 'static');
        expect(screen.getByRole('link', { name: 'Crewlet' })).toBeDefined();
        unmount();
      } finally {
        uninstall();
      }
    }
  });

  test('it has no accessibility violations, with a strip and a foot', async () => {
    const { container } = render(<TopShell strip={<p>Strip</p>} foot={ask} />);
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});

describe("the reader's face", () => {
  test('the count is said after the label, and drawn on the corner', () => {
    const { container } = render(
      <AccountButton avatar={<Avatar name="Robin Vale" />} label="Your account" count={2} countLabel="2 things to check" />,
    );
    const button = screen.getByRole('button', { name: 'Your account, 2 things to check' });
    expect(button.getAttribute('type')).toBe('button');
    const badge = container.querySelector('.crewlet-account-button__badge')!;
    expect(badge.getAttribute('aria-hidden')).toBe('true');
    expect(badge.textContent).toBe('2');
  });

  test('no count draws no badge, and the name is the label alone', () => {
    const { container, rerender } = render(<AccountButton avatar={<Avatar name="Robin Vale" />} label="Your account" />);
    expect(screen.getByRole('button', { name: 'Your account' })).toBeDefined();
    expect(container.querySelector('.crewlet-account-button__badge')).toBeNull();
    rerender(<AccountButton avatar={<Avatar name="Robin Vale" />} label="Your account" count={0} />);
    expect(container.querySelector('.crewlet-account-button__badge')).toBeNull();
    rerender(<AccountButton avatar={<Avatar name="Robin Vale" />} label="Your account" count={4} />);
    expect(screen.getByRole('button', { name: 'Your account, 4' })).toBeDefined();
  });

  test('as a link it is current on the account page', () => {
    render(<AccountButton avatar={<Avatar name="Robin Vale" />} label="Your account" href="#/you" current />);
    const link = screen.getByRole('link', { name: 'Your account' });
    expect(link.getAttribute('href')).toBe('#/you');
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  test('a menu can open from it: what a trigger is handed lands on the control', () => {
    const onClick = vi.fn();
    render(<AccountButton avatar={<Avatar name="Robin Vale" />} label="Your account" aria-expanded={false} aria-haspopup="menu" onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Your account' });
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('the default shell', () => {
  /** The markup with React's generated ids made stable. */
  const normalise = (html: string) => html.replace(/_r_[0-9a-z]+_|«[^»]+»|:r[0-9a-z]+:/g, 'ID');

  test('its markup is the same as before the top bar shell: no variant, no foot, no bar slots', () => {
    const { container } = render(
      <AppShell
        topbar={<AppShell.Topbar title="Overview" actions={<button>Search</button>} />}
        banner={<p>Degraded</p>}
        footer={<p>Foot</p>}
      >
        <p>Screen</p>
      </AppShell>,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(normalise(root.outerHTML)).toBe(
      [
        '<div class="crewlet-app-shell crewlet-app-shell--no-rail" style="--crewlet-app-shell-gutter: 0px;">',
        '<a class="crewlet-app-shell__skip" href="#ID-main">Skip to content</a>',
        '<div class="crewlet-app-shell__sheet">',
        '<header class="crewlet-app-shell__topbar"><h1 class="crewlet-app-shell__title">Overview</h1>',
        '<div class="crewlet-app-shell__actions"><button>Search</button></div></header>',
        '<div class="crewlet-app-shell__banner"><p>Degraded</p></div>',
        '<div class="crewlet-app-shell__body"><main id="ID-main" class="crewlet-app-shell__main" tabindex="-1">',
        '<div class="crewlet-app-shell__content"><p>Screen</p></div></main></div>',
        '<p>Foot</p></div></div>',
      ].join(''),
    );
  });
});

test('existing usage renders exactly as before', () => {
  // A snapshot of a top bar shell with a foot, so the foot's reserve callback
  // cannot move a default.
  const { container } = render(<TopShell foot={<p>Ask</p>} />);
  expect(container.innerHTML.replace(/_r_[0-9a-z]+_/g, 'ID')).toMatchSnapshot();
});

test('the foot’s reserve is told to the host, so a toast stack can stand above the dock', () => {
  const measured = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const height = this.classList.contains('crewlet-app-shell__foot') ? 64.2 : 0;
    return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: height, width: 0, height, toJSON: () => ({}) } as DOMRect;
  });
  try {
    const told = vi.fn();
    const { rerender } = render(
      <AppShell variant="topbar" topbar={<Bar />} foot={<p>Ask</p>} onFootReserveChange={told}>
        <p>Page</p>
      </AppShell>,
    );
    expect(told).toHaveBeenLastCalledWith(65);
    rerender(
      <AppShell variant="topbar" topbar={<Bar />} onFootReserveChange={told}>
        <p>Page</p>
      </AppShell>,
    );
    expect(told).toHaveBeenLastCalledWith(0);
  } finally {
    measured.mockRestore();
  }
});
