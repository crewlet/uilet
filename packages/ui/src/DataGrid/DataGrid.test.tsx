/**
 * DataGrid: one track list on the grid, a row link that never holds a cell's
 * link, heads that are buttons only where they sort, columns that give way in
 * order, bands for a grouped answer, and a cursor an application drives.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRef, useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  ChooserList,
  ColumnChooser,
  DATA_GRID_ICON_TRACK,
  DataGrid,
  columnChoicesOf,
  fitGridColumns,
  nextGridSort,
  parseGridSort,
  type DataGridColumn,
  type DataGridHandle,
} from './index.js';
import { GRID_REFIT_MARGIN_PX, needsLess, shortColumns, squeezed, widerOf } from './DataGrid.js';
import { tableTrack } from '../utils/tableTrack.js';
import { installSheets, px } from '../../../../apps/ui-tests/src/cascade.js';

afterEach(cleanup);

interface Row {
  id: string;
  name: string;
  seat?: string;
  tokens?: number;
}

const ROWS: Row[] = [
  { id: 'a', name: 'Bravo', seat: 'ada', tokens: 30 },
  { id: 'b', name: 'Alpha', tokens: 10 },
  { id: 'c', name: 'Charlie', seat: 'grace' },
];

const COLUMNS: DataGridColumn<Row>[] = [
  { key: 'name', header: 'Name', cell: (r) => r.name, sortValue: (r) => r.name, floor: '8rem' },
  {
    key: 'seat',
    header: 'Seat',
    shrink: true,
    cell: (r) => (r.seat ? <a href={`#/seats/${r.seat}`}>{r.seat}</a> : null),
  },
  { key: 'tokens', header: 'Tokens', align: 'right', cell: (r) => r.tokens ?? '', sortValue: (r) => r.tokens },
  { key: 'mark', header: '', label: 'Kind', cell: () => <svg /> },
  { key: 'go', header: '', action: true, cell: (r) => <button type="button">Open {r.name}</button> },
];

const sheet = () =>
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'DataGrid.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const names = () => [...document.querySelectorAll('.crewlet-data-grid__row')].map((row) => row.textContent);

describe('the row link', () => {
  test('is an overlay, so a row never holds a link inside a link, and it is named by its row', () => {
    const { container } = render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} rowHref={(r) => `#/x/${r.id}`} />);
    expect(container.querySelector('a a')).toBeNull();
    const row = container.querySelector('.crewlet-data-grid__row')!;
    const link = row.querySelector('.crewlet-data-grid__row-link')!;
    expect(link.getAttribute('href')).toBe('#/x/a');
    expect(link.getAttribute('aria-labelledby')).toBe(row.id);
    expect(row.querySelector('a[href="#/seats/ada"]')).not.toBeNull();
  });

  test('is a button where the row acts and has no address, and nothing where it does neither', () => {
    const open = vi.fn();
    const { container, rerender } = render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} onRowActivate={open} />);
    expect(container.querySelector('a.crewlet-data-grid__row-link')).toBeNull();
    const row = container.querySelector<HTMLElement>('.crewlet-data-grid__row')!;
    const overlay = row.querySelector<HTMLButtonElement>('button.crewlet-data-grid__row-link')!;
    expect(overlay.getAttribute('aria-labelledby')).toBe(row.id);
    fireEvent.click(overlay);
    expect(open).toHaveBeenCalledWith(ROWS[0], expect.anything());
    // A control inside the row is that control's own.
    fireEvent.click(within(row).getByRole('button', { name: 'Open Bravo' }));
    expect(open).toHaveBeenCalledTimes(1);
    rerender(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} />);
    expect(container.querySelector('.crewlet-data-grid__row-link')).toBeNull();
  });

  test('is a table of rows and cells with its column heads, named by its caller', () => {
    render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} aria-label="Tasks" />);
    const table = screen.getByRole('table', { name: 'Tasks' });
    expect(within(table).getAllByRole('row')).toHaveLength(4);
    expect(within(table).getAllByRole('columnheader')).toHaveLength(5);
    expect(within(within(table).getAllByRole('row')[1]!).getAllByRole('cell')).toHaveLength(5);
  });

  test('marks the selected row and says so', () => {
    const { container } = render(
      <DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} rowHref={(r) => `#/x/${r.id}`} isSelected={(r) => r.id === 'b'} />,
    );
    const rows = [...container.querySelectorAll('.crewlet-data-grid__row')];
    expect(rows.map((r) => r.classList.contains('crewlet-data-grid__row--selected'))).toEqual([false, true, false]);
    expect(rows[1]!.querySelector('.crewlet-data-grid__row-link')!.getAttribute('aria-current')).toBe('true');
  });
});

describe('the columns', () => {
  test('are declared once, on the grid, with shrink columns capped and a floor kept', () => {
    const { container } = render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} />);
    const grid = container.querySelector<HTMLElement>('.crewlet-data-grid')!;
    expect(grid.style.gridTemplateColumns).toBe(
      'minmax(8rem, 1fr) fit-content(20%) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    );
    expect(container.querySelector<HTMLElement>('.crewlet-data-grid__row')!.getAttribute('style')).toBeNull();
    expect(sheet()).toMatch(/\.crewlet-data-grid__row \{[^}]*grid-template-columns: subgrid;/);
  });

  test('end in an empty track that takes the room where no column shares it, so the table fills its frame', () => {
    const fixed: DataGridColumn<Row>[] = [
      { key: 'name', header: 'Name', width: 'minmax(10rem, 18rem)', cell: (r) => r.name },
      { key: 'seat', header: 'Seat', shrink: true, cell: (r) => r.seat ?? '' },
      { key: 'tokens', header: 'Tokens', width: 'max-content', cell: (r) => r.tokens ?? '' },
    ];
    const { container, rerender } = render(<DataGrid rows={ROWS} columns={fixed} rowKey={(r) => r.id} />);
    const grid = container.querySelector<HTMLElement>('.crewlet-data-grid')!;
    expect(grid.style.gridTemplateColumns).toBe('minmax(10rem, 18rem) fit-content(20%) max-content minmax(0, 1fr)');
    // Its cells stay on the columns' tracks, and the head and rows span the fill.
    expect(grid.querySelector('.crewlet-data-grid__row')!.children).toHaveLength(3);
    // A column that shares the room needs no fill.
    rerender(<DataGrid rows={ROWS} columns={[...fixed, { key: 'note', header: 'Note', cell: () => '' }]} rowKey={(r) => r.id} />);
    expect(grid.style.gridTemplateColumns).toBe('minmax(10rem, 18rem) fit-content(20%) max-content minmax(0, 1fr)');
    rerender(<DataGrid rows={ROWS} columns={[...fixed, { key: 'note', header: 'Note', width: '2fr', cell: () => '' }]} rowKey={(r) => r.id} />);
    expect(grid.style.gridTemplateColumns).toBe('minmax(10rem, 18rem) fit-content(20%) max-content 2fr');
  });

  test("put the fill before the row's own controls, which skip it to keep the row's end", () => {
    const columns: DataGridColumn<Row>[] = [
      { key: 'name', header: 'Name', width: 'minmax(10rem, 18rem)', cell: (r) => r.name },
      { key: 'go', header: '', action: true, width: 'max-content', cell: (r) => <button type="button">Open {r.name}</button> },
    ];
    const { container } = render(<DataGrid rows={ROWS} columns={columns} rowKey={(r) => r.id} />);
    const grid = container.querySelector<HTMLElement>('.crewlet-data-grid')!;
    expect(grid.style.gridTemplateColumns).toBe('minmax(10rem, 18rem) minmax(0, 1fr) max-content');
    expect(grid.style.getPropertyValue('--crewlet-data-grid-after-fill')).toBe('3');
    const after = [...container.querySelectorAll('.crewlet-data-grid__after-fill')];
    expect(after).toHaveLength(1 + ROWS.length);
    expect(after.every((el) => el.matches('.crewlet-data-grid__th, .crewlet-data-grid__cell--action'))).toBe(true);
    expect(sheet().replace(/\s+/g, ' ')).toMatch(
      /\.crewlet-data-grid:not\(\[data-stacked\]\) \.crewlet-data-grid__after-fill \{ grid-column-start: var\(--crewlet-data-grid-after-fill, auto\); \}/,
    );
  });

  test('name each cell for the phone card where the column has a word, and leave an action cell unnamed', () => {
    const { container } = render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} />);
    const cells = [...container.querySelector('.crewlet-data-grid__row')!.children];
    expect(cells.map((c) => c.getAttribute('data-label'))).toEqual(['Name', 'Seat', 'Tokens', 'Kind', null]);
  });

  test('leave a cell with no value childless, so the card drops its line', () => {
    const { container } = render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} />);
    const seat = container.querySelectorAll('.crewlet-data-grid__row')[1]!.children[1]!;
    expect(seat.childNodes).toHaveLength(0);
    expect(sheet()).toMatch(/\.crewlet-data-grid__cell:empty \{\s*display: none;/);
  });

  test('draw the set asked for in the order asked, with the row actions after it, and offer the way back', () => {
    const onCols = vi.fn();
    const { container } = render(
      <DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} cols="tokens,name" onColsChange={onCols} />,
    );
    // THE ACTION COLUMN IS NO CHOICE: a set that does not name it still
    // draws it, last, so choosing what to read never takes away what a row
    // can be asked to do.
    expect([...container.querySelector('.crewlet-data-grid__row')!.children].map((c) => c.textContent)).toEqual([
      '30',
      'Bravo',
      'Open Bravo',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Show every column' }));
    expect(onCols).toHaveBeenCalledWith('');
  });
});

describe('the heads', () => {
  // A COLUMN HEADER WITH NO NAME is announced as an unnamed column before every
  // row's controls (axe `empty-table-header`). The action column draws no word
  // over its buttons and still says what it holds; a label of its own wins.
  test('name an action column without drawing a word over it', () => {
    const { container, rerender } = render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} />);
    const heads = screen.getAllByRole('columnheader');
    const actions = heads[heads.length - 1]!;
    expect(actions.textContent).toBe('Actions');
    expect(actions.querySelector('.crewlet-data-grid__truncate')).toBeNull();
    expect(actions.getAttribute('title')).toBeNull();
    for (const head of heads) expect(head.textContent?.trim(), 'every head is named').not.toBe('');
    rerender(
      <DataGrid
        rows={ROWS}
        columns={COLUMNS.map((c) => (c.action ? { ...c, label: 'Open' } : c))}
        rowKey={(r) => r.id}
        labels={{ actions: 'Row actions' }}
      />,
    );
    expect(container.querySelectorAll('[role="columnheader"]')[4]!.textContent).toBe('Open');
    // A HEAD WHOSE CONTENT IS A CONTROL is named by it alone: the select-all
    // box's head is not also called "Actions".
    rerender(
      <DataGrid
        rows={ROWS}
        columns={COLUMNS}
        rowKey={(r) => r.id}
        selection={{ selected: new Set(), onChange: () => {}, rowLabel: (r) => `Select ${r.name}` }}
      />,
    );
    const box = screen.getAllByRole('columnheader')[0]!;
    expect(box.textContent).not.toContain('Actions');
    expect(box.querySelector('input[type="checkbox"]')).not.toBeNull();
  });

  test('are buttons only where they sort, with the sort said on the column head', () => {
    render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} sort="-tokens" onSortChange={() => {}} />);
    const heads = screen.getAllByRole('columnheader');
    expect(heads.map((h) => h.querySelector('button') !== null)).toEqual([true, false, true, false, false]);
    expect(heads[2]!.getAttribute('aria-sort')).toBe('descending');
    expect(heads[0]!.getAttribute('aria-sort')).toBeNull();
    // A glyph head is named by its label; an action head is not.
    expect(heads[3]!.textContent).toBe('Kind');
    expect(heads[3]!.getAttribute('title')).toBe('Kind');
    // THE ACTION COLUMN'S HEAD IS READ, NOT SEEN: named, with no hover title.
    expect(heads[4]!.textContent).toBe('Actions');
    expect(heads[4]!.getAttribute('title')).toBeNull();
  });

  test('cycle the sort ascending, descending, then off', () => {
    const onSort = vi.fn();
    const { rerender } = render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} sort="" onSortChange={onSort} />);
    fireEvent.click(screen.getByRole('button', { name: 'Name' }));
    rerender(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} sort="name" onSortChange={onSort} />);
    fireEvent.click(screen.getByRole('button', { name: 'Name' }));
    rerender(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} sort="-name" onSortChange={onSort} />);
    fireEvent.click(screen.getByRole('button', { name: 'Name' }));
    expect(onSort.mock.calls.map((c) => c[0])).toEqual(['name', '-name', '']);
  });

  test('every sortable head carries an arrow, the sorted one naming its direction, and a plain head none', () => {
    const { container, rerender } = render(
      <DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} sort="-tokens" onSortChange={() => {}} />,
    );
    const marks = () =>
      screen.getAllByRole('columnheader').map((head) => head.querySelector('.crewlet-data-grid__sort-mark') !== null);
    expect(marks()).toEqual([true, false, true, false, false]);
    // Hidden from assistive technology, which hears `aria-sort`.
    for (const mark of container.querySelectorAll('.crewlet-data-grid__sort-mark')) {
      expect(mark.getAttribute('aria-hidden')).toBe('true');
    }
    // The button's name is the head's word alone.
    expect(screen.getByRole('button', { name: 'Tokens' })).toBeTruthy();
    // A head that cannot be pressed shows the order it is in, and stays inert.
    rerender(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} sort="-tokens" />);
    expect(marks()).toEqual([false, false, true, false, false]);
    expect(screen.queryByRole('button', { name: 'Tokens' })).toBeNull();
  });

  test('say the order in force on a head that cannot change it', () => {
    render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} defaultSort="-tokens" />);
    const heads = screen.getAllByRole('columnheader');
    expect(heads[2]!.getAttribute('aria-sort')).toBe('descending');
    expect(heads[0]!.getAttribute('aria-sort')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tokens' })).toBeNull();
  });

  test('draw the default sort on its head, and a press on it steps from there', () => {
    const onSort = vi.fn();
    render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} defaultSort="-tokens" onSortChange={onSort} />);
    expect(screen.getAllByRole('columnheader')[2]!.getAttribute('aria-sort')).toBe('descending');
    expect(names().map((n) => n?.slice(0, 5))).toEqual(['Bravo', 'Alpha', 'Charl']);
    fireEvent.click(screen.getByRole('button', { name: 'Tokens' }));
    expect(onSort).toHaveBeenLastCalledWith('tokens');
  });

  test('the cycle is ascending, descending, then the default, and never a press that changes nothing', () => {
    // No default: on, reversed, off.
    expect(nextGridSort('name', '')).toBe('name');
    expect(nextGridSort('name', 'name')).toBe('-name');
    expect(nextGridSort('name', '-name')).toBe('');
    expect(nextGridSort('seat', '-name')).toBe('seat');
    // A descending default: its own column turns ascending, and the step back
    // to descending IS the default, written as nothing.
    expect(nextGridSort('updated', '', '-updated')).toBe('updated');
    expect(nextGridSort('updated', 'updated', '-updated')).toBe('');
    expect(nextGridSort('updated', '-updated', '-updated')).toBe('updated');
    expect(nextGridSort('title', '', '-updated')).toBe('title');
    expect(nextGridSort('title', '-title', '-updated')).toBe('');
    // An ascending default: reversed, then back.
    expect(nextGridSort('name', '', 'name')).toBe('-name');
    expect(nextGridSort('name', '-name', 'name')).toBe('');
  });

  test('sort the rows by the column, an absent value last both ways, and leave a server order alone', () => {
    const { rerender } = render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} sort="tokens" onSortChange={() => {}} />);
    expect(names().map((n) => n?.slice(0, 5))).toEqual(['Alpha', 'Bravo', 'Charl']);
    rerender(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} sort="-tokens" onSortChange={() => {}} />);
    expect(names().map((n) => n?.slice(0, 5))).toEqual(['Bravo', 'Alpha', 'Charl']);
    rerender(
      <DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} sort="-tokens" serverSorted onSortChange={() => {}} />,
    );
    expect(names().map((n) => n?.slice(0, 5))).toEqual(['Bravo', 'Alpha', 'Charl']);
    expect(parseGridSort('-a')).toEqual({ key: 'a', desc: true });
    expect(parseGridSort('')).toBeNull();
  });
});

/* A head and its cells take one edge and one inset, whatever `align` says. */
describe('alignment', () => {
  interface Fact {
    id: string;
    name: string;
    age: number;
    kind: string;
  }
  const FACTS: Fact[] = [
    { id: 'a', name: 'Alpha', age: 53, kind: 'bug' },
    { id: 'b', name: 'Bravo', age: 12, kind: 'task' },
  ];
  const ALIGNED: DataGridColumn<Fact>[] = [
    { key: 'kind', header: '', label: 'Type', icon: true, cell: (r) => <svg aria-label={r.kind} /> },
    { key: 'name', header: 'Name', cell: (r) => r.name, sortValue: (r) => r.name },
    { key: 'age', header: 'Updated', align: 'right', cell: (r) => `${r.age}s ago`, sortValue: (r) => r.age },
    { key: 'mark', header: 'Mark', align: 'center', cell: () => '•' },
  ];

  test('a head and every cell of a column take the same edge', () => {
    const { container } = render(<DataGrid rows={FACTS} columns={ALIGNED} rowKey={(r) => r.id} onSortChange={() => {}} />);
    const heads = screen.getAllByRole('columnheader');
    const rows = [...container.querySelectorAll('.crewlet-data-grid__row')];
    const edge = (el: Element, part: 'th' | 'cell') =>
      (['right', 'center'] as const).find((a) => el.classList.contains(`crewlet-data-grid__${part}--${a}`)) ?? 'left';
    const expected = ['center', 'left', 'right', 'center'];
    expect(heads.map((h) => edge(h, 'th'))).toEqual(expected);
    for (const row of rows) {
      expect([...row.querySelectorAll(':scope > .crewlet-data-grid__cell')].map((c) => edge(c, 'cell'))).toEqual(expected);
    }
    // An icon column is a fixed track, named for assistive technology.
    expect((container.querySelector('.crewlet-data-grid') as HTMLElement).style.gridTemplateColumns.startsWith(DATA_GRID_ICON_TRACK)).toBe(true);
    expect(heads[0]!.textContent).toBe('Type');
    expect(heads[0]!.getAttribute('title')).toBe('Type');
  });

  test('the stylesheet gives a head and its cells one inset and one edge per align value', () => {
    const css = sheet();
    // ONE INSET: head and cell read the same two variables.
    expect(css).toMatch(/\.crewlet-data-grid__th \{[^}]*padding-inline: var\(--crewlet-data-grid-cell-start\) var\(--crewlet-data-grid-cell-end\)/);
    expect(css).toMatch(/\.crewlet-data-grid__cell \{[^}]*padding-inline: var\(--crewlet-data-grid-cell-start\) var\(--crewlet-data-grid-cell-end\)/);
    // ONE EDGE: each modifier justifies the head, its sort button and its cells
    // alike, `safe`, so a value wider than its track keeps its start in view.
    for (const [align, justify] of [
      ['right', 'flex-end'],
      ['center', 'center'],
    ] as const) {
      expect(css).toMatch(new RegExp(`\\.crewlet-data-grid__th--${align} \\{[^}]*justify-content: safe ${justify}`));
      expect(css).toMatch(new RegExp(`\\.crewlet-data-grid__th--${align} \\.crewlet-data-grid__sort \\{[^}]*justify-content: safe ${justify}`));
      expect(css).toMatch(new RegExp(`\\.crewlet-data-grid__cell--${align} \\{[^}]*justify-content: safe ${justify}`));
    }
    // FIGURES AND TIMES END ON ONE EDGE with tabular digits.
    expect(css).toMatch(/\.crewlet-data-grid__cell--right \{[^}]*font-variant-numeric: tabular-nums/);
    // A CENTRED SORTABLE HEAD mirrors its arrow's box before the word, so the
    // word stands on the column's middle: the reserve is the arrow's own size.
    const markSize = /\.crewlet-data-grid__sort-mark \{[^}]*inline-size: ([^;]+);/.exec(css)?.[1];
    expect(markSize).toBeDefined();
    expect(css).toMatch(
      new RegExp(
        `\\.crewlet-data-grid__th--center \\.crewlet-data-grid__sort:has\\(> \\.crewlet-data-grid__truncate\\)::before \\{[^}]*inline-size: ${markSize!.replace(/[()]/g, '\\$&')}`,
      ),
    );
    // AN ICON COLUMN keeps the cells' step either side, at the grid's edge too.
    expect(css).toMatch(
      /\.crewlet-data-grid__th\.crewlet-data-grid__th--icon,\s*\.crewlet-data-grid__cell\.crewlet-data-grid__cell--icon \{[^}]*--crewlet-data-grid-cell-start: var\(--spacing-3\);[^}]*--crewlet-data-grid-cell-end: var\(--spacing-3\)/,
    );
    // WHERE NOTHING HOVERS, a sortable head shows its arrow at rest.
    expect(css).toMatch(/@media \(hover: none\) \{\s*\.crewlet-data-grid__th:not\(\.crewlet-data-grid__th--plain\) \.crewlet-data-grid__sort-mark \{\s*opacity: 1/);
  });

  // A SORTABLE MARK COLUMN has no word, so its head draws the arrow alone:
  // no empty word box and no mirrored reserve to push it off the middle.
  test('a sortable icon column draws its arrow alone, with no word box to offset it', () => {
    const columns: DataGridColumn<Fact>[] = [{ ...ALIGNED[0]!, sortValue: (r) => r.kind }, ALIGNED[1]!];
    render(<DataGrid rows={FACTS} columns={columns} rowKey={(r) => r.id} onSortChange={() => {}} />);
    const button = screen.getByRole('button', { name: 'Type' });
    expect(button.querySelector('.crewlet-data-grid__truncate')).toBeNull();
    expect(button.querySelector('.crewlet-data-grid__sort-mark')).not.toBeNull();
    // A worded head keeps its word box, which the centred reserve keys on.
    expect(screen.getByRole('button', { name: 'Name' }).querySelector('.crewlet-data-grid__truncate')).not.toBeNull();
  });

  test('an icon column carries its modifier on the head and every cell', () => {
    const { container } = render(<DataGrid rows={FACTS} columns={ALIGNED} rowKey={(r) => r.id} />);
    expect(screen.getAllByRole('columnheader')[0]!.classList.contains('crewlet-data-grid__th--icon')).toBe(true);
    for (const row of container.querySelectorAll('.crewlet-data-grid__row')) {
      expect(row.querySelector(':scope > .crewlet-data-grid__cell')!.classList.contains('crewlet-data-grid__cell--icon')).toBe(true);
    }
  });

  /*
   * One outdent mechanism: Button's flush and a ghost control in a cell both
   * read `--crewlet-btn-flush-outdent`, which the grid's exemptions set to 0.
   */
  test('a flush control takes the grid exemptions through one variable', () => {
    const css = sheet();
    const outdent = 'margin-inline-start: var(--crewlet-btn-flush-outdent, calc(-1 * (var(--crewlet-btn-inset) + 1px)))';
    expect(css).toContain(outdent);
    expect(css).not.toMatch(/control-outdent/);
    expect(css).toMatch(
      /\.crewlet-data-grid__cell:is\(:first-child, \.crewlet-data-grid__cell--right, \.crewlet-data-grid__cell--center\) \{\s*--crewlet-btn-flush-outdent: 0px;/,
    );
    expect(css).toMatch(/\.crewlet-data-grid:where\(\[data-stacked\]\) \{[^}]*--crewlet-btn-flush-outdent: 0px;/);
    const button = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../Button/Button.css'), 'utf8');
    expect(button).toContain(outdent);
    // NO OTHER RULE in the grid moves a control's start.
    expect(css.split('margin-inline-start:').length - 1).toBe(1);
  });
});

describe('bands', () => {
  test('draw sub-bands and count what is under them, the source count beside the loaded one', () => {
    const { container } = render(
      <DataGrid
        columns={COLUMNS}
        rowKey={(r) => r.id}
        bands={[
          {
            key: 'eng',
            label: 'Engineering',
            total: 5,
            rows: [],
            bands: [
              { key: 'ada', label: 'Ada', rows: [ROWS[0]!] },
              { key: 'none', label: 'Nobody', rows: [ROWS[1]!, ROWS[2]!] },
            ],
          },
          { key: 'empty', label: 'Design', total: 3, rows: [] },
        ]}
      />,
    );
    const counts = [...container.querySelectorAll('.crewlet-data-grid__band-count')].map((c) => c.textContent);
    expect(counts).toEqual(['3 of 5', '1', '2', '0 of 3']);
    // A band with no rows on this page still draws its heading, not the empty state.
    expect(screen.getByText('Design')).toBeTruthy();
  });
});

/*
 * The column heads, then one band head per level, each flush under the one
 * above. jsdom lays nothing out, so each offset is worked out from the sheet's
 * declaration and the custom properties the cascade gives the element.
 */
describe('the sticky stack', () => {
  const tokens = new Map(
    [
      ...readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../tokens/dist/css/tokens.css'), 'utf8').matchAll(
        /(--[\w-]+):\s*([^;]+);/g,
      ),
    ].map(([, name, value]) => [name!, value!.trim()]),
  );
  const declared = (selector: string, property: string): string => {
    const body = new RegExp(`(?:^|\\n)${selector.replace(/[.[\]'=]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(sheet())?.[1] ?? '';
    const value = new RegExp(`(?:^|[;{\\s])${property}:\\s*([^;]+);`).exec(body)?.[1];
    if (!value) throw new Error(`${selector} declares no ${property}`);
    return value;
  };
  const custom = (element: Element, name: string): string | undefined => {
    for (let at: Element | null = element; at; at = at.parentElement) {
      const own = getComputedStyle(at).getPropertyValue(name).trim();
      if (own) return own;
    }
    return tokens.get(name);
  };
  /** A declared length or depth, resolved at `element` and evaluated. */
  const value = (element: Element, expression: string): number => {
    let text = expression;
    for (let pass = 0; /var\(/.test(text); pass++) {
      if (pass > 20) throw new Error(`unresolved: ${text}`);
      // The innermost var() first: one whose fallback holds no var() of its own.
      text = text.replace(/var\((--[\w-]+)(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g, (_, name: string, fallback?: string) => {
        const resolved = custom(element, name) ?? fallback;
        if (resolved === undefined) throw new Error(`${name} has no value at this element`);
        return `(${resolved})`;
      });
    }
    const arithmetic = text
      .replace(/calc\(/g, '(')
      .replace(/max\(/g, 'Math.max(')
      .replace(/([\d.]+)rem/g, '($1*16)')
      .replace(/([\d.]+)px/g, '$1');
    if (!/^(?:[\d.\s+\-*/(),]|Math\.max)+$/.test(arithmetic)) throw new Error(`not arithmetic: ${arithmetic}`);
    return Function(`return (${arithmetic});`)() as number;
  };
  const top = (head: Element) => value(head, declared('.crewlet-data-grid__band-head', 'top'));
  const height = (head: Element) => value(head, declared('.crewlet-data-grid__band-head', 'height'));
  const layer = (head: Element) => value(head, declared('.crewlet-data-grid__band-head', 'z-index'));

  const twice = (density?: 'compact') => (
    <div style={{ ['--crewlet-data-grid-sticky-top' as string]: '46px' }}>
      <DataGrid
        columns={COLUMNS}
        rowKey={(r) => r.id}
        density={density}
        bands={[{ key: 'eng', label: 'Engineering', rows: [], bands: [{ key: 'ada', label: 'Ada', rows: [ROWS[0]!] }] }]}
      />
    </div>
  );

  test('a row keeps a positioned control of its own under the heads', () => {
    const uninstall = installSheets('DataGrid/DataGrid.css');
    try {
      const { container } = render(
        <DataGrid
          rows={ROWS}
          columns={[...COLUMNS, { key: 'raised', header: 'Raised', cell: () => <span style={{ position: 'relative', zIndex: 1 }}>Up</span> }]}
          rowKey={(r) => r.id}
        />,
      );
      // A row is its own stacking context, so no z-index inside it competes
      // with a band head's or the column heads' layer.
      for (const row of container.querySelectorAll('.crewlet-data-grid__row')) expect(getComputedStyle(row).isolation).toBe('isolate');
    } finally {
      uninstall();
    }
  });

  test.each([undefined, 'compact'] as const)('each level of grouping sticks flush under the one above it (density %s)', (density) => {
    const uninstall = installSheets('DataGrid/DataGrid.css');
    try {
      const { container } = render(twice(density));
      const head = container.querySelector('.crewlet-data-grid__head')!;
      const [band, sub] = [...container.querySelectorAll('.crewlet-data-grid__band-head')];
      // Under the column heads, at the height they are drawn.
      expect(top(band!)).toBe(46 + value(head, declared('.crewlet-data-grid__head', 'min-height')));
      // The head's own box is the height the next level is offset by.
      expect(getComputedStyle(band!).height).toBe(`${height(band!)}px`);
      // A sub-band's head stands under its parent's, not over it.
      expect(top(sub!)).toBe(top(band!) + height(band!));
    } finally {
      uninstall();
    }
  });

  test('a band head paints over the rows and under the column heads, a sub-band head under its parent', () => {
    const uninstall = installSheets('DataGrid/DataGrid.css');
    try {
      const { container } = render(twice());
      const [band, sub] = [...container.querySelectorAll('.crewlet-data-grid__band-head')];
      const heads = value(container, declared('.crewlet-data-grid__head', 'z-index'));
      expect(layer(band!)).toBeLessThan(heads);
      expect(layer(sub!)).toBeLessThan(layer(band!));
      // Rows isolate at the scroller's own level, under every head.
      expect(layer(sub!)).toBeGreaterThan(0);
    } finally {
      uninstall();
    }
  });

  test('a band head stays one line: a long name gives way, the mark and the count keep their size', () => {
    const uninstall = installSheets('DataGrid/DataGrid.css');
    try {
      const { container } = render(
        <DataGrid
          columns={COLUMNS}
          rowKey={(r) => r.id}
          bands={[{ key: 'eng', label: 'A group name far longer than any narrow column holds', mark: <svg />, total: 1200, rows: [ROWS[0]!] }]}
        />,
      );
      const head = container.querySelector<HTMLElement>('.crewlet-data-grid__band-head')!;
      const [mark, name, count] = [...head.querySelectorAll<HTMLElement>('.crewlet-data-grid__band-cell > *')];
      // The head draws one line, so its definite height always holds it.
      expect(getComputedStyle(head).whiteSpace).toBe('nowrap');
      // "1 of 1200" broke across two lines and spilled out of the head.
      for (const kept of [mark!, count!]) expect(getComputedStyle(kept).flexShrink).toBe('0');
      const label = getComputedStyle(name!);
      expect([label.flexShrink, label.minWidth, label.overflow, label.textOverflow]).toEqual(['1', '0px', 'hidden', 'ellipsis']);
      // Cut, the name's whole text is its title.
      Object.defineProperties(name!, { scrollWidth: { value: 400 }, clientWidth: { value: 120 } });
      fireEvent.mouseEnter(name!);
      expect(name!.getAttribute('title')).toBe('A group name far longer than any narrow column holds');
    } finally {
      uninstall();
    }
  });

  test("a stacked grid's band heads stick at the application's offset, with no column heads above them", () => {
    const uninstall = installSheets('DataGrid/DataGrid.css');
    try {
      document.body.innerHTML =
        '<div style="--crewlet-data-grid-sticky-top: 46px"><div class="crewlet-data-grid" data-density="compact" data-stacked>' +
        '<div class="crewlet-data-grid__head"></div><div class="crewlet-data-grid__band"><div class="crewlet-data-grid__band-head"></div>' +
        '<div class="crewlet-data-grid__band"><div class="crewlet-data-grid__band-head" style="--crewlet-data-grid-band-depth: 1"></div></div></div></div></div>';
      const [band, sub] = [...document.querySelectorAll('.crewlet-data-grid__band-head')];
      expect(getComputedStyle(document.querySelector('.crewlet-data-grid__head')!).display).toBe('none');
      expect(top(band!)).toBe(46);
      expect(top(sub!)).toBe(46 + height(band!));
    } finally {
      uninstall();
      document.body.innerHTML = '';
    }
  });
});

describe('the fit', () => {
  test('drops the column that goes first on an overrun, and only that one', () => {
    const fit = { set: 'a,b,c', width: 800, dropped: [] as string[] };
    const visible = [{ key: 'a' }, { key: 'b', drop: 2 }, { key: 'c', drop: 1 }];
    expect(fitGridColumns({ fit, width: 600, overflows: true, visible })).toEqual({ ...fit, width: 600, dropped: ['c'] });
    // A column with no place in the order never goes, so nothing changes.
    expect(fitGridColumns({ fit, width: 600, overflows: true, visible: [{ key: 'a' }] })).toBeNull();
  });

  test('stacks into card rows when nothing is left to drop and the values still do not fit', () => {
    const fit = { set: 'a,b', width: 800, dropped: ['b'] as string[] };
    expect(fitGridColumns({ fit, width: 500, overflows: true, stack: true, visible: [{ key: 'a' }] })).toEqual({
      set: 'a,b',
      width: 500,
      dropped: ['b'],
      stacked: true,
    });
    // A give-way column still goes first.
    expect(
      fitGridColumns({ fit, width: 500, overflows: true, stack: true, visible: [{ key: 'a' }, { key: 'c', drop: 1 }] }),
    ).toEqual({ set: 'a,b', width: 500, dropped: ['b', 'c'] });
    // A head alone cut short drops a column but never turns the grid into cards.
    expect(fitGridColumns({ fit, width: 500, overflows: true, stack: false, visible: [{ key: 'a' }] })?.stacked).toBeFalsy();
  });

  test('a stacked grid stays cards until it grows past the width it stacked at', () => {
    const fit = { set: 'a', width: 500, dropped: [] as string[], stacked: true };
    expect(fitGridColumns({ fit, width: 480, overflows: false, visible: [{ key: 'a' }] })).toBeNull();
    expect(fitGridColumns({ fit, width: 520, overflows: false, visible: [{ key: 'a' }] })).toEqual({
      set: 'a',
      width: 520,
      dropped: [],
    });
  });

  test('a head cut short is a squeeze, told apart from a value cut short', () => {
    const { container } = render(
      <DataGrid
        rows={[{ id: 'a', name: 'Bravo', tokens: 10 }]}
        columns={[
          { key: 'name', header: 'Name', cell: (r: Row) => r.name },
          { key: 'tokens', header: 'Tokens', shrink: true, cell: (r: Row) => r.tokens ?? '' },
        ]}
        rowKey={(r) => r.id}
      />,
    );
    const wrap = container.querySelector<HTMLElement>('.crewlet-data-grid')!;
    Object.defineProperty(wrap, 'clientWidth', { configurable: true, value: 400 });
    const head = wrap.querySelectorAll<HTMLElement>('.crewlet-data-grid__th')[1]!;
    head.getBoundingClientRect = () => ({ width: 24 }) as DOMRect;
    const box = (el: HTMLElement, client: number, scroll: number) => {
      Object.defineProperty(el, 'clientWidth', { configurable: true, value: client });
      Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scroll });
    };
    const cell = wrap.querySelectorAll<HTMLElement>('.crewlet-data-grid__row .crewlet-data-grid__cell')[1]!;
    box(cell, 24, 20);
    box(head.querySelector<HTMLElement>('.crewlet-data-grid__truncate')!, 12, 44);
    const visible = [
      { key: 'name', header: 'Name', cell: () => null },
      { key: 'tokens', header: 'Tokens', shrink: true, cell: () => null },
    ];
    expect(squeezed(wrap, visible)).toBe('heads');
    box(cell, 24, 40);
    expect(squeezed(wrap, visible)).toBe('values');
  });

  test('a card row carries its actions on its first line, at its end', () => {
    const { container } = render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} />);
    const cells = [...container.querySelector('.crewlet-data-grid__row')!.children];
    expect(cells.map((c) => c.classList.contains('crewlet-data-grid__cell--action'))).toEqual([false, false, false, false, true]);
    const css = sheet().replace(/\s+/g, ' ');
    expect(css).toMatch(
      /\.crewlet-data-grid__row:has\(> \.crewlet-data-grid__cell--action\) \{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\) auto;/,
    );
    expect(css).toMatch(/\.crewlet-data-grid__row > \.crewlet-data-grid__cell--action \{[^}]*grid-column: 2;[^}]*grid-row: 1;/);
    // Not on a compact row, whose contract is two lines of its own.
    expect(css).toMatch(/:where\(\.crewlet-data-grid\[data-stacked\]:not\(\[data-phone-rows='compact'\]\)\) \.crewlet-data-grid__row:has/);
  });

  test('only a card row\'s first line shares its width with the actions; every line after it spans the row', () => {
    /*
     * A line placed in the other track alone gives up the actions' width
     * whether or not anything stands beside it.
     */
    const css = sheet().replace(/\s+/g, ' ');
    const spanning = [...css.matchAll(/([^{}]+)\{ grid-column: 1 \/ -1; \}/g)]
      .map((m) => m[1]!.trim())
      .find((s) => s.includes('.crewlet-data-grid__cell--action'));
    expect(spanning).toBeTruthy();
    const cell = (label: string, text = 'value') => `<div class="crewlet-data-grid__cell" data-label="${label}">${text}</div>`;
    const action = '<div class="crewlet-data-grid__cell crewlet-data-grid__cell--action"><button type="button">Open</button></div>';
    document.body.innerHTML = `<div class="crewlet-data-grid" data-stacked><div class="crewlet-data-grid__body">${[
      `<div class="crewlet-data-grid__row">${cell('Name')}${cell('Tools')}${cell('State')}${action}</div>`,
      // A first value with nothing in it draws no line, so the next one stands beside the actions.
      `<div class="crewlet-data-grid__row">${cell('Name', '')}${cell('Tools')}${cell('State')}${action}</div>`,
    ].join('')}</div></div>`;
    const spans = (row: number) =>
      [...document.querySelectorAll('.crewlet-data-grid__row')[row]!.querySelectorAll('.crewlet-data-grid__cell[data-label]')]
        .filter((c) => c.textContent !== '')
        .map((c) => `${(c as HTMLElement).dataset.label}${c.matches(spanning!) ? ' spans' : ''}`);
    expect(spans(0)).toEqual(['Name', 'Tools spans', 'State spans']);
    expect(spans(1)).toEqual(['Tools', 'State spans']);
    // A compact row is a run of its own, and nothing here reaches it.
    document.querySelector('.crewlet-data-grid')!.setAttribute('data-phone-rows', 'compact');
    expect(spans(0)).toEqual(['Name', 'Tools', 'State']);
    document.body.innerHTML = '';
  });

  test('a card row names a value that leads with a picture on its words\' line, not the picture\'s', () => {
    const css = sheet().replace(/\s+/g, ' ');
    // The name still stands on the value's first baseline.
    expect(css).toMatch(/:where\(\.crewlet-data-grid\[data-stacked\]\) \.crewlet-data-grid__cell \{[^}]*align-items: baseline;/);
    const selector = [...css.matchAll(/([^{}]+)\{ align-self: baseline; \}/g)]
      .map((m) => m[1]!.trim())
      .find((s) => s.includes('.crewlet-data-grid__cell') && s.includes(':first-child'));
    expect(selector).toBeTruthy();
    /*
     * Only a picture with no words of its own (an svg, an img, an empty box)
     * hands the row's baseline to the words after it; a monogram avatar keeps
     * its initials' baseline.
     */
    const words = (lead: string, id: string) =>
      `<div class="crewlet-data-grid__cell" data-label="Who"><span class="row">${lead}<span data-words="${id}">Words</span></span></div>`;
    document.body.innerHTML = `<div class="crewlet-data-grid" data-stacked><div class="crewlet-data-grid__body"><div class="crewlet-data-grid__row">${[
      words('<svg aria-hidden="true" viewBox="0 0 24 24"></svg>', 'mark'),
      words('<span aria-hidden="true"><svg viewBox="0 0 24 24"></svg></span>', 'boxed mark'),
      words('<img alt="" src="data:," />', 'photo'),
      words('<span class="crewlet-avatar" aria-hidden="true">AL</span>', 'monogram'),
      words('<span class="crewlet-avatar-stack" aria-hidden="true"><span class="crewlet-avatar" aria-hidden="true">AL</span><span class="crewlet-avatar" aria-hidden="true">AT</span></span>', 'stack'),
      words('<span role="img" aria-label="Ada">AL</span>', 'named monogram'),
    ].join('')}</div></div></div>`;
    const reached = [...document.querySelectorAll(selector!)].map((el) => (el as HTMLElement).dataset.words);
    expect(reached).toEqual(['mark', 'boxed mark', 'photo']);
    document.body.innerHTML = '';
  });

  test('card rows are the grid\'s own decision, never a window media query', () => {
    expect(sheet()).not.toMatch(/@media \(width < 640px\)/);
    expect(sheet()).toMatch(/\.crewlet-data-grid:where\(\[data-stacked\]\)\s*\{[^}]*display: block/);
  });

  test('gives every column another chance once the grid grows, and leaves a fit that stands', () => {
    const fit = { set: 'a', width: 600, dropped: ['c'] };
    expect(fitGridColumns({ fit, width: 700, overflows: false, visible: [] })).toEqual({ set: 'a', width: 700, dropped: [] });
    expect(fitGridColumns({ fit: { set: 'a', width: 600, dropped: [] }, width: 600, overflows: false, visible: [] })).toBeNull();
  });

  test('holds a return undone by its own cost, in its own passes or at the next resize, however long it took to draw', () => {
    const dropped = { set: 'a', width: 600, dropped: ['c'] };
    // Any growth tries every column again, at that width and count of resizes.
    const tried = fitGridColumns({ fit: dropped, width: 601, overflows: false, visible: [], resizes: 5 })!;
    expect(tried).toEqual({ set: 'a', width: 601, dropped: [], tried: { width: 601, resizes: 5 } });
    // Its return brings in a scrollbar, and at the next resize the column
    // overruns 15px narrower: held, whatever the time between.
    const visible = [{ key: 'c', drop: 1 }];
    const undone = fitGridColumns({ fit: tried, width: 586, overflows: true, visible, resizes: 6 })!;
    expect(undone).toEqual({ set: 'a', width: 586, dropped: ['c'], tried: { width: 601, resizes: 5 }, held: 601 });
    // So is a drop in the try's own passes, before any resize is reported.
    expect(fitGridColumns({ fit: tried, width: 586, overflows: true, visible, resizes: 5 })?.held).toBe(601);
    // The scrollbar goes: back at the width it was tried at, it stands.
    const back = fitGridColumns({ fit: undone, width: 601, overflows: false, visible: [], resizes: 7 })!;
    expect(back.dropped).toEqual(['c']);
    expect(fitGridColumns({ fit: back, width: 601, overflows: false, visible: [], resizes: 7 })).toBeNull();
    // Wider than that, or a drawn column that needs less, and it is tried again.
    expect(fitGridColumns({ fit: back, width: 602, overflows: false, visible: [], resizes: 8 })?.dropped).toEqual([]);
    expect(fitGridColumns({ fit: back, width: 601, overflows: false, visible: [], retry: true, resizes: 7 })?.dropped).toEqual([]);
    // NOTHING IS HELD for a drop after a later resize (a drag that went on),
    // or further under the try than a scrollbar: a narrower frame, not its cost.
    expect(fitGridColumns({ fit: tried, width: 586, overflows: true, visible, resizes: 7 })?.held).toBeUndefined();
    expect(fitGridColumns({ fit: tried, width: 601 - GRID_REFIT_MARGIN_PX, overflows: true, visible, resizes: 6 })?.held).toBeUndefined();
    // Narrowed and widened back to where it dropped a column, it tries it again.
    const cut = fitGridColumns({ fit: { set: 'a', width: 620, dropped: [] }, width: 600, overflows: true, visible, resizes: 20 })!;
    const narrowest = fitGridColumns({ fit: cut, width: 580, overflows: false, visible: [], resizes: 21 })!;
    expect(fitGridColumns({ fit: narrowest, width: 620, overflows: false, visible: [], resizes: 22 })?.dropped).toEqual([]);
  });

  test('a hold belongs to the drop it undid: another column dropping ends it', () => {
    const held = { set: 'a', width: 586, dropped: ['b'], tried: { width: 601, resizes: 5 }, held: 601 };
    // Narrowed far: c drops too, and the hold is gone with it.
    const narrow = fitGridColumns({ fit: held, width: 450, overflows: true, visible: [{ key: 'c', drop: 2 }], resizes: 9 })!;
    expect(narrow.dropped).toEqual(['b', 'c']);
    expect(narrow.held).toBeUndefined();
    // Widened under the old hold: every column is tried again, so c comes back where it fits.
    expect(fitGridColumns({ fit: narrow, width: 600, overflows: false, visible: [], resizes: 10 })?.dropped).toEqual([]);
  });

  test('tries every dropped column again at the same width once a drawn column needs less room', () => {
    const fit = { set: 'a', width: 600, dropped: ['c', 'b'] };
    expect(fitGridColumns({ fit, width: 600, overflows: false, visible: [], retry: true, resizes: 3 })).toEqual({
      set: 'a',
      width: 600,
      dropped: [],
      tried: { width: 600, resizes: 3 },
    });
    // Nothing dropped, nothing to try; a stacked grid ignores it and waits for room.
    expect(fitGridColumns({ fit: { set: 'a', width: 600, dropped: [] }, width: 600, overflows: false, visible: [], retry: true })).toBeNull();
    const stacked = { set: 'a', width: 500, dropped: [] as string[], stacked: true };
    expect(fitGridColumns({ fit: stacked, width: 500, overflows: false, visible: [], retry: true })).toBeNull();
    // Less is a pixel or more under what a column needed; the same or more is not.
    expect(needsLess({ status: 180, name: 120 }, { status: 140, name: 120 })).toBe(true);
    expect(needsLess({ status: 180, name: 120 }, { status: 179.5, name: 130, other: 10 })).toBe(false);
  });

  test("a column's widest value only grows while what it holds stays, so a wrapped measure cannot pull it back", () => {
    expect(widerOf({ a: 194, b: 300 }, { a: 189, c: 40 })).toEqual({ a: 194, b: 300, c: 40 });
    expect(widerOf({}, { a: 189 })).toEqual({ a: 189 });
  });
});

describe('the frame', () => {
  test('is flush where asked and inside a card, its empty state included', () => {
    const { container, rerender } = render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} flush />);
    expect(container.querySelector('.crewlet-data-grid')!.hasAttribute('data-flush')).toBe(true);
    rerender(<DataGrid rows={[]} columns={COLUMNS} rowKey={(r) => r.id} flush empty={{ title: 'Nothing here' }} />);
    expect(container.querySelector('.crewlet-data-grid')!.hasAttribute('data-flush')).toBe(true);
    expect(screen.getByText('Nothing here')).toBeTruthy();
    expect(sheet()).toMatch(/\.crewlet-card > \.crewlet-data-grid,/);
  });

  test('draws an empty grid that is one part of a page inline, with no glyph', () => {
    const { container, rerender } = render(
      <DataGrid rows={[]} columns={COLUMNS} rowKey={(r) => r.id} empty={{ title: 'No open invitations', hint: 'An invitation shows here until it is used.' }} />,
    );
    expect(container.querySelector('.crewlet-empty-state--compact')).not.toBeNull();
    expect(container.querySelector('.crewlet-empty-state__mark')).not.toBeNull();
    rerender(
      <DataGrid
        rows={[]}
        columns={COLUMNS}
        rowKey={(r) => r.id}
        empty={{ title: 'No open invitations', hint: 'An invitation shows here until it is used.', size: 'inline' }}
      />,
    );
    expect(container.querySelector('.crewlet-empty-state--inline')).not.toBeNull();
    expect(container.querySelector('.crewlet-empty-state__mark')).toBeNull();
    expect(screen.getByText('An invitation shows here until it is used.')).toBeTruthy();
  });

  test('marks a compact phone grid and its lead cells', () => {
    const columns: DataGridColumn<Row>[] = [{ ...COLUMNS[0]!, phoneLead: true }, COLUMNS[2]!];
    const { container } = render(<DataGrid rows={ROWS} columns={columns} rowKey={(r) => r.id} phoneRows="compact" />);
    expect(container.querySelector('.crewlet-data-grid')!.getAttribute('data-phone-rows')).toBe('compact');
    expect(container.querySelector('.crewlet-data-grid__cell')!.hasAttribute('data-lead')).toBe(true);
  });

  test('draws a foot quieter than a row: the micro step, the tertiary ink, the grid own ground', () => {
    const foot = /\.crewlet-data-grid__foot \{([^}]*)\}/.exec(sheet())![1]!;
    expect(foot).toMatch(/font-size: var\(--font-size-2xs\)/);
    expect(foot).toMatch(/color: var\(--color-text-tertiary\)/);
    expect(foot).toMatch(/background: transparent/);
    expect(foot).toMatch(/padding: var\(--spacing-1\)/);
    expect(foot).not.toMatch(/surface-elevated/);
  });

  test('says the rows loaded and offers more', () => {
    const more = vi.fn();
    render(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} loadedNote="3 of 40 loaded" onLoadMore={more} />);
    expect(screen.getByText('3 of 40 loaded')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(more).toHaveBeenCalled();
  });
});

test('an application drives the cursor through the handle, and Enter activates the row it is on', () => {
  const handle = createRef<DataGridHandle>();
  const open = vi.fn();
  const { container } = render(
    <DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} onRowActivate={open} handleRef={handle} />,
  );
  Element.prototype.scrollIntoView = vi.fn();
  expect(handle.current!.rowCount()).toBe(3);
  expect(handle.current!.activate(new KeyboardEvent('keydown'))).toBe(false);
  fireEvent.pointerDown(container.querySelector('.crewlet-data-grid')!);
  act(() => handle.current!.step(1));
  act(() => handle.current!.step(1));
  // Clamped at the last row.
  act(() => handle.current!.step(5));
  expect(container.querySelectorAll('.crewlet-data-grid__row--cursor')).toHaveLength(1);
  expect(container.querySelector('.crewlet-data-grid__row--cursor')!.getAttribute('data-row-index')).toBe('2');
  let activated = false;
  act(() => {
    activated = handle.current!.activate(new KeyboardEvent('keydown'));
  });
  expect(activated).toBe(true);
  expect(open.mock.calls[0]![0]).toBe(ROWS[2]);
});

test('a chooser writes the declaration order whatever the order of the ticks, and an empty value is the default set', () => {
  const onChange = vi.fn();
  const choices = columnChoicesOf([...COLUMNS, { key: 'extra', header: 'Extra', cell: () => '', optional: true }]);
  // NO BOX FOR THE ACTION COLUMN (`go`): it is drawn whatever is chosen.
  expect(choices.map((c) => c.label)).toEqual(['Name', 'Seat', 'Tokens', 'Kind', 'Extra']);
  render(<ColumnChooser choices={choices} value="" onChange={onChange} />);
  const box = (name: string) => screen.getByRole('checkbox', { name });
  expect((box('Name') as HTMLInputElement).checked).toBe(true);
  expect((box('Extra') as HTMLInputElement).checked).toBe(false);
  fireEvent.click(box('Extra'));
  expect(onChange).toHaveBeenLastCalledWith('name,seat,tokens,mark,extra');
});

test('a chooser list is one group named by its heading, and a box says which item it toggles', () => {
  const onToggle = vi.fn();
  render(
    <ChooserList
      label="Card shows"
      items={[
        { key: 'due', label: 'Due', checked: true },
        { key: 'owner', label: 'Owner', checked: false },
      ]}
      onToggle={onToggle}
    />,
  );
  const group = screen.getByRole('group', { name: 'Card shows' });
  expect(group.querySelectorAll('input[type="checkbox"]')).toHaveLength(2);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Owner' }));
  expect(onToggle).toHaveBeenLastCalledWith('owner');
});

describe('the selection column', () => {
  function Picking({ initial = [], isSelectable }: { initial?: string[]; isSelectable?: (row: Row) => boolean }) {
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(initial));
    return (
      <>
        <output data-testid="picked">{[...selected].sort().join(',')}</output>
        <DataGrid
          rows={ROWS}
          columns={COLUMNS}
          rowKey={(r) => r.id}
          rowHref={(r) => `#/x/${r.id}`}
          selection={{ selected, onChange: setSelected, rowLabel: (r) => `Select ${r.name}`, isSelectable }}
        />
      </>
    );
  }
  const picked = () => screen.getByTestId('picked').textContent;
  const box = (name: string) => screen.getByRole('checkbox', { name }) as HTMLInputElement;

  test('draws a named box before the first column on every row, above the row link', () => {
    const { container } = render(<Picking />);
    for (const row of container.querySelectorAll('.crewlet-data-grid__row')) {
      const first = row.querySelector('.crewlet-data-grid__cell');
      expect(first?.querySelector('[data-above-row] input[type="checkbox"]')).not.toBeNull();
    }
    expect(box('Select Bravo')).toBeDefined();
    expect(box('Select every row')).toBeDefined();
  });

  test('ticks one row, tints it as picked, and leaves the row link alone', () => {
    const { container } = render(<Picking />);
    fireEvent.click(box('Select Alpha'));
    expect(picked()).toBe('b');
    const row = box('Select Alpha').closest('.crewlet-data-grid__row');
    expect(row?.classList.contains('crewlet-data-grid__row--picked')).toBe(true);
    expect(container.querySelectorAll('.crewlet-data-grid__row--picked')).toHaveLength(1);
  });

  test('the head box is mixed while some rows are picked, and picks or clears every row drawn', () => {
    render(<Picking initial={['a', 'elsewhere']} />);
    const all = box('Select every row');
    expect(all.indeterminate).toBe(true);
    expect(all.checked).toBe(false);
    fireEvent.click(all);
    expect(picked()).toBe('a,b,c,elsewhere');
    expect(box('Select every row').checked).toBe(true);
    expect(box('Select every row').indeterminate).toBe(false);
    fireEvent.click(box('Select every row'));
    // A pick the host keeps for a row it is not drawing is left alone.
    expect(picked()).toBe('elsewhere');
  });

  test('Shift with a box sets every row between it and the last box pressed, in drawn order', () => {
    render(<Picking />);
    fireEvent.click(box('Select Bravo'));
    fireEvent.click(box('Select Charlie'), { shiftKey: true });
    expect(picked()).toBe('a,b,c');
    // A range is set to the pressed box's state, never toggled row by row.
    fireEvent.click(box('Select Alpha'));
    expect(picked()).toBe('a,c');
    fireEvent.click(box('Select Charlie'), { shiftKey: true });
    expect(picked()).toBe('a');
  });

  test('a row that cannot be picked has a disabled box, and a range or the head box skips it', () => {
    render(<Picking isSelectable={(r) => r.id !== 'b'} />);
    expect(box('Select Alpha').disabled).toBe(true);
    fireEvent.click(box('Select Bravo'));
    fireEvent.click(box('Select Charlie'), { shiftKey: true });
    expect(picked()).toBe('a,c');
    expect(box('Select every row').checked).toBe(true);
  });

  test('the selection column is the grid\'s own: never in the column chooser, never given way', () => {
    expect(columnChoicesOf(COLUMNS).map((c) => c.key)).not.toContain('crewlet-select');
    const { container } = render(<Picking />);
    const heads = container.querySelectorAll('.crewlet-data-grid__head > [role="columnheader"]');
    expect(heads).toHaveLength(COLUMNS.length + 1);
  });
});

// A GRID OF LINKS takes Enter too: with no handler, the handle follows the
// cursor row's own link as a click would, the held keys included, so a
// modified Enter opens it elsewhere. Such a grid had no Enter at all.
test('the handle follows a row that only links, as a click on it would', () => {
  const handle = createRef<DataGridHandle>();
  const { container } = render(
    <DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} rowHref={(r) => `#/x/${r.id}`} handleRef={handle} />,
  );
  Element.prototype.scrollIntoView = vi.fn();
  const clicks: { href: string | null; meta: boolean }[] = [];
  container.addEventListener('click', (event) => {
    const link = (event.target as Element).closest('a');
    clicks.push({ href: link?.getAttribute('href') ?? null, meta: event.metaKey });
    event.preventDefault();
  });
  // No cursor yet: nothing to follow.
  expect(handle.current!.activate(new KeyboardEvent('keydown'))).toBe(false);
  act(() => handle.current!.step(1));
  let followed = false;
  act(() => {
    followed = handle.current!.activate(new KeyboardEvent('keydown', { metaKey: true }));
  });
  expect(followed).toBe(true);
  // The first step lands on the first row.
  expect(clicks).toEqual([{ href: '#/x/a', meta: true }]);
});

describe('a flexible column of short values', () => {
  const COLS = [
    { key: 'name' },
    { key: 'team' },
    { key: 'access' },
    { key: 'stage', shrink: true },
    { key: 'open', action: true },
  ];

  test('takes what it holds once measured, while the widest keeps its share', () => {
    expect([...shortColumns(COLS, { name: 300, team: 54, access: 330 })]).toEqual(['team']);
  });

  test('is nothing short while nothing is measured, so every column keeps its share', () => {
    expect([...shortColumns(COLS, {})]).toEqual([]);
  });

  test('leaves the widest its share even when every flexible column is short, so the grid fills its box', () => {
    expect([...shortColumns(COLS, { name: 120, team: 54, access: 90 })].sort()).toEqual(['access', 'team']);
  });

  test('leaves every measured column short where one could not be measured, which keeps the share', () => {
    expect([...shortColumns(COLS, { team: 54, access: 90 })].sort()).toEqual(['access', 'team']);
  });

  test('is drawn at its content, never under its floor', () => {
    expect(tableTrack({ short: true })).toBe('max-content');
    expect(tableTrack({ short: true, floor: '8rem' })).toBe('minmax(8rem, max-content)');
    expect(tableTrack({ floor: '8rem' })).toBe('minmax(8rem, 1fr)');
    expect(tableTrack({ short: true, shrink: true })).toBe('fit-content(20%)');
  });
});

test('a roomy grid says so, draws every row a step taller, and the default says nothing', () => {
  const uninstall = installSheets('DataGrid/DataGrid.css');
  try {
    const grid = (density?: 'roomy') => (
      <DataGrid
        aria-label="Companies"
        density={density}
        rows={[{ id: 'a', name: 'Northwind Labs' }]}
        columns={[{ key: 'name', header: 'Name', cell: (row: { name: string }) => row.name }]}
        rowKey={(row: { id: string }) => row.id}
      />
    );
    const roomy = render(grid('roomy'));
    expect(roomy.container.querySelector('.crewlet-data-grid')!.getAttribute('data-density')).toBe('roomy');
    const tall = px(roomy.container.querySelector('.crewlet-data-grid__body .crewlet-data-grid__row')!, 'min-height');
    roomy.unmount();
    const plain = render(grid());
    expect(plain.container.querySelector('.crewlet-data-grid')!.hasAttribute('data-density')).toBe(false);
    const usual = px(plain.container.querySelector('.crewlet-data-grid__body .crewlet-data-grid__row')!, 'min-height');
    expect(tall).toBe(48);
    expect(usual).toBe(36);
  } finally {
    uninstall();
  }
});

test('existing usage of the foot renders exactly as before', () => {
  // A snapshot of the foot with its note and Load more, so the busy state
  // cannot move a default.
  const { container } = render(
    <DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} loadedNote="3 of 40 loaded" onLoadMore={() => {}} />,
  );
  expect(container.querySelector('.crewlet-data-grid__foot-group')?.outerHTML).toMatchSnapshot();
});

test('Load more is busy while the next page is on its way, and asks only once', () => {
  const more = vi.fn();
  const { rerender } = render(
    <DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} onLoadMore={more} loadingMore />,
  );
  const button = screen.getByRole('button', { name: 'Load more' });
  expect(button.getAttribute('aria-busy')).toBe('true');
  expect(button.getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(button);
  expect(more).not.toHaveBeenCalled();
  rerender(<DataGrid rows={ROWS} columns={COLUMNS} rowKey={(r) => r.id} onLoadMore={more} />);
  const settled = screen.getByRole('button', { name: 'Load more' });
  expect(settled.getAttribute('aria-busy')).toBeNull();
  fireEvent.click(settled);
  expect(more).toHaveBeenCalledTimes(1);
});
