/**
 * What spans every column sizes none of them. The grid's foot, a band's head
 * and foot, and the line under a row are drawn across the whole width, and
 * their words once counted toward a column floored at its content: the note of
 * the columns a grid had hidden widened that column, which hid one more.
 */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { DataGrid, type DataGridColumn, type DataGridProps } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLElement | null = null;

function unmount() {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
}

afterEach(unmount);

interface Machine {
  id: string;
  memory: string;
  disk: string;
  up: string;
}

const ROWS: Machine[] = [
  { id: 'eu-central-1a-data', memory: '12 of 32 GiB', disk: '720 of 900 GiB', up: '6 days' },
  { id: 'eu-central-1b-data', memory: '20 of 32 GiB', disk: '310 of 900 GiB', up: '6 days' },
];

const COLUMNS: DataGridColumn<Machine>[] = [
  { key: 'id', header: 'Machine', floor: 'max-content', cell: (m) => m.id },
  { key: 'memory', header: 'Memory', width: 'max-content', cell: (m) => m.memory },
  { key: 'disk', header: 'Disk', width: 'max-content', drop: 1, cell: (m) => m.disk },
  { key: 'up', header: 'Up since', width: 'max-content', drop: 2, cell: (m) => m.up },
];

/** Longer on one line than the grid is wide. */
const WORDS =
  'Every machine here is shown with what it last said of itself, and one that has said nothing for a minute is shown as gone until it speaks again or is taken out of the fleet by hand.';

type Extra = Partial<DataGridProps<Machine>>;

const band = (label: string, footer?: string): Extra => ({
  bands: [{ key: 'eu', label, rows: ROWS, ...(footer === undefined ? {} : { footer }) }],
});

const detail = (words: string): Extra => ({
  expansion: { isExpanded: () => true, onToggle: () => {}, render: () => words, label: (m) => `Show ${m.id}` },
});

/** Each part that spans the grid: with a word in it, and with more than a line. */
const SPANNING: { part: string; short: Extra; long: Extra }[] = [
  { part: "the grid's foot", short: { footer: 'All' }, long: { footer: WORDS } },
  { part: "a band's head", short: band('Europe'), long: band(WORDS) },
  { part: "a band's foot", short: band('Europe', 'All'), long: band('Europe', WORDS) },
  { part: "a row's accessory line", short: { rowAccessory: () => 'Up' }, long: { rowAccessory: () => WORDS } },
  { part: "an open row's detail", short: detail('Up'), long: detail(WORDS) },
];

/** The heads drawn in a frame `width` wide, each with its width, once the grid has settled. */
async function heads(extra: Extra, width: number): Promise<string[]> {
  host = document.createElement('div');
  host.style.width = `${width}px`;
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(<DataGrid aria-label="Machines" rows={ROWS} columns={COLUMNS} rowKey={(m) => m.id} {...extra} />));
  await document.fonts.ready;
  for (let i = 0; i < 8; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
  const drawn = [...host.querySelectorAll<HTMLElement>('.crewlet-data-grid__head > [role="columnheader"]')].map(
    (head) => `${head.textContent} ${Math.round(head.getBoundingClientRect().width)}px`,
  );
  unmount();
  return drawn;
}

test.each(SPANNING)('the words of $part widen no column', async ({ short, long }) => {
  await page.viewport(1400, 900);
  // Room for every column, and for a tenth of the words on one line.
  const width = 640;
  const want = await heads(short, width);
  expect(want.map((head) => head.split(' ')[0]).filter((word) => word !== '')).toEqual(expect.arrayContaining(['Machine', 'Memory', 'Disk', 'Up']));
  expect(await heads(long, width)).toEqual(want);
});
