/**
 * The row of rising plan steps: the current step is marked for the eye and
 * for a screen reader, the wanted feature is highlighted and announced, and a
 * coming feature says so in the caller's words.
 */

import { cleanup, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import { PricingCard } from '../PricingCard/index.js';
import { PricingSteps, type PricingStep, type PricingStepsProps } from './index.js';

afterEach(cleanup);

const css = () => readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'PricingSteps.css'), 'utf8');

const steps: PricingStep[] = [
  { id: 'one', title: 'One', price: <PricingCard.Amount>1</PricingCard.Amount>, features: [{ id: 'a', label: 'Alpha' }] },
  {
    id: 'two',
    title: 'Two',
    price: <PricingCard.Amount>2</PricingCard.Amount>,
    note: 'A month',
    current: true,
    features: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }],
  },
  {
    id: 'three',
    title: 'Three',
    price: <PricingCard.Amount>3</PricingCard.Amount>,
    features: [{ id: 'b', label: 'Beta' }, { id: 'c', label: 'Gamma', coming: true }],
    action: <button type="button">Move up</button>,
  },
];

const row = (props: Partial<PricingStepsProps> = {}) => (
  <PricingSteps aria-label="Plans" steps={steps} labels={{ current: 'Now', wanted: 'Wanted:', coming: 'Later' }} {...props} />
);

async function violations(container: HTMLElement) {
  const result = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
    resultTypes: ['violations'],
  });
  return result.violations.map((violation) => violation.id);
}

describe('PricingSteps', () => {
  test('a named list of steps, one heading each, in order', () => {
    render(row());
    const list = screen.getByRole('list', { name: 'Plans' });
    const items = within(list).getAllByRole('listitem').filter((item) => item.parentElement === list);
    expect(items).toHaveLength(3);
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['One', 'Two', 'Three']);
  });

  test('the current step carries aria-current and the caller\'s marker, and no other does', () => {
    const { container } = render(row());
    const current = container.querySelectorAll('[aria-current]');
    expect(current).toHaveLength(1);
    expect(current[0]?.getAttribute('aria-current')).toBe('true');
    expect(within(current[0] as HTMLElement).getByText('Now')).toBeTruthy();
    expect(screen.getAllByText('Now')).toHaveLength(1);
  });

  test('steps rise from left to right and stay plain cards, not controls', () => {
    const { container } = render(row());
    const drops = [...container.querySelectorAll<HTMLElement>('.crewlet-pricing-steps__step')].map((step) =>
      step.style.getPropertyValue('--crewlet-pricing-steps-drop'),
    );
    expect(drops).toEqual(['2', '1', '0']);
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Move up']);
  });

  test('the wanted feature is highlighted and announced in every step that lists it', () => {
    const { container } = render(row({ wantedFeatureId: 'b' }));
    const wanted = [...container.querySelectorAll('.crewlet-pricing-steps__feature.is-wanted')];
    expect(wanted).toHaveLength(2);
    for (const item of wanted) expect(item.textContent).toBe('Wanted: Beta');
    expect(container.querySelectorAll('.is-wanted .crewlet-visually-hidden')).toHaveLength(2);
  });

  test('no feature is wanted without an id', () => {
    const { container } = render(row());
    expect(container.querySelector('.is-wanted')).toBeNull();
  });

  test('a coming feature is quiet and says so', () => {
    const { container } = render(row());
    const coming = container.querySelector('.crewlet-pricing-steps__feature.is-coming');
    expect(coming?.textContent).toBe('GammaLater');
    expect(container.querySelectorAll('.is-coming')).toHaveLength(1);
  });

  test('the steps stack without rising on a phone, and every colour is a token', () => {
    const text = css().replace(/\/\*[\s\S]*?\*\//g, ' ');
    expect(text).toMatch(/@media \(max-width: 640px\)\s*\{[^@]*padding-block-start: 0/);
    expect(text).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(text).not.toMatch(/\brgba?\s*\(|color-mix\(/);
    expect(text).not.toMatch(/\b(animation|transition)\s*:/);
  });

  test('axe finds nothing, with a wanted and a coming feature', async () => {
    const { container } = render(
      <main>
        <h1>Plans</h1>
        <h2>Compare</h2>
        {row({ wantedFeatureId: 'b' })}
      </main>,
    );
    expect(await violations(container)).toEqual([]);
  });
});
