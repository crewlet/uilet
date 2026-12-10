/**
 * A row of places drawn as towers: the switcher a top bar carries when the
 * places are few enough to see at once (companies, projects, workspaces).
 *
 * # What a tower says
 *
 * Its HEIGHT is the place's `value` against the largest in the set, in whole
 * floors, so a busy place stands taller than a quiet one and every tower keeps
 * at least one floor. Its LIT WINDOWS are `live`, the work running there now,
 * two to a floor; the only glow in the row is theirs, and it is lit once as a
 * window appears, never on a loop. A CAP on the roof says the place waits on
 * the reader (`attention`, the accent) or has stopped and needs them
 * (`attention: 'danger'`). A quiet place is drawn dim, a place on its way out
 * hatched, and the current one stands on a mark in the accent.
 *
 * # Words, never the drawing alone
 *
 * Each tower is a button, or a link with `href`, named by its label and its
 * state ("Northwind, 3 running, needs you"). The state is the item's own
 * `status` where the caller has words for it, and is otherwise said from
 * `labels`. A tooltip shows the same two lines to a pointer.
 *
 * # One stop for the row
 *
 * Tab reaches the row once, on the current place; the arrows walk it, Home
 * and End reach its ends, and Enter or Space takes a place. Moving does not
 * select: each place is a page, and a row that switched on every arrow press
 * would load one per keystroke.
 *
 * # The narrow form
 *
 * `layout="chips"` draws the same places as a strip of chips, each a dot and a
 * name, for a phone. `auto` draws the towers and turns into the chips where its
 * own box is narrower than 24rem. It measures that box, so it fills the line
 * it stands in (it grows as a flex item) rather than sizing to its content.
 *
 * IT KNOWS NOTHING ABOUT WHAT A PLACE IS. The caller picks which places stand
 * in the row and in what order, and hands over the numbers and the words.
 */

import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { StatusDot } from '../StatusDot/index.js';
import { useRoving } from '../Tabs/roving.js';
import { Tag } from '../Tag/index.js';
import { Tooltip } from '../Tooltip/index.js';
import { cx } from '../utils/cx.js';
import type { Tone } from '../utils/tone.js';

/** A place that is still there but not working (paused, waiting), or one on its way out. */
export type SkylineState = 'quiet' | 'gone';

/** How the row is drawn: see the component doc. */
export type SkylineLayout = 'auto' | 'towers' | 'chips';

export interface SkylineItem {
  /** Stable across renders: it keys the tower and is what `onSelect` is handed. */
  id: string;
  /** The place's name: the tooltip's first line, and the start of its accessible name. */
  label: string;
  /** A shorter name for the chip strip. The accessible name keeps `label`. */
  shortLabel?: string | undefined;
  /** The tower's height, against the largest in the set: today's hours, say. Below zero counts as zero. */
  value: number;
  /** Work running there now, drawn as lit windows. */
  live: number;
  /** A cap on the roof: `true` for a decision waiting on the reader, `'danger'` for a place that stopped. */
  attention?: boolean | 'danger' | undefined;
  state?: SkylineState | undefined;
  /** Where it goes. With one the tower is a link, so a modified click opens a tab. */
  href?: string | undefined;
  /**
   * The state in the caller's words, said after the label and shown under it
   * in the tooltip: "Paused since Monday, needs you". Without it the words
   * come from `labels`.
   */
  status?: string | undefined;
}

/** The words a tower's state is said in where an item brings no `status` of its own. */
export interface SkylineLabels {
  /** Work running now: "3 running". */
  live: (count: number) => string;
  /** Nothing running. */
  idle: string;
  /** `attention: true`. */
  attention: string;
  /** `attention: 'danger'`. */
  danger: string;
  /** `state: 'quiet'`. */
  quiet: string;
  /** `state: 'gone'`. */
  gone: string;
}

export const SKYLINE_LABELS: SkylineLabels = {
  live: (count) => `${count} running`,
  idle: 'nothing running',
  attention: 'needs you',
  danger: 'stopped, needs you',
  quiet: 'paused',
  gone: 'being removed',
};

export interface SkylineProps {
  /** Names the navigation region: "Your companies". */
  label: string;
  items: readonly SkylineItem[];
  /** The place the page is on, marked and `aria-current="page"`; none on a page about all of them. */
  currentId?: string | null | undefined;
  /** A place was taken by a press, Enter or Space. A link without it is followed. */
  onSelect?: ((id: string) => void) | undefined;
  layout?: SkylineLayout | undefined;
  /** Replaces any of the default state words. */
  labels?: Partial<SkylineLabels> | undefined;
  className?: string | undefined;
}

/** The floors the tallest tower has. Two windows to a floor. */
const FLOORS = 6;
const WINDOWS_PER_FLOOR = 2;

/**
 * How many floors a tower stands: one at the least, `FLOORS` for the largest
 * value. On a square root, so a place with a tenth of the busiest one's hours
 * still reads as a building rather than a stub.
 */
function floorsOf(value: number, max: number): number {
  const own = Number.isFinite(value) && value > 0 ? value : 0;
  if (max <= 0) return 1;
  return 1 + Math.round(Math.sqrt(Math.min(own, max) / max) * (FLOORS - 1));
}

/** A count as a whole number of things: anything else counts as none. */
function countOf(live: number): number {
  return Number.isFinite(live) && live > 0 ? Math.floor(live) : 0;
}

/** The state in words, from the caller or from the labels. */
function statusOf(item: SkylineItem, live: number, labels: SkylineLabels): string {
  if (item.status !== undefined) return item.status;
  const running = live > 0 ? labels.live(live) : null;
  const parts = item.state ? [labels[item.state], running] : [running ?? labels.idle];
  if (item.attention) parts.push(item.attention === 'danger' ? labels.danger : labels.attention);
  return parts.filter((part): part is string => Boolean(part)).join(', ');
}

/** The chip's dot: the cap's tone where there is one, then work running, then nothing in particular. */
function dotOf(item: SkylineItem, live: number): { tone: Tone; live: boolean } {
  if (item.attention === 'danger') return { tone: 'danger', live: false };
  if (item.attention) return { tone: 'brand', live: false };
  return { tone: 'neutral', live: live > 0 };
}

interface Place {
  item: SkylineItem;
  name: string;
  status: string;
  current: boolean;
  live: number;
  floors: number;
  /** Windows lit: every running task while they fit, two to a floor. */
  lit: number;
}

export function Skyline({
  label,
  items,
  currentId,
  onSelect,
  layout = 'auto',
  labels: own,
  className,
}: SkylineProps) {
  const labels = { ...SKYLINE_LABELS, ...own };
  const max = Math.max(0, ...items.map((item) => (Number.isFinite(item.value) ? item.value : 0)));
  const places: Place[] = items.map((item) => {
    const live = countOf(item.live);
    const status = statusOf(item, live, labels);
    const floors = floorsOf(item.value, max);
    return {
      item,
      status,
      name: status ? `${item.label}, ${status}` : item.label,
      current: item.id === currentId,
      live,
      floors,
      lit: Math.min(live, floors * WINDOWS_PER_FLOOR),
    };
  });
  const row = (form: 'towers' | 'chips') => (
    <SkylineRow form={form} places={places} currentId={currentId} onSelect={onSelect} />
  );
  return (
    <nav className={cx('crewlet-skyline', `crewlet-skyline--${layout}`, className)} aria-label={label}>
      {layout === 'chips' ? null : row('towers')}
      {layout === 'towers' ? null : row('chips')}
    </nav>
  );
}

interface SkylineRowProps {
  form: 'towers' | 'chips';
  places: Place[];
  currentId: string | null | undefined;
  onSelect: ((id: string) => void) | undefined;
}

/** One form of the row, with its own roving stop: `auto` draws both and shows one. */
function SkylineRow({ form, places, currentId, onSelect }: SkylineRowProps) {
  const { buttons, onKeyDown, onFocusAt, reset, focused } = useRoving(places.length, null, {
    followFocus: true,
    keys: places.map((place) => place.item.id),
  });
  // A place changed from outside (a link, Back) puts the stop back on it.
  const [seen, setSeen] = useState(currentId);
  if (seen !== currentId) {
    setSeen(currentId);
    reset();
  }
  const current = places.findIndex((place) => place.current);
  const stop = focused ?? Math.max(0, current);

  function onClick(event: MouseEvent<HTMLElement>, id: string, href: string | undefined) {
    // A new tab or window is the browser's: a modified click on a link is left to it.
    if (href !== undefined && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    if (!onSelect) return;
    if (href !== undefined) event.preventDefault();
    onSelect(id);
  }

  function onKey(event: KeyboardEvent<HTMLElement>, href: string | undefined) {
    // A link takes Space as a button does, rather than scrolling the page.
    if (href !== undefined && event.key === ' ') {
      event.preventDefault();
      event.currentTarget.click();
      return;
    }
    onKeyDown(event, false);
  }

  return (
    <ul className={cx('crewlet-skyline__row', `crewlet-skyline__row--${form}`)}>
      {places.map((place, index) => {
        const { item } = place;
        const control = {
          ref: (el: HTMLElement | null) => {
            // The roving hook walks buttons; a link answers `focus()` and has no `disabled` to read.
            buttons.current[index] = el as HTMLButtonElement | null;
          },
          className: cx(
            form === 'towers' ? 'crewlet-skyline__tower' : 'crewlet-skyline__chip',
            item.state && `is-${item.state}`,
          ),
          'aria-label': place.name,
          'aria-current': place.current ? ('page' as const) : undefined,
          tabIndex: index === stop ? 0 : -1,
          onClick: (event: MouseEvent<HTMLElement>) => onClick(event, item.id, item.href),
          onKeyDown: (event: KeyboardEvent<HTMLElement>) => onKey(event, item.href),
          onFocus: (event: { currentTarget: HTMLElement }) => {
            onFocusAt(index);
            if (form === 'chips') event.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
          },
        };
        const inside = form === 'towers' ? <Tower place={place} /> : <Chip place={place} />;
        return (
          <li key={item.id} className="crewlet-skyline__place">
            <Tooltip content={<Tip place={place} />} lines describes={false}>
              {item.href !== undefined ? (
                <a {...control} href={item.href}>
                  {inside}
                </a>
              ) : (
                <button {...control} type="button">
                  {inside}
                </button>
              )}
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

/** The two lines a pointer sees: the name, and the state under it. */
function Tip({ place }: { place: Place }): ReactNode {
  return (
    <>
      <span>{place.item.label}</span>
      {place.status ? <span className="crewlet-skyline__tip-status">{place.status}</span> : null}
    </>
  );
}

/**
 * The drawing, hidden from assistive technology: the control's name says it.
 * The windows fill from the ground floor up, two to a floor, in the same
 * order every time, so the same numbers draw the same markup.
 */
function Tower({ place }: { place: Place }) {
  const { item, floors, lit } = place;
  return (
    <span aria-hidden className="crewlet-skyline__figure">
      <span
        className={cx('crewlet-skyline__building', lit > 0 && 'is-lit')}
        data-floors={floors}
      >
        {item.attention ? (
          <span className={cx('crewlet-skyline__cap', item.attention === 'danger' && 'is-danger')} />
        ) : null}
        <span className="crewlet-skyline__windows">
          {Array.from({ length: lit }, (_, index) => (
            <span key={index} className="crewlet-skyline__window" />
          ))}
        </span>
      </span>
      <span className="crewlet-skyline__ground" />
    </span>
  );
}

/** A chip: the state's dot and the short name, on the kit's tag. The current place takes the accent's pair. */
function Chip({ place }: { place: Place }) {
  const { item, current } = place;
  const dot = dotOf(item, place.live);
  return (
    <Tag
      variant={current ? 'brand' : 'neutral'}
      appearance={item.state && !current ? 'outline' : 'soft'}
      leadingIcon={<StatusDot tone={dot.tone} className={cx(dot.live && 'crewlet-skyline__dot--live')} />}
    >
      {item.shortLabel ?? item.label}
    </Tag>
  );
}
