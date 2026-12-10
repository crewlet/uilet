/**
 * A SKYLINE CHIP AS A BROWSER PAINTS IT: the live dot is the live state's
 * line, and the hovered chip draws its tag's own hover line, in every tone the
 * chips take.
 */
import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { Skyline, type SkylineItem } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(async () => {
  await userEvent.unhover(document.body);
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const items: SkylineItem[] = [
  { id: 'alder', label: 'Alder Works', value: 14, live: 5 },
  { id: 'birch', label: 'Birch Studio', value: 9, live: 0, attention: true },
  { id: 'cedar', label: 'Cedar Labs', value: 3, live: 0, state: 'quiet' },
];

/** The colour a declaration computes to, read off a probe in the same place. */
function painted(parent: Element, property: 'background-color' | 'border-color', value: string): string {
  const probe = document.createElement('span');
  probe.style.setProperty(property === 'border-color' ? 'border' : 'background', property === 'border-color' ? `1px solid ${value}` : value);
  parent.append(probe);
  const colour = getComputedStyle(probe).getPropertyValue(property === 'border-color' ? 'border-top-color' : property);
  probe.remove();
  return colour;
}

test("a running chip's dot is the live state's line, and a hovered chip draws its tag's hover line", async () => {
  await page.viewport(1024, 600);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(<Skyline label="Your places" items={items} currentId="alder" layout="chips" />));

  const dot = host.querySelector('.crewlet-status-dot--live')!;
  expect(getComputedStyle(dot).backgroundColor).toBe(painted(dot.parentElement!, 'background-color', 'var(--color-feedback-live-line)'));

  const chips = [...host.querySelectorAll<HTMLElement>('.crewlet-skyline__chip')];
  expect(chips).toHaveLength(3);
  for (const chip of chips) {
    const tag = chip.querySelector<HTMLElement>('.crewlet-tag')!;
    await userEvent.hover(chip);
    expect(getComputedStyle(tag).borderTopColor).toBe(painted(tag, 'border-color', 'var(--crewlet-tag-line)'));
  }
});
