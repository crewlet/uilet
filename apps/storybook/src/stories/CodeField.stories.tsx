import type { Meta, StoryObj } from '@storybook/react-vite';
import { CodeField } from '@crewlethq/ui';

/**
 * A one-time code: six cells with a gap after the third, drawn under one text
 * input, so a paste, an autofilled code, a password manager and a screen
 * reader all meet one field. The digits stand in the cells by CSS alone, and
 * the package README documents the static markup a page with no script draws.
 */
const meta: Meta<typeof CodeField> = {
  title: 'UI/CodeField',
  component: CodeField,
  args: { label: 'Code', helper: 'The six digits from the email.', size: 'lg' },
  argTypes: {
    size: { control: 'inline-radio', options: ['md', 'lg'] },
  },
};

export default meta;
type Story = StoryObj<typeof CodeField>;

export const Playground: Story = {};

const column: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 360 };

const states = () => (
  <div style={column}>
    <CodeField label="Empty" helper="The six digits from the email." />
    <CodeField label="Partly filled" defaultValue="482" />
    <CodeField label="Filled" defaultValue="482913" />
    <CodeField label="Refused" defaultValue="482914" error="That code does not match." />
    <CodeField label="Disabled" defaultValue="48" disabled />
  </div>
);

/** Empty, partly filled, filled, refused and disabled. Tab in to see every cell ring. */
export const States: Story = { render: states };

export const Light: Story = { render: states, globals: { theme: 'light' } };

export const Dark: Story = { render: states, globals: { theme: 'dark' } };

export const Amethyst: Story = { render: states, globals: { palette: 'amethyst' } };

export const AmethystLight: Story = { render: states, globals: { palette: 'amethyst', theme: 'light' } };

/**
 * Both sizes on the default control scale, then in a region on the
 * comfortable one: the medium field grows with it, the large one is kept.
 */
export const Comfortable: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 48, flexWrap: 'wrap' }}>
      <div style={column}>
        <CodeField label="Large, default scale" defaultValue="4829" />
        <CodeField label="Medium, default scale" size="md" defaultValue="4829" />
      </div>
      <div className="crewlet-control-scale-comfortable" style={column}>
        <CodeField label="Large, comfortable scale" defaultValue="4829" />
        <CodeField label="Medium, comfortable scale" size="md" defaultValue="4829" />
      </div>
    </div>
  ),
};

const PHONE = {
  phone: { name: 'A small phone', styles: { width: '320px', height: '640px' }, type: 'mobile' },
} as const;

/** At the narrowest phone width the cells narrow and stay a control tall. */
export const Phone: Story = {
  render: states,
  parameters: { viewport: { options: PHONE } },
  globals: { viewport: { value: 'phone' } },
};
