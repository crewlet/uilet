import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, PricingCard, PricingSteps, type PricingStep } from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

/**
 * Plans as steps that rise from left to right: the current one marked, a
 * feature the reader asked for highlighted wherever it appears, features that
 * are not available yet drawn quietly, and one action per step. On a phone the
 * steps stack without rising. Every word and amount is the caller's.
 */
const meta: Meta<typeof PricingSteps> = {
  title: 'UI/PricingSteps',
  component: PricingSteps,
};

export default meta;
type Story = StoryObj<typeof PricingSteps>;

const price = (amount: string, cadence: string) => (
  <>
    <PricingCard.Amount>{amount}</PricingCard.Amount>
    <PricingCard.Cadence>{cadence}</PricingCard.Cadence>
  </>
);

const steps: PricingStep[] = [
  {
    id: 'basic',
    title: 'Basic',
    price: price('$10', 'a month'),
    features: [
      { id: 'projects', label: 'Unlimited projects' },
      { id: 'history', label: 'Thirty days of history' },
    ],
    action: <Button variant="ghost">Move down to Basic</Button>,
  },
  {
    id: 'plus',
    title: 'Plus',
    price: price('$40', 'a month'),
    note: 'Or $400 a year',
    current: true,
    features: [
      { id: 'projects', label: 'Unlimited projects' },
      { id: 'history', label: 'A year of history' },
      { id: 'roles', label: 'Custom roles' },
    ],
  },
  {
    id: 'pro',
    title: 'Pro',
    price: price('$120', 'a month'),
    features: [
      { id: 'everything', label: 'Everything in Plus' },
      { id: 'single-sign-on', label: 'Single sign-on' },
      { id: 'export', label: 'Data export', coming: true },
    ],
    action: <Button variant="primary">Move up to Pro</Button>,
  },
  {
    id: 'custom',
    title: 'Custom',
    price: price('Quoted', 'per year'),
    features: [
      { id: 'everything-pro', label: 'Everything in Pro' },
      { id: 'region', label: 'A region of your choice', coming: true },
    ],
    action: <Button variant="outline">Contact us</Button>,
  },
];

const labels = { current: 'Your plan', wanted: 'You asked for:', coming: 'Coming soon' };

function Row() {
  return <PricingSteps aria-label="Plans" steps={steps} wantedFeatureId="single-sign-on" labels={labels} />;
}

/** Four steps with the current one second, a wanted feature in the third, and two coming features. */
export const Default: Story = {
  render: () => (
    <BothThemes>
      <Row />
    </BothThemes>
  ),
};

export const Light: Story = { render: () => <Row />, globals: { theme: 'light' } };

export const Dark: Story = { render: () => <Row />, globals: { theme: 'dark' } };

export const Amethyst: Story = { render: () => <Row />, globals: { palette: 'amethyst' } };

export const AmethystLight: Story = { render: () => <Row />, globals: { palette: 'amethyst', theme: 'light' } };

/** The comfortable control scale: each step's action grows with the medium control step. */
export const Comfortable: Story = { render: () => <Row />, globals: { controlScale: 'comfortable' } };

/** On a phone the steps stack in order and do not rise. */
export const Phone: Story = {
  render: () => <Row />,
  parameters: {
    viewport: {
      options: { phone: { name: 'Phone', styles: { width: '390px', height: '844px' }, type: 'mobile' } },
    },
  },
  globals: { viewport: { value: 'phone', isRotated: false } },
};
