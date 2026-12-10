/**
 * A switch says on and off, and says which it is.
 *
 * The state is the whole point: the two screens this replaces drew a binary
 * setting as an "On" and "Off" select, so a reader had to open a list to find
 * out whether a webhook was delivering.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import axe from 'axe-core';
import { afterEach, expect, test, vi } from 'vitest';
import { Switch } from './Switch.js';

afterEach(cleanup);

const SHEET = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'Switch.css'), 'utf8');

test('it exposes its state as a switch, not as a ticked box', () => {
  function Setting() {
    const [on, setOn] = useState(false);
    return (
      <Switch
        label="Deliver webhooks"
        description="Pauses delivery without removing the app."
        checked={on}
        onCheckedChange={setOn}
      />
    );
  }
  render(<Setting />);
  const control = screen.getByRole('switch', { name: 'Deliver webhooks' }) as HTMLInputElement;
  // The state is the input's own checkedness, which the role maps to
  // aria-checked. There is deliberately no attribute: see the component doc.
  expect(control.checked).toBe(false);
  expect(screen.queryByRole('checkbox')).toBeNull();

  fireEvent.click(control);
  expect((screen.getByRole('switch', { name: 'Deliver webhooks' }) as HTMLInputElement).checked).toBe(true);
});

test('the name is the label and the consequence describes it', () => {
  render(
    <Switch
      label="Deliver webhooks"
      description="Pauses delivery without removing the app."
      checked
      onChange={() => {}}
    />,
  );
  const control = screen.getByRole('switch', { name: 'Deliver webhooks' });
  const described = document.getElementById(control.getAttribute('aria-describedby') ?? '');
  expect(described?.textContent).toBe('Pauses delivery without removing the app.');
});

test('a disabled switch does not move, and the whole row is one target', () => {
  const onCheckedChange = vi.fn();
  const { rerender } = render(
    <Switch label="Deliver webhooks" checked={false} disabled onCheckedChange={onCheckedChange} />,
  );
  fireEvent.click(screen.getByText('Deliver webhooks'));
  expect(onCheckedChange).not.toHaveBeenCalled();

  rerender(<Switch label="Deliver webhooks" checked={false} onCheckedChange={onCheckedChange} />);
  fireEvent.click(screen.getByText('Deliver webhooks'));
  expect(onCheckedChange).toHaveBeenCalledWith(true);
});

test('a switch with a reason stays a tab stop, does not move, and says why after its name', () => {
  const onCheckedChange = vi.fn();
  render(
    <Switch
      label="Product Manager gets every message"
      checked
      disabledReason="The org chart sets this for a team's own agents."
      onCheckedChange={onCheckedChange}
    />,
  );
  const control = screen.getByRole('switch', { name: 'Product Manager gets every message' }) as HTMLInputElement;
  // Soft, never native: a natively disabled control is skipped by Tab and
  // says nothing about why.
  expect(control.disabled).toBe(false);
  expect(control.getAttribute('aria-disabled')).toBe('true');
  const reason = document.getElementById(control.getAttribute('aria-describedby') ?? '');
  expect(reason?.textContent).toBe("The org chart sets this for a team's own agents.");
  fireEvent.click(control);
  expect(onCheckedChange).not.toHaveBeenCalled();
  expect(control.checked).toBe(true);
  cleanup();

  // UNCONTROLLED, the click itself is what is held.
  render(<Switch label="Catch up" defaultChecked={false} disabledReason="Paused by an administrator." />);
  const loose = screen.getByRole('switch', { name: 'Catch up' }) as HTMLInputElement;
  fireEvent.click(loose);
  expect(loose.checked).toBe(false);
});

test('a switch whose label is hidden keeps the label as its name', () => {
  const { container } = render(<Switch label="Designer gets every message" labelHidden checked={false} onChange={() => {}} />);
  expect(screen.getByRole('switch', { name: 'Designer gets every message' })).toBeDefined();
  expect(container.querySelector('.crewlet-switch')?.className).toContain('crewlet-switch--label-hidden');
  expect(container.querySelector('.crewlet-visually-hidden .crewlet-switch__label')).not.toBeNull();
});

test('a small switch draws a smaller track in the small type', () => {
  render(<Switch label="Reporting view" size="sm" />);
  const root = screen.getByRole('switch', { name: 'Reporting view' }).closest('.crewlet-switch');
  expect(root?.className).toContain('crewlet-switch--sm');
  expect(SHEET).toMatch(/\.crewlet-switch--sm \{[^}]*--crewlet-switch-height: 16px;[^}]*font-size: var\(--font-size-xs\);/);
});

test('a switch is medium unless asked to be small', () => {
  render(<Switch label="Deliver webhooks" />);
  const root = screen.getByRole('switch', { name: 'Deliver webhooks' }).closest('.crewlet-switch');
  expect(root?.className).not.toContain('crewlet-switch--sm');
});

test('a checked switch draws its focus ring off the filled track, so the two never merge', () => {
  expect(SHEET).toMatch(
    /\.crewlet-switch__track:has\(\.crewlet-switch__control:checked:focus-visible\) \{\s*outline-offset: 2px;\s*\}/,
  );
  // The ring of a switch that is off stays flush with its outlined track.
  expect(SHEET).toMatch(/\.crewlet-switch__track:has\(\.crewlet-switch__control:focus-visible\) \{[^}]*outline-offset: 0;/);
});

test('existing usage renders exactly as before', () => {
  // A snapshot of a plain, a described and a held switch, so the lock cannot
  // move a default.
  const { container } = render(
    <>
      <Switch id="a" label="Deliver" checked onChange={() => {}} />
      <Switch id="b" label="Catch up" description="Runs missed ticks." framed size="sm" />
      <Switch id="c" label="Held" checked onChange={() => {}} disabledReason="Needs an admin" />
    </>,
  );
  expect(container.innerHTML).toMatchSnapshot();
});

test('a locked switch stays where it is, shows a lock and says why', async () => {
  const change = vi.fn();
  const { container } = render(
    <main>
      <Switch label="Security mail" checked onCheckedChange={change} locked disabledReason="Always on for your account" />
    </main>,
  );
  const control = screen.getByRole('switch', { name: 'Security mail' }) as HTMLInputElement;
  expect(control.checked).toBe(true);
  expect(control.getAttribute('aria-disabled')).toBe('true');
  expect(screen.getByRole('switch', { description: 'Always on for your account' })).toBe(control);
  fireEvent.click(control);
  expect(change).not.toHaveBeenCalled();
  expect(control.checked).toBe(true);
  const lock = container.querySelector('.crewlet-switch__lock')!;
  expect(lock.getAttribute('title')).toBe('Always on for your account');
  expect(lock.getAttribute('aria-hidden')).toBe('true');
  expect(container.querySelector('.crewlet-switch')!.classList.contains('crewlet-switch--locked')).toBe(true);
  expect(SHEET).toMatch(/\.crewlet-switch--locked\.is-disabled \{\s*opacity: 1;/);
  const result = await axe.run(container);
  expect(result.violations).toEqual([]);
});

test('locked without a reason locks nothing', () => {
  const { container } = render(<Switch label="Digest" locked />);
  expect(container.querySelector('.crewlet-switch__lock')).toBeNull();
  expect(container.querySelector('.crewlet-switch--locked')).toBeNull();
});
