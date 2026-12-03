/**
 * A closable tab row at a narrow width: eight pages in a 360px strip with a
 * "New tab" button at its end. What folds into "More" folds whole, and every
 * close button that is drawn stands inside its own tab, inside the row, on
 * top, and at the 24px target, with the row no taller than one without them.
 */
import { afterEach, expect, test } from 'vitest';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { IconButton, Tabs, type TabsVariant } from '@crewlethq/ui';
import { BookOpenGlyph, CodeGlyph, FileTextGlyph, GlobeGlyph, MapGlyph, PlusGlyph } from '@crewlethq/icons/glyphs';

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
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
