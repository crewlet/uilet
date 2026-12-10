import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { StatChip } from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

/**
 * A figure a top bar carries and the way to what it counts: a dot, a count in
 * tabular figures and its word. A chip that filters the page is pressed; one
 * that navigates is current on its page. `tone="attention"` is what waits on
 * the reader.
 */
const meta: Meta<typeof StatChip> = {
  title: 'UI/StatChip',
  component: StatChip,
};

export default meta;
type Story = StoryObj<typeof StatChip>;

function Row() {
  const [on, setOn] = useState<'working' | 'need' | null>('working');
  const toggle = (next: 'working' | 'need') => setOn((was) => (was === next ? null : next));
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)' }}>
      <StatChip count={8} label="working" dot="live" pulse pressed={on === 'working'} onClick={() => toggle('working')} />
      <StatChip count={2} label="need you" dot="brand" tone="attention" pressed={on === 'need'} onClick={() => toggle('need')} />
      <StatChip count="$48" label="this month" href="#/spend" current />
      <StatChip count={0} label="to check" href="#/checks" />
    </div>
  );
}

/** Four chips in both modes: two filters (one pressed), a current link and a quiet one. */
export const States: Story = {
  render: () => (
    <BothThemes>
      <Row />
    </BothThemes>
  ),
};

/** The amethyst theme, night and day: the live dot in its amber, the pressed ground and the attention count in its violet. */
export const Amethyst: Story = { ...States, globals: { palette: 'amethyst' } };

/** The small step, for a toolbar or a row. */
export const Small: Story = {
  render: () => (
    <BothThemes>
      <div style={{ display: 'flex', gap: 'var(--spacing-2)' }}>
        <StatChip size="sm" count={3} label="running" dot="live" />
        <StatChip size="sm" count={1} label="waiting" dot="brand" tone="attention" pressed />
      </div>
    </BothThemes>
  ),
};

/** The comfortable control scale: the chips grow with the bar's other controls. */
export const Comfortable: Story = {
  render: () => (
    <div className="crewlet-control-scale-comfortable">
      <BothThemes>
        <Row />
      </BothThemes>
    </div>
  ),
};
