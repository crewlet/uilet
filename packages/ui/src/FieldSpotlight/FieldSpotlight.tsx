import { useId, useImperativeHandle, useRef, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import { prefersReducedMotion } from '../MediaMatch/index.js';
import { cx } from '../utils/cx.js';

/** `accent` while an assistant points at or fills the field, `success` once its value is saved. */
export type FieldSpotlightTone = 'accent' | 'success';

export interface FieldSpotlightRevealOptions {
  /** Move focus to the field's first control as well. True by default. */
  focus?: boolean | undefined;
}

export interface FieldSpotlightHandle {
  /** Scrolls the field to the middle of its scroller and, by default, focuses its first control. */
  reveal: (options?: FieldSpotlightRevealOptions) => void;
}

export interface FieldSpotlightProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The short label pinned above the field's end: "Ask Crewlet: paste your key here". It never wraps. */
  label: ReactNode;
  /** Draws the ring and the label. Off, the field is drawn as it was and stays mounted. True by default. */
  active?: boolean | undefined;
  tone?: FieldSpotlightTone | undefined;
  /** The ring breathes while the field is being filled, and holds still under reduced motion. */
  pulse?: boolean | undefined;
  /** Hugs a control that sizes to its content (a switch, a button) instead of spanning the row. */
  inline?: boolean | undefined;
  /** The label's id. Pass it to the control's `aria-describedby` (`FormField`'s `describedBy`). */
  labelId?: string | undefined;
  ref?: Ref<FieldSpotlightHandle> | undefined;
  /** The control, without its label or its help and error lines, which the ring must not cover. */
  children: ReactNode;
}

const FOCUSABLE = [
  'input:not([disabled]):not([type="hidden"])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  'button:not([disabled])',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * An accent ring and a short pinned label round a form control that an
 * assistant is filling or pointing at.
 *
 * NOTHING MOVES: the ring is an outline in the 4px a form field leaves
 * between its control and its help line, and the label is pinned over the
 * end of the label row above, so the control, its hint and its error stay
 * where they were and stay readable. The label comes before the control in
 * reading order, and `labelId` lets the control be described by it.
 */
export function FieldSpotlight({
  label,
  active = true,
  tone = 'accent',
  pulse = false,
  inline = false,
  labelId,
  ref,
  className,
  children,
  ...rest
}: FieldSpotlightProps) {
  const autoId = useId();
  const root = useRef<HTMLDivElement | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      reveal: ({ focus = true } = {}) => {
        const element = root.current;
        if (!element) return;
        if (focus) element.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
        element.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      },
    }),
    [],
  );

  return (
    <div
      {...rest}
      ref={root}
      className={cx(
        'crewlet-field-spotlight',
        inline && 'crewlet-field-spotlight--inline',
        active && `crewlet-field-spotlight--${tone}`,
        active && pulse && 'crewlet-field-spotlight--pulse',
        className,
      )}
    >
      {active ? (
        <span id={labelId ?? autoId} className="crewlet-field-spotlight__label">
          {label}
        </span>
      ) : null}
      {children}
    </div>
  );
}
