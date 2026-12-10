/**
 * The forecast additions: a labelled threshold, a dashed projection, a rule
 * for today and the instant the projection crosses the threshold, on a time
 * series; and per-bar states on a histogram for the days still to come.
 * Every one of them is opt in, so a chart given none draws as it did.
 */

import { cleanup, render } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, test } from 'vitest';
import { Histogram, TimeSeries, type HistogramBar } from './index.js';

afterEach(cleanup);

const DAY = 24 * 60 * 60_000;
const START = Date.UTC(2026, 0, 1);
const END = START + 30 * DAY;
const TODAY = START + 10 * DAY;
const date = (at: number) => new Date(at).toISOString().slice(0, 10);
const amount = (value: number) => `${value} units`;

const spent = Array.from({ length: 11 }, (_, index) => ({ t: START + index * DAY, v: index * 4 }));

const plain = () => (
  <TimeSeries
    label="Spend this month"
    from={START}
    to={END}
    series={[{ id: 'spend', name: 'spend', points: spent }]}
    format={amount}
    formatTime={date}
  />
);

const days = (counts: number[]): HistogramBar[] => counts.map((v, i) => ({ t: START + i * DAY, v }));
const title = (bar: HistogramBar) => `${date(bar.t)}, ${bar.v}`;

async function violations(container: HTMLElement) {
  const result = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
    resultTypes: ['violations'],
  });
  return result.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.html).join(', ')}`);
}

describe('a chart given none of the additions', () => {
  test('a time series draws as it did', () => {
    expect(render(plain()).container.innerHTML).toMatchSnapshot();
  });

  test('a histogram draws as it did', () => {
    const { container } = render(
      <Histogram bars={days([0, 3, 5, 2])} label="Hours each day" summary="10 hours" formatTitle={title} formatTick={title} />,
    );
    expect(container.innerHTML).toMatchSnapshot();
  });
});

const forecastChart = (extra: Partial<Parameters<typeof TimeSeries>[0]> = {}) => (
  <TimeSeries
    label="Spend this month"
    from={START}
    to={END}
    series={[{ id: 'spend', name: 'spend', points: spent }]}
    format={amount}
    formatTime={date}
    threshold={{ value: 80, label: 'Limit' }}
    projection={{ from: TODAY, points: [{ t: END, v: 120 }], label: 'Expected' }}
    today={{ at: TODAY, label: 'Today' }}
    crossing={{ label: (at) => `Reaches the limit on ${date(at)}` }}
    {...extra}
  />
);

const plotOf = (container: HTMLElement) => container.querySelector('svg.crewlet-chart')!;
const words = (container: HTMLElement) =>
  [...container.querySelectorAll('.crewlet-time-series__word')].map((word) => word.textContent);

describe('the forecast on a time series', () => {
  test('draws the threshold, the dashed projection from today, the rule and the crossing', () => {
    const { container } = render(forecastChart());
    const plot = plotOf(container);
    expect(plot.querySelectorAll('.crewlet-time-series__threshold')).toHaveLength(1);
    expect(plot.querySelectorAll('.crewlet-time-series__today')).toHaveLength(1);
    const projection = plot.querySelector('.crewlet-time-series__projection')!;
    // It leaves from the series' own point at today, so it starts where the line ends.
    const [first] = projection.getAttribute('points')!.split(' ');
    const line = plot.querySelector('.crewlet-chart__series')!.getAttribute('points')!.split(' ');
    expect(first).toBe(line[line.length - 1]);
    expect(container.querySelectorAll('.crewlet-time-series__crossing')).toHaveLength(1);
    expect(words(container)).toEqual([
      'Limit 80 units',
      'Expected 120 units',
      'Today',
      'Reaches the limit on 2026-01-21',
    ]);
  });

  test('finds the crossing on the projection, between the points either side', () => {
    // 40 at day 10 to 120 at day 30: the level of 80 is half way, on day 20 (21 January).
    const { container } = render(forecastChart());
    const point = container.querySelector<HTMLElement>('.crewlet-time-series__crossing')!;
    expect(point.style.left).toBe(`${((20 / 30) * 100).toFixed(3)}%`);
  });

  test('takes a crossing it is given, and draws none where the projection stays under', () => {
    const given = render(forecastChart({ crossing: { at: START + 25 * DAY, label: 'Given' } }));
    expect(words(given.container)).toContain('Given');
    cleanup();
    const under = render(forecastChart({ projection: { from: TODAY, points: [{ t: END, v: 60 }], label: 'Expected' } }));
    expect(under.container.querySelector('.crewlet-time-series__crossing')).toBeNull();
    expect(plotOf(under.container).getAttribute('aria-label')).not.toContain('Reaches');
  });

  test('stretches the plot to hold the forecast, while the scale reads the data', () => {
    const { container } = render(forecastChart());
    const end = plotOf(container).querySelector('.crewlet-time-series__projection')!.getAttribute('points')!.split(' ');
    // The projection's end, the highest mark, stands at the head of the plot.
    expect(end[end.length - 1]).toBe('1000.00,6.00');
    expect(container.querySelector('.crewlet-time-series__range')!.textContent).toBe('peak 40 units');
  });

  test('names every mark in the plot, and hides the words that repeat it', () => {
    const { container } = render(forecastChart());
    expect(plotOf(container).getAttribute('aria-label')).toBe(
      'Spend this month. 2026-01-01 to 2026-01-31, peak 40 units. Limit: 80 units. Expected: 120 units. ' +
        'Today: 2026-01-11. Reaches the limit on 2026-01-21.',
    );
    for (const word of container.querySelectorAll('.crewlet-time-series__word')) {
      expect(word.getAttribute('aria-hidden')).toBe('true');
    }
  });

  test("hands the forecast's facts to the caller's own sentence", () => {
    let facts: unknown;
    render(
      forecastChart({
        summary: (given) => {
          facts = given;
          return 'Own sentence';
        },
      }),
    );
    expect(facts).toMatchObject({
      threshold: { value: 80, label: 'Limit' },
      projection: { label: 'Expected', end: { t: END, v: 120 } },
      today: { at: TODAY, label: 'Today' },
      crossing: { at: START + 20 * DAY, label: 'Reaches the limit on 2026-01-21' },
    });
  });

  test('carries no violation', async () => {
    const { container } = render(
      <main>
        <h1>Spend</h1>
        {forecastChart()}
      </main>,
    );
    expect(await violations(container)).toEqual([]);
  });
});

describe('a histogram of days against today', () => {
  const month = (): HistogramBar[] =>
    days([3, 5, 2, 4, 9, 9]).map((bar, index) => ({
      ...bar,
      state: index === 3 ? 'today' : index > 3 ? 'future' : 'default',
    }));
  const named = (bar: HistogramBar) =>
    `${date(bar.t)}, ` + (bar.state === 'future' ? 'still to come' : `${bar.v} hours${bar.state === 'today' ? ' so far' : ''}`);

  test('marks today and the days to come, which have no height and leave the scale', () => {
    const { container } = render(<Histogram bars={month()} label="Hours each day" summary="14 hours" formatTitle={named} />);
    const slots = [...container.querySelectorAll<HTMLElement>('.crewlet-histogram__bar')];
    expect(slots.map((slot) => slot.dataset.state ?? null)).toEqual([null, null, null, 'today', 'future', 'future']);
    const fill = (slot: HTMLElement) =>
      slot.querySelector<HTMLElement>('.crewlet-histogram__fill')!.style.getPropertyValue('--crewlet-histogram-fill');
    // The tallest recorded day is 5, not the 9 still to come.
    expect(fill(slots[1]!)).toBe('100%');
    expect(fill(slots[4]!)).toBe('0%');
    expect(slots[4]!.hasAttribute('data-empty')).toBe(true);
  });

  test("names each day in the caller's words, and carries no violation", async () => {
    const { container, getAllByRole } = render(
      <main>
        <h1>Hours</h1>
        <Histogram bars={month()} label="Hours each day" summary="14 hours" formatTitle={named} onSelect={() => {}} />
      </main>,
    );
    expect(getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      '2026-01-01, 3 hours',
      '2026-01-02, 5 hours',
      '2026-01-03, 2 hours',
      '2026-01-04, 4 hours so far',
      '2026-01-05, still to come',
      '2026-01-06, still to come',
    ]);
    expect(await violations(container)).toEqual([]);
  });
});
