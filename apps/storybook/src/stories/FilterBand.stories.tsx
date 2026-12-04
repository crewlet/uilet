import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { SearchGlyph } from '@crewlethq/icons/glyphs';
import { FilterBand, Input, SegmentedControl } from '@crewlethq/ui';
import { BothThemes } from '../BothThemes';

/*
 * The band over a list that holds what narrows it: the search field first,
 * then any filters, with a count or a view switch at its end. It is a search
 * landmark named by what it searches.
 */
const meta: Meta<typeof FilterBand> = {
  title: 'UI/FilterBand',
  component: FilterBand,
};

export default meta;
type Story = StoryObj<typeof FilterBand>;

function Band() {
  const [query, setQuery] = useState('');
  return (
    <FilterBand label="Search members" count={query ? '3 of 124' : '124 members'}>
      <Input
        type="search"
        aria-label="Search members"
        placeholder="Search 124 members"
        leading={<SearchGlyph size="sm" />}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
    </FilterBand>
  );
}

/** A field alone takes a field's width. The count at the band's end is a polite status, so it is heard as it changes. */
export const Basic: Story = { render: () => <Band /> };

/** A filter beside the field. Each control keeps its own tab stop. */
export const WithAFilter: Story = {
  render: () => (
    <FilterBand label="Search members">
      <Input type="search" aria-label="Search members" placeholder="Search members" leading={<SearchGlyph size="sm" />} />
      <SegmentedControl
        semantics="radio"
        label="Role"
        value="all"
        onValueChange={() => {}}
        options={[
          { value: 'all', label: 'All' },
          { value: 'admins', label: 'Admins' },
        ]}
      />
    </FilterBand>
  ),
};

/** The same band on the light and the dark palette. */
export const InBothThemes: Story = {
  render: () => (
    <BothThemes>
      <Band />
    </BothThemes>
  ),
};
