/**
 * NOTHING IN THE SHELL'S CONTENT COLUMN PAINTS OVER THE PAGE REGION'S LAYER.
 *
 * The region's layer target sticks to the scroller's view, and a sticky box is
 * a stacking context of its own, so every surface drawn in it is painted at
 * the target's level. A box in the column with a z-index of its own, such as a
 * grid's sticky head, painted over a sheet or a panel opened in the region.
 * These tests hit-test the stuck head's place with a surface open over it.
 */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';
import { AppShell, Button, DataGrid, Modal, Popover } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const settled = () => Promise.all(document.getAnimations().map((animation) => animation.finished));

async function mount(node: ReactNode): Promise<void> {
  await page.viewport(1280, 800);
  host = document.createElement('div');
  host.style.cssText = 'height: 100vh;';
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(node));
  await document.fonts.ready;
  await frames();
  await settled();
}

async function render(node: ReactNode): Promise<void> {
  flushSync(() => root!.render(node));
  await frames();
  await settled();
}

const part = (name: string) => host!.querySelector<HTMLElement>(`.crewlet-app-shell__${name}`)!;
const rect = (element: Element) => element.getBoundingClientRect();

interface Agent {
  id: string;
}

const AGENTS: Agent[] = Array.from({ length: 60 }, (_, at) => ({ id: `agent-${String(at + 1)}` }));

const COLUMNS = [
  { key: 'agent', header: 'Agent', cell: (agent: Agent) => agent.id },
  { key: 'on', header: 'On', cell: () => 'Yes' },
  { key: 'access', header: 'Access', cell: () => 'Read' },
  { key: 'status', header: 'Status', cell: () => 'Idle' },
];

/** A screen with a long agents grid under a short introduction, and what the test opens over it. */
function Screen({ sheet = false, panel = false }: { sheet?: boolean; panel?: boolean }) {
  return (
    <AppShell topbar={<AppShell.Topbar title="Agents" />} pageLabel="Page">
      <p>Every agent in the company, and what each may reach.</p>
      {/*
        Stuck low in the view once scrolled, so a panel opened above it, as
        tall as the room there, rises over the stuck head to the view's top.
      */}
      <div style={{ position: 'sticky', top: 560, alignSelf: 'start' }}>
        <Popover
          open={panel}
          side="top"
          height="layer"
          role="none"
          entrance="instant"
          trigger={() => <Button>Filter</Button>}
        >
          <div style={{ height: 1000, width: 240 }}>The filter</div>
        </Popover>
      </div>
      <DataGrid aria-label="Agents" rows={AGENTS} rowKey={(agent) => agent.id} columns={COLUMNS} />
      <Modal open={sheet} onClose={() => {}} variant="sheet" title="Edit access">
        <p>Choose what the agent may reach.</p>
      </Modal>
    </AppShell>
  );
}

/** Scrolls the screen until the grid's head is stuck to the top of the view, and answers its rectangle. */
async function stickHead(): Promise<DOMRect> {
  const main = part('main');
  const grid = host!.querySelector<HTMLElement>('.crewlet-data-grid')!;
  main.scrollTop = rect(grid).top - rect(main).top + 400;
  await frames();
  expect(main.scrollTop).toBeGreaterThan(0);
  const head = rect(host!.querySelector('.crewlet-data-grid__head')!);
  // Stuck: the head stands at the view's top while the grid's own top has scrolled past it.
  expect(Math.abs(head.top - rect(main).top)).toBeLessThanOrEqual(1);
  expect(rect(grid).top).toBeLessThan(head.top - 100);
  return head;
}

/** The topmost element painted at a point, with the region's content hit-testable. */
function paintedAt(x: number, y: number): Element | null {
  // A covered region's content is inert, and hit-testing passes over an inert
  // box as if it were not drawn: lifted for the probe, so the probe answers
  // what is PAINTED there rather than what is clickable.
  const content = host!.querySelector<HTMLElement>('.crewlet-layer-region__content')!;
  const inert = content.inert;
  content.inert = false;
  try {
    return document.elementFromPoint(x, y);
  } finally {
    content.inert = inert;
  }
}

/** The middle of the part of the head that `over` also covers. */
function overlap(head: DOMRect, over: DOMRect): { x: number; y: number } {
  const left = Math.max(head.left, over.left);
  const right = Math.min(head.right, over.right);
  const top = Math.max(head.top, over.top);
  const bottom = Math.min(head.bottom, over.bottom);
  expect(right - left).toBeGreaterThan(20);
  expect(bottom - top).toBeGreaterThan(10);
  return { x: (left + right) / 2, y: (top + bottom) / 2 };
}

// WITH NOTHING OPEN, the stuck head paints over the rows that scroll under it.
test('a stuck grid head paints over the rows under it while nothing is open', async () => {
  await mount(<Screen />);
  const head = await stickHead();
  const at = paintedAt(head.left + head.width / 2, head.top + head.height / 2);
  expect(at?.closest('.crewlet-data-grid__head')).not.toBeNull();
});

// A SHEET OPENED IN THE REGION covers the stuck head: the sheet where the two
// meet, and the veil over the rest of the head. Mutation: take the column's
// isolation away, and the head is painted over both.
test('a sheet opened in the page region paints over the stuck grid head', async () => {
  await mount(<Screen />);
  await stickHead();
  await render(<Screen sheet />);
  const head = rect(host!.querySelector('.crewlet-data-grid__head')!);
  const sheet = document.querySelector<HTMLElement>('.crewlet-modal')!;
  const veil = document.querySelector<HTMLElement>('.crewlet-modal-overlay')!;
  expect(part('page').contains(sheet)).toBe(true);

  const onSheet = overlap(head, rect(sheet));
  expect(sheet.contains(paintedAt(onSheet.x, onSheet.y))).toBe(true);

  const shade = rect(veil);
  const onVeil = overlap(head, new DOMRect(shade.left, shade.top, rect(sheet).left - shade.left, shade.height));
  expect(paintedAt(onVeil.x, onVeil.y)).toBe(veil);
});

// A PANEL OPENED IN THE REGION, which leaves the page operable, so nothing is
// inert: a popover drawn up over the stuck head is on top where the two meet.
test('a popover opened in the page region paints over the stuck grid head', async () => {
  await mount(<Screen />);
  await stickHead();
  const main = part('main');
  await render(<Screen panel />);
  const panel = document.querySelector<HTMLElement>('.crewlet-popover')!;
  expect(part('page').contains(panel)).toBe(true);
  expect(main.scrollTop).toBeGreaterThan(0);
  const at = overlap(rect(host!.querySelector('.crewlet-data-grid__head')!), rect(panel));
  expect(panel.contains(paintedAt(at.x, at.y))).toBe(true);
});
