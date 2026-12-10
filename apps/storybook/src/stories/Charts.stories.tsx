import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import {
  ActivityStrip,
  ActivityTrack,
  BarList,
  Card,
  Legend,
  SegmentedControl,
  Sparkline,
  StackedBar,
  StackedColumns,
  TimeSeries,
  DATA_COLOR_OTHER,
  dataColor,
  Histogram,
  StackedRing,
} from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

/*
 * The chart kit, and the rules that travel with it:
 *
 *  - A data hue only ever appears inside a chart that carries a legend.
 *  - A stacked bar is never drawn without that legend.
 *  - A quantity of nothing is drawn as nothing.
 *  - The values are in the markup, not only in a tooltip a mouse can reach.
 *  - A tooltip a pointer can open, the keyboard can open too: focus a plot and
 *    walk it with ←/→, and Escape closes the reading.
 */
const meta: Meta = {
  title: 'UI/Charts',
};

export default meta;
type Story = StoryObj;

const Frame = ({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) => (
  <section style={{ maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)' }}>
    <h3 style={{ margin: 0, font: 'var(--font-weight-semibold) var(--font-size-md)/1.3 var(--font-family-sans)' }}>
      {title}
    </h3>
    <p style={{ margin: 0, fontSize: 'var(--font-size-compact)', color: 'var(--color-text-secondary)' }}>{hint}</p>
    {children}
  </section>
);

const spend = [
  { id: 'sonnet', label: 'claude-sonnet', value: 412_000, display: '412k' },
  { id: 'opus', label: 'claude-opus', value: 96_400, display: '96.4k' },
  { id: 'haiku', label: 'claude-haiku', value: 21_050, display: '21k' },
  { id: 'embed', label: 'text-embedding', value: 0, display: '0' },
];

export const Ranked: Story = {
  name: 'BarList / Ranked comparison',
  render: () => (
    <div style={{ padding: 20 }}>
      <Frame
        title="Tokens by model"
        hint="Bars are a fraction of the largest value, because the question is how this compares with the biggest one. The model that never ran draws no bar."
      >
        <BarList data={spend} />
      </Frame>
    </div>
  ),
};

/** A card on the design's grid, holding one figure under its head. */
const Panel = ({ title, sub, aside, children }: { title: string; sub: string; aside?: string; children: React.ReactNode }) => (
  <section
    style={{
      width: 360,
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--spacing-3)',
      padding: 'var(--spacing-4) var(--spacing-5)',
      background: 'var(--color-surface-subtle)',
      border: '1px solid var(--color-border-default)',
      borderRadius: 'var(--radius-lg)',
    }}
  >
    <header style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-3)' }}>
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <h3 style={{ margin: 0, font: 'var(--font-weight-semibold) var(--font-size-sm)/1.3 var(--font-family-sans)' }}>{title}</h3>
        <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-tertiary)' }}>{sub}</span>
      </span>
      {aside ? <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-tertiary)' }}>{aside}</span> : null}
    </header>
    {children}
  </section>
);

/**
 * THE DESIGN'S RANKED FIGURE: `layout="beside"`. The name and what it is in a
 * column of their own, a bar up to 12px thick, and the value at the bar's end,
 * as the Home screen's "Tokens by team" and Spend's "By model" draw it. One
 * quantity across categories, so one hue: the label names it.
 */
export const RankedBeside: Story = {
  name: 'BarList / Beside the label',
  render: () => {
    const one = dataColor(0);
    return (
      <div style={{ padding: 20, display: 'flex', gap: 'var(--spacing-4)', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <Panel title="Tokens by team" sub="Last 7 days · 12.6M total">
          <BarList
            layout="beside"
            data={[
              { id: 'eng', label: 'Engineering', sub: '3 agents', value: 7.9, display: '7.9M', color: one },
              { id: 'lead', label: 'Leadership', sub: '2 agents', value: 2.4, display: '2.4M', color: one },
              { id: 'product', label: 'Product', sub: 'PM', value: 1.8, display: '1.8M', color: one },
              { id: 'devrel', label: 'Developer Relations', sub: 'DevRel', value: 0.5, display: '0.5M', color: one },
            ]}
          />
        </Panel>
        <Panel title="By model" sub="Tokens per model entry" aside="30 days">
          <BarList
            layout="beside"
            data={[
              { id: 'main', label: 'anthropic-main', sub: 'engineers, PM', value: 31.2, display: '31.2M', color: one },
              { id: 'exec', label: 'anthropic-exec', sub: 'CEO, CTO', value: 12.7, display: '12.7M', color: one },
              { id: 'aux', label: 'openai-aux', sub: 'judges, summaries', value: 4.7, display: '4.7M', color: one },
            ]}
          />
        </Panel>
      </div>
    );
  },
};

/**
 * A ROW SPLIT INTO ITS PARTS: `parts` on a datum. The bar keeps the row's
 * length, so the teams still rank against each other, and is divided by seat
 * in proportion, 2px apart, with the row keyed under its own bar. A part's hue
 * is its place in the row's list, so each row is read with its own key; past
 * the four data hues the tail folds into one part in the residual hue, as the
 * fifth series of every chart here does.
 */
export const RankedSplit: Story = {
  name: 'BarList / Split into parts',
  render: () => (
    <div style={{ padding: 20, display: 'flex', gap: 'var(--spacing-4)', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <Panel title="Tokens by team" sub="Last 7 days · 12.6M total">
        <BarList
          layout="beside"
          data={[
            {
              id: 'eng',
              label: 'Engineering',
              sub: '6 agents',
              value: 7.9,
              display: '7.9M',
              parts: [
                { id: 'swe', label: 'SWE', value: 3.1, display: '3.1M' },
                { id: 'fe', label: 'FE', value: 2.2, display: '2.2M' },
                { id: 'cto', label: 'CTO', value: 1.4, display: '1.4M' },
                { id: 'more', label: '3 more', value: 1.2, display: '1.2M', color: DATA_COLOR_OTHER },
              ],
            },
            {
              id: 'lead',
              label: 'Leadership',
              sub: '2 agents',
              value: 2.4,
              display: '2.4M',
              parts: [
                { id: 'ceo', label: 'CEO', value: 1.6, display: '1.6M' },
                { id: 'coo', label: 'COO', value: 0.8, display: '0.8M' },
              ],
            },
            {
              id: 'product',
              label: 'Product',
              sub: '1 agent',
              value: 1.8,
              display: '1.8M',
              parts: [{ id: 'pm', label: 'PM', value: 1.8, display: '1.8M' }],
            },
          ]}
        />
      </Panel>
    </div>
  ),
};

/**
 * NOTHING TO DRAW IS STILL A BOX. The sentence stands where the bars would
 * have, at the inset the panel holding them carries, so it reads as this chart
 * saying it has no data rather than as a caption belonging to the title above
 * it. Drawn here in a Card, which draws its content inset as every panel on a
 * dashboard does; the sentence carries no inset of its own.
 */
export const RankedWithNothing: Story = {
  name: 'BarList / Nothing in the window',
  render: () => (
    <div style={{ padding: 20 }}>
      <Card style={{ maxWidth: 520 }}>
        <BarList data={[]} emptyLabel="No model calls in this window." />
      </Card>
    </div>
  ),
};

export const RankedWithRows: Story = {
  name: 'BarList / Rows that lead somewhere',
  render: () => (
    <div style={{ padding: 20 }}>
      <Frame
        title="Tokens by seat"
        hint="A row with a destination is a link; a row with an action is a button. Both keep their identity when the ranking changes."
      >
        <BarList
          limit={3}
          moreLabel={(remaining) => `and ${remaining} more, ranked`}
          data={[
            { id: 'planner', label: 'planner', value: 180, display: '180', href: '#/seats/planner' },
            { id: 'builder', label: 'builder', value: 96, display: '96', sub: 'last run 4 minutes ago', href: '#/seats/builder' },
            { id: 'reviewer', label: 'reviewer', value: 41, display: '41', href: '#/seats/reviewer' },
            { id: 'greeter', label: 'greeter', value: 12, display: '12', href: '#/seats/greeter' },
            { id: 'scribe', label: 'scribe', value: 3, display: '3', href: '#/seats/scribe' },
          ]}
        />
      </Frame>
    </div>
  ),
};

export const Split: Story = {
  name: 'StackedBar / One whole, with its legend',
  render: () => {
    const segments = [
      { id: 'execute', label: 'Execute', value: 640 },
      { id: 'review', label: 'Review', value: 210 },
      { id: 'onboarding', label: 'Onboarding', value: 0 },
    ];
    return (
      <div style={{ padding: 20 }}>
        <Frame
          title="Turns by phase"
          hint="Never drawn without the legend beside it: a proportional bar with no legend is a picture of some numbers. Point at a part, or tab to the bar and press ←/→, to read it with its share and the whole."
        >
          <StackedBar segments={segments} />
          <Legend
            items={segments.map((segment) => ({
              id: segment.id,
              label: segment.label,
              value: segment.value.toLocaleString(),
            }))}
          />
        </Frame>
      </div>
    );
  },
};

export const Ramp: Story = {
  name: 'Legend / The data ramp',
  render: () => (
    <div style={{ padding: 20 }}>
      <Frame
        title="Four series, and the rest"
        hint="Four hues a reader can tell apart from their neighbours, from the danger red and from the accent, under every vision. Everything past the fourth takes the residual."
      >
        <Legend
          items={['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'].map((label, index) => ({
            id: label,
            label,
            color: dataColor(index),
          }))}
        />
      </Frame>
    </div>
  ),
};

const hour = Array.from({ length: 36 }, (_, index) => ({
  t: 1_760_000_000_000 + index * 60_000,
  v: [0, 0, 1, 4, 9, 6, 2, 0, 0, 3, 12, 18, 7, 1, 0, 0, 0, 2][index % 18]!,
}));

export const Strip: Story = {
  name: 'ActivityStrip / A window at a glance',
  render: () => (
    <div style={{ padding: 20 }}>
      <Frame
        title="Events in the last 36 minutes"
        hint="Height is the whole encoding, and a cell is keyed by its bucket in time, so a rolling window moves one node rather than rewriting the strip."
      >
        <ActivityStrip label="Events in the last 36 minutes" buckets={hour} />
      </Frame>
    </div>
  ),
};

const hourMs = 3_600_000;
const weekStart = Date.UTC(2026, 8, 22);
/* A quiet week with one busy day, and a few failures on the busiest days. */
const week = [0, 3, 0, 1, 48, 12, 2].map((v, index) => ({
  t: weekStart + index * 24 * hourMs,
  v,
  part: v > 10 ? Math.round(v / 8) : 0,
}));

function PickableWeek() {
  const [picked, setPicked] = useState<string>('none');
  return (
    <div style={{ padding: 20 }}>
      <Frame
        title="Turns that ended over the week"
        hint="Each bar is a button that narrows the window to its bucket; the danger foot is the failed share of the same fill, and an empty day keeps a visible floor."
      >
        <Histogram
          bars={week}
          label="Turns that ended over the week"
          summary={`${week.reduce((sum, bar) => sum + bar.v, 0)} turns in this window`}
          formatTitle={(bar) => `${shortDate(bar.t)}, ${bar.v} turns` + (bar.part ? `, ${bar.part} failed` : '')}
          formatTick={(bar) => shortDate(bar.t)}
          onSelect={(bar) => setPicked(shortDate(bar.t))}
        />
        <p style={{ margin: 0, fontSize: 'var(--font-size-compact)' }}>Narrowed to: {picked}</p>
      </Frame>
    </div>
  );
}

export const HistogramWindow: Story = {
  name: 'Histogram / Where in the window things happened',
  render: () => <PickableWeek />,
};

const day = 24 * 3_600_000;
const start = 1_760_000_000_000;

/* A busy morning and a quiet afternoon, inside a window that runs a full day. */
const turns = Array.from({ length: 13 }, (_, index) => ({
  t: start + index * 1_800_000,
  v: [2, 9, 14, 22, 31, 28, 19, 11, 6, 4, 7, 3, 1][index]!,
}));
const reviews = turns.map((point) => ({ t: point.t, v: Math.round(point.v * 0.4) }));

export const OverTime: Story = {
  name: 'TimeSeries / A quantity over time',
  render: () => (
    <div style={{ padding: 20 }}>
      <Frame
        title="Turns per half hour"
        hint="The x domain is the WINDOW, not the data: these six and a half hours are drawn in the first quarter of a day, never stretched across it. The peak and both ends of the window are text under the plot, so the figures are there for a reader who cannot see the shape. Point at the plot, or focus it and use ←/→, to read both series at one instant on a crosshair. Two series or more are lines with no wash, keyed by a legend of line keys the chart draws itself."
      >
        <TimeSeries
          label="Turns per half hour"
          from={start}
          to={start + day}
          series={[
            { id: 'turns', name: 'turns', points: turns },
            { id: 'reviews', name: 'reviews', points: reviews },
          ]}
          formatTime={(at) => new Date(at).toUTCString().slice(17, 22)}
        />
      </Frame>
    </div>
  ),
};

export const BesideANumber: Story = {
  name: 'Sparkline / A shape beside a number',
  render: () => (
    <div style={{ padding: 20 }}>
      <Frame
        title="Never on its own"
        hint="A sparkline has no scale, no axis and no labels, so it cannot be read without the figure it is captioned by. It is hidden from assistive technology for the same reason: the number beside it already says everything the shape could. The line is the residual neutral, because nothing names it as a series, and the first one here marks its last value as now with one accent point."
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 'var(--spacing-3)', alignItems: 'center' }}>
          <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: 'var(--font-size-xl)' }}>412k</strong>
          <Sparkline values={turns.map((point) => point.v)} current />
          <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: 'var(--font-size-xl)' }}>96.4k</strong>
          <Sparkline values={reviews.map((point) => point.v)} />
          <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: 'var(--font-size-xl)' }}>0</strong>
          <Sparkline values={[]} />
        </div>
      </Frame>
    </div>
  ),
};

const phases = [
  { id: 'execute', name: 'Execute' },
  { id: 'review', name: 'Review' },
  { id: 'workers', name: 'Workers' },
  { id: 'auxiliary', name: 'Auxiliary' },
];

/* Thirty days of tokens, execute doing the work and the rest the overhead. */
const daily = Array.from({ length: 30 }, (_, index) => {
  const weekend = index % 7 === 5 || index % 7 === 6;
  const load = weekend ? 0.25 : 0.7 + ((index * 37) % 11) / 20;
  return {
    t: Date.UTC(2026, 7, 24) + index * day,
    values: {
      execute: Math.round(load * 620_000),
      review: Math.round(load * 190_000),
      workers: Math.round(load * (index % 3 === 0 ? 40_000 : 170_000)),
      auxiliary: Math.round(load * 60_000),
    },
  };
});

const shortDate = (at: number) =>
  new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function DailyByPhase() {
  const [only, setOnly] = useState('all');
  const hidden = only === 'all' ? [] : phases.filter((phase) => phase.id !== only).map((phase) => phase.id);
  return (
    <Frame
      title="Daily tokens by phase"
      hint="A column is its day's total, and its parts stand 2px apart with only the value end rounded. Point at a column, or focus the plot and walk it with ←/→, for every part and the total. Filtering hides series rather than removing them, so the ones left keep their colour."
    >
      <SegmentedControl
        semantics="radio"
        label="Phases shown"
        value={only}
        onValueChange={setOnly}
        options={[{ value: 'all', label: 'All' }, ...phases.map((phase) => ({ value: phase.id, label: phase.name }))]}
      />
      {/* The chart draws its own legend, under the dates by default, from the
          same series in the same colours, and leaves out what is hidden. */}
      <StackedColumns label="Daily tokens by phase" series={phases} buckets={daily} hidden={hidden} formatTime={shortDate} />
    </Frame>
  );
}

export const Columns: Story = {
  name: 'StackedColumns / Parts of a total, per day',
  render: () => (
    <div style={{ padding: 20 }}>
      <DailyByPhase />
    </div>
  ),
};

/** The chart's title and the sentence under it, at the start of its head row. */
const phaseHead = (
  <>
    <h3 style={{ margin: 0, font: 'var(--font-weight-semibold) var(--font-size-sm)/1.3 var(--font-family-sans)' }}>
      Daily tokens by phase
    </h3>
    <p style={{ margin: 'var(--spacing-1) 0 0', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-tertiary)' }}>
      Execute does the work; review, workers and auxiliary calls are the overhead
    </p>
  </>
);

/**
 * THE LEGEND IN THE CARD'S HEAD, as the design's Spend screen draws this
 * chart: `legend="head"` puts it at the end of the chart's head row, top
 * right, and `head` is the title and the sentence at that row's start.
 */
export const ColumnsLegendInHead: Story = {
  name: 'StackedColumns / Legend in the head',
  render: () => (
    <div style={{ padding: 20 }}>
      <section
        style={{
          maxWidth: 780,
          padding: 'var(--spacing-4) var(--spacing-5)',
          background: 'var(--color-surface-subtle)',
          border: '1px solid var(--color-border-default)',
          borderRadius: 'var(--radius-lg)',
        }}
      >
        <StackedColumns
          label="Daily tokens by phase"
          legend="head"
          head={phaseHead}
          series={phases}
          buckets={daily}
          formatTime={shortDate}
        />
      </section>
    </div>
  ),
};

/**
 * ON A NARROW CARD THE LEGEND TAKES A ROW OF ITS OWN, under the title and
 * still at the end. Kept on one line with the title, it stood beside it as a
 * column of one series a line. A card wide enough for both keeps them on one
 * row, as the story above shows.
 */
export const ColumnsLegendOnANarrowCard: Story = {
  name: 'StackedColumns / Legend on a narrow card',
  render: () => (
    <div style={{ padding: 20 }}>
      <Card style={{ width: 340 }}>
        <StackedColumns
          label="Daily tokens by phase"
          legend="head"
          head={phaseHead}
          series={phases}
          buckets={daily}
          formatTime={shortDate}
        />
      </Card>
    </div>
  ),
};

/** What the card beside the chart says: all of it when it is tall, two lines when it is short. */
const facts = [
  ['Tokens, last 30 days', '48.6M'],
  ['Against the 30 days before', '+18%'],
  ['This month', '48.6M of 80M'],
  ['Served from the prompt cache', '62% of input'],
  ['Median task', '96k tokens'],
  ['Busiest agent', 'Software Engineer'],
  ['Busiest team', 'Engineering'],
  ['History', 'From Apr 1, 181 days'],
];

function FillingCard() {
  const [beside, setBeside] = useState('tall');
  const [only, setOnly] = useState('all');
  const hidden = only === 'all' ? [] : phases.filter((phase) => phase.id !== only).map((phase) => phase.id);
  return (
    <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', maxWidth: 1080 }}>
      <SegmentedControl
        semantics="radio"
        label="The card beside the chart"
        value={beside}
        onValueChange={setBeside}
        options={[
          { value: 'short', label: 'Short' },
          { value: 'tall', label: 'Tall' },
        ]}
      />
      {/* A row of one height: every card in it stretches to the tallest. */}
      <div style={{ display: 'grid', gridTemplateColumns: '280px minmax(0, 1fr)', gap: 'var(--spacing-4)', alignItems: 'stretch' }}>
        <Card>
          <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)' }}>
            {(beside === 'tall' ? facts : facts.slice(0, 2)).map(([term, value]) => (
              <div key={term}>
                <dt style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-tertiary)' }}>{term}</dt>
                <dd style={{ margin: 0, fontSize: 'var(--font-size-md)', fontWeight: 'var(--font-weight-semibold)' }}>{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card style={{ gap: 'var(--spacing-3)' }}>
          <StackedColumns
            label="Daily tokens by phase"
            height="fill"
            legend="head"
            head={phaseHead}
            series={phases}
            buckets={daily}
            hidden={hidden}
            formatTime={shortDate}
          />
          <SegmentedControl
            semantics="radio"
            label="Phases shown"
            value={only}
            onValueChange={setOnly}
            options={[{ value: 'all', label: 'All' }, ...phases.map((phase) => ({ value: phase.id, label: phase.name }))]}
          />
        </Card>
      </div>
    </div>
  );
}

/**
 * A CHART THAT FILLS ITS CARD: `height="fill"`. In a row of cards stretched to
 * one height, a chart drawn at a fixed height stopped where its length said,
 * and the rest of its card was a band of nothing between its dates and the
 * control under them. Filling, the figure flexes into the card and the plot
 * takes that height, so the control stands on the card's floor right under
 * the dates. Make the card beside it short and the chart's card is the
 * tallest: the plot is then its `minHeight`, as tall as a plot given none.
 */
export const ColumnsFill: Story = {
  name: 'StackedColumns / Filling a stretched card',
  render: () => <FillingCard />,
};

const net = Array.from({ length: 14 }, (_, index) => ({
  t: start + index * day,
  v: Math.round(9_000 * Math.sin(index / 2.2) - 1_500),
}));
const dayLabel = (at: number) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export const EdgeCases: Story = {
  name: 'Edge cases / None, one, below zero',
  render: () => (
    <div style={{ padding: 20, display: 'grid', gap: 'var(--spacing-6)' }}>
      <Frame
        title="Below zero"
        hint="A net change goes negative. The time series stands its baseline on zero and says the low under the plot; a column below zero hangs from the zero line, and zero is one of the scale's lines."
      >
        <TimeSeries
          label="Net change per day"
          from={net[0]!.t}
          to={net[net.length - 1]!.t}
          series={[{ id: 'net', name: 'Net change', points: net }]}
          formatTime={dayLabel}
        />
        <StackedColumns
          label="Net change per day"
          series={[{ id: 'net', name: 'Net change' }]}
          buckets={net.map((point) => ({ t: point.t, values: { net: point.v } }))}
          formatTime={dayLabel}
        />
      </Frame>
      <Frame
        title="One point"
        hint="A series of one point draws its point, and a window of one instant draws it, and its date, at the middle. A strip of one bucket is one mark a column wide, never a slab across the figure."
      >
        <TimeSeries
          label="Deploys"
          from={start}
          to={start}
          series={[{ id: 'n', name: 'Deploys', points: [{ t: start, v: 42 }] }]}
          formatTime={dayLabel}
        />
        <ActivityStrip label="Deploys" buckets={[{ t: start, v: 4 }]} />
      </Frame>
      <Frame
        title="Nothing to draw"
        hint="Every chart says so in one sentence in its place, rather than drawing a scale of nothing or a window that starts at the epoch."
      >
        <TimeSeries label="Deploys" from={0} to={0} series={[]} emptyLabel="No data to show." />
        <StackedColumns label="Deploys" series={[{ id: 'n', name: 'Deploys' }]} buckets={[]} emptyLabel="No data to show." />
        <StackedBar segments={[]} emptyLabel="No data to show." />
        <ActivityStrip label="Deploys" buckets={[]} emptyLabel="No data to show." />
      </Frame>
      <Frame
        title="A strip a reader can read"
        hint="Given a reading, a strip is one tab stop whose cells open a tooltip with their time and value, by pointer or by ←/→. Without one it stays a glance beside a row."
      >
        <ActivityStrip
          label="Deploys per day"
          buckets={net.map((point) => ({ t: point.t, v: Math.max(0, point.v) }))}
          reading={{ formatTime: dayLabel, format: (value) => value.toLocaleString() }}
        />
      </Frame>
    </div>
  ),
};

/**
 * One whole round its figure, beside the keys that name its parts: the lead
 * tile of a summary band. A whole of nothing is the empty track.
 */
export const Ring: Story = {
  render: () => {
    const parts = [
      { id: 'quiet', label: 'Quiet', value: 46, color: 'var(--color-border-control)' },
      { id: 'look', label: 'To look at', value: 4, color: 'var(--color-feedback-warning)' },
      { id: 'alerting', label: 'Alerting', value: 2, color: 'var(--color-feedback-danger)' },
    ];
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <StackedRing segments={parts}>52</StackedRing>
        <Legend items={parts} />
        <StackedRing segments={[{ id: 'none', label: 'Quiet', value: 0 }]} size="3rem">
          0
        </StackedRing>
      </div>
    );
  },
};

/**
 * A column of shapes read down a table takes the fine line: 1px, under a
 * faint halo of its own colour. Each stands beside its count.
 */
export const FineLines: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 8, width: 160 }}>
      {[
        [1, 4, 2, 6, 3, 7, 5, 9, 4, 6, 8, 5, 7, 10],
        [5, 5, 4, 6, 5, 3, 4, 2, 3, 1, 2, 1, 0, 1],
        [0, 0, 1, 0, 0, 2, 0, 0, 0, 3, 0, 0, 1, 0],
      ].map((values, index) => (
        <div key={index} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 72 }}>
            <Sparkline values={values} weight="fine" color="var(--color-brand-accent)" height="1.375rem" />
          </div>
          <span>{values.reduce((a, b) => a + b, 0)}</span>
        </div>
      ))}
    </div>
  ),
};

/** Data still on its way: every chart holds the room it will draw in, so nothing under it moves when it lands. */
export const Loading: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1rem', maxWidth: '60rem' }}>
      <Card padding="md">
        <Card.Title>Tokens per hour</Card.Title>
        <TimeSeries label="Tokens per hour" series={[]} from={0} to={1} height="7rem" loading />
      </Card>
      <Card padding="md">
        <Card.Title>Open items by holder</Card.Title>
        <StackedColumns label="Open items by holder" series={[]} buckets={[]} height="7rem" loading />
      </Card>
      <Card padding="md">
        <Card.Title>Spend by model</Card.Title>
        <BarList data={[]} limit={5} loading />
      </Card>
    </div>
  ),
};

/*
 * ActivityTrack: busy seconds per bucket over a fixed window, now at the right
 * edge. Every value below is drawn from its index alone, so each render is the
 * same picture.
 */
const trackStart = '2026-09-21T00:00:00.000Z';
/** A day in quarter hours: quiet at night, a working day, a short evening. */
const trackDay = Array.from({ length: 96 }, (_, i) => {
  if (i >= 34 && i < 70) return 300 + ((i * 131) % 600);
  if (i >= 78 && i < 84) return (i * 97) % 400;
  return 0;
});
/** A week in hours: working hours on weekdays, a light weekend. */
const trackWeek = Array.from({ length: 168 }, (_, i) => {
  const hour = i % 24;
  const weekend = i >= 120;
  if (hour < 8 || hour >= 19) return 0;
  return Math.round((weekend ? 0.3 : 1) * (1200 + ((i * 211) % 2400)));
});
const trackMarks = [
  { at: '2026-09-22T09:00:00.000Z', label: 'Monthly cap set', kind: 'accent' as const },
  { at: '2026-09-25T14:00:00.000Z', label: 'Plan changed' },
];

const TrackPair = ({ stale = false }: { stale?: boolean }) => (
  <div style={{ display: 'grid', gap: 'var(--spacing-5)', maxWidth: 640 }}>
    <Frame title="Last 24 hours" hint="Compact, for a row in a list: no axis, now is the lit bar at the right edge. Tab to the track to see its events.">
      <ActivityTrack
        buckets={trackDay}
        bucketSeconds={900}
        start={trackStart}
        label="Work over the last 24 hours"
        summary="6 hours of work in the last 24 hours, working now"
        marks={[{ at: '2026-09-21T13:00:00.000Z', label: 'Monthly cap set', kind: 'accent' }]}
        stale={stale}
        timeZone="UTC"
      />
    </Frame>
    <Frame title="Last 7 days" hint="Full: day labels in the locale, and marks for events, listed with their time.">
      <ActivityTrack
        buckets={trackWeek}
        bucketSeconds={3600}
        start={trackStart}
        label="Work in each hour of the last 7 days"
        summary="52 hours of work in the last 7 days, working now"
        variant="full"
        marks={trackMarks}
        stale={stale}
        timeZone="UTC"
      />
    </Frame>
  </div>
);

const trackPage = () => (
  <div style={{ padding: 20 }}>
    <TrackPair />
  </div>
);

export const Track: Story = {
  name: 'ActivityTrack / A day and a week',
  render: trackPage,
};

export const TrackEdges: Story = {
  name: 'ActivityTrack / Empty, all zero and stale',
  render: () => (
    <div style={{ padding: 20, display: 'grid', gap: 'var(--spacing-5)', maxWidth: 640 }}>
      <Frame title="No buckets" hint="Nothing measured yet: one sentence in the track's place.">
        <ActivityTrack buckets={[]} bucketSeconds={900} start={trackStart} label="Work over the last 24 hours" />
      </Frame>
      <Frame title="All zero" hint="Measured and idle: the window, its grid and no light.">
        <ActivityTrack
          buckets={Array.from({ length: 96 }, () => 0)}
          bucketSeconds={900}
          start={trackStart}
          label="Work over the last 24 hours"
          summary="No work in the last 24 hours"
          timeZone="UTC"
        />
      </Frame>
      <Frame title="Stale" hint="The data is old: now is drawn quiet, neutral and without its glow.">
        <TrackPair stale />
      </Frame>
    </div>
  ),
};

export const TrackBothModes: Story = {
  name: 'ActivityTrack / Light and dark',
  render: () => (
    <BothThemes>
      <TrackPair />
    </BothThemes>
  ),
};

export const TrackBothModesAmethyst: Story = {
  ...TrackBothModes,
  name: 'ActivityTrack / Amethyst, light and dark',
  globals: { palette: 'amethyst' },
};

export const TrackLight: Story = {
  name: 'ActivityTrack / Light',
  render: trackPage,
  globals: { theme: 'light' },
};

export const TrackDark: Story = {
  name: 'ActivityTrack / Dark',
  render: trackPage,
  globals: { theme: 'dark' },
};

export const TrackAmethyst: Story = {
  name: 'ActivityTrack / Amethyst',
  render: trackPage,
  globals: { palette: 'amethyst' },
};

/*
 * THE FORECAST. A month's spend against a limit: the line is what was spent,
 * the dash where it is expected to go from today, and the point where that
 * reaches the limit. Money is the caller's to format; the chart never does.
 */
const forecastStart = Date.UTC(2026, 3, 1);
const forecastEnd = forecastStart + 29 * day;
const forecastToday = forecastStart + 12 * day;
const money = (value: number) =>
  value.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const monthDay = (at: number) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
const spentSoFar = (rate: number) =>
  Array.from({ length: 13 }, (_, index) => ({ t: forecastStart + index * day, v: Math.round(index * rate * (1 + (index % 3) * 0.04)) }));

const ForecastMonth = ({ rate, limit }: { rate: number; limit: number }) => {
  const points = spentSoFar(rate);
  const last = points[points.length - 1]!;
  return (
    <TimeSeries
      label="Spend this month"
      from={forecastStart}
      to={forecastEnd}
      series={[{ id: 'spend', name: 'Spend', points }]}
      legend="none"
      format={money}
      formatTime={monthDay}
      threshold={{ value: limit, label: 'Limit' }}
      projection={{ from: last.t, points: [{ t: forecastEnd, v: Math.round((last.v / 12) * 29) }], label: 'Expected' }}
      today={{ at: forecastToday, label: 'Today' }}
      crossing={{ label: (at) => `Reaches the limit on ${monthDay(at)}` }}
    />
  );
};

/* Hours each day of a month, recorded up to today and still to come after it. */
const hoursDays = Array.from({ length: 30 }, (_, index) => ({
  t: forecastStart + index * day,
  v: index > 12 ? 0 : [6, 8, 3, 0, 7, 9, 5, 6, 2, 0, 8, 7, 4][index]!,
  state: index === 12 ? ('today' as const) : index > 12 ? ('future' as const) : ('default' as const),
}));

const forecastPage = () => (
  <div style={{ padding: 20, display: 'grid', gap: 'var(--spacing-5)' }}>
    <Frame
      title="Over the limit by the end of the month"
      hint="The limit is a labelled line in the warning tone, the dash is where spend is expected to go from today, and the point marks where it reaches the limit. The plot's name says all four."
    >
      <ForecastMonth rate={18} limit={400} />
    </Frame>
    <Frame title="Under the limit" hint="The projection stays under the line, so no crossing is drawn or said.">
      <ForecastMonth rate={6} limit={400} />
    </Frame>
    <Frame
      title="Hours each day"
      hint="Today, still filling, is drawn in the accent; the days still to come are quiet floors that leave the scale. Each bar's name says which, in the caller's words."
    >
      <Histogram
        bars={hoursDays}
        label="Hours each day this month"
        summary={`${hoursDays.reduce((sum, bar) => sum + bar.v, 0)} hours so far this month`}
        formatTitle={(bar) =>
          bar.state === 'future'
            ? `${monthDay(bar.t)}: still to come`
            : `${monthDay(bar.t)}: ${bar.v} hours${bar.state === 'today' ? ' so far' : ''}`
        }
        formatTick={(bar) => (bar.state === 'today' ? 'Today' : monthDay(bar.t))}
      />
    </Frame>
  </div>
);

export const Forecast: Story = {
  name: 'Forecast / Limit, projection and days to come',
  render: forecastPage,
};

export const ForecastLight: Story = {
  name: 'Forecast / Light',
  render: forecastPage,
  globals: { theme: 'light' },
};

export const ForecastDark: Story = {
  name: 'Forecast / Dark',
  render: forecastPage,
  globals: { theme: 'dark' },
};

export const ForecastAmethyst: Story = {
  name: 'Forecast / Amethyst',
  render: forecastPage,
  globals: { palette: 'amethyst' },
};

export const ForecastAmethystLight: Story = {
  name: 'Forecast / Amethyst light',
  render: forecastPage,
  globals: { palette: 'amethyst', theme: 'light' },
};
