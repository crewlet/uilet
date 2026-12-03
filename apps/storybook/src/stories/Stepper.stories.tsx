import { useState, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  Announcer,
  Button,
  Callout,
  Card,
  ReceiptStrip,
  STEPPER_PLAN_STATES,
  Stepper,
  Text,
  type StepperPlanState,
  type StepperStep,
} from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

/** A turn's four phases, as the Agent screen's current-turn card draws them. */
const TURN: StepperStep[] = [
  { id: 'context', label: 'Context 0.8s' },
  { id: 'execute', label: 'Execute · round 7 of 25' },
  { id: 'review', label: 'Review' },
  { id: 'deliver', label: 'Deliver' },
];

const meta: Meta<typeof Stepper> = {
  title: 'UI/Stepper',
  component: Stepper,
  args: {
    label: 'Turn progress',
    steps: TURN,
    current: 'execute',
    tone: 'info',
    pulse: true,
  },
  argTypes: {
    current: { control: 'inline-radio', options: [...TURN.map((step) => step.id), null] },
    tone: { control: 'inline-radio', options: ['info', 'warning', 'danger', 'success', 'brand'] },
    pulse: { control: 'boolean' },
    orientation: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
    settled: { control: 'inline-radio', options: ['default', 'quiet'] },
    stateTags: { control: 'inline-radio', options: ['all', 'except-progress'] },
  },
  /* On a card, which is where the design draws every step row. */
  render: (args) => (
    <Card>
      <Card.Body>
        <Stepper {...args} />
      </Card.Body>
    </Card>
  ),
};

export default meta;
type Story = StoryObj<typeof Stepper>;

/**
 * A TURN UNDER WAY, the approved design's step row: the finished phase in the
 * secondary ink behind a check, the current one in the working tint with its
 * dot breathing, and the phases still to come in the tertiary ink. An ordered
 * list to a screen reader, with `aria-current="step"` on the phase under way
 * and "Done" said before every finished one.
 */
export const Basic: Story = {};

/**
 * A FINISHED RUN has every step done and none current: `current={null}`. The
 * task's timeline draws a turn's history this way, "Execute ✓ — Review ✓".
 */
export const Finished: Story = {
  args: { label: 'Turn 1', steps: TURN.slice(1, 3), current: null },
};

/**
 * THE CURRENT STEP'S TONE says what state it is in: work under way (info, the
 * default), parked on a person (warning), stopped (danger), finished at this
 * step (success), or where the reader is (brand). The tone is drawn and never
 * spoken, so a step whose state is not ordinary work says so in its own words.
 */
export const Tones: Story = {
  render: () => (
    <Card>
      <Card.Body>
        <div style={{ display: 'grid', gap: 12 }}>
          <Stepper label="Working" steps={TURN} current="execute" pulse />
          <Stepper
            label="Parked"
            steps={[TURN[0]!, { id: 'execute', label: 'Execute · asked the founder' }, TURN[2]!, TURN[3]!]}
            current="execute"
            tone="warning"
          />
          <Stepper
            label="Stopped"
            steps={[TURN[0]!, TURN[1]!, { id: 'review', label: 'Review · sent back' }, TURN[3]!]}
            current="review"
            tone="danger"
          />
          <Stepper label="Delivered" steps={TURN} current="deliver" tone="success" />
          <Stepper
            label="Setup"
            steps={[
              { id: 'company', label: 'Company' },
              { id: 'seats', label: 'Seats' },
              { id: 'keys', label: 'Model keys' },
            ]}
            current="seats"
            tone="brand"
          />
        </div>
      </Card.Body>
    </Card>
  ),
};

/**
 * AT THE START, the first step is the current one and the rest are to come.
 */
export const Starting: Story = {
  args: { current: 'context', pulse: false },
};

/** The brand setup wizard's six steps, part way through. */
const SETUP: StepperStep[] = [
  { id: 'identity', label: 'Identity', description: 'Name and tagline' },
  { id: 'logos', label: 'Logos', description: 'Light, dark and mark', status: 'attention' },
  { id: 'colours', label: 'Colours', description: 'Primary, text and grounds' },
  { id: 'typography', label: 'Typography', description: 'Heading and body', status: 'optional' },
  { id: 'voice', label: 'Voice', description: 'How agents write', status: 'optional' },
  { id: 'review', label: 'Review', description: 'Check and adopt' },
];

/**
 * STATUSES. A step's position says done or still to come; a `status` says
 * the rest. An optional step reads "Optional", and one with something to look
 * at again (a low-contrast pair, a refused file) carries the warning glyph and
 * says "Needs attention". In a row the words are said rather than shown, since
 * a pill has no room for them.
 */
export const Statuses: Story = {
  args: { label: 'Setup progress', steps: SETUP, current: 'colours', tone: 'brand', pulse: false },
};

/**
 * THE COLUMN, a setup wizard's rail: a mark per step on a hairline that joins
 * them, the label beside it, and the description and the status words under
 * it. A step still to come shows its number.
 */
export const Vertical: Story = {
  args: { label: 'Setup steps', steps: SETUP, current: 'colours', tone: 'brand', pulse: false, orientation: 'vertical' },
  render: (args) => (
    <Card style={{ maxWidth: 260 }}>
      <Card.Body>
        <Stepper {...args} />
      </Card.Body>
    </Card>
  ),
};

/**
 * A RAIL OF BUTTONS. With `onSelect`, every visited step is a button: the
 * current one, every step before it, and every step up to `reached`, so a
 * person who walked back to Logos can go forward to Voice again. A step not
 * reached yet stays words, reachable only by Continue. The current step's
 * button carries `aria-current="step"`.
 */
export const Selectable: Story = {
  render: function Render() {
    const [current, setCurrent] = useState('colours');
    return (
      <Card style={{ maxWidth: 260 }}>
        <Card.Body>
          <nav aria-label="Setup steps">
            <Stepper
              label="Setup steps"
              steps={SETUP}
              current={current}
              reached="voice"
              tone="brand"
              orientation="vertical"
              onSelect={setCurrent}
            />
          </nav>
        </Card.Body>
      </Card>
    );
  },
};

/**
 * THE SAME STEPS AS A ROW OF BUTTONS, as the wizard draws them on a phone,
 * where the rail has no room beside the content.
 */
export const SelectableRow: Story = {
  render: function Render() {
    const [current, setCurrent] = useState('colours');
    return (
      <Card style={{ maxWidth: 390 }}>
        <Card.Body>
          <Stepper label="Setup steps" steps={SETUP} current={current} reached="voice" tone="brand" onSelect={setCurrent} />
        </Card.Body>
      </Card>
    );
  },
};

/* THE PLAN: a guided setup's task list, each step with its own state. */

function Actions({ children }: { children: ReactNode }) {
  return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)' }}>{children}</div>;
}

function PlanCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card style={{ maxWidth: 390 }}>
      <Card.Body>
        <div style={{ display: 'grid', gap: 'var(--spacing-3)' }}>
          <Text variant="heading" as="h3">
            {title}
          </Text>
          {children}
        </div>
      </Card.Body>
    </Card>
  );
}

/** Google Play's setup with the company reader's check failed. */
const PLAY: StepperStep[] = [
  { id: 'cloud', label: 'Connect Google Cloud', description: 'Crewlet · Integrations › Google', state: 'done' },
  {
    id: 'enabled',
    label: 'Turn Google Play on',
    description: 'Crewlet · Integrations › Google Play',
    state: 'done',
    body: <ReceiptStrip tone="success">Saved. Google Play is on.</ReceiptStrip>,
  },
  {
    id: 'reader',
    label: 'Invite the company reader',
    description: 'Outside · Play Console',
    state: 'failed',
    body: (
      <>
        <Callout variant="warning" title="The reader does not hold View app information yet">
          Play Console lists the reader with no app permissions. Give it View app information for all apps, then check
          again.
        </Callout>
        <Actions>
          <Button size="small" variant="secondary">
            Open again
          </Button>
          <Button size="small" variant="primary">
            Check again
          </Button>
        </Actions>
      </>
    ),
  },
  { id: 'agents', label: 'Turn agents on', description: 'Crewlet · Google Play › Agents', state: 'waiting' },
  {
    id: 'signin',
    label: 'Sign in as a Play Console admin',
    description: 'Outside · Google sign-in',
    state: 'optional',
    body: (
      <Actions>
        <Button size="small" variant="ghost">
          Skip
        </Button>
      </Actions>
    ),
  },
  { id: 'accounts', label: "Invite each agent's account", description: 'Outside · Play Console', state: 'skipped' },
];

/**
 * A PLAN, `variant="plan"`: each step carries its own `state`, shown once as a
 * tag and as its mark, a where line (`description`) and a `body` for its own
 * content. The current step is lifted and marked `aria-current="step"`, and
 * each item's name is its title and its state: "Invite the company reader,
 * Failed". With `collapseDone`, a done step's body folds behind its title.
 */
export const Plan: Story = {
  render: () => (
    <BothThemes>
      <PlanCard title="Finish setting up Google Play">
        <Stepper variant="plan" label="Finish setting up Google Play" steps={PLAY} current="reader" collapseDone />
      </PlanCard>
    </BothThemes>
  ),
};

/**
 * A COMPACT PLAN (`density="compact"`), for a plan drawn in a narrow surface
 * such as a chat: half the row padding and a smaller gap beside each mark, and
 * only the current step's title at the medium weight. The marks, the tags and
 * every state's words are the default plan's.
 */
export const PlanCompact: Story = {
  render: () => (
    <BothThemes>
      <PlanCard title="Finish setting up Google Play">
        <Stepper variant="plan" density="compact" label="Finish setting up Google Play" steps={PLAY} current="reader" collapseDone />
      </PlanCard>
    </BothThemes>
  ),
};

/**
 * A QUIET PLAN (`settled="quiet"`): finished steps keep a green check and recede
 * under the tertiary ink and a slight blur, which clear on hover and focus.
 */
export const PlanQuiet: Story = {
  render: () => (
    <BothThemes>
      <PlanCard title="Finish setting up Google Play">
        <Stepper
          variant="plan"
          density="compact"
          settled="quiet"
          label="Finish setting up Google Play"
          steps={PLAY}
          current="reader"
          collapseDone
        />
      </PlanCard>
    </BothThemes>
  ),
};

/** Google Play's setup with the company reader to invite now, its own section open under it. */
const PLAY_NEXT: StepperStep[] = [
  ...PLAY.slice(0, 2),
  {
    id: 'reader',
    label: 'Invite the company reader',
    description: 'Outside · Play Console',
    state: 'next',
    body: (
      <Card>
        <Card.Body>
          <div style={{ display: 'grid', gap: 'var(--spacing-2)' }}>
            <Text variant="body" as="p">
              Invite the reader in Play Console with View app information for all apps.
            </Text>
            <Actions>
              <Button size="small" variant="primary">
                Check again
              </Button>
            </Actions>
          </div>
        </Card.Body>
      </Card>
    ),
  },
  { id: 'agents', label: 'Turn agents on', description: 'Crewlet · Google Play › Agents', state: 'waiting' },
  { id: 'signin', label: 'Sign in as a Play Console admin', description: 'Outside · Google sign-in', state: 'optional' },
  { id: 'accounts', label: "Invite each agent's account", description: 'Outside · Play Console', state: 'waiting' },
];

/**
 * A COMPACT PLAN WITH A SECTION OPEN: a compact plan sets its steps a step's
 * gap (`--spacing-2`) apart, so the lifted step's section stands clear of the
 * steps beside it, and the hairline runs from every mark to the next, across
 * the gap, past the open section and between two closed rows alike.
 */
export const PlanCompactOpen: Story = {
  render: () => (
    <BothThemes>
      <PlanCard title="Finish setting up Google Play">
        <Stepper
          variant="plan"
          density="compact"
          settled="quiet"
          label="Finish setting up Google Play"
          steps={PLAY_NEXT}
          current="reader"
          collapseDone
        />
      </PlanCard>
    </BothThemes>
  ),
};

/** The same plan once the reader's check has failed. */
const PLAY_FAILED: StepperStep[] = PLAY_NEXT.map((step) => (step.id === 'reader' ? { ...step, state: 'failed' } : step));

/**
 * NO PROGRESS CHIPS (`stateTags="except-progress"`): "Next", "Waiting", "In
 * progress", "Checking" and "Set aside" are not drawn, the marks and the lifted
 * row saying where those steps stand. "Done", "Already so", "Failed",
 * "Optional" and "Skipped" stay beside their titles, so a failed check reads
 * as failed at a glance. Each step's name still says its state: "Invite the
 * company reader, Next", "Turn agents on, Waiting".
 */
export const PlanExceptProgressTags: Story = {
  render: () => (
    <BothThemes>
      <div style={{ display: 'grid', gap: 'var(--spacing-4)' }}>
        <PlanCard title="Finish setting up Google Play">
          <Stepper
            variant="plan"
            density="compact"
            settled="quiet"
            stateTags="except-progress"
            label="Finish setting up Google Play"
            steps={PLAY_NEXT}
            current="reader"
            collapseDone
          />
        </PlanCard>
        <PlanCard title="The reader's check failed">
          <Stepper
            variant="plan"
            density="compact"
            settled="quiet"
            stateTags="except-progress"
            label="The reader's check failed"
            steps={PLAY_FAILED}
            current="reader"
            collapseDone
          />
        </PlanCard>
      </div>
    </BothThemes>
  ),
};

/** EVERY STATE a plan step can be in: its mark, its tag and its words. */
export const PlanStates: Story = {
  render: () => (
    <BothThemes>
      <PlanCard title="Every state">
        <Stepper
          variant="plan"
          label="Every state"
          current="next"
          steps={STEPPER_PLAN_STATES.map((state) => ({
            id: state,
            label: `A step that is ${state.replace('-', ' ')}`,
            description: state === 'waiting' || state === 'optional' ? 'Outside · Play Console' : 'Crewlet · Integrations',
            state,
            until: state === 'set-aside' ? 'Back Wed 2 Dec' : undefined,
          }))}
        />
      </PlanCard>
    </BothThemes>
  ),
};

/** A FINISHED PLAN: nothing current, required steps done and optional ones skipped. */
export const PlanComplete: Story = {
  render: () => (
    <BothThemes>
      <PlanCard title="Google Play is set up">
        <Stepper
          variant="plan"
          label="Google Play is set up"
          current={null}
          collapseDone
          steps={PLAY.map(({ body, ...step }) => ({
            ...step,
            state: step.state === 'optional' || step.state === 'skipped' ? 'skipped' : 'done',
            body: step.id === 'enabled' ? body : undefined,
          }))}
        />
      </PlanCard>
    </BothThemes>
  ),
};

/**
 * A REVISED PLAN: steps a revision added or edited carry a `mark` chip ("New",
 * "Edited") said after their state, a wait put off until a time is `set-aside`
 * with its `until` line, a change that found nothing to change is `not-needed`
 * ("Already so"), and the steps the revision dropped are listed under the plan
 * by `removed`.
 */
export const PlanRevised: Story = {
  render: () => (
    <BothThemes>
      <PlanCard title="Set EXPERIMENT_FLAG for acme/web's deploy">
        <Text variant="caption" tone="secondary">
          Updated: no agent may set repository variables, so the deploy log is checked instead.
        </Text>
        <Stepper
          variant="plan"
          label="Set EXPERIMENT_FLAG for acme/web's deploy"
          current="deploy"
          collapseDone
          removed={[{ id: 'ask', label: 'Ask the Release agent to set the variable' }]}
          steps={[
            {
              id: 'variable',
              label: 'Add the repository variable',
              description: 'Outside · GitHub',
              state: 'done',
              body: <ReceiptStrip tone="success">You marked it done.</ReceiptStrip>,
            },
            {
              id: 'budget',
              label: "Raise the Release agent's budget",
              description: 'Crewlet · Budgets',
              state: 'not-needed',
            },
            {
              id: 'deploy',
              label: 'Wait for the next deploy run',
              description: 'Watching acme/web · deploy.yml',
              state: 'set-aside',
              until: 'Back Wed 2 Dec',
              mark: 'edited',
            },
            {
              id: 'log',
              label: 'The deploy log shows the value',
              description: 'Check · GitHub',
              state: 'waiting',
              mark: 'new',
            },
          ]}
        />
      </PlanCard>
    </BothThemes>
  ),
};

type Scene = 'ask' | 'filling' | 'outside' | 'checking' | 'failed' | 'passed';

/**
 * A PLAN MOVING ALONG with the step's own buttons. Each change of state is
 * announced politely through the shared `Announcer` ("Turn Google Play on,
 * Done. Invite the company reader, Next"), and a done step folds its body.
 */
export const PlanWalkthrough: Story = {
  render: function Render() {
    const [scene, setScene] = useState<Scene>('ask');
    const enabled: StepperPlanState = scene === 'ask' ? 'next' : scene === 'filling' ? 'in-progress' : 'done';
    const reader: StepperPlanState =
      scene === 'checking' ? 'checking' : scene === 'failed' ? 'failed' : scene === 'passed' ? 'done' : scene === 'outside' ? 'next' : 'waiting';
    const steps: StepperStep[] = [
      PLAY[0]!,
      {
        ...PLAY[1]!,
        state: enabled,
        body:
          enabled === 'done' ? (
            PLAY[1]!.body
          ) : (
            <Actions>
              <Button size="small" variant="primary" loading={scene === 'filling'} onClick={() => setScene('filling')}>
                Do it
              </Button>
              {scene === 'filling' ? (
                <Button size="small" variant="secondary" onClick={() => setScene('outside')}>
                  Approve and save
                </Button>
              ) : null}
            </Actions>
          ),
      },
      {
        ...PLAY[2]!,
        state: reader,
        body:
          reader === 'failed' ? (
            <>
              <Callout variant="warning" title="The reader does not hold View app information yet">
                Give it View app information for all apps, then check again.
              </Callout>
              <Actions>
                <Button size="small" variant="primary" onClick={() => setScene('checking')}>
                  Check again
                </Button>
              </Actions>
            </>
          ) : reader === 'next' ? (
            <Actions>
              <Button size="small" variant="primary" onClick={() => setScene('checking')}>
                I've done it, check
              </Button>
            </Actions>
          ) : reader === 'checking' ? (
            <Actions>
              <Button size="small" variant="secondary" onClick={() => setScene('failed')}>
                Answer: failed
              </Button>
              <Button size="small" variant="secondary" onClick={() => setScene('passed')}>
                Answer: passed
              </Button>
            </Actions>
          ) : reader === 'done' ? (
            <ReceiptStrip tone="success">Checked: the reader holds View app information.</ReceiptStrip>
          ) : undefined,
      },
      { ...PLAY[3]!, state: scene === 'passed' ? 'next' : 'waiting' },
    ];
    const current = steps.find((step) => step.state !== 'done' && step.state !== 'waiting')?.id ?? null;
    return (
      <>
        <Announcer />
        <PlanCard title="Finish setting up Google Play">
          <Stepper variant="plan" label="Finish setting up Google Play" steps={steps} current={current} collapseDone />
          <Actions>
            <Button size="small" variant="ghost" onClick={() => setScene('ask')}>
              Start again
            </Button>
          </Actions>
        </PlanCard>
      </>
    );
  },
};
