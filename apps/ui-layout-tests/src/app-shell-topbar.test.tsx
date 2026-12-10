/**
 * THE TOP BAR SHELL AS A BROWSER LAYS IT OUT: one row on a desktop with the
 * centre navigation between the two ends, two rows on a phone with the chips
 * folded to their counts and nothing pushed past the window, the docked foot
 * the page keeps room for under its last line and round a focused control,
 * and chips that grow with the comfortable control scale.
 */
import '@crewlethq/tokens/css/control-scale';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { AppShell, Avatar, BrandLockup, Skyline, StatChip, type SkylineItem } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const places: SkylineItem[] = [
  { id: 'alder', label: 'Alder Works', shortLabel: 'Alder', value: 14, live: 5 },
  { id: 'birch', label: 'Birch Studio', shortLabel: 'Birch', value: 9, live: 2, attention: true },
  { id: 'cedar', label: 'Cedar Labs', shortLabel: 'Cedar', value: 3, live: 0, state: 'quiet' },
  { id: 'dune', label: 'Dune Freight', shortLabel: 'Dune', value: 6, live: 1 },
];

const mark = (
  <svg viewBox="0 0 24 24">
    <rect width="24" height="24" rx="6" />
  </svg>
);

function Shell({
  foot = false,
  rows = 4,
  footer,
  title,
  extra,
  bare = false,
}: {
  foot?: boolean;
  rows?: number;
  footer?: React.ReactNode;
  title?: string;
  extra?: React.ReactNode;
  /** No brand and no place, so the title opens the bar. */
  bare?: boolean;
}) {
  return (
    <AppShell
      variant="topbar"
      footer={footer}
      topbar={
        <AppShell.Topbar
          title={title}
          brand={bare ? undefined : <BrandLockup name="Crewlet" mark={mark} href="#/" />}
          place={bare ? undefined : 'Alder Works and its long name'}
          nav={<Skyline label="Your places" items={places} currentId="alder" />}
          actions={
            <>
              <StatChip count={8} label="working" dot="live" pressed={false} />
              <StatChip count={2} label="need you" dot="brand" tone="attention" pressed={false} />
              <StatChip count="$48" label="this month" href="#/spend" />
              <StatChip count={1} label="to check" href="#/checks" />
            </>
          }
          account={<AppShell.AccountButton avatar={<Avatar name="Robin Vale" size="md" />} label="Your account" count={1} href="#/you" />}
        >
          {extra}
        </AppShell.Topbar>
      }
      foot={
        foot ? (
          <div className="dock" style={{ maxWidth: '20rem', margin: '0 auto' }}>
            <input aria-label="Ask" style={{ width: '100%', height: '40px', boxSizing: 'border-box' }} />
          </div>
        ) : undefined
      }
      footLabel={foot ? 'Ask' : undefined}
    >
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="row" style={{ height: '120px' }}>
          <button>Row {index + 1}</button>
        </div>
      ))}
    </AppShell>
  );
}

async function settle(): Promise<void> {
  await document.fonts.ready;
  for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
}

async function mount(width: number, height: number, node: React.ReactNode, className?: string): Promise<HTMLElement> {
  await page.viewport(width, height);
  host = document.createElement('div');
  host.style.cssText = 'height: 100vh;';
  if (className) host.className = className;
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(node));
  await settle();
  return host;
}

const part = (name: string) => host!.querySelector<HTMLElement>(`.crewlet-app-shell__${name}`)!;
const box = (element: Element) => element.getBoundingClientRect();
const middle = (element: Element) => box(element).top + box(element).height / 2;

test('on a desktop the bar is one row: the ends at the edges and the navigation between them', async () => {
  await mount(1440, 900, <Shell />);
  const bar = part('topbar');
  const start = part('topbar-start');
  const nav = part('nav');
  const actions = part('actions');
  const account = part('account');
  expect(box(bar).height).toBe(52);
  for (const element of [start, nav, actions, account]) expect(Math.abs(middle(element) - middle(bar))).toBeLessThanOrEqual(1);
  expect(box(start).right).toBeLessThanOrEqual(box(nav).left);
  expect(box(nav).right).toBeLessThanOrEqual(box(actions).left);
  expect(box(actions).right).toBeLessThanOrEqual(box(account).left);
  // The towers stand in the centre, and every chip draws its word.
  expect(getComputedStyle(nav.querySelector('.crewlet-skyline__row--towers')!).display).not.toBe('none');
  for (const word of host!.querySelectorAll('.crewlet-stat-chip__label')) expect(box(word).width).toBeGreaterThan(1);
});

test('on a phone the bar is two rows, the chips are their counts, and nothing leaves the window', async () => {
  await mount(390, 844, <Shell />);
  const bar = part('topbar');
  const start = part('topbar-start');
  const actions = part('actions');
  const account = part('account');
  const nav = part('nav');
  // The first row is the bar's own height, and holds the brand, the place, the chips and the face.
  const first = box(bar).top + 52;
  for (const element of [start, actions, account]) {
    expect(box(element).top).toBeGreaterThanOrEqual(box(bar).top);
    expect(box(element).bottom).toBeLessThanOrEqual(first);
  }
  // The navigation is the second row, across the bar, as chips.
  expect(box(nav).top).toBeGreaterThanOrEqual(first);
  expect(box(nav).bottom).toBeLessThanOrEqual(box(bar).bottom);
  expect(getComputedStyle(nav.querySelector('.crewlet-skyline__row--chips')!).display).not.toBe('none');
  expect(getComputedStyle(nav.querySelector('.crewlet-skyline__row--towers')!).display).toBe('none');
  // Each chip draws its dot and count; its word is read, not drawn.
  for (const word of host!.querySelectorAll('.crewlet-stat-chip__label')) expect(box(word).width).toBeLessThanOrEqual(1);
  // The brand draws its mark alone, and the place gives way before anything spills.
  expect(box(host!.querySelector('.crewlet-brand__name')!).width).toBeLessThanOrEqual(1);
  expect(box(host!.querySelector('.crewlet-brand__mark')!).width).toBeGreaterThan(0);
  const place = part('place');
  expect(place.scrollWidth).toBeGreaterThan(place.clientWidth);
  expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
  expect(box(account).right).toBeLessThanOrEqual(390);
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
});

for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const) {
  test(`at ${width}px the docked foot never covers the page's last line`, async () => {
    await mount(width, height, <Shell foot rows={20} />);
    const main = part('main');
    const foot = part('foot');
    // Docked: at the window's foot, across the page.
    expect(Math.round(box(foot).bottom)).toBe(height);
    expect(Math.round(box(foot).left)).toBe(Math.round(box(main).left));
    // Scrolled to the end, the last row stands above the foot.
    main.scrollTop = main.scrollHeight;
    await settle();
    const rows = host!.querySelectorAll('.row');
    const last = rows[rows.length - 1]!;
    expect(box(last).bottom).toBeLessThanOrEqual(box(foot).top);
  });
}

test('on a phone a title and children stay on the first row, in order and apart, and the navigation keeps the second', async () => {
  await mount(
    390,
    844,
    <Shell
      title="Home"
      extra={
        <>
          <button className="extra-one">A</button>
          <button className="extra-two">B</button>
        </>
      }
    />,
  );
  const bar = part('topbar');
  const first = box(bar).top + 52;
  const row = [
    part('topbar-start'),
    part('title'),
    host!.querySelector('.extra-one')!,
    host!.querySelector('.extra-two')!,
    part('actions'),
    part('account'),
  ];
  for (const element of row) {
    expect(box(element).top).toBeGreaterThanOrEqual(box(bar).top);
    expect(box(element).bottom).toBeLessThanOrEqual(first);
  }
  for (let i = 1; i < row.length; i++) expect(box(row[i - 1]!).right).toBeLessThanOrEqual(box(row[i]!).left);
  // The place opens the row with no leading gap and keeps the first track; each item after it is spaced from it.
  const contentLeft = box(bar).left + parseFloat(getComputedStyle(bar).paddingLeft);
  expect(getComputedStyle(row[0]!).marginInlineStart).toBe('0px');
  expect(Math.round(box(row[0]!).left)).toBe(Math.round(contentLeft));
  expect(getComputedStyle(row[0]!).gridColumnStart).toBe('1');
  for (const element of row.slice(1)) expect(getComputedStyle(element).marginInlineStart).toBe('8px');
  const nav = part('nav');
  expect(box(nav).top).toBeGreaterThanOrEqual(first);
  expect(Math.round(box(nav).width)).toBe(Math.round(bar.clientWidth - parseFloat(getComputedStyle(bar).paddingLeft) - parseFloat(getComputedStyle(bar).paddingRight)));
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
});

test('on a phone a bar that opens with its title draws no gap before it', async () => {
  await mount(390, 844, <Shell bare title="Home" extra={<button className="extra-one">A</button>} />);
  const bar = part('topbar');
  const title = part('title');
  expect(getComputedStyle(title).marginInlineStart).toBe('0px');
  expect(Math.round(box(title).left)).toBe(Math.round(box(bar).left + parseFloat(getComputedStyle(bar).paddingLeft)));
  expect(getComputedStyle(host!.querySelector('.extra-one')!).marginInlineStart).toBe('8px');
});

for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const) {
  test(`at ${width}px a docked foot stands above the footer strip and the page's last line above both`, async () => {
    await mount(width, height, <Shell foot rows={20} footer={<div className="strip" style={{ height: '32px' }} />} />);
    const main = part('main');
    const foot = part('foot');
    const strip = host!.querySelector('.strip')!;
    expect(Math.round(box(strip).bottom)).toBe(height);
    expect(Math.round(box(foot).bottom)).toBe(Math.round(box(strip).top));
    expect(Math.round(box(foot).left)).toBe(Math.round(box(main).left));
    main.scrollTop = main.scrollHeight;
    await settle();
    const rows = host!.querySelectorAll('.row');
    expect(box(rows[rows.length - 1]!).bottom).toBeLessThanOrEqual(box(foot).top);
  });
}

test('a control focused near the foot is scrolled clear of it', async () => {
  await mount(1440, 900, <Shell foot rows={20} />);
  const main = part('main');
  const foot = part('foot');
  main.scrollTop = 0;
  await settle();
  const target = [...host!.querySelectorAll<HTMLButtonElement>('.row button')].find(
    (button) => box(button).top > box(foot).top && box(button).top < box(main).bottom + 400,
  )!;
  target.focus();
  await settle();
  expect(box(target).bottom).toBeLessThanOrEqual(box(foot).top);
});

test('beside a narrower dock a press reaches the page under the foot', async () => {
  await mount(1440, 900, <Shell foot rows={20} />);
  const foot = part('foot');
  const dock = host!.querySelector('.dock')!;
  const y = box(dock).top + box(dock).height / 2;
  // Inside the foot's band but clear of the dock: the page answers.
  const beside = document.elementFromPoint(box(foot).left + 40, y)!;
  expect(part('main').contains(beside)).toBe(true);
  // On the dock: the dock answers.
  expect(dock.contains(document.elementFromPoint(box(dock).left + 20, y))).toBe(true);
});

test('the chips grow with the comfortable control scale', async () => {
  await mount(1440, 900, <Shell />);
  const chip = host!.querySelector('.crewlet-stat-chip')!;
  expect(box(chip).height).toBe(30);
  flushSync(() => root?.unmount());
  host?.remove();

  await mount(1440, 900, <Shell />, 'crewlet-control-scale-comfortable');
  expect(box(host!.querySelector('.crewlet-stat-chip')!).height).toBe(36);
  expect(box(host!.querySelector('.crewlet-account-button')!).height).toBeGreaterThanOrEqual(36);
});
