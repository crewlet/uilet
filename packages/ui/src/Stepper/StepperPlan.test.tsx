/**
 * The plan form of `Stepper`: each step's own state shown once in words and
 * as a mark, the current step marked and lifted, state changes announced,
 * and done steps folding their body away.
 */

import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, test } from 'vitest';
import { contrast, flatten, OPAQUE_SURFACES, parseHex } from '@crewlethq/tokens/test/palette';
import { channels, installThemed, themeColours } from '../../../../apps/ui-tests/src/cascade.js';
import { Announcer } from '../Announcer/index.js';
import { STEPPER_PLAN_LABELS, STEPPER_PLAN_STATES, Stepper, type StepperPlanState, type StepperStep } from './index.js';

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

  test('must be under way: a done, waiting, optional or skipped current step is refused', () => {
    for (const state of ['done', 'waiting', 'optional', 'skipped'] as const) {
      expect(() =>
        render(<Stepper variant="plan" label="Plan" steps={[{ id: 'a', label: 'A', state }]} current="a" />),
      ).toThrow(/must be next, in-progress, checking or failed/);
    }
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

describe('what the plan is drawn in', () => {
  test('each mark takes its state’s soft tint under its ink, and the ink clears 4.5:1 on every rung', () => {
    const PAIRS: Partial<Record<StepperPlanState, [string, string]>> = {
      next: ['color-brand-accent-soft', 'color-brand-accent-ink'],
      'in-progress': ['color-feedback-info-soft', 'color-feedback-info-ink'],
      checking: ['color-feedback-info-soft', 'color-feedback-info-ink'],
      failed: ['color-feedback-danger-soft', 'color-feedback-danger-ink'],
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

function normalised(value: string): string {
  const probe = document.createElement('i');
  probe.style.backgroundColor = value;
  document.body.append(probe);
  const out = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return out;
}
