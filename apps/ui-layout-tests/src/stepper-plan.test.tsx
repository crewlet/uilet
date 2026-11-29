/**
 * A PLAN FITS A PHONE: at 390px, with an approval card and buttons in a
 * step's body, nothing scrolls sideways, the body spans the step's text
 * column, the state tag stands on the title's line, and a folded body takes
 * no room.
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
