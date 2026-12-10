/** People, seats or records an answer names: a list of rows, each with its name, fact and own link, bare or in a card. */
import { cleanup, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, expect, test } from 'vitest';
import { ButtonLink } from '../Button/index.js';
import { EntityList, type EntityListItem } from './index.js';

afterEach(cleanup);

const ITEMS: EntityListItem[] = [
  {
    id: 'swe',
    name: 'Agent SWE',
    fact: 'Core · 2.96M tokens this week',
    avatar: <span>S</span>,
    action: (
      <ButtonLink href="#/agents/swe" variant="ghost" size="small">
        Profile
      </ButtonLink>
    ),
  },
  { id: 'cto', name: 'Agent CTO', fact: 'Executives' },
];

test('is a named list of rows, each with its name, fact and link', () => {
  render(<EntityList label="Agents" items={ITEMS} />);
  const list = screen.getByRole('list', { name: 'Agents' });
  const rows = within(list).getAllByRole('listitem');
  expect(rows.length).toBe(2);
  expect(rows[0]!.textContent).toContain('Agent SWE');
  expect(rows[0]!.textContent).toContain('Core · 2.96M tokens this week');
  expect(within(rows[0]!).getByRole('link', { name: 'Profile' }).getAttribute('href')).toBe('#/agents/swe');
  expect(rows[0]!.querySelector('.crewlet-entity-list__avatar')!.getAttribute('aria-hidden')).toBe('true');
});

test('with a title it is a card named by it', () => {
  render(<EntityList title="Agents in Core" items={ITEMS} />);
  expect(screen.getByRole('region', { name: 'Agents in Core' })).toBeTruthy();
  expect(screen.getByRole('list')).toBeTruthy();
});

test('carries no axe violation', async () => {
  const { container } = render(
    <main>
      <EntityList title="Agents in Core" items={ITEMS} />
    </main>,
  );
  const result = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
    resultTypes: ['violations'],
  });
  expect(result.violations).toEqual([]);
});

test('a titled list folds as its card, and a bare list takes no fold props onto its element', () => {
  const { container, rerender } = render(
    <EntityList title="Who can approve spend" collapsible summary="2 people" items={[{ id: 'jane', name: 'Jane Founder' }]} />,
  );
  const toggle = screen.getByRole('button', { name: 'Who can approve spend, 2 people' });
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(container.querySelector('.crewlet-status-card__body')!.hasAttribute('hidden')).toBe(true);
  rerender(<EntityList label="Approvers" collapsible summary="2 people" items={[{ id: 'jane', name: 'Jane Founder' }]} />);
  expect(screen.queryByRole('button')).toBeNull();
  expect(container.firstElementChild!.getAttribute('summary')).toBeNull();
  expect(container.firstElementChild!.getAttribute('collapsible')).toBeNull();
});

test('existing usage renders exactly as before', () => {
  // A snapshot of rows with an avatar, a fact and an action, so the pill and
  // the flag cannot move a default.
  const { container } = render(
    <EntityList
      label="Seats"
      items={[
        { id: 'a', name: 'First seat', fact: 'Core', avatar: <span>A</span>, action: <a href="#a">Open</a> },
        { id: 'b', name: 'Second seat' },
      ]}
    />,
  );
  expect(container.innerHTML).toMatchSnapshot();
});

test('a row carries a pill after its name, and a flagged row says why', async () => {
  const { container } = render(
    <main>
      <EntityList
        label="Where you are signed in"
        items={[
          { id: 'here', name: 'Desktop browser', fact: 'Signed in today', avatar: <span>D</span>, pill: <span>This browser</span> },
          { id: 'new', name: 'Laptop browser', fact: 'Signed in with an emailed code', flagged: 'New device' },
        ]}
      />
    </main>,
  );
  const [here, fresh] = screen.getAllByRole('listitem');
  expect(within(here!).getByText('This browser')).toBeTruthy();
  expect(here!.classList.contains('crewlet-entity-list__row--flagged')).toBe(false);
  expect(fresh!.classList.contains('crewlet-entity-list__row--flagged')).toBe(true);
  expect(fresh!.textContent).toContain('Laptop browser, New device');
  expect(fresh!.querySelector('.crewlet-entity-list__flag')!.getAttribute('aria-hidden')).toBe('true');
  const result = await axe.run(container);
  expect(result.violations).toEqual([]);
});
