import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { CrewletIcon } from '@crewlethq/icons';
import { CrewletChristmas } from '@crewlethq/icons/christmas';
import { Button } from '@crewlethq/ui';

/*
 * The Crewlet mark for the Christmas season: a drop-in for CrewletIcon that is
 * the mark until it plays. The scenes are drawn outside its box, so every
 * story here gives it room to the left and above.
 */

const meta = {
  title: 'Icons/CrewletChristmas',
  component: CrewletChristmas,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'The Crewlet mark with a Santa hat, a snowman and skates. Rest the pointer on it, or tap it, and it plays the next scene. Import it from `@crewlethq/icons/christmas`.',
      },
    },
  },
  argTypes: {
    entrance: { control: 'inline-radio', options: ['hat', 'rise'] },
    opening: { control: 'boolean' },
    delay: { control: { type: 'number', min: 0, step: 0.5 } },
  },
  args: { entrance: 'hat', opening: true, delay: 0.5, width: 150, height: 100 },
} satisfies Meta<typeof CrewletChristmas>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Room for the scenes, so a story shows all of them. */
const stage: CSSProperties = { display: 'grid', justifyItems: 'end', gap: 'var(--spacing-5)', padding: '140px 60px 0 260px' };

/** The props are read when it mounts, so a changed control mounts it again. */
export const Playground: Story = {
  render: (args) => (
    <div style={stage}>
      <CrewletChristmas key={JSON.stringify(args)} {...args} />
    </div>
  ),
};

const lockup: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 'var(--spacing-2)',
  color: 'var(--color-text-primary)',
  fontSize: 22,
  fontWeight: 500,
  textDecoration: 'none',
};

/** In a site's header, where all of the link starts the next scene. Both marks stand in the same place. */
export const InALogo: Story = {
  args: { width: 30, height: 20 },
  render: (args) => (
    <div style={{ display: 'grid', gap: 'var(--spacing-6)', padding: '40px 40px 0 80px' }}>
      <a href="#home" style={lockup}>
        <CrewletChristmas {...args} />
        Crewlet
      </a>
      <a href="#home" style={lockup}>
        <CrewletIcon width={30} height={20} />
        Crewlet
      </a>
    </div>
  ),
};

/** Coming up from behind the edge it stands on, and played again on request. */
export const OnAnEdge: Story = {
  args: { entrance: 'rise', width: 72, height: 48 },
  render: function OnAnEdgeStory(args) {
    const [run, setRun] = useState(0);
    return (
      <div style={{ display: 'grid', gap: 'var(--spacing-4)', width: 460, paddingTop: 110 }}>
        <div
          style={{
            position: 'relative',
            height: 120,
            borderRadius: 'var(--radius-2xl)',
            background: 'var(--color-surface-subtle)',
            border: '1px solid var(--color-border-default)',
          }}
        >
          {/* Its feet stand 86 percent of the way down its own box. */}
          <CrewletChristmas key={run} {...args} style={{ position: 'absolute', right: 24, bottom: 'calc(100% - 48px * 0.138)' }} />
        </div>
        <Button variant="secondary" size="small" onClick={() => setRun(run + 1)}>
          Play again
        </Button>
      </div>
    );
  },
};

/** Already built, for a surface that mounts it again. */
export const Built: Story = {
  args: { opening: false },
  render: (args) => (
    <div style={stage}>
      <CrewletChristmas {...args} />
    </div>
  ),
};
