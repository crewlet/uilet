import {
  Children,
  cloneElement,
  forwardRef,
  isValidElement,
  useId,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { ExternalLinkGlyph } from '@crewlethq/icons/glyphs';
import { Kbd, ariaKeyshortcuts, isApplePlatform } from '../Kbd/index.js';
import { Spinner } from '../Spinner/index.js';
import { Tooltip } from '../Tooltip/index.js';
import { heldHint } from '../utils/heldHint.js';
import { cx } from '../utils/cx.js';
import { VisuallyHidden } from '../VisuallyHidden/index.js';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'accent' | 'danger';
export type ButtonSize = 'small' | 'medium' | 'large';
export type ButtonShape = 'square' | 'pill';

interface ButtonLook {
  /** The hierarchy, not a palette: primary is the one action on the screen. */
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  shape?: ButtonShape | undefined;
  /**
   * Drawn before the label. A glyph component, not a name: a glyph strokes in
   * `currentColor`, so it takes the label's ink on every variant. A brand
   * mark such as `CrewletIcon` paints its own accent fill and disappears on
   * the primary and accent fills, so it does not belong in this slot.
   */
  leadingIcon?: ReactNode;
  /** Drawn after the label: a chevron, an external mark, a count. */
  trailingIcon?: ReactNode;
  /** Fills the line it is on. */
  block?: boolean | undefined;
  /**
   * Its words start on the line its box starts on: the padding and the edge
   * are taken back at the start, so only the hover ground and the focus ring
   * reach past them. For a GHOST button drawn as a value (a status chosen in
   * place, a face that opens a picker), which then starts on the same line as
   * the plain values above and below it, in a table column or a properties
   * rail. Its focus ring is drawn inside it, so a container's clip never cuts
   * it.
   */
  flush?: boolean | undefined;
  /**
   * Its words wrap onto more lines where its line is too narrow for them,
   * start-aligned, and the box never grows past its line: a name a person reads
   * whole, such as a plan step's Open and the place it opens.
   */
  wrap?: boolean | undefined;
  className?: string | undefined;
  children?: ReactNode;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonLook {
  /** Sets `aria-pressed`: a toggle that is on, such as a filter. */
  pressed?: boolean | undefined;
  /**
   * Mid-action. The spinner takes the leading icon's place, the label stays
   * put, and the press does nothing.
   *
   * NOT the native `disabled`, which takes focus away from the control the
   * reader just used and drops it on the page body, then refuses to give it
   * back when the action finishes. `aria-disabled` with `aria-busy` says the
   * same thing to a screen reader and leaves focus where it was.
   */
  loading?: boolean | undefined;
  /**
   * Unavailable, and why. It reads the same as `disabled` to a screen reader
   * and keeps its focus and its pointer events, which is the whole point: a
   * natively disabled button takes no hover and no focus, so the tooltip
   * explaining why "Review and save" cannot be pressed is unreachable by
   * exactly the reader who needs it. The reason is linked with
   * `aria-describedby`, so it is read after the name rather than instead of it.
   */
  disabledReason?: string | undefined;
  /**
   * The kit Tooltip on hover and keyboard focus: a hint of its own, then the
   * reason while held; or `true` for the reason alone. Shown and not read, since
   * the name and the reason already are. While held, a press opens it too.
   */
  tooltip?: string | boolean | undefined;
  /**
   * Render the single child element with the Button's styling merged onto it
   * instead of a native button, to put this look on a router's own Link while
   * keeping its navigation. Mirrors the Radix `asChild` API.
   *
   * Ignored by `loading`: a link has no pending state to show. A `shortcut`
   * is drawn and named on the child as it is on a button.
   */
  asChild?: boolean | undefined;
  /**
   * The keys that press it, as `Kbd` takes them (`['Mod', 'Enter']`,
   * `['Escape']`), drawn after the label in the button's own ink and spelled
   * for the reader's platform. For the one or two answers a dialog takes from
   * the keyboard, not for every button on a screen.
   *
   * The hint is hidden from assistive technology, so the name stays the
   * label, and the keys are named in `aria-keyshortcuts` unless the caller
   * sets that. The button draws and announces the shortcut; the caller binds
   * the key (`useShortcut`) and holds it while the button is loading or held.
   * While loading or held the hint stays drawn, so the button keeps its width.
   */
  shortcut?: readonly string[] | undefined;
}

function buttonClass(
  { variant = 'primary', size = 'medium', shape = 'square', block, flush, wrap, className }: ButtonLook,
  extra?: string,
) {
  return cx(
    'crewlet-btn',
    `crewlet-btn--${variant}`,
    `crewlet-btn--${size}`,
    `crewlet-btn--${shape}`,
    block && 'crewlet-btn--block',
    flush && 'crewlet-btn--flush',
    wrap && 'crewlet-btn--wrap',
    extra,
    className,
  );
}

/** The keys a button names, on this platform: none for an absent or empty list. */
function shortcutKeys(shortcut: readonly string[] | undefined) {
  if (shortcut === undefined || shortcut.length === 0) return undefined;
  const apple = isApplePlatform();
  return { keys: shortcut, apple, aria: ariaKeyshortcuts(shortcut, apple) };
}

type ShortcutKeys = ReturnType<typeof shortcutKeys>;

function Inner({
  leadingIcon,
  trailingIcon,
  loading,
  shortcut,
  children,
}: Pick<ButtonLook, 'leadingIcon' | 'trailingIcon' | 'children'> & { loading?: boolean; shortcut?: ShortcutKeys }) {
  return (
    <>
      {loading ? (
        <Spinner className="crewlet-btn__spinner" />
      ) : leadingIcon ? (
        <span className="crewlet-btn__icon">{leadingIcon}</span>
      ) : null}
      <span className="crewlet-btn__label">{children}</span>
      {shortcut ? (
        <Kbd keys={shortcut.keys} apple={shortcut.apple} tone="inherit" className="crewlet-btn__shortcut" aria-hidden="true" />
      ) : null}
      {trailingIcon ? <span className="crewlet-btn__icon">{trailingIcon}</span> : null}
    </>
  );
}

/**
 * The button recipe, spelled once for every element drawn as a button.
 *
 * IT FORWARDS EVERYTHING. A menu trigger needs `aria-haspopup`,
 * `aria-expanded`, `aria-controls`, a ref to hand focus back to and a
 * `tabIndex` of -1 when the keyboard reaches its actions another way; a list's
 * Move buttons need a ref and a name longer than their tooltip; a canvas node
 * needs a data attribute a stylesheet reads. Without those, each of them
 * hand-wrote the class list beside the primitive, and a recipe spelled in two
 * places is how the two drift apart.
 *
 * An icon-only button is named by its `title` unless `aria-label` names it
 * more precisely: "Move goal 2 of 3 up" where the tooltip says "Move up".
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'medium',
    shape = 'square',
    leadingIcon,
    trailingIcon,
    block,
    flush,
    wrap,
    className,
    type = 'button',
    asChild = false,
    loading = false,
    pressed,
    disabledReason,
    tooltip,
    disabled,
    onClick,
    title,
    shortcut,
    children,
    ...rest
  },
  ref,
) {
  const reasonId = useId();
  const keys = shortcutKeys(shortcut);
  const tip = typeof tooltip === 'string' ? heldHint(tooltip, disabledReason) : tooltip ? disabledReason : undefined;
  const look = { variant, size, shape, leadingIcon, trailingIcon, block, flush, wrap, className, children };
  const classes = buttonClass(look, loading ? 'crewlet-btn--loading' : undefined);

  if (asChild) {
    const child = Children.only(children);
    if (!isValidElement(child)) {
      throw new Error('Button with asChild expects exactly one valid React element child.');
    }
    const childEl = child as ReactElement<Record<string, unknown>>;
    // The caller's own keys win, on the Button or on the child.
    const named = rest['aria-keyshortcuts'] !== undefined || childEl.props['aria-keyshortcuts'] !== undefined;
    return cloneElement(
      childEl,
      {
        ...rest,
        ...(keys && !named ? { 'aria-keyshortcuts': keys.aria } : {}),
        title,
        className: cx(childEl.props['className'] as string | undefined, classes),
      },
      <Inner leadingIcon={leadingIcon} trailingIcon={trailingIcon} shortcut={keys}>
        {childEl.props['children'] as ReactNode}
      </Inner>,
    );
  }

  // Soft, never native: see `loading` and `disabledReason`.
  const inert = loading || disabledReason !== undefined;
  const button = (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled}
      title={title}
      aria-label={rest['aria-label'] ?? (children === undefined ? title : undefined)}
      aria-pressed={pressed}
      aria-busy={loading || undefined}
      aria-disabled={inert || undefined}
      aria-keyshortcuts={rest['aria-keyshortcuts'] ?? keys?.aria}
      aria-describedby={disabledReason === undefined ? rest['aria-describedby'] : cx(rest['aria-describedby'], reasonId)}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (inert) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
    >
      <Inner leadingIcon={leadingIcon} trailingIcon={trailingIcon} loading={loading} shortcut={keys}>
        {children}
      </Inner>
    </button>
  );
  return (
    <>
      {tip ? <Tooltip content={tip} describes={false} pressOpens={disabledReason !== undefined}>{button}</Tooltip> : button}
      {disabledReason === undefined ? null : <VisuallyHidden id={reasonId}>{disabledReason}</VisuallyHidden>}
    </>
  );
});

export interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement>, ButtonLook {
  href: string;
  /**
   * Leaves the application. Opens a tab and withholds the referrer and the
   * opener, which a link to somebody else's site must never be without, and
   * draws the mark that says so unless the caller supplies its own trailing
   * icon or turns it off.
   */
  external?: boolean | undefined;
}

/**
 * A link drawn as a button: it goes somewhere rather than doing something.
 *
 * An action that navigates has to be a real anchor, so it can be opened in a
 * tab, copied, and read as a link. It wears exactly the class list the
 * matching Button wears, because it used to be a hand-written anchor carrying
 * the recipe at each call site.
 *
 * There is deliberately no `asChild` here and no `loading`: `asChild` would
 * push `target` and `rel` back out to every call site, and a link has no
 * pending state.
 */
export const ButtonLink = forwardRef<HTMLAnchorElement, ButtonLinkProps>(function ButtonLink(
  {
    variant = 'primary',
    size = 'medium',
    shape = 'square',
    leadingIcon,
    trailingIcon,
    block,
    flush,
    wrap,
    className,
    external = false,
    title,
    children,
    ...rest
  },
  ref,
) {
  const trailing = trailingIcon ?? (external ? <ExternalLinkGlyph size="sm" /> : undefined);
  return (
    <a
      {...rest}
      ref={ref}
      className={buttonClass({ variant, size, shape, block, flush, wrap, className })}
      title={title}
      aria-label={rest['aria-label'] ?? (children === undefined ? title : undefined)}
      target={external ? '_blank' : rest.target}
      rel={external ? 'noreferrer' : rest.rel}
    >
      <Inner leadingIcon={leadingIcon} trailingIcon={trailing}>
        {children}
      </Inner>
    </a>
  );
});
