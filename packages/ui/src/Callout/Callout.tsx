import { useId, useState, type HTMLAttributes, type ReactNode } from 'react';
import {
  ChevronDownGlyph,
  CircleAlertGlyph,
  CircleCheckGlyph,
  InfoGlyph,
  TriangleAlertGlyph,
  XGlyph,
} from '@crewlethq/icons/glyphs';
import { IconButton } from '../IconButton/index.js';
import { cx } from '../utils/cx.js';
import type { Tone } from '../utils/tone.js';

/**
 * The tones a callout speaks in.
 *
 * `brand` is deliberately not one of them. The accent means "where the reader
 * is", and a banner is never that: an accented strip across a screen claims
 * the reader's own position for a sentence about the system.
 */
export type CalloutVariant = Exclude<Tone, 'brand'>;

/**
 * A card in the content flow, or a strip across the surface it heads.
 *
 * `banner` is full bleed with no radius and only a bottom border, for the
 * place a shell puts one: above a screen's content, against the edges, where a
 * rounded card would leave a gutter of page colour down both sides.
 */
export type CalloutLayout = 'card' | 'banner';

/**
 * How loudly the tone is drawn.
 *
 * `tinted` (the default) is the tone's soft fill behind the tone's ink: a
 * sentence the screen is saying. `quiet` keeps the tone on the glyph and the
 * leading edge alone, with the words in the page's own ink on a quiet
 * surface, for a callout that holds a READING: a reviewer's reasons, a list
 * of findings. A full tint behind several paragraphs outshouts the controls
 * beside it, and the tone's ink on every line makes each of them a warning.
 */
export type CalloutAppearance = 'tinted' | 'quiet';

export interface CalloutProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  variant?: CalloutVariant | undefined;
  /**
   * The callout's heading, drawn in bold on its own line above the message.
   *
   * A LINE OF ITS OWN, not a lead-in. Run on the same line as the body, the
   * title and the first sentence read as one run-on sentence ("You were signed
   * out Your session ended"), and the reader had to find where one stopped.
   */
  title?: ReactNode;
  /** A glyph replacing the variant's own. A component, not a name. */
  icon?: ReactNode;
  layout?: CalloutLayout | undefined;
  appearance?: CalloutAppearance | undefined;
  /**
   * The controls at the trailing edge: "Reconnect", or several in a fragment
   * (Accept and Decline), drawn as one row a step apart that wraps, and moved
   * under the text in a narrow callout.
   */
  action?: ReactNode;
  /** Puts the callout away: an X after the action. Only where the reader may. */
  onDismiss?: (() => void) | undefined;
  /** The X's name for a screen reader. */
  dismissLabel?: string | undefined;
  /**
   * Announce this when it appears. OFF by default, which is the change from
   * 0.2.0: every static banner on a screen was a live region, so a screen
   * reader arriving at a page read out each of them in turn, and one that had
   * been on the page for an hour was announced as news. Set it on a callout
   * that appears IN RESPONSE to something, and use `role="alert"` for the one
   * that must interrupt.
   */
  live?: 'polite' | 'assertive' | undefined;
  /**
   * The title becomes the button that shows and hides the message, so the
   * callout rests as one line. Closed by default; needs a `title`.
   */
  collapsible?: boolean | undefined;
  /** A collapsible callout's open state, controlled. */
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Keeps the reader's open or closed choice in `localStorage` under this key, from the application's registry. */
  storageKey?: string | undefined;
  /** The words after a collapsible title, closed and open. */
  showLabel?: string | undefined;
  hideLabel?: string | undefined;
}

/**
 * The glyph each tone renders when the caller passes none.
 *
 * IT IS NOT DECORATION. Under deuteranopia the warning and danger hues move
 * towards one another, and the whole rule that colour is never the only
 * carrier rests on something else in the box saying which of them this is. A
 * callout has no label of its own the way a Tag does, so the glyph is it, and
 * there is no way to turn it off.
 */
const GLYPHS: Record<CalloutVariant, ReactNode> = {
  neutral: <InfoGlyph size="md" />,
  info: <InfoGlyph size="md" />,
  success: <CircleCheckGlyph size="md" />,
  warning: <TriangleAlertGlyph size="md" />,
  danger: <CircleAlertGlyph size="md" />,
};

/**
 * A status in the content flow: an unreachable backend, a permission gate, a
 * destructive action about to happen.
 *
 * It stays until the condition clears, which is what separates it from a
 * toast. Anything a reader would want to find again must not be a toast; and
 * anything that is the OUTCOME of a press they just made should not be a
 * callout they have to go looking for.
 */
export function Callout({
  variant = 'info',
  title,
  icon,
  layout = 'card',
  appearance = 'tinted',
  action,
  onDismiss,
  dismissLabel = 'Dismiss',
  live,
  collapsible = false,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  storageKey,
  showLabel = 'Review',
  hideLabel = 'Hide',
  className,
  children,
  ...rest
}: CalloutProps) {
  const id = useId();
  const [stored, setStored] = useState(() => readStoredOpen(storageKey) ?? defaultOpen);
  const folds = collapsible && title != null && title !== false && title !== '';
  const open = !folds || (controlledOpen ?? stored);
  const toggle = () => {
    const next = !open;
    if (controlledOpen === undefined) setStored(next);
    writeStoredOpen(storageKey, next);
    onOpenChange?.(next);
  };
  return (
    <div
      {...rest}
      aria-live={live}
      className={cx(
        'crewlet-callout',
        `crewlet-callout--${variant}`,
        `crewlet-callout--${layout}`,
        appearance === 'quiet' && 'crewlet-callout--quiet',
        folds && 'crewlet-callout--collapsible',
        className,
      )}
      data-state={folds ? (open ? 'open' : 'closed') : undefined}
    >
      <span className="crewlet-callout__icon" aria-hidden>
        {icon ?? GLYPHS[variant]}
      </span>
      <div className="crewlet-callout__content">
        {folds ? (
          <>
            <button
              type="button"
              className="crewlet-callout__toggle"
              aria-expanded={open}
              aria-controls={`${id}-body`}
              onClick={toggle}
            >
              <span className="crewlet-callout__title">{title}</span>{' '}
              <span className="crewlet-callout__toggle-words">{open ? hideLabel : showLabel}</span>
              <ChevronDownGlyph className="crewlet-callout__chevron" size="sm" />
            </button>
            <div id={`${id}-body`} className="crewlet-callout__body" hidden={!open}>
              {children}
            </div>
          </>
        ) : (
          <>
            {title ? <span className="crewlet-callout__title">{title}</span> : null}
            {children}
          </>
        )}
      </div>
      {action || onDismiss ? (
        <div className="crewlet-callout__action">
          {action}
          {onDismiss ? (
            <IconButton
              className="crewlet-callout__dismiss"
              label={dismissLabel}
              icon={<XGlyph size="sm" />}
              size="sm"
              onClick={onDismiss}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** The stored choice, or undefined where none is stored or storage cannot be read. */
function readStoredOpen(key: string | undefined): boolean | undefined {
  if (!key) return undefined;
  try {
    const value = globalThis.localStorage?.getItem(key);
    return value === 'open' ? true : value === 'closed' ? false : undefined;
  } catch {
    return undefined;
  }
}

function writeStoredOpen(key: string | undefined, open: boolean): void {
  if (!key) return;
  try {
    globalThis.localStorage?.setItem(key, open ? 'open' : 'closed');
  } catch {
    // The choice still holds for this screen.
  }
}
