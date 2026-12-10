import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProviderButton } from '@crewlethq/ui';

/**
 * Starts a sign-in with an identity provider. By default the kit's outline
 * button with the provider's mark before its name. `brand="provider"` follows
 * each provider's own sign-in guidance: Google's button colours for the
 * page's theme and its gradient G, and GitHub's current mark in black or
 * white for the page's theme on a neutral button of the same size.
 */
const meta: Meta<typeof ProviderButton> = {
  title: 'UI/ProviderButton',
  component: ProviderButton,
  args: { provider: 'google', action: 'continue', brand: 'kit' },
  argTypes: {
    provider: { control: 'inline-radio', options: ['google', 'github'] },
    action: { control: 'inline-radio', options: ['continue', 'sign-in', 'sign-up'] },
    brand: { control: 'inline-radio', options: ['kit', 'provider'] },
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

const branded = () => (
  <div style={stack}>
    <ProviderButton provider="google" brand="provider" />
    <ProviderButton provider="github" brand="provider" />
    <ProviderButton provider="google" brand="provider" action="sign-in" shape="pill" />
    <ProviderButton provider="github" brand="provider" action="sign-in" shape="pill" />
    <div style={{ display: 'flex', gap: 12 }}>
      <ProviderButton provider="google" brand="provider" action="sign-up" block={false} />
      <ProviderButton provider="github" brand="provider" disabledReason="Agree to the terms first." block={false} />
    </div>
  </div>
);

/** Each provider's own sign-in branding on a light page: Google's light button. */
export const BrandedLight: Story = { render: branded, globals: { theme: 'light' } };

/** On a dark page: Google's dark button, and GitHub's mark in white (black on a light page). */
export const BrandedDark: Story = { render: branded, globals: { theme: 'dark' } };

const kitAndBranded = () => (
  <div style={stack}>
    <ProviderButton provider="google" />
    <ProviderButton provider="github" />
    <ProviderButton provider="google" brand="provider" />
    <ProviderButton provider="github" brand="provider" />
  </div>
);

/**
 * The amethyst theme: the kit's buttons take its accent and edges, and the
 * branded ones keep each provider's own colours. Those follow the page's mode
 * on the root, so each mode is a story of its own rather than a side-by-side
 * panel.
 */
export const Amethyst: Story = { render: kitAndBranded, globals: { palette: 'amethyst', theme: 'dark' } };

/** The amethyst theme by day: Google's light button, and GitHub's mark in black. */
export const AmethystLight: Story = { render: kitAndBranded, globals: { palette: 'amethyst', theme: 'light' } };

/**
 * The comfortable control scale: the kit's buttons grow with the medium
 * control step, and the branded ones keep the height each provider fixes.
 */
export const Comfortable: Story = { render: kitAndBranded, globals: { controlScale: 'comfortable' } };
