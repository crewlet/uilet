/**
 * The settings list's contract: a list of settings a reader moves through by
 * heading, each with one action, and an editor that opens in its own row as a
 * disclosure and gives focus back when it closes.
 */

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { themes } from '@crewlethq/tokens';
import axe from 'axe-core';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { channels, installThemed } from '../../../../apps/ui-tests/src/cascade.js';
import { Modal } from '../Modal/index.js';
import { Select } from '../Select/index.js';
import { HeadingLevelProvider } from '../utils/index.js';
import { SettingsList } from './index.js';

afterEach(cleanup);

test('it is a list whose rows are named by headings at the surrounding level', () => {
  render(
    <HeadingLevelProvider level={3}>
      <SettingsList aria-label="Account">
        <SettingsList.Row label="Display name" description="Shown to your team." value="Lee Park" />
        <SettingsList.Row label="Email" headingLevel={4} />
      </SettingsList>
    </HeadingLevelProvider>,
  );
  const list = screen.getByRole('list', { name: 'Account' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByRole('heading', { level: 3, name: 'Display name' })).toBeDefined();
  expect(screen.getByRole('heading', { level: 4, name: 'Email' })).toBeDefined();
  expect(screen.getByText('Shown to your team.')).toBeDefined();
  expect(screen.getByText('Lee Park')).toBeDefined();
});

test('a row with no editor draws the action it is handed and no disclosure', () => {
  render(
    <SettingsList>
      <SettingsList.Row label="Two-factor authentication" status={<span>On</span>} action={<a href="/two-factor">Manage</a>} />
    </SettingsList>,
  );
  expect(screen.getByRole('link', { name: 'Manage' })).toBeDefined();
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.queryByRole('region')).toBeNull();
  // The status stands beside the name, never inside the heading.
  expect(screen.getByRole('heading', { name: 'Two-factor authentication' }).textContent).toBe('Two-factor authentication');
});

test('the action opens the editor inline, as a region named by the setting, and closes it again', () => {
  const onExpandedChange = vi.fn();
  render(
    <SettingsList>
      <SettingsList.Row label="Display name" onExpandedChange={onExpandedChange}>
        <input aria-label="New name" />
      </SettingsList.Row>
    </SettingsList>,
  );
  const action = screen.getByRole('button', { name: 'Edit Display name' });
  expect(action.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('textbox')).toBeNull();

  fireEvent.click(action);
  expect(onExpandedChange).toHaveBeenLastCalledWith(true);
  expect(action.getAttribute('aria-expanded')).toBe('true');
  // One word in both states: aria-expanded is what says which.
  expect(action.textContent).toBe('Edit');
  const editor = screen.getByRole('region', { name: 'Display name' });
  expect(action.getAttribute('aria-controls')).toBe(editor.id);
  expect(within(editor).getByRole('textbox', { name: 'New name' })).toBeDefined();
  // The editor is inside its own row.
  expect(screen.getByRole('listitem').contains(editor)).toBe(true);

  fireEvent.click(action);
  expect(onExpandedChange).toHaveBeenLastCalledWith(false);
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('the action is named by its word and its setting, so two Edit buttons are told apart', () => {
  render(
    <SettingsList>
      <SettingsList.Row label="Display name">
        <input aria-label="New name" />
      </SettingsList.Row>
      <SettingsList.Row label="Email" labels={{ open: 'Change' }}>
        <input aria-label="New email" />
      </SettingsList.Row>
    </SettingsList>,
  );
  expect(screen.getByRole('button', { name: 'Edit Display name' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Change Email' })).toBeDefined();
});

test('Escape in the editor closes it and returns focus to the action', () => {
  render(
    <SettingsList>
      <SettingsList.Row label="Display name" defaultExpanded>
        <input aria-label="New name" />
      </SettingsList.Row>
    </SettingsList>,
  );
  const field = screen.getByRole('textbox');
  field.focus();
  fireEvent.keyDown(field, { key: 'Escape' });
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit Display name' }));
});

test('Escape a control inside already answered leaves the editor open', () => {
  render(
    <SettingsList>
      <SettingsList.Row label="Display name" defaultExpanded>
        <input aria-label="New name" onKeyDown={(event) => event.preventDefault()} />
      </SettingsList.Row>
    </SettingsList>,
  );
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
  expect(screen.getByRole('textbox')).toBeDefined();
});

test('an editor drawn as a function is handed close, which returns focus to the action', () => {
  render(
    <SettingsList>
      <SettingsList.Row label="Display name" defaultExpanded>
        {({ close }) => (
          <button type="button" onClick={close}>
            Cancel
          </button>
        )}
      </SettingsList.Row>
    </SettingsList>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit Display name' }));
});

test('a caller can keep the state', () => {
  function Kept() {
    const [open, setOpen] = useState(false);
    return (
      <SettingsList>
        <SettingsList.Row label="Domains" expanded={open} onExpandedChange={setOpen} labels={{ open: 'Add' }}>
          <input aria-label="Domain" />
        </SettingsList.Row>
      </SettingsList>
    );
  }
  render(<Kept />);
  fireEvent.click(screen.getByRole('button', { name: 'Add Domains' }));
  expect(screen.getByRole('textbox', { name: 'Domain' })).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Add Domains' }));
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('a held action stays reachable, says why, and opens nothing', () => {
  render(
    <SettingsList>
      <SettingsList.Row label="Single sign-on" disabledReason="Part of the Max plan." labels={{ open: 'Set up' }}>
        <input aria-label="Issuer" />
      </SettingsList.Row>
    </SettingsList>,
  );
  const action = screen.getByRole('button', { name: /Set up/ });
  expect(action.getAttribute('aria-disabled')).toBe('true');
  expect(action.hasAttribute('disabled')).toBe(false);
  fireEvent.click(action);
  expect(action.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('a row can be held with no editor at all, and then says nothing about expanding', () => {
  render(
    <SettingsList>
      <SettingsList.Row label="Single sign-on" disabledReason="Part of the Max plan." labels={{ open: 'Set up' }} />
    </SettingsList>,
  );
  const action = screen.getByRole('button', { name: /Set up/ });
  expect(action.getAttribute('aria-disabled')).toBe('true');
  expect(action.hasAttribute('aria-expanded')).toBe(false);
  expect(action.hasAttribute('aria-controls')).toBe(false);
  expect(screen.queryByRole('region')).toBeNull();
});

test('Escape meant for a list opened inside the editor closes the list and leaves the editor and its draft', () => {
  function Editor() {
    const [role, setRole] = useState('member');
    return (
      <SettingsList>
        <SettingsList.Row label="Default role" defaultExpanded>
          <input aria-label="Note" defaultValue="a draft" />
          <Select
            aria-label="Role"
            value={role}
            onChange={(value) => setRole(String(value))}
            options={[
              { value: 'member', label: 'Member' },
              { value: 'admin', label: 'Admin' },
            ]}
          />
        </SettingsList.Row>
      </SettingsList>
    );
  }
  render(<Editor />);
  const trigger = screen.getByRole('combobox');
  fireEvent.click(trigger);
  expect(screen.getByRole('listbox')).toBeDefined();

  // At the list itself: where the key lands while it is open.
  fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(screen.getByRole('region', { name: 'Default role' })).toBeDefined();
  expect((screen.getByRole('textbox', { name: 'Note' }) as HTMLInputElement).value).toBe('a draft');

  // With the list gone, the next Escape is the editor's.
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Note' }), { key: 'Escape' });
  expect(screen.queryByRole('region')).toBeNull();
});

test('inside a dialog, Escape in the editor closes the editor and not the dialog', () => {
  const onClose = vi.fn();
  render(
    <Modal open onClose={onClose} title="Settings">
      <SettingsList>
        <SettingsList.Row label="Display name" defaultExpanded>
          <input aria-label="New name" />
        </SettingsList.Row>
      </SettingsList>
    </Modal>,
  );
  const field = screen.getByRole('textbox', { name: 'New name' });
  field.focus();
  fireEvent.keyDown(field, { key: 'Escape' });
  expect(screen.queryByRole('textbox', { name: 'New name' })).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog', { name: 'Settings' })).toBeDefined();

  // The editor is closed, so the next Escape is the dialog's.
  fireEvent.keyDown(screen.getByRole('button', { name: 'Edit Display name' }), { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('the rows stand on the page with a hairline under each, and no card', () => {
  for (const theme of ['light', 'dark'] as const) {
    const uninstall = installThemed(theme, 'SettingsList/SettingsList.css');
    try {
      const { container, unmount } = render(
        <SettingsList>
          <SettingsList.Row label="Display name" />
        </SettingsList>,
      );
      const list = getComputedStyle(container.querySelector('.crewlet-settings-list')!);
      const row = getComputedStyle(container.querySelector('.crewlet-settings-list__row')!);
      expect(row.borderBottomWidth, theme).toBe('1px');
      expect(row.borderBottomStyle, theme).toBe('solid');
      expect(channels(row.borderBottomColor), theme).toEqual(channels(themes[theme].color.border.default));
      expect(list.borderTopStyle, theme).toBe('none');
      // No ground of their own: the page's surface shows through.
      expect(list.backgroundColor, theme).toBe('rgba(0, 0, 0, 0)');
      expect(row.backgroundColor, theme).toBe('rgba(0, 0, 0, 0)');
      unmount();
    } finally {
      uninstall();
    }
  }
});

test('a list with an open editor, a status and a held action carries no accessibility violation', async () => {
  const { container } = render(
    <main>
      <h1>Account</h1>
      <SettingsList aria-label="Account settings">
        <SettingsList.Row label="Display name" description="Shown to your team." defaultExpanded>
          <label>
            New name <input />
          </label>
        </SettingsList.Row>
        <SettingsList.Row label="Two-factor authentication" status={<span>On</span>} action={<a href="/two-factor">Manage</a>} />
        <SettingsList.Row label="Single sign-on" disabledReason="Part of the Max plan." />
      </SettingsList>
    </main>,
  );
  const results = await axe.run(container, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});

test('a closed editor inside a dialog leaves Escape to the dialog', () => {
  const onClose = vi.fn();
  render(
    <Modal open onClose={onClose} title="Settings">
      <SettingsList>
        <SettingsList.Row label="Display name">
          <input aria-label="New name" />
        </SettingsList.Row>
      </SettingsList>
    </Modal>,
  );
  fireEvent.keyDown(screen.getByRole('button', { name: 'Edit Display name' }), { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('existing usage renders exactly as before', () => {
  // A snapshot of a row with a status, a value and an action, so the tile and
  // the flag cannot move a default.
  const { container } = render(
    <SettingsList>
      <SettingsList.Row label="Address" description="Where mail goes." status={<span>On</span>} value="a@b.c" action={<a href="#m">Manage</a>} />
      <SettingsList.Row label="Name">{() => <p>Editor</p>}</SettingsList.Row>
    </SettingsList>,
  );
  expect(container.innerHTML.replace(/_r_[0-9a-z]+_/g, 'ID')).toMatchSnapshot();
});

test('a row draws a tile before its text, and a flagged row says why', async () => {
  const { container } = render(
    <main>
      <SettingsList aria-label="Sessions">
        <SettingsList.Row label="Desktop browser" tile={<span>D</span>} action={<button type="button">Sign out</button>} />
        <SettingsList.Row label="Laptop browser" flagged="New device" description="Signed in with an emailed code." />
      </SettingsList>
    </main>,
  );
  const [first, second] = screen.getAllByRole('listitem');
  const tile = first!.querySelector('.crewlet-settings-list__tile')!;
  expect(tile.getAttribute('aria-hidden')).toBe('true');
  expect(tile.nextElementSibling!.classList.contains('crewlet-settings-list__text')).toBe(true);
  expect(second!.classList.contains('crewlet-settings-list__row--flagged')).toBe(true);
  expect(second!.querySelector('.crewlet-settings-list__titles')!.textContent).toBe('Laptop browser, New device');
  const result = await axe.run(container);
  expect(result.violations).toEqual([]);
});
