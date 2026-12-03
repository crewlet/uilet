/**
 * A closable tab row at a narrow width: eight pages in a 360px strip with a
 * "New tab" button at its end. What folds into "More" folds whole, and every
 * close button that is drawn stands inside its own tab, inside the row, on
 * top, and at the 24px target, with the row no taller than one without them.
 */
import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { useImperativeHandle, useState, type Ref } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { IconButton, Tabs, type TabsVariant } from '@crewlethq/ui';
import { BookOpenGlyph, CodeGlyph, FileTextGlyph, GlobeGlyph, MapGlyph, PlusGlyph } from '@crewlethq/icons/glyphs';

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(async () => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  // The real clicks here leave the pointer where the next file draws, hovering what it measures at rest.
  await userEvent.unhover(document.body);
});

const PAGES = [
  { value: 'map', label: 'Map', icon: <MapGlyph /> },
  { value: 'status', label: 'Status', icon: <GlobeGlyph /> },
  { value: 'docs', label: 'Release notes for the spring update and everything it changes', icon: <FileTextGlyph /> },
  { value: 'guide', label: 'Getting started guide', icon: <BookOpenGlyph />, loading: true },
  { value: 'code', label: 'Source', icon: <CodeGlyph /> },
  { value: 'search', label: 'Search results', icon: <GlobeGlyph /> },
  { value: 'news', label: 'News', icon: <GlobeGlyph /> },
  { value: 'help', label: 'Help centre', icon: <GlobeGlyph /> },
];

async function mount(variant: TabsVariant, width: number, value = 'docs'): Promise<HTMLElement> {
  host = document.createElement('div');
  host.style.width = `${width}px`;
  document.body.append(host);
  root = createRoot(host);
  flushSync(() =>
    root!.render(
      <>
        <div data-row="closable">
          <Tabs
            variant={variant}
            overflow="menu"
            ariaLabel="Open pages"
            items={PAGES}
            value={value}
            onValueChange={() => {}}
            onClose={() => {}}
            actions={<IconButton label="New tab" icon={<PlusGlyph />} size="sm" />}
          />
        </div>
        <div data-row="plain">
          <Tabs variant={variant} overflow="menu" ariaLabel="Plain pages" items={PAGES.slice(0, 2)} value="map" />
        </div>
      </>,
    ),
  );
  await document.fonts.ready;
  for (let i = 0; i < 4; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
  return host;
}

const box = (el: Element) => el.getBoundingClientRect();
const EPS = 0.5;

/*
 * Two readings of one strip: on a short title, several tabs are drawn beside
 * "More"; on the long one, it is drawn alone and gives way to the room.
 */
const CASES = (['pill', 'underline', 'chip'] as const).flatMap((variant) =>
  (['map', 'docs'] as const).map((value) => [variant, value] as const),
);

test.each(CASES)(
  '%s, on %s: eight closable tabs at 360px fold into More, and no close button is clipped',
  async (variant, value) => {
    const el = await mount(variant, 360, value);
    const strip = el.querySelector<HTMLElement>('[data-row="closable"]')!;
    const row = strip.querySelector<HTMLElement>('.crewlet-tabs--closable')!;
    const tabs = [...row.querySelectorAll<HTMLElement>('.crewlet-tabs__tab')];
    const drawn = tabs.filter((tab) => !tab.classList.contains('is-folded'));
    const folded = tabs.length - drawn.length;

    expect(tabs).toHaveLength(8);
    expect(drawn.length).toBeGreaterThanOrEqual(value === 'map' ? 2 : 1);
    expect(folded).toBeGreaterThan(0);
    const more = strip.querySelector<HTMLElement>('[data-tabs-more]')!;
    expect(more.classList.contains('is-folded')).toBe(false);

    // One close button for each drawn tab, and none for a folded one.
    const closes = [...row.querySelectorAll<HTMLElement>('.crewlet-tabs__close')];
    expect(closes.map((close) => close.dataset['tabsClose'])).toEqual(
      drawn.map((tab) => PAGES[tabs.indexOf(tab)]!.value),
    );

    const clip = box(row);
    for (const [index, close] of closes.entries()) {
      const tab = box(drawn[index]!);
      const own = box(close);
      // Inside its own tab, at its end.
      expect(own.left).toBeGreaterThanOrEqual(tab.left - EPS);
      expect(own.right).toBeLessThanOrEqual(tab.right + EPS);
      expect(own.top).toBeGreaterThanOrEqual(tab.top - EPS);
      expect(own.bottom).toBeLessThanOrEqual(tab.bottom + EPS);
      expect(tab.right - own.right).toBeLessThan(1);
      // Inside the row that clips it, and drawn whole.
      expect(own.left).toBeGreaterThanOrEqual(clip.left - EPS);
      expect(own.right).toBeLessThanOrEqual(clip.right + EPS);
      expect(own.top).toBeGreaterThanOrEqual(clip.top - EPS);
      expect(own.bottom).toBeLessThanOrEqual(clip.bottom + EPS);
      // The 24px target in both directions.
      expect(own.width).toBeGreaterThanOrEqual(24 - EPS);
      expect(own.height).toBeGreaterThanOrEqual(24 - EPS);
      // On top: a press at its centre lands on it, not on its tab or the next.
      const hit = document.elementFromPoint(own.left + own.width / 2, own.top + own.height / 2);
      expect(close.contains(hit)).toBe(true);
      // The title stops before the button rather than running under it.
      const label = box(drawn[index]!.querySelector('.crewlet-tabs__label')!);
      expect(label.right).toBeLessThanOrEqual(own.left + EPS);
    }

    // Tabs follow one another a gap apart, as they do without close buttons.
    for (let i = 1; i < drawn.length; i++) {
      expect(box(drawn[i]!).left).toBeGreaterThan(box(drawn[i - 1]!).right - EPS);
    }

    // "More" and "New tab" stand inside the strip, and the strip inside its 360px.
    const add = strip.querySelector<HTMLElement>('[aria-label="New tab"]')!;
    const outer = box(el);
    for (const part of [box(more), box(add)]) {
      expect(part.left).toBeGreaterThanOrEqual(outer.left - EPS);
      expect(part.right).toBeLessThanOrEqual(outer.right + EPS);
    }
    expect(box(drawn[drawn.length - 1]!).right).toBeLessThanOrEqual(box(more).left + EPS);
    expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth);

    // A close button adds no height: the row is as tall as one with none.
    const plain = el.querySelector<HTMLElement>('[data-row="plain"] .crewlet-tabs')!;
    expect(box(row).height).toBeCloseTo(box(plain).height, 1);
  },
);

test.each(['pill', 'underline', 'chip'] as const)(
  '%s: a long title is cut with an ellipsis, and its tab is capped',
  async (variant) => {
    const el = await mount(variant, 720);
    const row = el.querySelector<HTMLElement>('[data-row="closable"] .crewlet-tabs--closable')!;
    const long = row.querySelectorAll<HTMLElement>('.crewlet-tabs__tab')[2]!;
    const label = long.querySelector<HTMLElement>('.crewlet-tabs__label')!;
    expect(long.classList.contains('is-folded')).toBe(false);
    expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
    expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
    // The cap is a token length, read off a probe drawn at it.
    const probe = document.createElement('div');
    probe.style.cssText = 'position: absolute; width: var(--crewlet-tabs-title-max)';
    row.append(probe);
    const cap = box(probe).width;
    probe.remove();
    expect(cap).toBeGreaterThan(0);
    expect(box(label).width).toBeCloseTo(cap, 1);
    // The whole title is still the tab's name.
    expect(long.textContent).toBe(PAGES[2]!.label);
  },
);

/** What a test does to a strip from outside the row, such as a page opened elsewhere. */
interface StripApi {
  setPages: (update: (was: typeof PAGES) => typeof PAGES) => void;
}

/** A caller that owns its tabs, as `onClose` asks. */
function Strip({
  start,
  pages: initial = PAGES,
  api,
}: {
  start: string;
  pages?: typeof PAGES | undefined;
  api?: Ref<StripApi> | undefined;
}) {
  const [pages, setPages] = useState(initial);
  const [value, setValue] = useState(start);
  useImperativeHandle(api, () => ({ setPages }), []);
  return (
    <Tabs
      variant="pill"
      overflow="menu"
      ariaLabel="Open pages"
      items={pages}
      value={value}
      onValueChange={setValue}
      onClose={(closed, next) => {
        setPages((was) => was.filter((page) => page.value !== closed));
        if (closed === value && next !== undefined) setValue(next);
      }}
      actions={<IconButton label="New tab" icon={<PlusGlyph />} size="sm" />}
    />
  );
}

const frames = async (count: number) => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

async function mountStrip(width: number, start: string, pages?: typeof PAGES, api?: Ref<StripApi>) {
  host = document.createElement('div');
  host.style.width = `${width}px`;
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(<Strip start={start} pages={pages} api={api} />));
  await document.fonts.ready;
  await frames(4);
}

const named = (name: string) => document.querySelector<HTMLElement>(`[aria-label="${name}"]`);
const tabNamed = (title: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((tab) => tab.textContent === title) ?? null;

test('a real keyboard: Tab reaches the tab, then its close button, and Enter there focuses the next tab', async () => {
  await mountStrip(720, 'map');
  await userEvent.tab();
  expect(document.activeElement).toBe(tabNamed('Map'));
  await userEvent.tab();
  expect(document.activeElement).toBe(named('Close Map'));
  await userEvent.tab({ shift: true });
  expect(document.activeElement).toBe(tabNamed('Map'));
  await userEvent.keyboard('{ArrowRight}');
  expect(document.activeElement).toBe(tabNamed('Status'));
  await userEvent.tab();
  expect(document.activeElement).toBe(named('Close Status'));
  await userEvent.keyboard('{Enter}');
  await expect.poll(() => document.activeElement).toBe(tabNamed(PAGES[2]!.label));
  expect(tabNamed('Status')).toBeNull();
  await userEvent.keyboard('{Delete}');
  await expect.poll(() => document.activeElement).toBe(tabNamed('Getting started guide, loading'));
});

test('a real click on a close button closes its tab and puts focus on the next one', async () => {
  await mountStrip(720, 'map');
  await userEvent.click(named('Close Map')!);
  await expect.poll(() => document.activeElement).toBe(tabNamed('Status'));
  expect(tabNamed('Status')!.getAttribute('aria-selected')).toBe('true');
});

test('closing folded tabs from "More" keeps focus on it while it lasts, then on the selected tab', async () => {
  await mountStrip(440, 'map');
  const more = () => document.querySelector<HTMLElement>('[data-tabs-more] button')!;
  const folded = () => [...document.querySelectorAll<HTMLElement>('.crewlet-tabs__tab.is-folded')];
  expect(folded().length).toBeGreaterThan(1);
  while (folded().length > 0) {
    const title = folded()[0]!.textContent!.replace(', loading', '');
    await userEvent.click(more());
    await userEvent.click(named(`Close ${title}`)!);
    // Two frames: the fold re-measures the row without the closed tab, and may fold "More" away.
    for (let i = 0; i < 2; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(document.activeElement).toBe(folded().length > 0 ? more() : tabNamed('Map'));
  }
});

test('a tab that arrives while focus is on another tab keeps Tab and Enter on the focused tab', async () => {
  const api = { current: null as StripApi | null };
  // Room for every tab, so the arrival folds nothing and only the tab set changes.
  await mountStrip(720, 'map', PAGES.slice(0, 3), api);
  await userEvent.tab();
  await userEvent.keyboard('{ArrowRight}');
  expect(document.activeElement).toBe(tabNamed('Status'));
  // A page opens elsewhere and its tab arrives at the start, ahead of the focused tab.
  flushSync(() => api.current!.setPages((was) => [{ value: 'inbox', label: 'Inbox', icon: <GlobeGlyph /> }, ...was]));
  await frames(2);
  expect(document.querySelectorAll('.crewlet-tabs__tab.is-folded')).toHaveLength(0);
  expect(document.activeElement).toBe(tabNamed('Status'));
  await userEvent.tab();
  expect(document.activeElement).toBe(named('Close Status'));
  await userEvent.keyboard('{Enter}');
  await expect.poll(() => tabNamed('Status')).toBeNull();
  // The selected tab and the one that arrived are still open.
  expect(tabNamed('Map')!.getAttribute('aria-selected')).toBe('true');
  expect(tabNamed('Inbox')).not.toBeNull();
});
