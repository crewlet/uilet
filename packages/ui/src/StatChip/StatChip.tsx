/**
 * A figure a top bar carries and the way to what it counts: a dot for its
 * state, a count and the word for what is counted ("3 working", "2 need you").
 *
 * # Pressed or current
 *
 * A chip that TOGGLES a filter on the page is a button with `pressed`, read as
 * `aria-pressed`. A chip that NAVIGATES is `current` on the page it leads to,
 * read as `aria-current`, as a button or as a link with `href`. Either state
 * draws the selected ground in the accent's ink, the one colour that means
 * where the reader is.
 *
 * # Words, never the drawing alone
 *
 * The count and the word are the chip's name, so a screen reader hears
 * "3 working". The dot is decoration beside them. A caller with a fuller
 * sentence gives `aria-label`, which should still start with what is drawn.
 *
 * # Attention
 *
 * `tone="attention"` draws the count in the accent: what waits on the reader,
 * such as decisions to make. Every other count is neutral, whatever it counts.
 */

import type { AnchorHTMLAttributes, AriaAttributes, ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { StatusDot, type StatusDotTone } from '../StatusDot/index.js';
import { cx } from '../utils/cx.js';

/** `attention` draws the count in the accent, for what waits on the reader. */
export type StatChipTone = 'neutral' | 'attention';

/** The control steps: `md` (the default) beside a bar's other controls, `sm` in a toolbar or a row. */
export type StatChipSize = 'sm' | 'md';

/** Where a navigating chip leads: `true` is the page itself. */
export type StatChipCurrent = boolean | Exclude<AriaAttributes['aria-current'], boolean | 'true' | 'false' | undefined>;

interface StatChipOwnProps {
  /** How many, as the caller formats it: `3`, `$12.40`. Drawn in tabular figures. */
  count: number | string;
  /** What is counted: "working", "need you". Read after the count. */
  label: ReactNode;
  /** A status dot before the count; `live` is work running now. None by default. */
  dot?: StatusDotTone | undefined;
  /** The dot breathes, for a state still happening. Held still under reduced motion. */
  pulse?: boolean | undefined;
  tone?: StatChipTone | undefined;
  size?: StatChipSize | undefined;
  /** The chip leads to the page the reader is on, read as `aria-current`. */
  current?: StatChipCurrent | undefined;
  className?: string | undefined;
}

type OwnKeys = keyof StatChipOwnProps | 'children' | 'aria-current' | 'aria-pressed';

/** The chip as a button: a filter it toggles (`pressed`), or a place it opens. */
export interface StatChipButtonProps extends StatChipOwnProps, Omit<ButtonHTMLAttributes<HTMLButtonElement>, OwnKeys> {
  href?: undefined;
  /** The filter it toggles is on, read as `aria-pressed`. Leave it out for a chip that navigates. */
  pressed?: boolean | undefined;
  ref?: Ref<HTMLButtonElement> | undefined;
}

/** The chip as a link, so a modified press opens the place in a new tab. A link is never pressed. */
export interface StatChipLinkProps extends StatChipOwnProps, Omit<AnchorHTMLAttributes<HTMLAnchorElement>, OwnKeys> {
  href: string;
  pressed?: never;
  ref?: Ref<HTMLAnchorElement> | undefined;
}

export type StatChipProps = StatChipButtonProps | StatChipLinkProps;

export function StatChip({
  count,
  label,
  dot,
  pulse = false,
  tone = 'neutral',
  size = 'md',
  current,
  className,
  ...rest
}: StatChipProps) {
  const classes = cx(
    'crewlet-stat-chip',
    `crewlet-stat-chip--${size}`,
    tone === 'attention' && 'crewlet-stat-chip--attention',
    className,
  );
  const ariaCurrent = current === true ? 'page' : current === false ? undefined : current;
  /*
   * THE SPACE IS REAL: the chip is a flex row, which draws no text node of
   * whitespace alone, and a reader that joins inline text would otherwise be
   * handed "3working".
   */
  const inside = (
    <>
      {dot ? <StatusDot tone={dot} pulse={pulse} className="crewlet-stat-chip__dot" /> : null}
      <span className="crewlet-stat-chip__count">{count}</span>{' '}
      <span className="crewlet-stat-chip__label">{label}</span>
    </>
  );
  if (rest.href !== undefined) {
    const { pressed: _pressed, ...link } = rest;
    return (
      <a {...link} className={classes} aria-current={ariaCurrent}>
        {inside}
      </a>
    );
  }
  const { pressed, href: _href, ...button } = rest;
  return (
    <button {...button} type="button" className={classes} aria-pressed={pressed} aria-current={ariaCurrent}>
      {inside}
    </button>
  );
}
