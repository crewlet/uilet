import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProviderButton } from '@crewlethq/ui';

/**
 * Starts a sign-in with an identity provider. The provider's own mark,
 * unchanged, before its name: Google's "G" in its four colours, GitHub's mark
 * in the text colour. Switch the theme in the toolbar: both read on either.
 */
const meta: Meta<typeof ProviderButton> = {
  title: 'UI/ProviderButton',
  component: ProviderButton,
  args: { provider: 'google', action: 'continue' },
  argTypes: {
    provider: { control: 'inline-radio', options: ['google', 'github'] },
    action: { control: 'inline-radio', options: ['continue', 'sign-in', 'sign-up'] },
  },
};

export default meta;
type Story = StoryObj<typeof ProviderButton>;

export const Playground: Story = {};

const stack: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 360 };

/** The pair a sign-in screen offers, in each wording the providers allow. */
export const Pair: Story = {
  render: () => (
    <div style={stack}>
      <ProviderButton provider="google" />
      <ProviderButton provider="github" />
      <ProviderButton provider="google" action="sign-in" />
      <ProviderButton provider="github" action="sign-up" />
    </div>
  ),
};

/** Mid-redirect, and held until a box is ticked. */
export const States: Story = {
  render: () => (
    <div style={stack}>
      <ProviderButton provider="google" loading />
      <ProviderButton provider="github" disabledReason="Agree to the terms first." />
    </div>
  ),
};
