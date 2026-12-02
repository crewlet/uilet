/**
 * A QUIET PLAN'S FINISHED STEPS RECEDE AND STAY LEGIBLE. Measured on the drawn
 * page, in both palettes: at rest a done step's words are the tertiary ink,
 * clearing 4.5:1 on the card they stand on, under a blur of half a pixel at
 * most, beside a crisp green check; under the pointer and with focus inside
 * the step both clear. A reader who asked for less transparency or more
 * contrast, or who reads in forced colors, gets the ink without the blur.
 */
import { afterEach, expect, test } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';
import { Card, Stepper, type StepperStep } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(async () => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  delete document.documentElement.dataset.theme;
  await userEvent.unhover(document.body);
});

const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const settled = () => Promise.all(document.getAnimations().map((animation) => animation.finished));

async function mount(node: ReactNode, theme: 'light' | 'dark' = 'light'): Promise<HTMLElement> {
  document.documentElement.dataset.theme = theme;
  await page.viewport(1280, 800);
  host = document.createElement('div');
  host.style.cssText = 'width: 390px;';
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(<Card>{node}</Card>));
  await document.fonts.ready;
  await frames();
  return host;
}

const PLAN: StepperStep[] = [
  { id: 'cloud', label: 'Connect Google Cloud', description: 'Crewlet · Integrations › Google', state: 'done' },
  {
    id: 'enabled',
    label: 'Turn Google Play on',
    description: 'Crewlet · Integrations › Google Play',
    state: 'done',
    body: <p style={{ margin: 0 }}>Saved. Google Play is on.</p>,
  },
  { id: 'budget', label: 'Raise the monthly budget', state: 'not-needed' },
  { id: 'reader', label: 'Invite the company reader', description: 'Outside · Play Console', state: 'next' },
  { id: 'agents', label: 'Turn agents on', description: 'Crewlet · Google Play › Agents', state: 'waiting' },
];

function Plan() {
  return <Stepper variant="plan" density="compact" settled="quiet" label="Plan" steps={PLAN} current="reader" collapseDone />;
}

/** A computed colour as linear-light channels: `rgb()`, `color(srgb …)` or `color(srgb-linear …)`. */
function linear(css: string): [number, number, number] {
  const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const rgb = /^rgba?\(([\d.]+),?\s*([\d.]+),?\s*([\d.]+)/.exec(css);
  if (rgb) return [toLinear(+rgb[1]! / 255), toLinear(+rgb[2]! / 255), toLinear(+rgb[3]! / 255)];
  const space = /^color\((srgb-linear|srgb)\s+([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)/.exec(css);
  if (!space) throw new Error(`unread colour ${css}`);
  const ch = [+space[2]!, +space[3]!, +space[4]!].map((c) => Math.min(1, Math.max(0, c)));
  return (space[1] === 'srgb' ? ch.map(toLinear) : ch) as [number, number, number];
}

function contrast(a: string, b: string): number {
  const lum = ([r, g, bl]: [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  const [x, y] = [lum(linear(a)), lum(linear(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The first opaque background behind an element: what its words are read against. */
function ground(element: Element): string {
  for (let at: Element | null = element; at; at = at.parentElement) {
    const fill = getComputedStyle(at).backgroundColor;
    if (!/^rgba\(.*,\s*0\)$|^transparent$/.test(fill)) return fill;
  }
  return getComputedStyle(document.body).backgroundColor;
}

/** What a token resolves to on this page, as a computed colour. */
function tokenColour(name: string): string {
  const probe = document.createElement('i');
  probe.style.color = `var(${name})`;
  host!.append(probe);
  const out = getComputedStyle(probe).color;
  probe.remove();
  return out;
}

/** A blur's radius in pixels, 0 for no filter. */
function blur(element: Element): number {
  const filter = getComputedStyle(element).filter;
  if (filter === 'none') return 0;
  const radius = /^blur\(([\d.]+)px\)$/.exec(filter);
  if (!radius) throw new Error(`unread filter ${filter}`);
  return Number(radius[1]);
}

const step = (state: string, nth = 0) => host!.querySelectorAll<HTMLElement>(`.crewlet-stepper__step--${state}`)[nth]!;
const title = (item: Element) => item.querySelector<HTMLElement>('.crewlet-stepper__title')!;
const words = (item: Element) => item.querySelector<HTMLElement>('.crewlet-stepper__label')!;

for (const theme of ['light', 'dark'] as const) {
  // Mutation: drop the tertiary ink for an opacity, or lift the blur past
  // half a pixel, and the measure fails.
  test(`a done step at rest is the tertiary ink at 4.5:1 or more under half a pixel of blur, beside a green check (${theme})`, async () => {
    await mount(<Plan />, theme);
    const tertiary = tokenColour('--color-text-tertiary');
    const green = tokenColour('--color-feedback-success-ink');
    for (const item of [step('done', 0), step('done', 1), step('not-needed')]) {
      for (const line of [words(item), item.querySelector('.crewlet-stepper__description')].filter(Boolean) as Element[]) {
        expect(getComputedStyle(line).color).toBe(tertiary);
        expect(contrast(getComputedStyle(line).color, ground(line)), `${line.textContent} on ${ground(line)}`).toBeGreaterThanOrEqual(4.5);
      }
      const radius = blur(title(item));
      expect(radius).toBeGreaterThan(0);
      expect(radius).toBeLessThanOrEqual(0.5);
      const mark = item.querySelector('.crewlet-stepper__mark')!;
      expect(getComputedStyle(mark).color).toBe(green);
      expect(blur(mark)).toBe(0);
    }
    // The step under way and the one waiting are drawn as without the option.
    for (const item of [step('next'), step('waiting')]) expect(blur(title(item))).toBe(0);
  });
}

// UNDER THE POINTER a done step's words clear: no blur, and the done row's own
// secondary ink again. Mutation: key the clearing on the title alone and a
// pointer over the step's mark leaves the words blurred.
test('a done step clears under the pointer', async () => {
  await mount(<Plan />);
  const item = step('done', 0);
  await userEvent.hover(item.querySelector('.crewlet-stepper__mark')!);
  await settled();
  expect(blur(title(item))).toBe(0);
  expect(getComputedStyle(words(item)).color).toBe(tokenColour('--color-text-secondary'));
  // The neighbour, not under the pointer, stays quiet.
  expect(blur(title(step('done', 1)))).toBeGreaterThan(0);
  await userEvent.unhover(item);
  await settled();
  expect(blur(title(item))).toBeGreaterThan(0);
});

// WITH FOCUS INSIDE the step, on the toggle that opens its folded body, its
// words clear; when focus leaves, they recede again.
test('a done step clears while focus is inside it', async () => {
  await mount(<Plan />);
  const item = step('done', 1);
  const toggle = item.querySelector<HTMLButtonElement>('.crewlet-stepper__toggle')!;
  toggle.focus();
  await frames();
  await settled();
  expect(item.matches(':focus-within')).toBe(true);
  expect(blur(toggle)).toBe(0);
  expect(getComputedStyle(words(item)).color).toBe(tokenColour('--color-text-secondary'));
  toggle.blur();
  await frames();
  await settled();
  expect(blur(toggle)).toBeGreaterThan(0);
});

// THE BODY IS THE STEP'S OWN CONTENT, drawn as given: opened, it is not blurred.
test('an opened done step keeps its body clear', async () => {
  await mount(<Plan />);
  const item = step('done', 1);
  await userEvent.click(item.querySelector('.crewlet-stepper__toggle')!);
  await userEvent.unhover(item);
  (document.activeElement as HTMLElement | null)?.blur();
  await frames();
  await settled();
  const body = item.querySelector<HTMLElement>('.crewlet-stepper__body')!;
  expect(body.hidden).toBe(false);
  expect(blur(body)).toBe(0);
  expect(blur(title(item))).toBeGreaterThan(0);
});

// THE PREFERENCES THAT REFUSE A SOFTENED EDGE keep the tertiary ink alone.
for (const feature of [
  { name: 'prefers-reduced-transparency', value: 'reduce' },
  { name: 'prefers-contrast', value: 'more' },
  { name: 'forced-colors', value: 'active' },
]) {
  test(`under ${feature.name}: ${feature.value} a done step has no blur`, async () => {
    await mount(<Plan />);
    const media = (features: { name: string; value: string }[]) => cdp().send('Emulation.setEmulatedMedia', { features });
    await media([feature]);
    try {
      expect(matchMedia(`(${feature.name}: ${feature.value})`).matches).toBe(true);
      await frames();
      await settled();
      expect(blur(title(step('done', 0)))).toBe(0);
      if (feature.name !== 'forced-colors') {
        expect(getComputedStyle(words(step('done', 0))).color).toBe(tokenColour('--color-text-tertiary'));
      }
    } finally {
      await media([]);
    }
  });
}
