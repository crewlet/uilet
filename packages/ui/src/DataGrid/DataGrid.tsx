import {
  Fragment,
  useCallback,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type CSSProperties,
  type Ref,
} from 'react';
import { breakpoint } from '@crewlethq/tokens';
import { ChevronRightGlyph, GripVerticalGlyph } from '@crewlethq/icons/glyphs';
import { Checkbox } from '../Checkbox/index.js';
import { EmptyState } from '../EmptyState/index.js';
import { IconButton } from '../IconButton/index.js';
import { useMediaMatch } from '../MediaMatch/index.js';
import { useReorder, type ReorderLabels } from '../Reorder/index.js';
import { Skeleton } from '../Skeleton/index.js';
import { VisuallyHidden } from '../VisuallyHidden/index.js';
import { cx } from '../utils/cx.js';
import { SHORT_COLUMN_PX, tableTrack } from '../utils/tableTrack.js';
import { titleWhenCut } from '../utils/titleIfCut.js';
import {
  GRID_FOOT_LABELS,
  GRID_ICON_TRACK,
  GridFoot,
  GridHeadCell,
  alignOf,
  droppedNames,
  headerWord,
  nextGridSort,
  overrunning,
  parseGridSort,
  rowLinkTitle,
  sortByValue,
  squeezedCells,
  type GridAlign,
  type GridFootLabels,
} from './parts.js';

export { nextGridSort, parseGridSort };

/**
 * What activated a row: a click, a key on the row's overlay, or the
 * application's own keymap driving the cursor (a native `KeyboardEvent`).
 * Each carries the modifier keys a handler reads to open in a new tab.
 */
export type DataGridActivationEvent = ReactMouseEvent | ReactKeyboardEvent | KeyboardEvent;

/** The edge a column's head and values share. */
export type DataGridAlign = GridAlign;

/** The track an `icon` column is drawn in: the target size and the cell's inset either side. */
export const DATA_GRID_ICON_TRACK = GRID_ICON_TRACK;

/** One column of a [DataGrid]. */
export interface DataGridColumn<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** The value the grid sorts the rows by, on the client. */
  sortValue?: ((row: T) => string | number | null | undefined) | undefined;
  /**
   * Whether the head is a sort button. Defaults to whether `sortValue` is set.
   * A `serverSorted` grid sets it with no `sortValue`: its source orders the
   * rows, and the head only asks it to (`onSortChange`).
   */
  sortable?: boolean | undefined;
  /**
   * The edge the head and every cell share: `left` (the default) for words,
   * `right` for figures, times and dates, `center` for one mark per row.
   */
  align?: DataGridAlign | undefined;
  /**
   * A column of one mark per row (a glyph, a face, a priority): a fixed
   * `DATA_GRID_ICON_TRACK`, centred. Name it with `label`, which the head
   * says to assistive technology and shows on hover.
   */
  icon?: boolean | undefined;
  /**
   * The column's name where `header` cannot carry one: a glyph head, or none
   * at all. Drawn by the card layout a grid takes on a phone, where every value
   * names itself, and said to assistive technology over a glyph head.
   */
  label?: string | undefined;
  /**
   * A column of row actions, each cell a control that names itself. Its head
   * stays empty and the phone's card draws no name beside its cells.
   */
  action?: boolean | undefined;
  /** Shrink to content (up to a fifth of the grid) and never wrap. */
  shrink?: boolean | undefined;
  /**
   * A value wider than its column: `truncate` cuts it with an ellipsis (whole
   * words on hover), `wrap` breaks it over lines for prose. Left out, the cell
   * lays out whatever `cell` draws as it is.
   */
  overflow?: 'truncate' | 'wrap' | undefined;
  /**
   * The cell's hover text, where the value drawn is not the whole story (an
   * exact time under a relative one). Given, it is the title whether or not
   * the value is cut.
   */
  title?: ((row: T) => string | undefined) | undefined;
  /**
   * On a grid drawn with `phoneRows="compact"`, a cell of the row's FIRST line
   * (what the row is: a key, a title), where every other cell is a fact about
   * it on the line under.
   */
  phoneLead?: boolean | undefined;
  /** Left off the compact phone row, whose contract is two lines. */
  phoneOmit?: boolean | undefined;
  /** An exact track, in place of the computed one. */
  width?: string | undefined;
  /** Hidden unless the column set (`cols`) names it. */
  optional?: boolean | undefined;
  /**
   * The narrowest a flexible column may be drawn: its track is
   * `minmax(floor, 1fr)`. For the column that is the point of the list (a
   * title, a name); one whose widest value is short takes what it holds.
   */
  floor?: string | undefined;
  /**
   * The order this column gives way in when the grid cannot fit every column:
   * the lowest number goes first, a column without one never goes, and the
   * grid says which it dropped. A dropped column comes back once the grid
   * grows, or a drawn column needs less room (read over the head and the
   * first 40 rows). Its own values are not drawn while it is out, so one that
   * went for a long value of its own waits for the grid to grow.
   */
  drop?: number | undefined;
}

/** Whether a press on a column's head sorts: see [DataGridColumn.sortable]. */
function sortsBy<T>(column: DataGridColumn<T>): boolean {
  return column.sortable ?? column.sortValue !== undefined;
}

/** One column a reader may turn on or off, as a [ColumnChooser] offers it. */
export interface ColumnChoice {
  key: string;
  label: string;
  /** Off until the column set names it. */
  optional?: boolean | undefined;
}

/**
 * The choices a chooser offers, derived from a grid's columns without calling
 * their cell renderers. An action column is no choice: the grid draws it
 * whatever the set names (see [DataGrid]'s `cols`).
 */
export function columnChoicesOf<T>(columns: readonly DataGridColumn<T>[]): ColumnChoice[] {
  return columns
    .filter((column) => !column.action)
    .map((column) => ({
      key: column.key,
      label: headerWord(column) || column.label || column.key,
      optional: column.optional,
    }));
}

/** One box in a [ChooserList]. */
export interface ChooserItem<K extends string = string> {
  key: K;
  label: ReactNode;
  checked: boolean;
}

export interface ChooserListProps<K extends string = string> {
  /** The heading above the boxes, which also names the group. */
  label: string;
  items: readonly ChooserItem<K>[];
  onToggle: (key: K) => void;
}

/**
 * A short two-column checklist of what a view shows ([ColumnChooser], a
 * card's facts): native checkboxes in a named group, each row its box's label.
 */
export function ChooserList<K extends string = string>({ label, items, onToggle }: ChooserListProps<K>) {
  const headingId = useId();
  if (items.length === 0) return null;
  return (
    <>
      <div className="crewlet-column-chooser__label" id={headingId}>
        {label}
      </div>
      <div className="crewlet-column-chooser__choices" role="group" aria-labelledby={headingId}>
        {items.map((item) => (
          <label key={item.key} className="crewlet-column-chooser__choice">
            <input type="checkbox" checked={item.checked} onChange={() => onToggle(item.key)} />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
    </>
  );
}

export interface ColumnChooserProps {
  choices: readonly ColumnChoice[];
  /** The column set as it stands (`key,key`), empty for the default set. */
  value: string;
  onChange: (cols: string) => void;
  /** The heading above the boxes. */
  label?: string | undefined;
}

/**
 * The checkbox list a reader chooses a grid's columns with. An empty value is
 * the default set, not an empty grid, and it writes the columns in declaration
 * order, never click order, so a tick never rearranges the grid.
 */
export function ColumnChooser({ choices, value, onChange, label = 'Columns' }: ColumnChooserProps) {
  const chosen = new Set(value ? value.split(',').filter(Boolean) : []);
  const isOn = (choice: ColumnChoice) => (chosen.size === 0 ? !choice.optional : chosen.has(choice.key));
  return (
    <ChooserList
      label={label}
      items={choices.map((choice) => ({ key: choice.key, label: choice.label, checked: isOn(choice) }))}
      onToggle={(key) => {
        const next = new Set(choices.filter(isOn).map((c) => c.key));
        if (next.has(key)) next.delete(key);
        else next.add(key);
        onChange(
          choices
            .filter((c) => next.has(c.key))
            .map((c) => c.key)
            .join(','),
        );
      }}
    />
  );
}

/** A group of rows, as a grouped answer sends it: its own count and a page of rows. */
export interface DataGridBand<T> {
  key: string;
  label: ReactNode;
  /** The group value's own mark, drawn before the label (a sibling, so no ellipsis eats it). */
  mark?: ReactNode;
  /** The count over the WHOLE group, where the source gave one. */
  total?: number | undefined;
  rows: T[];
  /**
   * The bands INSIDE this one, where the answer was grouped twice: a band
   * carries rows OR sub-bands, never both, as the answer arrives.
   */
  bands?: DataGridBand<T>[] | undefined;
  /** A per-band aggregate line, or the way to what the band did not fit. */
  footer?: ReactNode;
}

/**
 * Rows a reader picks for a bulk action, by their `rowKey`: a column of boxes
 * before the first, with a box over them in the head.
 */
export interface DataGridSelection<T> {
  /** The keys of the rows picked. Controlled, and kept across pages and sorts by the host. */
  selected: ReadonlySet<string>;
  /** The keys as they should be now. */
  onChange: (selected: ReadonlySet<string>) => void;
  /** A row's box, said: "Select Q3 plan". The row's own words are its name, so this says what ticking it does. */
  rowLabel: (row: T) => string;
  /** A row that cannot be picked (the reader may not act on it): its box is drawn and disabled. */
  isSelectable?: ((row: T) => boolean) | undefined;
}

/**
 * Rows that open in place: a chevron before the first column, and the row's
 * detail on a full-width row under it while it is open. Controlled, so the
 * host keeps which rows are open (across a refetch, in its address).
 */
export interface DataGridExpansion<T> {
  isExpanded: (row: T) => boolean;
  onToggle: (row: T) => void;
  /** What the open row shows, under it, across every column. */
  render: (row: T) => ReactNode;
  /** The chevron's name, which says what a press does: "Show Ada's access", "Hide Ada's access". */
  label: (row: T, open: boolean) => string;
  /** A row with nothing to open draws no chevron. Every row can open by default. */
  canExpand?: ((row: T) => boolean) | undefined;
}

/** The edge mark a row carries for a state its cells state in words. */
export type DataGridRowTone = 'info' | 'warning' | 'danger';

/**
 * Rows a reader puts in order by hand: a handle dragged or moved with the
 * arrow keys, every move said aloud. A reorderable grid sorts nothing.
 */
export interface DataGridReorder<T> {
  /** A finished move: `key` now stands before `beforeKey`, or last where that is null. */
  onMove: (key: string, beforeKey: string | null) => void;
  /** What a reader calls the row, for its handle ("Move ENG-12") and the move said aloud. */
  rowName: (row: T) => string;
  /** A row that holds its place: its handle is drawn and disabled. */
  canMove?: ((row: T) => boolean) | undefined;
  /** The row whose move is being saved: quieter, busy, and not movable until it lands. */
  pendingKey?: string | null | undefined;
  labels?: Partial<ReorderLabels> | undefined;
}

/**
 * A row that is not a record: a total, the whole company above its seats. It
 * stands on the grid's tracks, so its figures line up under their heads, and
 * it is never sorted, picked or linked.
 */
export interface DataGridSummaryRow {
  key: string;
  /**
   * The row's element id, so an application can reveal and focus it (it takes
   * focus by script, not by Tab, once it has one): a section a remedy opens.
   */
  id?: string | undefined;
  /** The current row's mark and `aria-current`, as a selected row draws it. */
  selected?: boolean | undefined;
  /** The row's name, drawn in the first column unless `cells` fills that one. */
  label?: ReactNode;
  /** A value per column key; a column with none is empty on this row. */
  cells: Partial<Record<string, ReactNode>>;
  /** Above the rows, or under them (the default, where a total goes). */
  position?: 'top' | 'bottom' | undefined;
}

/** The words a grid says, for an application that says them otherwise. */
export interface DataGridLabels extends GridFootLabels {
  /** The head's box, over every row the grid draws. */
  selectAll: string;
  /** The position column's head (`ordinal`). */
  ordinal: string;
  /** An action column's head, read but not drawn, where the column has no `label`. */
  actions: string;
}

const LABELS: DataGridLabels = {
  ...GRID_FOOT_LABELS,
  selectAll: 'Select every row',
  ordinal: '#',
  actions: 'Actions',
};

/** The grid's own columns' keys: not keys a caller's column takes, and never in a column set. */
const SELECT_COLUMN = 'crewlet-select';
const REORDER_COLUMN = 'crewlet-reorder';
const ORDINAL_COLUMN = 'crewlet-ordinal';
const EXPAND_COLUMN = 'crewlet-expand';

/** How many placeholder rows a loading grid draws when it is not told. */
const LOADING_ROWS = 3;

const NO_KEYS: string[] = [];

/**
 * The key a single move took, and the key it now stands before: read off the
 * order before and after it, as an engine stores a manual rank ("move X
 * before Y"). Null where the two orders are the same.
 */
export function movedKey(
  before: readonly string[],
  after: readonly string[],
): { key: string; before: string | null } | null {
  let at = 0;
  while (at < before.length && before[at] === after[at]) at += 1;
  if (at >= before.length) return null;
  const without = (keys: readonly string[], key: string) => keys.filter((k) => k !== key).join('\u0000');
  // Moved later: the first key that differs left its place. Moved earlier: the
  // key that took that place is the one that moved.
  const key = without(before, before[at]!) === without(after, before[at]!) ? before[at]! : after[at]!;
  const to = after.indexOf(key);
  return { key, before: after[to + 1] ?? null };
}

/**
 * What an application drives a grid's cursor with. The grid binds no keys of
 * its own: an application with a keymap decides which of several grids on a
 * screen a keystroke is for, and moves that one.
 */
export interface DataGridHandle {
  /** Moves the cursor row by `by` rows, clamped, and scrolls it into view. */
  step: (by: number) => void;
  /**
   * Activates the cursor row, as a click on it would: its `onRowActivate`, or
   * where it has none, its `rowHref` link. False when there is neither.
   */
  activate: (event: ReactKeyboardEvent | KeyboardEvent) => boolean;
  /** How many rows the grid draws, its bands' rows included. */
  rowCount: () => number;
}

export interface DataGridProps<T> {
  rows?: T[] | undefined;
  bands?: DataGridBand<T>[] | undefined;
  columns: DataGridColumn<T>[];
  rowKey: (row: T) => string;
  /** A plain click, or Enter on the cursor row. The row is still a link when `rowHref` is given. */
  onRowActivate?: ((row: T, event: DataGridActivationEvent) => void) | undefined;
  /** The row's object's page: a real link stretched over the row, so a new tab and copying it work. */
  rowHref?: ((row: T) => string) | undefined;
  /** The row the reader is on (the object a page or a side panel shows): tinted and announced as current. */
  isSelected?: ((row: T) => boolean) | undefined;
  /**
   * Rows picked for a bulk action: a box on every row and one in the head;
   * Shift picks the range from the last box pressed. Not `isSelected`, which
   * is the one row the reader is on.
   */
  selection?: DataGridSelection<T> | undefined;
  /** A failed row: the `danger` edge of [rowTone], kept for the grids that only say this. */
  isFailed?: ((row: T) => boolean) | undefined;
  /**
   * The row's edge mark (`danger`, `warning`, `info`), a second signal only:
   * its cells say the state in words. Wins over `isFailed`.
   */
  rowTone?: ((row: T) => DataGridRowTone | undefined) | undefined;
  /**
   * The row another surface points at, such as the card under the pointer on
   * a map of the same records: drawn as the pointer draws one.
   */
  isPointed?: ((row: T) => boolean) | undefined;
  /**
   * Called with the row the pointer rests on, and `null` when it leaves, so
   * another surface showing the same records can point at it too.
   */
  onRowPoint?: ((row: T | null) => void) | undefined;
  /** Rows that open in place, with their detail under them: see [DataGridExpansion]. */
  expansion?: DataGridExpansion<T> | undefined;
  /**
   * A full-width line under a row that says what the row cannot say in its
   * cells (what a seat may not reach, why it is held), always shown. Null
   * draws no line. The row's link is described by it.
   */
  rowAccessory?: ((row: T) => ReactNode) | undefined;
  /** Rows put in order by hand: see [DataGridReorder]. Rows only, never bands. */
  reorder?: DataGridReorder<T> | undefined;
  /** A leading `#` column: each row's position in the order drawn. It never sorts. */
  ordinal?: boolean | undefined;
  /** Rows that are not records (totals, the whole above its parts): see [DataGridSummaryRow]. */
  summaryRows?: readonly DataGridSummaryRow[] | undefined;
  /**
   * `compact` draws the head and every row a step shorter, for a grid in a
   * drawer or a side panel read beside something else. `roomy` draws every
   * row a step taller, for a page's list of a few records each read by name.
   */
  density?: 'default' | 'compact' | 'roomy' | undefined;
  /**
   * The rows are on their way: with none yet, the body draws `loadingRows`
   * placeholders (never the empty state); with rows, they stay. Busy either way.
   */
  loading?: boolean | undefined;
  /** How many placeholder rows a loading grid with no rows draws. Three by default. */
  loadingRows?: number | undefined;
  /**
   * The sort as `key` or `-key` (descending), empty for the rows' own order.
   * Controlled, so an application keeps it where it keeps state (an address).
   */
  sort?: string | undefined;
  /**
   * The order the rows take while `sort` is empty (`key` or `-key`), drawn on
   * its column's head as the sort in force. Empty for the rows' own order.
   */
  defaultSort?: string | undefined;
  /**
   * A sortable head pressed: ascending, then descending, then back to the
   * default. Called with `''` for the default, never with `defaultSort`
   * itself, so an address holds the reader's choice and nothing else.
   */
  onSortChange?: ((sort: string) => void) | undefined;
  /** The rows arrive ordered by their source (a paged answer ordered over the whole set). */
  serverSorted?: boolean | undefined;
  /**
   * The column set as `key,key`, in the order to draw it; empty for every
   * column not `optional`. An `action` column is drawn after the set whatever
   * it names: it is no choice ([columnChoicesOf]).
   */
  cols?: string | undefined;
  /** The way back from a column set: drawn as "Show every column" while one is set. */
  onColsChange?: ((cols: string) => void) | undefined;
  /**
   * What an empty grid says, and the one control that is its next step.
   * `size: 'inline'` draws it with no glyph, for a grid that is one part of a full page.
   */
  empty?:
    | { title: ReactNode; hint?: ReactNode; icon?: ReactNode; action?: ReactNode; size?: 'compact' | 'inline' | undefined }
    | undefined;
  footer?: ReactNode;
  onLoadMore?: (() => void) | undefined;
  /**
   * The next page is on its way: Load more spins, is busy and takes no
   * press, and focus stays on it, so a second press cannot ask twice.
   */
  loadingMore?: boolean | undefined;
  /** "40 of 312 loaded": what an export would actually contain. */
  loadedNote?: string | undefined;
  /**
   * A row on a phone: `labelled` (one named line per value) or `compact` (the
   * lead cells, then every other value as a run of marks, on two lines).
   */
  phoneRows?: 'labelled' | 'compact' | undefined;
  /**
   * The grid is a card's body: no edge, corner or ground of its own and one
   * rule above its head. A grid straight in a `Card` is flush without this.
   */
  flush?: boolean | undefined;
  /** For an application driving the cursor from its own keymap. */
  handleRef?: Ref<DataGridHandle> | undefined;
  /** The reader pressed inside the grid: which grid the keyboard means. */
  onPointerDown?: (() => void) | undefined;
  labels?: Partial<DataGridLabels> | undefined;
  /** What the table is, for assistive technology: its card's title, by id or in words. */
  'aria-label'?: string | undefined;
  'aria-labelledby'?: string | undefined;
  className?: string | undefined;
}

/** Every row a band holds, its sub-bands' included, in the order they draw. */
function bandRows<T>(band: DataGridBand<T>): T[] {
  return band.bands ? band.bands.flatMap(bandRows) : band.rows;
}

/** What the fit has decided for one set of columns, at one width. */
export interface GridFit {
  /** The column set it was decided for. */
  readonly set: string;
  /** The grid's width when it last decided. */
  readonly width: number;
  /** The keys it dropped, in the order it dropped them. */
  readonly dropped: readonly string[];
  /**
   * Whether the grid has STACKED into card rows: it still did not fit with
   * every give-way column gone, so its rows are cards, as on a phone.
   */
  readonly stacked?: boolean | undefined;
  /**
   * When every dropped column was last tried again: the grid's width then, and
   * how many times its width had changed (`resizes`).
   */
  readonly tried?: { readonly width: number; readonly resizes: number } | undefined;
  /**
   * The width the last column to drop came back at before its own return
   * pushed it out again (a scrollbar it brought in). It waits until the grid
   * is wider than this, a drawn column needs less room, or another column drops.
   */
  readonly held?: number | undefined;
}

const NO_DROPS: readonly string[] = [];
const NO_FIT: GridFit = { set: '', width: 0, dropped: NO_DROPS };

/**
 * How much narrower a grid may get just after its dropped columns come back
 * for that to be their return's own cost rather than a narrower frame: more
 * than a scrollbar.
 */
export const GRID_REFIT_MARGIN_PX = 24;

/**
 * The next fit, or null when this one stands (pure). A grid that overruns
 * drops the lowest `drop`, and with nothing left to drop it stacks into card
 * rows rather than clip. A grid that grew, or whose drawn columns need less
 * room (`retry`), tries every dropped column again; a stacked one only once it
 * grows past the width it stacked at. A return its own cost undid at once is
 * `held` at its width, so the fit cannot flip at that boundary.
 */
export function fitGridColumns({
  fit,
  width,
  overflows,
  stack = false,
  visible,
  retry = false,
  resizes,
}: {
  fit: GridFit;
  width: number;
  /** The columns do not fit: overrun, or a value or a head cut short. */
  overflows: boolean;
  /**
   * The grid cannot draw its VALUES: the tracks overrun, or a value is cut
   * short. A head alone cut short drops a give-way column but never stacks.
   */
  stack?: boolean;
  visible: readonly { key: string; drop?: number | undefined }[];
  /**
   * A drawn column needs less room than when the fit last dropped one, so
   * what it dropped may fit at the same width. A stacked grid ignores it.
   */
  retry?: boolean;
  /**
   * How many times the grid's width has changed. A drop in the passes that
   * tried the dropped columns again, or at the next change of width, a little
   * narrower, undoes that try. Without it no return is held.
   */
  resizes?: number | undefined;
}): GridFit | null {
  if (fit.stacked) {
    return width > fit.width ? { set: fit.set, width, dropped: NO_DROPS } : null;
  }
  const holding = fit.held !== undefined && width <= fit.held;
  if (fit.dropped.length > 0 && (retry || (width > fit.width && !holding))) {
    return { set: fit.set, width, dropped: NO_DROPS, ...(resizes === undefined ? {} : { tried: { width, resizes } }) };
  }
  if (overflows || stack) {
    let next: { key: string; drop?: number | undefined } | undefined;
    for (const c of visible) {
      if (c.drop === undefined) continue;
      if (!next || c.drop < (next.drop as number)) next = c;
    }
    if (next) {
      // A HOLD BELONGS TO ONE DROP: this one, where the try's own cost undid
      // it, and no later one.
      const { tried } = fit;
      const undone =
        tried !== undefined &&
        resizes !== undefined &&
        resizes <= tried.resizes + 1 &&
        width < tried.width &&
        width > tried.width - GRID_REFIT_MARGIN_PX;
      return {
        set: fit.set,
        width,
        dropped: [...fit.dropped, next.key],
        ...(tried === undefined ? {} : { tried }),
        ...(undone ? { held: tried.width } : {}),
      };
    }
    if (stack) return { set: fit.set, width, dropped: fit.dropped, stacked: true };
  }
  if (width !== fit.width && (fit.dropped.length > 0 || fit.width === 0)) {
    return { ...fit, width };
  }
  return null;
}

const NO_WIDTHS: Readonly<Record<string, number>> = {};

/** How many rows a column's widest value is read over: the first screen and more. */
const WIDEST_SAMPLE_ROWS = 40;

/** The track that takes the room no column takes: see the grid's template. */
const FILL_TRACK = 'minmax(0, 1fr)';

/** Whether a track takes a share of the room left (a flexible `fr` track). */
function sharesRoom(track: string): boolean {
  return /\dfr\b/.test(track);
}

/** Where the fill track goes: before the trailing run of row controls, else last. */
function trailingFrom<T>(drawn: readonly DataGridColumn<T>[]): number {
  let at = drawn.length;
  while (at > 0 && drawn[at - 1]!.action) at -= 1;
  return at === 0 ? drawn.length : at;
}

/** Whether a column is FLEXIBLE: no exact track, not content-sized, not a mark or a row's controls. */
function flexible<T>(column: DataGridColumn<T>): boolean {
  return !column.width && !column.shrink && !column.icon && !column.action;
}

/**
 * The width a cell's content takes on one line, read off its text so a cut
 * cell reads as wide as its words, plus the cell's inset. 0 with no layout.
 */
function contentWidth(cell: Element): number {
  const lines = new Map<number, [number, number]>();
  const take = (rect: DOMRect) => {
    if (rect.width <= 0) return;
    const top = Math.round(rect.top);
    const line = lines.get(top);
    lines.set(top, line ? [Math.min(line[0], rect.left), Math.max(line[1], rect.right)] : [rect.left, rect.right]);
  };
  if (typeof document.createRange !== 'function') return 0;
  const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (!node.textContent?.trim() || node.parentElement?.closest('.crewlet-visually-hidden')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    if (typeof range.getClientRects !== 'function') return 0;
    for (const rect of range.getClientRects()) take(rect);
  }
  for (const mark of cell.querySelectorAll('svg, img')) take(mark.getBoundingClientRect());
  if (lines.size === 0) return 0;
  let words = 0;
  for (const [left, right] of lines.values()) words += right - left;
  const style = getComputedStyle(cell);
  return Math.ceil(words + (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0));
}

/**
 * What each column the grid draws needs, read over its head and the first
 * rows: its widest value, measured whole however narrow the cell. `which`
 * picks the columns; a column nothing in could be measured is left out.
 */
export function columnNeeds<T>(
  wrap: HTMLElement,
  visible: readonly DataGridColumn<T>[],
  leading = 0,
  which: (column: DataGridColumn<T>) => boolean = () => true,
): Record<string, number> {
  const head = wrap.querySelector(':scope > .crewlet-data-grid__head');
  if (!head) return {};
  const rows = [...wrap.querySelectorAll(':scope > .crewlet-data-grid__body .crewlet-data-grid__row')]
    .slice(0, WIDEST_SAMPLE_ROWS)
    .map((row) => row.querySelectorAll(':scope > .crewlet-data-grid__cell'));
  const out: Record<string, number> = {};
  visible.forEach((column, i) => {
    if (!which(column)) return;
    let most = 0;
    for (const cell of [head.children[i + leading], ...rows.map((cells) => cells[i + leading])]) {
      if (cell) most = Math.max(most, contentWidth(cell));
    }
    if (most > 0) out[column.key] = most;
  });
  return out;
}

/** The widest value of each flexible column the grid draws: see [columnNeeds]. */
export function widestValues<T>(wrap: HTMLElement, visible: readonly DataGridColumn<T>[], leading = 0): Record<string, number> {
  return columnNeeds(wrap, visible, leading, flexible);
}

/** Whether a column now needs less room than it did, by a pixel or more. */
export function needsLess(was: Readonly<Record<string, number>>, now: Readonly<Record<string, number>>): boolean {
  return Object.keys(now).some((key) => was[key] !== undefined && now[key]! < was[key]! - 1);
}

function sameWidths(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => Math.abs((a[key] ?? 0) - (b[key] ?? -1)) < 1);
}

/**
 * Each column's widest value as the larger of what was held and what was just
 * measured. A value wrapped in a shared track reads a little narrower than on
 * one line, so a measure that could fall back would flip a column between
 * short and shared on every pass; one that only grows settles on the value's
 * own width.
 */
export function widerOf(
  held: Readonly<Record<string, number>>,
  measured: Readonly<Record<string, number>>,
): Record<string, number> {
  const out: Record<string, number> = { ...held };
  for (const [key, width] of Object.entries(measured)) out[key] = Math.max(out[key] ?? 0, width);
  return out;
}

/**
 * The flexible columns drawn at what they hold: those measured no wider than
 * `SHORT_COLUMN_PX`, never the widest, which keeps its share so the grid
 * fills its box. Nothing measured, nothing is short.
 */
export function shortColumns<T>(
  visible: readonly Pick<DataGridColumn<T>, 'key' | 'width' | 'shrink' | 'icon' | 'action'>[],
  widest: Readonly<Record<string, number>>,
): Set<string> {
  const all = visible.filter((c) => flexible(c as DataGridColumn<T>));
  const measured = all.filter((c) => (widest[c.key] ?? 0) > 0);
  if (measured.length === 0) return new Set();
  // A column nothing in could be measured may be the long one, and keeps its
  // share; otherwise the widest measured column keeps it.
  const keeper =
    measured.length < all.length ? null : measured.reduce((a, b) => (widest[b.key]! > widest[a.key]! ? b : a));
  return new Set(measured.filter((c) => c !== keeper && widest[c.key]! <= SHORT_COLUMN_PX).map((c) => c.key));
}

/**
 * Whether a content-sized column has been squeezed: see [squeezedCells]. Read
 * off the grid's head and the first screen of its rows.
 */
export function squeezed<T>(
  wrap: HTMLElement,
  visible: readonly DataGridColumn<T>[],
  leading = 0,
): 'values' | 'heads' | null {
  const head = wrap.querySelector(':scope > .crewlet-data-grid__head');
  if (!head) return null;
  const rows = [...wrap.querySelectorAll(':scope > .crewlet-data-grid__body .crewlet-data-grid__row')];
  return squeezedCells(
    wrap.clientWidth,
    [...head.children],
    rows,
    (row) => [...row.querySelectorAll(':scope > .crewlet-data-grid__cell')],
    visible,
    leading,
  );
}

/**
 * A list as columns. The head, bands and rows are `subgrid` passthroughs of
 * one track list, and the grid makes no scrollport (`overflow: clip`) so its
 * head sticks to the page's scroller (`--crewlet-data-grid-sticky-top`).
 */

/**
 * `rows` in a new array, ordered as the grid orders them for `sort` (an absent
 * `sortValue` last), for a host that sorts before it slices a page. Unsorted,
 * a copy in the given order.
 */
export function sortGridRows<T>(
  rows: readonly T[],
  columns: readonly Pick<DataGridColumn<T>, 'key' | 'sortValue'>[],
  sort: { key: string; desc: boolean } | null | undefined,
): T[] {
  const get = sort ? columns.find((column) => column.key === sort.key)?.sortValue : undefined;
  // A COPY, always: sorting the caller's array would mutate its state.
  return get && sort ? sortByValue(rows, get, sort.desc) : [...rows];
}

export function DataGrid<T>({
  rows,
  bands,
  columns,
  rowKey,
  onRowActivate,
  rowHref,
  isSelected,
  isPointed,
  onRowPoint,
  selection,
  isFailed,
  rowTone,
  expansion,
  rowAccessory,
  reorder,
  ordinal = false,
  summaryRows,
  density = 'default',
  loading = false,
  loadingRows = LOADING_ROWS,
  sort: sortRaw = '',
  defaultSort = '',
  onSortChange,
  serverSorted = false,
  cols: colsRaw = '',
  onColsChange,
  empty,
  footer,
  onLoadMore,
  loadingMore,
  loadedNote,
  phoneRows = 'labelled',
  flush = false,
  handleRef,
  onPointerDown,
  labels,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  className,
}: DataGridProps<T>) {
  const text: DataGridLabels = { ...LABELS, ...labels };
  // A HAND-ORDERED LIST IS DRAWN IN ITS OWN ORDER: a sort over it would move
  // the rows a reader just put in place.
  const ordered = reorder !== undefined && !bands;
  // THE SORT IN FORCE: the reader's, else the default the rows arrive in.
  const sort = ordered ? null : parseGridSort(sortRaw || defaultSort);
  const body = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState(-1);
  const gridId = useId();

  const shownColumns = useMemo(() => {
    const asked = colsRaw
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    if (asked.length === 0) return columns.filter((c) => !c.optional);
    // The reader's order among the chosen columns; action columns are no
    // choice ([columnChoicesOf]) and are drawn after the set, whatever it names.
    const byKey = new Map(columns.filter((c) => !c.action).map((c) => [c.key, c]));
    const picked = asked.map((key) => byKey.get(key)).filter((c): c is DataGridColumn<T> => !!c);
    if (picked.length === 0) return columns.filter((c) => !c.optional);
    // THE SAME ACTION COLUMNS the default set draws, so choosing columns
    // neither takes one away nor brings in one the default leaves out.
    return [...picked, ...columns.filter((c) => c.action && !c.optional)];
  }, [columns, colsRaw]);

  // STATE, NOT A REF: a grid showing its empty state renders no wrap to
  // measure, and the observer has to attach when the rows arrive.
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);
  const phone = useMediaMatch(`(width < ${breakpoint.phone})`);
  const shownKeys = shownColumns.map((c) => c.key).join(',');
  const [fit, setFit] = useState<GridFit>(NO_FIT);
  // Card rows on a phone, and wherever the grid cannot hold its columns once
  // every give-way column has gone (`fitGridColumns`); a stacked grid gives
  // back what it dropped.
  const stacked = phone || (fit.set === shownKeys && Boolean(fit.stacked));
  const dropped = !stacked && fit.set === shownKeys ? fit.dropped : NO_DROPS;
  const visibleColumns = useMemo(
    () => (dropped.length === 0 ? shownColumns : shownColumns.filter((c) => !dropped.includes(c.key))),
    [shownColumns, dropped],
  );
  const sortRows = useCallback(
    (input: T[]): T[] => (!sort || serverSorted ? input : sortGridRows(input, columns, sort)),
    [columns, sort, serverSorted],
  );

  // THE HAND ORDER, with a drag's preview while one is held. The keys are
  // joined so a caller's fresh array of the same rows is the same order.
  const keyList = ordered ? (rows ?? []).map(rowKey) : NO_KEYS;
  const keyText = keyList.join('\u0000');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the joined keys are the identity
  const reorderKeys = useMemo(() => keyList, [keyText]);
  const onMove = reorder?.onMove;
  const onReorder = useCallback(
    (next: string[]) => {
      const move = movedKey(reorderKeys, next);
      if (move) onMove?.(move.key, move.before);
    },
    [reorderKeys, onMove],
  );
  const reorderBy = useReorder({
    keys: reorderKeys,
    onReorder,
    nameOf: (key) => {
      const row = (rows ?? []).find((r) => rowKey(r) === key);
      return row !== undefined && reorder ? reorder.rowName(row) : key;
    },
    labels: reorder?.labels,
  });

  // EVERY ROW IN THE ORDER IT DRAWS, sub-bands included: the list the cursor
  // walks, so a row drawn and missed here is one the cursor steps over.
  const flat = useMemo(() => {
    if (ordered) {
      const byKey = new Map((rows ?? []).map((row) => [rowKey(row), row]));
      return reorderBy.order.map((key) => byKey.get(key)).filter((row): row is T => row !== undefined);
    }
    const walk = (band: DataGridBand<T>): T[] => (band.bands ? band.bands.flatMap(walk) : sortRows(band.rows));
    if (bands) return bands.flatMap(walk);
    return sortRows(rows ?? []);
  }, [ordered, reorderBy.order, bands, rows, rowKey, sortRows]);

  // THE SELECTION. The anchor is the row whose box was pressed last, by key, so
  // a Shift-press after a re-sort still ranges from the row the reader means.
  const anchor = useRef<string | null>(null);
  const pickable = useMemo(
    () => (selection ? flat.filter((row) => selection.isSelectable?.(row) ?? true) : []),
    [flat, selection],
  );
  const pickedCount = selection ? pickable.filter((row) => selection.selected.has(rowKey(row))).length : 0;
  const allPicked = pickable.length > 0 && pickedCount === pickable.length;

  const pick = (row: T, on: boolean, range: boolean): void => {
    if (!selection) return;
    const key = rowKey(row);
    const next = new Set(selection.selected);
    const to = flat.findIndex((r) => rowKey(r) === key);
    const from = range && anchor.current !== null ? flat.findIndex((r) => rowKey(r) === anchor.current) : -1;
    // A RANGE IS SET TO THE STATE OF THE BOX PRESSED, never toggled row by
    // row: a range across picked and clear rows comes out all one way.
    const span = from >= 0 && to >= 0 ? flat.slice(Math.min(from, to), Math.max(from, to) + 1) : [row];
    for (const r of span) {
      if (selection.isSelectable?.(r) === false) continue;
      if (on) next.add(rowKey(r));
      else next.delete(rowKey(r));
    }
    anchor.current = key;
    selection.onChange(next);
  };

  // THE HEAD'S BOX acts on the rows DRAWN, and leaves alone the picks the host
  // keeps for rows it is not drawing (another page, a filter since applied).
  const pickAll = (): void => {
    if (!selection) return;
    const next = new Set(selection.selected);
    for (const row of pickable) {
      if (allPicked) next.delete(rowKey(row));
      else next.add(rowKey(row));
    }
    anchor.current = null;
    selection.onChange(next);
  };

  // The position each row is drawn at, for the `#` column.
  const position = useMemo(() => new Map(flat.map((row, at) => [rowKey(row), at + 1])), [flat, rowKey]);

  const leadingColumns: DataGridColumn<T>[] = [];
  if (selection) {
    leadingColumns.push({
      key: SELECT_COLUMN,
      header: (
        <Checkbox
          hideLabel
          label={text.selectAll}
          checked={allPicked}
          indeterminate={pickedCount > 0 && !allPicked}
          disabled={pickable.length === 0}
          onChange={pickAll}
        />
      ),
      cell: (row) => (
        // ABOVE THE ROW'S LINK, so the press lands on the box.
        <span className="crewlet-data-grid__select" data-above-row>
          <Checkbox
            hideLabel
            label={selection.rowLabel(row)}
            checked={selection.selected.has(rowKey(row))}
            disabled={selection.isSelectable?.(row) === false}
            onChange={(event) =>
              pick(row, event.target.checked, (event.nativeEvent as Partial<MouseEvent>).shiftKey === true)
            }
          />
        </span>
      ),
      action: true,
      phoneLead: true,
      width: DATA_GRID_ICON_TRACK,
    });
  }
  if (ordered && reorder) {
    leadingColumns.push({
      key: REORDER_COLUMN,
      // THE HANDLES' INSTRUCTION, which every handle is described by, held in
      // their column's head: the table owns rows and cells and nothing else.
      header: <VisuallyHidden id={reorderBy.hintId}>{reorderBy.hint}</VisuallyHidden>,
      cell: (row) => {
        const key = rowKey(row);
        const { 'aria-label': name, ...handle } = reorderBy.handleProps(key);
        const fixed = reorder.canMove?.(row) === false || reorder.pendingKey === key;
        return (
          <IconButton
            size="sm"
            variant="ghost"
            className="crewlet-data-grid__handle"
            label={name}
            icon={<GripVerticalGlyph size="md" />}
            {...(fixed ? { disabled: true } : handle)}
          />
        );
      },
      action: true,
      phoneLead: true,
      width: DATA_GRID_ICON_TRACK,
    });
  }
  if (ordinal) {
    leadingColumns.push({
      key: ORDINAL_COLUMN,
      header: text.ordinal,
      align: 'right',
      shrink: true,
      cell: (row) => position.get(rowKey(row)) ?? null,
    });
  }
  if (expansion) {
    leadingColumns.push({
      key: EXPAND_COLUMN,
      header: '',
      cell: (row) => {
        if (expansion.canExpand?.(row) === false) return null;
        const open = expansion.isExpanded(row);
        return (
          <span className="crewlet-data-grid__expander" data-open={open ? '' : undefined}>
            <IconButton
              size="sm"
              variant="ghost"
              label={expansion.label(row, open)}
              icon={<ChevronRightGlyph />}
              aria-expanded={open}
              aria-controls={open ? detailId(row) : undefined}
              onClick={() => expansion.onToggle(row)}
            />
          </span>
        );
      },
      action: true,
      phoneLead: true,
      width: DATA_GRID_ICON_TRACK,
    });
  }
  // WHAT IS DRAWN: the grid's own columns, then the columns that fit. The fit
  // and the column set never see the grid's own; they never give way.
  const drawnColumns = leadingColumns.length > 0 ? [...leadingColumns, ...visibleColumns] : visibleColumns;
  // How many drawn columns come before the caller's: the squeeze check reads
  // the caller's columns at their drawn positions.
  const leading = leadingColumns.length;

  // A resize the grid reports is a new width, which re-runs the fit. Without
  // the observer the grid keeps the fit of its first width. How many times
  // the width has changed orders a drop after a retry (`fitGridColumns`).
  const [boxWidth, setBoxWidth] = useState(0);
  const resizes = useRef({ width: -1, count: 0 });
  useLayoutEffect(() => {
    if (!wrap || typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(() => {
      const width = wrap.clientWidth;
      if (width !== resizes.current.width) resizes.current = { width, count: resizes.current.count + 1 };
      setBoxWidth(width);
    });
    watch.observe(wrap);
    return () => watch.disconnect();
  }, [wrap]);
  const [widest, setWidest] = useState<Readonly<Record<string, number>>>(NO_WIDTHS);
  // A RENDER BY THE CALLER, as against one of the grid's own: only the caller
  // changes what the cells hold.
  const given = useMemo(() => ({ rows, bands, columns, summaryRows }), [rows, bands, columns, summaryRows]);
  const passed = useRef<{ given: typeof given; widest: Readonly<Record<string, number>> } | null>(null);
  // What each drawn column needed when the fit last dropped one; set while
  // anything is dropped. A caller's render after which one needs less is room.
  const needed = useRef<Readonly<Record<string, number>> | null>(null);
  const roomier = useRef(false);

  // AFTER WHATEVER CAN CHANGE WHAT FITS: the rows (`flat`), the sort, the
  // columns, the width. Each decision is one compare, and a pass that changes
  // nothing returns null, so the chain ends.
  useLayoutEffect(() => {
    const el = wrap;
    if (!el || phone) return;
    const last = passed.current;
    const byCaller = last !== null && last.given !== given;
    // THE WIDEST VALUE OF EACH FLEXIBLE COLUMN, measured after layout. It only
    // grows while a column's values stay, so the tracks it decides cannot flip
    // it back. It is read afresh for a column a caller's render changed and
    // for one that has just come back, whose held value may be out of date.
    const raw = widestValues(el, visibleColumns, leading);
    passed.current = { given, widest: raw };
    const fresh = visibleColumns
      .map((column) => column.key)
      .filter((key) =>
        last === null
          ? false
          : byCaller && last.widest[key] !== undefined
            ? Math.abs((raw[key] ?? 0) - last.widest[key]!) >= 1
            : last.widest[key] === undefined && widest[key] !== undefined,
      );
    const held = fresh.length > 0 ? Object.fromEntries(Object.entries(widest).filter(([key]) => !fresh.includes(key))) : widest;
    const measured = widerOf(held, raw);
    // ROOM FROM THE VALUES: a drawn column that needs less than when the fit
    // dropped one. Read only on a caller's render while a column is dropped,
    // so a resize or the grid's own pass reads no more than it did.
    if (byCaller && needed.current !== null) {
      const now = columnNeeds(el, visibleColumns, leading);
      if (needsLess(needed.current, now)) roomier.current = true;
      needed.current = Object.fromEntries(
        Object.entries(needed.current).map(([key, was]) => [key, Math.min(was, now[key] ?? was)]),
      );
    }
    if (!sameWidths(measured, widest)) {
      // The tracks change with it, so the fit waits for the layout they draw.
      setWidest(measured);
      return;
    }
    const retry = roomier.current;
    roomier.current = false;
    const current = fit.set === shownKeys ? fit : { ...NO_FIT, set: shownKeys };
    // A STACKED GRID HAS NO COLUMNS TO MEASURE; only its width is read, to
    // try columns again when it grows past the width it stacked at.
    const overrun = !current.stacked && overrunning(el, el.querySelector(':scope > .crewlet-data-grid__head'));
    const squeeze = current.stacked ? null : squeezed(el, visibleColumns, leading);
    const next = fitGridColumns({
      fit: current,
      width: el.clientWidth,
      overflows: overrun || squeeze !== null,
      stack: overrun || squeeze === 'values',
      visible: visibleColumns,
      retry,
      resizes: resizes.current.count,
    });
    if (next === null) return;
    // WHAT THE DRAWN COLUMNS NEEDED where one had to drop, read off the layout
    // that overran; nothing once every column is back.
    if (next.dropped.length > current.dropped.length) needed.current = columnNeeds(el, visibleColumns, leading);
    else if (next.dropped.length === 0) needed.current = null;
    setFit(next);
  }, [wrap, phone, fit, shownKeys, visibleColumns, leading, flat, boxWidth, widest, given]);

  useImperativeHandle(
    handleRef,
    () => ({
      step: (by: number) =>
        setCursor((at) => {
          const next = Math.max(0, Math.min(flat.length - 1, at + by));
          body.current?.querySelector<HTMLElement>(`[data-row-index="${next}"]`)?.scrollIntoView({ block: 'nearest' });
          return next;
        }),
      // Enter runs the row's handler, else follows its link as a click with
      // the same modifier keys would.
      activate: (event) => {
        const row = flat[cursor];
        if (row === undefined) return false;
        if (onRowActivate) {
          onRowActivate(row, event);
          return true;
        }
        const link = body.current?.querySelector<HTMLAnchorElement>(
          `[data-row-index="${cursor}"] > .crewlet-data-grid__cell > a.crewlet-data-grid__row-link`,
        );
        if (!link) return false;
        link.dispatchEvent(
          new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            metaKey: event.metaKey,
            ctrlKey: event.ctrlKey,
            shiftKey: event.shiftKey,
            altKey: event.altKey,
          }),
        );
        return true;
      },
      rowCount: () => flat.length,
    }),
    [flat, cursor, onRowActivate],
  );

  function headerClick(column: DataGridColumn<T>): void {
    if (!sortsBy(column) || !onSortChange) return;
    onSortChange(nextGridSort(column.key, sortRaw, defaultSort));
  }

  const short = shortColumns(visibleColumns, widest);
  const tracks = drawnColumns.map((c) =>
    tableTrack({ ...c, width: c.width ?? (c.icon ? DATA_GRID_ICON_TRACK : undefined), short: short.has(c.key) }),
  );
  // THE TABLE FILLS ITS FRAME. Where no track takes a share of the room (its
  // flexible columns gave way, or it had none), an empty track takes it, so
  // the head and the rows still reach the frame's far edge. It stands before
  // the row's own controls, which keep the row's end.
  const fill = tracks.some(sharesRoom) ? -1 : trailingFrom(drawnColumns);
  const template = (fill < 0 ? tracks : [...tracks.slice(0, fill), FILL_TRACK, ...tracks.slice(fill)]).join(' ');
  // The first column after the fill skips its track (a grid line, from 1).
  const afterFill = fill >= 0 && fill < drawnColumns.length ? drawnColumns[fill]!.key : undefined;
  const gridStyle = {
    gridTemplateColumns: template,
    ...(afterFill === undefined ? {} : { '--crewlet-data-grid-after-fill': fill + 2 }),
  } as CSSProperties;

  // A GROUPED ANSWER WITH NO ROWS ON THIS PAGE IS NOT AN EMPTY ANSWER: a band
  // still says how many are in it. The empty state is for nothing to draw, and
  // a grid still loading has not said it has nothing.
  const placeholders = loading && flat.length === 0 && !bands?.length;
  if (flat.length === 0 && !bands?.length && !summaryRows?.length && empty && !placeholders) {
    return (
      <div className={cx('crewlet-data-grid', className)} data-flush={flush || undefined}>
        <EmptyState
          size={empty.size ?? 'compact'}
          icon={empty.icon}
          title={empty.title}
          description={empty.hint}
          action={empty.action}
        />
      </div>
    );
  }

  /** The id of the row a chevron opens, which the chevron says it controls. */
  function detailId(row: T): string {
    return `${gridId}-detail-${rowKey(row)}`;
  }

  /**
   * A full-width row under a record: its accessory line, or its open detail.
   * It starts on the first of the caller's columns, past the grid's own, so
   * its words stand on the line the row's first value does.
   */
  function subRow(kind: 'accessory' | 'detail', id: string, content: ReactNode, tone: DataGridRowTone | undefined) {
    return (
      <div
        key={id}
        id={id}
        role="row"
        className={cx('crewlet-data-grid__subrow', `crewlet-data-grid__subrow--${kind}`)}
        data-tone={tone}
      >
        <div
          role="cell"
          aria-colspan={drawnColumns.length}
          className="crewlet-data-grid__subrow-cell"
          data-first={leading === 0 || undefined}
          style={{ gridColumn: `${leading + 1} / -1` }}
        >
          {content}
        </div>
      </div>
    );
  }

  /** One cell: its column's edge and shape, its overflow rule, and its name for the phone's card. */
  function renderCell(column: DataGridColumn<T>, value: ReactNode, first: ReactNode, title: string | undefined) {
    const align = alignOf(column);
    return (
      <span
        key={column.key}
        role="cell"
        className={cx(
          'crewlet-data-grid__cell',
          align !== 'left' && `crewlet-data-grid__cell--${align}`,
          column.icon && 'crewlet-data-grid__cell--icon',
          column.shrink && 'crewlet-data-grid__cell--shrink',
          column.action && 'crewlet-data-grid__cell--action',
          column.overflow === 'wrap' && 'crewlet-data-grid__cell--wrap',
          column.key === afterFill && 'crewlet-data-grid__after-fill',
        )}
        title={title}
        data-lead={column.phoneLead || undefined}
        data-phone-omit={column.phoneOmit || undefined}
        // The column's name for the phone's card, where the head is gone. An
        // empty cell has no child nodes, so the card drops its line (`:empty`).
        data-label={column.action ? undefined : headerWord(column) || column.label || undefined}
      >
        {first}
        {column.overflow === 'truncate' && value !== null && value !== undefined && value !== false ? (
          // A CUT VALUE IS STILL READ WHOLE: its words on hover while it is cut.
          <span className="crewlet-data-grid__truncate" onMouseEnter={title === undefined ? titleWhenCut : undefined}>
            {value}
          </span>
        ) : (
          value
        )}
      </span>
    );
  }

  let index = -1;
  function renderRow(row: T): ReactNode {
    index += 1;
    const at = index;
    const key = rowKey(row);
    const link = rowHref?.(row);
    const marked = Boolean(isSelected?.(row));
    const picked = Boolean(selection?.selected.has(key));
    const tone = rowTone?.(row) ?? (isFailed?.(row) ? 'danger' : undefined);
    const rowId = `${gridId}-row-${at}`;
    const accessory = rowAccessory?.(row);
    const hasAccessory = accessory !== null && accessory !== undefined && accessory !== false;
    const open = Boolean(expansion?.isExpanded(row) && expansion.canExpand?.(row) !== false);
    const pending = ordered && reorder?.pendingKey === key;
    // The row's way in is an overlay stretched over the row (a link, else a
    // button), so the cells' own links are not nested in it. Named by the row
    // (`aria-labelledby`) so its words are not read twice.
    const described = hasAccessory ? `${rowId}-accessory` : undefined;
    const overlay =
      link !== undefined ? (
        // eslint-disable-next-line jsx-a11y/anchor-has-content
        <a
          className="crewlet-data-grid__row-link"
          href={link}
          aria-labelledby={rowId}
          aria-describedby={described}
          aria-current={marked ? 'true' : undefined}
          onClick={(e) => onRowActivate?.(row, e)}
          {...rowLinkTitle}
        />
      ) : onRowActivate ? (
        <button
          type="button"
          className="crewlet-data-grid__row-link"
          aria-labelledby={rowId}
          aria-describedby={described}
          aria-current={marked ? 'true' : undefined}
          onClick={(e) => onRowActivate(row, e)}
          {...rowLinkTitle}
        />
      ) : null;
    const inner = drawnColumns.map((column, i) =>
      renderCell(column, column.cell(row), i === 0 ? overlay : null, column.title?.(row)),
    );
    const item = ordered ? reorderBy.itemProps(key) : undefined;
    return (
      <Fragment key={key}>
        <div
          {...item}
          id={rowId}
          role="row"
          className={cx(
            'crewlet-data-grid__row',
            marked && 'crewlet-data-grid__row--selected',
            !marked && isPointed?.(row) && 'crewlet-data-grid__row--pointed',
            picked && 'crewlet-data-grid__row--picked',
            tone === 'danger' && 'crewlet-data-grid__row--failed',
            cursor === at && 'crewlet-data-grid__row--cursor',
          )}
          data-row-index={at}
          data-tone={tone}
          // THE ROW AND ITS LINES READ AS ONE RECORD: no rule between them.
          data-continued={hasAccessory || open || undefined}
          data-pending={pending || undefined}
          aria-busy={pending || undefined}
          aria-current={overlay === null && marked ? 'true' : undefined}
          onPointerEnter={onRowPoint ? () => onRowPoint(row) : undefined}
          onPointerLeave={onRowPoint ? () => onRowPoint(null) : undefined}
        >
          {inner}
        </div>
        {hasAccessory && subRow('accessory', `${rowId}-accessory`, accessory, tone)}
        {open && expansion && subRow('detail', detailId(row), expansion.render(row), tone)}
      </Fragment>
    );
  }

  /** A row that is not a record, on the grid's tracks: see [DataGridSummaryRow]. */
  function renderSummary(summary: DataGridSummaryRow): ReactNode {
    const first = visibleColumns[0]?.key;
    return (
      <div
        key={`summary-${summary.key}`}
        id={summary.id}
        role="row"
        tabIndex={summary.id === undefined ? undefined : -1}
        aria-current={summary.selected ? 'true' : undefined}
        className={cx(
          'crewlet-data-grid__row',
          'crewlet-data-grid__row--summary',
          summary.selected && 'crewlet-data-grid__row--selected',
        )}
        data-position={summary.position ?? 'bottom'}
      >
        {drawnColumns.map((column, i) => {
          if (i < leading) return renderCell(column, null, null, undefined);
          const own = summary.cells[column.key];
          const value = own === undefined && column.key === first ? summary.label : own;
          return renderCell(column, value ?? null, null, undefined);
        })}
      </div>
    );
  }

  function renderBand(band: DataGridBand<T>, depth = 0): ReactNode {
    // THE LOADED COUNT IS THIS BAND'S OWN ROWS, its sub-bands' included.
    const loaded = bandRows(band).length;
    return (
      // A BAND IS ROWS OF THE TABLE: its head and its foot are rows of one
      // cell each across every column, and its own box is layout alone.
      <div key={band.key} className="crewlet-data-grid__band" role="none">
        <div
          className="crewlet-data-grid__band-head"
          role="row"
          // Its level of grouping, so it sticks under the heads of the bands it is in.
          style={depth ? ({ '--crewlet-data-grid-band-depth': depth } as CSSProperties) : undefined}
        >
          <span className="crewlet-data-grid__band-cell" role="rowheader" aria-colspan={drawnColumns.length}>
            {band.mark}
            <span className="crewlet-data-grid__truncate" onMouseEnter={titleWhenCut}>
              {band.label}
            </span>
            {/* THE SOURCE'S COUNT AND THE LOADED COUNT, apart: 12 over 12 of
                300 is the number a person plans against. */}
            <span className="crewlet-data-grid__band-count">
              {band.total != null && band.total !== loaded ? `${loaded} of ${band.total}` : loaded}
            </span>
          </span>
        </div>
        {band.bands ? band.bands.map((sub) => renderBand(sub, depth + 1)) : sortRows(band.rows).map(renderRow)}
        {band.footer && (
          <div className="crewlet-data-grid__band-foot" role="row">
            <span className="crewlet-data-grid__band-cell" role="cell" aria-colspan={drawnColumns.length}>
              {band.footer}
            </span>
          </div>
        )}
      </div>
    );
  }

  /** A row the rows have not reached yet: the head's tracks, a line in each cell. */
  function renderPlaceholder(at: number): ReactNode {
    return (
      <div
        key={`loading-${at}`}
        role="row"
        aria-hidden="true"
        className="crewlet-data-grid__row crewlet-data-grid__row--loading"
      >
        {drawnColumns.map((column) =>
          renderCell(
            column,
            column.action || column.icon ? null : <Skeleton variant="text" rows={1} />,
            null,
            undefined,
          ),
        )}
      </div>
    );
  }

  const top = summaryRows?.filter((s) => s.position === 'top') ?? [];
  const bottom = summaryRows?.filter((s) => s.position !== 'top') ?? [];

  return (
    <div
      ref={setWrap}
      role="table"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledby}
      aria-busy={loading || undefined}
      className={cx('crewlet-data-grid', className)}
      data-phone-rows={phoneRows === 'compact' ? 'compact' : undefined}
      data-stacked={stacked || undefined}
      data-flush={flush || undefined}
      data-density={density === 'default' ? undefined : density}
      style={gridStyle}
      onPointerDown={onPointerDown}
    >
      <div className="crewlet-data-grid__head" role="row">
        {drawnColumns.map((column) => (
          <GridHeadCell
            key={column.key}
            column={column}
            sort={sort}
            sortable={!ordered && sortsBy(column) && onSortChange !== undefined}
            onSort={() => headerClick(column)}
            actionsLabel={text.actions}
            className={column.key === afterFill ? 'crewlet-data-grid__after-fill' : undefined}
          />
        ))}
      </div>

      <div
        className="crewlet-data-grid__body"
        role="rowgroup"
        ref={body}
        {...(ordered ? reorderBy.containerProps : undefined)}
      >
        {top.map(renderSummary)}
        {placeholders
          ? Array.from({ length: Math.max(1, loadingRows) }, (_, at) => renderPlaceholder(at))
          : ordered
            ? flat.map(renderRow)
            : bands
              ? bands.map((band) => renderBand(band))
              : sortRows(rows ?? []).map(renderRow)}
        {bottom.map(renderSummary)}
      </div>

      <GridFoot
        columns={drawnColumns.length}
        footer={footer}
        dropped={droppedNames(shownColumns, dropped, text.and)}
        loadedNote={loadedNote}
        onLoadMore={onLoadMore}
        loadingMore={loadingMore}
        onReset={colsRaw && onColsChange ? () => onColsChange('') : undefined}
        labels={text}
      />
    </div>
  );
}
