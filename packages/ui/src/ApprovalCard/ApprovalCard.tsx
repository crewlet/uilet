import { useId, useLayoutEffect, useRef, type HTMLAttributes, type ReactNode } from 'react';
import { KeyGlyph, LockGlyph, TriangleAlertGlyph } from '@crewlethq/icons/glyphs';
import { Button } from '../Button/index.js';
import { Card } from '../Card/index.js';
import { ReceiptStrip } from '../ReceiptStrip/index.js';
import { Spinner } from '../Spinner/index.js';
import { VisuallyHidden } from '../VisuallyHidden/index.js';
import { cx } from '../utils/cx.js';

/**
 * Where the change stands: `ready` (waiting on the person's choice),
 * `waiting` (chosen, and waiting on something outside the card, such as a
 * payment page or a confirmation), `busy` (being carried out) and `done`.
 */
export type ApprovalState = 'ready' | 'waiting' | 'busy' | 'done';

export const APPROVAL_STATES = ['ready', 'waiting', 'busy', 'done'] as const satisfies readonly ApprovalState[];

/** `warning` for a row that says something the person should weigh before choosing. */
export type ApprovalRowTone = 'default' | 'warning';

/** One line of what the change does: what it is about and what it says. */
export interface ApprovalRow {
  /** Stable within the card. */
  key: string;
  /** What the row is about, in a word or two: "Now", "Charged", "Who is told". */
  label: ReactNode;
  value: ReactNode;
  tone?: ApprovalRowTone | undefined;
}

/**
 * The confirmation the primary action asks for, drawn as its leading glyph
 * and read as its description. The card only says so: the host runs the step.
 */
export type ApprovalConfirm = 'passkey' | 'code';

export interface ApprovalAction {
  /** Named for its effect: "Raise the limit", never a bare "OK". */
  label: string;
  onAction: () => void;
  confirm?: ApprovalConfirm | undefined;
  /**
   * The keys that press it, as `Button`'s `shortcut` takes them (`['Enter']`):
   * drawn as a hint and named in `aria-keyshortcuts`. The host binds the key
   * where focus is not already on the button.
   */
  shortcut?: readonly string[] | undefined;
}

/** Another way to answer, such as a different amount or keeping things as they are. */
export interface ApprovalAlternative {
  /** Stable within the card; the label when left out. */
  key?: string | undefined;
  label: string;
  onAction: () => void;
}

export interface ApprovalCardLabels {
  /** The line beside the choices while the card waits on the person. */
  note: string;
  cancel: string;
  /** Cancel while the change waits on something outside the card. */
  cancelWaiting: string;
  /** Why the other choices are held while the change is carried out. */
  busy: string;
  /** The strip of a done card with no `receipt`. */
  done: string;
  /** Read before the value of a `warning` row. */
  warning: string;
  /** Read as the primary's description when it asks for a passkey. */
  passkey: string;
  /** Read as the primary's description when it asks for a code. */
  code: string;
}

export const APPROVAL_CARD_LABELS: ApprovalCardLabels = {
  note: 'Nothing changes until you choose.',
  cancel: 'Cancel',
  cancelWaiting: 'Cancel',
  busy: 'The change is being carried out',
  done: 'Done.',
  warning: 'Warning',
  passkey: 'Asks for your passkey',
  code: 'Asks for a confirmation code',
};

export interface ApprovalCardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** The change in one sentence-case line: "Raise the monthly limit". */
  title: string;
  /** Where it applies, beside the title. */
  subtitle?: ReactNode;
  /** What the change does, one row each, in the host's words. */
  rows: readonly ApprovalRow[];
  /** The primary action. Left out on a card that only offers alternatives. */
  action?: ApprovalAction | undefined;
  alternatives?: readonly ApprovalAlternative[] | undefined;
  onCancel: () => void;
  /** `ready` by default; see `ApprovalState`. */
  state?: ApprovalState | undefined;
  /** What the change waits on, said in `waiting` with a spinner and announced politely. */
  waitingMessage?: ReactNode;
  /** Cancel while `waiting`; `onCancel` when left out. */
  onCancelWaiting?: (() => void) | undefined;
  /**
   * Why the primary cannot be taken now (the service that would carry it out
   * is not answering, say). The primary is held soft disabled and described
   * by this sentence, which is also drawn above the choices. Cancel stays.
   */
  disabledReason?: string | undefined;
  /** Replaces `labels.note` beside the choices; `null` draws no line. */
  note?: ReactNode;
  /** What was done, for a `done` card. */
  receipt?: ReactNode;
  labels?: Partial<ApprovalCardLabels> | undefined;
}

const CONFIRM_GLYPHS: Record<ApprovalConfirm, typeof KeyGlyph> = { passkey: KeyGlyph, code: LockGlyph };

/**
 * A change that waits for the person's approval: a title, what it does as
 * rows of label and value, and the choices (the primary action, alternatives
 * and Cancel) beside a line saying nothing changes until one is chosen.
 *
 * THE PRIMARY COMES FIRST in the foot, so a host that moves focus into the
 * card (an ask panel's proposal slot) lands on it, and Enter presses it.
 *
 * WAITING IS ITS OWN STATE. Once chosen, a change can wait on a payment page
 * or a confirmation elsewhere: the primary leaves, the message is announced
 * politely, and the card offers its alternatives and its own Cancel.
 *
 * FOCUS IS NEVER DROPPED. When the control holding focus leaves with a change
 * of state, focus moves to the first choice left, or to the done strip.
 */
export function ApprovalCard({
  title,
  subtitle,
  rows,
  action,
  alternatives = [],
  onCancel,
  state = 'ready',
  waitingMessage,
  onCancelWaiting,
  disabledReason,
  note,
  receipt,
  labels: overrides,
  className,
  ...rest
}: ApprovalCardProps) {
  const labels = overrides ? { ...APPROVAL_CARD_LABELS, ...overrides } : APPROVAL_CARD_LABELS;
  const uid = useId();
  const cardId = rest.id ?? `${uid}-card`;
  const confirmId = `${uid}-confirm`;
  const busy = state === 'busy';
  const waiting = state === 'waiting';
  const done = state === 'done';
  const held = busy ? labels.busy : undefined;
  const blocked = state === 'ready' && disabledReason ? disabledReason : undefined;

  // WHETHER FOCUS WAS IN THE CARD as its state changed, read during that
  // render: by the time an effect runs, a removed button has dropped it.
  const previous = useRef(state);
  const regain = useRef(false);
  if (previous.current !== state) {
    previous.current = state;
    if (typeof document !== 'undefined') {
      regain.current = document.getElementById(cardId)?.contains(document.activeElement) ?? false;
    }
  }
  useLayoutEffect(() => {
    if (!regain.current) return;
    regain.current = false;
    const holder = document.activeElement;
    if (holder && holder !== document.body) return;
    const card = document.getElementById(cardId);
    card?.querySelector<HTMLElement>('.crewlet-approval-card__choices button, .crewlet-approval-card__done')?.focus({
      preventScroll: true,
    });
  }, [state, cardId]);

  const Confirm = action?.confirm ? CONFIRM_GLYPHS[action.confirm] : undefined;
  const shownNote = note === undefined ? labels.note : note;

  return (
    <Card
      {...rest}
      id={cardId}
      as="section"
      aria-busy={busy || undefined}
      className={cx('crewlet-approval-card', `crewlet-approval-card--${state}`, className)}
      data-state={state}
    >
      <Card.Header divided subtitle={subtitle}>
        <Card.Title>{title}</Card.Title>
      </Card.Header>
      <Card.Body className="crewlet-approval-card__body">
        {rows.length === 0 ? null : (
          <dl className="crewlet-approval-card__rows">
            {rows.map((row) => {
              const warn = row.tone === 'warning';
              return (
                <div
                  key={row.key}
                  className={cx('crewlet-approval-card__row', warn && 'crewlet-approval-card__row--warning')}
                >
                  <dt className="crewlet-approval-card__label">
                    {warn ? <TriangleAlertGlyph size="xs" aria-hidden="true" /> : null}
                    {row.label}
                  </dt>
                  <dd className="crewlet-approval-card__value">
                    {warn ? <VisuallyHidden>{`${labels.warning}: `}</VisuallyHidden> : null}
                    {row.value}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
        {/* ONE POLITE REGION, kept until the card is done, so a wait that
            begins after the card arrived is heard. */}
        {done ? null : (
          <div role="status" className={cx('crewlet-approval-card__wait', !waiting && 'crewlet-visually-hidden')}>
            {waiting ? (
              <>
                <Spinner size="xs" />
                <span>{waitingMessage}</span>
              </>
            ) : null}
          </div>
        )}
      </Card.Body>
      {done ? (
        <Card.Footer padding="none" className="crewlet-approval-card__strip">
          <ReceiptStrip tone="success" tabIndex={-1} className="crewlet-approval-card__done">
            {receipt ?? labels.done}
          </ReceiptStrip>
        </Card.Footer>
      ) : (
        <Card.Footer className="crewlet-approval-card__foot">
          {/* SHOWN, NOT READ TWICE: the primary carries it as its description. */}
          {blocked === undefined ? null : (
            <p className="crewlet-approval-card__blocked" aria-hidden="true">
              <TriangleAlertGlyph size="xs" />
              {blocked}
            </p>
          )}
          <div className="crewlet-approval-card__choices">
            {action === undefined || waiting ? null : (
              <Button
                variant="primary"
                className="crewlet-approval-card__primary"
                leadingIcon={Confirm ? <Confirm /> : undefined}
                loading={busy}
                disabledReason={blocked}
                shortcut={blocked === undefined ? action.shortcut : undefined}
                aria-describedby={Confirm ? confirmId : undefined}
                onClick={action.onAction}
              >
                {action.label}
              </Button>
            )}
            {alternatives.map((alternative) => (
              <Button
                key={alternative.key ?? alternative.label}
                variant="secondary"
                disabledReason={held}
                onClick={alternative.onAction}
              >
                {alternative.label}
              </Button>
            ))}
            <Button
              variant="ghost"
              disabledReason={held}
              onClick={waiting ? (onCancelWaiting ?? onCancel) : onCancel}
            >
              {waiting ? labels.cancelWaiting : labels.cancel}
            </Button>
          </div>
          {state !== 'ready' || shownNote === null || shownNote === false ? null : (
            <p className="crewlet-approval-card__note">{shownNote}</p>
          )}
          {action?.confirm ? (
            <VisuallyHidden id={confirmId}>{labels[action.confirm]}</VisuallyHidden>
          ) : null}
        </Card.Footer>
      )}
    </Card>
  );
}
