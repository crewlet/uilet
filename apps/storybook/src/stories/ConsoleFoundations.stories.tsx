import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { DEFAULT_THEME_ID, isThemeId, themeRegistry, type ThemeId } from '@crewlethq/tokens';
import { mail, type MailMode, type MailValues as MailSet } from '@crewlethq/tokens/mail';
import markUrl from '@crewlethq/icons/mail/crewlet-mark@2x.png';
import {
  Button,
  CodeField,
  FormField,
  Input,
  Meter,
  SegmentedControl,
  StatChip,
  StatusDot,
  Switch,
  Text,
} from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

/**
 * Foundations / Console and sign-in: the slots, the scale and the mail values
 * a console or a sign-in page opts into. The Overview page beside these
 * stories says what each is and how to opt in; every story here follows the
 * Mode, Theme and Control scale toolbars.
 */
const meta: Meta = {
  title: 'Foundations/Console and sign-in',
};

export default meta;
type Story = StoryObj;

const mono: CSSProperties = { fontFamily: 'var(--font-family-mono)', fontSize: 'var(--font-size-xs)' };
const column: CSSProperties = { display: 'grid', gap: 'var(--spacing-3)', alignContent: 'start' };
const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)' };

/** The live state's four slots, and the role slots a palette may set apart from the step they alias by default. */
const LIVE_SLOTS = [
  ['--color-feedback-live-ink', 'Its words'],
  ['--color-feedback-live-line', 'Its mark: a dot, a bar, an edge'],
  ['--color-feedback-live-soft', 'The ground behind a live badge'],
] as const;

const ROLE_SLOTS = [
  ['--color-surface-field', 'A text field’s and a select’s ground'],
  ['--color-surface-overlay', 'A dialog’s, a menu’s and a popover’s ground'],
  ['--color-surface-disabled', 'The ground a disabled field keeps'],
  ['--color-text-disabled', 'The words of a control that cannot be used'],
  ['--color-feedback-neutral', 'A state mark with no state in it'],
  ['--color-border-subtle', 'The hairline between rows'],
  ['--color-brand-accent-line', 'The accent as a line: a current row, a selected ring'],
  ['--color-brand-accent-ink-soft', 'A link’s underline'],
  ['--color-control-on', 'A switch that is on, a checked box'],
  ['--color-meter-track', 'A meter’s unfilled length'],
] as const;

function Swatch({ slot, note, glow = false }: { slot: string; note: string; glow?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)' }}>
      <span
        aria-hidden="true"
        style={{
          flex: 'none',
          width: 'var(--size-control-sm)',
          height: 'var(--size-control-sm)',
          borderRadius: 'var(--radius-md)',
          background: glow ? 'var(--color-feedback-live-line)' : `var(${slot})`,
          border: '1px solid var(--color-border-default)',
          boxShadow: glow ? '0 0 var(--spacing-2) var(--color-feedback-live-glow)' : undefined,
        }}
      />
      <span style={{ display: 'grid' }}>
        <code style={mono}>{slot}</code>
        <Text variant="caption">{note}</Text>
      </span>
    </div>
  );
}

function Slots() {
  return (
    <div style={{ display: 'grid', gap: 'var(--spacing-5)', gridTemplateColumns: 'repeat(auto-fit, minmax(18rem, 1fr))' }}>
      <div style={column}>
        <Text variant="label">The live state: work running now, the only glow</Text>
        {LIVE_SLOTS.map(([slot, note]) => (
          <Swatch key={slot} slot={slot} note={note} />
        ))}
        <Swatch slot="--color-feedback-live-glow" note="The light a live mark casts, as a shadow colour" glow />
        <div style={row}>
          <StatusDot tone="live" pulse>
            Working now
          </StatusDot>
          <StatChip count={3} label="running" dot="live" pulse />
        </div>
      </div>
      <div style={column}>
        <Text variant="label">Role slots</Text>
        {ROLE_SLOTS.map(([slot, note]) => (
          <Swatch key={slot} slot={slot} note={note} />
        ))}
      </div>
    </div>
  );
}

/**
 * The live state and the role slots, each drawn from its custom property, so
 * the swatches are what the theme the toolbar picks paints, in both modes.
 * The default theme draws each slot as the step it aliases (the live state as
 * the working blue), so nothing changes until a theme sets its own.
 */
export const LiveStateAndRoleSlots: Story = {
  render: () => (
    <BothThemes>
      <Slots />
    </BothThemes>
  ),
};

/** The same slots in the amethyst theme: an amber live state with its glow, and its own field, overlay and disabled grounds. */
export const LiveStateAndRoleSlotsAmethyst: Story = { ...LiveStateAndRoleSlots, globals: { palette: 'amethyst' } };

function Controls({ title }: { title: string }) {
  const [view, setView] = useState('all');
  return (
    <div style={column}>
      <Text variant="label">{title}</Text>
      <FormField label="Name" helper="A field’s label, value and help.">
        {(field) => <Input id={field.id} defaultValue="Studio" />}
      </FormField>
      <SegmentedControl
        label="Show"
        semantics="radio"
        value={view}
        onValueChange={setView}
        options={[
          { value: 'all', label: 'All', count: 12 },
          { value: 'running', label: 'Running', count: 3 },
        ]}
      />
      <div style={row}>
        <Button variant="primary">Save</Button>
        <Button variant="secondary">Cancel</Button>
        <StatChip count={3} label="running" dot="live" />
      </div>
      <Switch label="Weekly summary" defaultChecked />
      <CodeField label="Code" size="md" defaultValue="4829" />
      <Meter label="Used" value={40} max={100} valueText="40 of 100" />
    </div>
  );
}

/**
 * The same controls on the root's scale, which the Control scale toolbar sets
 * (`data-control-scale` on the root), and in a region that opts in with
 * `crewlet-control-scale-comfortable`. The medium step grows from 30px to
 * 36px and the body, control and label words to 14px; gaps and the large
 * step stay where they are.
 */
export const ControlScale: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--spacing-7)', gridTemplateColumns: 'repeat(auto-fit, minmax(18rem, 1fr))' }}>
      <Controls title="The root’s scale" />
      <div className="crewlet-control-scale-comfortable" style={{ fontSize: 'var(--font-size-body)' }}>
        <Controls title="A comfortable region" />
      </div>
    </div>
  ),
};

/** The theme a story's globals name, or the default for a value no build ships. */
const themeOf = (value: unknown): ThemeId => (isThemeId(value) ? value : DEFAULT_THEME_ID);

function MailSample({ values }: { values: MailSet }) {
  const edge = `1px solid ${values.rule}`;
  return (
    <div style={{ background: values.ground, padding: 'var(--spacing-5)', borderRadius: 'var(--radius-lg)' }}>
      <div
        style={{
          display: 'grid',
          gap: 'var(--spacing-3)',
          maxWidth: '26rem',
          margin: '0 auto',
          padding: 'var(--spacing-5)',
          background: values.card,
          border: edge,
          borderRadius: 'var(--radius-lg)',
          color: values.text_secondary,
          fontSize: 'var(--font-size-sm)',
        }}
      >
        <img src={markUrl} width={32} height={32} alt="Crewlet" style={{ display: 'block' }} />
        <strong style={{ color: values.text, fontSize: 'var(--font-size-lg)' }}>Your sign-in code</strong>
        <span>Enter this code on the page that asked for it.</span>
        <span
          style={{
            padding: 'var(--spacing-3)',
            background: values.panel,
            border: edge,
            borderRadius: 'var(--radius-md)',
            color: values.text,
            fontFamily: 'var(--font-family-mono)',
            fontSize: 'var(--font-size-xl)',
            textAlign: 'center',
          }}
        >
          482 913
        </span>
        <span style={row}>
          <span
            style={{
              padding: 'var(--spacing-2) var(--spacing-4)',
              background: values.accent,
              color: values.button_label,
              borderRadius: 'var(--radius-md)',
              fontWeight: 'var(--font-weight-semibold)',
            }}
          >
            Open
          </span>
          <span style={{ color: values.link, textDecoration: 'underline' }}>Email settings</span>
        </span>
        <span aria-hidden="true" style={{ height: 'var(--spacing-1)', background: values.track, borderRadius: 'var(--radius-full)' }}>
          <span style={{ display: 'block', width: '40%', height: '100%', background: values.accent, borderRadius: 'inherit' }} />
        </span>
        <span style={{ borderTop: edge, paddingTop: 'var(--spacing-3)', color: values.text_tertiary, fontSize: 'var(--font-size-xs)' }}>
          You get this mail because you asked for a code.
        </span>
      </div>
    </div>
  );
}

function MailKeys({ values }: { values: MailSet }) {
  return (
    <div style={{ display: 'grid', gap: 'var(--spacing-2)', gridTemplateColumns: 'repeat(auto-fill, minmax(11rem, 1fr))' }}>
      {Object.entries(values).map(([key, value]) => (
        <span key={key} style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)' }}>
          <span
            aria-hidden="true"
            style={{
              flex: 'none',
              width: 'var(--spacing-5)',
              height: 'var(--spacing-5)',
              background: value,
              border: '1px solid var(--color-border-default)',
              borderRadius: 'var(--radius-sm)',
            }}
          />
          <code style={mono}>
            {key} {value}
          </code>
        </span>
      ))}
    </div>
  );
}

function MailValuesPage({ palette }: { palette: ThemeId }) {
  const name = themeRegistry.find((theme) => theme.id === palette)?.name ?? palette;
  return (
    <div style={{ display: 'grid', gap: 'var(--spacing-7)' }}>
      {(['light', 'dark'] as const satisfies readonly MailMode[]).map((mode) => (
        <section key={mode} style={column}>
          <Text variant="heading">
            {name}, {mode}: <code style={mono}>mail.{palette}.{mode}</code>
          </Text>
          <MailSample values={mail[palette][mode]} />
          <MailKeys values={mail[palette][mode]} />
        </section>
      ))}
    </div>
  );
}

/**
 * The mail values of the theme the toolbar picks, light and dark: a message
 * drawn only with them (a mail client reads no custom property), the mark as
 * the PNG mail carries, and each value with its key.
 */
export const MailValues: Story = {
  render: (_, { globals }) => <MailValuesPage palette={themeOf(globals.palette)} />,
};

/** The amethyst theme's mail values. */
export const MailValuesAmethyst: Story = { ...MailValues, globals: { palette: 'amethyst' } };
