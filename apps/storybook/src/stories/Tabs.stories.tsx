import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button, IconButton, TabPanel, Tabs, type TabsItem, type TabsSize } from '@crewlethq/ui';
import {
  BookOpenGlyph,
  ChartNoAxesGanttGlyph,
  CodeGlyph,
  FileTextGlyph,
  GlobeGlyph,
  InboxGlyph,
  MapGlyph,
  PlusGlyph,
  RotateCwGlyph,
  SquareTerminalGlyph,
} from '@crewlethq/icons/glyphs';

const meta: Meta<typeof Tabs> = {
  title: 'UI/Tabs',
  component: Tabs,
};

export default meta;
type Story = StoryObj<typeof Tabs>;

const SECTIONS = [
  { value: 'turns', label: 'Turns', icon: <ChartNoAxesGanttGlyph />, count: 12 },
  { value: 'tools', label: 'Tools', icon: <SquareTerminalGlyph />, count: 4 },
  { value: 'inbox', label: 'Inbox', icon: <InboxGlyph />, count: 0 },
];

/**
 * MORE SECTIONS THAN THE WINDOW HAS ROOM FOR. The row scrolls sideways rather
 * than pushing the screen it is on, its scrollbar is hidden because it would
 * sit on the baseline the accent bar is drawn on, and the arrow keys reach
 * every tab either way. The focus ring is drawn INSIDE the tab, because an
 * outset one is clipped by the scroller the row has become.
 */
export const ManySections: Story = {
  render: () => {
    function Demo() {
      const [value, setValue] = useState('turns');
      const many = [
        ...SECTIONS,
        { value: 'knowledge', label: 'Knowledge' },
        { value: 'memory', label: 'Memory' },
        { value: 'schedule', label: 'Schedule' },
        { value: 'budgets', label: 'Budgets' },
        { value: 'secrets', label: 'Secrets' },
        { value: 'integrations', label: 'Integrations' },
      ];
      return (
        <div style={{ width: 380 }}>
          <Tabs
            ariaLabel="Seat sections"
            variant="underline"
            panelId="many-sections"
            items={many}
            value={value}
            onValueChange={setValue}
          />
          <TabPanel id="many-sections" value={value}>
            <p style={{ paddingTop: 16 }}>The {value} section.</p>
          </TabPanel>
        </div>
      );
    }
    return <Demo />;
  },
};

/**
 * A row of sections, with the panel it controls. One tab stop: the arrows,
 * Home and End move along the row, and Enter or Space selects, because a
 * section pushes a history entry.
 */
export const Sections: Story = {
  render: () => {
    function Demo() {
      const [value, setValue] = useState('turns');
      return (
        <div style={{ width: 560 }}>
          <Tabs
            ariaLabel="Seat sections"
            variant="underline"
            panelId="seat-sections"
            items={SECTIONS}
            value={value}
            onValueChange={setValue}
          />
          <TabPanel id="seat-sections" value={value}>
            <p style={{ paddingTop: 16 }}>The {value} section.</p>
          </TabPanel>
        </div>
      );
    }
    return <Demo />;
  },
};

/**
 * THE CHAT DENSITY (`density="chat"`): the tabs of a chat pane (a room's details, an
 * activity filter), labels at the 13px step in the bold weight on a 36px row. Drawn
 * above the same row without it.
 */
export const ChatDensity: Story = {
  render: () => {
    function Demo() {
      const [value, setValue] = useState('about');
      const items = [
        { value: 'about', label: 'About' },
        { value: 'members', label: 'Members', count: 7 },
        { value: 'files', label: 'Files' },
        { value: 'settings', label: 'Settings' },
      ];
      return (
        <div style={{ width: 420, display: 'grid', gap: 24 }}>
          <Tabs ariaLabel="Details" variant="underline" size="sm" density="chat" items={items} value={value} onValueChange={setValue} />
          <Tabs ariaLabel="Details, default density" variant="underline" size="sm" items={items} value={value} onValueChange={setValue} />
        </div>
      );
    }
    return <Demo />;
  },
};

/**
 * THE CHIP REGISTER, BESIDE THE CONTROL IT SITS NEXT TO. A chip stands shorter
 * than a control by design: the well adds its 1px boundary and its 1px inset
 * above and below every one of them, so a row of chips at a full control step
 * is taller than the button next to it. Both chips are 24px, the target floor
 * exactly, which puts the well at the 28px tab step, between the 26px small
 * control and the 30px medium one, and both are clamped against
 * --size-target-min so the compact density setting cannot take them under it.
 *
 * THE FLOOR IS TAKEN IN BOTH DIRECTIONS. A chip is side padding around
 * whatever it holds, so a one-character label or a bare glyph drew a target as
 * narrow as its own content: the third row here is the shape the engine's rail
 * draws, and its chips stood between 19px and 26px wide until the same floor
 * was taken on the width. A chip wider than its content by the floor centres
 * what it draws; the stretched row that wants a common inner edge is the
 * segmented CARD row, which aligns its own options to the start.
 */
export const PillRegisters: Story = {
  render: () => {
    function Demo() {
      const [big, setBig] = useState('sections');
      const [small, setSmall] = useState('sections');
      const [mark, setMark] = useState('normal');
      const items = [
        { value: 'sections', label: 'Sections' },
        { value: 'revisions', label: 'Revisions' },
      ];
      // One character each, which is what the floor is for.
      const marks = [
        { value: 'compact', label: 'S' },
        { value: 'normal', label: 'M' },
        { value: 'comfortable', label: 'L' },
      ];
      return (
        <div style={{ display: 'grid', gap: 'var(--spacing-4)', justifyItems: 'start' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)' }}>
            <Tabs
              ariaLabel="Configuration views, medium"
              variant="pill"
              items={items}
              value={big}
              onValueChange={setBig}
            />
            <Button variant="secondary">A control</Button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)' }}>
            <Tabs
              ariaLabel="Configuration views, small"
              variant="pill"
              size="sm"
              items={items}
              value={small}
              onValueChange={setSmall}
            />
            <Button variant="secondary" size="small">
              A small control
            </Button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)' }}>
            <Tabs
              ariaLabel="Marks, small"
              variant="pill"
              size="sm"
              items={marks}
              value={mark}
              onValueChange={setMark}
            />
            <Button variant="secondary" size="small">
              A small control
            </Button>
          </div>
        </div>
      );
    }
    return <Demo />;
  },
};

export const Pill: Story = {
  render: () => {
    function Demo() {
      const [value, setValue] = useState('sections');
      return (
        <Tabs
          ariaLabel="Configuration views"
          variant="pill"
          size="sm"
          items={[
            { value: 'sections', label: 'Sections' },
            { value: 'revisions', label: 'Revisions', count: 7 },
            { value: 'archive', label: 'Archive', disabled: true },
          ]}
          value={value}
          onValueChange={setValue}
        />
      );
    }
    return <Demo />;
  },
};

/**
 * Router mode: the root is a `nav` of links and nothing carries a tab role,
 * because a link that navigates is not a tab.
 */
export const RouterLinks: Story = {
  render: () => (
    <div style={{ width: 560 }}>
      <Tabs
        ariaLabel="Wallet sections"
        variant="underline"
        value="/wallet/overview"
        items={[
          { value: '/wallet/overview', label: 'Overview' },
          { value: '/wallet/billing-profile', label: 'Billing profile' },
          { value: '/wallet/referrals', label: 'Referrals' },
        ]}
        renderItem={({ item, className, isActive, children }) => (
          <a
            href={item.value}
            className={`${className}${isActive ? ' is-active' : ''}`}
            aria-current={isActive ? 'page' : undefined}
            onClick={(event) => event.preventDefault()}
          >
            {children}
          </a>
        )}
      />
    </div>
  ),
};

/**
 * A WORKSPACE'S SECTIONS, as the console's header draws them: router links
 * with a glyph and a formatted figure each, and `overflow="menu"`. The row
 * draws the sections that FIT and folds the rest into "More", inside the
 * navigation landmark; the reading note at its end gives way before a single
 * section folds. Narrow the canvas to watch them go, last first, with the
 * section the reader is on always drawn.
 */
export const SectionsWithMore: Story = {
  render: () => {
    const sections = [
      { value: '/me', label: 'Queue', icon: <InboxGlyph />, count: '12' },
      { value: '/me/asked', label: 'Asked of me', icon: <SquareTerminalGlyph />, count: '3' },
      { value: '/me/watching', label: 'Watching', icon: <ChartNoAxesGanttGlyph />, count: '1.2k' },
      { value: '/me/checklist', label: 'Checklist', icon: <InboxGlyph />, count: '0' },
      { value: '/me/unblocked', label: 'Unblocked', icon: <SquareTerminalGlyph />, count: '4' },
    ];
    return (
      <div style={{ maxWidth: 720, resize: 'horizontal', overflow: 'hidden', paddingBottom: 'var(--spacing-2)' }}>
        <Tabs
          overflow="menu"
          ariaLabel="My work sections"
          moreMenuLabel="More sections of My work"
          variant="underline"
          value="/me"
          items={sections}
          note="Counts are over everything open"
          renderItem={({ item, className, isActive, children, foldProps }) => (
            <a
              href={item.value}
              className={className}
              aria-current={isActive ? 'page' : undefined}
              onClick={(event) => event.preventDefault()}
              {...foldProps}
            >
              {children}
            </a>
          )}
        />
      </div>
    );
  },
};

function SeatTabs() {
  const [value, setValue] = useState('overview');
  return (
    <div style={{ maxWidth: 360, resize: 'horizontal', overflow: 'hidden', paddingBottom: 'var(--spacing-2)' }}>
      <Tabs
        overflow="menu"
        variant="underline"
        ariaLabel="SWE sections"
        value={value}
        onValueChange={setValue}
        items={[
          { value: 'overview', label: 'Overview' },
          { value: 'work', label: 'Work', count: 12 },
          { value: 'turns', label: 'Turns', live: 'running now' },
          { value: 'memory', label: 'Memory' },
          { value: 'schedules', label: 'Schedules' },
          { value: 'settings', label: 'Settings' },
        ]}
      />
    </div>
  );
}

/**
 * AN OBJECT'S OWN TABS on a phone's width: a tab list that folds, "More"
 * beside it. A tab with something running behind it pulses and says so in
 * words, on the row and as its menu entry's second line. A tab picked from
 * the menu is chosen and drawn in the last place that fits.
 */
export const FoldIntoMore: Story = { render: () => <SeatTabs /> };

function MarkedTabs() {
  const [value, setValue] = useState('profile');
  return (
    <Tabs
      variant="underline"
      ariaLabel="Seat sections"
      value={value}
      onValueChange={setValue}
      items={[
        { value: 'profile', label: 'Profile', marker: { tone: 'danger', count: 1, label: '1 problem' } },
        { value: 'work', label: 'Work', marker: { tone: 'changed', label: 'Changed' } },
        { value: 'model', label: 'Model', marker: { tone: 'warning', label: 'A warning' } },
        { value: 'agents', label: 'Agents', count: 5, marker: { tone: 'warning', label: 'Needs attention' } },
        { value: 'tools', label: 'Integrations' },
        { value: 'advanced', label: 'Advanced', count: 6 },
        { value: 'checks', label: 'Checks', marker: { tone: 'success', label: 'Every check passed' } },
      ]}
    />
  );
}

/**
 * MARKERS: what needs the reader behind a tab. Problems are a danger count; a
 * warning, an unsaved change or a pass is a 6px dot. One per tab, the most
 * urgent that applies (a pass is the least). A danger count stands in for the
 * tab's count while it is set; a dot sits after the count ("Agents 5" with a
 * warning).
 */
export const Markers: Story = { render: () => <MarkedTabs /> };

function LensChips() {
  const [value, setValue] = useState('tasks');
  return (
    <Tabs
      variant="chip"
      ariaLabel="Lens"
      value={value}
      onValueChange={setValue}
      items={[
        { value: 'tasks', label: 'Tasks', count: 2 },
        { value: 'about', label: 'About' },
        { value: 'history', label: 'History' },
        { value: 'files', label: 'Files' },
      ]}
    />
  );
}

/**
 * CHIPS: the lenses beside an object's name in a page's bar. No well round
 * them; the lens that is on is outlined in the accent and nothing else.
 */
export const Chip: Story = { render: () => <LensChips /> };

function CheckNow({ size }: { size: TabsSize }) {
  const [checking, setChecking] = useState(false);
  return (
    <Button
      size={size === 'sm' ? 'small' : 'medium'}
      variant="ghost"
      leadingIcon={<RotateCwGlyph size="sm" />}
      loading={checking}
      onClick={() => {
        setChecking(true);
        window.setTimeout(() => setChecking(false), 1200);
      }}
    >
      Check now
    </Button>
  );
}

function IntegrationTabs({ size, width, overflow }: { size: TabsSize; width: number; overflow: 'scroll' | 'menu' }) {
  const [value, setValue] = useState('agents');
  return (
    <div style={{ maxWidth: width, resize: 'horizontal', overflow: 'hidden', paddingBottom: 'var(--spacing-2)' }}>
      <Tabs
        variant="underline"
        size={size}
        overflow={overflow}
        ariaLabel={`Datadog sections, ${size === 'sm' ? 'compact' : 'default'}, ${width}px`}
        value={value}
        onValueChange={setValue}
        items={[
          { value: 'agents', label: 'Agents', count: 6 },
          { value: 'activity', label: 'Activity' },
          { value: 'deliveries', label: 'Deliveries', count: 128 },
          { value: 'settings', label: 'Settings' },
        ]}
        actions={<CheckNow size={size} />}
      />
    </div>
  );
}

/**
 * IN-PAGE TABS WITH THE SCREEN'S OWN ACTION at the row's far end: an
 * integration's sections and its "Check now". The button is the tab list's
 * sibling, never one of its tabs, so the keyboard reaches the tabs (one stop,
 * the arrows inside) and then the button. Both densities, then the same row
 * at a phone's width: the button keeps its size and the tabs give way,
 * folding into "More" or scrolling inside the room it leaves. Drag a row's
 * corner to try other widths.
 */
export const WithActions: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--spacing-6)' }}>
      <IntegrationTabs size="md" width={720} overflow="scroll" />
      <IntegrationTabs size="sm" width={720} overflow="scroll" />
      <IntegrationTabs size="md" width={320} overflow="menu" />
      <IntegrationTabs size="sm" width={280} overflow="scroll" />
    </div>
  ),
};

function LensesWithNew({ variant, width }: { variant: 'pill' | 'chip'; width: number }) {
  const [value, setValue] = useState('about');
  return (
    <div style={{ maxWidth: width, resize: 'horizontal', overflow: 'hidden', paddingBottom: 'var(--spacing-2)' }}>
      <Tabs
        variant={variant}
        size="sm"
        ariaLabel={`Project lenses, ${variant}, ${width}px`}
        value={value}
        onValueChange={setValue}
        items={[
          { value: 'about', label: 'About' },
          { value: 'tasks', label: 'Tasks', count: 12 },
          { value: 'decisions', label: 'Decisions', count: 3 },
          { value: 'pages', label: 'Pages' },
        ]}
        actions={
          <Button size="small" variant="ghost">
            New
          </Button>
        }
      />
    </div>
  );
}

/**
 * PILL AND CHIP ROWS WITH AN ACTION, where the row is wider than the room it
 * has. The row keeps its own width while it fits, then scrolls inside the room
 * the action leaves, its scrollbar hidden as an underline row's is; no tab
 * ever paints under the action.
 */
export const WithActionsPillAndChip: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--spacing-6)' }}>
      <LensesWithNew variant="pill" width={640} />
      <LensesWithNew variant="pill" width={320} />
      <LensesWithNew variant="chip" width={640} />
      <LensesWithNew variant="chip" width={320} />
    </div>
  ),
};

const OPEN_PAGES: TabsItem[] = [
  { value: 'home', label: 'Home', icon: <GlobeGlyph />, closable: false },
  { value: 'notes', label: 'Release notes for the spring update and everything it changes', icon: <FileTextGlyph /> },
  { value: 'guide', label: 'Getting started guide', icon: <BookOpenGlyph />, loading: true },
  { value: 'map', label: 'Office map', icon: <MapGlyph /> },
  { value: 'source', label: 'Source', icon: <CodeGlyph /> },
  { value: 'status', label: 'Status', icon: <GlobeGlyph /> },
  { value: 'search', label: 'Search results', icon: <GlobeGlyph /> },
  { value: 'help', label: 'Help centre', icon: <GlobeGlyph /> },
];

function OpenPages({ variant, width }: { variant: 'pill' | 'underline' | 'chip'; width: number }) {
  const [pages, setPages] = useState(OPEN_PAGES);
  const [value, setValue] = useState('notes');
  const [opened, setOpened] = useState(0);
  return (
    <div style={{ maxWidth: width, resize: 'horizontal', overflow: 'hidden', paddingBottom: 'var(--spacing-2)' }}>
      <Tabs
        variant={variant}
        overflow="menu"
        ariaLabel={`Open pages, ${variant}, ${width}px`}
        items={pages}
        value={value}
        onValueChange={setValue}
        onClose={(closed, next) => {
          setPages((was) => was.filter((page) => page.value !== closed));
          if (closed === value && next !== undefined) setValue(next);
        }}
        actions={
          <IconButton
            label="New tab"
            icon={<PlusGlyph />}
            size="sm"
            onClick={() => {
              const page = `new-${opened + 1}`;
              setOpened(opened + 1);
              setPages((was) => [...was, { value: page, label: 'New tab', icon: <GlobeGlyph /> }]);
              setValue(page);
            }}
          />
        }
      />
    </div>
  );
}

/**
 * A STRIP OF OPEN PAGES. Every tab but the pinned first one closes: its close
 * button, Delete or Backspace on the focused tab, or a middle click. Closing
 * the selected tab selects the next one (the one before it at the end), and
 * focus follows. A page that is loading draws the spinner in place of its
 * glyph and is read as loading; a long title is cut with an ellipsis and
 * stays whole in the tab's name. "New tab" is the row's action, and what does
 * not fit folds into "More", where each page closes from its own row. Tab
 * reaches the selected tab, then its close button, then "New tab". Drag a
 * row's corner to try other widths.
 */
export const BrowserTabStrip: Story = {
  name: 'Browser tab strip',
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--spacing-6)' }}>
      <OpenPages variant="pill" width={720} />
      <OpenPages variant="underline" width={720} />
      <OpenPages variant="pill" width={360} />
    </div>
  ),
};
