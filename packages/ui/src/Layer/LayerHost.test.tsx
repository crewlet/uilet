import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { Modal } from '../Modal/index.js';
import { Select } from '../Select/index.js';
import { TreeGrid } from '../TreeGrid/index.js';
import { LayerHost, useEscapeWithin } from './index.js';

afterEach(cleanup);

const COLUMNS = [
  { key: 'name', header: 'Name' },
  { key: 'pick', header: 'Runs on' },
];

/** A grid whose second cell opens a dialog, or holds a picker. */
function Grid({ cell }: { cell: 'dialog' | 'select' }) {
  const [open, setOpen] = useState(false);
  return (
    <TreeGrid
      label="Who runs"
      columns={COLUMNS}
      rows={[{ id: 'advisor', label: 'Advisor' }]}
      cellHasControl={() => true}
      renderCell={(id, column) =>
        column === 1 ? (
          id
        ) : cell === 'dialog' ? (
          <>
            <button type="button" onClick={() => setOpen(true)}>
              Move
            </button>
            <Modal open={open} onClose={() => setOpen(false)} title="Move Advisor?">
              <p>Moves at its next turn.</p>
            </Modal>
          </>
        ) : (
          <Select ariaLabel="Model" value="a" options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} onChange={() => {}} />
        )
      }
    />
  );
}

const gridHost = () => document.querySelector('.crewlet-tree-grid__layer')!;

test('a dialog opened in a tree grid cell sits over the screen, not inside the grid', () => {
  render(<Grid cell="dialog" />);
  fireEvent.click(screen.getByRole('button', { name: 'Move' }));
  const dialog = screen.getByRole('dialog', { name: 'Move Advisor?' });
  const overlay = dialog.closest('.crewlet-modal-overlay')!;
  expect(overlay.parentElement).toBe(document.body);
  expect(overlay.classList.contains('crewlet-modal-overlay--fixed')).toBe(true);
  expect(gridHost().contains(dialog)).toBe(false);
});

test('a host that takes all layers, a fullscreen surface, still holds its own dialog', () => {
  function Surface() {
    return (
      <LayerHost className="surface">
        <Modal open onClose={() => {}} title="Inside">
          <p>Held by the surface.</p>
        </Modal>
      </LayerHost>
    );
  }
  render(<Surface />);
  const overlay = screen.getByRole('dialog', { name: 'Inside' }).closest('.crewlet-modal-overlay')!;
  expect(overlay.parentElement!.classList.contains('surface')).toBe(true);
  expect(overlay.classList.contains('crewlet-modal-overlay--in-host')).toBe(true);
});

test('a dialog in a tree grid inside a fullscreen surface goes to the surface, past the grid', () => {
  render(
    <LayerHost className="surface">
      <Grid cell="dialog" />
    </LayerHost>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Move' }));
  const overlay = screen.getByRole('dialog').closest('.crewlet-modal-overlay')!;
  expect(overlay.parentElement!.classList.contains('surface')).toBe(true);
});

test('a picker opened in a tree grid cell still opens in the grid\'s own host', () => {
  render(<Grid cell="select" />);
  act(() => {
    fireEvent.click(screen.getByRole('combobox', { name: 'Model' }));
  });
  const list = screen.getByRole('listbox');
  expect(gridHost().contains(list)).toBe(true);
  expect(gridHost().getAttribute('data-takes')).toBe('anchored');
});

/**
 * A page region beside a panel the reader keeps using, as an application
 * draws its page beside an assistant's drawer: the page's sheet opens from a
 * button in the panel.
 */
function PageBesidePanel({ scope, onPanelEscape }: { scope: 'document' | 'region'; onPanelEscape?: () => void }) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);
  useEscapeWithin(panel, onPanelEscape);
  const sheet = (
    <Modal open={open} onClose={() => setOpen(false)} variant="sheet" title="Set up identity">
      <button type="button">Check</button>
    </Modal>
  );
  return (
    <div>
      {scope === 'region' ? (
        <LayerHost scope="region" label="Page" className="page">
          <button type="button">A page control</button>
          {sheet}
        </LayerHost>
      ) : (
        <LayerHost className="page">
          <button type="button">A page control</button>
          {sheet}
        </LayerHost>
      )}
      <aside ref={panel} aria-label="Assistant">
        <button type="button" onClick={() => setOpen(true)}>
          Open the identity
        </button>
        <button type="button">Send</button>
      </aside>
    </div>
  );
}

// A REGION HOST'S SHEET IS MODAL TO ITS REGION ALONE: the region is a
// labelled landmark whose own controls go inert under the sheet, the panel
// beside it stays operable, and the sheet is not aria-modal. Mutation: make
// the whole document inert, or keep aria-modal, and this fails.
test('a sheet in a region host covers its region and leaves the panel beside it operable', async () => {
  render(<PageBesidePanel scope="region" />);
  const region = screen.getByRole('region', { name: 'Page' });
  expect(region.classList.contains('page')).toBe(true);
  const opener = screen.getByRole('button', { name: 'Open the identity' });
  opener.focus();
  fireEvent.click(opener);
  const sheet = screen.getByRole('dialog', { name: 'Set up identity' });
  expect(region.contains(sheet)).toBe(true);
  expect(sheet.getAttribute('aria-modal')).toBeNull();
  expect(screen.getByText('A page control').closest('[inert]')).not.toBeNull();
  expect(screen.getByRole('button', { name: 'Send' }).closest('[inert]')).toBeNull();
  // FOCUS GOES INTO THE SHEET ON OPEN.
  await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true));
});

// KEYS FROM THE PANEL ARE THE PANEL'S: Tab is not pulled into the sheet, and
// Escape reaches the panel's own handler and leaves the sheet open. Escape
// from inside the sheet closes it, focus goes back to the opener in the
// panel, and the region is live again. Mutation: let the stack answer every
// key while a region sheet is up, and this fails.
test('keys from the panel stay the panel\'s; Escape in the sheet closes it and focus returns to the opener', async () => {
  const onPanelEscape = vi.fn();
  render(<PageBesidePanel scope="region" onPanelEscape={onPanelEscape} />);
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
  expect(onPanelEscape).toHaveBeenCalledOnce();
  expect(screen.getByRole('dialog', { name: 'Set up identity' })).toBe(sheet);

  screen.getByRole('button', { name: 'Check' }).focus();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(onPanelEscape).toHaveBeenCalledOnce();
  await waitFor(() => expect(document.activeElement).toBe(opener));
  expect(screen.getByText('A page control').closest('[inert]')).toBeNull();
});

// A DOCUMENT HOST IS UNCHANGED: its sheet is aria-modal, Escape from the panel
// closes it, and the panel's handler is not called. Mutation: treat every
// host as a region, and this fails.
test('a document host\'s sheet is still modal to the whole page', async () => {
  const onPanelEscape = vi.fn();
  render(<PageBesidePanel scope="document" onPanelEscape={onPanelEscape} />);
  expect(screen.queryByRole('region', { name: 'Page' })).toBeNull();
  const opener = screen.getByRole('button', { name: 'Open the identity' });
  fireEvent.click(opener);
  const sheet = screen.getByRole('dialog', { name: 'Set up identity' });
  expect(sheet.getAttribute('aria-modal')).toBe('true');
  fireEvent.keyDown(screen.getByRole('button', { name: 'Send' }), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(onPanelEscape).not.toHaveBeenCalled();
});
