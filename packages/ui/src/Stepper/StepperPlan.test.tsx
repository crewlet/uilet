/**
 * The plan form of `Stepper`: each step's own state shown once in words and
 * as a mark, the current step marked and lifted, state changes announced,
 * done steps folding their body away, and a revision's marks and removed steps.
 */

import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, test } from 'vitest';
import { contrast, flatten, OPAQUE_SURFACES, parseHex } from '@crewlethq/tokens/test/palette';
import { channels, installThemed, pseudoElement, themeColours } from '../../../../apps/ui-tests/src/cascade.js';
import { CheckGlyph, ClockGlyph } from '@crewlethq/icons/glyphs';
import { Announcer } from '../Announcer/index.js';
import {
  STEPPER_PLAN_LABELS,
  STEPPER_PLAN_MARK_LABELS,
  STEPPER_PLAN_MARKS,
  STEPPER_PLAN_STATES,
  Stepper,
  type StepperPlanState,
  type StepperStep,
} from './index.js';

let uninstall: (() => void) | undefined;
afterEach(() => {
  uninstall?.();
  uninstall = undefined;
  cleanup();
});

const token = (name: string) => `--${name}`;

/** Google Play's setup, part way: the reader's check failed. */
const PLAY: StepperStep[] = [
  { id: 'cloud', label: 'Connect Google Cloud', description: 'Crewlet · Integrations › Google', state: 'done' },
  { id: 'enabled', label: 'Turn Google Play on', description: 'Crewlet · Integrations › Google Play', state: 'done' },
  {
    id: 'reader',
    label: 'Invite the company reader',
    description: 'Outside · Play Console',
    state: 'failed',
    body: <p>The reader does not hold View app information yet.</p>,
  },
  { id: 'agents', label: 'Turn agents on', description: 'Crewlet · Google Play › Agents', state: 'waiting' },
  { id: 'signin', label: 'Sign in as a Play Console admin', description: 'Outside · Google sign-in', state: 'optional' },
  { id: 'accounts', label: "Invite each agent's account", description: 'Outside · Play Console', state: 'skipped' },
];

function items(): HTMLElement[] {
  return screen.getAllByRole('listitem');
}

function oneOfEach(): StepperStep[] {
  return STEPPER_PLAN_STATES.map((state) => ({ id: state, label: `Step ${state}`, state }));
}

describe('each step says where it stands', () => {
  test('every state is in its item’s name once, and shown once in words', () => {
    render(<Stepper variant="plan" label="Plan" steps={oneOfEach()} current="next" />);
    for (const state of STEPPER_PLAN_STATES) {
      const word = STEPPER_PLAN_LABELS[state];
      const item = screen.getByRole('listitem', { name: `Step ${state}, ${word}` });
      expect(within(item).getAllByText(word)).toHaveLength(1);
      expect(item.className).toContain(`crewlet-stepper__step--${state}`);
    }
  });

  test('each state draws its own mark', () => {
    const { container } = render(<Stepper variant="plan" label="Plan" steps={oneOfEach()} current="next" />);
    const mark = (state: StepperPlanState) => container.querySelector(`.crewlet-stepper__step--${state} .crewlet-stepper__mark`)!;
    expect(mark('done').querySelector('.crewlet-stepper__check')).not.toBeNull();
    expect(mark('next').querySelector('.crewlet-stepper__dot')).not.toBeNull();
    expect(mark('in-progress').querySelector('.is-pulsing')).not.toBeNull();
    expect(mark('checking').querySelector('.crewlet-spinner')).not.toBeNull();
    expect(mark('waiting').textContent).toBe(String(STEPPER_PLAN_STATES.indexOf('waiting') + 1));
    expect(mark('set-aside').innerHTML).toBe(render(<ClockGlyph size="xs" />).container.innerHTML);
    expect(mark('not-needed').innerHTML).toBe(render(<CheckGlyph size="xs" className="crewlet-stepper__check" />).container.innerHTML);
    for (const state of STEPPER_PLAN_STATES) expect(mark(state).getAttribute('aria-hidden')).toBe('true');
  });

  test('a step with no state takes it from its place against the current step', () => {
    const steps = PLAY.map(({ state: _state, ...step }) => step);
    render(<Stepper variant="plan" label="Plan" steps={steps} current="reader" />);
    expect(items().map((item) => /--(done|next|waiting)\b/.exec(item.className)?.[1])).toEqual([
      'done',
      'done',
      'next',
      'waiting',
      'waiting',
      'waiting',
    ]);
  });

  test('the words can be replaced', () => {
    render(
      <Stepper
        variant="plan"
        label="Plan"
        steps={[{ id: 'a', label: 'Approve', state: 'next' }]}
        current="a"
        stateLabels={{ next: 'Up next' }}
      />,
    );
    expect(screen.getByRole('listitem', { name: 'Approve, Up next' })).toBeTruthy();
  });

  test('the where line and the body are drawn in the step', () => {
    render(<Stepper variant="plan" label="Plan" steps={PLAY} current="reader" />);
    const reader = screen.getByRole('listitem', { name: 'Invite the company reader, Failed' });
    expect(within(reader).getByText('Outside · Play Console')).toBeTruthy();
    expect(within(reader).getByText(/does not hold View app information/).closest('.crewlet-stepper__body')).not.toBeNull();
  });
});

describe('the current step', () => {
  test('is marked aria-current="step", and only it', () => {
    render(<Stepper variant="plan" label="Plan" steps={PLAY} current="reader" />);
    const current = items().filter((item) => item.getAttribute('aria-current') === 'step');
    expect(current).toHaveLength(1);
    expect(current[0]!.className).toContain('crewlet-stepper__step--current');
    expect(current[0]!.className).toContain('crewlet-stepper__step--failed');
  });

  test('none is current once the plan is finished or stopped', () => {
    render(<Stepper variant="plan" label="Plan" steps={PLAY} current={null} />);
    expect(items().some((item) => item.hasAttribute('aria-current'))).toBe(false);
  });

  test('must be under way: a done, waiting, optional, skipped or not-needed current step is refused', () => {
    for (const state of ['done', 'waiting', 'optional', 'skipped', 'not-needed'] as const) {
      expect(() =>
        render(<Stepper variant="plan" label="Plan" steps={[{ id: 'a', label: 'A', state }]} current="a" />),
      ).toThrow(/must be next, in-progress, checking, failed or set-aside/);
    }
  });

  test('may be set aside: a plan parked on a wait still stands at it', () => {
    render(<Stepper variant="plan" label="Plan" steps={[{ id: 'a', label: 'Wait', state: 'set-aside' }]} current="a" />);
    expect(screen.getByRole('listitem').getAttribute('aria-current')).toBe('step');
  });
});

/** Setting a repository variable, revised after the deploy's watch was set. */
const REVISED: StepperStep[] = [
  { id: 'variable', label: 'Add the repository variable', description: 'Outside · GitHub', state: 'done' },
  { id: 'budget', label: 'Raise the Release agent’s budget', description: 'Crewlet · Budgets', state: 'not-needed' },
  {
    id: 'deploy',
    label: 'Wait for the next deploy run',
    description: 'Watching acme/web · deploy.yml',
    state: 'set-aside',
    until: 'Back Wed 2 Dec',
    mark: 'edited',
  },
  { id: 'log', label: 'The deploy log shows the value', description: 'Check · GitHub', state: 'waiting', mark: 'new' },
];

describe('a set-aside step', () => {
  test('says when it comes back, in its name and on its own line', () => {
    const steps = REVISED.map(({ mark: _mark, ...step }) => step);
    render(<Stepper variant="plan" label="Plan" steps={steps} current="deploy" />);
    const item = screen.getByRole('listitem', { name: 'Wait for the next deploy run, Set aside, Back Wed 2 Dec' });
    expect(within(item).getByText('Back Wed 2 Dec').closest('.crewlet-stepper__until')).not.toBeNull();
  });

  test('draws its until line only while it is set aside', () => {
    const steps = REVISED.map((step) =>
      step.id === 'deploy' ? { ...step, state: 'done' as const, mark: undefined } : step.id === 'log' ? { ...step, state: 'next' as const } : step,
    );
    render(<Stepper variant="plan" label="Plan" steps={steps} current="log" />);
    expect(screen.queryByText('Back Wed 2 Dec')).toBeNull();
    expect(screen.getByRole('listitem', { name: 'Wait for the next deploy run, Done' })).toBeTruthy();
  });
});

describe('a not-needed step', () => {
  test('reads "Already so", and folds its body as a done step does', async () => {
    const steps = REVISED.map((step) => (step.id === 'budget' ? { ...step, body: <p>It is already 2 million tokens.</p> } : step));
    render(<Stepper variant="plan" label="Plan" steps={steps} current="deploy" collapseDone />);
    const toggle = screen.getByRole('button', { name: 'Raise the Release agent’s budget, Already so' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(toggle);
    expect(screen.getByText('It is already 2 million tokens.').closest('[hidden]')).toBeNull();
  });
});

describe('a revision marks what it changed', () => {
  test('a new or edited step carries its chip, said after its state', () => {
    render(<Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" />);
    const edited = screen.getByRole('listitem', { name: 'Wait for the next deploy run, Set aside, Back Wed 2 Dec, Edited' });
    const added = screen.getByRole('listitem', { name: 'The deploy log shows the value, Waiting, New' });
    for (const [item, word] of [
      [edited, STEPPER_PLAN_MARK_LABELS.edited],
      [added, STEPPER_PLAN_MARK_LABELS.new],
    ] as const) {
      const chip = within(item).getByText(word);
      expect(chip.closest('.crewlet-stepper__revision')).not.toBeNull();
      expect(chip.closest('.crewlet-stepper__title')).not.toBeNull();
    }
    expect(screen.getByRole('listitem', { name: 'Add the repository variable, Done' })).toBeTruthy();
  });

  test('every mark has its own words, and they can be replaced', () => {
    expect(STEPPER_PLAN_MARKS.map((mark) => STEPPER_PLAN_MARK_LABELS[mark])).toEqual(['New', 'Edited']);
    render(<Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" markLabels={{ new: 'Added' }} />);
    expect(screen.getByRole('listitem', { name: 'The deploy log shows the value, Waiting, Added' })).toBeTruthy();
  });

  test('a mark is not a change of state, so it is never announced', () => {
    const { rerender } = render(
      <>
        <Announcer />
        <Stepper variant="plan" label="Plan" steps={REVISED.map(({ mark: _mark, ...step }) => step)} current="deploy" />
      </>,
    );
    act(() =>
      rerender(
        <>
          <Announcer />
          <Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" />
        </>,
      ),
    );
    expect(screen.getByRole('status').textContent).toBe('');
  });
});

// THE PROGRESS CHIPS CAN GO (`stateTags="except-progress"`): Next, Waiting,
// In progress, Checking and Set aside draw none; a done, failed or optional
// step keeps its chip; and every step's name and words are unchanged.
// Mutation: drop the hidden words and the names lose their state; draw the
// chip and the option does nothing; hide Failed and a failed step reads as
// failed by its cross alone.
describe('state tags', () => {
  const KEPT: readonly StepperPlanState[] = ['done', 'failed', 'optional', 'skipped', 'not-needed'];
  const chips = (container: HTMLElement) =>
    [...container.querySelectorAll('[id$="-state"] .crewlet-tag')].map((chip) => chip.textContent);

  test('every state draws its chip by default', () => {
    const { container } = render(<Stepper variant="plan" label="Plan" steps={oneOfEach()} current="next" />);
    expect(chips(container)).toEqual(STEPPER_PLAN_STATES.map((state) => STEPPER_PLAN_LABELS[state]));
  });

  test('except-progress draws no progress chip, keeps every other, and names every step as before', () => {
    const steps = oneOfEach().map((step) => (step.id === 'set-aside' ? { ...step, until: 'Back Wed 2 Dec' } : step));
    // What each item's name is made of, node by node, and its words.
    const read = () =>
      items().map((item) => [
        item.getAttribute('aria-current'),
        item
          .getAttribute('aria-labelledby')!
          .split(' ')
          .map((id) => document.getElementById(id)!.textContent),
        item.textContent,
      ]);
    const all = render(<Stepper variant="plan" label="Plan" steps={steps} current="next" stateTags="all" />);
    const before = read();
    all.unmount();
    const { container } = render(<Stepper variant="plan" label="Plan" steps={steps} current="next" stateTags="except-progress" />);
    expect(chips(container)).toEqual(STEPPER_PLAN_STATES.filter((state) => KEPT.includes(state)).map((state) => STEPPER_PLAN_LABELS[state]));
    expect(read()).toEqual(before);
    for (const state of STEPPER_PLAN_STATES) {
      const word = STEPPER_PLAN_LABELS[state];
      const name = state === 'set-aside' ? `Step ${state}, ${word}, Back Wed 2 Dec` : `Step ${state}, ${word}`;
      const item = screen.getByRole('listitem', { name });
      const said = item.querySelector<HTMLElement>('[id$="-state"]')!;
      expect(item.getAttribute('aria-labelledby')!.split(' '), state).toContain(said.id);
      if (KEPT.includes(state)) continue;
      // Said and not drawn: clipped, never display: none or hidden, which would take it out of the name.
      expect(said.classList.contains('crewlet-visually-hidden'), state).toBe(true);
      expect(said.hidden, state).toBe(false);
      expect(within(item).queryByText(word, { selector: '.crewlet-tag, .crewlet-tag *' }), state).toBeNull();
    }
  });

  test('a revised step without its chip still says its state before its mark and when it comes back', () => {
    render(<Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" stateTags="except-progress" />);
    expect(screen.getByRole('listitem', { name: 'Wait for the next deploy run, Set aside, Back Wed 2 Dec, Edited' })).toBeTruthy();
    expect(screen.getByRole('listitem', { name: 'The deploy log shows the value, Waiting, New' })).toBeTruthy();
    expect(screen.getByRole('listitem', { name: 'Add the repository variable, Done' })).toBeTruthy();
    expect(within(screen.getByRole('listitem', { name: /^The deploy log/ })).getByText('New')).toBeTruthy();
  });

  test('a done step keeps its chip and its toggle its name', async () => {
    const steps = PLAY.map((step) => (step.id === 'enabled' ? { ...step, body: <p>Saved.</p> } : step));
    render(<Stepper variant="plan" label="Plan" steps={steps} current="reader" collapseDone stateTags="except-progress" />);
    const done = screen.getByRole('listitem', { name: 'Turn Google Play on, Done' });
    expect(done.querySelector('[id$="-state"] .crewlet-tag')!.textContent).toBe('Done');
    await userEvent.click(within(done).getByRole('button', { name: 'Turn Google Play on, Done' }));
    expect(screen.getByText('Saved.')).not.toBeNull();
  });

  // A FAILED STEP READS AS FAILED AT A GLANCE: the danger chip beside its
  // title, not the cross in its mark alone, whether it is the current step or
  // one the plan has moved past. Mutation: count failed among the progress
  // states and this fails.
  test('a failed step keeps its Failed chip, current or not', () => {
    const passed = PLAY.map((step) => (step.id === 'reader' ? { ...step, state: 'failed' as const } : step));
    for (const current of ['reader', 'agents']) {
      cleanup();
      const steps = current === 'agents' ? passed.map((step) => (step.id === 'agents' ? { ...step, state: 'next' as const } : step)) : passed;
      render(<Stepper variant="plan" label="Plan" steps={steps} current={current} stateTags="except-progress" />);
      const failed = screen.getByRole('listitem', { name: 'Invite the company reader, Failed' });
      const chip = failed.querySelector<HTMLElement>('[id$="-state"] .crewlet-tag');
      expect(chip?.textContent, current).toBe(STEPPER_PLAN_LABELS.failed);
      expect(chip!.className, current).toContain('crewlet-tag--danger');
      expect(failed.querySelector('.crewlet-visually-hidden[id$="-state"]'), current).toBeNull();
      // Beside it, the step still to do draws none.
      const next = screen.getByRole('listitem', { name: current === 'agents' ? 'Turn agents on, Next' : 'Turn agents on, Waiting' });
      expect(next.querySelector('[id$="-state"] .crewlet-tag'), current).toBeNull();
    }
  });

  test('a change of state is announced as before', () => {
    const steps = PLAY.slice(0, 4);
    const { rerender } = render(
      <>
        <Announcer />
        <Stepper variant="plan" label="Plan" steps={steps} current="reader" stateTags="except-progress" />
      </>,
    );
    act(() =>
      rerender(
        <>
          <Announcer />
          <Stepper
            variant="plan"
            label="Plan"
            steps={steps.map((step) => (step.id === 'reader' ? { ...step, state: 'checking' as const } : step))}
            current="reader"
            stateTags="except-progress"
          />
        </>,
      ),
    );
    expect(screen.getByRole('status').textContent).toBe('Invite the company reader, Checking');
  });

  test('axe finds nothing to report', async () => {
    const { container } = render(
      <Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" collapseDone stateTags="except-progress" />,
    );
    const result = await axe.run(container, { rules: { region: { enabled: false } } });
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
  });
});

describe('the steps a revision removed', () => {
  const REMOVED = [
    { id: 'ask', label: 'Ask an administrator to add the variable' },
    { id: 'rerun', label: 'Re-run the deploy by hand' },
  ];

  test('are listed after the plan, under their own name, struck through', () => {
    render(<Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" removed={REMOVED} />);
    const plan = screen.getByRole('list', { name: 'Plan' });
    const gone = screen.getByRole('list', { name: 'Removed' });
    expect(plan.compareDocumentPosition(gone) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(plan).getAllByRole('listitem')).toHaveLength(REVISED.length);
    expect(within(gone).getAllByRole('listitem').map((item) => item.textContent)).toEqual(REMOVED.map((step) => step.label));
    expect(within(gone).getByText('Re-run the deploy by hand').tagName).toBe('DEL');
  });

  test('take the name they are given, and draw nothing when there are none', () => {
    const { rerender } = render(
      <Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" removed={REMOVED} removedLabel="Dropped" />,
    );
    expect(screen.getByRole('list', { name: 'Dropped' })).toBeTruthy();
    rerender(<Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" removed={[]} />);
    expect(screen.getAllByRole('list')).toHaveLength(1);
  });

  test('are refused when one repeats, or is still a step of the plan', () => {
    expect(() =>
      render(<Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" removed={[REMOVED[0]!, REMOVED[0]!]} />),
    ).toThrow(/removed step ids must be unique; "ask"/);
    expect(() =>
      render(<Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" removed={[{ id: 'log', label: 'Log' }]} />),
    ).toThrow(/"log" is both in the plan and removed from it/);
  });
});

describe('a change of state is announced', () => {
  test('politely, once per change, and never on the first render', () => {
    const at = (reader: StepperPlanState, agents: StepperPlanState) =>
      PLAY.map((step) => (step.id === 'reader' ? { ...step, state: reader } : step.id === 'agents' ? { ...step, state: agents } : step));
    const { rerender } = render(
      <>
        <Announcer />
        <Stepper variant="plan" label="Plan" steps={at('checking', 'waiting')} current="reader" />
      </>,
    );
    const region = screen.getByRole('status');
    expect(region.textContent).toBe('');
    act(() =>
      rerender(
        <>
          <Announcer />
          <Stepper variant="plan" label="Plan" steps={at('done', 'next')} current="agents" />
        </>,
      ),
    );
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.textContent).toBe('Invite the company reader, Done. Turn agents on, Next');
  });

  test('a step set aside is said with when it comes back', () => {
    const at = (deploy: StepperPlanState) =>
      REVISED.map(({ mark: _mark, ...step }) => (step.id === 'deploy' ? { ...step, state: deploy } : step));
    const { rerender } = render(
      <>
        <Announcer />
        <Stepper variant="plan" label="Plan" steps={at('next')} current="deploy" />
      </>,
    );
    act(() =>
      rerender(
        <>
          <Announcer />
          <Stepper variant="plan" label="Plan" steps={at('set-aside')} current="deploy" />
        </>,
      ),
    );
    expect(screen.getByRole('status').textContent).toBe('Wait for the next deploy run, Set aside, Back Wed 2 Dec');
  });
});

describe('a done step folds its body away', () => {
  test('its title opens and closes it, and says whether it is open', async () => {
    const steps = PLAY.map((step) => (step.id === 'enabled' ? { ...step, body: <p>Saved. Google Play is on.</p> } : step));
    render(<Stepper variant="plan" label="Plan" steps={steps} current="reader" collapseDone />);
    const toggle = screen.getByRole('button', { name: 'Turn Google Play on, Done' });
    const body = document.getElementById(toggle.getAttribute('aria-controls')!)!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(body.hidden).toBe(true);
    await userEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(body.hidden).toBe(false);
    // A done step with no body has nothing to fold, and a step that is not done never folds.
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  test('stays open without collapseDone', () => {
    const steps = PLAY.map((step) => (step.id === 'enabled' ? { ...step, body: <p>Saved.</p> } : step));
    render(<Stepper variant="plan" label="Plan" steps={steps} current="reader" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Saved.').closest('[hidden]')).toBeNull();
  });
});

test('axe finds nothing to report', async () => {
  const steps = PLAY.map((step) => (step.id === 'enabled' ? { ...step, body: <p>Saved.</p> } : step));
  const { container } = render(<Stepper variant="plan" label="Finish setting up Google Play" steps={steps} current="reader" collapseDone />);
  const result = await axe.run(container, { rules: { region: { enabled: false } } });
  expect(result.violations.map((violation) => violation.id)).toEqual([]);
});

test('axe finds nothing to report in a revision', async () => {
  const steps = REVISED.map((step) => (step.id === 'budget' ? { ...step, body: <p>Already 2 million.</p> } : step));
  const { container } = render(
    <Stepper
      variant="plan"
      label="Set EXPERIMENT_FLAG for acme/web"
      steps={steps}
      current="deploy"
      collapseDone
      removed={[{ id: 'ask', label: 'Ask an administrator' }]}
    />,
  );
  const result = await axe.run(container, { rules: { region: { enabled: false } } });
  expect(result.violations.map((violation) => violation.id)).toEqual([]);
});

describe('what the plan is drawn in', () => {
  test('each mark takes its state’s soft tint under its ink, and the ink clears 4.5:1 on every rung', () => {
    const PAIRS: Partial<Record<StepperPlanState, [string, string]>> = {
      next: ['color-brand-accent-soft', 'color-brand-accent-ink'],
      'in-progress': ['color-feedback-info-soft', 'color-feedback-info-ink'],
      checking: ['color-feedback-info-soft', 'color-feedback-info-ink'],
      failed: ['color-feedback-danger-soft', 'color-feedback-danger-ink'],
      'not-needed': ['color-feedback-success-soft', 'color-feedback-success-ink'],
    };
    for (const theme of ['dark', 'light'] as const) {
      uninstall?.();
      uninstall = installThemed(theme, 'Stepper/Stepper.css');
      cleanup();
      const palette = themeColours(theme);
      const { container } = render(<Stepper variant="plan" label="Plan" steps={oneOfEach()} current="next" />);
      for (const [state, [soft, ink]] of Object.entries(PAIRS)) {
        const mark = getComputedStyle(container.querySelector(`.crewlet-stepper__step--${state} .crewlet-stepper__mark`)!);
        expect(mark.backgroundColor, `${theme} ${state}`).toBe(normalised(palette.get(token(soft)) ?? ''));
        expect(channels(mark.color), `${theme} ${state}`).toEqual(parseHex(palette.get(token(ink)) ?? ''));
        for (const surface of OPAQUE_SURFACES) {
          const ground = flatten(mark.backgroundColor, parseHex(palette.get(surface) ?? '')!);
          expect(contrast(channels(mark.color), ground), `${theme} ${state} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      for (const state of ['optional', 'skipped']) {
        const mark = getComputedStyle(container.querySelector(`.crewlet-stepper__step--${state} .crewlet-stepper__mark`)!);
        expect(mark.borderTopStyle, `${theme} ${state}`).toBe('dashed');
      }
      const clock = getComputedStyle(container.querySelector('.crewlet-stepper__step--set-aside .crewlet-stepper__mark')!);
      expect(channels(clock.color), `${theme} set-aside`).toEqual(parseHex(palette.get(token('color-text-secondary')) ?? ''));
    }
  });

  test('the until line and the removed title are the secondary ink, a removed step the tertiary ink struck through', () => {
    for (const theme of ['dark', 'light'] as const) {
      uninstall?.();
      uninstall = installThemed(theme, 'Stepper/Stepper.css');
      cleanup();
      const palette = themeColours(theme);
      const ink = (name: string) => parseHex(palette.get(token(name)) ?? '');
      render(<Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" removed={[{ id: 'ask', label: 'Ask' }]} />);
      expect(channels(getComputedStyle(screen.getByText('Back Wed 2 Dec').closest('.crewlet-stepper__until')!).color)).toEqual(
        ink('color-text-secondary'),
      );
      expect(channels(getComputedStyle(screen.getByText('Removed')).color)).toEqual(ink('color-text-secondary'));
      const struck = screen.getByText('Ask');
      expect(channels(getComputedStyle(struck).color), theme).toEqual(ink('color-text-tertiary'));
      expect(getComputedStyle(struck).textDecoration).toContain('line-through');
    }
  });

  test('a folded body takes no room, whatever display the body is given', () => {
    uninstall = installThemed('light', 'Stepper/Stepper.css');
    const steps = PLAY.map((step) => (step.id === 'enabled' ? { ...step, body: <p>Saved.</p> } : step));
    render(<Stepper variant="plan" label="Plan" steps={steps} current="reader" collapseDone />);
    const body = screen.getByText('Saved.').closest<HTMLElement>('.crewlet-stepper__body')!;
    expect(getComputedStyle(body).display).toBe('none');
  });
});

// A COMPACT PLAN halves the row's block padding, which the hairline between two
// marks measures from too, and keeps the medium weight for the current title
// alone. Mutation: drop the compact rules, or let the row's padding stop
// reading the shared property, and this fails.
describe('a compact plan', () => {
  test('halves its rows\' block padding and keeps the medium weight for the current step only', () => {
    uninstall = installThemed('light', 'Stepper/Stepper.css');
    const { container, rerender } = render(<Stepper variant="plan" label="Plan" steps={PLAY} current="reader" />);
    const list = () => container.querySelector('.crewlet-stepper')!;
    const block = () => getComputedStyle(list()).getPropertyValue('--crewlet-stepper-row-block').trim();
    const roomy = block();
    expect(list().classList.contains('crewlet-stepper--compact')).toBe(false);
    rerender(<Stepper variant="plan" density="compact" label="Plan" steps={PLAY} current="reader" />);
    expect(list().classList.contains('crewlet-stepper--compact')).toBe(true);
    expect(Number.parseFloat(block())).toBe(Number.parseFloat(roomy) / 2);
    const weight = (id: string) =>
      getComputedStyle(screen.getByText(PLAY.find((s) => s.id === id)!.label as string).closest('.crewlet-stepper__title')!).fontWeight;
    expect(weight('reader')).not.toBe(weight('cloud'));
  });

  // THE STEPS STAND A GAP APART in a compact plan, and the hairline crosses it.
  // Mutation: drop the compact plan's gap, or let the column or the hairline
  // stop reading the shared property, and this fails.
  test('sets its steps a step\'s gap apart, which the column and the hairline both read', () => {
    uninstall = installThemed('light', 'Stepper/Stepper.css');
    const spacing = (name: string) =>
      getComputedStyle(container().querySelector('.crewlet-stepper')!).getPropertyValue(`--crewlet-stepper-${name}`).trim();
    let container = () => document.body;
    const roomy = render(<Stepper variant="plan" label="Plan" steps={PLAY} current="reader" />);
    container = () => roomy.container;
    const none = spacing('step-gap');
    expect(Number.parseFloat(none)).toBe(0);
    roomy.unmount();
    const compact = render(<Stepper variant="plan" density="compact" label="Plan" steps={PLAY} current="reader" />);
    container = () => compact.container;
    const gap = spacing('step-gap');
    expect(Number.parseFloat(gap)).toBe(Number.parseFloat(spacing('row-block')) * 2);
    const list = compact.container.querySelector('.crewlet-stepper')!;
    expect(getComputedStyle(list).getPropertyValue('gap')).toContain('--crewlet-stepper-step-gap');
    const rule = getComputedStyle(pseudoElement(items()[0]!, 'after'));
    expect(rule.bottom).toContain('--crewlet-stepper-step-gap');
    expect(rule.bottom).toContain('--crewlet-stepper-connector-clearance');
    compact.unmount();
    // A compact column that is not a plan keeps its steps flush.
    const sequence = render(<Stepper orientation="vertical" density="compact" label="Plan" steps={PLAY} current="reader" />);
    container = () => sequence.container;
    expect(Number.parseFloat(spacing('step-gap'))).toBe(0);
  });

  test('is the same plan to a screen reader: names, states and the current step are unchanged', () => {
    const roomy = render(<Stepper variant="plan" label="Plan" steps={PLAY} current="reader" />);
    const items = () => screen.getAllByRole('listitem').map((li) => [li.getAttribute('aria-current'), li.textContent]);
    const before = items();
    roomy.unmount();
    render(<Stepper variant="plan" density="compact" label="Plan" steps={PLAY} current="reader" />);
    expect(items()).toEqual(before);
  });
});

// QUIET FINISHED STEPS: a done or not needed step is marked settled and drawn
// in measured inks, never an opacity; the plan reads the same to a screen reader.
describe('quiet finished steps', () => {
  test('the plan takes the quiet class, and only its finished steps are settled', () => {
    const { container, rerender } = render(<Stepper variant="plan" label="Plan" steps={oneOfEach()} current="next" />);
    const list = () => container.querySelector('.crewlet-stepper')!;
    const settled = () =>
      [...container.querySelectorAll('.crewlet-stepper__step--settled')].map(
        (item) => STEPPER_PLAN_STATES.find((state) => item.classList.contains(`crewlet-stepper__step--${state}`))!,
      );
    expect(list().classList.contains('crewlet-stepper--settled-quiet')).toBe(false);
    expect(settled()).toEqual(['done', 'not-needed']);
    rerender(<Stepper variant="plan" settled="quiet" density="compact" label="Plan" steps={oneOfEach()} current="next" />);
    expect(list().classList.contains('crewlet-stepper--settled-quiet')).toBe(true);
    expect(list().classList.contains('crewlet-stepper--compact')).toBe(true);
    expect(settled()).toEqual(['done', 'not-needed']);
  });

  test('is the same plan to a screen reader, and a settled step’s toggle still opens its body', async () => {
    const steps = PLAY.map((step) => (step.id === 'enabled' ? { ...step, body: <p>Saved.</p> } : step));
    const read = () => items().map((li) => [li.getAttribute('aria-current'), li.getAttribute('aria-labelledby') !== null, li.textContent]);
    const plain = render(<Stepper variant="plan" label="Plan" steps={steps} current="reader" collapseDone />);
    const before = read();
    plain.unmount();
    render(<Stepper variant="plan" settled="quiet" label="Plan" steps={steps} current="reader" collapseDone />);
    expect(read()).toEqual(before);
    const done = screen.getByRole('listitem', { name: 'Turn Google Play on, Done' });
    expect(done.closest('[aria-hidden], [inert]')).toBeNull();
    const toggle = within(done).getByRole('button', { name: 'Turn Google Play on, Done' });
    await userEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Saved.')).not.toBeNull();
  });

  test('a settled step is the green check on the success tint, its words the tertiary ink at 4.5:1 on every rung', () => {
    for (const theme of ['dark', 'light'] as const) {
      uninstall?.();
      uninstall = installThemed(theme, 'Stepper/Stepper.css');
      cleanup();
      const palette = themeColours(theme);
      const hex = (name: string) => parseHex(palette.get(token(name)) ?? '');
      const { container } = render(<Stepper variant="plan" settled="quiet" label="Plan" steps={PLAY} current="reader" />);
      const done = container.querySelector<HTMLElement>('.crewlet-stepper__step--done')!;
      const mark = getComputedStyle(done.querySelector('.crewlet-stepper__mark')!);
      expect(mark.backgroundColor, theme).toBe(normalised(palette.get(token('color-feedback-success-soft')) ?? ''));
      expect(channels(mark.color), theme).toEqual(hex('color-feedback-success-ink'));
      for (const line of ['.crewlet-stepper__title', '.crewlet-stepper__description']) {
        const style = getComputedStyle(done.querySelector(line)!);
        expect(channels(style.color), `${theme} ${line}`).toEqual(hex('color-text-tertiary'));
        expect(style.opacity, `${theme} ${line}`).toBe('1');
        for (const surface of OPAQUE_SURFACES) {
          expect(contrast(channels(style.color), parseHex(palette.get(surface) ?? '')!), `${theme} ${line} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      // The step under way is drawn as without the option.
      const current = container.querySelector('[aria-current="step"] .crewlet-stepper__title')!;
      expect(getComputedStyle(current).filter, theme).not.toMatch(/blur/);
    }
  });
});

function normalised(value: string): string {
  const probe = document.createElement('i');
  probe.style.backgroundColor = value;
  document.body.append(probe);
  const out = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return out;
}
