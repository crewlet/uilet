/**
 * The shell's page region (`pageLabel`): the content column inside a labelled
 * region that hosts the overlays the screen opens, so a sheet opened from the
 * screen is modal to the page alone while the aside beside it stays operable.
 * The screen stays the content column's direct child.
 *
 * The region's accessibility contract is the one `LayerHost scope="region"`
 * keeps (Layer/LayerHost.test.tsx), asserted here through the shell's own
 * aside as the panel beside the page.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { useEffect, useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { Modal } from '../Modal/index.js';
import { SidePanel } from '../SidePanel/index.js';
import { AppShell } from './index.js';

afterEach(cleanup);

/** Counts the screen's mounts, so a test can tell a re-render from a remount. */
const mounts = { count: 0 };

function Screen() {
  useEffect(() => {
    mounts.count += 1;
  }, []);
  return (
    <section className="test-screen" aria-label="Integrations">
      <button type="button">A page control</button>
    </section>
  );
}

/**
 * A page beside the shell's aside column, as an application draws its page
 * beside an assistant: the page's sheet opens from a button in the aside.
 */
function PageBesideAside({
  paged = true,
  pageScope,
  onAsideClose = () => {},
}: {
  paged?: boolean;
  pageScope?: 'region' | 'document';
  onAsideClose?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <AppShell
      topbar={<AppShell.Topbar title="Integrations" />}
      pageLabel={paged ? 'Page' : undefined}
      pageScope={pageScope}
      aside={
        <SidePanel title="Ask Crewlet" onClose={onAsideClose} initialFocus="none">
          <button type="button" onClick={() => setOpen(true)}>
            Open the identity
          </button>
          <button type="button">Send</button>
        </SidePanel>
      }
      asideShape="column"
      asideLabel="Ask Crewlet"
      onAsideClose={onAsideClose}
    >
      <Screen />
      <Modal open={open} onClose={() => setOpen(false)} variant="sheet" title="Set up identity">
        <button type="button">Check</button>
      </Modal>
    </AppShell>
  );
}

const column = () => document.querySelector<HTMLElement>('.crewlet-app-shell__content')!;
const main = () => document.querySelector<HTMLElement>('.crewlet-app-shell__main')!;

// THE SCREEN STAYS THE COLUMN'S DIRECT CHILD, and the region wraps the column
// inside `main`. Mutation: wrap the screen (the 0.199.0 consumer pattern) and
// the first assertion fails.
test('the region wraps the content column, and the screen is still its direct child', () => {
  render(<PageBesideAside />);
  const region = screen.getByRole('region', { name: 'Page' });
  const screenRoot = screen.getByRole('region', { name: 'Integrations' });
  expect(screenRoot.parentElement).toBe(column());
  expect(region.contains(column())).toBe(true);
  expect(main().contains(region)).toBe(true);
  expect(region.classList.contains('crewlet-app-shell__page')).toBe(true);
  // The region's layer target is beside the column, inside the region.
  const target = region.querySelector<HTMLElement>(':scope > .crewlet-layer-host')!;
  expect(target.getAttribute('data-scope')).toBe('region');
  expect(target.getAttribute('data-takes')).toBe('all');
  expect(column().contains(target)).toBe(false);
});

// A SHEET IN THE PAGE REGION IS MODAL TO THE PAGE ALONE: its own controls go
// inert, the aside stays operable, and the sheet is not aria-modal.
// Mutation: make the whole document inert, or keep aria-modal, and this fails.
test('a sheet opened from the page covers the region and leaves the aside operable', async () => {
  render(<PageBesideAside />);
  const region = screen.getByRole('region', { name: 'Page' });
  const opener = screen.getByRole('button', { name: 'Open the identity' });
  opener.focus();
  fireEvent.click(opener);
  const sheet = screen.getByRole('dialog', { name: 'Set up identity' });
  expect(region.contains(sheet)).toBe(true);
  expect(column().contains(sheet)).toBe(false);
  expect(sheet.getAttribute('aria-modal')).toBeNull();
  expect(screen.getByText('A page control').closest('[inert]')).not.toBeNull();
  expect(sheet.closest('[inert]')).toBeNull();
  expect(screen.getByRole('button', { name: 'Send' }).closest('[inert]')).toBeNull();
  // FOCUS GOES INTO THE SHEET ON OPEN.
  await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true));
});

// KEYS FROM THE ASIDE ARE THE ASIDE'S: Tab is not pulled into the sheet, and
// Escape reaches the panel's own handler and leaves the sheet open. Escape
// from inside the sheet closes it, focus goes back to the opener in the
// aside, and the region is live again. Mutation: let the stack answer every
// key while a region sheet is up, and this fails.
test("keys from the aside stay the aside's; Escape in the sheet closes it and focus returns to the opener", async () => {
  const onAsideClose = vi.fn();
  render(<PageBesideAside onAsideClose={onAsideClose} />);
  const opener = screen.getByRole('button', { name: 'Open the identity' });
  opener.focus();
  fireEvent.click(opener);
  const sheet = screen.getByRole('dialog', { name: 'Set up identity' });
  await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true));

  const send = screen.getByRole('button', { name: 'Send' });
  send.focus();
  const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
  send.dispatchEvent(tab);
  expect(tab.defaultPrevented).toBe(false);
  expect(document.activeElement).toBe(send);
  fireEvent.keyDown(send, { key: 'Escape' });
  expect(onAsideClose).toHaveBeenCalledOnce();
  expect(screen.getByRole('dialog', { name: 'Set up identity' })).toBe(sheet);

  // Tab inside the sheet stays inside it.
  const check = screen.getByRole('button', { name: 'Check' });
  check.focus();
  const inside = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
  check.dispatchEvent(inside);
  expect(inside.defaultPrevented).toBe(true);
  expect(sheet.contains(document.activeElement)).toBe(true);

  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(onAsideClose).toHaveBeenCalledOnce();
  await waitFor(() => expect(document.activeElement).toBe(opener));
  expect(screen.getByText('A page control').closest('[inert]')).toBeNull();
});

// `pageScope="document"` IS THE WHOLE WINDOW'S, as without a region: the sheet
// is aria-modal and Escape from the aside closes it. The region stays a
// landmark and still takes anchored layers. Mutation: ignore the scope and
// this fails.
test('with pageScope="document" a sheet opened from the page is modal to the whole window', async () => {
  const onAsideClose = vi.fn();
  render(<PageBesideAside pageScope="document" onAsideClose={onAsideClose} />);
  const region = screen.getByRole('region', { name: 'Page' });
  expect(region.querySelector(':scope > .crewlet-layer-host')!.getAttribute('data-takes')).toBe('anchored');
  fireEvent.click(screen.getByRole('button', { name: 'Open the identity' }));
  const sheet = screen.getByRole('dialog', { name: 'Set up identity' });
  expect(sheet.getAttribute('aria-modal')).toBe('true');
  expect(region.contains(sheet)).toBe(false);
  fireEvent.keyDown(screen.getByRole('button', { name: 'Send' }), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(onAsideClose).not.toHaveBeenCalled();
});

// A HOST FOLLOWS ITS ASIDE'S SHAPE by changing the scope, which must not
// remount the screen (its state and its scroll position would go with it).
// Mutation: render a different element tree per scope, and this fails.
test('changing the scope keeps the screen mounted', () => {
  mounts.count = 0;
  const { rerender } = render(<PageBesideAside pageScope="region" />);
  const screenRoot = screen.getByRole('region', { name: 'Integrations' });
  rerender(<PageBesideAside pageScope="document" />);
  rerender(<PageBesideAside pageScope="region" />);
  expect(mounts.count).toBe(1);
  expect(screen.getByRole('region', { name: 'Integrations' })).toBe(screenRoot);
});

// WITHOUT A LABEL THE SHELL IS AS IT WAS: no region, and the column is
// `main`'s own child.
test('without pageLabel there is no page region, and the column is the scroller\'s child', () => {
  render(<PageBesideAside paged={false} />);
  expect(screen.queryByRole('region', { name: 'Page' })).toBeNull();
  expect(column().parentElement).toBe(main());
  expect(document.querySelector('.crewlet-layer-host')).toBeNull();
});

test('the shell with a page region has no accessibility violations, with the sheet closed or open', async () => {
  const run = async () => {
    const result = await axe.run(document.body, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      rules: { 'color-contrast': { enabled: false } },
      resultTypes: ['violations'],
    });
    return result.violations.map((violation) => violation.id);
  };
  render(<PageBesideAside />);
  expect(await run()).toEqual([]);
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Open the identity' }));
  });
  expect(screen.getByRole('dialog', { name: 'Set up identity' })).toBeDefined();
  expect(await run()).toEqual([]);
});
