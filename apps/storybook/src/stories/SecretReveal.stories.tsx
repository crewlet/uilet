import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button, SecretReveal } from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

const meta: Meta<typeof SecretReveal> = {
  title: 'UI/SecretReveal',
  component: SecretReveal,
};

export default meta;
type Story = StoryObj<typeof SecretReveal>;

const VALUE = 'tok_example_4f9a2c7e1b8d4a6f9c3e5b7a1d2f8c4e';

/** A secret shown once, drawn whole in mono, with Copy and Done. */
export const Basic: Story = {
  args: {
    value: VALUE,
    title: 'Your new token. Copy it now: it is shown once.',
    description: 'Scripts use it with your access.',
    focusOnMount: false,
    onDone: () => {},
  },
};

function Flow() {
  const [shown, setShown] = useState(false);
  return shown ? (
    <SecretReveal value={VALUE} title="Your new token. Copy it now: it is shown once." onDone={() => setShown(false)} />
  ) : (
    <Button size="small" variant="secondary" onClick={() => setShown(true)}>
      Make a token
    </Button>
  );
}

/** As it appears in answer to a press: focus lands on Copy, and Done puts it away for good. */
export const AfterAPress: Story = { render: () => <Flow /> };

/** Both palettes, at a narrow width where the actions drop under the value. */
export const InBothThemesNarrow: Story = {
  render: () => (
    <BothThemes>
      <div style={{ maxWidth: 320 }}>
        <SecretReveal value={VALUE} title="Your new token" focusOnMount={false} onDone={() => {}} />
      </div>
    </BothThemes>
  ),
};

/** The same in the amethyst theme, night and day. */
export const InAmethystNarrow: Story = { ...InBothThemesNarrow, globals: { palette: 'amethyst' } };

/** The comfortable control scale: Copy and Done grow with the control steps. */
export const Comfortable: Story = { ...Basic, globals: { controlScale: 'comfortable' } };
