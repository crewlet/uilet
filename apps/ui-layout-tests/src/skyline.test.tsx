/**
 * A skyline as a browser lays it out: towers in whole floors whose windows
 * fit inside them, columns that meet at the target size where there is room,
 * and the auto form choosing towers or chips by the width of its own box,
 * which only a layout engine's container query can answer.
 */
import { afterEach, expect, test } from 'vitest';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { Skyline, type SkylineItem } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const items: SkylineItem[] = [
  { id: 'alder', label: 'Alder Works', value: 16, live: 40 },
  { id: 'birch', label: 'Birch Studio', value: 4, live: 2, attention: true },
  { id: 'cedar', label: 'Cedar Labs', value: 0, live: 1, state: 'quiet' },
  { id: 'dune', label: 'Dune Freight', value: 1, live: 0, state: 'gone' },
];

async function mount(width: number, layout?: 'towers') {
  host = document.createElement('div');
  host.style.cssText = `display: flex; width: ${width}px;`;
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(<Skyline label="Your companies" items={items} currentId="birch" layout={layout} />));
  for (let i = 0; i < 2; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
}

const shown = (selector: string) => getComputedStyle(host!.querySelector(selector)!).display !== 'none';

test('auto draws towers in a wide box and chips in a narrow one', async () => {
  await mount(560);
  expect(shown('.crewlet-skyline__row--towers')).toBe(true);
  expect(shown('.crewlet-skyline__row--chips')).toBe(false);
  flushSync(() => root?.unmount());
  host?.remove();

  await mount(320);
  expect(shown('.crewlet-skyline__row--towers')).toBe(false);
  expect(shown('.crewlet-skyline__row--chips')).toBe(true);
});

test('a tower stands in whole floors and holds every window it lights', async () => {
  await mount(560, 'towers');
  const buildings = [...host!.querySelectorAll<HTMLElement>('.crewlet-skyline__building')];
  const heights = buildings.map((building) => building.getBoundingClientRect().height);
  // Five pixels a floor, over the two hairlines and the ground floor's inset.
  expect(buildings.map((building) => building.dataset.floors)).toEqual(['6', '4', '1', '2']);
  expect(heights).toEqual([34, 24, 9, 14]);
  for (const building of buildings) {
    const box = building.getBoundingClientRect();
    for (const window of building.querySelectorAll('.crewlet-skyline__window')) {
      const lit = window.getBoundingClientRect();
      expect(lit.width).toBe(3);
      expect(lit.top).toBeGreaterThanOrEqual(box.top);
      expect(lit.bottom).toBeLessThanOrEqual(box.bottom);
      expect(lit.left).toBeGreaterThanOrEqual(box.left);
      expect(lit.right).toBeLessThanOrEqual(box.right);
    }
  }
  // Every tower stands on one ground line.
  expect(new Set(buildings.map((building) => building.getBoundingClientRect().bottom)).size).toBe(1);
});

test('each column is a target of 24px where there is room, and the columns meet', async () => {
  await mount(560, 'towers');
  const columns = [...host!.querySelectorAll<HTMLElement>('.crewlet-skyline__tower')].map((tower) =>
    tower.getBoundingClientRect(),
  );
  for (const column of columns) {
    expect(column.width).toBe(24);
    expect(column.height).toBeGreaterThanOrEqual(24);
  }
  for (let i = 1; i < columns.length; i++) expect(columns[i]!.left).toBe(columns[i - 1]!.right);
});
