/**
 * The ask dock's contract: a combobox over a listbox that opens upward, the
 * arrows skip a disabled row and run on into the chips, Enter takes the
 * highlight, Escape closes and then clears, a proposal takes focus and gives
 * it back on Escape, and a disabled dock still reads why.
 */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { AskDock, type AskDockProps, type AskDockSection } from './index.js';

afterEach(cleanup);

const SECTIONS: AskDockSection[] = [
  {
    id: 'waiting',
    label: 'Waiting',
    items: [
      { id: 'a', title: 'Approve the plan', line: 'Two changes', kind: 'Plan' },
      { id: 'b', title: 'Locked row', kind: 'Plan', disabled: true },
    ],
  },
  { id: 'places', label: 'Places', items: [{ id: 'c', title: 'North office', kind: 'Place' }] },
  { id: 'none', label: 'Nothing here', items: [] },
];
const SUGGESTIONS = [
  { id: 's1', label: 'Show what is running' },
  { id: 's2', label: 'Open billing' },
];

type HarnessProps = Partial<AskDockProps> & { startOpen?: boolean; startValue?: string };

function Harness({ startOpen = false, startValue = '', ...props }: HarnessProps) {
  const [value, setValue] = useState(startValue);
  const [open, setOpen] = useState(startOpen);
  return (
    <AskDock
      label="Ask"
      value={value}
      onValueChange={setValue}
      open={open}
      onOpenChange={setOpen}
      sections={SECTIONS}
      suggestions={SUGGESTIONS}
      suggestionsLabel="Things to try"
      onChoose={() => undefined}
      {...props}
    />
  );
}

const field = () => screen.getByRole('combobox', { name: 'Ask' });
const activeText = () => {
  const id = field().getAttribute('aria-activedescendant');
  return id ? document.getElementById(id)?.textContent : null;
};

describe('AskDock', () => {
  test('is a combobox that opens a labelled listbox of groups on focus', () => {
    render(<Harness />);
    expect(field().getAttribute('aria-expanded')).toBe('false');
    expect(field().hasAttribute('aria-controls')).toBe(false);
    fireEvent.focus(field());
    expect(field().getAttribute('aria-expanded')).toBe('true');
    const list = screen.getByRole('listbox', { name: 'Results' });
    expect(field().getAttribute('aria-controls')).toBe(list.id);
    expect(field().hasAttribute('aria-haspopup')).toBe(false);
    expect(screen.getByRole('group', { name: 'Waiting' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Things to try' })).toBeTruthy();
    // A section with no rows is not drawn.
    expect(screen.queryByRole('group', { name: 'Nothing here' })).toBeNull();
    expect(screen.getAllByRole('option')).toHaveLength(5);
    expect(screen.getByRole('option', { name: /Locked row/ }).getAttribute('aria-disabled')).toBe('true');
  });

  test('the arrows skip a disabled row, run on into the chips and wrap', () => {
    render(<Harness startOpen />);
    expect(activeText()).toContain('Approve the plan');
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    expect(activeText()).toContain('North office');
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    expect(activeText()).toBe('Show what is running');
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    expect(activeText()).toContain('Approve the plan');
    fireEvent.keyDown(field(), { key: 'ArrowUp' });
    expect(activeText()).toBe('Open billing');
  });

  test('Enter takes a row or a chip, and a press takes one; a disabled row is refused', () => {
    const onChoose = vi.fn();
    const onSuggestion = vi.fn();
    render(<Harness startOpen onChoose={onChoose} onSuggestion={onSuggestion} />);
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(onChoose).toHaveBeenLastCalledWith('a');
    fireEvent.keyDown(field(), { key: 'ArrowUp' });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(onSuggestion).toHaveBeenLastCalledWith('s2');
    fireEvent.click(screen.getByRole('option', { name: /Locked row/ }));
    expect(onChoose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('option', { name: /North office/ }));
    expect(onChoose).toHaveBeenLastCalledWith('c');
  });

  test('a re-query whose first row is disabled starts the highlight on the first row that can be taken', () => {
    const first: AskDockSection[] = [{ id: 'one', label: 'One', items: [{ id: 'x', title: 'Old row' }] }];
    const next: AskDockSection[] = [
      { id: 'two', label: 'Two', items: [{ id: 'off', title: 'Disabled row', disabled: true }, { id: 'y', title: 'New row' }] },
    ];
    function Requery() {
      const [value, setValue] = useState('');
      return (
        <AskDock
          label="Ask"
          value={value}
          onValueChange={setValue}
          open
          onOpenChange={() => undefined}
          sections={value === '' ? first : next}
          onChoose={() => undefined}
        />
      );
    }
    render(<Requery />);
    expect(activeText()).toContain('Old row');
    fireEvent.change(field(), { target: { value: 'n' } });
    expect(activeText()).toContain('New row');
    expect(screen.getByRole('option', { name: /Disabled row/ }).getAttribute('aria-selected')).toBe('false');
  });

  test('a list that arrives after an empty one starts on its first row that can be taken', () => {
    const props = { label: 'Ask', value: 'n', onValueChange: () => undefined, open: true, onOpenChange: () => undefined, onChoose: () => undefined, emptyLabel: 'Nothing yet.' };
    const { rerender } = render(<AskDock {...props} sections={[]} />);
    expect(field().hasAttribute('aria-activedescendant')).toBe(false);
    rerender(
      <AskDock
        {...props}
        sections={[{ id: 'late', label: 'Late', items: [{ id: 'off', title: 'Disabled row', disabled: true }, { id: 'z', title: 'Arrived row' }] }]}
      />,
    );
    expect(activeText()).toContain('Arrived row');
  });

  test('a closed dock opens on an arrow', () => {
    render(<Harness />);
    field().focus();
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(field().getAttribute('aria-expanded')).toBe('false');
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    expect(field().getAttribute('aria-expanded')).toBe('true');
  });

  test('Escape closes the panel, then a second Escape clears the field', () => {
    render(<Harness startOpen startValue="cap" />);
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(field().getAttribute('aria-expanded')).toBe('false');
    expect((field() as HTMLInputElement).value).toBe('cap');
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect((field() as HTMLInputElement).value).toBe('');
  });

  test('typing asks to open the panel and hands the value over', () => {
    const onValueChange = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <AskDock label="Ask" value="" onValueChange={onValueChange} open={false} onOpenChange={onOpenChange} sections={SECTIONS} onChoose={() => undefined} />,
    );
    fireEvent.change(field(), { target: { value: 'n' } });
    expect(onValueChange).toHaveBeenCalledWith('n');
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  test('says the empty line outside the listbox when no section has a row', () => {
    render(<Harness startOpen sections={[]} emptyLabel="Nothing matches that." />);
    const line = screen.getByText('Nothing matches that.');
    expect(line.closest('[role="listbox"]')).toBeNull();
    // The chips are still offered.
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  test('an open dock with nothing to draw is drawn closed', () => {
    render(<Harness startOpen sections={[]} suggestions={[]} />);
    expect(field().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  test('a proposal takes focus, Escape in it returns to the field, and a second Escape closes', () => {
    function WithProposal() {
      const [proposal, setProposal] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setProposal(true)}>
            Propose
          </button>
          <Harness
            startOpen
            proposalLabel="Plan to approve"
            proposal={
              proposal ? (
                <div>
                  <p>Raise the cap</p>
                  <button type="button">Approve</button>
                  <button type="button" onClick={() => setProposal(false)}>
                    Cancel
                  </button>
                </div>
              ) : undefined
            }
          />
        </>
      );
    }
    render(<WithProposal />);
    field().focus();
    fireEvent.click(screen.getByRole('button', { name: 'Propose' }));
    const region = screen.getByRole('region', { name: 'Plan to approve' });
    expect(field().getAttribute('aria-controls')).toBe(region.id);
    expect(field().getAttribute('aria-haspopup')).toBe('dialog');
    expect(field().hasAttribute('aria-activedescendant')).toBe(false);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Approve' }));
    fireEvent.keyDown(screen.getByRole('button', { name: 'Approve' }), { key: 'Escape' });
    expect(document.activeElement).toBe(field());
    expect(field().getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(field().getAttribute('aria-expanded')).toBe('false');
  });

  test('a proposal that goes while holding focus gives it back to the field', () => {
    function Cancelling() {
      const [proposal, setProposal] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setProposal(true)}>
            Propose
          </button>
          <Harness
            startOpen
            proposal={
              proposal ? (
                <button type="button" onClick={() => setProposal(false)}>
                  Cancel
                </button>
              ) : undefined
            }
          />
        </>
      );
    }
    render(<Cancelling />);
    fireEvent.click(screen.getByRole('button', { name: 'Propose' }));
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(document.activeElement).toBe(cancel);
    act(() => {
      cancel.click();
    });
    expect(document.activeElement).toBe(field());
    expect(screen.getByRole('listbox')).toBeTruthy();
  });

  test('a proposal already there when the dock mounts does not take focus', () => {
    render(<Harness startOpen proposal={<button type="button">Approve</button>} />);
    expect(document.activeElement).toBe(document.body);
  });

  test('a disabled dock stays focusable, reads its reason and does not open', () => {
    render(<Harness disabled disabledReason="Changes wait until the service answers." />);
    expect(field().getAttribute('aria-disabled')).toBe('true');
    expect(field().hasAttribute('readonly')).toBe(true);
    const described = field().getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(described)?.textContent).toBe('Changes wait until the service answers.');
    fireEvent.focus(field());
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    expect(field().getAttribute('aria-expanded')).toBe('false');
  });

  describe('changes held', () => {
    const HELD: AskDockSection[] = [
      {
        id: 'do',
        label: 'Do',
        items: [
          { id: 'look', title: 'Show the plan', kind: 'Look' },
          { id: 'change', title: 'Change the plan', kind: 'Plan', held: true },
          { id: 'more', title: 'Look further', kind: 'Look' },
        ],
      },
    ];
    const REASON = 'Changes are paused for now.';

    test('keeps the field editable and the panel listing every row, under the reason', () => {
      const onValueChange = vi.fn();
      render(<Harness sections={HELD} suggestions={[]} held={{ reason: REASON }} onValueChange={onValueChange} />);
      expect(field().hasAttribute('aria-disabled')).toBe(false);
      expect(field().hasAttribute('readonly')).toBe(false);
      fireEvent.change(field(), { target: { value: 'plan' } });
      expect(onValueChange).toHaveBeenCalledWith('plan');
      fireEvent.focus(field());
      expect(field().getAttribute('aria-expanded')).toBe('true');
      expect(screen.getAllByRole('option')).toHaveLength(3);
      expect(screen.getByText(REASON, { selector: '.crewlet-ask-dock__held' })).toBeTruthy();
      const described = field().getAttribute('aria-describedby') ?? '';
      expect(document.getElementById(described)?.textContent).toBe(REASON);
    });

    test('a held row is skipped by the arrows, refused by Enter and a press, and reads the reason', () => {
      const onChoose = vi.fn();
      render(<Harness startOpen sections={HELD} suggestions={[]} held={{ reason: REASON }} onChoose={onChoose} />);
      const row = screen.getByRole('option', { name: /Change the plan/ });
      expect(row.getAttribute('aria-disabled')).toBe('true');
      expect(document.getElementById(row.getAttribute('aria-describedby') ?? '')?.textContent).toBe(REASON);
      expect(activeText()).toContain('Show the plan');
      fireEvent.keyDown(field(), { key: 'ArrowDown' });
      expect(activeText()).toContain('Look further');
      fireEvent.click(row);
      expect(onChoose).not.toHaveBeenCalled();
      fireEvent.keyDown(field(), { key: 'Enter' });
      expect(onChoose).toHaveBeenCalledWith('more');
    });

    test('opens on the reason alone when no row is listed', () => {
      render(<Harness startOpen sections={[]} suggestions={[]} held={{ reason: REASON }} />);
      expect(field().getAttribute('aria-expanded')).toBe('true');
      expect(screen.getByText(REASON, { selector: '.crewlet-ask-dock__held' })).toBeTruthy();
    });

    test('without the dock-level hold a row marked held is an ordinary row, drawn the same', () => {
      const onChoose = vi.fn();
      const plain: AskDockSection[] = [{ ...HELD[0]!, items: HELD[0]!.items.map(({ held: _held, ...item }) => item) }];
      const { container: marked } = render(<Harness startOpen sections={HELD} suggestions={[]} onChoose={onChoose} />);
      const { container: unmarked } = render(<Harness startOpen sections={plain} suggestions={[]} label="Ask too" />);
      // Each dock has its own generated ids; everything else must match.
      const markup = (root: HTMLElement) =>
        root.querySelector('.crewlet-ask-dock__panel')?.outerHTML.replace(/ (id|aria-labelledby|aria-describedby)="[^"]*"/g, '');
      expect(markup(marked)).toBe(markup(unmarked));
      expect(marked.querySelector('.crewlet-ask-dock__held')).toBeNull();
      expect(field().hasAttribute('aria-describedby')).toBe(false);
      fireEvent.click(screen.getAllByRole('option', { name: /Change the plan/ })[0]!);
      expect(onChoose).toHaveBeenCalledWith('change');
    });
  });

  test('a page shortcut focuses the field and opens the panel, and is named on it', () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <Harness shortcut={['/', { key: 'k', mod: true }]} />
      </>,
    );
    expect(field().getAttribute('aria-keyshortcuts')).toMatch(/^\/ (Control|Meta)\+K$/);
    screen.getByRole('button', { name: 'Elsewhere' }).focus();
    fireEvent.keyDown(window, { key: '/' });
    expect(document.activeElement).toBe(field());
    expect(field().getAttribute('aria-expanded')).toBe('true');
  });

  test('a bare shortcut does not fire while focus is in another field', () => {
    render(
      <>
        <input aria-label="Filter" />
        <Harness shortcut={['/']} />
      </>,
    );
    const other = screen.getByRole('textbox', { name: 'Filter' });
    other.focus();
    fireEvent.keyDown(other, { key: '/' });
    expect(document.activeElement).toBe(other);
    expect(field().getAttribute('aria-expanded')).toBe('false');
  });

  test('focus leaving the dock closes it', () => {
    render(
      <>
        <Harness startOpen />
        <button type="button">After</button>
      </>,
    );
    const after = screen.getByRole('button', { name: 'After' });
    fireEvent.blur(field(), { relatedTarget: after });
    expect(field().getAttribute('aria-expanded')).toBe('false');
  });

  test('carries no axe violation open, empty, with a proposal, disabled and held', async () => {
    const { container } = render(
      <main>
        <h1>Page</h1>
        <Harness startOpen />
        <Harness startOpen sections={[]} suggestions={[]} emptyLabel="Nothing yet." label="Ask again" />
        <Harness startOpen proposal={<button type="button">Approve</button>} label="Ask a third" />
        <Harness disabled disabledReason="Changes wait." label="Ask later" />
        <Harness startOpen held={{ reason: 'Changes are paused.' }} label="Ask while held" />
      </main>,
    );
    const results = await axe.run(container);
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
});
