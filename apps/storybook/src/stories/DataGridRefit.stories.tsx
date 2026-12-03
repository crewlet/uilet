import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Card, DataGrid, Switch, Tag, VisuallyHidden, type DataGridColumn } from '@crewlethq/ui';

/**
 * A grid whose give-way columns go when its frame narrows and come back as
 * soon as they fit again, whether the frame grew or a value got shorter. Its
 * head and rows always reach the frame's far edge, whatever it dropped.
 */
const meta: Meta = {
  title: 'UI/DataGrid refit on resize',
  parameters: { layout: 'padded' },
};
export default meta;

type Story = StoryObj;

interface Seat {
  id: string;
  name: string;
  handle: string;
  on: boolean;
  access: string;
  apps: string;
  status: string;
}

const SEATS: Seat[] = [
  { id: 'a', name: 'Release Manager', handle: '@release-manager', on: true, access: 'Read and write', apps: 'All installed repositories', status: 'Connected' },
  { id: 'b', name: 'Site Reliability Engineer', handle: '@sre', on: true, access: 'Read only', apps: 'crewlet, uilet', status: 'Waiting for approval' },
  { id: 'c', name: 'Product Manager', handle: '@pm', on: false, access: 'Read only', apps: 'None chosen', status: 'Off' },
];

const COLUMNS: DataGridColumn<Seat>[] = [
  {
    key: 'who',
    header: 'Agent',
    width: 'minmax(10rem, 18rem)',
    overflow: 'wrap',
    cell: (s) => (
      <span style={{ display: 'grid' }}>
        <span>{s.name}</span>
        <span style={{ color: 'var(--color-text-tertiary)', fontSize: 'var(--font-size-xs)' }}>{s.handle}</span>
      </span>
    ),
  },
  {
    key: 'on',
    header: 'On',
    shrink: true,
    cell: (s) => <Switch label={<VisuallyHidden>{`${s.name} on`}</VisuallyHidden>} checked={s.on} onChange={() => {}} />,
  },
  { key: 'access', header: 'Access', floor: '9rem', drop: 2, cell: (s) => s.access },
  { key: 'apps', header: 'Apps', floor: '14rem', drop: 1, cell: (s) => s.apps },
  { key: 'status', header: 'Status', width: 'max-content', cell: (s) => <Tag size="sm">{s.status}</Tag> },
];

function Refit() {
  const [panel, setPanel] = useState(false);
  const [longStatus, setLongStatus] = useState(false);
  const rows = longStatus
    ? SEATS.map((s) => (s.id === 'b' ? { ...s, status: 'Waiting for approval from an administrator of the organization' } : s))
    : SEATS;
  return (
    <div style={{ display: 'grid', gap: 'var(--spacing-3)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)' }}>
        <Button size="small" variant="secondary" aria-pressed={panel} onClick={() => setPanel((open) => !open)}>
          Side panel
        </Button>
        <Button size="small" variant="secondary" aria-pressed={longStatus} onClick={() => setLongStatus((long) => !long)}>
          Long status
        </Button>
      </div>
      <div style={{ display: 'flex', gap: 'var(--spacing-3)', alignItems: 'start' }}>
        {/* Drag the corner to narrow or widen the frame. */}
        <div style={{ flex: '1 1 0%', minWidth: 0, resize: 'horizontal', overflow: 'auto', paddingBottom: 'var(--spacing-2)' }}>
          <DataGrid
            aria-label="Agents"
            rows={rows}
            columns={COLUMNS}
            rowKey={(s: Seat) => s.id}
            expansion={{ isExpanded: () => false, onToggle: () => {}, render: () => null, label: (s: Seat) => `Show ${s.name}` }}
          />
        </div>
        {panel && (
          <Card style={{ flex: '0 0 auto', width: 'min(28rem, 50%)' }}>
            <p style={{ margin: 0 }}>A side panel that takes the page&apos;s room while it is open.</p>
          </Card>
        )}
      </div>
    </div>
  );
}

/**
 * Open the side panel, or drag the frame narrower, until Apps and Access give
 * way and the foot says so; close it, or widen the frame, and they come back.
 * A long status pushes Apps out at any width, and it returns once the status
 * is short again.
 */
export const RefitOnResize: Story = {
  name: 'DataGrid refit on resize',
  render: () => <Refit />,
};
