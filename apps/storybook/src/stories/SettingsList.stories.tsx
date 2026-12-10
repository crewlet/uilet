import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { KeyGlyph, LaptopGlyph } from '@crewlethq/icons/glyphs';
import { Button, IconTile, Input, SettingForm, SettingsList, Tag } from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

/*
 * A page of settings as rows between hairlines. Each row names a setting,
 * says what it does in a sentence, and ends in the one action that changes
 * it. An editor opens inside its own row, so the setting being changed stays
 * in view; Escape closes it and focus returns to the action.
 */
const meta: Meta<typeof SettingsList> = {
  title: 'UI/SettingsList',
  component: SettingsList,
};

export default meta;
type Story = StoryObj<typeof SettingsList>;

function Rows() {
  const [name, setName] = useState('Northwind');
  const [draft, setDraft] = useState(name);
  return (
    <SettingsList aria-label="Organization settings">
      <SettingsList.Row
        label="Organization name"
        description="Shown on invoices and to everyone you invite."
        value={name}
        onExpandedChange={(open) => {
          if (open) setDraft(name);
        }}
      >
        {({ close }) => (
          <SettingForm
            label="Organization name"
            onSave={() => {
              setName(draft);
              close();
            }}
            onCancel={close}
          >
            {({ id }) => <Input id={id} value={draft} onChange={(event) => setDraft(event.target.value)} />}
          </SettingForm>
        )}
      </SettingsList.Row>
      <SettingsList.Row
        label="Two-factor authentication"
        status={
          <Tag variant="success" size="sm">
            On
          </Tag>
        }
        description="A code from an authenticator app is asked for at every sign-in."
        action={
          <Button variant="secondary" size="small">
            Manage
          </Button>
        }
      />
      <SettingsList.Row
        label="Single sign-on"
        description="Sign in through your identity provider."
        disabledReason="Single sign-on is part of the Max plan."
        labels={{ open: 'Set up' }}
      />
    </SettingsList>
  );
}

/** A row with an inline editor, a row whose action leads elsewhere, and a row whose action is held with its reason. */
export const Basic: Story = { render: () => <Rows /> };

/** The first row's editor open from the start. */
export const EditorOpen: Story = {
  render: () => (
    <SettingsList aria-label="Organization settings">
      <SettingsList.Row label="Organization name" description="Shown on invoices and to everyone you invite." defaultExpanded>
        {({ close }) => (
          <SettingForm label="Organization name" onSave={close} onCancel={close}>
            {({ id }) => <Input id={id} defaultValue="Northwind" />}
          </SettingForm>
        )}
      </SettingsList.Row>
      <SettingsList.Row label="Region" description="Where this organization's data is kept." value="United States" />
    </SettingsList>
  ),
};

/** Narrow, the action drops under the sentence instead of squeezing it. */
export const Narrow: Story = {
  render: () => (
    <div style={{ width: 320 }}>
      <Rows />
    </div>
  ),
};

/** The same rows on the light and the dark palette. */
export const InBothThemes: Story = {
  render: () => (
    <BothThemes>
      <Rows />
    </BothThemes>
  ),
};

/** Rows led by a tile, with a pill as their status, and a flagged row that wants a second look. */
export const TilesAndAFlag: Story = {
  render: () => (
    <BothThemes>
      <SettingsList aria-label="Ways in">
        <SettingsList.Row
          label="Work laptop"
          tile={
            <IconTile size="sm">
              <KeyGlyph />
            </IconTile>
          }
          status={<Tag size="sm">Passkey</Tag>}
          description="Added in March."
          action={
            <Button variant="secondary" size="small">
              Remove
            </Button>
          }
        />
        <SettingsList.Row
          label="Laptop browser"
          tile={
            <IconTile size="sm">
              <LaptopGlyph />
            </IconTile>
          }
          flagged="New device"
          description="Signed in yesterday with an emailed code."
          action={
            <Button variant="secondary" size="small">
              Sign out
            </Button>
          }
        />
      </SettingsList>
    </BothThemes>
  ),
};

/** The same rows in the amethyst theme, night and day. */
export const TilesAndAFlagAmethyst: Story = { ...TilesAndAFlag, globals: { palette: 'amethyst' } };
