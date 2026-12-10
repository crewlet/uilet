/**
 * The sign-in page's skyline stands at the foot of the window, edge to edge,
 * and never over the form: a form taller than the window scrolls to it, and
 * the column keeps the place it has without a backdrop.
 */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { AuthLayout } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function draw(backdrop: boolean, formHeight: number) {
  if (!host) {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  }
  flushSync(() =>
    root!.render(
      <AuthLayout title="Sign in" backdrop={backdrop ? 'skyline' : undefined} lit>
        <div style={{ height: formHeight }} />
      </AuthLayout>,
    ),
  );
  const main = document.querySelector<HTMLElement>('.crewlet-auth-layout')!;
  const column = document.querySelector<HTMLElement>('.crewlet-auth-layout__column')!;
  return { main, column, backdrop: document.querySelector<HTMLElement>('.crewlet-auth-layout__backdrop') };
}

test('on a wide window the towers stand at its foot, edge to edge, and the column keeps its place', async () => {
  await page.viewport(1440, 900);
  const before = draw(false, 200).column.getBoundingClientRect();
  const { main, column, backdrop } = draw(true, 200);
  expect(column.getBoundingClientRect().toJSON()).toEqual(before.toJSON());
  const towers = backdrop!.getBoundingClientRect();
  expect(towers.left).toBe(0);
  expect(towers.width).toBe(1440);
  expect(towers.bottom).toBe(900);
  expect(towers.height).toBe(168);
  expect(main.scrollHeight).toBe(main.clientHeight);
  expect(main.scrollWidth).toBe(main.clientWidth);
});

test('on a phone a form taller than the window starts at the top and scrolls to the towers under it', async () => {
  await page.viewport(390, 844);
  const before = draw(false, 1000).column.getBoundingClientRect();
  const { main, column, backdrop } = draw(true, 1000);
  expect(column.getBoundingClientRect().top).toBe(before.top);
  expect(backdrop!.getBoundingClientRect().height).toBe(112);
  expect(backdrop!.getBoundingClientRect().top).toBeGreaterThan(column.getBoundingClientRect().bottom);
  main.scrollTop = main.scrollHeight;
  expect(backdrop!.getBoundingClientRect().bottom).toBe(844);
  expect(main.scrollWidth).toBe(main.clientWidth);
});

test('past the drawing’s width the city scales up whole rather than ending short', async () => {
  await page.viewport(2880, 900);
  const { backdrop } = draw(true, 200);
  const towers = backdrop!.getBoundingClientRect();
  expect(towers.width).toBe(2880);
  expect(towers.height).toBeCloseTo((2880 * 168) / 2560, 0);
});
