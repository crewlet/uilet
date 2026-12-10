/**
 * Where a run stands, inline: the words carry it, the pips are decoration.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, expect, test } from 'vitest';
import { StepCount } from './index.js';

afterEach(cleanup);

const SHEET = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'StepCount.css'), 'utf8');

const pips = (container: HTMLElement) =>
  [...container.querySelectorAll('.crewlet-step-count__pip')].map((pip) =>
    pip.classList.contains('crewlet-step-count__pip--done') ? 'done' : pip.classList.contains('crewlet-step-count__pip--current') ? 'current' : 'todo',
  );

test('it says the step in words and draws a pip per step', () => {
  const { container } = render(<StepCount current={2} total={4} />);
  expect(container.textContent).toBe('Step 2 of 4');
  expect(pips(container)).toEqual(['done', 'current', 'todo', 'todo']);
  expect(container.querySelector('.crewlet-step-count__pips')!.getAttribute('aria-hidden')).toBe('true');
});

test('a stopped run and a finished one say so in words', () => {
  const { container, rerender } = render(<StepCount current={3} total={4} state="failed" />);
  expect(container.textContent).toBe('Step 3 of 4Failed');
  expect(screen.getByText('Failed').className).toBe('crewlet-step-count__outcome');
  expect(SHEET).toMatch(/\.crewlet-step-count--failed \.crewlet-step-count__outcome \{\s*color: var\(--color-feedback-danger-ink\);/);
  rerender(<StepCount current={1} total={4} state="done" />);
  expect(container.textContent).toBe('Step 4 of 4Done');
  expect(pips(container)).toEqual(['done', 'done', 'done', 'done']);
});

test('the count is held within its steps, and a long run draws words alone', () => {
  const { container, rerender } = render(<StepCount current={9} total={3} />);
  expect(container.textContent).toBe('Step 3 of 3');
  rerender(<StepCount current={0} total={0} />);
  expect(container.textContent).toBe('Step 1 of 1');
  rerender(<StepCount current={5} total={30} />);
  expect(container.querySelector('.crewlet-step-count__pips')).toBeNull();
  rerender(<StepCount current={2} total={3} pips={false} labels={{ count: (at, of) => `${at}/${of}` }} />);
  expect(container.textContent).toBe('2/3');
});

test('has no accessibility violations', async () => {
  const { container } = render(
    <main>
      <p>
        Setup <StepCount current={2} total={4} /> <StepCount current={2} total={4} state="failed" />
      </p>
    </main>,
  );
  const result = await axe.run(container);
  expect(result.violations).toEqual([]);
});
