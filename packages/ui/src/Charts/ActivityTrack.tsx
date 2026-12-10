import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, KeyboardEvent, ReactNode } from 'react';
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
  /**
   * How a value maps to a height. `sqrt`, the default, keeps a few busy
   * minutes visible beside a full hour; `linear` is the true ratio. A busy
   * bucket keeps a two-pixel floor in both.
   */
  scale?: 'sqrt' | 'linear' | undefined;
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
  /** The data is old: the now segment is drawn quiet (neutral, no glow), since nothing is known to be running. */
  stale?: boolean | undefined;
  /** The locale the axis and the marks' times are written in. The runtime's when absent or invalid. */
  locale?: string | undefined;
  /** The time zone the axis is drawn in. The runtime's when absent or invalid. */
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

const MINUTE = 60_000;
const DAY_MINUTES = 24 * 60;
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
  /** Where it stands, in buckets from the start: a local hour can fall inside a bucket. */
  offset: number;
  at: Date;
  unit: ActivityTrackTickUnit;
}

/**
 * A date format that cannot throw during render: an invalid locale falls back
 * to the runtime's, then an invalid time zone does too, as the props document.
 */
function dateFormat(
  locale: string | undefined,
  timeZone: string | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  for (const [tag, zone] of [
    [locale, timeZone],
    [undefined, timeZone],
    [locale, undefined],
  ] as const) {
    try {
      return new Intl.DateTimeFormat(tag, { ...options, timeZone: zone });
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
  return new Intl.DateTimeFormat(undefined, options);
}

/** The wall-clock minutes since local midnight of an instant, seconds included. */
function localMinutes(at: Date, parts: Intl.DateTimeFormat): number {
  let minutes = 0;
  for (const part of parts.formatToParts(at)) {
    if (part.type === 'hour') minutes += (Number(part.value) % 24) * 60;
    if (part.type === 'minute') minutes += Number(part.value);
    if (part.type === 'second') minutes += Number(part.value) / 60;
  }
  return minutes;
}

/**
 * The local round hours (or midnights) inside the window, each placed where it
 * falls, so a zone a half hour off the buckets still gets its grid. The stride
 * is the smallest that keeps them to eight: every 3 hours over a day, every
 * midnight over a week.
 */
function activityTrackTicks(count: number, bucketSeconds: number, startMs: number, parts: Intl.DateTimeFormat): Tick[] {
  if (count <= 0 || !(bucketSeconds > 0) || Number.isNaN(startMs)) return [];
  const length = bucketSeconds / 60;
  const starts = Array.from({ length: count }, (_, index) => localMinutes(new Date(startMs + index * bucketSeconds * 1000), parts));
  const boundaries = (every: number): Tick[] => {
    const out: Tick[] = [];
    starts.forEach((m0, index) => {
      const into = Math.ceil(m0 / every) * every - m0;
      if (into < length) {
        const at = new Date(startMs + index * bucketSeconds * 1000 + into * MINUTE);
        out.push({ offset: index + into / length, at, unit: every < DAY_MINUTES ? 'hour' : 'day' });
      }
    });
    return out;
  };
  for (const hours of HOUR_STEPS) {
    if (hours * 60 < length) continue;
    const ticks = boundaries(hours * 60);
    if (ticks.length <= MAX_TICKS) return ticks;
  }
  if (DAY_MINUTES < length) return [];
  const midnights = boundaries(DAY_MINUTES);
  const every = Math.max(1, Math.ceil(midnights.length / MAX_TICKS));
  return midnights.filter((_, i) => i % every === 0);
}

/**
 * A fixed window of busy time, one bar per bucket, with the right edge as now.
 *
 * LIGHT MEANS WORK. History is drawn in the quiet residual data step, an empty
 * bucket draws nothing, and only the now bucket takes the live mark and its
 * glow; a stale track draws now quiet, as nothing is known to run.
 *
 * ONE IMAGE, NAMED BY THE CALLER'S SENTENCE. The bars, grid and axis are
 * decoration of that image. Marks are listed as text after it with their
 * time, so no mark needs a tab stop: on screen in `full`; in `compact` read
 * by assistive technology, and shown in a popover while the track has focus,
 * which makes the track itself its one tab stop.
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
  scale = 'sqrt',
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
  const [revealed, setRevealed] = useState(false);
  // A press focuses the track on its way to a pointer reading; only a key reveals the list.
  const pressed = useRef(false);
  const full = variant === 'full';
  const root = cx('crewlet-activity-track', `crewlet-activity-track--${variant}`, stale && 'is-stale', className);

  // A pointer tooltip closes on Escape wherever focus is, so it never traps the reader's view.
  useEffect(() => {
    if (pointed == null) return undefined;
    const close = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setPointed(null);
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [pointed]);

  if (loading) {
    return (
      <div className={cx(root, 'crewlet-chart-loading')} aria-busy="true">
        <LoadingPlot height={full ? 'var(--crewlet-activity-track-height, var(--spacing-10))' : 'var(--crewlet-activity-track-height, var(--size-row-sm))'} />
        <LoadingSaid>{loadingLabel ?? `Loading ${label}`}</LoadingSaid>
      </div>
    );
  }
  if (buckets.length === 0) return <ChartEmpty className={className}>{emptyLabel}</ChartEmpty>;

  const count = buckets.length;
  const nowIndex = Math.min(Math.max(Math.trunc(now ?? count - 1), 0), count - 1);
  const startMs = Date.parse(start);
  const bucketMs = bucketSeconds * 1000;
  const top = max !== undefined && max > 0 ? max : Math.max(1, ...buckets.slice(0, nowIndex + 1));
  const height = (value: number) => {
    const ratio = Math.min(value, top) / top;
    return (scale === 'linear' ? ratio : Math.sqrt(ratio)) * 100;
  };

  const parts = dateFormat('en-US', timeZone, { hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
  const ticks = activityTrackTicks(count, bucketSeconds, startMs, parts);
  const tickFormat = dateFormat(locale, timeZone, { hour: '2-digit', minute: '2-digit' });
  const dayFormat = dateFormat(locale, timeZone, { weekday: 'short', day: 'numeric' });
  const markFormat = dateFormat(locale, timeZone, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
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
  const markKey = (atMs: number, label: string, index: number) => `${index}-${atMs}-${label}`;
  // Compact with marks is one tab stop, the group, whose focus shows the list.
  const focusable = !full && placed.length > 0;

  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && !pressed.current) setRevealed(true);
    pressed.current = false;
  };
  // A press on the focused track brings no focus event to clear its mark, so
  // leaving clears it too and the next Tab-in reveals. Not pointerup: a tap
  // focuses after it.
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    pressed.current = false;
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setRevealed(false);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || (!revealed && pointed == null)) return;
    // It closes what it opened and stops there, so a dialog around the track stays open.
    event.preventDefault();
    event.stopPropagation();
    setRevealed(false);
    setPointed(null);
  };

  // A list, said to be one: the markers are off, and WebKit drops the role with them.
  const markList = (
    // eslint-disable-next-line jsx-a11y/no-redundant-roles
    <ul role="list" className="crewlet-activity-track__marks" aria-label={marksLabel}>
      {placed.map(({ mark, atMs }, index) => (
        <li key={markKey(atMs, mark.label, index)} className="crewlet-activity-track__mark">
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
    // The group takes focus only to show its marks' list, which a key alone opens.
    <div
      className={cx(root, focusable && 'is-focusable')}
      role={placed.length > 0 ? 'group' : undefined}
      aria-label={placed.length > 0 ? label : undefined}
      tabIndex={focusable ? 0 : undefined}
      onFocus={focusable ? onFocus : undefined}
      onBlur={focusable ? onBlur : undefined}
      onPointerDown={focusable ? () => (pressed.current = true) : undefined}
      onPointerCancel={focusable ? () => (pressed.current = false) : undefined}
      onKeyDown={placed.length > 0 ? onKeyDown : undefined}
      style={{ '--crewlet-activity-track-buckets': count } as CSSProperties}
    >
      <div className="crewlet-activity-track__frame" onPointerLeave={() => setPointed(null)}>
        <div className="crewlet-activity-track__plot" role="img" aria-label={summary ?? label}>
          {ticks.map((tick) => (
            <span
              key={`grid-${tick.at.getTime()}`}
              className="crewlet-activity-track__grid"
              style={{ left: `${(tick.offset / count) * 100}%` }}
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
                style={drawn ? ({ '--crewlet-activity-track-fill': `${height(value)}%` } as CSSProperties) : undefined}
              />
            );
          })}
        </div>
        {placed.length > 0 && (
          <div className="crewlet-activity-track__ticks" aria-hidden="true">
            {placed.map(({ mark, atMs, offset }, index) => (
              <span
                key={markKey(atMs, mark.label, index)}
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
            .filter((tick) => tick.offset / count <= LAST_LABEL_AT)
            .map((tick) => (
              <span
                key={tick.at.getTime()}
                className="crewlet-activity-track__label"
                style={{ left: `${(tick.offset / count) * 100}%` }}
              >
                {tickLabel(tick)}
              </span>
            ))}
        </div>
      )}
      {placed.length > 0 &&
        (full ? (
          markList
        ) : revealed ? (
          <div className="crewlet-activity-track__popover">{markList}</div>
        ) : (
          <VisuallyHidden as="div">{markList}</VisuallyHidden>
        ))}
    </div>
  );
}
