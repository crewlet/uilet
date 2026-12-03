import React, {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { ChevronDownGlyph, XGlyph } from '@crewlethq/icons/glyphs';
import { Count } from '../Count/index.js';
import { Menu, type MenuItem } from '../Menu/index.js';
import { Spinner } from '../Spinner/index.js';
import { StatusDot } from '../StatusDot/index.js';
import { VisuallyHidden } from '../VisuallyHidden/index.js';
import { HIT_AREA_CLASS } from '../HitArea/hitArea.js';
import { cx } from '../utils/cx.js';
import { titleWhenCut } from '../utils/titleIfCut.js';
import { useFold } from './fold.js';
import { tabStop, useRoving } from './roving.js';

/**
 * How the row is drawn. `pill` is a segmented well with a raised chip for the
 * one that is on; `underline` is a strip with a sliding bar, for a screen's
 * sections; `chip` is a row of quiet chips with no well, the one that is on
 * outlined in the accent, for the lenses beside an object's name in a bar.
 */
export type TabsVariant = 'pill' | 'underline' | 'chip';

export type TabsSize = 'sm' | 'md';

/**
 * `chat` sets an underline row in a chat pane's register: labels at the 13px step in the
 * bold weight on a 36px row. It changes the underline variant only.
 */
export type TabsDensity = 'default' | 'chat';

/**
 * What a row does with tabs it has no room for. `scroll` scrolls the row with
 * its bar hidden; `menu` draws the tabs that fit and folds the rest into a
 * "More" menu at the row's end.
 */
export type TabsOverflow = 'scroll' | 'menu';

export interface TabsItem {
  /** Stable identity: the value reported, and half of the tab's id. */
  value: string;
  /** Visible label text or node. */
  label: ReactNode;
  /** A glyph drawn before the label. A component, not a name. */
  icon?: ReactNode;
  /**
   * How many things are behind this tab. Drawn as a Count beside the label,
   * as it is given: a string is a figure the caller has already formatted
   * ("1.2k", "50+").
   */
  count?: number | string | null;
  /**
   * What the reader should know behind this tab, drawn after the label:
   * problems as a danger count; a warning, an unsaved change or a pass as a
   * 6px dot. A danger count replaces the tab's count while it is set, since
   * two figures side by side read as one; a dot sits after the count, since
   * how many things are behind a tab and whether one needs the reader are two
   * facts ("Agents 5" with a warning). `label` is what a screen reader hears.
   */
  marker?: TabsMarker | undefined;
  /**
   * What is happening behind the tab right now, IN WORDS ("running now"):
   * drawn as a pulsing dot in place of the icon and read after the label. The
   * words rather than a flag, so a tab cannot be marked without saying what
   * the mark means; folded into "More", they are the item's second line.
   */
  live?: string | undefined;
  /**
   * Work under way behind the tab, such as a page that is loading: drawn as
   * the kit's spinner in place of the icon, and read after the label as the
   * row's `loadingLabel`, because the ring itself has no words.
   */
  loading?: boolean | undefined;
  /**
   * Whether the tab can be closed, in a row given `onClose`, where every tab
   * can be by default. `false` keeps a tab that has to stay, such as a pinned
   * one: it draws no close button and Delete leaves it alone.
   */
  closable?: boolean | undefined;
  /**
   * How the tab reads folded into "More", and the title its close button is
   * named by, where `label` is a node (a label drawn with a lock, say). A
   * string `label` is used as it is.
   */
  menuLabel?: string | undefined;
  disabled?: boolean;
  /** Any extra props the consumer's renderItem needs to read. */
  [key: string]: unknown;
}

/**
 * A tab's marker. ONE PER TAB, the most urgent (`TABS_MARKER_TONES`), so a
 * row of tabs reads as "where is something wrong" first.
 */
export type TabsMarker =
  | { tone: 'danger'; count: number; label: string }
  | { tone: 'warning' | 'changed' | 'success'; label: string };

/** The marker tones, most urgent first: a tab with several facts shows the first that applies. */
export const TABS_MARKER_TONES = ['danger', 'warning', 'changed', 'success'] as const satisfies readonly TabsMarker['tone'][];

export interface TabsRenderItemProps {
  item: TabsItem;
  /**
   * Base and state-modifier class for the tab. Apply it to the element you
   * render so the variant chrome stays consistent. In router mode the
   * consumer appends its own active modifier, because the URL is the source
   * of truth and the slider is measured from whichever child carries it.
   */
  className: string;
  /** True when `value === item.value`. */
  isActive: boolean;
  /** Calls onValueChange?.(item.value) when invoked. */
  onSelect: () => void;
  /** Pre-rendered icon, label and count nodes for the tab body. */
  children: ReactNode;
  /** Folded into "More" (overflow `menu`): drawn there, and kept here only to be measured. */
  folded: boolean;
  /**
   * SPREAD THESE on the element you render. A folded link stays in the row to
   * be measured, and these take it out of reach of the pointer, the keyboard
   * and a screen reader, which meet it in the menu instead. Empty while it is
   * drawn.
   */
  foldProps: TabsFoldProps;
}

/** What takes a folded item out of reach. See [TabsRenderItemProps.foldProps]. */
export interface TabsFoldProps {
  'aria-hidden'?: true;
  inert?: true;
}

const FOLDED: TabsFoldProps = { 'aria-hidden': true, inert: true };
const SHOWN: TabsFoldProps = {};

export interface TabsProps {
  items: TabsItem[];
  variant?: TabsVariant;
  size?: TabsSize;
  /** The underline row's register: `chat` for the tabs of a chat pane. */
  density?: TabsDensity | undefined;
  /** Names the row. A tab row with no name is announced as "tab list" alone. */
  ariaLabel?: string;
  /**
   * On the outermost element: the row; with overflow `menu` on a tab list, the
   * box holding the row and "More"; with `actions`, the bar holding both.
   */
  className?: string;
  /** Currently active item value. */
  value?: string;
  /** Fires when a tab is chosen. */
  onValueChange?: (value: string) => void;
  /**
   * The id of the [TabPanel] this row controls. With it every tab carries a
   * stable id and `aria-controls`, which is what lets a screen reader move
   * from a tab to the section it opens.
   */
  panelId?: string;
  /**
   * Render each item yourself, for a row of ROUTER LINKS. The root becomes a
   * `nav` and nothing carries a tab role: a link that navigates is not a tab,
   * and a screen reader told otherwise looks for a panel that never arrives.
   */
  renderItem?: (props: TabsRenderItemProps) => ReactNode;
  /**
   * Drawn inside the row after the last item, ROUTER MODE ONLY: the menu a
   * navigation row folds its overflow into ("More"), or a note about every
   * section. It is part of the navigation landmark, so a screen reader meets
   * it with the links it continues. A tab list holds tabs alone, so a row
   * without `renderItem` ignores it.
   */
  trailing?: ReactNode;
  /**
   * Controls at the row's far end that act on the screen the tabs belong to,
   * such as "Check now" or "New", in EITHER MODE.
   *
   * BESIDE THE ROW, NEVER IN IT. A tab list holds tabs alone, so the actions
   * are the row's next sibling in one bar, and a screen reader meets the tab
   * list and then the buttons, as the keyboard does: one stop for the tabs,
   * then each action. In router mode they stand outside the navigation
   * landmark for the same reason: an action is not a place.
   *
   * THE TABS GIVE WAY FIRST. The actions keep their own width at every size;
   * the row takes what is left, and scrolls or folds into "More" inside it,
   * so its slider and its fold are measured in that room.
   */
  actions?: ReactNode;
  /**
   * What the row does with tabs it has no room for. `scroll` (the default)
   * scrolls it. `menu` draws the tabs that FIT, in order, and folds the rest
   * into a "More" menu at its end, each entry with its figure; the tab the
   * reader is on is always drawn, taking the last place that fits. The widths
   * are measured, not guessed, and measured again whenever anything in the
   * row changes size. Choosing an entry calls `onValueChange`, in router mode
   * too, where it is the consumer's navigation.
   */
  overflow?: TabsOverflow | undefined;
  /** The "More" trigger's words. */
  moreLabel?: string | undefined;
  /** The menu's accessible name. Defaults to "More of" the row's `ariaLabel`. */
  moreMenuLabel?: string | undefined;
  /**
   * A sentence about every tab, at the row's far end, overflow `menu` only.
   * It GIVES WAY TO THE TABS: drawn only where every tab fits beside it, and
   * gone before a single tab folds, because a tab is a place and the note is
   * not.
   */
  note?: ReactNode;
  /**
   * Makes the tabs CLOSABLE, in a tab list (a row without `renderItem`): each
   * tab draws a close button at its end, named "Close" and its title (see
   * `closeLabel`), and Delete or Backspace on a focused tab and a middle click
   * close it too. A tab folded into "More" is closed from its row there.
   *
   * THE CALLER OWNS THE TABS AND THE SELECTION. The row asks; it removes
   * nothing itself. `next` is the tab to select when the closed one was the
   * selected one: the next tab that can be chosen, else the one before it, or
   * undefined when none is left. Remove the item, and select `next` if the
   * closed tab was selected; a caller that confirms first, or keeps the tab,
   * simply does not remove it.
   *
   * FOCUS FOLLOWS THE SAME RULE. When the tab or its close button held focus,
   * focus moves to `next` once the tab is gone. When the last tab closes there
   * is nothing in the row to hold it, and the caller moves it somewhere that
   * continues the reader's work.
   */
  onClose?: ((value: string, next: string | undefined) => void) | undefined;
  /** The close button's name for a tab, from its title. Defaults to "Close" and the title. */
  closeLabel?: ((title: string) => string) | undefined;
  /** What a `loading` tab is read as after its label. Defaults to "loading". */
  loadingLabel?: string | undefined;
  /**
   * The row's root element, for a consumer that measures the row: which of
   * its items fit, and what folds into its trailing menu.
   */
  ref?: Ref<HTMLElement> | undefined;
}

/** A tab's title in words: its menu label, a string label as it is, else its value. */
function titleOf(item: TabsItem): string {
  return item.menuLabel ?? (typeof item.label === 'string' ? item.label : item.value);
}

const closeLabelOf = (title: string) => `Close ${title}`;

/**
 * The tab that takes over when one closes: the next one that can be chosen,
 * else the one before it, which is the rule the WAI-ARIA tabs pattern gives
 * for deleting a tab. Undefined when no other tab can be.
 */
function tabAfterClose(items: readonly TabsItem[], value: string): string | undefined {
  const at = items.findIndex((item) => item.value === value);
  if (at < 0) return undefined;
  for (let i = at + 1; i < items.length; i++) if (!items[i]!.disabled) return items[i]!.value;
  for (let i = at - 1; i >= 0; i--) if (!items[i]!.disabled) return items[i]!.value;
  return undefined;
}

/** A close the row asked for while focus was on what it removes, kept until the tab is gone. */
interface PendingFocus {
  closed: string;
  /** The tab focus moves to; undefined from "More", where focus stays on the trigger while it lasts. */
  next: string | undefined;
  fromMenu: boolean;
}

/** A tab's figure, as a menu entry's hint: a number in the reader's own grouping, a string as given. */
function figureOf(count: TabsItem['count']): string | undefined {
  if (count === null || count === undefined || count === '') return undefined;
  return typeof count === 'number' ? count.toLocaleString() : count;
}

/**
 * The id of the tab that labels a tab panel, so a panel and the row that
 * controls it agree on it without passing ids between them.
 */
export function tabId(panelId: string, value: string): string {
  return `${panelId}-tab-${value}`;
}

/**
 * Bring the active tab into the row's OWN visible range.
 *
 * The underline row scrolls, so a screen whose current section is the eighth
 * of ten opened with that tab and its bar past the end of the row and nothing
 * on screen saying the row went further.
 *
 * It moves the row's own scrollLeft rather than calling `scrollIntoView`,
 * which walks every scrolling ancestor and would pull the page sideways under
 * a reader who is looking at something else. And it moves only when the tab
 * is actually outside, so a reader who has scrolled the row themselves is not
 * dragged back on the next render.
 */
function reveal(nav: HTMLElement) {
  const active = nav.querySelector<HTMLElement>('.crewlet-tabs__tab.is-active');
  if (!active) return;
  const row = nav.getBoundingClientRect();
  const tab = active.getBoundingClientRect();
  if (tab.left < row.left) nav.scrollLeft -= row.left - tab.left;
  else if (tab.right > row.right) nav.scrollLeft += tab.right - row.right;
}

/**
 * The in-page sections a screen owns, as the ARIA tabs pattern with MANUAL
 * activation.
 *
 * WHAT CHANGED. Every tab was a tab stop and no arrow key did anything, so a
 * keyboard user walked an eight-tab row with eight presses of Tab and a
 * screen reader was told a list of eight independent buttons. It is one stop
 * now: the arrows, Home and End move focus along the row and Enter or Space
 * selects, which a real button already turns into its own click.
 *
 * SELECTION DOES NOT FOLLOW FOCUS. A tab is a section, and in this product a
 * section pushes a history entry: a row that selected on every arrow press
 * left one entry per keystroke for Back to walk through.
 *
 * AND NO `aria-current`. A tab says which one is chosen with
 * `aria-selected`; `aria-current="page"` on top of it told a screen reader
 * the tab was the page the reader was on, which is what a navigation link
 * says. In router mode that IS what the items are, so the root becomes a
 * `nav`, the tab roles go, and the consumer's own link carries the state.
 */
export function Tabs({
  items,
  variant = 'pill',
  size = 'md',
  density = 'default',
  ariaLabel,
  className = '',
  value,
  onValueChange,
  panelId,
  renderItem,
  trailing,
  actions,
  overflow = 'scroll',
  moreLabel = 'More',
  moreMenuLabel,
  note,
  onClose,
  closeLabel = closeLabelOf,
  loadingLabel = 'loading',
  ref,
}: TabsProps) {
  const navRef = useRef<HTMLDivElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const folding = overflow === 'menu';
  // A tab list holds tabs alone, so "More" stands beside it in a box of its
  // own; a row of links holds its menu itself.
  const boxed = folding && !renderItem;
  // Actions stand beside the row in a bar, which then carries `className`.
  const barred = actions !== undefined && actions !== null && actions !== false;
  // Closing is a tab list's: a row of links is a set of places, not of tabs.
  const closing = onClose !== undefined && !renderItem;
  const canClose = (item: TabsItem) => closing && item.closable !== false;
  useImperativeHandle(ref, () => (boxed ? boxRef.current : navRef.current) as HTMLElement, [boxed]);
  /*
   * A CLOSABLE ROW'S STOP FOLLOWS FOCUS. The close button a reader Tabs to is
   * the one of the tab they are on, so the stop has to be on that tab too:
   * left on the selection, Tab from a tab the arrows reached went to the
   * selected tab, or to its close button, rather than to the close button
   * beside the reader, and Shift+Tab from there came back somewhere else.
   */
  const { buttons, onKeyDown, onFocusAt, reset, focused } = useRoving(items.length, null, { followFocus: closing });
  const signature = items.map((item) => item.value).join('\n');
  // A selection or a set of tabs changed from outside puts the stop back on the selected tab.
  const stopKey = closing ? `${value ?? ''}\u0000${signature}` : '';
  const [seenStop, setSeenStop] = useState(stopKey);
  if (seenStop !== stopKey) {
    setSeenStop(stopKey);
    reset();
  }
  const fold = useFold(
    folding,
    boxed ? boxRef : navRef,
    navRef,
    items.map((item) => item.value),
    value,
    barred,
  );
  const isFolded = (item: TabsItem) => fold.folded.includes(item.value);
  const out = folding ? items.filter(isFolded) : [];
  /*
   * ONE TAB LEFT BESIDE "MORE": the selected tab, which the fold always draws,
   * however wide it is. A closable tab is a long title cut to a cap, which can
   * still be wider than a narrow row with "More" beside it, so that one tab
   * gives way, cutting its title further, rather than running past the row's
   * edge with its close button. Only then: a tab that can shrink at any other
   * time is measured at its shrunk width, and the fold would keep drawing
   * more of them.
   */
  const alone = closing && out.length > 0 && out.length === items.length - 1;

  /*
   * Slider-position effect. Runs only for the underline variant. It reads the
   * active tab's rectangle relative to the row and writes the two custom
   * properties the sliding bar is drawn from. The slider starts at width 0, so
   * it is invisible before the first measurement and needs no separate flag.
   *
   * Mutation observation is scoped to each tab NODE, not to the row with
   * `subtree: true`. Watching the row that way makes every attribute write on
   * the row itself, including this effect's own, re-fire the callback in a
   * chain with React's commit phase, which deadlocked the page tab in Chrome.
   * Per-tab observers see only the className changes that matter (a router
   * link toggling its active class) and never this effect's own writes.
   *
   * ResizeObserver is FEATURE-CHECKED. It is not in jsdom, so an unguarded
   * `new ResizeObserver` throws in every suite that renders a tab row, and it
   * is absent in older embedded browsers, where the throw takes the page.
   *
   * THE OFFSET IS MEASURED PAST THE SCROLL. The underline row is a scroller,
   * and the bar is drawn inside it, so it travels with the content: a
   * viewport difference alone is the content offset MINUS how far the row is
   * scrolled, and a bar placed at that and then carried by the scroll lands
   * two scroll lengths to the left of its own tab. Adding scrollLeft back
   * makes the property the content offset, which is the one number that does
   * not change as the row moves, so nothing has to listen for a scroll.
   */
  useLayoutEffect(() => {
    if (variant !== 'underline') return;
    const nav = navRef.current;
    if (!nav) return;

    const update = () => {
      const active = nav.querySelector<HTMLElement>('.crewlet-tabs__tab.is-active');
      if (!active) {
        nav.style.setProperty('--crewlet-tabs-slider-width', '0px');
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      const left = activeRect.left - navRect.left + nav.scrollLeft;
      nav.style.setProperty('--crewlet-tabs-slider-left', `${left}px`);
      nav.style.setProperty('--crewlet-tabs-slider-width', `${activeRect.width}px`);
    };

    update();
    reveal(nav);

    const mutation = new MutationObserver(update);
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    /*
     * THE TABS THEMSELVES, not only the row they sit in. `update` measures the
     * ACTIVE TAB's box, and neither watcher could see that box change: the
     * mutation observer is filtered to `class`, so it catches the active
     * toggle and not a label being rewritten, and the row's own border box is
     * pinned by `width: 100%` with the scrolling inside it — a tab growing
     * moves the row's scrollWidth and never its border box, so a resize
     * observer on the row alone never fires. That left the slider correct only
     * for the changes that arrive as a new `items` array, which the deps below
     * already cover, and wrong for every one that does not: a label loaded
     * late, a count appearing beside it, a font settling.
     */
    nav.querySelectorAll<HTMLElement>('.crewlet-tabs__tab').forEach((tab) => {
      mutation.observe(tab, { attributes: true, attributeFilter: ['class'] });
      resize?.observe(tab);
    });

    // The row's own width still matters: it decides where the tabs sit.
    resize?.observe(nav);

    return () => {
      mutation.disconnect();
      resize?.disconnect();
    };
    // `barred`: the row's box changes with the actions beside it, and an
    // environment without ResizeObserver hears of that from nothing else.
  }, [variant, value, items, barred]);

  /*
   * A PILL ROW SCROLLS WHEREVER IT STANDS, and a chip row inside a bar, so
   * there the current tab is brought into the row's view as an underline
   * row's is: a lens past the room the row has was otherwise chosen and never
   * shown.
   */
  useLayoutEffect(() => {
    if (variant === 'underline' || (variant === 'chip' && !barred)) return;
    const nav = navRef.current;
    if (nav) reveal(nav);
  }, [variant, value, items, barred]);

  const rootClass = cx(
    'crewlet-tabs',
    `crewlet-tabs--${variant}`,
    `crewlet-tabs--${size}`,
    density === 'chat' && 'crewlet-tabs--chat',
    folding && 'crewlet-tabs--fold',
    closing && 'crewlet-tabs--closable',
    alone && 'crewlet-tabs--alone',
    !boxed && !barred && className,
  );
  const selected = tabStop(
    items.map((item) => ({ disabled: item.disabled || isFolded(item) })),
    focused ??
      Math.max(
        0,
        items.findIndex((item) => item.value === value),
      ),
  );

  /*
   * FOCUS AFTER A CLOSE. Removing the focused tab, or the close button a
   * reader pressed, drops focus on the page body, so the row puts it on the
   * tab that took over. It waits for the tab to be gone, because the caller
   * owns the items, and it moves focus only while focus is lost or still in
   * the row: a reader who has moved on is left where they are.
   *
   * From "More", focus has gone back to its trigger, which keeps it while
   * anything is still folded; once nothing is, the trigger leaves the row and
   * focus goes to the row's stop instead.
   */
  const pending = useRef<PendingFocus | null>(null);
  const stop = useRef(selected);
  stop.current = selected;
  const foldKey = fold.folded.join('\n');
  const nothingFolded = out.length === 0;
  useLayoutEffect(() => {
    const want = pending.current;
    if (!want) return;
    const values = signature === '' ? [] : signature.split('\n');
    if (values.includes(want.closed)) {
      pending.current = null;
      return;
    }
    const host = (boxed ? boxRef : navRef).current;
    const free = () => {
      const active = document.activeElement;
      return active === null || active === document.body || (host !== null && host.contains(active));
    };
    const target = want.fromMenu ? (nothingFolded ? stop.current : -1) : want.next === undefined ? -1 : values.indexOf(want.next);
    const land = (at: number) => {
      const button = at < 0 ? null : buttons.current[at];
      if (!button || button.disabled || button.hasAttribute('inert')) return false;
      button.focus();
      return true;
    };
    if (target < 0 || !free()) {
      pending.current = null;
      return;
    }
    if (land(target)) {
      pending.current = null;
      return;
    }
    /*
     * FOLDED, FOR NOW. The tab that took over is often the one the fold is
     * about to draw (the selected tab always is), and that measure lands a
     * render later, when this runs again. A frame is as long as it waits: then
     * focus goes to the row's stop rather than nowhere.
     */
    const frame = requestAnimationFrame(() => {
      if (pending.current !== want) return;
      pending.current = null;
      if (free() && !land(target)) land(stop.current);
    });
    return () => cancelAnimationFrame(frame);
  }, [signature, foldKey, nothingFolded, boxed, buttons]);

  /** Asks the caller to close a tab, and remembers where focus goes if it does. A disabled tab is not closed. */
  const requestClose = (item: TabsItem, from: 'row' | 'menu') => {
    if (!canClose(item) || item.disabled || !onClose) return;
    const next = tabAfterClose(items, item.value);
    const active = document.activeElement;
    const owned =
      active !== null &&
      (active === buttons.current[items.indexOf(item)] ||
        (active instanceof HTMLElement && active.dataset['tabsClose'] === item.value));
    pending.current = from === 'menu' || owned ? { closed: item.value, next, fromMenu: from === 'menu' } : null;
    onClose(item.value, next);
  };

  /*
   * DELETE CLOSES THE FOCUSED TAB, as the WAI-ARIA tabs pattern gives for a
   * tab list that allows deletion, and so does BACKSPACE: the key a Mac
   * keyboard labels "delete" sends Backspace, and a reader pressing the key
   * named in the pattern should not need a second key to reach it. A chord is
   * left alone, since it is somebody else's shortcut.
   */
  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, item: TabsItem) => {
    const chord = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
    if (canClose(item) && !chord && (event.key === 'Delete' || event.key === 'Backspace')) {
      event.preventDefault();
      requestClose(item, 'row');
      return;
    }
    onKeyDown(event, false);
  };

  const rows = items.map((item, index) => {
    const isActive = value !== undefined && value === item.value;
    const folded = isFolded(item);
    const closable = canClose(item);
    const tabClassName = cx(
      'crewlet-tabs__tab',
      HIT_AREA_CLASS,
      closable && 'crewlet-tabs__tab--closable',
      isActive && 'is-active',
      item.disabled && 'is-disabled',
      folded && 'is-folded',
    );

    // A ring while the tab loads, the live dot while work runs behind it, else its own glyph.
    const icon = item.loading ? <Spinner /> : item.live ? <StatusDot tone="info" pulse /> : item.icon;
    const children = (
      <>
        {icon ? <span className="crewlet-tabs__icon">{icon}</span> : null}
        {/* A closable row cuts a long title with an ellipsis: its whole words are on hover, and always in the name. */}
        <span className="crewlet-tabs__label" onMouseEnter={closing ? titleWhenCut : undefined}>
          {item.label}
          {item.loading ? <VisuallyHidden>{`, ${loadingLabel}`}</VisuallyHidden> : null}
          {item.live ? <VisuallyHidden>{`, ${item.live}`}</VisuallyHidden> : null}
        </span>
        {item.marker?.tone === 'danger' ? (
          <span className="crewlet-tabs__marker crewlet-tabs__marker--danger">
            <span aria-hidden="true">{item.marker.count}</span>
            <VisuallyHidden>{item.marker.label}</VisuallyHidden>
          </span>
        ) : (
          <>
            {item.count != null && item.count !== '' ? <Count value={item.count} /> : null}
            {item.marker ? (
              <span className={`crewlet-tabs__marker crewlet-tabs__marker--${item.marker.tone}`}>
                <VisuallyHidden>{item.marker.label}</VisuallyHidden>
              </span>
            ) : null}
          </>
        )}
      </>
    );

    const onSelect = () => {
      if (item.disabled) return;
      onValueChange?.(item.value);
    };

    if (renderItem) {
      return (
        <React.Fragment key={item.value}>
          {renderItem({
            item,
            className: tabClassName,
            isActive,
            onSelect,
            children,
            folded,
            foldProps: folded ? FOLDED : SHOWN,
          })}
        </React.Fragment>
      );
    }

    return (
      <button
        key={item.value}
        ref={(el) => {
          buttons.current[index] = el;
        }}
        type="button"
        role="tab"
        id={panelId ? tabId(panelId, item.value) : undefined}
        aria-selected={isActive}
        aria-controls={panelId}
        tabIndex={index === selected ? 0 : -1}
        disabled={item.disabled}
        className={tabClassName}
        {...(folded ? FOLDED : SHOWN)}
        // A closable row places each close button after its tab (see `closers`).
        style={closing ? { order: index * 2 } : undefined}
        onClick={onSelect}
        // On the TAB, not on the row: a key pressed on a tab is the tab's, and
        // a row that is not focusable has no business listening for one.
        onKeyDown={(event) => onTabKeyDown(event, item)}
        // However focus arrived (Tab into the row, a press on a tab half past
        // the edge), the tab is shown whole (see `revealInRow`), and in a
        // closable row the stop moves with it.
        onFocus={() => onFocusAt(index)}
        // A middle click closes a tab, as it does a browser's. The press
        // itself is held back so it does not start the page's autoscroll.
        onMouseDown={closable ? (event: MouseEvent) => event.button === 1 && event.preventDefault() : undefined}
        onAuxClick={
          closable
            ? (event: MouseEvent) => {
                if (event.button !== 1) return;
                event.preventDefault();
                requestClose(item, 'row');
              }
            : undefined
        }
      >
        {children}
      </button>
    );
  });

  /*
   * THE CLOSE BUTTONS ARE THE TAB LIST'S SIBLINGS, NEVER ITS CHILDREN. A tab
   * list owns tabs alone, and a tab's children are presentational: a button
   * inside a tab is announced as part of its name and reached by nothing,
   * and one beside a tab inside the list is a child the list may not own.
   * axe reports both. So the list draws no box of its own (`display:
   * contents`), its tabs are laid out in the row, and each close button
   * follows them in the document and is ORDERED after its own tab, over the
   * room the tab leaves at its end.
   *
   * ONE OF THEM IS A TAB STOP: the close button of the tab holding the row's
   * stop, so a reader Tabs from a tab to its close button, and on to the
   * row's actions. A folded tab has none here: "More" closes it.
   */
  const closers = closing
    ? items.map((item, index) =>
        canClose(item) && !isFolded(item) ? (
          <button
            key={item.value}
            type="button"
            className="crewlet-tabs__close"
            aria-label={closeLabel(titleOf(item))}
            data-tabs-close={item.value}
            tabIndex={index === selected ? 0 : -1}
            disabled={item.disabled}
            style={{ order: index * 2 + 1 }}
            onClick={() => requestClose(item, 'row')}
          >
            <XGlyph size="xs" aria-hidden="true" />
          </button>
        ) : null,
      )
    : null;

  /*
   * A NAV IN ROUTER MODE, a plain div otherwise. A tab list is not a
   * navigation landmark: a screen reader listing a page's landmarks was
   * offered every tab strip on it. A row of router links IS one.
   */
  /*
   * "MORE" AND THE NOTE ARE ALWAYS IN THE DOCUMENT while the row folds, so
   * their widths are known before they are needed; each is folded itself (out
   * of the flow, out of reach) while it has nothing to say or no room.
   */
  const more = folding ? (
    <span
      className={cx('crewlet-tabs__more', out.length === 0 && 'is-folded')}
      data-tabs-more=""
      {...(out.length === 0 ? FOLDED : SHOWN)}
    >
      <Menu
        label={moreMenuLabel ?? (ariaLabel ? `More of ${ariaLabel}` : moreLabel)}
        // THE CHEVRON SAYS IT OPENS: a bare "More" after a row of tabs read
        // as one more tab.
        trigger={moreLabel}
        trailingIcon={<ChevronDownGlyph size="xs" aria-hidden="true" />}
        triggerVariant="ghost"
        align="end"
        // NO GLYPHS but the live dot: a tab's glyph at the head of a menu row
        // sits where a menu draws its check. The name and its figure are the
        // row, and what is happening behind it is the second line.
        items={out.map(
          (item): MenuItem => ({
            key: item.value,
            label: titleOf(item),
            hint: figureOf(item.count),
            disabled: item.disabled,
            ...(item.live ? { icon: <StatusDot tone="info" pulse />, description: item.live } : {}),
            ...(item.loading ? { icon: <Spinner />, description: loadingLabel } : {}),
            ...(!item.live && !item.loading && item.marker ? { description: item.marker.label } : {}),
            ...(canClose(item) && !item.disabled
              ? {
                  trailingAction: {
                    label: closeLabel(titleOf(item)),
                    icon: <XGlyph size="xs" />,
                    onSelect: () => requestClose(item, 'menu'),
                  },
                }
              : {}),
            onSelect: () => onValueChange?.(item.value),
          }),
        )}
      />
    </span>
  ) : null;
  const noteNode =
    folding && note ? (
      <span
        className={cx('crewlet-tabs__note', !fold.note && 'is-folded')}
        data-tabs-note=""
        {...(fold.note ? {} : { 'aria-hidden': true })}
      >
        {note}
      </span>
    ) : null;

  /*
   * THE BAR: the row, then its actions, siblings in one flex line. The row
   * shrinks and the actions do not, so a tight bar scrolls or folds tabs
   * while every action stays drawn.
   *
   * THE WRAPPER IS ALWAYS THERE, so the row is never re-parented. Actions
   * often arrive after a fetch; a row that moved into a new element when they
   * did was a new node, which dropped the focused tab and left the slider and
   * the fold measuring the node that was gone. With no actions the wrapper is
   * `display: contents`, draws nothing and carries no class of the caller's:
   * `className` stays on the row as before.
   */
  const bar = (row: ReactNode) => (
    <div className={barred ? cx('crewlet-tabs-bar', `crewlet-tabs-bar--${variant}`, className) : 'crewlet-tabs-host'}>
      {row}
      {barred ? (
        <div className="crewlet-tabs__actions" data-tabs-actions="">
          {actions}
        </div>
      ) : null}
    </div>
  );

  if (renderItem) {
    return bar(
      <nav ref={navRef} className={rootClass} aria-label={ariaLabel}>
        {rows}
        {more}
        {noteNode}
        {folding && trailing ? (
          <span className="crewlet-tabs__trailing" data-tabs-trailing="">
            {trailing}
          </span>
        ) : (
          trailing
        )}
      </nav>,
    );
  }

  const list = closing ? (
    <div ref={navRef} className={rootClass}>
      <div className="crewlet-tabs__list" aria-label={ariaLabel} role="tablist">
        {rows}
      </div>
      {closers}
    </div>
  ) : (
    <div ref={navRef} className={rootClass} aria-label={ariaLabel} role="tablist">
      {rows}
    </div>
  );
  if (!boxed) return bar(list);
  return bar(
    <div
      ref={boxRef}
      className={cx('crewlet-tabs-fold', `crewlet-tabs-fold--${variant}`, !barred && className)}
    >
      {list}
      {more}
      {noteNode}
    </div>,
  );
}

export interface TabPanelProps {
  /** The same id the row was given as `panelId`. */
  id: string;
  /** The selected tab's value, which is what labels the panel. */
  value: string;
  children?: ReactNode;
  className?: string;
}

/**
 * The region a tab row controls, labelled by whichever tab is selected.
 *
 * It keeps the layout it sits in, so wrapping a screen's sections in one
 * changes nothing a reader can see and everything a screen reader hears.
 */
export function TabPanel({ id, value, children, className }: TabPanelProps) {
  return (
    <div
      role="tabpanel"
      id={id}
      aria-labelledby={tabId(id, value)}
      className={cx('crewlet-tab-panel', className)}
    >
      {children}
    </div>
  );
}
