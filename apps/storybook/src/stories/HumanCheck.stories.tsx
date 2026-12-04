import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { Button, FormField, HumanCheck, Input, Text, type HumanCheckHandle } from '@crewlethq/ui';

/**
 * Cloudflare's published test site keys. They work on any hostname, never
 * show a real challenge, and their tokens are only accepted by the matching
 * test secret keys.
 */
const TEST_SITE_KEYS = {
  passes: '1x00000000000000000000AA',
  blocks: '2x00000000000000000000AB',
  interactive: '3x00000000000000000000FF',
} as const;

/**
 * Asks Cloudflare Turnstile whether the reader is a person, and hands the form
 * a single-use token. These stories load Turnstile's script from
 * challenges.cloudflare.com, the one third-party request the kit makes, so on
 * a closed network they show the failure state with its retry. Switch the
 * theme in the toolbar: the widget follows it.
 */
const meta: Meta<typeof HumanCheck> = {
  title: 'UI/HumanCheck',
  component: HumanCheck,
  args: { siteKey: TEST_SITE_KEYS.passes, action: 'login', size: 'flexible' },
  argTypes: {
    siteKey: {
      control: 'inline-radio',
      options: Object.values(TEST_SITE_KEYS),
      description: 'Cloudflare test keys: always passes, always blocks, forces an interactive challenge.',
    },
    size: { control: 'inline-radio', options: ['flexible', 'normal', 'compact'] },
    theme: { control: 'inline-radio', options: [undefined, 'light', 'dark'] },
    onToken: { action: 'token' },
    onExpire: { action: 'expired' },
    onError: { action: 'error' },
  },
};

export default meta;
type Story = StoryObj<typeof HumanCheck>;

const column: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 400 };

export const Playground: Story = {};

/** The always-pass key: the widget solves itself and hands over a token. */
export const Passes: Story = { args: { siteKey: TEST_SITE_KEYS.passes } };

/** The always-block key: the check fails, says so, and offers to try again. */
export const Blocks: Story = { args: { siteKey: TEST_SITE_KEYS.blocks } };

/** The key that forces an interactive challenge: the reader ticks the box. */
export const Interactive: Story = { args: { siteKey: TEST_SITE_KEYS.interactive } };

/** The narrow footprint, for a column under 300px. */
export const Compact: Story = { args: { size: 'compact' } };

/**
 * A sign-in form: submit waits for a token, sends it once, then resets the
 * check, because a token is good for one request.
 */
export const InAForm: Story = {
  render: function InAForm(args) {
    const check = useRef<HumanCheckHandle>(null);
    const [token, setToken] = useState<string | null>(null);
    const [sent, setSent] = useState(0);
    return (
      <form
        style={column}
        onSubmit={(event) => {
          event.preventDefault();
          setSent((n) => n + 1);
          setToken(null);
          check.current?.reset();
        }}
      >
        <FormField label="Email">
          <Input type="email" autoComplete="email" />
        </FormField>
        <HumanCheck
          {...args}
          ref={check}
          onToken={setToken}
          onExpire={() => setToken(null)}
          onError={() => setToken(null)}
        />
        <Button type="submit" variant="primary" disabledReason={token ? undefined : 'Waiting for the human check.'}>
          Sign in
        </Button>
        <Text variant="caption">{sent === 0 ? 'Nothing sent yet.' : `Sent ${sent} time${sent === 1 ? '' : 's'}, each with a fresh token.`}</Text>
      </form>
    );
  },
};

/** At phone width (390px less the page's inset), the flexible widget still fits. */
export const PhoneWidth: Story = {
  render: (args) => (
    <div style={{ width: 358 }}>
      <HumanCheck {...args} />
    </div>
  ),
};
