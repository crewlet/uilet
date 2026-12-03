/**
 * A grid that gave columns way gives them back as soon as they fit again,
 * whether its frame grew or what it draws got shorter, and its head and rows
 * always reach its frame's far edge. A sweep across widths settles at every
 * step and never loops.
 */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { Profiler, type ReactNode } from 'react';
import { Button, DataGrid, Switch, Tag, VisuallyHidden, type DataGridColumn } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLElement | null = null;
let errors: string[] = [];
let commits = 0;

const onError = (event: ErrorEvent) => {
  errors.push(event.message);
  event.preventDefault();
};

afterEach(() => {
  window.removeEventListener('error', onError);
  try {
    flushSync(() => root?.unmount());
  } catch {
    // A grid that looped is already torn down.
  }
  host?.remove();
  root = null;
  host = null;
});

/** An integration's agents: a capped name, a switch, two give-way columns and a status. */
interface Seat {
  id: string;
  name: string;
  handle: string;
  on: boolean;
  access: string;
  apps: string;
  status: string;
}

const SEATS: Seat[] = [
  { id: 'a', name: 'Release Manager', handle: '@release-manager', on: true, access: 'Read and write', apps: 'All installed repositories', status: 'Connected' },
  { id: 'b', name: 'Site Reliability Engineer', handle: '@sre', on: true, access: 'Read only', apps: 'crewlet, uilet', status: 'Waiting for approval' },
  { id: 'c', name: 'Product Manager', handle: '@pm', on: false, access: 'Read only', apps: 'None chosen', status: 'Off' },
];

const SEAT_COLUMNS: DataGridColumn<Seat>[] = [
  {
    key: 'who',
    header: 'Agent',
    width: 'minmax(10rem, 18rem)',
    overflow: 'wrap',
    cell: (s) => (
      <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <span>{s.name}</span>
        <span>{s.handle}</span>
      </span>
    ),
  },
  {
    key: 'on',
    header: 'On',
    shrink: true,
    cell: (s) => <Switch label={<VisuallyHidden>{`${s.name} on`}</VisuallyHidden>} checked={s.on} onChange={() => {}} />,
  },
  { key: 'access', header: 'Access', floor: '9rem', drop: 2, cell: (s) => s.access },
  { key: 'apps', header: 'Apps', floor: '14rem', drop: 1, cell: (s) => s.apps },
  { key: 'status', header: 'Status', width: 'max-content', cell: (s) => <Tag size="sm">{s.status}</Tag> },
];

const EVERY_HEAD = ['Agent', 'On', 'Access', 'Apps', 'Status'];

function Seats({ rows = SEATS, columns = SEAT_COLUMNS }: { rows?: Seat[]; columns?: DataGridColumn<Seat>[] }) {
  return (
    <DataGrid
      aria-label="Agents"
      rows={rows}
      columns={columns}
      rowKey={(s) => s.id}
      expansion={{ isExpanded: () => false, onToggle: () => {}, render: () => null, label: (s) => `Show ${s.name}` }}
    />
  );
}

async function frames(count = 2) {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
}

/** Waits until a frame passes with no commit: the grid has settled. */
async function settle() {
  for (let i = 0, last = -1; i < 40 && commits !== last; i++) {
    last = commits;
    await frames(2);
  }
}

/** A column of a page, as wide as it is told, that stretches what it holds. */
async function mount(width: number, ui: ReactNode): Promise<void> {
  await page.viewport(1400, 900);
  errors = [];
  commits = 0;
  window.addEventListener('error', onError);
  host = document.createElement('div');
  host.style.cssText = `display: flex; flex-direction: column; width: ${width}px`;
  document.body.append(host);
  root = createRoot(host, { onUncaughtError: (error) => errors.push(String((error as Error).message ?? error)) });
  flushSync(() =>
    root!.render(
      <Profiler id="grid" onRender={() => (commits += 1)}>
        {ui}
      </Profiler>,
    ),
  );
  await document.fonts.ready;
  await settle();
}

/** The column heads a grid freshly mounted at `width` draws, or `cards`. */
async function fresh(width: number): Promise<string> {
  const other = document.createElement('div');
  other.style.cssText = `display: flex; flex-direction: column; width: ${width}px`;
  document.body.append(other);
  const at = createRoot(other);
  flushSync(() => at.render(<Seats />));
  await frames(8);
  const drawn = other.querySelector('.crewlet-data-grid')!.hasAttribute('data-stacked') ? 'cards' : headsOf(other).join(',');
  flushSync(() => at.unmount());
  other.remove();
  return drawn;
}

function render(ui: ReactNode): void {
  flushSync(() =>
    root!.render(
      <Profiler id="grid" onRender={() => (commits += 1)}>
        {ui}
      </Profiler>,
    ),
  );
}

const grid = () => host!.querySelector<HTMLElement>('.crewlet-data-grid')!;

/** The column heads drawn, by their words. */
function headsOf(at: Element): string[] {
  return [...at.querySelectorAll('.crewlet-data-grid__head > [role="columnheader"]')]
    .map((h) => h.textContent ?? '')
    .filter((word) => word !== '' && !word.startsWith('Actions'));
}

const heads = () => headsOf(grid());

/** How far the head stops short of the frame's inner edge: 0 where the table fills it. */
function shortfall(): number {
  const frame = grid();
  const head = frame.querySelector<HTMLElement>(':scope > .crewlet-data-grid__head')!;
  return frame.clientWidth - head.getBoundingClientRect().width;
}

interface Step {
  width: number;
  commits: number;
  /** The column set it settled on, or `cards` where it stacked. */
  heads: string;
  /** How far its head stopped short of the frame's edge (0 for cards). */
  shortfall: number;
}

/** Every step's commits, and what it settled on. */
async function sweep(widths: number[]): Promise<Step[]> {
  const out: Step[] = [];
  for (const width of widths) {
    const before = commits;
    host!.style.width = `${width}px`;
    await settle();
    const cards = grid().hasAttribute('data-stacked');
    out.push({ width, commits: commits - before, heads: cards ? 'cards' : heads().join(','), shortfall: cards ? 0 : shortfall() });
    if (errors.length > 0) break;
  }
  return out;
}

const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor(Math.abs(to - from) / step) + 1 }, (_, i) => from + Math.sign(to - from) * i * step);

test('narrowed until its give-way columns go and widened again, it draws every column across its frame', async () => {
  await mount(1100, <Seats />);
  expect(heads()).toEqual(EVERY_HEAD);
  expect(shortfall()).toBeLessThanOrEqual(1);

  let narrowest = 1100;
  for (const width of range(1100, 420, 20)) {
    host!.style.width = `${width}px`;
    await settle();
    if (grid().hasAttribute('data-stacked')) break;
    narrowest = width;
    // WHATEVER IT DROPPED, its head and rows still reach the frame's far edge.
    expect(shortfall(), `at ${width}px, ${heads().join(', ')}`).toBeLessThanOrEqual(1);
  }
  host!.style.width = `${narrowest}px`;
  await settle();
  expect(heads(), `at ${narrowest}px both give-way columns have gone`).toEqual(['Agent', 'On', 'Status']);
  expect(grid().textContent).toContain('Hidden to fit: Apps and Access');

  // ON THE WAY BACK, at every width it draws what a grid mounted there draws.
  for (const width of range(narrowest, 1100, 20)) {
    host!.style.width = `${width}px`;
    await settle();
    expect(shortfall(), `at ${width}px, ${heads().join(', ')}`).toBeLessThanOrEqual(1);
    expect(heads().join(','), `at ${width}px`).toBe(await fresh(width));
  }
  expect(heads()).toEqual(EVERY_HEAD);
  expect(grid().textContent).not.toContain('Hidden to fit');
  expect(errors).toEqual([]);
}, 120_000);

/** A caller's render of the same values in fresh arrays, as a screen that rebuilds its rows and columns does. */
const again = (rows: Seat[]) => <Seats rows={rows.map((s) => ({ ...s }))} columns={SEAT_COLUMNS.map((c) => ({ ...c }))} />;

test('a column that gave way to a long value comes back at the same width once the value is short again', async () => {
  await mount(1000, <Seats />);
  expect(heads()).toEqual(EVERY_HEAD);
  const longer = SEATS.map((s) => (s.id === 'b' ? { ...s, status: 'Waiting for approval from an administrator of the organization' } : s));
  render(again(longer));
  await settle();
  expect(heads(), 'the long status pushes a give-way column out').not.toContain('Apps');
  // THE SAME VALUES AGAIN try nothing: one commit per render, dropped or stacked.
  for (const width of [1000, 380]) {
    host!.style.width = `${width}px`;
    await settle();
    for (let i = 0; i < 3; i++) {
      const before = commits;
      render(again(longer));
      await settle();
      expect(commits - before, `at ${width}px (${heads().join(', ')})`).toBe(1);
    }
  }
  expect(grid().hasAttribute('data-stacked'), 'drawn as cards at 380px').toBe(true);
  host!.style.width = '1000px';
  await settle();
  expect(heads()).not.toContain('Apps');
  render(again(SEATS));
  await settle();
  expect(heads()).toEqual(EVERY_HEAD);
  expect(shortfall()).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

const TICK_COLUMNS: DataGridColumn<Seat & { seen: string }>[] = [
  ...(SEAT_COLUMNS as DataGridColumn<Seat & { seen: string }>[]),
  { key: 'seen', header: 'Seen', shrink: true, cell: (s) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{s.seen}</span> },
];

test('a value that changes on every render at the same or a greater width tries nothing; a shorter one brings the column back', async () => {
  const status = 'Waiting for approval from an administrator of the organization';
  const rows = (seen: string, long = true) =>
    SEATS.map((s) => ({ ...s, seen, ...(long && s.id === 'b' ? { status } : {}) }));
  const ticking = (seen: string, long = true) => (
    <DataGrid aria-label="Agents" rows={rows(seen, long)} columns={TICK_COLUMNS.map((c) => ({ ...c }))} rowKey={(s) => s.id} />
  );
  await mount(1040, ticking('10:00:00'));
  expect(heads(), 'the long status keeps Apps out').not.toContain('Apps');
  for (const seen of ['10:00:01', '10:00:02', '10:00:03', '10:00:04', '10:00:15', '10:00:155']) {
    const before = commits;
    render(ticking(seen));
    await settle();
    expect(commits - before, `ticking to ${seen}`).toBe(1);
  }
  render(ticking('10:00:155', false));
  await settle();
  expect(heads()).toContain('Apps');
  expect(errors).toEqual([]);
});

test('a resize reads a bounded sample of a long grid, not every row', async () => {
  const many = Array.from({ length: 300 }, (_, i) => ({ ...SEATS[i % 3]!, id: `s${i}` }));
  await mount(1000, <Seats rows={many} />);
  const read = Element.prototype.querySelectorAll;
  let cells = 0;
  Element.prototype.querySelectorAll = function (this: Element, selector: string) {
    if (selector === ':scope > .crewlet-data-grid__cell') cells += 1;
    return read.call(this, selector);
  } as typeof read;
  try {
    host!.style.width = '999px';
    await settle();
  } finally {
    Element.prototype.querySelectorAll = read;
  }
  expect(cells, 'rows read for one resize').toBeGreaterThan(0);
  expect(cells, 'rows read for one resize').toBeLessThan(many.length);
});

test("with no column to take the room, the row's own controls keep its end", async () => {
  const columns: DataGridColumn<Seat>[] = [
    SEAT_COLUMNS[0]!,
    SEAT_COLUMNS[4]!,
    { key: 'open', header: '', action: true, width: 'max-content', cell: (s) => <Button size="small" variant="ghost">Open {s.name}</Button> },
  ];
  await mount(1000, <DataGrid aria-label="Agents" rows={SEATS} columns={columns} rowKey={(s) => s.id} />);
  const frame = grid();
  const inner = frame.getBoundingClientRect().left + frame.clientLeft + frame.clientWidth;
  const ends = [...frame.querySelectorAll<HTMLElement>('.crewlet-data-grid__cell--action')].map((cell) => cell.getBoundingClientRect().right);
  expect(ends).toHaveLength(SEATS.length);
  for (const end of ends) expect(Math.abs(end - inner)).toBeLessThanOrEqual(1);
  expect(shortfall()).toBeLessThanOrEqual(1);
  // The status keeps its place beside the name; the room stands between it and the controls.
  const status = frame.querySelectorAll<HTMLElement>('.crewlet-data-grid__head > [role="columnheader"]')[1]!;
  const name = frame.querySelectorAll<HTMLElement>('.crewlet-data-grid__head > [role="columnheader"]')[0]!;
  expect(Math.abs(status.getBoundingClientRect().left - name.getBoundingClientRect().right)).toBeLessThanOrEqual(1);
});

interface Pair {
  id: string;
  name: string;
  note: string;
}

const PAIR_COLUMNS: DataGridColumn<Pair>[] = [
  { key: 'name', header: 'Name', floor: '10rem', cell: (p) => p.name },
  { key: 'note', header: 'Note', floor: '20rem', drop: 1, cell: (p) => p.note },
];

test('a column that comes back is measured afresh, not by the values it held before it went', async () => {
  const name = 'Maximiliana Konstantinopoulou-Vanderberg of the long names';
  const long = 'A note long enough to take a share of the grid beside the name';
  const pairs = (note: string) => [{ id: 'p', name, note }];
  await mount(1000, <DataGrid aria-label="Pairs" rows={pairs(long)} columns={PAIR_COLUMNS} rowKey={(p) => p.id} />);
  expect(heads()).toEqual(['Name', 'Note']);
  host!.style.width = '420px';
  await settle();
  expect(heads()).toEqual(['Name']);
  // While it is out of sight its value becomes short; widened, it comes back at its content.
  render(<DataGrid aria-label="Pairs" rows={pairs('Ok')} columns={PAIR_COLUMNS} rowKey={(p) => p.id} />);
  await settle();
  host!.style.width = '1000px';
  await settle();
  expect(heads()).toEqual(['Name', 'Note']);
  const note = grid().querySelectorAll<HTMLElement>('.crewlet-data-grid__head > [role="columnheader"]')[1]!;
  expect(note.getBoundingClientRect().width, 'the short note is drawn at what it holds').toBeLessThanOrEqual(20 * 16 + 1);
  expect(note.getBoundingClientRect().width).toBeLessThan(grid().clientWidth / 2 - 50);
  expect(errors).toEqual([]);
});

test('a sweep across every width settles at each step, never loops and fills its frame', async () => {
  await mount(1100, <Seats />);
  // Coarse, to find where the column set changes; then a pixel at a time
  // across each change, both ways.
  const coarse = await sweep(range(1100, 400, 8));
  const edges = coarse.flatMap((step, i) => (i > 0 && step.heads !== coarse[i - 1]!.heads ? [step.width] : []));
  expect(edges.length, coarse.map((s) => `${s.width}: ${s.heads}`).join('\n')).toBeGreaterThanOrEqual(2);
  const steps = [...coarse];
  for (const edge of edges) {
    steps.push(...(await sweep(range(edge + 16, edge - 16, 1))));
    steps.push(...(await sweep(range(edge - 16, edge + 16, 1))));
  }
  steps.push(...(await sweep(range(400, 1100, 8))));
  expect(errors).toEqual([]);
  const busiest = steps.reduce((a, b) => (b.commits > a.commits ? b : a));
  expect(busiest.commits, `${busiest.width}px took ${busiest.commits} commits`).toBeLessThanOrEqual(12);
  // AND AT EVERY STEP the table reaches its frame's far edge.
  const gap = steps.reduce((a, b) => (b.shortfall > a.shortfall ? b : a));
  expect(gap.shortfall, `${gap.width}px: ${gap.heads}`).toBeLessThanOrEqual(1);
  expect(heads()).toEqual(EVERY_HEAD);
}, 120_000);

/** The narrowest width a freshly mounted grid draws Apps at, found by halving. */
async function appsBoundary(): Promise<number> {
  let [fits, short] = [1100, 500];
  while (fits - short > 1) {
    const mid = Math.round((fits + short) / 2);
    if ((await fresh(mid)).split(',').includes('Apps')) fits = mid;
    else short = mid;
  }
  return fits;
}

test('at a column\'s boundary it comes back after a narrowing, but not where its return costs the frame a scrollbar', async () => {
  const fits = await appsBoundary();
  const roomy = fits + 5;
  // Narrowed past the boundary by less than a scrollbar and widened back: Apps returns.
  await mount(roomy, <Seats />);
  expect(heads()).toContain('Apps');
  host!.style.width = `${fits - 15}px`;
  await settle();
  expect(heads()).not.toContain('Apps');
  host!.style.width = `${roomy}px`;
  await settle();
  expect(heads()).toEqual(EVERY_HEAD);
  // A page that is taller, and so carries a 15px scrollbar, while Apps is
  // drawn: Apps fits beside no scrollbar and not beside one, so it settles
  // without Apps rather than coming and going.
  const scrollbar = new MutationObserver(() => {
    host!.style.width = `${heads().includes('Apps') ? roomy - 15 : roomy}px`;
  });
  scrollbar.observe(grid(), { childList: true, subtree: true });
  host!.style.width = `${roomy - 15}px`;
  await frames(12);
  const before = commits;
  await frames(20);
  scrollbar.disconnect();
  expect(commits - before, `still changing at ${roomy}px: ${heads().join(', ')}`).toBe(0);
  expect(errors).toEqual([]);
}, 120_000);

/** Two prose columns, one of whose values measures just over the short-column bound on one line. */
interface Note {
  id: string;
  topic: string;
  body: string;
}

const NOTES: Note[] = [{ id: 'n', topic: 'Listings reviews replies', body: 'A longer note that wraps over two or more lines in its column' }];

const NOTE_COLUMNS: DataGridColumn<Note>[] = [
  { key: 'topic', header: 'Topic', overflow: 'wrap', cell: (n) => <span style={{ letterSpacing: '1.3px' }}>{n.topic}</span> },
  { key: 'body', header: 'Note', overflow: 'wrap', cell: (n) => n.body },
];

test('a column whose value sits at the short-column bound settles at every width, and React never hits #185', async () => {
  await mount(300, <DataGrid aria-label="Notes" rows={NOTES} columns={NOTE_COLUMNS} rowKey={(n) => n.id} />);
  expect(errors).toEqual([]);
  const steps = [...(await sweep(range(240, 720, 4))), ...(await sweep(range(720, 240, 4)))];
  expect(errors).toEqual([]);
  const busiest = steps.reduce((a, b) => (b.commits > a.commits ? b : a));
  expect(busiest.commits, `${busiest.width}px took ${busiest.commits} commits`).toBeLessThanOrEqual(12);
}, 120_000);
