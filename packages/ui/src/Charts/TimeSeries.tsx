import { useId } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { cx } from '../utils/cx.js';
import { ChartEmpty } from './ChartEmpty.js';
import { LoadingPlot, LoadingSaid, LoadingWord } from './ChartLoading.js';
import { ChartTooltip } from './ChartTooltip.js';
import { DATA_COLOR_OTHER, dataColor } from './dataColor.js';
import { Legend } from './Legend.js';
import { useChartHover } from './useChartHover.js';

export interface SeriesPoint {
  /** The bucket's start, epoch milliseconds. */
  t: number;
  v: number;
}

export interface Series {
  /** Keyed by id, so a push that reorders the series moves no other one. */
  id: string;
  name: string;
  points: readonly SeriesPoint[];
  /** Defaults to the series' own place in the data ramp. */
  color?: string;
}

/** A level the series is read against, such as a limit: a line across the plot under its own words. */
export interface TimeSeriesThreshold {
  value: number;
  /** The level's name, the caller's words: "Limit". Its value is read out by `format` beside it. */
  label: string;
}

/** Where a series is expected to go: a dashed line from a point on it to the points given. */
export interface TimeSeriesProjection {
  /**
   * The instant it leaves from, read off the first series: its point there is
   * the projection's first. Left out, the projection starts at its own first point.
   */
  from?: number;
  /** The projected points, oldest first. */
  points: readonly SeriesPoint[];
  /** What the projection is, the caller's words: "Expected by the end of the month". */
  label: string;
}

/** An instant marked by a rule across the plot, such as now. */
export interface TimeSeriesRule {
  at: number;
  /** The rule's words, drawn at its top: "Today". */
  label: string;
}

/**
 * Where the projection reaches the threshold, marked by a point on the
 * threshold's line. Left without `at`, the instant is found on the projection.
 */
export interface TimeSeriesCrossing {
  at?: number;
  /** Its words, given the instant: (at) => `Reaches the limit on ${day(at)}`. */
  label: string | ((at: number) => string);
}

export interface TimeSeriesProps {
  series: readonly Series[];
  /** The window the chart draws, epoch milliseconds. */
  from: number;
  to: number;
  /**
   * What the chart is, read in place of the picture: "tokens spent per hour".
   * Required, because a picture with no name is announced as "image" and the
   * reader is left to guess.
   */
  label: string;
  /** How tall the plot is, as a CSS length. */
  height?: string;
  /** How a value reads out. Defaults to the reader's own locale. */
  format?: (value: number) => string;
  /** How an instant reads out under the plot. Defaults to the reader's locale. */
  formatTime?: (at: number) => string;
  /**
   * The chart's own sentence, where the name is not the whole story. The
   * default names the window and each series' peak, which is what the shape
   * shows.
   */
  summary?: (facts: {
    from: number;
    to: number;
    peak: number;
    series: { name: string; peak: number }[];
    /** The forecast's facts, where the chart was given them; the crossing's instant is resolved. */
    threshold?: TimeSeriesThreshold;
    projection?: { label: string; end: SeriesPoint };
    today?: TimeSeriesRule;
    crossing?: { at: number; label: string };
  }) => string;
  /**
   * A level to read the series against, drawn as a line in the warning tone
   * with its words and value at the plot's end. The scale stretches to hold it.
   */
  threshold?: TimeSeriesThreshold;
  /** Where a series is expected to go, drawn dashed in a quiet tone. The scale stretches to hold it. */
  projection?: TimeSeriesProjection;
  /** A rule across the plot at one instant, such as today, with its words at the top. */
  today?: TimeSeriesRule;
  /** The point where the projection reaches the threshold: see the type. Drawn only with a threshold. */
  crossing?: TimeSeriesCrossing;
  /**
   * Where the legend goes: `below`, the default, under the scale, or `none`
   * for a screen that names the series somewhere the chart cannot reach, such
   * as a card whose title names its one series. A split that answered one band
   * still draws its key: nothing else names the band.
   */
  legend?: 'below' | 'none';
  /** What the chart says in place of the plot when no series has a point. */
  emptyLabel?: ReactNode;
  /**
   * The series have not arrived: the chart holds the room it will draw in
   * (its plot, its scale and a legend row) with a placeholder.
   */
  loading?: boolean;
  /** What a reader is told while it loads; "Loading" and the label by default. */
  loadingLabel?: string;
  className?: string;
}

/**
 * A quantity over time, when TIME is the question.
 *
 * THE X DOMAIN IS THE WINDOW, NOT THE DATA. A series that covers only the last
 * ten minutes of a twenty-four hour window is drawn in the last twentieth of
 * the plot, never stretched across it. Stretching is how a quiet company came
 * to look busy.
 *
 * THE PICTURE IS NOT THE ONLY COPY. The window's ends and the peak are drawn
 * as text under the plot, and the summary sentence is the plot's own name, so
 * a reader who cannot see it has the same facts rather than an "image".
 *
 * ONCE, THOUGH. The sentence was the plot's `aria-label` AND a visually
 * hidden line beside it, so a screen reader read the whole of it, then the
 * scale, then the whole of it again. A name is how a graphic carries its
 * meaning; a second copy in the text is not a fallback, it is a repeat.
 *
 * A READING, BY POINTER OR BY KEY. Over the plot a crosshair stands on the
 * nearest instant any series has a point at, and a tooltip beside it reads
 * every series at that instant. The plot is one tab stop, and ←/→ walk the
 * same instants (see `useChartHover`), so what a mouse can read a keyboard
 * can too; the tooltip is the live region, so a screen reader hears each one.
 *
 * The plot is hand drawn rather than taken from a charting library for one
 * reason that decides it: every mark here reads tokens, in two themes, at the
 * contrast floors the palette suite measures, and a library's theming surface
 * is a second design system to keep in step with this one.
 */
export function TimeSeries({
  series,
  from,
  to,
  label,
  height = '7.5rem',
  format = (value) => value.toLocaleString(),
  formatTime = (at) => new Date(at).toLocaleString(),
  summary,
  legend = 'below',
  emptyLabel = 'Nothing recorded in this window',
  loading = false,
  loadingLabel,
  threshold,
  projection,
  today,
  crossing,
  className,
}: TimeSeriesProps) {
  const id = useId();
  /*
   * The plot is drawn in a viewBox of its own and stretched to the width it is
   * given, so the geometry never depends on a measured pixel: an element that
   * has not been laid out yet has no width, and a chart that waits for one
   * draws nothing on its first frame. The stroke is `non-scaling`, which is
   * what stops the stretch turning a one pixel line into a wedge.
   */
  const width = 1000;
  const plot = 120;
  /*
   * THE ROOM OVER THE PEAK AND UNDER THE LOW IS ONE ROOM: what a reading's
   * point needs (its 4px radius and the 2px ring that cuts it out, at the
   * default height) to stay inside the plot at either extreme. The foot was
   * three times the head and held nothing, so the scale's words stood 18px
   * under the baseline where a column chart's stand 4px under its own.
   */
  const head = 6;
  const footer = head;
  const span = to - from;
  const peaks = series.map((one) => Math.max(0, ...one.points.map((point) => point.v)));
  const peak = Math.max(1, ...peaks);
  /*
   * THE SCALE RUNS FROM ZERO TO THE PEAK, AND BELOW ZERO WHEN A VALUE IS. A
   * net change, a balance or a margin goes negative, and a scale that started
   * at zero drew those points under the plot, through the scale's words.
   * The baseline is zero wherever it falls, and an area fills to it.
   */
  const low = Math.min(0, ...series.flatMap((one) => one.points.map((point) => point.v)));
  /*
   * A THRESHOLD OR A PROJECTION OUTSIDE THE DATA STRETCHES THE PLOT, never
   * the words: the scale under it still reads the data's own peak and low.
   */
  const projected = projectionPoints(projection, series[0]);
  const marks = [...projected.map((point) => point.v), ...(threshold ? [threshold.value] : [])];
  const top = Math.max(peak, ...marks);
  const bottom = Math.min(low, ...marks);
  /*
   * A WINDOW OF ONE INSTANT is drawn at the middle of the plot. Over a span
   * of nothing, every point stood on the plot's left edge, half outside it.
   */
  const x = (at: number) => (span > 0 ? ((at - from) / span) * width : width / 2);
  const y = (value: number) => head + ((top - value) / (top - bottom)) * (plot - head - footer);
  const zero = y(0);

  /*
   * The instants a reading can stand on: every one any series has a point
   * at, once, in order. A reading between two of them snaps to the nearer,
   * because a crosshair between points reads a value nobody recorded.
   */
  const instants = [...new Set(series.flatMap((one) => one.points.map((point) => point.t)))].sort((a, b) => a - b);
  const hover = useChartHover(instants.length);
  const reading = hover.active == null ? null : instants[hover.active]!;

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0 || instants.length === 0) return;
    const at = from + ((event.clientX - box.left) / box.width) * Math.max(1, span);
    let nearest = 0;
    for (let index = 1; index < instants.length; index += 1) {
      if (Math.abs(instants[index]! - at) < Math.abs(instants[nearest]! - at)) nearest = index;
    }
    hover.point(nearest);
  };

  /*
   * THE FORECAST IS SAID AS WELL AS DRAWN: the threshold, where the projection
   * ends, the rule and the crossing each add a clause to the plot's name, so a
   * reader who cannot see a dash or a point is told what it marks.
   */
  const end = projected[projected.length - 1];
  const crossAt = threshold && crossing ? (crossing.at ?? crossingOf(projected, threshold.value)) : undefined;
  const crossed =
    crossing && crossAt != null
      ? { at: crossAt, label: typeof crossing.label === 'function' ? crossing.label(crossAt) : crossing.label }
      : undefined;
  const forecast = {
    ...(threshold ? { threshold } : {}),
    ...(projection && end ? { projection: { label: projection.label, end } } : {}),
    ...(today ? { today } : {}),
    ...(crossed ? { crossing: crossed } : {}),
  };
  const sentence = summary
    ? summary({
        from,
        to,
        peak,
        series: series.map((one, index) => ({ name: one.name, peak: peaks[index] ?? 0 })),
        ...forecast,
      })
    : [
        `${label}. ${formatTime(from)} to ${formatTime(to)}, peak ${format(peak)}${low < 0 ? `, low ${format(low)}` : ''}.`,
        ...(threshold ? [`${threshold.label}: ${format(threshold.value)}.`] : []),
        ...(projection && end ? [`${projection.label}: ${format(end.v)}.`] : []),
        ...(today ? [`${today.label}: ${formatTime(today.at)}.`] : []),
        ...(crossed ? [`${crossed.label}.`] : []),
      ].join(' ');

  /*
   * NOTHING TO DRAW IS SAID, NOT DRAWN. A plot of no points was an empty grid
   * over a scale of the epoch ("12/31/1969 … peak 1"), which read as data.
   */
  if (loading) {
    return (
      <figure className={cx('crewlet-time-series', 'crewlet-chart-loading', className)} aria-busy="true">
        <div className="crewlet-chart-frame">
          <LoadingPlot height={height} />
        </div>
        <figcaption className="crewlet-time-series__scale" aria-hidden>
          <span>
            <LoadingWord />
          </span>
          <span>
            <LoadingWord />
          </span>
        </figcaption>
        {legend === 'below' ? (
          <div className="crewlet-legend crewlet-time-series__legend" aria-hidden>
            <LoadingWord wide />
          </div>
        ) : null}
        <LoadingSaid>{loadingLabel ?? `Loading ${label}`}</LoadingSaid>
      </figure>
    );
  }

  if (instants.length === 0) {
    return (
      <ChartEmpty height={height} className={className}>
        {emptyLabel}
      </ChartEmpty>
    );
  }

  /*
   * ONE SERIES IS A LINE OVER A WASH; SEVERAL ARE LINES. Each series' area
   * over the next one's was a stack of translucent fills that mixed into a
   * colour no series has, under lines that crossed through it.
   */
  const washed = series.length === 1;
  const colorOf = (one: Series, index: number) => one.color ?? dataColor(index);
  /*
   * THE POINTS ARE MARKS OF THEIR OWN over the plot, never circles in it: the
   * plot is stretched to its box, so a circle drawn in its viewBox would come
   * out as an ellipse. A series of one point draws its point, since a line
   * through one point is nothing at all; a reading draws every series' point
   * at the instant read, on the crosshair.
   */
  const dots = series.flatMap((one, index) =>
    one.points
      .filter((point) => one.points.length === 1 || point.t === reading)
      .map((point) => ({ key: `${one.id}-${point.t}`, point, color: colorOf(one, index) })),
  );

  return (
    <figure className={cx('crewlet-time-series', className)}>
      <div className="crewlet-chart-frame" role="group" aria-label={label} {...hover.plotProps}>
        <svg
          className="crewlet-chart"
          viewBox={`0 0 ${width} ${plot}`}
          preserveAspectRatio="none"
          style={{ height }}
          role="img"
          aria-label={sentence}
          onPointerMove={onPointerMove}
        >
          {[0.25, 0.5, 0.75, 1].map((fraction) => {
            const at = y(bottom + (top - bottom) * fraction);
            return (
              <line
                key={fraction}
                className="crewlet-chart__grid-line"
                x1={0}
                x2={width}
                y1={at}
                y2={at}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          {bottom < 0 ? (
            <line
              className="crewlet-chart__grid-line"
              x1={0}
              x2={width}
              y1={plot - footer}
              y2={plot - footer}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          <line className="crewlet-chart__axis-line" x1={0} x2={width} y1={zero} y2={zero} vectorEffect="non-scaling-stroke" />
          {today ? (
            <line
              className="crewlet-time-series__today"
              x1={x(today.at)}
              x2={x(today.at)}
              y1={0}
              y2={plot - footer}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          {threshold ? (
            <line
              className="crewlet-time-series__threshold"
              x1={0}
              x2={width}
              y1={y(threshold.value)}
              y2={y(threshold.value)}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          {series.map((one, index) => {
            const color = colorOf(one, index);
            const points = [...one.points].sort((a, b) => a.t - b.t);
            if (points.length < 2) return null;
            const line = points.map((point) => `${x(point.t).toFixed(2)},${y(point.v).toFixed(2)}`).join(' ');
            const first = points[0]!;
            const last = points[points.length - 1]!;
            const area = `${x(first.t).toFixed(2)},${zero.toFixed(2)} ${line} ${x(last.t).toFixed(2)},${zero.toFixed(2)}`;
            return (
              <g key={one.id}>
                {washed ? (
                  <>
                    <defs>
                      <linearGradient id={`${id}-${index}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity="0.22" />
                        <stop offset="100%" stopColor={color} stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <polygon points={area} fill={`url(#${id}-${index})`} />
                  </>
                ) : null}
                <polyline
                  className="crewlet-chart__series"
                  points={line}
                  stroke={color}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            );
          })}
          {projected.length > 1 ? (
            <polyline
              className="crewlet-time-series__projection"
              points={projected.map((point) => `${x(point.t).toFixed(2)},${y(point.v).toFixed(2)}`).join(' ')}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          {reading != null && (
            <line
              className="crewlet-chart__crosshair"
              x1={x(reading)}
              x2={x(reading)}
              y1={0}
              y2={plot - footer}
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {dots.map(({ key, point, color }) => (
          <span
            key={key}
            className="crewlet-time-series__dot"
            aria-hidden
            style={
              {
                left: `${((x(point.t) / width) * 100).toFixed(3)}%`,
                top: `${((y(point.v) / plot) * 100).toFixed(3)}%`,
                '--crewlet-time-series-dot-color': color,
              } as CSSProperties
            }
          />
        ))}
        {forecastWords({ x: (at) => x(at) / width, y: (value) => y(value) / plot, format, threshold, end, projection, today, crossed })}
        <ChartTooltip
          open={reading != null}
          anchor={reading == null ? undefined : { start: x(reading) / width }}
          title={reading == null ? undefined : formatTime(reading)}
          rows={
            reading == null
              ? []
              : series.flatMap((one, index) => {
                  const point = one.points.find((candidate) => candidate.t === reading);
                  return point
                    ? [{ id: one.id, name: one.name, value: format(point.v), color: colorOf(one, index) }]
                    : [];
                })
          }
        />
      </div>
      <figcaption className={cx('crewlet-time-series__scale', span <= 0 && 'crewlet-time-series__scale--instant')}>
        <span>{formatTime(from)}</span>
        <span className="crewlet-time-series__range">
          peak {format(peak)}
          {low < 0 ? <>, low {format(low)}</> : null}
        </span>
        {span > 0 ? <span>{formatTime(to)}</span> : null}
      </figcaption>
      {legend === 'below' && series.length > 0 ? (
        <Legend
          className="crewlet-time-series__legend"
          items={series.map((one, index) => ({ id: one.id, label: one.name, color: colorOf(one, index), shape: 'line' }))}
        />
      ) : null}
    </figure>
  );
}

/**
 * The projection's points: the first series' point at `from`, where it has
 * one, then the projected points after it, in order.
 */
function projectionPoints(projection: TimeSeriesProjection | undefined, first: Series | undefined): SeriesPoint[] {
  if (!projection) return [];
  const points = [...projection.points].sort((a, b) => a.t - b.t);
  const start = projection.from == null ? undefined : first?.points.find((point) => point.t === projection.from);
  return start ? [start, ...points.filter((point) => point.t > start.t)] : points;
}

/**
 * The first instant a projection reaches a level from under it, between the
 * two points either side; none where it never does or starts at or over it.
 */
function crossingOf(points: readonly SeriesPoint[], level: number): number | undefined {
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1]!;
    const b = points[index]!;
    if (a.v < level && b.v >= level) return a.t + ((level - a.v) / (b.v - a.v)) * (b.t - a.t);
  }
  return undefined;
}

/** A fraction of the plot as a CSS percentage. */
const percent = (fraction: number) => `${(fraction * 100).toFixed(3)}%`;

/**
 * The forecast's words over the plot, and the crossing's point. They are its
 * own elements rather than SVG text, which the stretched plot would distort,
 * and hidden from assistive technology: the plot's name says each of them.
 *
 * THE THRESHOLD'S WORDS AND THE PROJECTION'S END STAND ON OPPOSITE SIDES of
 * the threshold's line, so the two never cover each other at the plot's end;
 * a rule or crossing past 70% of the width carries its words on its left.
 */
function forecastWords({
  x,
  y,
  format,
  threshold,
  end,
  projection,
  today,
  crossed,
}: {
  x: (at: number) => number;
  y: (value: number) => number;
  format: (value: number) => string;
  threshold: TimeSeriesThreshold | undefined;
  end: SeriesPoint | undefined;
  projection: TimeSeriesProjection | undefined;
  today: TimeSeriesRule | undefined;
  crossed: { at: number; label: string } | undefined;
}) {
  const endAbove = threshold != null && end != null && end.v > threshold.value;
  const thresholdAbove = threshold != null && !endAbove && y(threshold.value) > 0.2;
  const side = (at: number) => (x(at) > 0.7 ? 'crewlet-time-series__word--before' : 'crewlet-time-series__word--after');
  return (
    <>
      {threshold ? (
        <span
          className={cx(
            'crewlet-time-series__word',
            'crewlet-time-series__word--threshold',
            thresholdAbove ? 'crewlet-time-series__word--above' : 'crewlet-time-series__word--below',
          )}
          aria-hidden
          style={{ right: 0, top: percent(y(threshold.value)) }}
        >
          {threshold.label} {format(threshold.value)}
        </span>
      ) : null}
      {projection && end ? (
        <span
          className={cx(
            'crewlet-time-series__word',
            'crewlet-time-series__word--projection',
            side(end.t),
            endAbove || threshold == null ? 'crewlet-time-series__word--above' : 'crewlet-time-series__word--below',
          )}
          aria-hidden
          style={{ left: percent(x(end.t)), top: percent(y(end.v)) }}
        >
          {projection.label} {format(end.v)}
        </span>
      ) : null}
      {today ? (
        <span
          className={cx('crewlet-time-series__word', 'crewlet-time-series__word--today', side(today.at))}
          aria-hidden
          style={{ left: percent(x(today.at)), top: 0 }}
        >
          {today.label}
        </span>
      ) : null}
      {threshold && crossed ? (
        <>
          <span
            className="crewlet-time-series__crossing"
            aria-hidden
            style={{ left: percent(x(crossed.at)), top: percent(y(threshold.value)) }}
          />
          <span
            className={cx(
              'crewlet-time-series__word',
              'crewlet-time-series__word--crossing',
              side(crossed.at),
              thresholdAbove ? 'crewlet-time-series__word--below' : 'crewlet-time-series__word--above',
            )}
            aria-hidden
            style={{ left: percent(x(crossed.at)), top: percent(y(threshold.value)) }}
          >
            {crossed.label}
          </span>
        </>
      ) : null}
    </>
  );
}

export interface SparklineProps {
  values: readonly number[];
  /**
   * The line's colour. Defaults to the residual neutral, `DATA_COLOR_OTHER`:
   * a shape beside a number is named by that number rather than by a legend,
   * and a series hue is spent only inside a figure that names it.
   */
  color?: string;
  /**
   * Marks the LAST value as now, with a point in the accent at the line's
   * end: the approved design's "you are here" on a trend. The accent means
   * where the reader is, and on a trend that is the present.
   *
   * The point is cut out of the ground it stands on by a 2px ring of
   * `--crewlet-spark-ground`, the card by default, because a sparkline sits
   * beside a number on a card; one drawn on another rung sets the variable on
   * itself or an ancestor.
   */
  current?: boolean | undefined;
  /**
   * How heavy the line is. `fine` is a 1px line under a faint halo of its own
   * colour, for a dense table where a column of shapes is read down: the
   * heavier line of a card's one sparkline would turn such a column into
   * stripes. `regular` unless named.
   */
  weight?: 'regular' | 'fine' | undefined;
  /** How tall the shape is, as a CSS length. */
  height?: string;
  className?: string;
}

/**
 * A shape beside a number. NEVER ON ITS OWN.
 *
 * It has no scale, no axis and no labels, so it cannot be read without the
 * figure it is captioned by: it says which way a quantity has been going, and
 * the number beside it says what the quantity is. That is also why it is
 * hidden from assistive technology rather than given a name of its own. A
 * reader who is told "412k, sparkline" has learnt nothing the figure did not
 * already say; a shape that genuinely carries a fact on its own is a
 * TimeSeries, which has a window, a peak and a sentence.
 *
 * THE LINE IS THE NEUTRAL AND THE PRESENT IS THE ACCENT. With `current` the
 * last value is marked by one accent point, which is the only colour the
 * shape spends: the trend is a quiet mark and "now" is where the eye lands.
 *
 * THE POINT IS NOT PART OF THE PLOT. The plot is stretched to whatever box it
 * is given, so a circle drawn in its viewBox would come out as an ellipse as
 * wide as the box is long; the point is its own element over the plot,
 * placed by the last value's height as a fraction of the box, and stays
 * round at every width.
 *
 * Fewer than two values draw nothing, and the box keeps its height, so a row
 * of figures does not jump as one of them gains its second point.
 */
export function Sparkline({
  values,
  color = DATA_COLOR_OTHER,
  current = false,
  weight = 'regular',
  height = '1.75rem',
  className,
}: SparklineProps) {
  const width = 200;
  const box = 28;
  const fine = weight === 'fine';
  const classes = cx('crewlet-spark', current && 'crewlet-spark--current', fine && 'crewlet-spark--fine', className);
  if (values.length < 2) return <div className={classes} style={{ height }} aria-hidden />;
  const peak = Math.max(1, ...values);
  const step = width / (values.length - 1);
  const y = (value: number) => box - (value / peak) * (box - 2) - 1;
  const points = values.map((value, index) => `${(index * step).toFixed(2)},${y(value).toFixed(2)}`).join(' ');
  const last = values[values.length - 1]!;
  return (
    <div className={classes} style={{ height }} aria-hidden>
      {/* THE HALO IS THE LINE AGAIN, blurred and at half strength, on a layer of its own: a blur inside the
          stretched plot would be stretched with it. */}
      {fine ? (
        <svg className="crewlet-spark__halo" viewBox={`0 0 ${width} ${box}`} preserveAspectRatio="none">
          <polyline className="crewlet-chart__series" points={points} stroke={color} vectorEffect="non-scaling-stroke" />
        </svg>
      ) : null}
      <svg className="crewlet-spark__plot" viewBox={`0 0 ${width} ${box}`} preserveAspectRatio="none">
        <polyline className="crewlet-chart__series" points={points} stroke={color} vectorEffect="non-scaling-stroke" />
      </svg>
      {current ? <span className="crewlet-spark__current" style={{ top: `${((y(last) / box) * 100).toFixed(2)}%` }} /> : null}
    </div>
  );
}
