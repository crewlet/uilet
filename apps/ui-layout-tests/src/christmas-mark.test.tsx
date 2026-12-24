/**
 * THE CHRISTMAS MARK PLAYS, ANSWERS AND STOPS. The icons package holds the
 * scenes' numbers. Held here is what needs a page: that they reach the drawing,
 * that the link round the mark stays whole, that a surface and a reader can
 * still it, and that nothing runs on once it is gone.
 *
 * The clock is the test's own, so a scene of five seconds takes none.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { Activity, type CSSProperties, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { CrewletIcon } from '@crewlethq/icons';
import { CrewletChristmas } from '@crewlethq/icons/christmas';

/** Seconds: the wait before the entrance, the hat and the snowman, and the skating with the snowman's burst before it. */
const WAIT = 1;
const OPENING = 6.4;
const SKATING = 5.5;
/** A frame or two over, for a clock that counts in frames. */
const OVER = 0.1;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

const media = (value: 'reduce' | 'no-preference') =>
  cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });

beforeEach(async () => {
  await page.viewport(800, 500);
  await userEvent.unhover(document.body);
  vi.useFakeTimers();
});

afterEach(async () => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.useRealTimers();
  await media('no-preference');
});

const draw = (node: ReactNode) => flushSync(() => root!.render(node));

/** Mounts with room for the scenes on every side, on a white ground. */
function mount(node: ReactNode, style: CSSProperties = {}): void {
  host = document.createElement('div');
  host.style.cssText = 'position: absolute; left: 0; top: 0; padding: 200px 60px 60px 400px; background: #fff; font-size: 16px;';
  document.body.append(host);
  root = createRoot(host);
  draw(<div style={style}>{node}</div>);
}

const play = (seconds: number) => vi.advanceTimersByTime(seconds * 1000);

const mark = () => host!.querySelector('svg')!;
const part = (name: string) => mark().querySelector(`[data-part="${name}"]`)!;
const shows = (name: string) => part(name).getAttribute('display') !== 'none';
const rect = (name: string) => part(name).getBoundingClientRect();
const middle = (name: string) => (rect(name).left + rect(name).right) / 2;

/** Its two ways of resting. A scene that is not over is neither. */
const built = () => shows('mark') && shows('snowman') && rect('hat').right < rect('mark').left + 1;
const onSkates = () => part('crewlet').getAttribute('transform')!.startsWith('translate(0 -3.6)') && shows('skateL') && !shows('snowman');

/** What is painted over the host, as a reader for the colour at a point of the page. */
async function painted(): Promise<(x: number, y: number) => string> {
  const shot = (await page.elementLocator(host!).screenshot({ base64: true, save: false })) as unknown as string;
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob());
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0);
  return (x, y) => [...context.getImageData(Math.round(x), Math.round(y), 1, 1).data.slice(0, 3)].join(' ');
}
const GROUND = '255 255 255';
const VIOLET = '124 86 255';

describe('what it draws', () => {
  // Mutation: a colour or a path of its own, and it no longer stands in for the icon.
  test('is the icon, painted, until something plays', async () => {
    mount(<CrewletIcon width={150} height={100} />);
    const icon = await painted();
    draw(
      <div>
        <CrewletChristmas width={150} height={100} />
      </div>,
    );
    const own = await painted();
    for (let y = 200; y < 300; y += 1) for (let x = 400; x < 550; x += 1) expect(own(x, y), `at ${x}, ${y}`).toBe(icon(x, y));
  });

  // Mutation: ids that are the same in every copy, so one is cut by the other's shapes.
  test('shares no id with another copy on the page', () => {
    mount(
      <>
        <CrewletChristmas width={72} height={48} />
        <CrewletChristmas entrance="rise" width={72} height={48} />
      </>,
    );
    const ids = [...host!.querySelectorAll('[id]')].map((element) => element.id);
    expect(ids.length).toBeGreaterThan(8);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // Mutation: a player that writes nothing, or a drawing that leaves its transforms empty.
  test('plays its opening: the hat lands on it, then a snowman beside it wears the hat', () => {
    mount(<CrewletChristmas width={150} height={100} />);
    const { left, width, bottom } = rect('mark');
    expect(shows('snowman')).toBe(false);
    play(WAIT + 0.9);
    expect(shows('hat')).toBe(true);
    expect(Math.abs(middle('hat') - (left + width / 2))).toBeLessThan(width * 0.15);
    expect(rect('hat').bottom).toBeLessThan(bottom - 20);
    play(1.5);
    expect(shows('crewlet') && !shows('mark')).toBe(true);
    expect(built()).toBe(false);
    play(OPENING - 2.4 + OVER);
    expect(built()).toBe(true);
    const base = rect('ball0');
    expect(base.right).toBeLessThan(rect('mark').left + 1);
    expect(base.width).toBeGreaterThan(25);
    expect(Math.abs(base.bottom - bottom)).toBeLessThan(4);
    expect(Math.abs(middle('hat') - middle('ball2'))).toBeLessThan(4);
    expect(rect('hat').top).toBeLessThan(rect('ball2').top);
  });

  // Mutation: a face that is never cut leaves a mark without eyes for as long as it moves.
  test('keeps its face while it moves', async () => {
    mount(<CrewletChristmas width={300} height={200} />);
    // Just landed, stretched by a fiftieth, and with its eyes open.
    play(WAIT + 1 + 5.04);
    expect(shows('mark')).toBe(false);
    const { left, top } = mark().getBoundingClientRect();
    const at = await painted();
    const unit = 300 / 1467;
    const eyes = 415 - 8;
    expect(at(left + 633 * unit, top + eyes * unit)).toBe(GROUND);
    expect(at(left + 894 * unit, top + eyes * unit)).toBe(GROUND);
    expect(at(left + 760 * unit, top + eyes * unit)).toBe(VIOLET);
  });

  // Mutation: an edge measured on the CSS box, which is the mark's own only at 3:2.
  test('comes up from behind the line its feet stand on, in a box of any shape', async () => {
    mount(<CrewletChristmas entrance="rise" width={150} height={150} />);
    const { left, top } = mark().getBoundingClientRect();
    const feet = top + 25 + 100 * (842.7 / 978);
    const colours = async (from: number, to: number) => {
      const at = await painted();
      const seen = new Set<string>();
      for (let y = Math.ceil(from); y < to; y += 1) for (let x = left; x < left + 150; x += 3) seen.add(at(x, y));
      return seen;
    };
    expect([...(await colours(top, top + 150))]).toEqual([GROUND]);
    play(WAIT + 0.5);
    expect(await colours(top, feet)).toContain(VIOLET);
    expect([...(await colours(feet + 1, top + 150))]).toEqual([GROUND]);
  });
});

describe('what starts the next scene', () => {
  // Mutation: a listener that stops the click, or keeps it to itself.
  test('leaves the click to the link: it is followed, and heard further up', () => {
    const heard = vi.fn((event: Event) => event.defaultPrevented);
    mount(
      <a href="#home">
        <CrewletChristmas width={72} height={48} opening={false} />
      </a>,
    );
    host!.addEventListener('click', heard);
    mark().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(heard).toHaveReturnedWith(false);
    play(SKATING + OVER);
    expect(onSkates()).toBe(true);
  });

  // Mutation: no listener on the control, or a scene that starts under a pointer passing by.
  test('is a mouse that rests on the link round it, and not one that passes over', async () => {
    mount(
      <a href="#home">
        <CrewletChristmas width={72} height={48} opening={false} />
      </a>,
    );
    const link = host!.querySelector('a')!;
    await userEvent.hover(link);
    play(0.1);
    await userEvent.unhover(link);
    play(1);
    expect(built()).toBe(true);
    await userEvent.hover(link);
    play(0.3 + SKATING + OVER);
    expect(onSkates()).toBe(true);
  });

  // Mutation: a click that cuts into a scene, which starts another from the middle of it.
  test('is a click, which waits for no scene and interrupts none', () => {
    mount(
      <button type="button">
        <CrewletChristmas width={72} height={48} opening={false} />
      </button>,
    );
    const button = host!.querySelector('button')!;
    button.click();
    play(2);
    expect(rect('crewlet').left).toBeLessThan(mark().getBoundingClientRect().left - 10);
    button.click();
    play(SKATING - 2 + OVER);
    expect(onSkates()).toBe(true);
    button.click();
    play(0.58 + 5.4 + OVER);
    expect(built()).toBe(true);
  });

  // Mutation: `pointer-events: none` on the whole drawing takes the mark out of an inline link's area.
  test('leaves the link its whole box, and adds nothing beside it', () => {
    // Inline, as an svg is on a page without the kit's base styles: the link's own area is then one line high.
    mount(
      <a href="#home">
        <CrewletChristmas width={72} height={48} opening={false} style={{ display: 'inline' }} />
      </a>,
    );
    const link = host!.querySelector('a')!;
    const { left, top, width, height } = mark().getBoundingClientRect();
    for (let y = 1; y < height; y += 4) {
      for (let x = 1; x < width; x += 4) {
        expect(document.elementFromPoint(left + x, top + y)?.closest('a'), `at ${x}, ${y}`).toBe(link);
      }
    }
    const snowman = rect('snowman');
    expect(document.elementFromPoint(snowman.left + 6, snowman.bottom - 6)?.closest('a')).toBeNull();
  });

  test('is the drawing itself where it stands alone, the snowman included', async () => {
    mount(<CrewletChristmas width={72} height={48} opening={false} />);
    const snowman = rect('snowman');
    expect(document.elementFromPoint(snowman.left + 6, snowman.bottom - 6)).toBe(part('hit'));
    part('hit').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    play(SKATING + OVER);
    expect(onSkates()).toBe(true);
  });
});

describe('what stills it', () => {
  // Mutation: no rule for reduced motion, or one that is read only when a scene begins.
  test('is a reader who asks for less motion, from the start or in the middle of a scene', async () => {
    await media('reduce');
    mount(<CrewletChristmas width={72} height={48} />);
    expect(built()).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    await media('no-preference');
    draw(null);
    draw(<CrewletChristmas width={72} height={48} />);
    play(WAIT + 3);
    expect(built()).toBe(false);
    await media('reduce');
    play(0.05);
    expect(built()).toBe(true);
    play(10);
    expect(vi.getTimerCount()).toBe(0);
  });

  // Mutation: the properties declared on the mark itself, where nothing round it can set them.
  test('is a surface that says so, which can retint it too', () => {
    const surface = { '--crewlet-christmas-motion': 0, '--crewlet-christmas-snow': 'rgb(1, 2, 3)' } as CSSProperties;
    mount(<CrewletChristmas width={72} height={48} />, surface);
    expect(built()).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(getComputedStyle(mark().querySelector('.crewlet-christmas__snow')!).fill).toBe('rgb(1, 2, 3)');
  });

  // Mutation: a cleanup that leaves a timer, a frame or a listener.
  test('is its removal, whatever it was doing', async () => {
    const link = (node: ReactNode) => <a href="#home">{node}</a>;
    for (const [doing, seconds] of [
      ['waiting', 0.5],
      ['playing', 3],
      ['resting', 8],
    ] as const) {
      mount(link(<CrewletChristmas width={72} height={48} />));
      play(seconds);
      expect(vi.getTimerCount(), doing).toBeGreaterThan(0);
      draw(<div>{link(null)}</div>);
      expect(vi.getTimerCount(), doing).toBe(0);
      host!.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      expect(vi.getTimerCount(), `${doing}, and clicked after`).toBe(0);
      flushSync(() => root!.unmount());
      host!.remove();
    }
  });

  // Mutation: the opening that waits over what the last showing left, a snowman that then vanishes.
  test('and shown again, it begins from the mark', () => {
    const shown = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <CrewletChristmas width={72} height={48} />
      </Activity>
    );
    mount(shown('visible'));
    play(WAIT + OPENING + OVER);
    expect(built()).toBe(true);
    draw(<div>{shown('hidden')}</div>);
    expect(vi.getTimerCount()).toBe(0);
    draw(<div>{shown('visible')}</div>);
    expect(shows('mark') && !shows('snowman')).toBe(true);
    play(WAIT + OPENING + OVER);
    expect(built()).toBe(true);
  });
});
