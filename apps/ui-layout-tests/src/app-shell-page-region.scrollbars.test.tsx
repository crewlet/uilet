/**
 * A LIST AND DETAIL IN A FILL SCREEN KEEPS ITS GUTTER UNDER A PAGE REGION.
 *
 * Standing directly in a fill screen's content column, a `ListDetail` reaches
 * past the column's end pad to the sheet's edge, and its detail reserves its
 * scrollbar's gutter and keeps the screen's inset inside it (ListDetail.css).
 * A region wrapped around the screen hid it from that rule: the detail drew
 * `scrollbar-gutter: auto` and no end padding, so a scrollbar that appeared
 * narrowed the detail's content. The shell's page region (`pageLabel`) wraps
 * the column instead, so the screen is still its direct child.
 *
 * Runs on the browser that draws scrollbars in the layout (vitest.config.ts),
 * so the bleed counts a real gutter.
 */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { AppShell, ListDetail } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const ROWS = Array.from({ length: 60 }, (_, at) => `Setting ${String(at + 1)}`);

interface Drawn {
  /** The width the shell measured for a scrollbar. */
  gutter: number;
  /** The content column's start inset. */
  inset: number;
  listDetail: { marginRight: number; right: number };
  detail: { gutter: string; paddingRight: number };
  /** The scroller's right edge, which the bleed reaches. */
  sheetRight: number;
}

async function draw(paged: boolean): Promise<Drawn> {
  await page.viewport(1440, 900);
  host = document.createElement('div');
  host.style.cssText = 'height: 100vh;';
  document.body.append(host);
  root = createRoot(host);
  flushSync(() =>
    root!.render(
      <AppShell fill topbar={<AppShell.Topbar title="Integrations" />} pageLabel={paged ? 'Page' : undefined}>
        <ListDetail list={<p>GitHub</p>} showing="detail">
          {ROWS.map((row) => (
            <p key={row}>{row}</p>
          ))}
        </ListDetail>
      </AppShell>,
    ),
  );
  await document.fonts.ready;
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
  const shell = host.querySelector<HTMLElement>('.crewlet-app-shell')!;
  const column = host.querySelector<HTMLElement>('.crewlet-app-shell__content')!;
  const main = host.querySelector<HTMLElement>('.crewlet-app-shell__main')!;
  const listDetail = host.querySelector<HTMLElement>('.crewlet-list-detail')!;
  const detail = host.querySelector<HTMLElement>('.crewlet-list-detail__detail')!;
  const drawn: Drawn = {
    gutter: parseFloat(shell.style.getPropertyValue('--crewlet-app-shell-gutter')),
    inset: parseFloat(getComputedStyle(column).paddingLeft),
    listDetail: {
      marginRight: parseFloat(getComputedStyle(listDetail).marginRight),
      right: listDetail.getBoundingClientRect().right,
    },
    detail: {
      gutter: getComputedStyle(detail).scrollbarGutter,
      paddingRight: parseFloat(getComputedStyle(detail).paddingRight),
    },
    sheetRight: main.getBoundingClientRect().right,
  };
  flushSync(() => root!.unmount());
  host.remove();
  root = null;
  host = null;
  return drawn;
}

test('under a page region the detail reserves its gutter, keeps its end inset and bleeds to the sheet', async () => {
  const drawn = await draw(true);
  // A real gutter, so the bleed below is more than the inset alone.
  expect(drawn.gutter).toBeGreaterThan(0);
  expect(drawn.inset).toBeGreaterThan(0);
  expect(drawn.detail.gutter).toBe('stable');
  expect(drawn.detail.paddingRight).toBe(drawn.inset);
  expect(drawn.listDetail.marginRight).toBe(-(drawn.inset + drawn.gutter));
  expect(drawn.listDetail.right).toBe(drawn.sheetRight);
});

test('a page region changes nothing the list and detail draws', async () => {
  const without = await draw(false);
  const within = await draw(true);
  expect(within).toEqual(without);
});
