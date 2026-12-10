import type { Meta, StoryObj } from '@storybook/react-vite';
import { StepCount, Text } from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

const meta: Meta<typeof StepCount> = {
  title: 'UI/StepCount',
  component: StepCount,
  args: { current: 2, total: 4 },
};

export default meta;
type Story = StoryObj<typeof StepCount>;

/** Where a run stands, inline: a pip per step and the count in words. */
export const Basic: Story = {};

/** Under way, stopped and finished, as rows draw them under a name. */
export const States: Story = {
  render: () => (
    <BothThemes>
      <div style={{ display: 'grid', gap: 'var(--spacing-3)' }}>
        {(['active', 'failed', 'done'] as const).map((state) => (
          <div key={state} style={{ display: 'grid', gap: 'var(--spacing-1)' }}>
            <Text variant="cell">Setting up a company</Text>
            <StepCount current={3} total={5} state={state} />
          </div>
        ))}
      </div>
    </BothThemes>
  ),
};

/** The same three in the amethyst theme, night and day. */
export const StatesAmethyst: Story = { ...States, globals: { palette: 'amethyst' } };

/** Without pips, for a row too narrow to carry them. */
export const WordsAlone: Story = { args: { pips: false } };
