import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes } from 'react';
import { CheckGlyph, ChevronDownGlyph, ChevronRightGlyph, MinusGlyph, XGlyph } from '@crewlethq/icons/glyphs';
import { useAnnouncer } from '../Announcer/index.js';
import { Spinner } from '../Spinner/index.js';
import { StatusDot } from '../StatusDot/index.js';
import { Tag } from '../Tag/index.js';
import { cx } from '../utils/cx.js';
import type { Tone } from '../utils/tone.js';
import { VisuallyHidden } from '../VisuallyHidden/index.js';
import type { StepperStep } from './Stepper.js';

/**
 * Where one step of a plan stands (`variant="plan"`), each step on its own:
 * `next` is the one to do now, `waiting` waits on an earlier step,
 * `in-progress` is being done, `checking` is being verified, and `failed` is
 * a check that found it not done yet.
 */
export type StepperPlanState =
  | 'done'
  | 'next'
  | 'waiting'
  | 'in-progress'
  | 'checking'
  | 'failed'
  | 'optional'
  | 'skipped';

export const STEPPER_PLAN_STATES = [
  'done',
  'next',
  'waiting',
  'in-progress',
  'checking',
  'failed',
  'optional',
  'skipped',
] as const satisfies readonly StepperPlanState[];

/** The words each state is shown and said with: "Turn Google Play on, Next". */
export type StepperPlanLabels = Record<StepperPlanState, string>;

export const STEPPER_PLAN_LABELS: StepperPlanLabels = {
  done: 'Done',
  next: 'Next',
  waiting: 'Waiting',
  'in-progress': 'In progress',
  checking: 'Checking',
  failed: 'Failed',
  optional: 'Optional',
  skipped: 'Skipped',
};

/** The states the current step may be in: the ones a reader acts on or watches. */
const ACTIVE: ReadonlySet<StepperPlanState> = new Set(['next', 'in-progress', 'checking', 'failed']);

const TAG_TONE: Record<StepperPlanState, Tone> = {
  done: 'success',
  next: 'brand',
  waiting: 'neutral',
  'in-progress': 'info',
  checking: 'info',
  failed: 'danger',
  optional: 'neutral',
  skipped: 'neutral',
};

/** Each step's state: its own, or by position against the current step (`at`). */
export function planStates(steps: readonly StepperStep[], at: number): StepperPlanState[] {
  return steps.map((step, index) => step.state ?? (index < at ? 'done' : index === at ? 'next' : 'waiting'));
}

/** Refuses a current step whose own state says it is not under way. */
export function checkPlanCurrent(steps: readonly StepperStep[], at: number): void {
  const state = at < steps.length ? planStates(steps, at)[at] : undefined;
  if (state !== undefined && !ACTIVE.has(state)) {
    throw new RangeError(
      `Stepper plan step "${steps[at]!.id}" is current, so it must be next, in-progress, checking or failed; it is ${state}`,
    );
  }
}

function PlanMark({ state, index }: { state: StepperPlanState; index: number }) {
  switch (state) {
    case 'done':
      return <CheckGlyph size="xs" className="crewlet-stepper__check" />;
    case 'next':
      return <StatusDot tone="brand" className="crewlet-stepper__dot" />;
    case 'in-progress':
      return <StatusDot tone="info" pulse className="crewlet-stepper__dot" />;
    case 'checking':
      return <Spinner size="xs" />;
    case 'failed':
      return <XGlyph size="xs" />;
    case 'skipped':
      return <MinusGlyph size="xs" />;
    default:
      return <span className="crewlet-stepper__number">{index + 1}</span>;
  }
}

export interface StepperPlanProps {
  steps: readonly StepperStep[];
  /** The current step's index, or `steps.length` when none is current. */
  at: number;
  label: string;
  stateLabels?: Partial<StepperPlanLabels> | undefined;
  collapseDone: boolean;
  attributes: HTMLAttributes<HTMLOListElement>;
}

/** The plan form of `Stepper`; see `variant` there. */
export function StepperPlan({ steps, at, label, stateLabels, collapseDone, attributes }: StepperPlanProps) {
  const words = useMemo(() => (stateLabels ? { ...STEPPER_PLAN_LABELS, ...stateLabels } : STEPPER_PLAN_LABELS), [stateLabels]);
  const states = useMemo(() => planStates(steps, at), [steps, at]);
  const base = useId();
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const labels = useRef(new Map<string, HTMLElement>());
  const said = useRef<ReadonlyMap<string, StepperPlanState> | null>(null);
  const announce = useAnnouncer();

  // Say each step whose state changed since the last render, never on the first.
  useEffect(() => {
    const now = new Map(steps.map((step, index) => [step.id, states[index]!]));
    const before = said.current;
    said.current = now;
    if (before === null) return;
    const lines: string[] = [];
    for (const [id, state] of now) {
      const was = before.get(id);
      if (was === undefined || was === state) continue;
      const text = labels.current.get(id)?.textContent?.trim();
      if (text) lines.push(`${text}, ${words[state]}`);
    }
    if (lines.length > 0) announce(lines.join('. '));
  }, [steps, states, words, announce]);

  const toggle = (id: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    // The role is restated for WebKit, which drops it from a list with no markers.
    // eslint-disable-next-line jsx-a11y/no-redundant-roles
    <ol
      {...attributes}
      role="list"
      className={cx('crewlet-stepper', 'crewlet-stepper--vertical', 'crewlet-stepper--plan', attributes.className)}
      aria-label={label}
    >
      {steps.map((step, index) => {
        const state = states[index]!;
        const current = index === at;
        const id = `${base}-${index}`;
        const hasBody = step.body !== undefined && step.body !== null && step.body !== false;
        const collapsible = collapseDone && state === 'done' && hasBody;
        const shown = !collapsible || open.has(step.id);
        const title = (
          <>
            <span id={`${id}-name`} className="crewlet-stepper__label">
              <span
                ref={(element) => {
                  if (element) labels.current.set(step.id, element);
                  else labels.current.delete(step.id);
                }}
              >
                {step.label}
              </span>
              <VisuallyHidden>,</VisuallyHidden>
            </span>
            <span id={`${id}-state`} className="crewlet-stepper__state">
              <Tag size="xs" variant={TAG_TONE[state]}>
                {words[state]}
              </Tag>
            </span>
            {collapsible ? (
              shown ? (
                <ChevronDownGlyph size="xs" className="crewlet-stepper__chevron" />
              ) : (
                <ChevronRightGlyph size="xs" className="crewlet-stepper__chevron" />
              )
            ) : null}
          </>
        );
        return (
          <li
            key={step.id}
            className={cx(
              'crewlet-stepper__step',
              `crewlet-stepper__step--${state}`,
              current && 'crewlet-stepper__step--current',
            )}
            aria-current={current ? 'step' : undefined}
            aria-labelledby={`${id}-name ${id}-state`}
          >
            <div className="crewlet-stepper__row">
              <span className="crewlet-stepper__mark" aria-hidden="true">
                <PlanMark state={state} index={index} />
              </span>
              <div className="crewlet-stepper__text">
                {collapsible ? (
                  <button
                    type="button"
                    className="crewlet-stepper__title crewlet-stepper__toggle"
                    aria-labelledby={`${id}-name ${id}-state`}
                    aria-expanded={shown}
                    aria-controls={`${id}-body`}
                    onClick={() => toggle(step.id)}
                  >
                    {title}
                  </button>
                ) : (
                  <span className="crewlet-stepper__title">{title}</span>
                )}
                {step.description ? <span className="crewlet-stepper__description">{step.description}</span> : null}
                {hasBody ? (
                  <div id={`${id}-body`} className="crewlet-stepper__body" hidden={!shown}>
                    {step.body}
                  </div>
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
