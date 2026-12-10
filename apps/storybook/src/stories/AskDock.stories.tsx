import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import { BuildingComplexGlyph, UserGlyph, ZapGlyph } from '@crewlethq/icons/glyphs';
import {
  AppShell,
  AskDock,
  Card,
  IconTile,
  PageHeader,
  ProposalCard,
  Text,
  type AskDockProps,
  type AskDockSection,
} from '@crewlethq/ui';

/**
 * The ask bar docked at the foot of a page, and the panel it opens upward:
 * sections of result rows (tile, title, line, kind), suggestion chips, an
 * empty line, or a proposal card in their place. It holds no intents and no
 * data: every story below does its own matching, as an application would.
 *
 * The arrows move through the rows and on into the chips, Enter takes the
 * highlight, Escape closes the panel and a second Escape clears the field.
 */
const meta: Meta<typeof AskDock> = {
  title: 'UI/AskDock',
  component: AskDock,
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof AskDock>;

const PHONE = {
  phone: { name: 'A phone', styles: { width: '390px', height: '844px' }, type: 'mobile' },
} as const;

const WAITING: AskDockSection = {
  id: 'waiting',
  label: 'Needs you',
  items: [
    {
      id: 'approve-plan',
      title: 'Approve a new spending limit',
      line: 'Alder Works asked an hour ago',
      kind: 'Plan',
      tile: (
        <IconTile tone="accent" size="sm">
          <ZapGlyph size="sm" />
        </IconTile>
      ),
    },
    {
      id: 'invite',
      title: 'Accept an invitation',
      line: 'Birch Studio',
      kind: 'You',
      tile: (
        <IconTile tone="neutral" size="sm">
          <UserGlyph size="sm" />
        </IconTile>
      ),
    },
  ],
};

const PLACES = ['Alder Works', 'Birch Studio', 'Cedar Labs', 'Dune Freight'];

const SUGGESTIONS = [
  { id: 'running', label: 'What is running now?' },
  { id: 'spend', label: 'Spending this month' },
  { id: 'invite', label: 'Invite someone' },
  { id: 'start', label: 'Start a new place' },
];

/** The application's matching, which the dock never does: places whose name holds the words typed. */
function sectionsFor(value: string): AskDockSection[] {
  const words = value.trim().toLowerCase();
  if (words === '') return [WAITING];
  const places = PLACES.filter((name) => name.toLowerCase().includes(words));
  const rows: AskDockSection[] = [];
  if (places.length > 0) {
    rows.push({
      id: 'places',
      label: 'Places',
      items: places.map((name) => ({
        id: name,
        title: name,
        line: 'Open its page',
        kind: 'Place',
        tile: (
          <IconTile tone="neutral" size="sm">
            <BuildingComplexGlyph size="sm" />
          </IconTile>
        ),
      })),
    });
  }
  rows.push({
    id: 'do',
    label: 'Do',
    items: [
      { id: 'limit', title: 'Change a spending limit', line: 'Shows a plan first', kind: 'Plan' },
      { id: 'locked', title: 'Remove a place', line: 'Only an owner can', kind: 'Plan', disabled: true },
    ],
  });
  return rows;
}

type DockProps = Partial<AskDockProps> & { startOpen?: boolean; startValue?: string; withProposal?: boolean };

/** A dock with its state held here, as an application holds it. */
function Dock({ startOpen = false, startValue = '', withProposal = false, ...props }: DockProps) {
  const [value, setValue] = useState(startValue);
  const [open, setOpen] = useState(startOpen);
  const [proposing, setProposing] = useState(withProposal);
  const typed = value.trim() !== '';
  return (
    <AskDock
      label="Ask"
      placeholder="Ask for something, or type a place"
      value={value}
      onValueChange={(next) => {
        setValue(next);
        setProposing(false);
      }}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setProposing(false);
      }}
      sections={sectionsFor(value)}
      suggestions={typed ? [] : SUGGESTIONS}
      suggestionsLabel="Try asking"
      emptyLabel={typed ? 'No place or action matches those words.' : undefined}
      onChoose={(id) => {
        if (id === 'limit' || id === 'approve-plan') setProposing(true);
      }}
      onSuggestion={(id) => setValue(SUGGESTIONS.find((chip) => chip.id === id)?.label ?? '')}
      proposalLabel="Plan to approve"
      proposal={
        proposing ? (
          <ProposalCard
            title="Change the spending limit"
            subtitle="Alder Works"
            state="pending"
            changes={[{ kind: 'changed', label: 'Monthly limit', from: '80 hours', to: '120 hours' }]}
            note="Takes effect once approved."
            approveLabel="Approve"
            onApprove={() => setProposing(false)}
            onDecline={() => setProposing(false)}
          />
        ) : undefined
      }
      shortcut={['/']}
      {...props}
    />
  );
}

/** A page under the dock, so the panel is seen standing over content. */
function Stage({ children }: { children: ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: 'var(--spacing-5)' }}>
      {children}
    </div>
  );
}

/** Closed and idle: the field, its glyph and the `/` keycap that focuses it from anywhere on the page. */
export const Closed: Story = {
  render: () => (
    <Stage>
      <Dock />
    </Stage>
  ),
};

/** Open on an empty field: what needs the reader, and things they could ask. */
export const OpenWithSections: Story = {
  render: () => (
    <Stage>
      <Dock startOpen />
    </Stage>
  ),
};

/** Words typed: places that match, things to do, a row that cannot be taken. Try "a" or "birch". */
export const Results: Story = {
  render: () => (
    <Stage>
      <Dock startOpen startValue="birch" />
    </Stage>
  ),
};

/** Nothing matches: the empty line, which names the kind of nothing it is. */
export const Empty: Story = {
  render: () => (
    <Stage>
      <Dock startOpen startValue="zzz" sections={[]} />
    </Stage>
  ),
};

/** Only chips: things the reader could ask, reached by the same arrows as rows. */
export const Suggestions: Story = {
  render: () => (
    <Stage>
      <Dock startOpen sections={[]} />
    </Stage>
  ),
};

/** A proposal in place of the rows. Focus moves into it; Escape returns to the field. */
export const WithProposal: Story = {
  render: () => (
    <Stage>
      <Dock startOpen startValue="limit" withProposal />
    </Stage>
  ),
};

/** Not taking requests: the field stays focusable and says why. */
export const Disabled: Story = {
  render: () => (
    <Stage>
      <Dock disabled disabledReason="The service is not answering. Changes wait until it does." />
    </Stage>
  ),
};

/** The rows a hold stops: every Plan row, which would change something. */
function heldSections(value: string): AskDockSection[] {
  return sectionsFor(value).map((section) => ({
    ...section,
    items: section.items.map((item) => (item.kind === 'Plan' ? { ...item, held: true } : item)),
  }));
}

/**
 * Changes held: the field still asks and the panel still lists every row, but
 * the rows marked `held` cannot be taken, under the hold's reason.
 */
export const ChangesHeld: Story = {
  render: () => (
    <Stage>
      <Dock startOpen sections={heldSections('')} held={{ reason: 'Changes are paused for now. You can still look around and ask.' }} />
    </Stage>
  ),
};

/** Changes held, by day. */
export const ChangesHeldLight: Story = { ...ChangesHeld, globals: { theme: 'light' } };

/** Changes held in the amethyst theme. */
export const ChangesHeldAmethyst: Story = { ...ChangesHeld, globals: { palette: 'amethyst' } };

function Rows(): ReactNode {
  return Array.from({ length: 24 }, (_, index) => (
    <Card key={index}>
      <Text>Row {index + 1}: a line of the page, long enough to scroll under the dock and come to rest above it.</Text>
    </Card>
  ));
}

/** In the top bar shell's `foot`: the page keeps room for the bar, and the panel opens over the page without moving it. */
function InShell() {
  return (
    <AppShell variant="topbar" topbar={<AppShell.Topbar place="All places" />} foot={<Dock />} footLabel="Ask">
      <PageHeader title="All places" description="Every place, live." />
      <Rows />
    </AppShell>
  );
}

export const InAppShell: Story = { render: () => <InShell /> };

/** The same in the light palette. */
export const InAppShellLight: Story = { ...InAppShell, globals: { theme: 'light' } };

/** The same in the amethyst palette. */
export const InAppShellAmethyst: Story = { ...InAppShell, globals: { palette: 'amethyst' } };

/** The same in the amethyst theme by day. */
export const InAppShellAmethystLight: Story = { ...InAppShell, globals: { palette: 'amethyst', theme: 'light' } };

/** The comfortable control scale: the bar and the chips grow with it. */
export const Comfortable: Story = {
  render: () => (
    <div className="crewlet-control-scale-comfortable" style={{ fontSize: 'var(--font-size-body)' }}>
      <InShell />
    </div>
  ),
};

/** On a phone: the dock spans the page's width above the safe area. */
export const Phone: Story = {
  render: () => <InShell />,
  parameters: { viewport: { options: PHONE } },
  globals: { viewport: { value: 'phone' } },
};
