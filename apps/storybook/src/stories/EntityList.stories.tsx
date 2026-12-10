import type { Meta, StoryObj } from '@storybook/react-vite';
import { LaptopGlyph, ListChecksGlyph, MonitorGlyph, SmartphoneGlyph } from '@crewlethq/icons/glyphs';
import { Avatar, Button, ButtonLink, EntityList, IconTile, Tag } from '@crewlethq/ui';

/**
 * People, seats or records an answer names: the avatar or glyph, the name
 * over one fact, and the row's own link. As a card under a title, or bare.
 */
const meta: Meta<typeof EntityList> = {
  title: 'UI/EntityList',
  component: EntityList,
  decorators: [(Story) => <div style={{ maxWidth: 388 }}>{Story()}</div>],
};

export default meta;
type Story = StoryObj<typeof EntityList>;

const open = (href: string, label = 'Open') => (
  <ButtonLink href={href} variant="ghost" size="small">
    {label}
  </ButtonLink>
);

export const People: Story = {
  args: {
    title: 'Who can approve spend',
    items: [
      { id: 'jane', name: 'Jane Founder', fact: 'Owner', avatar: <Avatar name="Jane Founder" size="sm" />, action: open('#/people/jane', 'Profile') },
      { id: 'kai', name: 'Kai Rivera', fact: 'Admin', avatar: <Avatar name="Kai Rivera" size="sm" />, action: open('#/people/kai', 'Profile') },
    ],
  },
};

export const Seats: Story = {
  args: {
    title: 'Agents in Core',
    items: [
      { id: 'swe', name: 'Agent SWE', fact: 'Working on ENG-142', avatar: <Avatar name="Agent SWE" kind="agent" size="sm" />, action: open('#/agents/swe', 'Profile') },
      { id: 'ai', name: 'Agent AI Systems Engineer', fact: 'Idle for 2 hours', avatar: <Avatar name="Agent AI Systems Engineer" kind="agent" size="sm" />, action: open('#/agents/ai', 'Profile') },
    ],
  },
};

export const Tasks: Story = {
  args: {
    label: 'Blocked tasks',
    items: [
      { id: 'eng-142', name: 'ENG-142 · Migrate the build cache', fact: 'Blocked · Core', avatar: <ListChecksGlyph size="sm" />, action: open('#/work/ENG-142') },
      { id: 'eng-133', name: 'ENG-133 · Remove the legacy export endpoint', fact: 'Blocked · Executives', avatar: <ListChecksGlyph size="sm" />, action: open('#/work/ENG-133') },
    ],
  },
};

/** A titled list folds as its card does: the title opens it and the summary counts the rows. */
export const Folded: Story = {
  args: {
    title: 'Who can approve spend',
    collapsible: true,
    summary: '2 people',
    items: [
      { id: 'jane', name: 'Jane Founder', fact: 'Owner', avatar: <Avatar name="Jane Founder" size="sm" />, action: open('#/people/jane', 'Profile') },
      { id: 'kai', name: 'Kai Rivera', fact: 'Admin', avatar: <Avatar name="Kai Rivera" size="sm" />, action: open('#/people/kai', 'Profile') },
    ],
  },
};

/** Rows with a tile, a pill after the name, and a flagged row that wants a second look. */
export const SessionsWithAPillAndAFlag: Story = {
  args: {
    label: 'Where you are signed in',
    items: [
      {
        id: 'here',
        name: 'Desktop browser',
        fact: 'Signed in today',
        avatar: <IconTile size="sm"><MonitorGlyph /></IconTile>,
        pill: <Tag size="sm">This browser</Tag>,
      },
      {
        id: 'phone',
        name: 'Phone browser',
        fact: 'Signed in last week',
        avatar: <IconTile size="sm"><SmartphoneGlyph /></IconTile>,
        action: <Button size="small" variant="secondary">Sign out</Button>,
      },
      {
        id: 'new',
        name: 'Laptop browser',
        fact: 'Signed in yesterday with an emailed code',
        avatar: <IconTile size="sm"><LaptopGlyph /></IconTile>,
        flagged: 'New device',
        action: <Button size="small" variant="secondary">Sign out</Button>,
      },
    ],
  },
};

/** The same rows in the amethyst theme. */
export const SessionsWithAPillAndAFlagAmethyst: Story = { ...SessionsWithAPillAndAFlag, globals: { palette: 'amethyst' } };
