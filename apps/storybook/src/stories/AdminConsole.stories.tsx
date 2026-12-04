import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import {
  BuildingComplexGlyph,
  CircleCheckGlyph,
  CircleDashedGlyph,
  CoinsGlyph,
  SearchGlyph,
  ShieldGlyph,
  TriangleAlertGlyph,
  UserGlyph,
} from '@crewlethq/icons/glyphs';
import {
  AppShell,
  Avatar,
  BrandLockup,
  CompactNav,
  CompactNavItem,
  Button,
  DataGrid,
  FilterBand,
  FormField,
  Input,
  Menu,
  NavItem,
  PageHeader,
  SettingForm,
  SettingsList,
  SidebarNav,
  Stack,
  TableEntityCell,
  TableStatusCell,
  Tabs,
  Tag,
  Text,
  useAppShell,
  type AppShellRailShape,
  type DataGridColumn,
} from '@crewlethq/ui';

/*
 * An organization's admin console, composed from the kit: `AppShell` with
 * `variant="admin"`, a `SidebarNav` with `emphasis="weight"`, a large
 * `PageHeader` with underline tabs, and either a `SettingsList` or a
 * `FilterBand` over a `DataGrid`.
 *
 * The rail is on the dark palette in both modes, so switch the toolbar's
 * theme: only the page changes. The narrow story pins the frame under the
 * shell breakpoint, where the rail is a drawer and the bar carries its toggle.
 */
const meta: Meta<typeof AppShell> = {
  title: 'UI/AppShell/Admin console',
  component: AppShell,
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof AppShell>;

type Place = 'companies' | 'members' | 'billing' | 'security' | 'profile';

function Rail({ place, onPlace }: { place: Place; onPlace: (place: Place) => void }) {
  const go = (to: Place) => ({
    href: `#/${to}`,
    current: place === to,
    onClick: (event: { preventDefault: () => void }) => {
      event.preventDefault();
      onPlace(to);
    },
  });
  // Folded, the same places are drawn as marks.
  const compact = useAppShell().rail === 'compact';
  return (
    <AppShell.Rail
      header={<BrandLockup name="Northwind" mark={<Avatar name="Northwind" size="sm" decorative />} />}
      footer={
        <AppShell.AccountRow
          avatar={<Avatar name="Lee Park" kind="human" size="sm" decorative />}
          name="Lee Park"
          detail="lee@northwind.example"
          menu={{
            label: 'Account menu',
            items: [
              { key: 'profile', label: 'Your account', onSelect: () => onPlace('profile') },
              { kind: 'separator', key: 'sep' },
              { key: 'signout', label: 'Sign out', onSelect: () => {} },
            ],
          }}
        />
      }
    >
      {compact ? (
        <CompactNav label="Organization">
          <CompactNavItem label="Companies" icon={<BuildingComplexGlyph size="sm" />} {...go('companies')} />
          <CompactNavItem label="Billing" icon={<CoinsGlyph size="sm" />} {...go('billing')} />
          <CompactNavItem label="Security" icon={<ShieldGlyph size="sm" />} {...go('security')} />
          <CompactNavItem label="Account" icon={<UserGlyph size="sm" />} {...go('profile')} />
        </CompactNav>
      ) : (
      <SidebarNav label="Organization" emphasis="weight">
        <NavItem
          label="Organization"
          icon={<BuildingComplexGlyph size="sm" />}
          {...go('companies')}
          current={false}
          defaultExpanded
        >
          <NavItem label="Companies" {...go('companies')} />
          <NavItem label="Members" {...go('members')} />
        </NavItem>
        <NavItem label="Billing" icon={<CoinsGlyph size="sm" />} {...go('billing')} />
        <NavItem label="Security" icon={<ShieldGlyph size="sm" />} {...go('security')} />
        <NavItem label="Your account" icon={<UserGlyph size="sm" />} {...go('profile')} />
      </SidebarNav>
      )}
    </AppShell.Rail>
  );
}

interface Company {
  id: string;
  name: string;
  role: string;
  region: string;
  state: 'ready' | 'starting' | 'paused';
}

const COMPANIES: Company[] = [
  { id: 'c1', name: 'Northwind Labs', role: 'Owner', region: 'United States', state: 'ready' },
  { id: 'c2', name: 'Northwind Research', role: 'Admin', region: 'United States', state: 'ready' },
  { id: 'c3', name: 'Northwind Support', role: 'Member', region: 'European Union', state: 'paused' },
  { id: 'c4', name: 'Northwind Studio', role: 'Owner', region: 'United States', state: 'starting' },
];

const STATE = {
  ready: { label: 'Ready', tone: 'success', glyph: <CircleCheckGlyph size="sm" /> },
  starting: { label: 'Starting', tone: 'neutral', glyph: <CircleDashedGlyph size="sm" /> },
  paused: { label: 'Paused', tone: 'warning', glyph: <TriangleAlertGlyph size="sm" /> },
} as const;

const COLUMNS: DataGridColumn<Company>[] = [
  {
    key: 'name',
    header: 'Name',
    phoneLead: true,
    cell: (c) => <TableEntityCell name={c.name} />,
    sortValue: (c) => c.name,
  },
  { key: 'role', header: 'Your role', drop: 1, cell: (c) => c.role, sortValue: (c) => c.role },
  { key: 'region', header: 'Region', drop: 2, cell: (c) => c.region, sortValue: (c) => c.region },
  {
    key: 'state',
    header: 'State',
    phoneLead: true,
    cell: (c) => <TableStatusCell {...STATE[c.state]} />,
    sortValue: (c) => c.state,
  },
  {
    key: 'menu',
    header: '',
    label: 'Actions',
    action: true,
    cell: (c) => (
      <Menu
        label={`Actions for ${c.name}`}
        align="end"
        items={[
          { key: 'open', label: 'Open', onSelect: () => {} },
          { key: 'plan', label: 'Plan', onSelect: () => {} },
          { key: 'billing', label: 'Billing', onSelect: () => {} },
        ]}
      />
    ),
  },
];

function CompaniesPage() {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('all');
  const [sort, setSort] = useState('name');
  const rows = COMPANIES.filter(
    (c) => c.name.toLowerCase().includes(query.trim().toLowerCase()) && (tab === 'all' || c.role === 'Owner'),
  );
  return (
    <>
      <Stack gap={0}>
        <PageHeader
          size="lg"
          headingLevel={1}
          title="Companies"
          description="Every company in this organization that you have a role in."
          actions={<Button variant="primary">New company</Button>}
          tabs={
            <Tabs
              variant="underline"
              ariaLabel="Companies"
              value={tab}
              onValueChange={setTab}
              items={[
                { value: 'all', label: 'All companies' },
                { value: 'owned', label: 'Owned by you' },
              ]}
            />
          }
        />
        <FilterBand bleed label="Search companies" count={`${rows.length} of ${COMPANIES.length}`}>
          <Input
            type="search"
            aria-label="Search companies"
            placeholder={`Search ${COMPANIES.length} companies`}
            leading={<SearchGlyph size="sm" />}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </FilterBand>
      </Stack>
      <DataGrid
        flush
        density="roomy"
        aria-label="Companies"
        rows={rows}
        columns={COLUMNS}
        rowKey={(c: Company) => c.id}
        rowHref={(c: Company) => `#/companies/${c.id}`}
        sort={sort}
        onSortChange={setSort}
        empty={{ title: 'No company matches that search.', size: 'compact' }}
      />
    </>
  );
}

function SecurityPage() {
  const [name, setName] = useState('Lee Park');
  const [draft, setDraft] = useState(name);
  return (
    <>
      <PageHeader
        size="lg"
        headingLevel={1}
        title="Security"
        description="How people sign in to this organization, and what protects their sessions."
        tabs={
          <Tabs
            variant="underline"
            ariaLabel="Security"
            value="signin"
            onValueChange={() => {}}
            items={[
              { value: 'signin', label: 'Sign-in' },
              { value: 'sessions', label: 'Sessions' },
              { value: 'tokens', label: 'API tokens' },
            ]}
          />
        }
      />
      <SettingsList aria-label="Sign-in settings">
        <SettingsList.Row
          label="Display name"
          description="Shown to the people and agents you work with."
          value={name}
          onExpandedChange={(open) => {
            if (open) setDraft(name);
          }}
        >
          {({ close }) => (
            <SettingForm
              label="Display name"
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
          label="Allowed email domains"
          description="Only addresses at these domains can be invited. With none, any address can."
          labels={{ open: 'Add' }}
        >
          <FormField label="Domain" helper="For example northwind.example">
            {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} />}
          </FormField>
        </SettingsList.Row>
        <SettingsList.Row
          label="Single sign-on"
          description="Sign in through your identity provider."
          disabledReason="Single sign-on is part of the Max plan."
          labels={{ open: 'Set up' }}
        />
      </SettingsList>
    </>
  );
}

function Console({ start, foldable = false }: { start: Place; foldable?: boolean }) {
  const [place, setPlace] = useState<Place>(start);
  const [rail, setRail] = useState<AppShellRailShape>('full');
  return (
    <AppShell
      variant="admin"
      sidebar={<Rail place={place} onPlace={setPlace} />}
      // The page's own title is the h1, so the narrow bar names the organization in plain words.
      topbar={
        <AppShell.Topbar narrowOnly>
          <Text>Northwind</Text>
        </AppShell.Topbar>
      }
      navigationKey={place}
      rail={foldable ? rail : undefined}
      onRailChange={foldable ? setRail : undefined}
    >
      {place === 'companies' || place === 'members' || place === 'billing' ? <CompaniesPage /> : <SecurityPage />}
    </AppShell>
  );
}

/** A list page: the title and its action, underline tabs, a search band, then a plain sortable table. */
export const ListPage: Story = { render: () => <Console start="companies" /> };

/** A settings page: rows between hairlines, each with one action, and an editor that opens in its row. */
export const SettingsPage: Story = { render: () => <Console start="security" /> };

/**
 * With `onRailChange` the admin rail folds like any other: the fold control
 * stands in the head's corner on the dark palette, and lifts while the rail is
 * pointed at.
 */
export const Foldable: Story = { render: () => <Console start="companies" foldable /> };

/** Under the shell breakpoint the rail is a drawer, and the bar that carries its toggle is drawn. */
export const Narrow: Story = {
  render: () => <Console start="security" />,
  parameters: {
    viewport: {
      options: { narrow: { name: 'Under the shell breakpoint', styles: { width: '390px', height: '844px' }, type: 'mobile' } },
    },
  },
  globals: { viewport: { value: 'narrow', isRotated: false } },
};
