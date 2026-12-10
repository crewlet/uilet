import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../utils/cx.js';
import { VisuallyHidden } from '../VisuallyHidden/index.js';
import { ChartEmpty } from './ChartEmpty.js';
import { LoadingPlot, LoadingSaid } from './ChartLoading.js';
import { ChartTooltip } from './ChartTooltip.js';

/** What a mark on the track means, and so its tone. */
export type ActivityTrackMarkKind = 'default' | 'accent' | 'warning' | 'danger';

export interface ActivityTrackMark {
  /** When it happened: an ISO date string or epoch milliseconds. A mark outside the window is not drawn. */
  at: string | number;
  /** What happened, in the caller's words: "Cap set", "Plan changed". */
  label: string;
  kind?: ActivityTrackMarkKind | undefined;
}

/** The unit an axis label names, so a custom `formatTick` can word a day and an hour differently. */
export type ActivityTrackTickUnit = 'hour' | 'day';

export interface ActivityTrackProps {
  /** Busy seconds in each bucket, oldest first. The window is `buckets.length` buckets long. */
  buckets: readonly number[];
  /** How long one bucket is: 900 for quarter hours, 3600 for hours. */
  bucketSeconds: number;
  /** When the first bucket starts, as an ISO date string. */
  start: string;
  /** The bucket that is now. Defaults to the last; buckets after it are the future and draw nothing. */
  now?: number | undefined;
  /** The value a full-height bar stands for. Defaults to the busiest bucket up to now. */
  max?: number | undefined;
  /** Events on the window, drawn as ticks over the bars and listed for assistive technology. */
  marks?: readonly ActivityTrackMark[] | undefined;
  /** What the track is: "Work over the last 24 hours". The track's name when no `summary` is given. */
  label: string;
  /**
   * The sentence read in place of the picture, written by the caller, who
   * knows what the numbers mean: "4 hours of work today, 2 tasks running now".
   */
  summary?: string | undefined;
  /** `compact` draws no axis, for a row in a list; `full` draws the axis and the marks' words. */
  variant?: 'compact' | 'full' | undefined;
  /** The data is old: the now segment stops glowing and dims, since nothing is known to be running. */
  stale?: boolean | undefined;
  /** The locale the axis and the marks' times are written in. Defaults to the runtime's. */
  locale?: string | undefined;
  /** The time zone the axis is drawn in. Defaults to the runtime's. */
  timeZone?: string | undefined;
  /** An axis label, in place of the `Intl.DateTimeFormat` default. */
  formatTick?: ((at: Date, unit: ActivityTrackTickUnit) => string) | undefined;
  /** A mark's time, in place of the `Intl.DateTimeFormat` default. */
  formatTime?: ((at: Date) => string) | undefined;
  /** The name of the list of marks. */
  marksLabel?: string | undefined;
  /** What the track says in place of the bars when it has no bucket. */
  emptyLabel?: ReactNode;
  /** The buckets have not arrived: the track holds its room with a placeholder. */
  loading?: boolean | undefined;
  /** What a reader is told while it loads; "Loading" and the label by default. */
  loadingLabel?: string | undefined;
  className?: string | undefined;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** At most this many axis labels and grid lines: a 320px track holds eight short dates. */
const MAX_TICKS = 8;
/** A label starting in the last sliver of the track would run off its end, so none starts there. */
const LAST_LABEL_AT = 0.92;
const HOUR_STEPS = [1, 2, 3, 6, 12];

const MARK_TONE: Record<ActivityTrackMarkKind, string> = {
  default: 'var(--color-text-secondary)',
  accent: 'var(--color-brand-accent)',
  warning: 'var(--color-feedback-warning)',
  danger: 'var(--color-feedback-danger)',
};

interface Tick {
  index: number;
  at: Date;
  unit: ActivityTrackTickUnit;
}

/** The wall-clock hour and minute of an instant in a time zone. */
function clock(at: Date, parts: Intl.DateTimeFormat): { hour: number; minute: number } {
  let hour = 0;
  let minute = 0;
  for (const part of parts.formatToParts(at)) {
    if (part.type === 'hour') hour = Number(part.value) % 24;
    if (part.type === 'minute') minute = Number(part.value);
  }
  return { hour, minute };
}

/**
 * The buckets that start on a round hour or a midnight in the time zone, at
 * the smallest stride that keeps them to eight: every 6 hours over a day,
 * every midnight over a week.
 */
function activityTrackTicks(
  count: number,
  bucketSeconds: number,
  startMs: number,
  timeZone?: string,
): Tick[] {
  if (count <= 0 || !(bucketSeconds > 0) || Number.isNaN(startMs)) return [];
  const parts = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZone });
  const span = count * bucketSeconds * 1000;
  const starts: { index: number; at: Date; hour: number }[] = [];
  for (let index = 0; index < count; index++) {
    const at = new Date(startMs + index * bucketSeconds * 1000);
    const { hour, minute } = clock(at, parts);
    if (minute === 0) starts.push({ index, at, hour });
  }
  const step = HOUR_STEPS.find((hours) => span / (hours * HOUR) <= MAX_TICKS);
  if (step !== undefined && bucketSeconds * 1000 <= step * HOUR) {
    return starts.filter((s) => s.hour % step === 0).map(({ index, at }) => ({ index, at, unit: 'hour' }));
  }
  const midnights = starts.filter((s) => s.hour === 0);
  const every = Math.max(1, Math.ceil(span / DAY / MAX_TICKS));
  return midnights.filter((_, i) => i % every === 0).map(({ index, at }) => ({ index, at, unit: 'day' }));
}

/**
 * A fixed window of busy time, one bar per bucket, with the right edge as now.
 *
 * LIGHT MEANS WORK. History is drawn in the quiet residual data step, an empty
 * bucket draws nothing, and only the now bucket takes the live mark and its
 * glow; a stale track drops the glow and dims it, as nothing is known to run.
 *
 * ONE IMAGE, NAMED BY THE CALLER'S SENTENCE. The bars, grid and axis are
 * decoration of that image. Marks are listed as text after it, so a reader
 * hears every event and its time without a tab stop per mark; the list is on
 * screen in `full` and read only in `compact`, where a pointer gets a tooltip.
 *
 * KEYED BY POSITION IN THE WINDOW, so a rolling window rewrites values rather
 * than nodes, and the one-time grow plays once per mount, never per update.
 */
export function ActivityTrack({
  buckets,
  bucketSeconds,
  start,
  now,
  max,
  marks = [],
  label,
  summary,
  variant = 'compact',
  stale = false,
  locale,
  timeZone,
  formatTick,
  formatTime,
  marksLabel = 'Events',
  emptyLabel = 'Nothing recorded in this window',
  loading = false,
  loadingLabel,
  className,
}: ActivityTrackProps) {
  const [pointed, setPointed] = useState<number | null>(null);
  const full = variant === 'full';
  const root = cx('crewlet-activity-track', `crewlet-activity-track--${variant}`, stale && 'is-stale', className);

  if (loading) {
    return (
      <div className={cx(root, 'crewlet-chart-loading')} aria-busy="true">
        <LoadingPlot height={full ? 'var(--crewlet-activity-track-height, 64px)' : 'var(--crewlet-activity-track-height, 28px)'} />
        <LoadingSaid>{loadingLabel ?? `Loading ${label}`}</LoadingSaid>
      </div>
    );
  }
  if (buckets.length === 0) return <ChartEmpty className={className}>{emptyLabel}</ChartEmpty>;

  const count = buckets.length;
  const nowIndex = Math.min(Math.max(Math.trunc(now ?? count - 1), 0), count - 1);
  const startMs = Date.parse(start);
  const bucketMs = bucketSeconds * 1000;
  const scale = max !== undefined && max > 0 ? max : Math.max(1, ...buckets.slice(0, nowIndex + 1));
  const ticks = activityTrackTicks(count, bucketSeconds, startMs, timeZone);

  const tickFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone });
  const dayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', timeZone });
  const markFormat = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  });
  const tickLabel = (tick: Tick) =>
    formatTick ? formatTick(tick.at, tick.unit) : (tick.unit === 'day' ? dayFormat : tickFormat).format(tick.at);
  const timeLabel = (at: Date) => (formatTime ? formatTime(at) : markFormat.format(at));

  const placed = marks
    .map((mark) => {
      const atMs = typeof mark.at === 'number' ? mark.at : Date.parse(mark.at);
      const offset = (atMs - startMs) / bucketMs;
      return { mark, atMs, offset };
    })
    .filter(({ offset }) => offset >= 0 && offset < count)
    .sort((a, b) => a.atMs - b.atMs);
  const read = pointed == null ? null : placed[pointed];

  // A list, said to be one: the markers are off, and WebKit drops the role with them.
  const markList = (
    // eslint-disable-next-line jsx-a11y/no-redundant-roles
    <ul role="list" className="crewlet-activity-track__marks" aria-label={marksLabel}>
      {placed.map(({ mark, atMs }) => (
        <li key={`${atMs}-${mark.label}`} className="crewlet-activity-track__mark">
          <span
            className={cx('crewlet-activity-track__swatch', `crewlet-activity-track__tick--${mark.kind ?? 'default'}`)}
            aria-hidden="true"
          />
          <span className="crewlet-activity-track__mark-label">{mark.label}</span>
          <span className="crewlet-activity-track__mark-time">{timeLabel(new Date(atMs))}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <div
      className={root}
      role={placed.length > 0 ? 'group' : undefined}
      aria-label={placed.length > 0 ? label : undefined}
      style={{ '--crewlet-activity-track-buckets': count } as CSSProperties}
    >
      <div className="crewlet-activity-track__frame" onPointerLeave={() => setPointed(null)}>
        <div className="crewlet-activity-track__plot" role="img" aria-label={summary ?? label}>
          {ticks.map((tick) => (
            <span
              key={`grid-${tick.index}`}
              className="crewlet-activity-track__grid"
              style={{ left: `${(tick.index / count) * 100}%` }}
            />
          ))}
          {buckets.map((value, index) => {
            const isNow = index === nowIndex;
            const future = index > nowIndex;
            const drawn = !future && value > 0;
            return (
              <span
                key={index}
                className={cx(
                  'crewlet-activity-track__bar',
                  isNow && 'is-now',
                  future && 'is-future',
                  drawn && 'is-busy',
                )}
                style={
                  drawn
                    ? ({
                        '--crewlet-activity-track-fill': `${(Math.min(value, scale) / scale) * 100}%`,
                      } as CSSProperties)
                    : undefined
                }
              />
            );
          })}
        </div>
        {placed.length > 0 && (
          <div className="crewlet-activity-track__ticks" aria-hidden="true">
            {placed.map(({ mark, atMs, offset }, index) => (
              <span
                key={`${atMs}-${mark.label}`}
                className={cx('crewlet-activity-track__tick', `crewlet-activity-track__tick--${mark.kind ?? 'default'}`)}
                style={{ left: `${(offset / count) * 100}%` }}
                onPointerEnter={() => setPointed(index)}
              />
            ))}
          </div>
        )}
        {placed.length > 0 && (
          <ChartTooltip
            open={read != null}
            anchor={read == null ? undefined : { start: read.offset / count }}
            title={read == null ? undefined : timeLabel(new Date(read.atMs))}
            rows={
              read == null
                ? []
                : [{ id: 'mark', name: read.mark.label, value: null, color: MARK_TONE[read.mark.kind ?? 'default'] }]
            }
          />
        )}
      </div>
      {full && ticks.length > 0 && (
        <div className="crewlet-activity-track__axis" aria-hidden="true">
          {ticks
            .filter((tick) => tick.index / count <= LAST_LABEL_AT)
            .map((tick) => (
              <span
                key={tick.index}
                className="crewlet-activity-track__label"
                style={{ left: `${(tick.index / count) * 100}%` }}
              >
                {tickLabel(tick)}
              </span>
            ))}
        </div>
      )}
      {placed.length > 0 && (full ? markList : <VisuallyHidden as="div">{markList}</VisuallyHidden>)}
    </div>
  );
}
