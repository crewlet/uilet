/**
 * The stat chip's contract: its name is what it draws, it says pressed or
 * current through the attribute its role takes, its dot never speaks, and its
 * height comes from the control scale.
 */

import { cleanup, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import { StatChip } from './index.js';

afterEach(cleanup);

const here = dirname(fileURLToPath(import.meta.url));
/** The stylesheet with its comments blanked, so prose about a rule is never read as the rule. */
const code = readFileSync(resolve(here, 'StatChip.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, (comment) =>
  comment.replace(/[^\n]/g, ' '),
);

/** The declarations of the rule whose selector list is exactly `selector`. */
function rule(selector: string): string {
  for (const [, list = '', body = ''] of code.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (list.split(',').map((member) => member.trim().replace(/\s+/g, ' ')).includes(selector)) return body;
  }
  throw new Error(`StatChip.css has no rule for ${selector}`);
}

describe('StatChip', () => {
  test('its name is the count and the word, with a space between them', () => {
    render(<StatChip count={3} label="working" />);
    const chip = screen.getByRole('button', { name: '3 working' });
    expect(chip.getAttribute('type')).toBe('button');
    expect(chip.textContent).toBe('3 working');
  });

  test('a chip that toggles a filter says pressed, and one that does not says nothing of it', () => {
    const { rerender } = render(<StatChip count={2} label="need you" pressed={false} />);
    const chip = screen.getByRole('button', { name: '2 need you' });
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    rerender(<StatChip count={2} label="need you" pressed />);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    rerender(<StatChip count={2} label="need you" />);
    expect(chip.hasAttribute('aria-pressed')).toBe(false);
    expect(chip.hasAttribute('aria-current')).toBe(false);
  });

  test('a chip that navigates is current on its page, as a button or as a link', () => {
    const { rerender } = render(<StatChip count="$12.40" label="this month" current />);
    expect(screen.getByRole('button', { name: '$12.40 this month' }).getAttribute('aria-current')).toBe('page');
    rerender(<StatChip count="$12.40" label="this month" current="location" />);
    expect(screen.getByRole('button').getAttribute('aria-current')).toBe('location');
    rerender(<StatChip count="$12.40" label="this month" current={false} />);
    expect(screen.getByRole('button').hasAttribute('aria-current')).toBe(false);

    rerender(<StatChip count="$12.40" label="this month" href="#/money" current />);
    const link = screen.getByRole('link', { name: '$12.40 this month' });
    expect(link.getAttribute('href')).toBe('#/money');
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(link.hasAttribute('aria-pressed')).toBe(false);
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('a link is never pressed: the type refuses it', () => {
    // The `@ts-expect-error` is the assertion; `npm run typecheck` runs it.
    // @ts-expect-error a link takes aria-current, never aria-pressed
    const element = <StatChip count={1} label="open" href="#/open" pressed />;
    expect(element).toBeDefined();
  });

  test('the dot is decoration in the tone asked for, and none is drawn by default', () => {
    const { container, rerender } = render(<StatChip count={3} label="working" />);
    expect(container.querySelector('.crewlet-status-dot')).toBeNull();
    rerender(<StatChip count={3} label="working" dot="live" pulse />);
    const dot = container.querySelector('.crewlet-status-dot')!;
    expect(dot.classList.contains('crewlet-status-dot--live')).toBe(true);
    expect(dot.classList.contains('is-pulsing')).toBe(true);
    expect(dot.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByRole('button').textContent).toBe('3 working');
  });

  test('attention draws the count in the accent, and only the count', () => {
    const { container } = render(<StatChip count={2} label="need you" tone="attention" dot="brand" />);
    expect(container.querySelector('.crewlet-stat-chip--attention')).not.toBeNull();
    expect(rule('.crewlet-stat-chip--attention .crewlet-stat-chip__count')).toMatch(/color:\s*var\(--color-brand-accent-ink\)/);
  });

  test('its height is a control step, so it grows with the comfortable scale', () => {
    const { container, rerender } = render(<StatChip count={3} label="working" />);
    expect(container.querySelector('.crewlet-stat-chip--md')).not.toBeNull();
    rerender(<StatChip count={3} label="working" size="sm" />);
    expect(container.querySelector('.crewlet-stat-chip--sm')).not.toBeNull();
    expect(rule('.crewlet-stat-chip')).toMatch(/height:\s*var\(--size-control-md\)/);
    expect(rule('.crewlet-stat-chip')).toMatch(/font-size:\s*var\(--font-size-control\)/);
    expect(rule('.crewlet-stat-chip--sm')).toMatch(/height:\s*var\(--size-control-sm\)/);
  });

  test('pressed and current are one state on the screen, in the accent', () => {
    const selected = rule(".crewlet-stat-chip[aria-pressed='true']");
    expect(selected).toBe(rule(".crewlet-stat-chip[aria-current]:not([aria-current='false'])"));
    expect(selected).toMatch(/background:\s*var\(--color-surface-selected\)/);
    expect(selected).toMatch(/color:\s*var\(--color-brand-accent-ink\)/);
  });

  test('the count is drawn in tabular figures', () => {
    expect(rule('.crewlet-stat-chip__count')).toMatch(/font-variant-numeric:\s*tabular-nums/);
  });

  test('a row of chips has no accessibility violations', async () => {
    const { container } = render(
      <div>
        <StatChip count={3} label="working" dot="live" pressed />
        <StatChip count={2} label="need you" dot="brand" tone="attention" pressed={false} />
        <StatChip count="$12.40" label="this month" href="#/money" current />
        <StatChip count={1} label="to check" />
      </div>,
    );
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
