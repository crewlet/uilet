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
  const action = screen.getByRole('button', { name: 'Edit' });
  expect(action.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('textbox')).toBeNull();

  fireEvent.click(action);
  expect(onExpandedChange).toHaveBeenLastCalledWith(true);
  expect(action.getAttribute('aria-expanded')).toBe('true');
  expect(action.textContent).toBe('Close');
  const editor = screen.getByRole('region', { name: 'Display name' });
  expect(action.getAttribute('aria-controls')).toBe(editor.id);
  expect(within(editor).getByRole('textbox', { name: 'New name' })).toBeDefined();
  // The editor is inside its own row.
  expect(screen.getByRole('listitem').contains(editor)).toBe(true);

  fireEvent.click(action);
  expect(onExpandedChange).toHaveBeenLastCalledWith(false);
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('the action is described by its setting, so two Edit buttons are told apart', () => {
  render(
    <SettingsList>
      <SettingsList.Row label="Display name">
        <span />
      </SettingsList.Row>
    </SettingsList>,
  );
  const action = screen.getByRole('button', { name: 'Edit' });
  const described = document.getElementById(action.getAttribute('aria-describedby')!);
  expect(described?.textContent).toBe('Display name');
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
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit' }));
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
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit' }));
});

test('a caller can keep the state', () => {
  function Kept() {
    const [open, setOpen] = useState(false);
    return (
      <SettingsList>
        <SettingsList.Row label="Domains" expanded={open} onExpandedChange={setOpen} labels={{ open: 'Add', close: 'Done' }}>
          <input aria-label="Domain" />
        </SettingsList.Row>
      </SettingsList>
    );
  }
  render(<Kept />);
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(screen.getByRole('textbox', { name: 'Domain' })).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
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
        <SettingsList.Row label="Single sign-on" disabledReason="Part of the Max plan.">
          <span />
        </SettingsList.Row>
      </SettingsList>
    </main>,
  );
  const results = await axe.run(container, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});
