import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes } from 'react';
import { CheckGlyph, ChevronDownGlyph, ChevronRightGlyph, ClockGlyph, MinusGlyph, XGlyph } from '@crewlethq/icons/glyphs';
import { useAnnouncer } from '../Announcer/index.js';
import { Spinner } from '../Spinner/index.js';
import { StatusDot } from '../StatusDot/index.js';
import { Tag } from '../Tag/index.js';
import { cx } from '../utils/cx.js';
import type { Tone } from '../utils/tone.js';
import { VisuallyHidden } from '../VisuallyHidden/index.js';
import type { StepperRemovedStep, StepperStateTags, StepperStep } from './Stepper.js';

/**
 * Where one step of a plan stands (`variant="plan"`), each step on its own:
 * `next` is the one to do now, `waiting` waits on an earlier step,
 * `in-progress` is being done, `checking` is being verified, `failed` is a
 * check that found it not done yet, `set-aside` is put off until a time (see
 * `until`), and `not-needed` is a change that found nothing to change.
 */
export type StepperPlanState =
  | 'done'
  | 'next'
  | 'waiting'
  | 'in-progress'
  | 'checking'
  | 'failed'
  | 'optional'
  | 'skipped'
  | 'set-aside'
  | 'not-needed';

export const STEPPER_PLAN_STATES = [
  'done',
  'next',
  'waiting',
  'in-progress',
  'checking',
  'failed',
  'optional',
  'skipped',
  'set-aside',
  'not-needed',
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
  'set-aside': 'Set aside',
  'not-needed': 'Already so',
};

/** What a revision did to a step, drawn as a chip beside its state. */
export type StepperPlanMark = 'new' | 'edited';

export const STEPPER_PLAN_MARKS = ['new', 'edited'] as const satisfies readonly StepperPlanMark[];

/** The words each revision mark is shown and said with. */
export type StepperPlanMarkLabels = Record<StepperPlanMark, string>;

export const STEPPER_PLAN_MARK_LABELS: StepperPlanMarkLabels = {
  new: 'New',
  edited: 'Edited',
};

/** The states the current step may be in: the ones a reader acts on or watches. */
const ACTIVE: ReadonlySet<StepperPlanState> = new Set(['next', 'in-progress', 'checking', 'failed', 'set-aside']);

/** The finished states: `collapseDone` folds their body away, and `settled="quiet"` lets them recede. */
const FINISHED: ReadonlySet<StepperPlanState> = new Set(['done', 'not-needed']);

/**
 * The progress of a step still to do, which its mark and its place already
 * draw: `stateTags="except-progress"` says these without drawing a chip.
 * Failed is not among them: a failed step reads as failed at a glance.
 */
const PROGRESS: ReadonlySet<StepperPlanState> = new Set(['next', 'waiting', 'in-progress', 'checking', 'set-aside']);

/** Whether a step in `state` draws its chip under `stateTags`. */
function drawsTag(state: StepperPlanState, stateTags: StepperStateTags): boolean {
  return stateTags === 'all' || !PROGRESS.has(state);
}

const TAG_TONE: Record<StepperPlanState, Tone> = {
  done: 'success',
  next: 'brand',
  waiting: 'neutral',
  'in-progress': 'info',
  checking: 'info',
  failed: 'danger',
  optional: 'neutral',
  skipped: 'neutral',
  'set-aside': 'neutral',
  'not-needed': 'success',
};

const MARK_TONE: Record<StepperPlanMark, Tone> = { new: 'info', edited: 'neutral' };

/** Each step's state: its own, or by position against the current step (`at`). */
export function planStates(steps: readonly StepperStep[], at: number): StepperPlanState[] {
  return steps.map((step, index) => step.state ?? (index < at ? 'done' : index === at ? 'next' : 'waiting'));
}

/** Refuses a current step whose own state says it is not under way. */
export function checkPlanCurrent(steps: readonly StepperStep[], at: number): void {
  const state = at < steps.length ? planStates(steps, at)[at] : undefined;
  if (state !== undefined && !ACTIVE.has(state)) {
    throw new RangeError(
      `Stepper plan step "${steps[at]!.id}" is current, so it must be next, in-progress, checking, failed or set-aside; it is ${state}`,
    );
  }
}

/** Refuses a removed step that repeats one, or that is still among the steps. */
export function checkPlanRemoved(steps: readonly StepperStep[], removed: readonly StepperRemovedStep[]): void {
  const kept = new Set(steps.map((step) => step.id));
  const seen = new Set<string>();
  for (const step of removed) {
    if (seen.has(step.id)) throw new RangeError(`Stepper removed step ids must be unique; "${step.id}" is used twice`);
    if (kept.has(step.id)) throw new RangeError(`Stepper step "${step.id}" is both in the plan and removed from it`);
    seen.add(step.id);
  }
}

function PlanMark({ state, index }: { state: StepperPlanState; index: number }) {
  switch (state) {
    case 'done':
    case 'not-needed':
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
    case 'set-aside':
      return <ClockGlyph size="xs" />;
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
  markLabels?: Partial<StepperPlanMarkLabels> | undefined;
  removed: readonly StepperRemovedStep[];
  removedLabel: string;
  collapseDone: boolean;
  stateTags: StepperStateTags;
  attributes: HTMLAttributes<HTMLOListElement>;
}

/** The plan form of `Stepper`; see `variant` there. */
export function StepperPlan({
  steps,
  at,
  label,
  stateLabels,
  markLabels,
  removed,
  removedLabel,
  collapseDone,
  stateTags,
  attributes,
}: StepperPlanProps) {
  const words = useMemo(() => (stateLabels ? { ...STEPPER_PLAN_LABELS, ...stateLabels } : STEPPER_PLAN_LABELS), [stateLabels]);
  const marks = useMemo(
    () => (markLabels ? { ...STEPPER_PLAN_MARK_LABELS, ...markLabels } : STEPPER_PLAN_MARK_LABELS),
    [markLabels],
  );
  const states = useMemo(() => planStates(steps, at), [steps, at]);
  const base = useId();
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const labels = useRef(new Map<string, HTMLElement>());
  const untils = useRef(new Map<string, HTMLElement>());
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
      const until = state === 'set-aside' ? untils.current.get(id)?.textContent?.trim() : undefined;
      if (text) lines.push(until ? `${text}, ${words[state]}, ${until}` : `${text}, ${words[state]}`);
    }
    if (lines.length > 0) announce(lines.join('. '));
  }, [steps, states, words, announce]);

  const toggle = (id: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const list = (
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
        const collapsible = collapseDone && FINISHED.has(state) && hasBody;
        const shown = !collapsible || open.has(step.id);
        const until = state === 'set-aside' && step.until !== undefined && step.until !== null && step.until !== false;
        const mark = step.mark;
        const named = [`${id}-name`, `${id}-state`, until && `${id}-until`, mark && `${id}-mark`].filter(Boolean).join(' ');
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
            {drawsTag(state, stateTags) ? (
              <span id={`${id}-state`} className="crewlet-stepper__state">
                <Tag size="xs" variant={TAG_TONE[state]}>
                  {words[state]}
                </Tag>
                {until || mark ? <VisuallyHidden>,</VisuallyHidden> : null}
              </span>
            ) : (
              /*
               * SAID AND NOT DRAWN: the same node the name reads, its words
               * clipped out of sight and out of the title's flow, so the
               * revision chip and the chevron keep their places.
               */
              <VisuallyHidden id={`${id}-state`}>{until || mark ? `${words[state]},` : words[state]}</VisuallyHidden>
            )}
            {mark ? (
              <span id={`${id}-mark`} className="crewlet-stepper__revision">
                <Tag size="xs" appearance="outline" variant={MARK_TONE[mark]}>
                  {marks[mark]}
                </Tag>
              </span>
            ) : null}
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
              FINISHED.has(state) && 'crewlet-stepper__step--settled',
              current && 'crewlet-stepper__step--current',
            )}
            aria-current={current ? 'step' : undefined}
            aria-labelledby={named}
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
                    aria-labelledby={named}
                    aria-expanded={shown}
                    aria-controls={`${id}-body`}
                    onClick={() => toggle(step.id)}
                  >
                    {title}
                  </button>
                ) : (
                  <span className="crewlet-stepper__title">{title}</span>
                )}
                {until ? (
                  <span id={`${id}-until`} className="crewlet-stepper__until">
                    <span
                      ref={(element) => {
                        if (element) untils.current.set(step.id, element);
                        else untils.current.delete(step.id);
                      }}
                    >
                      {step.until}
                    </span>
                    {mark ? <VisuallyHidden>,</VisuallyHidden> : null}
                  </span>
                ) : null}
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
  if (removed.length === 0) return list;
  return (
    <>
      {list}
      <div className="crewlet-stepper__removed">
        <span id={`${base}-removed`} className="crewlet-stepper__removed-title">
          {removedLabel}
        </span>
        {/* eslint-disable-next-line jsx-a11y/no-redundant-roles */}
        <ul role="list" className="crewlet-stepper__removed-list" aria-labelledby={`${base}-removed`}>
          {removed.map((step) => (
            <li key={step.id}>
              <del>{step.label}</del>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
