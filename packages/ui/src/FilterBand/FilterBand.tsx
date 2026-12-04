import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../utils/cx.js';

export interface FilterBandProps extends Omit<HTMLAttributes<HTMLDivElement>, 'aria-label'> {
  /** Names the search landmark: "Search companies". */
  label: string;
  /** The field, and any filters beside it. */
  children?: ReactNode;
  /** What stands at the band's end: a count of what matched, a view switch. */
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
 */
export function FilterBand({ label, trailing, bleed = false, className, children, ...rest }: FilterBandProps) {
  return (
    <div
      {...rest}
      role="search"
      aria-label={label}
      className={cx('crewlet-filter-band', bleed && 'crewlet-filter-band--bleed', className)}
    >
      <div className="crewlet-filter-band__controls">{children}</div>
      {trailing ? <div className="crewlet-filter-band__trailing">{trailing}</div> : null}
    </div>
  );
}
