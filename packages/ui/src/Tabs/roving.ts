import { useRef, useState, type KeyboardEvent } from 'react';

/**
 * Which item in a row holds its ONE TAB STOP.
 *
 * The selected one, unless it is disabled: a browser refuses a disabled
 * button focus, so a row whose chosen option is disabled (a tab for a section
 * a plan does not include, a lens with nothing to draw) had its only stop on
 * an element Tab skips, and the keyboard could not enter the row at all. It
 * falls back to the first option that can take focus, and to none where every
 * option is disabled, which is a row with nothing to reach.
 *
 * `selected` is where the stop BELONGS rather than what is chosen: under
 * manual activation that is where focus last was, which is not the chosen
 * option (see [RovingOptions.followFocus]).
 */
export function tabStop(items: readonly { disabled?: boolean | undefined }[], selected: number): number {
  if (selected >= 0 && !items[selected]?.disabled) return selected;
  return items.findIndex((item) => !item.disabled);
}

/**
 * Whether a button can take focus from an arrow key. A DISABLED one cannot,
 * and neither can an INERT one: a tab folded out of its row into a "More" menu
 * stays in the document to be measured, inert, and a move that landed on it
 * would drop focus on the page body.
 */
function reachable(el: HTMLButtonElement | null | undefined): el is HTMLButtonElement {
  return Boolean(el) && !el!.disabled && !el!.hasAttribute('inert');
}

/**
 * How a row places its ONE TAB STOP while focus moves inside it.
 */
export interface RovingOptions {
  /**
   * Whether the stop FOLLOWS FOCUS rather than staying on the selection.
   *
   * Off by default, which is the only honest answer for a row that SELECTS AS
   * FOCUS MOVES: there the two are the same element, so the stop needs no
   * state of its own and an arrow key costs the render it was going to cost
   * anyway.
   *
   * On is what a row whose arrows do NOT select has to have. With the stop
   * left on the selection, a reader who arrows three options along without
   * committing, Tabs out of the row and Tabs back is dropped on the option
   * they started from rather than the one they left, and every move they made
   * is gone with nothing said about it. It is half of manual activation, not
   * a refinement of it.
   */
  followFocus?: boolean | undefined;
  /**
   * How many options a row of a GRID holds, for options laid out in rows and
   * columns (a picker of tiles): Up and Down then move a whole row, to the
   * option above or below, and stop at the grid's edge rather than wrap into
   * another column. Left and Right still walk the options in reading order.
   * Unset, the options are one line.
   */
  columns?: number | undefined;
  /**
   * Each option's identity, for a row whose options come and go while the
   * reader is in it (a closable tab row). With it, where focus landed is
   * remembered BY KEY: a tab arriving ahead of the focused one, or one closing
   * ahead of it, shifts every index after it, and a stop kept by index then
   * sat on a neighbour while focus stayed put. Unset, it is kept by index.
   */
  keys?: readonly string[] | undefined;
}

/**
 * Bring an option that took focus WHOLLY into its row's own visible range.
 *
 * A pill or underline row scrolls (Tabs.css), and a browser's own answer to
 * `focus()` is to scroll an element that is out of view: one that is PARTLY
 * in view is left where it is, cut at the row's edge with its ring. So the
 * fourth tab of six in a narrow place took focus half shown, its name and
 * the far side of its ring past the edge.
 *
 * It moves the row's own scrollLeft, as `reveal` in Tabs.tsx does for the
 * chosen tab and for its reason: `scrollIntoView` walks every scrolling
 * ancestor and would pull the page sideways. A row that does not scroll has
 * nothing outside its range, and nothing moves.
 */
export function revealInRow(option: HTMLElement | null | undefined): void {
  const row = option?.closest<HTMLElement>('.crewlet-tabs');
  if (!option || !row) return;
  const range = row.getBoundingClientRect();
  const left = range.left + row.clientLeft;
  const right = left + row.clientWidth;
  const box = option.getBoundingClientRect();
  if (box.left < left) row.scrollLeft -= left - box.left;
  else if (box.right > right) row.scrollLeft += box.right - right;
}

/**
 * Roving focus over a row of buttons: ONE TAB STOP for the row, the arrows to
 * move inside it.
 *
 * WHY ONE STOP. A row of eight lenses is one control, not eight: Tab should
 * pass it, not walk it. That is the ARIA pattern for a tablist, a radio group
 * and a toolbar alike, and it is what makes the arrows mean anything.
 *
 * `select` is called on a move only where the row SELECTS AS FOCUS MOVES (a
 * radio group, whose choice is a setting). A tab row leaves selection to
 * Enter and Space, which a real button already turns into its own click: a
 * tab is a section that pushes a history entry, and a row that selected on
 * every arrow press left one entry per keystroke for Back to walk through.
 *
 * THE TWO ARGUMENTS GO TOGETHER. A caller that passes no `select` is a row
 * under manual activation and wants `followFocus`, because the stop and the
 * selection have come apart; a caller that passes one wants neither.
 *
 * A DISABLED OR INERT BUTTON IS STEPPED OVER rather than focused: a browser
 * refuses it focus, so a move that lands on one drops focus on the page body
 * and the next arrow press does nothing at all.
 */
export function useRoving(
  count: number,
  select: ((index: number) => void) | null,
  { followFocus = false, columns, keys }: RovingOptions = {},
) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  /*
   * Where focus last WAS in the row, kept after it leaves: the stop a reader
   * Tabs back onto is the one they Tabbed away from. Written only under
   * `followFocus`, so a row that selects as it moves is rendered exactly as
   * often as it was before this existed. With `keys`, the option's key is
   * kept as well, and it wins over the index.
   */
  const [landed, setLanded] = useState<{ index: number; key: string | undefined } | null>(null);
  const landedAt = landed === null ? null : keys && landed.key !== undefined ? keys.indexOf(landed.key) : landed.index;

  /** The next button that can take focus, walking `by` from `from`. */
  function step(from: number, by: 1 | -1): number | null {
    for (let i = 0; i < count; i += 1) {
      const at = (((from + by * i) % count) + count) % count;
      if (reachable(buttons.current[at])) return at;
    }
    return null;
  }

  /** The option a whole row above or below, or null past the grid's edge or onto one that cannot take focus. */
  function rowStep(at: number, by: 1 | -1, across: number): number | null {
    const target = at + by * across;
    if (target < 0 || target >= count) return null;
    return reachable(buttons.current[target]) ? target : null;
  }

  function moveTo(key: string, at: number, vertical: boolean): number | null {
    if (count === 0) return null;
    if (columns !== undefined && (key === 'ArrowDown' || key === 'ArrowUp')) {
      return rowStep(at, key === 'ArrowDown' ? 1 : -1, columns);
    }
    switch (key) {
      case 'ArrowRight':
        return step(at + 1, 1);
      case 'ArrowLeft':
        return step(at - 1, -1);
      case 'ArrowDown':
        return vertical ? step(at + 1, 1) : null;
      case 'ArrowUp':
        return vertical ? step(at - 1, -1) : null;
      case 'Home':
        return step(0, 1);
      case 'End':
        return step(count - 1, -1);
      default:
        return null;
    }
  }

  /**
   * Focus landed on an index by something OTHER than a move: a pointer press,
   * a Tab into the row, a caller focusing an option itself. The stop follows
   * that too, or a click and an arrow key would leave the row disagreeing
   * with itself about where the reader is.
   */
  const onFocusAt = (index: number) => {
    revealInRow(buttons.current[index]);
    if (followFocus) setLanded({ index, key: keys?.[index] });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, vertical: boolean) => {
    const at = buttons.current.findIndex((button) => button === document.activeElement);
    if (at < 0) return;
    const next = moveTo(event.key, at, vertical);
    if (next === null) return;
    event.preventDefault();
    buttons.current[next]?.focus();
    // Said here as well as on the button's own focus event, because that is a
    // browser's answer to `focus()` rather than a promise of this module's.
    onFocusAt(next);
    select?.(next);
  };

  /** Forgets where focus landed, so the stop goes back to the chosen option. */
  const reset = () => setLanded(null);

  return {
    buttons,
    onKeyDown,
    onFocusAt,
    reset,
    /*
     * Where the stop belongs, or null for "on the caller's selection, as
     * ever". Bounded by the CURRENT count, because a row whose options
     * changed under a remembered index would otherwise put its only stop past
     * its own end, where Tab finds nothing at all. Null too when the option
     * it was kept by key for has gone.
     */
    focused: followFocus && landedAt !== null && landedAt >= 0 && landedAt < count ? landedAt : null,
  };
}
