/**
 * A PLAN FITS A PHONE: at 390px, with an approval card and buttons in a
 * step's body, nothing scrolls sideways, the body spans the step's text
 * column, the state tag stands on the title's line, and a folded body takes
 * no room. A revision's chips, until line and removed list fit too.
 */
import { afterEach, expect, test } from 'vitest';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';
import { Button, Callout, Stepper, type StepperStep } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  delete document.documentElement.dataset.theme;
});

async function mount(node: ReactNode): Promise<HTMLElement> {
  host = document.createElement('div');
  host.style.width = '358px';
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(node));
  await document.fonts.ready;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return host;
}

const STEPS: StepperStep[] = [
  {
    id: 'enabled',
    label: 'Turn Google Play on',
    description: 'Crewlet · Integrations › Google Play',
    state: 'done',
    body: <p style={{ margin: 0 }}>Saved. Google Play is on.</p>,
  },
  {
    id: 'reader',
    label: 'Invite the company reader to Play Console with its read-only permission',
    description: 'Outside · Play Console › Users and permissions',
    state: 'failed',
    body: (
      <>
        <Callout variant="warning" title="The reader does not hold View app information yet">
          Play Console lists the reader with no app permissions. Give it View app information and download bulk
          reports (read-only) for all apps, then check again.
        </Callout>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button size="small" variant="secondary">
            Open again
          </Button>
          <Button size="small" variant="primary">
            Check again
          </Button>
        </div>
      </>
    ),
  },
  { id: 'agents', label: 'Turn agents on', description: 'Crewlet · Google Play › Agents', state: 'waiting' },
];

for (const theme of ['light', 'dark'] as const) {
  test(`a plan with a body fits 390px without scrolling sideways (${theme})`, async () => {
    document.documentElement.dataset.theme = theme;
    const at = await mount(<Stepper variant="plan" label="Plan" steps={STEPS} current="reader" collapseDone />);
    const list = at.querySelector<HTMLElement>('.crewlet-stepper')!;
    expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);

    const current = at.querySelector<HTMLElement>('[aria-current="step"]')!;
    const text = current.querySelector('.crewlet-stepper__text')!.getBoundingClientRect();
    const body = current.querySelector('.crewlet-stepper__body')!.getBoundingClientRect();
    expect(body.width).toBeCloseTo(text.width, 0);
    expect(body.right).toBeLessThanOrEqual(current.getBoundingClientRect().right);

    const done = at.querySelector<HTMLElement>('.crewlet-stepper__step--done')!;
    const title = done.querySelector('.crewlet-stepper__title')!.getBoundingClientRect();
    const tag = done.querySelector('.crewlet-stepper__state')!.getBoundingClientRect();
    expect(tag.top).toBeGreaterThanOrEqual(title.top);
    expect(tag.bottom).toBeLessThanOrEqual(title.top + title.height);
    expect(done.querySelector<HTMLElement>('.crewlet-stepper__body')!.getBoundingClientRect().height).toBe(0);
  });
}

const REVISED: StepperStep[] = [
  { id: 'variable', label: 'Add the repository variable', description: 'Outside · GitHub', state: 'done' },
  { id: 'budget', label: 'Raise the Release agent’s monthly token budget', description: 'Crewlet · Budgets', state: 'not-needed' },
  {
    id: 'deploy',
    label: 'Wait for the next deploy run of acme/web on main',
    description: 'Watching acme/web · deploy.yml',
    state: 'set-aside',
    until: 'Back Wed 2 Dec',
    mark: 'edited',
  },
  { id: 'log', label: 'The deploy log shows EXPERIMENT_FLAG=variant', description: 'Check · GitHub', state: 'waiting', mark: 'new' },
];

const REMOVED = [{ id: 'ask', label: 'Ask an administrator to add the variable through the organization settings page' }];

for (const theme of ['light', 'dark'] as const) {
  test(`a revised plan fits 390px without scrolling sideways (${theme})`, async () => {
    document.documentElement.dataset.theme = theme;
    const at = await mount(<Stepper variant="plan" label="Plan" steps={REVISED} current="deploy" removed={REMOVED} />);
    const width = at.getBoundingClientRect();
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
    for (const node of at.querySelectorAll<HTMLElement>('.crewlet-stepper, .crewlet-stepper__removed')) {
      expect(node.scrollWidth).toBeLessThanOrEqual(node.clientWidth);
      expect(node.getBoundingClientRect().right).toBeLessThanOrEqual(width.right);
    }

    for (const step of at.querySelectorAll<HTMLElement>('.crewlet-stepper__step')) {
      const title = step.querySelector('.crewlet-stepper__title')!.getBoundingClientRect();
      const chip = step.querySelector('.crewlet-stepper__revision');
      if (chip) {
        const box = chip.getBoundingClientRect();
        expect(box.top).toBeGreaterThanOrEqual(title.top);
        expect(box.bottom).toBeLessThanOrEqual(title.bottom);
        expect(box.right).toBeLessThanOrEqual(title.right);
      }
    }

    const current = at.querySelector<HTMLElement>('[aria-current="step"]')!;
    const until = current.querySelector('.crewlet-stepper__until')!.getBoundingClientRect();
    const text = current.querySelector('.crewlet-stepper__text')!.getBoundingClientRect();
    expect(until.left).toBeCloseTo(text.left, 0);
    expect(until.top).toBeGreaterThanOrEqual(current.querySelector('.crewlet-stepper__title')!.getBoundingClientRect().bottom);
  });
}
