import type { Meta, StoryObj } from '@storybook/react-vite';
import { Tag, Text, type TextVariant } from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

const meta: Meta<typeof Text> = {
  title: 'UI/Text',
  component: Text,
  args: { variant: 'body', children: 'The org chart is the execution graph.' },
  argTypes: {
    variant: {
      control: 'select',
      options: ['display', 'stat', 'heading', 'lead', 'body', 'cell', 'caption', 'label', 'inherit'],
    },
    tone: { control: 'inline-radio', options: [undefined, 'primary', 'secondary', 'tertiary'] },
    mono: { control: 'boolean' },
    numeric: { control: 'boolean' },
    truncate: { control: 'boolean' },
    titleWhenCut: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof Text>;

const REGISTERS: { variant: TextVariant; what: string }[] = [
  { variant: 'display', what: 'A page title' },
  { variant: 'stat', what: '12,400' },
  { variant: 'heading', what: 'A panel title' },
  { variant: 'lead', what: 'The sentence that introduces a screen' },
  { variant: 'body', what: 'Body copy, and the one that needs no thought' },
  { variant: 'cell', what: 'A value inside a dense row' },
  { variant: 'caption', what: 'Metadata beside a value' },
  { variant: 'label', what: 'A column head' },
];

/** Every register at once, which is the only way to read a scale. */
export const Registers: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)' }}>
      {REGISTERS.map(({ variant, what }) => (
        <div key={variant} style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-4)' }}>
          <Text variant="label" style={{ width: 80, flex: 'none' }}>
            {variant}
          </Text>
          <Text variant={variant}>{what}</Text>
        </div>
      ))}
    </div>
  ),
};

/**
 * A register sets its own ink, and a tone overrides it. There is deliberately
 * no decoration step: that ink is measured into the 2.8 to 4.5:1 band and
 * carries a mark, never a word.
 */
export const Tones: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)' }}>
      <Text>Primary, the default</Text>
      <Text tone="secondary">Secondary, for a supporting sentence</Text>
      <Text tone="tertiary">Tertiary, for a fact a reader still has to read</Text>
      <Text variant="caption">A caption, quiet without being told to be</Text>
    </div>
  ),
};

/** Tabular figures, so a number that ticks up moves nothing beside it. */
export const Numeric: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-1)' }}>
      <Text variant="cell" numeric>
        1,111,111
      </Text>
      <Text variant="cell" numeric>
        8,888,888
      </Text>
      <Text variant="cell">1,111,111 without tabular figures</Text>
      <Text variant="cell">8,888,888 without tabular figures</Text>
    </div>
  ),
};

/** One line, two lines, or a bounded measure. A cut line or clamp shows its whole words on hover. */
export const Cutting: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', maxWidth: 320 }}>
      <Text truncate>A single line that has more to say than the column it sits in has room for</Text>
      <Text clamp={2}>
        Two lines, then an ellipsis. A summary in a card belongs here: the reader gets enough to
        decide whether to open the record, and the card stays the height of every other card.
      </Text>
      <Text as="p" measure="narrow">
        A bounded measure, so a paragraph in a side panel does not run the full width of a desk
        monitor and lose the reader between one line and the next.
      </Text>
    </div>
  ),
};

const CUT_LINES: { words: string; mono?: boolean }[] = [
  { words: 'Fits whole' },
  { words: 'A name long enough to be cut at the column’s end' },
  { words: 'deploy-preview --region=eu-west-1 --replicas=3 --wait', mono: true },
  { words: 'Antwortet nur innerhalb des Produktionsarbeitsbereichs' },
];

/**
 * A line cut to its column carries its whole words on the pointer's title,
 * measured when the pointer arrives: hover each line. The first fits, so it
 * carries none. The last pair is the same column with the title left to
 * something else (`titleWhenCut={false}`), as under a Tooltip.
 */
export const WholeWordsWhenCut: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--spacing-5)', maxWidth: 480 }}>
      {(['ltr', 'rtl'] as const).map((dir) => (
        <div
          key={dir}
          dir={dir}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--spacing-1)',
            width: 220,
            padding: 'var(--spacing-2)',
            border: '1px dashed var(--color-border-default)',
          }}
        >
          {CUT_LINES.map(({ words, mono }) => (
            <Text key={words} variant="cell" truncate mono={mono}>
              {dir === 'rtl' && !mono ? 'يجيب فقط داخل مساحة عمل الإنتاج، وليس في أي مكان آخر' : words}
            </Text>
          ))}
          <Text variant="caption" tone="secondary" truncate titleWhenCut={false}>
            No title of its own: something else shows these words whole
          </Text>
        </div>
      ))}
    </div>
  ),
};

/**
 * `inherit` sets nothing of its own, so a run keeps the register of the words
 * around it and changes one thing: the mono face for a literal inside a
 * sentence or a chip, where a body-sized run would be a shout.
 */
export const InheritInASentence: Story = {
  render: () => (
    // Held to the start, so the tag hugs its words rather than stretching
    // across the column as a pill the page's width.
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--spacing-3)' }}>
      <Text as="p" variant="caption">
        Present it as{' '}
        <Text variant="inherit" mono>
          Authorization: Bearer …
        </Text>
        .
      </Text>
      <Tag size="sm" appearance="outline">
        Slack{' '}
        <Text variant="inherit" mono>
          #ops
        </Text>
      </Tag>
    </div>
  ),
};

/** A status's own ink, for words that report one, in both modes. The words still say the status. */
export const StatusTones: Story = {
  render: () => (
    <BothThemes>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)' }}>
        <Text tone="success">Paid</Text>
        <Text tone="warning">Expires in 3 days</Text>
        <Text tone="danger">Payment failed</Text>
        <Text as="time" dateTime="2026-03-03" variant="caption">
          3 Mar 2026
        </Text>
      </div>
    </BothThemes>
  ),
};

/** The status tones in the amethyst theme, night and day. */
export const StatusTonesAmethyst: Story = { ...StatusTones, globals: { palette: 'amethyst' } };
