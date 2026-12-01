import type { Meta, StoryObj } from '@storybook/react-vite';
import { Link, OrgTableName, Text } from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

const meta: Meta<typeof Link> = {
  title: 'UI/Link',
  component: Link,
  args: { href: '#/org', children: 'the org chart' },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'subtle', 'quiet'] },
    size: { control: 'inline-radio', options: ['body', 'caption', 'inherit'] },
    external: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof Link>;

export const InASentence: Story = {
  render: (args) => (
    <Text as="p">
      Every seat in <Link {...args} /> is a queue-driven runtime.
    </Text>
  ),
};

/** An identity a reader clicks through to, rather than an instruction. */
export const Subtle: Story = {
  args: { variant: 'subtle', children: 'Chief Executive' },
};

/**
 * A reference among other words: the task a question is about, named in the
 * sentence over it. A softer ink than a navigation, no underline even on
 * hover, and the full accent ink once a pointer reaches it. `size="inherit"`
 * takes the sentence's own size.
 */
export const Quiet: Story = {
  render: () => (
    <Text as="p" variant="caption">
      <strong>Crewlet-PM</strong> asks for your approval on{' '}
      <Link href="#/worklet/FAIR-3" variant="quiet" size="inherit">
        FAIR-3 Ledger and settlement
      </Link>
    </Text>
  ),
};

/**
 * The register that made this a component rather than a class. Spelled as a
 * caption-sized piece of text, this took the caption's quiet ink and stopped
 * reading as a link at all.
 */
export const Caption: Story = {
  args: { size: 'caption', children: 'evt_01HZXQ' },
};

/**
 * The mark AND the sentence. The glyph alone says "new tab" to somebody
 * looking at it and nothing at all to somebody listening, so a visually
 * hidden "(opens in a new tab)" travels with it.
 */
export const External: Story = {
  args: { external: true, href: 'https://docs.crewlet.com', children: 'the documentation' },
};

/** A whole row is the target: no underline, and the ring is drawn inside. */
export const BlockRow: Story = {
  render: () => (
    <div style={{ maxWidth: 360, border: '1px solid var(--color-border-default)', borderRadius: 'var(--radius-lg)' }}>
      <Link href="#/turns/t-1" block style={{ padding: 'var(--spacing-3)' }}>
        <Text variant="cell">Turn t-1</Text>
        <br />
        <Text variant="caption">execute, 4 rounds</Text>
      </Link>
    </div>
  ),
};

/**
 * A name that is also a link (`variant="plain"`), in the ink it already has
 * there: a toned row's name keeps its hue, and the underline on hover and
 * focus says it opens the seat's page.
 */
export const Plain: Story = {
  render: () => (
    <BothThemes>
      <OrgTableName
        avatar={{ name: 'Product Lead', kind: 'agent' }}
        tone="purple"
        name={
          <Link href="#/seats/product-lead" variant="plain" size="inherit">
            Product Lead
          </Link>
        }
        caption="agent · @product-lead"
      />
    </BothThemes>
  ),
};
