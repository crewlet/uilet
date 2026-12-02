import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button, Card, IconButton, Text, useShortcut } from '@crewlethq/ui';
import { BookOpenGlyph, PauseGlyph, PlusGlyph, SaveGlyph } from '@crewlethq/icons/glyphs';
import { BothThemes } from '../BothThemes';

/**
 * The button, and the hierarchy its variants are.
 *
 * `primary` is the one action on the screen and takes the accent fill;
 * `accent` is the same recipe under the name a call site may already spell.
 * `secondary` is everything else, `ghost` is for a dense toolbar,
 * `outline` is the branded yes on a page that already has a primary, and
 * `danger` is a secondary that has gone red: it holds the neutral weight
 * until it is pointed at, because it sits beside Cancel and it is the one
 * button nobody should press by reflex.
 */
const meta: Meta<typeof Button> = {
  title: 'UI/Button',
  component: Button,
  args: {
    children: 'Open documentation',
    variant: 'primary',
    size: 'medium',
    shape: 'square',
  },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['primary', 'secondary', 'outline', 'ghost', 'accent', 'danger'],
    },
    size: { control: 'inline-radio', options: ['small', 'medium', 'large'] },
    shape: { control: 'inline-radio', options: ['square', 'pill'] },
  },
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Primary: Story = {};

export const Secondary: Story = { args: { variant: 'secondary' } };

export const Outline: Story = { args: { variant: 'outline' } };

export const Ghost: Story = { args: { variant: 'ghost', children: 'Cancel' } };

export const Accent: Story = { args: { variant: 'accent', children: 'Continue' } };

/**
 * Destructive. It states itself in the critical INK and takes the hue on
 * hover, so the row it is in does not pull the eye to the answer that
 * deletes.
 */
export const Danger: Story = { args: { variant: 'danger', children: 'Delete forever' } };

/**
 * THE WHOLE REGISTER AT ONCE, which is what a review of the look actually
 * needs: every variant in one row over every size, so the hierarchy is read
 * as a hierarchy rather than one button at a time. Switch the theme and the
 * density in the toolbar above; every height here is a control step and every
 * pad a scale step, so nothing in the row can drift.
 */
export const Register: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {(['small', 'medium', 'large'] as const).map((size) => (
        <div key={size} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {(['primary', 'secondary', 'outline', 'ghost', 'accent', 'danger'] as const).map((variant) => (
            <Button key={variant} variant={variant} size={size}>
              {variant}
            </Button>
          ))}
          <Button variant="secondary" size={size} disabled>
            disabled
          </Button>
        </div>
      ))}
    </div>
  ),
};

export const Pill: Story = { args: { shape: 'pill', children: 'Get started' } };

/** A name read whole, in a column too narrow for it: its words wrap, and the box keeps to the line. */
export const Wrap: Story = {
  render: () => (
    <div style={{ width: 220, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
      <Button variant="secondary" size="small" wrap>
        Open Site Reliability Engineer&apos;s App Store Connect identity
      </Button>
      <Button variant="secondary" size="small" wrap>
        Open Inbox
      </Button>
    </div>
  ),
};

export const Disabled: Story = { args: { disabled: true } };

/**
 * The button is waiting on something. The spinner takes the leading
 * icon's place so the label neither moves nor changes width, and the
 * button disables itself so the action cannot be fired twice.
 */
export const Loading: Story = { args: { loading: true, children: 'Checking' } };

/** A loading button keeps its leading icon's slot rather than both. */
export const LoadingWithLeadingIcon: Story = {
  args: {
    loading: true,
    children: 'Saving',
    leadingIcon: <SaveGlyph />,
  },
};

export const Small: Story = { args: { size: 'small' } };

export const Large: Story = { args: { size: 'large' } };

/**
 * The leading slot takes a GLYPH, which strokes in `currentColor` and so draws
 * in the button's own label ink on every variant. A brand mark carries its own
 * fill, the accent, and on the primary button that is violet on violet: the
 * slot reads as an empty gap before the label.
 */
export const WithLeadingIcon: Story = {
  args: {
    leadingIcon: <BookOpenGlyph />,
    children: 'Read the docs',
  },
};

export const AsChildAnchor: Story = {
  render: () => (
    <Button asChild variant="outline" size="small">
      <a href="https://example.com" target="_blank" rel="noreferrer">
        Open external docs
      </a>
    </Button>
  ),
};

/**
 * A held control says why in the kit Tooltip (`tooltip`), on hover and on
 * keyboard focus, and a screen reader hears the reason once, as the button's
 * description. `true` on a button shows the reason alone; a hint of its own
 * comes first. On an icon button `true` shows its label, then the reason.
 */
export const HeldWithATooltip: Story = {
  render: () => (
    <BothThemes>
      <div style={{ display: 'flex', gap: 'var(--spacing-3)', alignItems: 'center' }}>
        <Button variant="outline" size="small" leadingIcon={<PlusGlyph />} tooltip disabledReason="Changing the configuration needs Admin access.">
          Add
        </Button>
        <Button variant="secondary" size="small" tooltip="Pause every selected agent" disabledReason="Pausing needs Admin access.">
          Pause 3
        </Button>
        <IconButton size="sm" label="Pause Product Lead" icon={<PauseGlyph />} tooltip disabledReason="Pausing needs Admin access." />
        <IconButton size="sm" label="Pause Release Manager" icon={<PauseGlyph />} tooltip />
      </div>
    </BothThemes>
  ),
};

const VARIANTS = ['primary', 'secondary', 'outline', 'ghost', 'accent', 'danger'] as const;

/**
 * THE KEYS THAT PRESS IT, after the label (`shortcut`, in the keys `Kbd`
 * takes). They are drawn in the button's own ink a type step down, with no
 * frame and no fill, so on a filled button they read as part of the button
 * rather than as a keycap pasted onto it. `Mod` is Command on an Apple
 * platform and Control everywhere else, and the hint follows the platform the
 * story is opened on.
 *
 * WHEN TO USE IT: for the one or two answers a dialog or a decision takes
 * from the keyboard, such as Mod+Enter to confirm and Escape to decline. Not
 * on every button of a screen, where a row of hints is noise.
 *
 * The hint is hidden from assistive technology, so the button is named by its
 * label alone, and its keys are named in `aria-keyshortcuts` unless the caller
 * sets that. The button only draws and names the keys: the caller binds them,
 * as `useShortcut` does in the next story.
 */
export const WithShortcut: Story = {
  render: () => (
    <BothThemes>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)' }}>
        {(['small', 'medium', 'large'] as const).map((size) => (
          <div key={size} style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', flexWrap: 'wrap' }}>
            {VARIANTS.map((variant) => (
              <Button key={variant} variant={variant} size={size} shortcut={variant === 'ghost' ? ['Escape'] : ['Mod', 'Enter']}>
                {variant}
              </Button>
            ))}
          </div>
        ))}
      </div>
    </BothThemes>
  ),
};

/**
 * The answers a decision takes from the keyboard: the quiet way out on
 * Escape and the yes on Mod+Enter. The page binds the keys with
 * `useShortcut`; the buttons draw them and name them for a screen reader.
 */
export const ShortcutAnswers: Story = {
  render: function ShortcutAnswersStory() {
    const [answer, setAnswer] = useState('Nothing yet');
    useShortcut({ keys: [{ key: 'Enter', mod: true }], onKey: () => setAnswer('Allowed') });
    useShortcut({ keys: ['Escape'], onKey: () => setAnswer('Not now') });
    return (
      <BothThemes>
        <Card style={{ maxWidth: 420 }}>
          <Card.Header>
            <Card.Title>Run the database migration?</Card.Title>
          </Card.Header>
          <Card.Body>
            <Text variant="cell">The release step waits for an answer. Last answer: {answer}.</Text>
          </Card.Body>
          <Card.Footer>
            <Button variant="ghost" shortcut={['Escape']} onClick={() => setAnswer('Not now')}>
              Not now
            </Button>
            <Button variant="primary" shortcut={['Mod', 'Enter']} onClick={() => setAnswer('Allowed')}>
              Allow this step
            </Button>
          </Card.Footer>
        </Card>
      </BothThemes>
    );
  },
};
