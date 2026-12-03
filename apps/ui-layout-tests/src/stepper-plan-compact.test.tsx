/**
 * A COMPACT PLAN KEEPS ITS STEPS APART AND JOINED: a step's gap between every
 * two steps, closed or with a section open in one, and a hairline that runs
 * from each mark to the next past an open body. Under `stateTags` the
 * progress chips go, a failed step keeps its chip, and every state stays in
 * its step's accessible name.
 */
import { afterEach, expect, test } from 'vitest';
import { cdp, page } from 'vitest/browser';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';
import { Button, Card, Stepper, STEPPER_PLAN_LABELS, STEPPER_PLAN_STATES, type StepperStep } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  delete document.documentElement.dataset.theme;
});

const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

async function mount(node: ReactNode, theme: 'light' | 'dark' = 'light'): Promise<HTMLElement> {
  document.documentElement.dataset.theme = theme;
  await page.viewport(1280, 800);
  host = document.createElement('div');
  host.style.cssText = 'width: 390px;';
  document.body.append(host);
  root = createRoot(host);
  flushSync(() =>
    root!.render(
      <Card>
        <Card.Body>{node}</Card.Body>
      </Card>,
    ),
  );
  await document.fonts.ready;
  await frames();
  return host;
}

/** What a length token resolves to on this page, in pixels. */
function tokenLength(name: string): number {
  const probe = document.createElement('i');
  probe.style.cssText = `display: block; height: var(${name});`;
  host!.append(probe);
  const out = probe.getBoundingClientRect().height;
  probe.remove();
  return out;
}

/** What a colour token resolves to on this page, as a computed colour. */
function tokenColour(name: string): string {
  const probe = document.createElement('i');
  probe.style.color = `var(${name})`;
  host!.append(probe);
  const out = getComputedStyle(probe).color;
  probe.remove();
  return out;
}

/** A step's own section, as an assistant's plan opens one under the step to do now. */
const SECTION = (
  <Card>
    <Card.Body>
      <p style={{ margin: 0 }}>Invite the reader with View app information for all apps, then check again.</p>
      <Button size="small" variant="primary">
        Check again
      </Button>
    </Card.Body>
  </Card>
);

function plan(open: boolean): StepperStep[] {
  return [
    { id: 'cloud', label: 'Connect Google Cloud', state: 'done' },
    { id: 'enabled', label: 'Turn Google Play on', state: 'done', body: <p style={{ margin: 0 }}>Saved.</p> },
    {
      id: 'reader',
      label: 'Invite the company reader',
      description: 'Outside · Play Console',
      state: 'next',
      body: open ? SECTION : undefined,
    },
    { id: 'agents', label: 'Turn agents on', state: 'waiting' },
    { id: 'signin', label: 'Sign in as a Play Console admin', state: 'optional' },
  ];
}

function Plan({ open }: { open: boolean }) {
  return (
    <Stepper
      variant="plan"
      density="compact"
      settled="quiet"
      label="Finish setting up Google Play"
      steps={plan(open)}
      current="reader"
      collapseDone
    />
  );
}

const items = () => [...host!.querySelectorAll<HTMLElement>('.crewlet-stepper__step')];
const box = (element: Element) => element.getBoundingClientRect();
const mark = (item: Element) => box(item.querySelector('.crewlet-stepper__mark')!);

/** The hairline a step draws to the next one, as a box on the page. */
function connector(item: HTMLElement): { top: number; bottom: number; centre: number; width: number } {
  const style = getComputedStyle(item, '::after');
  expect(style.content, 'the step draws a connector').not.toBe('none');
  const at = box(item);
  const top = at.top + Number.parseFloat(style.top);
  const left = at.left + Number.parseFloat(style.left);
  const width = Number.parseFloat(style.width);
  return { top, bottom: top + Number.parseFloat(style.height), centre: left + width / 2, width };
}

for (const open of [false, true]) {
  // Mutation: drop the compact plan's gap and every pair stands flush, 0px apart.
  test(`a compact plan sets its steps a step's gap apart (${open ? 'a section open' : 'every step closed'})`, async () => {
    await mount(<Plan open={open} />);
    const gap = tokenLength('--spacing-2');
    const block = tokenLength('--spacing-1');
    expect(gap).toBeGreaterThan(0);
    const steps = items();
    for (let index = 0; index < steps.length - 1; index += 1) {
      const [above, below] = [box(steps[index]!), box(steps[index + 1]!)];
      expect(below.top - above.bottom, `between step ${index + 1} and ${index + 2}`).toBeCloseTo(gap, 1);
    }
    // The lifted step stands clear of the words of the steps beside it: their
    // row's padding and the gap, where it stood one padding away.
    const current = host!.querySelector<HTMLElement>('[aria-current="step"]')!;
    const row = box(current.querySelector('.crewlet-stepper__row')!);
    const before = box(current.previousElementSibling!.querySelector('.crewlet-stepper__title')!);
    const after = box(current.nextElementSibling!.querySelector('.crewlet-stepper__title')!);
    expect(row.top - before.bottom).toBeCloseTo(block + gap, 1);
    expect(after.top - row.bottom).toBeCloseTo(block + gap, 1);
    if (open) expect(box(current.querySelector('.crewlet-stepper__body')!).height).toBeGreaterThan(0);
  });
}

for (const theme of ['light', 'dark'] as const) {
  for (const open of [false, true]) {
    // Mutation: let the hairline stop at its own step's edge, as it did, and a
    // closed pair draws none (0px) while an open step's falls short of the next mark.
    test(`every mark is joined to the next by a visible hairline (${open ? 'a section open' : 'every step closed'}, ${theme})`, async () => {
      await mount(<Plan open={open} />, theme);
      const clearance = tokenLength('--spacing-1');
      const rule = tokenColour('--color-border-strong');
      const steps = items();
      expect(getComputedStyle(steps.at(-1)!, '::after').content, 'nothing trails the last step').toBe('none');
      for (let index = 0; index < steps.length - 1; index += 1) {
        const item = steps[index]!;
        const line = connector(item);
        const [from, to] = [mark(item), mark(steps[index + 1]!)];
        const name = `from step ${index + 1} to ${index + 2}`;
        expect(line.bottom - line.top, name).toBeGreaterThan(0);
        expect(line.top - from.bottom, name).toBeCloseTo(clearance, 1);
        expect(to.top - line.bottom, name).toBeCloseTo(clearance, 1);
        // A one pixel line on an even mark: its pixel column holds the mark's centre.
        expect(Math.abs(line.centre - (from.left + from.width / 2)), name).toBeLessThanOrEqual(line.width / 2);
        expect(line.width, name).toBeGreaterThanOrEqual(1);
        expect(getComputedStyle(item, '::after').backgroundColor, name).toBe(rule);
      }
      if (open) {
        const current = host!.querySelector<HTMLElement>('[aria-current="step"]')!;
        expect(connector(current).bottom).toBeGreaterThan(box(current.querySelector('.crewlet-stepper__body')!).bottom);
      }
    });
  }
}

/** The page's pixels under the host, read from a screenshot. */
async function pixels(): Promise<(x: number, y: number) => [number, number, number]> {
  const shot = await page.screenshot({ element: host!, save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${shot}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const origin = box(host!);
  const scale = image.width / origin.width;
  return (x, y) => {
    const data = context.getImageData(Math.floor((x - origin.left) * scale), Math.floor((y - origin.top) * scale), 1, 1).data;
    return [data[0]!, data[1]!, data[2]!];
  };
}

for (const theme of ['light', 'dark'] as const) {
  // PAINTED, NOT ONLY LAID OUT: beside the open section, in the lifted row, and
  // across the gap under it, the hairline's pixels differ from the ground a
  // few pixels to its side. Mutation: draw the lifted row over the hairline
  // and the samples beside the section match the ground.
  test(`the hairline past an open section is painted over the lifted row and across the gap (${theme})`, async () => {
    await mount(<Plan open />, theme);
    const current = host!.querySelector<HTMLElement>('[aria-current="step"]')!;
    const line = connector(current);
    const next = mark(current.nextElementSibling!);
    const body = box(current.querySelector('.crewlet-stepper__body')!);
    const read = await pixels();
    const x = Math.floor(line.centre);
    const differs = (y: number) => {
      const [on, off] = [read(x, y), read(x + 4, y)];
      return Math.abs(on[0] - off[0]) + Math.abs(on[1] - off[1]) + Math.abs(on[2] - off[2]);
    };
    for (const y of [(body.top + body.bottom) / 2, box(current).bottom + 1, next.top - tokenLength('--spacing-1') - 1]) {
      expect(differs(Math.floor(y)), `at ${Math.floor(y)}`).toBeGreaterThan(6);
    }
  });
}

/** Every state once, and a revision chip on the waiting step. */
function oneOfEach(): StepperStep[] {
  return STEPPER_PLAN_STATES.map((state) => ({
    id: state,
    label: `Step ${state}`,
    state,
    until: state === 'set-aside' ? 'Back Wed 2 Dec' : undefined,
    mark: state === 'waiting' ? 'new' : undefined,
  }));
}

const DRAWN = new Set(['done', 'failed', 'not-needed', 'optional', 'skipped']);

// Mutation: hide the state node with `display: none` (it leaves the name),
// leave it in the flow (it pushes the revision chip a gap along), or hide
// Failed (the failed step reads as failed by its cross alone).
test('under stateTags="except-progress" no progress chip is drawn, Failed and the rest are, and a hidden one takes no room', async () => {
  await mount(<Stepper variant="plan" density="compact" stateTags="except-progress" label="Plan" steps={oneOfEach()} current="next" />);
  const gap = tokenLength('--spacing-2');
  for (const state of STEPPER_PLAN_STATES) {
    const item = host!.querySelector<HTMLElement>(`.crewlet-stepper__step--${state}`)!;
    const chip = item.querySelector<HTMLElement>('[id$="-state"] .crewlet-tag');
    const words = item.querySelector<HTMLElement>(`[id$="-state"]`)!;
    if (DRAWN.has(state)) {
      expect(chip, state).not.toBeNull();
      expect(box(chip!).width, state).toBeGreaterThan(1);
      continue;
    }
    expect(chip, state).toBeNull();
    expect(box(words).width * box(words).height, state).toBeLessThanOrEqual(1);
    expect(getComputedStyle(words).position, state).toBe('absolute');
    expect(words.textContent, state).toContain(STEPPER_PLAN_LABELS[state]);
    const title = box(item.querySelector('.crewlet-stepper__title')!);
    expect(title.height, state).toBeCloseTo(box(item.querySelector('.crewlet-stepper__mark')!).height, 0);
  }
  // The waiting step's revision chip stands one gap after its words.
  const waiting = host!.querySelector<HTMLElement>('.crewlet-stepper__step--waiting')!;
  const label = box(waiting.querySelector('.crewlet-stepper__label')!);
  const revision = box(waiting.querySelector('.crewlet-stepper__revision')!);
  expect(revision.left - label.right).toBeCloseTo(gap, 0);
});

interface FrameTree {
  frame: { id: string };
  childFrames?: FrameTree[];
}

interface AXNode {
  role?: { value?: string };
  name?: { value?: string };
  ignored?: boolean;
}

/**
 * Each list item's accessible name, as Chromium's own accessibility tree
 * computes it, over every frame: the suite runs the test page in a frame of
 * the runner's page, and a tree read without a frame is the runner's.
 */
async function listItemNames(): Promise<string[]> {
  const session = cdp();
  await session.send('Accessibility.enable');
  try {
    const { frameTree } = (await session.send('Page.getFrameTree')) as { frameTree: FrameTree };
    const frames: string[] = [];
    const walk = (tree: FrameTree) => {
      frames.push(tree.frame.id);
      tree.childFrames?.forEach(walk);
    };
    walk(frameTree);
    const names: string[] = [];
    for (const frameId of frames) {
      const { nodes } = (await session.send('Accessibility.getFullAXTree', { frameId })) as { nodes: AXNode[] };
      for (const node of nodes) if (!node.ignored && node.role?.value === 'listitem') names.push(node.name?.value ?? '');
    }
    return names;
  } finally {
    await session.send('Accessibility.disable');
  }
}

// A CHIP NOT DRAWN IS STILL SAID: each step's name, as the browser computes
// it, is the one it has with every chip drawn, its state's words included.
// Mutation: drop the hidden words and the next, waiting and checking steps lose
// their state from their name.
test('under stateTags="except-progress" every step is still named with its state', async () => {
  const draw = (stateTags: 'all' | 'except-progress') => (
    <Stepper variant="plan" density="compact" stateTags={stateTags} label="Plan" steps={oneOfEach()} current="next" />
  );
  await mount(draw('all'));
  const drawn = await listItemNames();
  flushSync(() =>
    root!.render(
      <Card>
        <Card.Body>{draw('except-progress')}</Card.Body>
      </Card>,
    ),
  );
  await frames();
  expect(host!.querySelectorAll('[id$="-state"] .crewlet-tag')).toHaveLength(DRAWN.size);
  const said = await listItemNames();
  // Chromium sets a space before a comma clipped in its own box; a reader does not hear it.
  const spoken = (names: string[]) => names.map((name) => name.replace(/\s+,/g, ','));
  expect(spoken(said)).toEqual(spoken(drawn));
  expect(said).toHaveLength(STEPPER_PLAN_STATES.length);
  for (const [index, state] of STEPPER_PLAN_STATES.entries()) {
    expect(said[index], state).toMatch(new RegExp(`^Step ${state}\\b.*\\b${STEPPER_PLAN_LABELS[state]}\\b`));
  }
  // The query a test or an assistive technology makes by name still finds them.
  expect(page.getByRole('listitem', { name: /^Step next\b.*\bNext$/ }).query()).not.toBeNull();
  expect(page.getByRole('listitem', { name: /^Step waiting\b.*\bWaiting\b.*\bNew$/ }).query()).not.toBeNull();
});
