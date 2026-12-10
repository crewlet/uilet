/**
 * What a track owes its reader: one slot per bucket at the true ratio, now at
 * its right edge as the one lit mark, marks placed in time and listed as text,
 * one image named by the caller's sentence, and still under reduced motion.
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test } from 'vitest';
import { installMotion } from '../../../../apps/ui-tests/src/cascade.js';
import { ActivityTrack, type ActivityTrackProps } from './index.js';

afterEach(cleanup);

const START = '2026-09-21T00:00:00.000Z';
const QUARTER = 900;
const HOUR = 3600;

/** A day of quarter hours: quiet at night, busy through the day. */
const day = Array.from({ length: 96 }, (_, i) => (i >= 32 && i < 72 ? ((i * 37) % 900) : 0));
/** A week of hours, every bucket busy for a tenth of its hour. */
const week = Array.from({ length: 168 }, () => 360);

function track(extra: Partial<ActivityTrackProps> = {}) {
  return render(
    <ActivityTrack
      buckets={[0, 450, 900, 300]}
      bucketSeconds={QUARTER}
      start={START}
      label="Work over the last hour"
      timeZone="UTC"
      locale="en-GB"
      {...extra}
    />,
  );
}

const bars = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.crewlet-activity-track__bar')];
const fill = (bar: HTMLElement) => bar.style.getPropertyValue('--crewlet-activity-track-fill');

describe('the bars', () => {
  test('one slot per bucket, at the true ratio of the busiest bucket on a linear scale', () => {
    const { container } = track({ scale: 'linear' });
    const drawn = bars(container);
    expect(drawn).toHaveLength(4);
    expect(drawn.map(fill)).toEqual(['', '50%', '100%', '33.33333333333333%']);
    // An empty bucket draws nothing: light means work.
    expect(drawn[0]!.classList.contains('is-busy')).toBe(false);
  });

  test('a given max is the full height, and a bucket over it is clamped', () => {
    const { container } = track({ buckets: [450, 1800], max: 900, scale: 'linear' });
    expect(bars(container).map(fill)).toEqual(['50%', '100%']);
  });

  test('the default scale is the square root, so a little work stays visible', () => {
    const { container } = track({ buckets: [0, 225, 900] });
    expect(bars(container).map(fill)).toEqual(['', '50%', '100%']);
  });

  test('a 24 hour window of quarter hours and a 7 day window of hours', () => {
    const { container: a } = track({ buckets: day });
    expect(bars(a)).toHaveLength(96);
    cleanup();
    const { container: b } = track({ buckets: week, bucketSeconds: HOUR });
    expect(bars(b)).toHaveLength(168);
    expect(bars(b).every((bar) => fill(bar) === '100%')).toBe(true);
  });

  test('all zero draws the window with no bar, not the empty sentence', () => {
    const { container } = track({ buckets: [0, 0, 0] });
    expect(bars(container)).toHaveLength(3);
    expect(container.querySelector('.is-busy')).toBeNull();
    expect(screen.getByRole('img', { name: 'Work over the last hour' })).toBeTruthy();
  });

  test('no bucket at all is the empty sentence', () => {
    track({ buckets: [], emptyLabel: 'No work yet' });
    expect(screen.getByText('No work yet')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });

  test('loading holds the room and says so once', () => {
    const { container } = track({ loading: true });
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Loading Work over the last hour');
  });
});

describe('now', () => {
  test('is the last bucket by default, and the one lit mark', () => {
    const { container } = track();
    const lit = container.querySelectorAll('.is-now');
    expect(lit).toHaveLength(1);
    expect(lit[0]).toBe(bars(container)[3]);
  });

  test('a now index leaves the buckets after it as the future, undrawn and out of the scale', () => {
    const { container } = track({ buckets: [300, 600, 9000, 9000], now: 1, scale: 'linear' });
    const drawn = bars(container);
    expect(drawn[1]!.classList.contains('is-now')).toBe(true);
    expect(drawn.slice(2).every((bar) => bar.classList.contains('is-future') && !bar.classList.contains('is-busy'))).toBe(true);
    expect(drawn.map(fill)).toEqual(['50%', '100%', '', '']);
  });

  test('stale marks the track so now stops glowing', () => {
    const { container } = track({ stale: true });
    expect(container.querySelector('.crewlet-activity-track')!.classList.contains('is-stale')).toBe(true);
  });

  test('glows when live, and neither glows nor moves under stale or reduced motion', () => {
    for (const [preference, stale] of [
      ['no-preference', false],
      ['no-preference', true],
      ['reduce', false],
    ] as const) {
      const uninstall = installMotion(preference, 'Charts/Charts.css');
      const { container } = track({ stale });
      const now = getComputedStyle(container.querySelector('.is-now')!);
      const history = getComputedStyle(bars(container)[1]!);
      expect(now.boxShadow === 'none' || now.boxShadow === '', `${preference} stale=${stale}`).toBe(stale);
      expect(history.animation === 'none', preference).toBe(preference === 'reduce');
      if (preference !== 'reduce') expect(history.animation).not.toMatch(/infinite/);
      cleanup();
      uninstall();
    }
  });
});

describe('the reading', () => {
  test('the track is one image named by the summary, or by the label without one', () => {
    track({ summary: '2 hours of work today, 1 task running now' });
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('2 hours of work today, 1 task running now');
    cleanup();
    track();
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Work over the last hour');
  });

  test('marks are placed in time, listed with their time, and take no tab stop', () => {
    const { container } = track({
      buckets: week,
      bucketSeconds: HOUR,
      variant: 'full',
      marks: [
        { at: '2026-09-24T12:00:00.000Z', label: 'Plan changed', kind: 'accent' },
        { at: '2026-09-22T06:00:00.000Z', label: 'Cap set' },
        { at: '2026-10-30T00:00:00.000Z', label: 'Outside the window' },
      ],
    });
    const ticks = [...container.querySelectorAll<HTMLElement>('.crewlet-activity-track__tick')];
    expect(ticks.map((tick) => tick.style.left)).toEqual([`${(30 / 168) * 100}%`, `${(84 / 168) * 100}%`]);
    const list = screen.getByRole('list', { name: 'Events' });
    expect([...list.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['Cap setTue 06:00', 'Plan changedThu 12:00']);
    expect(container.querySelector('[tabindex]')).toBeNull();
    expect(screen.getByRole('group', { name: 'Work over the last hour' })).toBeTruthy();
  });

  test('pointing at a mark opens its tooltip, and Escape closes it wherever focus is', () => {
    const { container } = track({ marks: [{ at: '2026-09-21T00:30:00.000Z', label: 'Cap set' }] });
    fireEvent.pointerEnter(container.querySelector('.crewlet-activity-track__tick')!);
    expect(container.querySelector('.crewlet-chart-tooltip')).not.toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(container.querySelector('.crewlet-chart-tooltip')).toBeNull();
  });

  test('compact with marks is one tab stop that shows the list, and Escape or leaving hides it', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <>
        <ActivityTrack
          buckets={[0, 450, 900, 300]}
          bucketSeconds={QUARTER}
          start={START}
          label="Work over the last hour"
          timeZone="UTC"
          marks={[{ at: '2026-09-21T00:30:00.000Z', label: 'Cap set' }]}
        />
        <button type="button">After</button>
      </>,
    );
    const hidden = () => screen.getByRole('list', { name: 'Events' }).closest('.crewlet-visually-hidden') != null;
    expect(hidden()).toBe(true);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Work over the last hour' }));
    expect(hidden()).toBe(false);
    expect(container.querySelector('.crewlet-activity-track__popover')).not.toBeNull();
    // The marks themselves take no tab stop.
    expect(container.querySelectorAll('[tabindex]')).toHaveLength(1);
    await user.keyboard('{Escape}');
    expect(hidden()).toBe(true);
    // Coming back shows it again, and leaving hides it.
    await user.tab();
    await user.tab({ shift: true });
    expect(hidden()).toBe(false);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'After' }));
    expect(hidden()).toBe(true);
  });

  test('a press does not open the list, and compact with no marks takes no tab stop', () => {
    const { container } = track({ marks: [{ at: '2026-09-21T00:30:00.000Z', label: 'Cap set' }] });
    const group = screen.getByRole('group');
    fireEvent.pointerDown(group);
    fireEvent.focus(group);
    expect(container.querySelector('.crewlet-activity-track__popover')).toBeNull();
    cleanup();
    const { container: plain } = track();
    expect(plain.querySelector('[tabindex]')).toBeNull();
  });

  test('a press on the focused track, or a cancelled press, leaves the next Tab-in revealing the list', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <>
        <button type="button">Before</button>
        <ActivityTrack
          buckets={[0, 450, 900, 300]}
          bucketSeconds={QUARTER}
          start={START}
          label="Work over the last hour"
          timeZone="UTC"
          marks={[{ at: '2026-09-21T00:30:00.000Z', label: 'Cap set' }]}
        />
      </>,
    );
    const popover = () => container.querySelector('.crewlet-activity-track__popover');
    const group = screen.getByRole('group');
    await user.tab();
    await user.tab();
    expect(document.activeElement).toBe(group);
    expect(popover()).not.toBeNull();
    // Already focused: no focus event follows the press.
    fireEvent.pointerDown(group);
    await user.tab({ shift: true });
    expect(popover()).toBeNull();
    await user.tab();
    expect(popover()).not.toBeNull();
    await user.tab({ shift: true });
    // A press the browser cancels (a scroll) never focuses.
    fireEvent.pointerDown(group);
    fireEvent.pointerCancel(group);
    await user.tab();
    expect(popover()).not.toBeNull();
  });

  test('two marks with the same time and label are both drawn', () => {
    const same = { at: '2026-09-21T00:30:00.000Z', label: 'Cap set' };
    const { container } = track({ marks: [same, same] });
    expect(container.querySelectorAll('.crewlet-activity-track__tick')).toHaveLength(2);
    expect(screen.getAllByText('Cap set')).toHaveLength(2);
  });

  test('pointing at a mark opens its tooltip', () => {
    const { container } = track({ marks: [{ at: '2026-09-21T00:30:00.000Z', label: 'Cap set', kind: 'warning' }] });
    fireEvent.pointerEnter(container.querySelector('.crewlet-activity-track__tick')!);
    const tip = container.querySelector('.crewlet-chart-tooltip')!;
    expect(tip.textContent).toContain('Cap set');
    fireEvent.pointerLeave(container.querySelector('.crewlet-activity-track__frame')!);
    expect(container.querySelector('.crewlet-chart-tooltip')).toBeNull();
  });

  test('compact keeps the marks for assistive technology only, and draws no axis', () => {
    const { container } = track({ buckets: day, marks: [{ at: '2026-09-21T10:00:00.000Z', label: 'Cap set' }] });
    expect(container.querySelector('.crewlet-activity-track__axis')).toBeNull();
    expect(screen.getByRole('list', { name: 'Events' }).closest('.crewlet-visually-hidden')).not.toBeNull();
  });

  test('full writes a few axis labels in the locale and time zone, on hour or day lines', () => {
    const { container } = track({ buckets: day, variant: 'full' });
    const labels = [...container.querySelectorAll('.crewlet-activity-track__label')].map((label) => label.textContent);
    expect(labels).toEqual(['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00']);
    expect(container.querySelectorAll('.crewlet-activity-track__grid')).toHaveLength(8);
    cleanup();
    const { container: weekly } = track({ buckets: week, bucketSeconds: HOUR, variant: 'full' });
    const days = [...weekly.querySelectorAll('.crewlet-activity-track__label')].map((label) => label.textContent);
    expect(days).toEqual(['Mon 21', 'Tue 22', 'Wed 23', 'Thu 24', 'Fri 25', 'Sat 26', 'Sun 27']);
  });

  test('a half-hour zone still gets its local round hours, placed inside the buckets', () => {
    const { container } = track({ buckets: day.slice(0, 24).concat(day.slice(0, 72)), timeZone: 'Asia/Kolkata', variant: 'full' });
    const grid = [...container.querySelectorAll<HTMLElement>('.crewlet-activity-track__grid')];
    expect(grid).toHaveLength(8);
    // 00:00 UTC is 05:30 there, so 06:00 falls two quarter hours in.
    expect(grid[0]!.style.left).toBe(`${(2 / 96) * 100}%`);
    const labels = [...container.querySelectorAll('.crewlet-activity-track__label')].map((label) => label.textContent);
    expect(labels[0]).toBe('06:00');
    cleanup();
    const { container: hourly } = track({ buckets: week, bucketSeconds: HOUR, timeZone: 'Asia/Kolkata', variant: 'full' });
    const midnights = [...hourly.querySelectorAll<HTMLElement>('.crewlet-activity-track__grid')];
    expect(midnights).toHaveLength(7);
    // Local midnight is 18:30 UTC, half way into the nineteenth hour.
    expect(midnights[0]!.style.left).toBe(`${(18.5 / 168) * 100}%`);
  });

  test('an invalid locale or time zone falls back to the runtime default instead of throwing', () => {
    expect(() => track({ locale: 'not a locale!', variant: 'full', buckets: day })).not.toThrow();
    expect(screen.getByRole('img')).toBeTruthy();
    cleanup();
    expect(() => track({ timeZone: 'Nowhere/Never', variant: 'full', buckets: day })).not.toThrow();
    cleanup();
    expect(() =>
      track({ locale: 'not a locale!', timeZone: 'Nowhere/Never', marks: [{ at: START, label: 'Cap set' }] }),
    ).not.toThrow();
  });

  test('a custom tick format is given the unit it names', () => {
    const { container } = track({
      buckets: week,
      bucketSeconds: HOUR,
      variant: 'full',
      formatTick: (at, unit) => `${unit}:${at.getUTCDate()}`,
    });
    expect(container.querySelector('.crewlet-activity-track__label')!.textContent).toBe('day:21');
  });
});

test('the markup is the same on every render of the same input', () => {
  const props: ActivityTrackProps = {
    buckets: day,
    bucketSeconds: QUARTER,
    start: START,
    label: 'Work over the last 24 hours',
    variant: 'full',
    timeZone: 'UTC',
    locale: 'en-GB',
    marks: [{ at: '2026-09-21T10:00:00.000Z', label: 'Cap set' }],
  };
  expect(renderToStaticMarkup(<ActivityTrack {...props} />)).toBe(renderToStaticMarkup(<ActivityTrack {...props} />));
});
