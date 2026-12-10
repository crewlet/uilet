import type { HTMLAttributes } from 'react';
import { cx } from '../utils/cx.js';

/** Where the run stands: under way at `current`, stopped there, or finished. */
export type StepCountState = 'active' | 'failed' | 'done';

/** Every string the count draws itself. */
export interface StepCountLabels {
  /** The count in words: "Step 2 of 4". */
  count: (current: number, total: number) => string;
  /** Drawn after the count when the run stopped at its step. */
  failed: string;
  /** Drawn after the count when every step is done. */
  done: string;
}

export const STEP_COUNT_LABELS: StepCountLabels = {
  count: (current, total) => `Step ${current} of ${total}`,
  failed: 'Failed',
  done: 'Done',
};

/** Past this many steps the pips are left out and the words carry the count alone. */
const MAX_PIPS = 12;

export interface StepCountProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The step under way, from 1. Held within 1 and `total`. */
  current: number;
  /** How many steps there are, at least 1. */
  total: number;
  /** `active` by default. */
  state?: StepCountState | undefined;
  /** A pip per step before the words. On by default; at most twelve are drawn. */
  pips?: boolean | undefined;
  labels?: Partial<StepCountLabels> | undefined;
}

/**
 * Where a run stands, inline in a row: a pip per step and "Step 2 of 4".
 *
 * THE WORDS CARRY IT. The pips are decoration beside them, hidden from a
 * screen reader, and a stopped or finished run says so in words as well as
 * in its tone.
 */
export function StepCount({
  current,
  total,
  state = 'active',
  pips = true,
  labels: overrides,
  className,
  ...rest
}: StepCountProps) {
  const labels = { ...STEP_COUNT_LABELS, ...overrides };
  const whole = Math.max(1, Math.floor(Number.isFinite(total) ? total : 1));
  const at = state === 'done' ? whole : Math.min(whole, Math.max(1, Math.floor(Number.isFinite(current) ? current : 1)));
  const outcome = state === 'failed' ? labels.failed : state === 'done' ? labels.done : null;
  return (
    <span {...rest} className={cx('crewlet-step-count', `crewlet-step-count--${state}`, className)}>
      {pips && whole <= MAX_PIPS ? (
        <span className="crewlet-step-count__pips" aria-hidden="true">
          {Array.from({ length: whole }, (_, index) => (
            <span
              key={index}
              className={cx(
                'crewlet-step-count__pip',
                index + 1 < at || state === 'done'
                  ? 'crewlet-step-count__pip--done'
                  : index + 1 === at
                    ? 'crewlet-step-count__pip--current'
                    : undefined,
              )}
            />
          ))}
        </span>
      ) : null}
      <span className="crewlet-step-count__words">{labels.count(at, whole)}</span>
      {outcome ? <span className="crewlet-step-count__outcome">{outcome}</span> : null}
    </span>
  );
}
