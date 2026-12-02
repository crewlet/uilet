/**
 * A tick of the thinking indicator's elapsed time changes one figure: the
 * line of words keeps its node, its running fade and shimmer, and its place,
 * and the time keeps its width while its count of figures holds.
 */
import { afterEach, expect, test } from 'vitest';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { ThinkingIndicator } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const frames = async (count: number) => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

test('a tick restarts no animation, moves no word and keeps the time one width', async () => {
  host = document.createElement('div');
  host.style.width = '360px';
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(<ThinkingIndicator status="Answering" elapsed="7s" />));
  await document.fonts.ready;
  await frames(3);

  const line = host.querySelector<HTMLElement>('.crewlet-thinking__status')!;
  const time = host.querySelector<HTMLElement>('.crewlet-thinking__elapsed')!;
  const running = line.getAnimations();
  expect(running.length).toBeGreaterThan(0);
  const lineBox = line.getBoundingClientRect();
  const timeWidth = time.getBoundingClientRect().width;
  // A word space after the words, not the indicator's wider gap.
  expect(time.getBoundingClientRect().left - lineBox.right).toBeCloseTo(4, 0);

  for (const tick of ['8s', '9s']) {
    flushSync(() => root!.render(<ThinkingIndicator status="Answering" elapsed={tick} />));
    await frames(2);
    expect(host.querySelector('.crewlet-thinking__status'), tick).toBe(line);
    // The same Animation objects, still running: nothing started over.
    expect(line.getAnimations(), tick).toEqual(running);
    expect(line.getBoundingClientRect().left, tick).toBe(lineBox.left);
    expect(line.getBoundingClientRect().width, tick).toBe(lineBox.width);
    expect(time.textContent, tick).toBe(tick);
    expect(time.getBoundingClientRect().width, tick).toBeCloseTo(timeWidth, 2);
  }
});
