import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import { CrewletIcon } from '@crewlethq/icons';
import {
  AppShell,
  Avatar,
  BrandLockup,
  Button,
  Card,
  Input,
  PageHeader,
  Skyline,
  StatChip,
  Text,
  ToastProvider,
  useToast,
  type SkylineItem,
} from '@crewlethq/ui';

/*
 * THE TOP BAR SHELL (`variant="topbar"`): no rail and no raised sheet, one
 * ground for the page, and the navigation in the bar: the brand and the place
 * at the start, a Skyline in the centre, stat chips and the reader's face at
 * the end. A strip can stand under the bar and a foot is docked at the page's
 * foot. The shell follows the preview frame's width: `Phone` pins it under the
 * phone step, where the centre moves to a second row.
 */
const PHONE = {
  phone: { name: 'A phone', styles: { width: '390px', height: '844px' }, type: 'mobile' },
} as const;

const meta: Meta<typeof AppShell> = {
  title: 'UI/AppShellTopbar',
  component: AppShell,
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof AppShell>;

const PLACES: SkylineItem[] = [
  { id: 'alder', label: 'Alder Works', shortLabel: 'Alder', value: 14, live: 5 },
  { id: 'birch', label: 'Birch Studio', shortLabel: 'Birch', value: 9, live: 2, attention: true },
  { id: 'cedar', label: 'Cedar Labs', shortLabel: 'Cedar', value: 3, live: 0, state: 'quiet' },
  { id: 'dune', label: 'Dune Freight', shortLabel: 'Dune', value: 6, live: 1 },
  { id: 'elm', label: 'Elm Analytics', shortLabel: 'Elm', value: 1, live: 0 },
];

type Filter = 'working' | 'need' | null;

interface ConsoleProps {
  strip?: boolean;
  foot?: boolean;
  /** A place's page rather than the page about all of them. */
  place?: string;
}

/** A console on the top bar shell: the chips filter the page, the skyline and the face navigate. */
function Console({ strip = false, foot = false, place: start }: ConsoleProps) {
  const [current, setCurrent] = useState<string | null>(start ?? null);
  const [filter, setFilter] = useState<Filter>(null);
  const toggle = (next: Exclude<Filter, null>) => setFilter((on) => (on === next ? null : next));
  const here = PLACES.find((item) => item.id === current);
  return (
    <AppShell
      variant="topbar"
      topbar={
        <AppShell.Topbar
          brand={<BrandLockup name="Crewlet" mark={<CrewletIcon />} href="#/" />}
          place={here ? here.label : 'All places'}
          nav={<Skyline label="Your places" items={PLACES} currentId={current} onSelect={setCurrent} />}
          actions={
            <>
              <StatChip
                count={8}
                label="working"
                dot="live"
                pulse
                pressed={filter === 'working'}
                onClick={() => toggle('working')}
              />
              <StatChip
                count={2}
                label="need you"
                dot="brand"
                tone="attention"
                pressed={filter === 'need'}
                onClick={() => toggle('need')}
              />
              <StatChip count="$48" label="this month" href="#/spend" />
              <StatChip count={1} label="to check" href="#/checks" />
            </>
          }
          account={
            <AppShell.AccountButton
              avatar={<Avatar name="Robin Vale" size="md" />}
              label="Robin Vale, your account"
              count={1}
              countLabel="1 thing to check"
              href="#/you"
            />
          }
        />
      }
      banner={strip && here ? <Strip label={here.label} /> : undefined}
      foot={foot ? <Dock /> : undefined}
      footLabel={foot ? 'Ask' : undefined}
    >
      <PageHeader
        title={here ? here.label : 'All places'}
        description={filter === null ? 'Every place, live.' : `Showing what is ${filter === 'working' ? 'working' : 'waiting on you'}.`}
      />
      <Rows />
    </AppShell>
  );
}

function Strip({ label }: { label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', padding: 'var(--spacing-3) var(--spacing-5)' }}>
      <Text as="span">{label}</Text>
      <Text as="span" tone="secondary">
        Two people, one plan
      </Text>
      <Button size="small" variant="secondary" style={{ marginLeft: 'auto' }}>
        Open
      </Button>
    </div>
  );
}

/** A stand-in for the dock, which is the application's: a field at the foot of the page. */
function Dock() {
  return (
    <div style={{ maxWidth: '40rem', margin: '0 auto' }}>
      <Input aria-label="Ask anything" placeholder="Ask or type a place" />
    </div>
  );
}

function Rows(): ReactNode {
  return Array.from({ length: 24 }, (_, index) => (
    <Card key={index}>
      <Text>Row {index + 1}: a line of the page, long enough to scroll under the foot and come to rest above it.</Text>
    </Card>
  ));
}

/** The desktop bar: brand and place, the skyline centred in the room the ends leave, four chips and the face. */
export const Desktop: Story = { render: () => <Console /> };

/** The light palette. */
export const DesktopLight: Story = { ...Desktop, globals: { theme: 'light' } };

/** The amethyst theme: one violet ground, and the live chip's dot and the lit windows in its amber. */
export const DesktopAmethyst: Story = { ...Desktop, globals: { palette: 'amethyst' } };

/** The amethyst theme by day. */
export const DesktopAmethystLight: Story = { ...Desktop, globals: { palette: 'amethyst', theme: 'light' } };

/** A place's page: a strip under the bar, and an ask field docked at the foot that the page keeps room for. */
export const WithStripAndFoot: Story = { render: () => <Console place="birch" strip foot /> };

/** The same in the light palette. */
export const WithStripAndFootLight: Story = { ...WithStripAndFoot, globals: { theme: 'light' } };

/** The comfortable control scale: the chips, the face and the type grow with it. */
export const Comfortable: Story = {
  render: () => (
    <div className="crewlet-control-scale-comfortable" style={{ fontSize: 'var(--font-size-body)' }}>
      <Console place="alder" strip foot />
    </div>
  ),
};

/**
 * On a phone: the brand's mark, the place, the chips as their counts and the
 * face on the bar's own row, the skyline as chips on a second, and the foot
 * docked above the safe area.
 */
export const Phone: Story = {
  render: () => <Console foot />,
  parameters: { viewport: { options: PHONE } },
  globals: { viewport: { value: 'phone' } },
};

/** A place's page on a phone, in the light palette. */
export const PhoneLight: Story = {
  render: () => <Console place="birch" strip foot />,
  parameters: { viewport: { options: PHONE } },
  globals: { viewport: { value: 'phone' }, theme: 'light' },
};

/** A phone in the amethyst theme. */
export const PhoneAmethyst: Story = {
  render: () => <Console foot />,
  parameters: { viewport: { options: PHONE } },
  globals: { viewport: { value: 'phone' }, palette: 'amethyst' },
};

/** A phone at the comfortable scale. */
export const PhoneComfortable: Story = {
  render: () => (
    <div className="crewlet-control-scale-comfortable" style={{ fontSize: 'var(--font-size-body)' }}>
      <Console place="alder" foot />
    </div>
  ),
  parameters: { viewport: { options: PHONE } },
  globals: { viewport: { value: 'phone' } },
};

/** A page whose toasts stand above the docked foot: the shell tells its reserve, the stack keeps it clear. */
function ConsoleWithToasts() {
  const [reserve, setReserve] = useState(0);
  return (
    <ToastProvider inset={{ block: reserve }}>
      <AppShell
        variant="topbar"
        topbar={<AppShell.Topbar brand={<BrandLockup name="Crewlet" mark={<CrewletIcon />} href="#/" />} place="All places" />}
        foot={<Dock />}
        footLabel="Ask"
        onFootReserveChange={setReserve}
      >
        <PageHeader title="All places" description="A toast raised here stands above the ask field." />
        <ShowToast />
        <Rows />
      </AppShell>
    </ToastProvider>
  );
}

function ShowToast() {
  const toast = useToast();
  return (
    <Button size="small" variant="secondary" onClick={() => toast.ok('Saved')}>
      Show a toast
    </Button>
  );
}

/** Toasts above the dock: `onFootReserveChange` read into the toast stack's `inset.block`. */
export const ToastsAboveTheFoot: Story = { render: () => <ConsoleWithToasts /> };
