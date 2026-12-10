import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { SquareTerminalGlyph, XGlyph } from '@crewlethq/icons/glyphs';
import { IconButton } from '../IconButton/index.js';
import { Input } from '../Input/index.js';
import { Kbd, ariaKeyshortcuts, isApplePlatform } from '../Kbd/index.js';
import { isComposing } from '../Layer/stack.js';
import { useListbox, useOptionKeys } from '../Listbox/index.js';
import { useShortcut, type ShortcutKey } from '../Shortcut/index.js';
import { VisuallyHidden } from '../VisuallyHidden/index.js';
import { cx } from '../utils/cx.js';

/** One result row: a tile, a title, a line under it and the kind at its end. */
export interface AskDockItem {
  /** Stable across a re-query: it keys the row and is what `onChoose` is handed. */
  id: string;
  title: ReactNode;
  /** A line under the title in the quiet ink: what the row is about. */
  line?: ReactNode;
  /** What the row is, at its end: "Plan", "Company". Read as part of its name. */
  kind?: ReactNode;
  /** A tile or glyph before the title, usually an `IconTile`. Decorative. */
  tile?: ReactNode;
  /** Shown and skipped by the arrows; Enter and a press refuse it. */
  disabled?: boolean | undefined;
  /**
   * A change the dock holds while `held` is set on it: drawn and skipped like
   * a disabled row, under the hold's reason. Without `held` it is an ordinary row.
   */
  held?: boolean | undefined;
}

/** A labelled group of rows. A section with no rows is not drawn. */
export interface AskDockSection {
  id: string;
  /** The heading over the rows, and the name a screen reader gives the group. */
  label: string;
  items: AskDockItem[];
}

/** A chip under the rows: something the reader could say. */
export interface AskDockSuggestion {
  id: string;
  label: string;
}

export interface AskDockProps {
  /** Names the field, and the dock with it: "Ask". */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  /** Whether the panel is open. Focus and typing ask to open it; Escape, a press outside and leaving ask to close it. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The rows, grouped. The caller matches and ranks; the dock only draws them. */
  sections?: readonly AskDockSection[] | undefined;
  /** Chips after the rows, reached by the same arrows. */
  suggestions?: readonly AskDockSuggestion[] | undefined;
  /** The heading over the chips. */
  suggestionsLabel?: string | undefined;
  /** Said when no section has a row. Name the kind of nothing it is. */
  emptyLabel?: ReactNode;
  /** A row was taken, by Enter or a press. */
  onChoose: (itemId: string) => void;
  /** A chip was taken, by Enter or a press. */
  onSuggestion?: ((suggestionId: string) => void) | undefined;
  /**
   * A card in the panel in place of the rows, such as a `ProposalCard`. Focus
   * moves into it when it arrives; Escape inside it returns to the field.
   */
  proposal?: ReactNode;
  /** Names the proposal's region. */
  proposalLabel?: string | undefined;
  placeholder?: string | undefined;
  /**
   * The dock is not taking requests. The field stays focusable and reads the
   * reason, so a reader learns why rather than finding a dead control.
   */
  disabled?: boolean | undefined;
  /** Why the dock is not taking requests: drawn in the field and read after its name. */
  disabledReason?: string | undefined;
  /**
   * CHANGES HELD: the dock still asks and answers, but the rows marked `held`
   * cannot be taken. Unlike `disabled`, the field stays editable and the panel
   * opens and lists every row; the reason is a line over the rows and is read
   * after the field's name. With `disabled` also set, `disabled` wins. Off by default.
   */
  held?: { reason: string } | undefined;
  /**
   * Page shortcuts that focus the field and open the panel, such as `['/']`
   * or `[{ key: 'k', mod: true }]`. The first is drawn as a keycap while the
   * dock is idle. None by default.
   */
  shortcut?: readonly ShortcutKey[] | undefined;
  /** Replaces the glyph at the field's start. */
  icon?: ReactNode;
  /** Names the list of rows and chips. */
  resultsLabel?: string | undefined;
  /** Names the close control drawn while the panel is open. */
  closeLabel?: string | undefined;
  className?: string | undefined;
}

type Entry = { kind: 'item'; item: AskDockItem } | { kind: 'suggestion'; suggestion: AskDockSuggestion };

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** A shortcut as the keys `Kbd` and `aria-keyshortcuts` take. */
function shortcutKeys(entry: ShortcutKey): string[] {
  if (typeof entry === 'string') return [entry];
  return [...(entry.mod ? ['Mod'] : []), ...(entry.shift ? ['Shift'] : []), ...(entry.alt ? ['Alt'] : []), entry.key];
}

/**
 * The ask bar docked at the foot of a page, and the panel it opens upward:
 * sections of result rows, suggestion chips, an empty line, or a proposal card
 * in their place.
 *
 * IT HOLDS NO INTENTS AND NO DATA. The caller matches what was typed, ranks the
 * rows and decides what taking one means; the dock owns the field, the panel
 * and the keyboard.
 *
 * IT IS A COMBOBOX. Focus stays in the field and the arrows move a highlight
 * through the rows and then the chips (`aria-activedescendant`), skipping a
 * disabled row; Enter takes it. Escape closes the panel, and a second Escape
 * clears the field. A proposal is the exception: it holds real controls, so
 * focus moves into it, and Escape from inside it comes back to the field.
 *
 * It is drawn for `AppShell`'s `foot` slot: the bar is the foot's measured
 * height and the panel floats above it, so opening it never moves the page.
 */
export function AskDock({
  label,
  value,
  onValueChange,
  open,
  onOpenChange,
  sections = [],
  suggestions = [],
  suggestionsLabel = 'Suggestions',
  emptyLabel,
  onChoose,
  onSuggestion,
  proposal,
  proposalLabel = 'Proposal',
  placeholder,
  disabled = false,
  disabledReason,
  held,
  shortcut,
  icon,
  resultsLabel = 'Results',
  closeLabel = 'Close',
  className,
}: AskDockProps) {
  const id = useId();
  const field = useRef<HTMLInputElement | null>(null);
  const proposalBox = useRef<HTMLDivElement | null>(null);

  const shownSections = useMemo(() => sections.filter((section) => section.items.length > 0), [sections]);
  const hasProposal = proposal !== undefined && proposal !== null && proposal !== false;
  const entries = useMemo<Entry[]>(
    () =>
      hasProposal
        ? []
        : [
            ...shownSections.flatMap((section) => section.items.map((item): Entry => ({ kind: 'item', item }))),
            ...suggestions.map((suggestion): Entry => ({ kind: 'suggestion', suggestion })),
          ],
    [hasProposal, shownSections, suggestions],
  );
  const rowCount = hasProposal ? 0 : entries.length - suggestions.length;
  const showEmpty = !hasProposal && rowCount === 0 && emptyLabel !== undefined && emptyLabel !== null;
  const showHeld = held !== undefined && !hasProposal;
  // Open with nothing to draw is drawn closed: an empty box says nothing.
  const shown = open && !disabled && (hasProposal || entries.length > 0 || showEmpty || showHeld);
  const isOff = (item: AskDockItem) => item.disabled === true || (held !== undefined && item.held === true);

  const close = () => onOpenChange(false);
  const take = (at: number) => {
    const entry = entries[at];
    if (!entry) return;
    if (entry.kind === 'item') {
      if (!isOff(entry.item)) onChoose(entry.item.id);
    } else onSuggestion?.(entry.suggestion.id);
  };

  const listbox = useListbox({ id, open: shown, count: entries.length, onCommit: take, onClose: close });
  const isDisabled = (at: number) => {
    const entry = entries[at];
    return entry?.kind === 'item' && isOff(entry.item);
  };
  const optionKeys = useOptionKeys({ listbox, count: entries.length, disabled: isDisabled, ends: false });

  /*
   * THE HIGHLIGHT FOLLOWS THE ENTRIES ON SCREEN, decided while rendering so
   * `aria-activedescendant` never names a row of the list before: a panel that
   * opens, or a list that changes (by its rows' ids and disabled states),
   * starts on its first row that can be taken. A highlight on a disabled row
   * never stays.
   */
  const entryKey = (entry: Entry) => (entry.kind === 'item' ? `i:${entry.item.id}` : `s:${entry.suggestion.id}`);
  const signature = entries.map((entry, at) => `${entryKey(entry)}${isDisabled(at) ? '!' : ''}`).join('|');
  const [seen, setSeen] = useState({ shown, signature });
  if (seen.shown !== shown || seen.signature !== signature || (listbox.active >= 0 && isDisabled(listbox.active))) {
    setSeen({ shown, signature });
    listbox.setActive(optionKeys.opening(0));
  }

  /*
   * A PROPOSAL TAKES FOCUS when it arrives, on its first control (the card
   * itself where it has none), and gives it back to the field when it goes
   * while holding it, so focus is never dropped on the page body.
   */
  const hadProposal = useRef(hasProposal && shown);
  useEffect(() => {
    const before = hadProposal.current;
    hadProposal.current = hasProposal && shown;
    if (hasProposal && shown && !before) {
      const box = proposalBox.current;
      if (!box) return;
      const first = box.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? box).focus();
    } else if (before && !(hasProposal && shown)) {
      const now = document.activeElement;
      if (now === null || now === document.body) field.current?.focus();
    }
  }, [hasProposal, shown]);

  const apple = useMemo(() => isApplePlatform(), []);
  const firstShortcut = shortcut?.[0];
  useShortcut({
    keys: shortcut ?? [],
    enabled: shortcut !== undefined && shortcut.length > 0,
    onKey: () => {
      field.current?.focus();
      if (!disabled) onOpenChange(true);
    },
  });

  function onFieldKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (isComposing(event)) return;
    if (disabled) return;
    if (!shown) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        onOpenChange(true);
        return;
      }
      // The second Escape: the panel is already closed, so it clears the field.
      if (event.key === 'Escape' && value !== '') {
        event.preventDefault();
        onValueChange('');
      }
      return;
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !event.altKey && !event.metaKey && !event.ctrlKey) {
      if (optionKeys.onKeyDown(event)) return;
    }
    listbox.onKeyDown(event);
  }

  function onProposalKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape' || isComposing(event) || event.defaultPrevented) return;
    // Prevented, so the layer stack does not take it as closing the panel.
    event.preventDefault();
    field.current?.focus();
  }

  // Focus moving to something else on the page closes the panel. Focus going
  // nowhere (the window losing it) does not: a press outside is the layer's.
  function onRootBlur(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget;
    if (shown && next instanceof Node && !event.currentTarget.contains(next)) close();
  }

  // A press on the panel's own ground keeps focus where it is, so the panel
  // does not close under the press; the proposal's controls take theirs.
  function onPanelMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (proposalBox.current?.contains(event.target as Node)) return;
    event.preventDefault();
  }

  const active = listbox.active;
  const reasonId = `${id}-reason`;
  const heldId = `${id}-held`;
  const proposalId = `${id}-proposal`;
  const panelId = `${id}-panel`;
  const showHint = firstShortcut !== undefined && !shown && value === '' && !disabled;
  let index = -1;

  const optionProps = (at: number, isOff: boolean) => ({
    id: listbox.optionId(at),
    role: 'option' as const,
    'aria-selected': at === active,
    'aria-disabled': isOff || undefined,
    onMouseDown: (event: MouseEvent<HTMLElement>) => event.preventDefault(),
    onMouseEnter: () => {
      if (!isOff) listbox.setActive(at);
    },
    onClick: () => take(at),
  });

  return (
    <div
      ref={listbox.anchorRef}
      className={cx('crewlet-ask-dock', shown && 'is-open', disabled && 'is-disabled', className)}
      onBlur={onRootBlur}
    >
      <div className="crewlet-ask-dock__bar">
        <span className="crewlet-ask-dock__glyph" aria-hidden="true">
          {icon ?? <SquareTerminalGlyph size="md" />}
        </span>
        <Input
          ref={field}
          appearance="command"
          containerClassName="crewlet-ask-dock__field"
          value={value}
          onChange={(event) => {
            if (disabled) return;
            onValueChange(event.target.value);
            if (!open) onOpenChange(true);
          }}
          onFocus={() => {
            if (!disabled && !open) onOpenChange(true);
          }}
          onKeyDown={onFieldKeyDown}
          placeholder={disabled ? (disabledReason ?? placeholder) : placeholder}
          readOnly={disabled}
          role="combobox"
          aria-label={label}
          aria-disabled={disabled || undefined}
          aria-describedby={disabled && disabledReason ? reasonId : held !== undefined && !disabled ? heldId : undefined}
          aria-expanded={shown}
          aria-controls={!shown ? undefined : hasProposal ? proposalId : entries.length > 0 ? listbox.listId : panelId}
          // A proposal holds controls, not options: the popup it names is a dialog-like region.
          aria-haspopup={shown && hasProposal ? 'dialog' : undefined}
          aria-autocomplete="list"
          aria-activedescendant={shown && !hasProposal && active >= 0 ? listbox.optionId(active) : undefined}
          aria-keyshortcuts={
            shortcut && shortcut.length > 0 ? shortcut.map((entry) => ariaKeyshortcuts(shortcutKeys(entry), apple)).join(' ') : undefined
          }
          autoComplete="off"
          spellCheck={false}
          trailing={
            showHint ? <Kbd subtle aria-hidden keys={shortcutKeys(firstShortcut)} apple={apple} className="crewlet-ask-dock__hint" /> : undefined
          }
        />
        {disabled && disabledReason ? (
          <VisuallyHidden id={reasonId}>{disabledReason}</VisuallyHidden>
        ) : null}
        {/* Read with the field whether or not the panel is open; the panel draws it. */}
        {held !== undefined && !disabled ? <VisuallyHidden id={heldId}>{held.reason}</VisuallyHidden> : null}
        {shown ? (
          <IconButton
            className="crewlet-ask-dock__close"
            label={closeLabel}
            icon={<XGlyph size="sm" />}
            size="sm"
            variant="ghost"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              close();
              field.current?.focus();
            }}
          />
        ) : null}
      </div>
      {shown ? (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- keeps focus in the field on a press on the panel's ground
        <div className="crewlet-ask-dock__panel" id={panelId} ref={listbox.listRef} onMouseDown={onPanelMouseDown}>
          {hasProposal ? (
            // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape inside the card returns to the field
            <div
              ref={proposalBox}
              id={proposalId}
              className="crewlet-ask-dock__proposal"
              role="region"
              aria-label={proposalLabel}
              tabIndex={-1}
              onKeyDown={onProposalKeyDown}
            >
              {proposal}
            </div>
          ) : (
            <>
              {/* Outside the listbox: a sentence is not an option. The field reads it, so it is hidden here. */}
              {showHeld ? (
                <p className="crewlet-ask-dock__held" aria-hidden="true">
                  {held.reason}
                </p>
              ) : null}
              {/* Outside the listbox, before the chips: a sentence is not an option. */}
              {showEmpty ? <p className="crewlet-listbox__empty crewlet-ask-dock__empty">{emptyLabel}</p> : null}
              {entries.length > 0 ? (
                <div className="crewlet-ask-dock__list" id={listbox.listId} role="listbox" aria-label={resultsLabel}>
                  {shownSections.map((section) => (
                    <div key={section.id} role="group" aria-labelledby={`${id}-section-${section.id}`} className="crewlet-ask-dock__section">
                      <div className="crewlet-listbox__heading" id={`${id}-section-${section.id}`} role="presentation">
                        {section.label}
                      </div>
                      {section.items.map((item) => {
                        index += 1;
                        const at = index;
                        return (
                          // Reached by the arrows and the pointer, never by Tab: focus stays in the field.
                          <div
                            key={item.id}
                            className="crewlet-listbox__option crewlet-ask-dock__row"
                            {...optionProps(at, isOff(item))}
                            aria-describedby={held !== undefined && item.held === true ? heldId : undefined}
                          >
                            {item.tile !== undefined ? (
                              <span className="crewlet-ask-dock__tile" aria-hidden="true">
                                {item.tile}
                              </span>
                            ) : null}
                            <span className="crewlet-ask-dock__text">
                              <span className="crewlet-ask-dock__title">{item.title}</span>
                              {item.line !== undefined ? (
                                <>
                                  {' '}
                                  <span className="crewlet-ask-dock__line">{item.line}</span>
                                </>
                              ) : null}
                            </span>
                            {item.kind !== undefined ? (
                              <>
                                {' '}
                                <span className="crewlet-ask-dock__kind">{item.kind}</span>
                              </>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                  {suggestions.length > 0 ? (
                    <div role="group" aria-labelledby={`${id}-suggestions`} className="crewlet-ask-dock__section">
                      <div className="crewlet-listbox__heading" id={`${id}-suggestions`} role="presentation">
                        {suggestionsLabel}
                      </div>
                      <div className="crewlet-ask-dock__chips" role="presentation">
                        {suggestions.map((suggestion) => {
                          index += 1;
                          const at = index;
                          return (
                            <div key={suggestion.id} className="crewlet-ask-dock__chip" {...optionProps(at, false)}>
                              {suggestion.label}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
