import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../utils/cx.js';

export interface FilterBandProps extends Omit<HTMLAttributes<HTMLDivElement>, 'aria-label'> {
  /** Names the search landmark: "Search companies". */
  label: string;
  /** The field, and any filters beside it. */
  children?: ReactNode;
  /**
   * How many the list holds or how many matched ("3 of 124"), at the band's
   * end. It is a polite status, so a reader who cannot see the list change
   * hears the new count as they type.
   */
  count?: ReactNode;
  /** A control at the band's end, after the count: a view switch. */
  trailing?: ReactNode;
  /**
   * Reaches the band past the page's inline inset to both of its edges, as a
   * band across the page under its tabs. For a list in an `AppShell`.
   */
  bleed?: boolean | undefined;
}

/**
 * The band over a list that holds what narrows it: a search field first, then
 * filters, on a quiet ground between two hairlines.
 *
 * A SEARCH LANDMARK, named by what it searches, so a reader can jump to the
 * field from anywhere on the page. Every control keeps its own tab stop: a
 * field takes the arrows for its caret, so this is not a `Toolbar`.
 *
 * BESIDE `DataViewToolbar`. That is the driven row of a `DataView` (search,
 * the filters a reader adds, the sort, its own chips row), with its state in
 * the view. This is only the ground: a page that keeps its own query puts a
 * field in it over a `DataGrid` or a list, and a page that wants a
 * `DataViewToolbar` on the band's ground puts the toolbar in it as its child.
 */
export function FilterBand({ label, count, trailing, bleed = false, className, children, ...rest }: FilterBandProps) {
  return (
    <div
      {...rest}
      role="search"
      aria-label={label}
      className={cx('crewlet-filter-band', bleed && 'crewlet-filter-band--bleed', className)}
    >
      <div className="crewlet-filter-band__controls">{children}</div>
      {count !== undefined || trailing ? (
        <div className="crewlet-filter-band__trailing">
          {/* Always in the tree while a count is given, so a change of its words is announced. */}
          {count !== undefined ? (
            <span role="status" className="crewlet-filter-band__count">
              {count}
            </span>
          ) : null}
          {trailing}
        </div>
      ) : null}
    </div>
  );
}
