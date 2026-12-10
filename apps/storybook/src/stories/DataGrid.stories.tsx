import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import {
  AvatarStack,
  Button,
  Card,
  ChooserList,
  ColumnChooser,
  DataGrid,
  Menu,
  TableTwoLineCell,
  Tag,
  columnChoicesOf,
  type DataGridColumn,
} from '@crewlethq/ui';
import { VendorMark, type Vendor } from '@crewlethq/icons';
import { BugGlyph, InboxGlyph } from '@crewlethq/icons/glyphs';

const meta: Meta<typeof DataGrid> = {
  title: 'UI/DataGrid',
  component: DataGrid,
};

export default meta;
type Story = StoryObj<typeof DataGrid>;

interface Task {
  key: string;
  title: string;
  status: string;
  assignee?: string;
  updated: number;
}

const TASKS: Task[] = [
  { key: 'ENG-12', title: 'Rotate the signing key before the audit', status: 'In progress', assignee: 'Ada', updated: 3 },
  { key: 'ENG-9', title: 'Write the backup runbook', status: 'To do', updated: 30 },
  { key: 'ENG-14', title: 'Audit the token grants', status: 'Done', assignee: 'Grace', updated: 1 },
  { key: 'ENG-15', title: 'Move the storage quotas to File storage', status: 'In review', assignee: 'Ada', updated: 8 },
];

const COLUMNS: DataGridColumn<Task>[] = [
  { key: 'key', header: 'Key', shrink: true, phoneLead: true, cell: (t) => t.key, sortValue: (t) => t.key },
  { key: 'title', header: 'Title', floor: '12rem', phoneLead: true, cell: (t) => t.title, sortValue: (t) => t.title },
  { key: 'status', header: 'Status', shrink: true, drop: 2, cell: (t) => <Tag size="sm">{t.status}</Tag>, sortValue: (t) => t.status },
  { key: 'assignee', header: 'Assignee', shrink: true, drop: 1, cell: (t) => t.assignee ?? null, sortValue: (t) => t.assignee },
  {
    key: 'updated',
    header: 'Updated',
    align: 'right',
    shrink: true,
    optional: true,
    cell: (t) => `${t.updated}m ago`,
    sortValue: (t) => t.updated,
  },
  { key: 'open', header: '', action: true, cell: (t) => <Button size="small" variant="ghost">Open {t.key}</Button> },
];

function Sorted({ phoneRows }: { phoneRows?: 'labelled' | 'compact' }) {
  const [sort, setSort] = useState('-updated');
  const [cols, setCols] = useState('');
  return (
    <div style={{ display: 'grid', gap: 'var(--spacing-4)', maxWidth: 960 }}>
      <ColumnChooser choices={columnChoicesOf(COLUMNS)} value={cols} onChange={setCols} />
      <DataGrid
        rows={TASKS}
        columns={COLUMNS}
        rowKey={(t: Task) => t.key}
        rowHref={(t: Task) => `#/worklet/${t.key}`}
        isSelected={(t: Task) => t.key === 'ENG-15'}
        sort={sort}
        onSortChange={setSort}
        cols={cols}
        onColsChange={setCols}
        phoneRows={phoneRows}
        loadedNote="4 of 4 loaded"
      />
    </div>
  );
}

/**
 * A sortable list with a link per row, a selected row, a column chooser and an
 * optional column. The sort and the column set are controlled: an application
 * keeps them where it keeps state, its address. Narrow the frame to watch
 * Assignee, then Status, give way and the foot name them.
 */
export const Sortable: Story = { render: () => <Sorted /> };

function DefaultOrder() {
  const [sort, setSort] = useState('');
  return (
    <div style={{ display: 'grid', gap: 'var(--spacing-2)', maxWidth: 960 }}>
      <DataGrid
        rows={TASKS}
        columns={COLUMNS}
        rowKey={(t: Task) => t.key}
        rowHref={(t: Task) => `#/worklet/${t.key}`}
        sort={sort}
        // Updated is in minutes ago, so the most recent first is ascending.
        defaultSort="updated"
        onSortChange={setSort}
        cols="key,title,status,assignee,updated,open"
        footer="That is all of it, 4 items match"
      />
      <code>sort={JSON.stringify(sort)}</code>
    </div>
  );
}

/**
 * SORTED AT THE HEAD, FROM A DEFAULT. Every sortable head shows its two-way
 * arrow under the pointer and on focus; the sorted head names its direction.
 * With nothing chosen the rows are in the default order (most recently
 * updated), and Updated's head says so. A press steps ascending, descending,
 * then back to the default, and the value the grid writes (below the grid) is
 * empty whenever the order is the default, so an address holds only what the
 * reader chose. The foot is a caption: smaller, quieter and plainly the end.
 */
export const SortedFromADefault: Story = { render: () => <DefaultOrder /> };

const ALIGNED: DataGridColumn<Task>[] = [
  // A SORTABLE MARK COLUMN: its arrow alone, on the track's middle.
  { key: 'type', header: '', label: 'Type', icon: true, cell: () => <BugGlyph size="sm" aria-hidden="true" />, sortValue: (t) => t.key },
  { key: 'key', header: 'Key', shrink: true, cell: (t) => t.key, sortValue: (t) => t.key },
  {
    key: 'status',
    header: 'Status',
    shrink: true,
    // A VALUE CHOSEN IN PLACE: the menu's trigger is the value, so the pill starts
    // on the column's line with the head and every plain value.
    cell: (t) => (
      <Menu
        label={`Status of ${t.key}`}
        trigger={<Tag size="sm">{t.status}</Tag>}
        valueTrigger
        items={[{ key: 'done', label: 'Done', onSelect: () => {} }]}
      />
    ),
  },
  { key: 'title', header: 'Title', floor: '12rem', cell: (t) => t.title, sortValue: (t) => t.title },
  {
    key: 'updated',
    header: 'Updated',
    align: 'right',
    shrink: true,
    cell: (t) => `${t.updated}m ago`,
    sortValue: (t) => t.updated,
  },
  // A CENTRED SORTABLE HEAD: its word stays on the column's middle.
  { key: 'seen', header: 'Seen', align: 'center', cell: (t) => (t.assignee ? 'Yes' : 'No'), sortValue: (t) => (t.assignee ? 1 : 0) },
];

function Aligned() {
  const [sort, setSort] = useState('');
  return (
    <div style={{ maxWidth: 960 }}>
      <DataGrid
        rows={TASKS}
        columns={ALIGNED}
        rowKey={(t: Task) => t.key}
        sort={sort}
        onSortChange={setSort}
        footer="That is all of it, 4 items match"
      />
    </div>
  );
}

/**
 * ONE EDGE PER COLUMN. Each column's head and values share an edge and an
 * inset: words on the left, times on the right with tabular digits so "4m ago"
 * and "12m ago" end together, and an `icon` column (Type) centred in a fixed
 * track and named for assistive technology. The status picker's trigger is
 * the value (`valueTrigger`), so its pill starts on the head's line.
 */
export const AlignedColumns: Story = { render: () => <Aligned /> };

/**
 * A grid that cannot fit even after its give-way columns have gone, in a
 * 360px column on any window (a screen beside a wide aside): it stacks into
 * the card rows a phone draws rather than cutting its values short. Widen the
 * column past the width it stacked at and its columns come back.
 */
export const StacksWhenNothingFits: Story = {
  render: () => (
    <div style={{ width: 360, resize: 'horizontal', overflow: 'auto', paddingBottom: 'var(--spacing-2)' }}>
      <DataGrid
        rows={TASKS}
        columns={COLUMNS.map((c) => ({ ...c, drop: undefined, optional: false }))}
        rowKey={(t: Task) => t.key}
        rowHref={(t: Task) => `#/worklet/${t.key}`}
      />
    </div>
  ),
};

interface Service {
  vendor: Vendor;
  name: string;
  host: string;
  tools: number;
  state: string;
  owners: string[];
}

const SERVICES: Service[] = [
  { vendor: 'github', name: 'GitHub', host: 'api.github.com', tools: 43, state: 'Connected', owners: ['Ada Lovelace', 'Alan Turing'] },
  { vendor: 'linear', name: 'Linear', host: 'mcp.linear.app', tools: 21, state: 'Needs sign-in', owners: ['Grace Hopper', 'Ada Lovelace', 'Edsger Dijkstra'] },
  { vendor: 'sentry', name: 'Sentry', host: 'mcp.sentry.dev', tools: 16, state: 'Connected', owners: ['Alan Turing', 'Grace Hopper'] },
];

const SERVICE_COLUMNS: DataGridColumn<Service>[] = [
  {
    key: 'name',
    header: 'Service',
    floor: '12rem',
    cell: (s) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-2)' }}>
        <VendorMark vendor={s.vendor} size="xl" />
        <span style={{ display: 'grid' }}>
          <span>{s.name}</span>
          <span style={{ color: 'var(--color-text-tertiary)', fontSize: 'var(--font-size-xs)' }}>{s.host}</span>
        </span>
      </span>
    ),
  },
  {
    key: 'owners',
    header: 'Owners',
    cell: (s) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-1)' }}>
        <AvatarStack decorative members={s.owners.map((name) => ({ name }))} />
        <span style={{ color: 'var(--color-text-tertiary)', fontSize: 'var(--font-size-xs)' }}>{s.owners.length} people</span>
      </span>
    ),
  },
  { key: 'tools', header: 'Tools', align: 'right', shrink: true, cell: (s) => s.tools },
  { key: 'state', header: 'State', shrink: true, cell: (s) => <Tag size="sm">{s.state}</Tag> },
  { key: 'open', header: '', action: true, cell: (s) => <Button size="small" variant="ghost">Manage {s.name}</Button> },
];

/**
 * Stacked card rows whose first value leads with a picture: a vendor's mark
 * beside a name and its host. The column's name stands on the words' first
 * line, not at the foot of the mark, and the row's action stands on its first
 * line at its end, as a card's head carries its menu, rather than alone on a
 * line after every value. The owners lead with an avatar stack, whose
 * initials give the row its line already, so the words beside it stay
 * centred on it.
 */
export const StackedRowsLedByAMark: Story = {
  render: () => (
    <div style={{ width: 360, resize: 'horizontal', overflow: 'auto', paddingBottom: 'var(--spacing-2)' }}>
      <DataGrid rows={SERVICES} columns={SERVICE_COLUMNS} rowKey={(s: Service) => s.vendor} />
    </div>
  ),
};

/** On a phone, the compact row: the key and title on the first line, the marks under it. */
export const CompactOnAPhone: Story = {
  render: () => <Sorted phoneRows="compact" />,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
};

function ExpandableWithActions() {
  const [open, setOpen] = useState<Set<string>>(new Set());
  return (
    <DataGrid
      rows={TASKS}
      columns={COLUMNS}
      rowKey={(t: Task) => t.key}
      expansion={{
        isExpanded: (t) => open.has(t.key),
        onToggle: (t) => setOpen((was) => new Set(was.has(t.key) ? [...was].filter((k) => k !== t.key) : [...was, t.key])),
        label: (t, isOpen) => `${isOpen ? 'Hide' : 'Show'} ${t.key}`,
        render: (t) => <p style={{ margin: 0 }}>{t.title}</p>,
      }}
    />
  );
}

/** On a phone a row that opens in place and carries its own action draws both on its first line, apart. */
export const ExpandableWithActionsOnAPhone: Story = {
  render: () => <ExpandableWithActions />,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
};

/** A grouped answer: each band carries the source's count beside the rows loaded, a band inside a band for a second axis. */
export const Bands: Story = {
  render: () => (
    <div style={{ maxWidth: 960 }}>
      <DataGrid
        columns={COLUMNS}
        rowKey={(t: Task) => t.key}
        bands={[
          { key: 'ada', label: 'Ada', total: 9, rows: TASKS.filter((t) => t.assignee === 'Ada') },
          {
            key: 'rest',
            label: 'Everybody else',
            rows: [],
            bands: [
              { key: 'grace', label: 'Grace', rows: TASKS.filter((t) => t.assignee === 'Grace') },
              { key: 'none', label: 'Unassigned', rows: TASKS.filter((t) => !t.assignee) },
            ],
          },
        ]}
      />
    </div>
  ),
};

/* ---- The sticky stack: the heads a scroller keeps in view ---------------- */

const OWNERS = ['Ada', 'Grace', 'Alan', undefined] as const;
const STATES = ['To do', 'In progress', 'In review'] as const;
const MANY: Task[] = Array.from({ length: 36 }, (_, at) => {
  const assignee = OWNERS[at % 4];
  return {
    key: `ENG-${100 + at}`,
    title: `${['Rotate', 'Audit', 'Document', 'Measure'][at % 4]} the ${['signing key', 'token grants', 'backup runbook', 'storage quotas', 'release checklist', 'search latency'][at % 6]}`,
    status: STATES[at % 3]!,
    ...(assignee ? { assignee } : {}),
    updated: (at * 7) % 50,
  };
});

/** A status drawn as a control raised over the row's own link, as an editable cell is. */
const RAISED: DataGridColumn<Task>[] = COLUMNS.map((column) =>
  column.key === 'status'
    ? {
        ...column,
        cell: (t: Task) => (
          <span style={{ position: 'relative', zIndex: 'var(--z-index-raised)' }}>
            <Tag size="sm">{t.status}</Tag>
          </span>
        ),
      }
    : column,
);

const byOwner = (rows: Task[]) =>
  OWNERS.map((owner) => ({ key: owner ?? 'none', label: owner ?? 'Unassigned', rows: rows.filter((t) => t.assignee === owner) }));

/**
 * A page's own scroller with an opaque sticky bar at its top, the bar's height
 * published as `--crewlet-data-grid-sticky-top`, as an application does.
 */
function Scroller({ width, children }: { width?: number; children: ReactNode }) {
  return (
    <div style={{ height: 420, width, maxWidth: 960, overflow: 'auto', ['--crewlet-data-grid-sticky-top' as string]: 'var(--size-control-lg)' }}>
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 'var(--z-index-sticky)',
          height: 'var(--size-control-lg)',
          display: 'flex',
          alignItems: 'center',
          background: 'var(--color-surface-background)',
          fontSize: 'var(--font-size-sm)',
        }}
      >
        A sticky bar. Scroll the list under it.
      </div>
      {children}
    </div>
  );
}

/**
 * A grouped list in a scroller. Scrolled, each band's head sticks under the
 * column heads, flush, until its band has gone by, and no row paints over it.
 */
export const StickyBandHeads: Story = {
  render: () => (
    <Scroller>
      <DataGrid columns={COLUMNS} rowKey={(t: Task) => t.key} bands={byOwner(MANY)} />
    </Scroller>
  ),
};

/**
 * Grouped twice. A sub-band's head sticks under its parent's rather than over
 * it, so both names stay in view, and it slides beneath the parent's as it
 * leaves.
 */
export const StickyTwoLevelBands: Story = {
  render: () => (
    <Scroller>
      <DataGrid
        columns={COLUMNS}
        rowKey={(t: Task) => t.key}
        bands={STATES.map((state) => ({
          key: state,
          label: state,
          rows: [],
          bands: byOwner(MANY.filter((t) => t.status === state)).filter((band) => band.rows.length),
        }))}
      />
    </Scroller>
  ),
};

/**
 * Grouped card rows, in a column too narrow for the columns. No column heads
 * are drawn, so each band's head sticks right under the bar, with no gap for
 * rows to show through.
 */
export const StickyBandsOnCardRows: Story = {
  render: () => (
    <Scroller width={360}>
      <DataGrid columns={COLUMNS.map((c) => ({ ...c, drop: undefined, optional: false }))} rowKey={(t: Task) => t.key} bands={byOwner(MANY)} />
    </Scroller>
  ),
};

/**
 * A cell holding a control raised with a z-index of its own (the status, over
 * the row's link). The row keeps it to itself, so it still scrolls under the
 * band heads and the column heads.
 */
export const StickyHeadsOverARaisedCell: Story = {
  render: () => (
    <Scroller>
      <DataGrid columns={RAISED} rowKey={(t: Task) => t.key} rowHref={(t: Task) => `#/worklet/${t.key}`} bands={byOwner(MANY)} />
    </Scroller>
  ),
};

/**
 * Long group names at both levels, with counts of the whole group beside the
 * rows loaded, in a 320px scroller. Every band head stays one line its own
 * height: the name ends in an ellipsis (its full text on hover), and the mark
 * and the count keep their size.
 */
export const StickyBandHeadsWithLongLabels: Story = {
  render: () => (
    <Scroller width={320}>
      <DataGrid
        columns={COLUMNS.map((c) => ({ ...c, drop: undefined, optional: false }))}
        rowKey={(t: Task) => t.key}
        bands={STATES.map((state) => ({
          key: state,
          label: `${state}: everything the platform and infrastructure group has committed to this quarter`,
          mark: <BugGlyph size="sm" aria-hidden="true" />,
          total: 1200,
          rows: [],
          bands: byOwner(MANY.filter((t) => t.status === state))
            .filter((band) => band.rows.length)
            .map((band) => ({ ...band, label: `${band.label}, working across the search, study and accessibility areas`, total: 340 })),
        }))}
      />
    </Scroller>
  ),
};

/** In a card the grid is the card's body: one edge, the card's. Empty, it says so with its next step. */
export const InACardAndEmpty: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--spacing-4)', maxWidth: 960 }}>
      <Card padding="none">
        <Card.Header>
          <Card.Title>Open tasks</Card.Title>
        </Card.Header>
        <DataGrid rows={TASKS} columns={COLUMNS} rowKey={(t: Task) => t.key} />
      </Card>
      <Card padding="none">
        <Card.Header>
          <Card.Title>Archived</Card.Title>
        </Card.Header>
        <DataGrid
          rows={[]}
          columns={COLUMNS}
          rowKey={(t: Task) => t.key}
          empty={{
            title: 'Nothing is archived',
            hint: 'A task moves here a week after it is done.',
            icon: <InboxGlyph size={32} />,
          }}
        />
      </Card>
    </div>
  ),
};

/**
 * A grid given to a card as its whole content (`padding="none"`, no header):
 * it keeps the card's corners, so its raised head and its rows stop at the
 * curve. Hover a corner cell or the last row; neither crosses it.
 */
export const InACardWithNoInset: Story = {
  render: () => (
    <div style={{ maxWidth: 960 }}>
      <Card padding="none">
        <DataGrid rows={TASKS} columns={COLUMNS} rowKey={(t: Task) => t.key} rowHref={(t: Task) => `#/worklet/${t.key}`} />
      </Card>
    </div>
  ),
};

/**
 * A two-line cell is cut to its column on a desktop and wraps whole in a
 * phone's card rows, as the grid's own cut values do.
 */
export const TwoLineCellsOnAPhone: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: () => (
    <div style={{ maxWidth: 360 }}>
      <DataGrid
        rows={[
          { key: 'ENG', name: 'Core', purpose: 'Plan, design, build, test and ship the control plane across the backend, the web console and the mobile apps' },
          { key: 'PROD', name: 'Product Management', purpose: 'Plan and document the product across the console, the CLI and the docs site' },
        ]}
        rowKey={(p: { key: string }) => p.key}
        columns={[
          { key: 'key', header: 'Key', shrink: true, phoneLead: true, cell: (p: { key: string }) => p.key },
          {
            key: 'name',
            header: 'Project',
            floor: '10rem',
            phoneLead: true,
            cell: (p: { name: string; purpose: string }) => <TableTwoLineCell value={p.name} detail={p.purpose} />,
          },
          { key: 'todo', header: 'To do', align: 'right', shrink: true, cell: () => '5' },
        ]}
      />
    </div>
  ),
};

/** An empty grid that is one part of a full page is a gap, not a moment: inline, with no glyph. */
export const EmptyInlineOnAFullPage: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--spacing-4)', maxWidth: 960 }}>
      <Card padding="none">
        <Card.Header>
          <Card.Title>Open tasks</Card.Title>
        </Card.Header>
        <DataGrid rows={TASKS} columns={COLUMNS} rowKey={(t: Task) => t.key} />
      </Card>
      <Card padding="none">
        <Card.Header>
          <Card.Title>Invitations</Card.Title>
        </Card.Header>
        <DataGrid
          rows={[]}
          columns={COLUMNS}
          rowKey={(t: Task) => t.key}
          empty={{ title: 'No open invitations', hint: 'An invitation shows here until it is used or expires.', size: 'inline' }}
        />
      </Card>
    </div>
  ),
};

function Facts() {
  const [hidden, setHidden] = useState<Set<string>>(new Set(['owner']));
  const facts = [
    { key: 'due', label: 'Due' },
    { key: 'owner', label: 'Owner' },
    { key: 'labels', label: 'Labels' },
    { key: 'estimate', label: 'Estimate' },
  ];
  return (
    <div style={{ maxWidth: 320 }}>
      <ChooserList
        label="Card shows"
        items={facts.map((fact) => ({ ...fact, checked: !hidden.has(fact.key) }))}
        onToggle={(key) =>
          setHidden((was) => {
            const next = new Set(was);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
          })
        }
      />
    </div>
  );
}

/** The plain checklist the column chooser is drawn with, for any set of facts a view shows. */
export const AChooserList: Story = { render: () => <Facts /> };

/**
 * ROWS PICKED FOR A BULK ACTION (`selection`): a box before the first column
 * on every row, and one in the head over every row drawn, mixed while some
 * are picked. Shift with a box sets every row between it and the box pressed
 * before it. A row the reader cannot act on has a disabled box. A picked row
 * takes the selected fill; the current row keeps its own mark.
 */
export const Selection: Story = {
  render: function Render() {
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(['ENG-9']));
    return (
      <div style={{ display: 'grid', gap: 'var(--spacing-3)', maxWidth: 960 }}>
        <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>{selected.size} selected</span>
        <DataGrid
          rows={TASKS}
          columns={COLUMNS}
          rowKey={(t: Task) => t.key}
          rowHref={(t: Task) => `#/worklet/${t.key}`}
          isSelected={(t: Task) => t.key === 'ENG-15'}
          selection={{
            selected,
            onChange: setSelected,
            rowLabel: (t: Task) => `Select ${t.key}`,
            isSelectable: (t: Task) => t.status !== 'Done',
          }}
          phoneRows="compact"
          aria-label="Tasks"
        />
      </div>
    );
  },
};

function LoadingMore() {
  const [shown, setShown] = useState(TASKS.slice(0, 2));
  const [busy, setBusy] = useState(false);
  return (
    <DataGrid
      rows={shown}
      columns={COLUMNS}
      rowKey={(t: Task) => t.key}
      loadedNote={`${shown.length} of ${TASKS.length} loaded`}
      loadingMore={busy}
      onLoadMore={
        shown.length < TASKS.length
          ? () => {
              setBusy(true);
              setTimeout(() => {
                setShown(TASKS);
                setBusy(false);
              }, 1200);
            }
          : undefined
      }
    />
  );
}

/** Load more spins and takes no press while the next page is on its way (`loadingMore`). */
export const LoadingMorePages: Story = { render: () => <LoadingMore /> };
