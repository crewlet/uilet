import { useEffect, useId, useRef, type HTMLAttributes, type ReactNode } from 'react';
import { Button } from '../Button/index.js';
import { CopyButton } from '../Copyable/index.js';
import { cx } from '../utils/cx.js';

/** Every string the block draws itself. */
export interface SecretRevealLabels {
  /** The copy control at rest. */
  copy: string;
  /** The copy control once the value is on the clipboard. */
  copied: string;
  /** The copy control when the browser refused. */
  copyFailed: string;
  /** Read out once the value is on the clipboard. */
  copiedMessage: string;
  /** Read out when the browser refused. */
  failedMessage: string;
  /** The control that puts the block away, drawn with `onDone`. */
  done: string;
}

export const SECRET_REVEAL_LABELS: SecretRevealLabels = {
  copy: 'Copy',
  copied: 'Copied',
  copyFailed: 'Copy failed',
  copiedMessage: 'copied to the clipboard',
  failedMessage: 'the browser refused the clipboard',
  done: 'Done',
};

export interface SecretRevealProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'children'> {
  /** The secret, drawn whole in mono and copied as it is. */
  value: string;
  /** The block's heading and its name: what the value is, and that it shows once. */
  title: ReactNode;
  /** A line under the title: where the value goes, or what it can do. */
  description?: ReactNode;
  /**
   * Puts the block away: a Done after Copy. The value cannot be shown again
   * after it. The host moves focus here, to what stands in the block's place,
   * since the control that held it is gone.
   */
  onDone?: (() => void) | undefined;
  /**
   * Moves focus to Copy as the block appears, so the reader lands on it and
   * hears the block's name. On by default; off where the host moves focus itself.
   */
  focusOnMount?: boolean | undefined;
  labels?: Partial<SecretRevealLabels> | undefined;
}

/**
 * A secret shown once (a new API token), with Copy and Done.
 *
 * THE VALUE IS DRAWN WHOLE, never cut, since a cut token copied by hand is a
 * token that fails. It breaks anywhere rather than running past the block,
 * and it is never put on a title or an attribute.
 *
 * FOCUS LANDS ON COPY as the block appears: the block arrives in answer to a
 * press, and a live region inserted with its words already in it is one most
 * screen readers never announce.
 */
export function SecretReveal({
  value,
  title,
  description,
  onDone,
  focusOnMount = true,
  labels: overrides,
  className,
  ...rest
}: SecretRevealProps) {
  const labels = { ...SECRET_REVEAL_LABELS, ...overrides };
  const id = useId();
  const actions = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusOnMount) actions.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [focusOnMount]);

  return (
    <div
      {...rest}
      role="group"
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      className={cx('crewlet-secret-reveal', className)}
    >
      <div className="crewlet-secret-reveal__text">
        <span id={`${id}-title`} className="crewlet-secret-reveal__title">
          {title}
        </span>
        {description ? (
          <span id={`${id}-description`} className="crewlet-secret-reveal__description">
            {description}
          </span>
        ) : null}
        <code className="crewlet-secret-reveal__value">{value}</code>
      </div>
      <div ref={actions} className="crewlet-secret-reveal__actions">
        <CopyButton
          text={value}
          variant="primary"
          label={labels.copy}
          copiedLabel={labels.copied}
          failedLabel={labels.copyFailed}
          copiedMessage={labels.copiedMessage}
          failedMessage={labels.failedMessage}
        />
        {onDone ? (
          <Button size="small" variant="ghost" onClick={onDone}>
            {labels.done}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
