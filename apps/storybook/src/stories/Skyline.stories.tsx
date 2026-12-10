import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Skyline, type SkylineItem } from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

/**
 * A row of places drawn as towers: height from a value, lit windows from the
 * work running now, a cap for a place that waits on the reader, a mark under
 * the current one, quiet and gone states, and a strip of chips in its narrow
 * form. Tab reaches it once; the arrows walk it; Enter or Space takes a place.
 */
const meta: Meta<typeof Skyline> = {
  title: 'UI/Skyline',
  component: Skyline,
};

export default meta;
type Story = StoryObj<typeof Skyline>;

const few: SkylineItem[] = [
  { id: 'alder', label: 'Alder Works', shortLabel: 'Alder', value: 14, live: 5 },
  { id: 'birch', label: 'Birch Studio', shortLabel: 'Birch', value: 9, live: 2, attention: true },
  { id: 'cedar', label: 'Cedar Labs', shortLabel: 'Cedar', value: 3, live: 0, state: 'quiet' },
  { id: 'dune', label: 'Dune Freight', shortLabel: 'Dune', value: 6, live: 0, attention: 'danger', status: 'On hold, needs you' },
  { id: 'elm', label: 'Elm Analytics', shortLabel: 'Elm', value: 1, live: 1 },
  { id: 'fern', label: 'Fern Supply', shortLabel: 'Fern', value: 0, live: 0, state: 'gone' },
];

const NAMES = ['Alder', 'Birch', 'Cedar', 'Dune', 'Elm', 'Fern', 'Gale', 'Heath', 'Iris', 'Juniper'];
const KINDS = ['Works', 'Studio', 'Labs', 'Supply'];

/** Forty places, drawn from their index alone so every render is the same. */
const many: SkylineItem[] = Array.from({ length: 40 }, (_, index) => {
  const name = NAMES[index % NAMES.length]!;
  const kind = KINDS[Math.floor(index / NAMES.length)]!;
  const value = (index * 7) % 23;
  return {
    id: `${name}-${kind}`.toLowerCase(),
    label: `${name} ${kind}`,
    shortLabel: name,
    value,
    live: value > 4 ? (index * 5) % 9 : 0,
    attention: index % 11 === 3 ? true : index === 17 ? 'danger' : undefined,
    state: index % 13 === 6 ? 'quiet' : index === 38 ? 'gone' : undefined,
  };
});

function Switching({ items, layout }: { items: SkylineItem[]; layout?: 'auto' | 'towers' | 'chips' }) {
  const [current, setCurrent] = useState<string | null>(items[0]!.id);
  return <Skyline label="Your companies" items={items} currentId={current} onSelect={setCurrent} layout={layout} />;
}

/** Six places, the first current, in both modes. Every state is here: running, waiting, quiet, stopped and gone. */
export const States: Story = {
  render: () => (
    <BothThemes>
      <Switching items={few} layout="towers" />
    </BothThemes>
  ),
};

/** The six places in the amethyst theme, night and day: the lit windows take its amber live state. */
export const Amethyst: Story = { ...States, globals: { palette: 'amethyst' } };

/** Forty places, the most a top bar is meant to carry. */
export const ManyTowers: Story = {
  render: () => (
    <BothThemes>
      <Switching items={many} layout="towers" />
    </BothThemes>
  ),
};

/** The narrow form: the same places as a strip of chips that scrolls sideways. */
export const Chips: Story = {
  render: () => (
    <BothThemes>
      <div style={{ maxWidth: 360 }}>
        <Switching items={few} layout="chips" />
      </div>
    </BothThemes>
  ),
};

/** The chips at the comfortable control scale: each chip is a control step tall, so it grows with it. */
export const ChipsComfortable: Story = { ...Chips, globals: { controlScale: 'comfortable' } };

/** Auto in two boxes: towers where there is room, chips under 24rem. */
export const Auto: Story = {
  render: () => (
    <BothThemes>
      <div style={{ display: 'grid', gap: 16 }}>
        <div style={{ display: 'flex', width: 560 }}>
          <Switching items={few} />
        </div>
        <div style={{ display: 'flex', width: 320 }}>
          <Switching items={few} />
        </div>
      </div>
    </BothThemes>
  ),
};

/** Links: a modified press opens the place in a new tab. */
export const Links: Story = {
  render: () => (
    <Skyline
      label="Your companies"
      layout="towers"
      currentId="birch"
      items={few.map((item) => ({ ...item, href: `#${item.id}` }))}
    />
  ),
};
