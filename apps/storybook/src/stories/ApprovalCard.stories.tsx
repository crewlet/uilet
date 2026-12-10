import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import { ApprovalCard, AskDock, type ApprovalCardProps, type ApprovalState } from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

/**
 * A change that waits for approval: a title, what it does as rows of label
 * and value (a row may carry the warning tone), the primary action with an
 * optional confirmation glyph and key hint, alternatives, Cancel, and the
 * line saying nothing changes until a choice is made. Once chosen it can
 * wait on something outside the card, with its own message and Cancel.
 * Every word is the caller's.
 */
const meta: Meta<typeof ApprovalCard> = {
  title: 'UI/ApprovalCard',
  component: ApprovalCard,
};

export default meta;
type Story = StoryObj<typeof ApprovalCard>;

const noop = () => {};

const limitRaise: ApprovalCardProps = {
  title: 'Raise the monthly limit to 120 hours',
  subtitle: 'North office',
  rows: [
    { key: 'now', label: 'Now', value: '80 hours a month, 52 used so far.' },
    { key: 'pace', label: 'At this pace', value: 'About 96 hours by the end of the month, so the new limit leaves room.' },
    { key: 'charged', label: 'Charged', value: 'Only for hours used, on the next invoice.' },
    { key: 'told', label: 'Who is told', value: 'The other owner, by email.' },
  ],
  action: { label: 'Raise to 120 hours', onAction: noop, confirm: 'passkey', shortcut: ['Enter'] },
  alternatives: [{ label: 'Other amount', onAction: noop }],
  onCancel: noop,
};

const limitLower: ApprovalCardProps = {
  ...limitRaise,
  title: 'Lower the monthly limit to 40 hours',
  rows: [
    { key: 'now', label: 'Now', value: '80 hours a month, 52 used so far.' },
    { key: 'once', label: 'At once', value: 'Running work finishes and nothing new starts.', tone: 'warning' },
    { key: 'told', label: 'Who is told', value: 'Nobody else.' },
  ],
  action: { label: 'Lower to 40 hours', onAction: noop, shortcut: ['Enter'] },
  alternatives: [{ label: 'Keep 80 hours', onAction: noop }],
};

const upgrade: ApprovalCardProps = {
  title: 'Move to the larger plan',
  rows: [
    { key: 'gets', label: 'Adds', value: 'Ten more seats and longer history.' },
    { key: 'card', label: 'Pays with', value: 'A card added on the payment page, in a new tab.' },
    { key: 'when', label: 'From', value: 'Today, prorated on the next invoice.' },
  ],
  action: { label: 'Continue to payment', onAction: noop },
  onCancel: noop,
};

const waitingOnPayment: ApprovalCardProps = {
  ...upgrade,
  state: 'waiting',
  waitingMessage: 'Waiting for the payment page. This closes by itself once the card is added.',
  alternatives: [
    { label: 'Open it again', onAction: noop },
    { label: 'I closed that page', onAction: noop },
  ],
  onCancelWaiting: noop,
};

const disabled: ApprovalCardProps = {
  ...limitRaise,
  disabledReason: 'The service that carries this out is not answering, so it waits. Everything else keeps working.',
};

function Column({ children }: { children: ReactNode }) {
  return <div style={{ display: 'grid', gap: 'var(--spacing-4)', maxWidth: '40rem' }}>{children}</div>;
}

/** Raising a limit: a passkey glyph on the primary and Enter as its key hint, with another amount and Cancel. */
export const LimitRaise: Story = {
  render: () => (
    <BothThemes>
      <ApprovalCard {...limitRaise} />
    </BothThemes>
  ),
};

/** Lowering a limit: a row in the warning tone, and keeping things as they are as the alternative. */
export const LimitLower: Story = {
  render: () => (
    <BothThemes>
      <ApprovalCard {...limitLower} />
    </BothThemes>
  ),
};

/** A plan change, then the wait on a payment page: the primary leaves, the message is announced, and Cancel is its own. */
export const WaitingOnPaymentPage: Story = {
  render: () => (
    <BothThemes>
      <Column>
        <ApprovalCard {...upgrade} />
        <ApprovalCard {...waitingOnPayment} />
      </Column>
    </BothThemes>
  ),
};

/** The primary held with its reason: focusable, described, and the reason drawn above the choices. */
export const Disabled: Story = {
  render: () => (
    <BothThemes>
      <ApprovalCard {...disabled} />
    </BothThemes>
  ),
};

/** Carried out, then done. */
export const BusyAndDone: Story = {
  render: () => (
    <BothThemes>
      <Column>
        <ApprovalCard {...limitRaise} state="busy" />
        <ApprovalCard {...limitRaise} state="done" receipt="The limit is 120 hours a month from now." />
      </Column>
    </BothThemes>
  ),
};

function Gallery() {
  return (
    <Column>
      <ApprovalCard {...limitRaise} />
      <ApprovalCard {...limitLower} />
      <ApprovalCard {...waitingOnPayment} />
      <ApprovalCard {...disabled} />
    </Column>
  );
}

export const Light: Story = { render: () => <Gallery />, globals: { theme: 'light' } };

export const Dark: Story = { render: () => <Gallery />, globals: { theme: 'dark' } };

export const Amethyst: Story = { render: () => <Gallery />, globals: { palette: 'amethyst' } };

export const AmethystLight: Story = { render: () => <Gallery />, globals: { palette: 'amethyst', theme: 'light' } };

/** The comfortable control scale: the choices grow with the medium control step. */
export const Comfortable: Story = { render: () => <Gallery />, globals: { controlScale: 'comfortable' } };

/** The card in an ask panel's proposal slot: focus lands on the primary, so Enter presses it, and Escape returns to the field. */
function InDock() {
  const [value, setValue] = useState('raise the limit');
  const [open, setOpen] = useState(true);
  const [state, setState] = useState<ApprovalState | null>('ready');
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: 'var(--spacing-5)' }}>
      <AskDock
        label="Ask"
        placeholder="Ask for something"
        value={value}
        onValueChange={setValue}
        open={open}
        onOpenChange={setOpen}
        onChoose={noop}
        proposalLabel="Plan to approve"
        proposal={
          state === null ? undefined : (
            <ApprovalCard
              {...limitRaise}
              state={state}
              action={{ label: 'Raise to 120 hours', confirm: 'passkey', shortcut: ['Enter'], onAction: () => setState('done') }}
              onCancel={() => setState(null)}
            />
          )
        }
      />
    </div>
  );
}

export const InsideAskDock: Story = { render: () => <InDock /> };

export const InsideAskDockAmethyst: Story = { render: () => <InDock />, globals: { palette: 'amethyst' } };
