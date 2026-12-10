import type { HTMLAttributes, MouseEvent, ReactNode } from 'react';
import { XGlyph } from '@crewlethq/icons/glyphs';
import { StatusDot } from '../StatusDot/index.js';
import { cx } from '../utils/cx.js';
import { titleWhenCut } from '../utils/titleIfCut.js';
import type { NodeHue } from '../utils/nodeHue.js';
import type { Tone } from '../utils/tone.js';

/**
 * What a tag's colour says: a state, the accent, or nothing at all.
 *
 * The same pill draws "failed" on the Model screen and "execute" on the turn
 * beside it, and only the first is a state. The second is a CATEGORY, a phase,
 * and a category is the neutral tag with its word: a hue per phase was a second
 * colour vocabulary that said nothing the word did not, spent from the hues the
 * states are held apart in.
 */
export type TagVariant = Tone;

/**
 * How much room the pill takes. The design draws ONE pill and spends its
 * variation on tone, so these are three heights of that pill rather than
 * three different marks: `sm` is the design's 22px pill and the default, `xs`
 * the 18px count pill for a packed row, `md` a small control's height for a
 * toolbar.
 */
export type TagSize = 'xs' | 'sm' | 'md';

/**
 * The sizes a tag that ACTS may take.
 *
 * `xs` is an 18px pill, and a pointer target under 24px fails WCAG 2.2, so the
 * interactive form starts at `sm`. It is refused by the type rather than
 * documented, because a filter toggle that is 6px too short is a defect
 * nothing else in the build would ever report.
 */
export type InteractiveTagSize = Exclude<TagSize, 'xs'>;

/**
 * How the pill is drawn. `soft` is its tone's tint (the default), `outline` the
 * boundary with no tint. `quiet` is a LABEL rather than a pill: a small filled
 * mark with no boundary and square-ish corners, 16px tall in the label's own
 * register (a seat's kind beside its name, "Agent"), so it reads as part of
 * the line it sits in rather than as a control. It takes no size step.
 */
export type TagAppearance = 'soft' | 'outline' | 'quiet';

interface TagLook {
  /** The state this tag names. Neutral by default, which is what a category such as a phase takes. */
  variant?: TagVariant | undefined;
  /**
   * A hue an author CHOSE for this value, in place of a tone: a select
   * option's colour on a sheet ("Gold" in amber). Drawn as the hue's fill
   * under its ink, the steps a node is tinted with.
   *
   * CHOSEN, NEVER DERIVED, for the reason `NodeHue` gives: a hue somebody
   * picked for a value names it the way its label does, where a hue hashed
   * from the label would name nothing. It is never a state (a state is a
   * `variant`), and the label is always drawn, so the hue is never the only
   * carrier. With a hue the variant colours nothing, and `dot` draws neutral.
   */
  hue?: NodeHue | undefined;
  /** A tinted fill, a boundary over the surface beneath, or a quiet label. */
  appearance?: TagAppearance | undefined;
  /** Drawn before the label. A glyph component, not a name. */
  leadingIcon?: ReactNode;
  /**
   * Draws the variant's mark before the label. For a list where several tags
   * of different states sit in one column and the mark is what a reader scans.
   */
  dot?: boolean | undefined;
  /** A number after the label, in the tag's own ink. */
  count?: number | string | undefined;
  /** A machine value: an id, a CIDR range, a revision. */
  monospace?: boolean | undefined;
  /**
   * Fade the tag in on mount.
   *
   * OFF BY DEFAULT, which is the change from 0.2.0. Tags mount in their
   * hundreds on a data push, and a list that animates every arrival is a list
   * nobody can read while it is arriving. Guarded by reduced motion either way.
   */
  animateIn?: boolean | undefined;
}

/** A tag that only labels: it takes no press and nothing removes it. */
export interface StaticTagProps extends TagLook, Omit<HTMLAttributes<HTMLSpanElement>, 'onClick'> {
  size?: TagSize | undefined;
  onClick?: undefined;
  onRemove?: undefined;
  pressed?: undefined;
}

/**
 * A tag that acts: a filter that toggles, a chip somebody can take off, or
 * both.
 *
 * WITH BOTH, IT IS TWO CONTROLS. The press and the remove are siblings inside
 * the pill rather than one nested in the other: a `<button>` inside a
 * `<button>` is invalid markup, and what a browser and a screen reader make of
 * it is one control the inner half is unreachable from.
 */
export interface InteractiveTagProps extends TagLook, Omit<HTMLAttributes<HTMLElement>, 'onClick'> {
  size?: InteractiveTagSize | undefined;
  /** Makes the tag a real button, announced with its pressed state. */
  onClick?: ((event: MouseEvent<HTMLButtonElement>) => void) | undefined;
  /** For a tag that toggles a filter, whether that filter is on. */
  pressed?: boolean | undefined;
  /** Renders a remove control that fires this. */
  onRemove?: (() => void) | undefined;
  /** Names the remove control. */
  removeAriaLabel?: string | undefined;
}

export type TagProps = StaticTagProps | InteractiveTagProps;

/**
 * One shape inside. The exported type is a union only so a call site cannot
 * ask for an interactive `xs`; the implementation draws every form.
 */
type TagAll = TagLook &
  Omit<HTMLAttributes<HTMLElement>, 'onClick'> & {
    size?: TagSize | undefined;
    onClick?: ((event: MouseEvent<HTMLButtonElement>) => void) | undefined;
    pressed?: boolean | undefined;
    onRemove?: (() => void) | undefined;
    removeAriaLabel?: string | undefined;
  };

/**
 * A small pill that names a state, a category or a value.
 *
 * COLOUR IS NEVER THE ONLY CARRIER. Every tag renders its label, in every
 * variant, so a reader who cannot separate the warning hue from the danger one
 * still reads two different words. `dot` adds the shape half for a column
 * where the mark is what gets scanned; the word stays either way.
 *
 * THE FILL AND THE INK ARE DIFFERENT STEPS. A tag is the tone's `soft` tint
 * under the tone's `ink`, never the solid fill with a label on it: the fill
 * step is measured as a MARK, at 3:1, and putting text on it would put that
 * text under the 4.5:1 it has to clear. 0.2.0 spelled five dark-theme literals
 * here instead, which measured between 1.14:1 and 1.58:1 on a light page. The
 * neutral tag, which names no state, is the raised rung under the secondary
 * ink, inside the strong hairline: its fill is a surface, and on a raised
 * ground a borderless one would draw nothing.
 *
 * IT IS A PILL, the approved design's: 22px with round ends at the caption
 * step. Its line box is fixed. The height comes from the size step rather
 * than from the content, so a cell that holds a tag on one row and nothing on
 * the next is the same height on both and a table does not ripple as states
 * arrive.
 *
 * A TAG THAT ACTS IS TWO PIXELS TALLER THAN ONE THAT LABELS, and that is the
 * one place this pill departs from the design. The design draws its pill at
 * 22px whatever it does, which is a pointer target under the 24px WCAG 2.2
 * accepts; everything else about the two, the tint, the ink, the radius, the
 * type and the padding, is identical, so a row still reads as one set.
 *
 * A CONTROL WRAPPED ROUND A STATIC TAG (a link whose face is a tag) draws the
 * pressable tag's hover line itself from `--crewlet-tag-hover-line`, which every
 * tag sets to the line its tone and look take on hover:
 * `.my-link:hover .crewlet-tag { border-color: var(--crewlet-tag-hover-line); }`.
 */
export function Tag(props: TagProps) {
  const {
    variant = 'neutral',
    hue,
    appearance = 'soft',
    size = 'sm',
    leadingIcon,
    dot = false,
    count,
    monospace = false,
    animateIn = false,
    onClick,
    pressed,
    onRemove,
    removeAriaLabel = 'Remove tag',
    className,
    children,
    ...rest
  } = props as TagAll;

  const presses = onClick !== undefined;
  const acts = presses || onRemove !== undefined;
  /*
   * Both handlers means two controls, so the pill is a plain element holding
   * them. It cannot be a button with the remove inside it: nested interactive
   * content is invalid markup, and axe reports it as one control whose inner
   * half no keyboard reaches.
   */
  const split = presses && onRemove !== undefined;
  /*
   * The type refuses this, so reaching it means a JavaScript caller or a cast.
   * Loud rather than silently drawn at 18px: an 18px toggle looks finished and
   * is a target a third of readers cannot reliably hit.
   */
  if (acts && size === 'xs') {
    console.warn('[crewlet] Tag size="xs" cannot act: an interactive tag starts at "sm", so its target clears 24px. Drawn at "sm".');
  }
  const drawnSize = acts && size === 'xs' ? 'sm' : size;

  const classes = cx(
    'crewlet-tag',
    hue === undefined ? `crewlet-tag--${variant}` : `crewlet-tag--hue-${hue}`,
    `crewlet-tag--${appearance}`,
    `crewlet-tag--${drawnSize}`,
    monospace && 'crewlet-tag--monospace',
    animateIn && 'crewlet-tag--animate-in',
    // The 24px target floor, on every form that takes a press: the pill that
    // is itself a button, the pill holding a press and a remove, and the inert
    // pill whose only control is the remove at its trailing edge.
    acts && 'crewlet-tag--acts',
    presses && !split && 'crewlet-tag--actionable',
    split && 'crewlet-tag--split',
    // The press is its own element when the pill holds two controls, so the
    // boundary the press state draws is put on the pill from here.
    split && pressed === true && 'is-pressed',
    className,
  );

  const inner = (
    <>
      {dot ? <StatusDot tone={hue === undefined ? variant : 'neutral'} className="crewlet-tag__dot" /> : null}
      {leadingIcon ? (
        <span className="crewlet-tag__icon" aria-hidden>
          {leadingIcon}
        </span>
      ) : null}
      {/* A label cut by a narrow row carries its whole words on hover, unless the tag has a title of its own. */}
      <span className="crewlet-tag__label" onMouseEnter={rest.title === undefined ? titleWhenCut : undefined}>
        {children}
      </span>
      {/*
       * The count is drawn here rather than with the Count component. Count is
       * the neutral pill a heading or a tab carries, on the inset surface and
       * never tinted; inside a tinted pill that is a second surface on top of
       * the first. Here the number takes the tag's own ink and its own line.
       */}
      {count === undefined ? null : <span className="crewlet-tag__count">{count}</span>}
    </>
  );

  const remove =
    onRemove === undefined ? null : (
      <button
        type="button"
        className="crewlet-tag__remove"
        onClick={(event) => {
          // A removable tag inside a row that navigates: taking the chip off
          // must not also follow the row.
          event.stopPropagation();
          onRemove();
        }}
        aria-label={removeAriaLabel}
      >
        <XGlyph size="xs" />
      </button>
    );

  /*
   * A BUTTON WHEN IT ACTS, a span when it does not. A count that filters the
   * list has to be reachable from the keyboard and announce its pressed state;
   * a span with a click handler is neither, and looks identical to the inert
   * tags beside it.
   */
  if (split) {
    return (
      <span {...rest} className={classes}>
        <button type="button" className="crewlet-tag__press" onClick={onClick} aria-pressed={pressed === true}>
          {inner}
        </button>
        {remove}
      </span>
    );
  }

  if (presses) {
    return (
      <button {...rest} type="button" className={classes} onClick={onClick} aria-pressed={pressed === true}>
        {inner}
      </button>
    );
  }

  return (
    <span {...rest} className={classes}>
      {inner}
      {remove}
    </span>
  );
}
