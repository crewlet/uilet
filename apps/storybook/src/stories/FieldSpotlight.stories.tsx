import { useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, FieldSpotlight, FormField, Input, Switch, type FieldSpotlightHandle } from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

/**
 * A ring and a short pinned label round a form control an assistant is
 * filling or pointing at. Nothing moves: the ring stands in the gap between
 * the control and its help line, and the label is pinned over the end of the
 * label row. Pass `labelId` to the field's `describedBy` so the control is
 * described by it.
 */
const meta: Meta<typeof FieldSpotlight> = {
  title: 'UI/FieldSpotlight',
  component: FieldSpotlight,
  args: { label: 'Ask Crewlet: paste your key here', tone: 'accent', pulse: false, active: true },
  argTypes: {
    tone: { control: 'inline-radio', options: ['accent', 'success'] },
    pulse: { control: 'boolean' },
    active: { control: 'boolean' },
  },
  render: (args) => (
    <div style={{ maxWidth: 390, paddingTop: 'var(--spacing-4)' }}>
      <KeyField {...args} />
    </div>
  ),
};

export default meta;
type Story = StoryObj<typeof FieldSpotlight>;

type SpotArgs = Partial<React.ComponentProps<typeof FieldSpotlight>> & { error?: string };

function KeyField({ label = 'Ask Crewlet: paste your key here', error, ...spot }: SpotArgs) {
  return (
    <FormField label="API key" helper="Create one on your API keys page." error={error} describedBy="api-key-spot">
      {(field) => (
        <FieldSpotlight {...spot} label={label} labelId="api-key-spot">
          <Input
            id={field.id}
            aria-describedby={field.describedBy}
            aria-invalid={field.invalid || undefined}
            placeholder="Paste your key here"
          />
        </FieldSpotlight>
      )}
    </FormField>
  );
}

/** Pointing at a field the person fills themselves, such as a secret. */
export const Pointing: Story = {};

/** EVERY STATE, in both themes at a phone's width: pointing, filling, filled, saved, over an error, and off. */
export const States: Story = {
  render: () => (
    <BothThemes>
      <div style={{ display: 'grid', gap: 'var(--spacing-6)', maxWidth: 390, paddingTop: 'var(--spacing-4)' }}>
        <KeyField />
        <KeyField label="Ask Crewlet is filling this" pulse />
        <KeyField label="Filled by Ask Crewlet" />
        <KeyField label="Saved to Secrets" tone="success" />
        <KeyField label="Ask Crewlet: paste your key here" error="This key was refused by Datadog." />
        <KeyField active={false} />
      </div>
    </BothThemes>
  ),
};

/** `inline` hugs a control that sizes to its content, such as a switch. */
export const Inline: Story = {
  render: () => (
    <BothThemes>
      <div style={{ paddingTop: 'var(--spacing-6)', display: 'flex', justifyContent: 'flex-end', maxWidth: 390 }}>
        <FieldSpotlight inline label="Filled by Ask Crewlet" pulse>
          <Switch label="Let agents reach Google Play" checked onCheckedChange={() => {}} size="sm" />
        </FieldSpotlight>
      </div>
    </BothThemes>
  ),
};

/** `reveal()` scrolls the field to the middle of its scroller and focuses it, gliding only without reduced motion. */
export const Reveal: Story = {
  render: function Render() {
    const spot = useRef<FieldSpotlightHandle>(null);
    const [active, setActive] = useState(false);
    return (
      <div style={{ display: 'grid', gap: 'var(--spacing-3)', maxWidth: 390 }}>
        <Button
          size="small"
          variant="primary"
          onClick={() => {
            setActive(true);
            spot.current?.reveal();
          }}
        >
          Show me the field
        </Button>
        <div
          style={{
            height: 240,
            overflow: 'auto',
            padding: 'var(--spacing-3)',
            border: '1px solid var(--color-border-default)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <div style={{ height: 480 }} />
          <FormField label="API key" helper="Create one on your API keys page." describedBy="reveal-spot">
            {(field) => (
              <FieldSpotlight ref={spot} active={active} label="Ask Crewlet: paste your key here" labelId="reveal-spot">
                <Input id={field.id} aria-describedby={field.describedBy} />
              </FieldSpotlight>
            )}
          </FormField>
          <div style={{ height: 480 }} />
        </div>
      </div>
    );
  },
};
