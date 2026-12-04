/**
 * The band over a list: a search landmark named by what it searches, whose
 * controls each keep their own tab stop.
 */

import { cleanup, render, screen, within } from '@testing-library/react';
import { themes } from '@crewlethq/tokens';
import axe from 'axe-core';
import { afterEach, expect, test } from 'vitest';
import { channels, installSheets, installThemed, px } from '../../../../apps/ui-tests/src/cascade.js';
import { Input } from '../Input/index.js';
import { FilterBand } from './index.js';

afterEach(cleanup);

test('it is a search landmark named by its label, holding the field and what stands at its end', () => {
  render(
    <FilterBand label="Search members" trailing="3 of 124">
      <Input type="search" aria-label="Search members" />
    </FilterBand>,
  );
  const band = screen.getByRole('search', { name: 'Search members' });
  expect(within(band).getByRole('searchbox', { name: 'Search members' })).toBeDefined();
  expect(within(band).getByText('3 of 124')).toBeDefined();
});

test('every control keeps its own tab stop: it is not a toolbar', () => {
  render(
    <FilterBand label="Search members">
      <Input type="search" aria-label="Search members" />
      <button type="button">Admins only</button>
    </FilterBand>,
  );
  expect(screen.queryByRole('toolbar')).toBeNull();
  expect(screen.getByRole('searchbox').getAttribute('tabindex')).toBeNull();
  expect(screen.getByRole('button', { name: 'Admins only' }).getAttribute('tabindex')).toBeNull();
});

test('it stands between two hairlines on a quiet ground, in both modes', () => {
  for (const theme of ['light', 'dark'] as const) {
    const uninstall = installThemed(theme, 'FilterBand/FilterBand.css');
    try {
      const { container, unmount } = render(<FilterBand label="Search members" />);
      const band = getComputedStyle(container.querySelector('.crewlet-filter-band')!);
      expect(band.getPropertyValue('border-block'), theme).toMatch(/^1px solid /);
      expect(channels(band.backgroundColor), theme).toEqual(channels(themes[theme].color.surface.subtle));
      unmount();
    } finally {
      uninstall();
    }
  }
});

test('it reaches past the page inset only when asked', () => {
  const uninstall = installSheets('FilterBand/FilterBand.css');
  try {
    const { container } = render(
      <>
        <FilterBand label="Search members" />
        <FilterBand label="Search companies" bleed />
      </>,
    );
    const [plain, bled] = [...container.querySelectorAll('.crewlet-filter-band')] as [Element, Element];
    expect(getComputedStyle(plain).marginInline).toBe('');
    expect(getComputedStyle(bled).marginInline).not.toBe('');
    // It pads by what it took back, which outside a shell is nothing; the plain band keeps its own pad.
    expect(getComputedStyle(bled).paddingInline).toBe('0px');
    expect(px(plain, 'padding-left')).toBe(16);
  } finally {
    uninstall();
  }
});

test('a band with a field and a count carries no accessibility violation', async () => {
  const { container } = render(
    <main>
      <h1>Members</h1>
      <FilterBand label="Search members" trailing="124 members">
        <Input type="search" aria-label="Search members" />
      </FilterBand>
    </main>,
  );
  const results = await axe.run(container, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});
