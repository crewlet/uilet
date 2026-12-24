/** Plays the Christmas scenes in a drawing CrewletChristmas has mounted. */

import { drawingOf, inScene, FEET, type Drawing } from './christmasDrawing.js';
import { FULL_ROOM, lengthOf, poseAt, roomFor, type Clip } from './christmasScenes.js';

export type Entrance = 'hat' | 'rise';

export interface Performance {
  readonly entrance: Entrance;
  /** Whether the entrance and the first scene are played, or are already over. */
  readonly opening: boolean;
  /** Seconds before the entrance. */
  readonly delay: number;
}

/** How Crewlet rests between scenes, and what takes it from one to the other. */
type Rest = 'snow' | 'skate';
const NEXT = { snow: ['don', 'skate'], skate: ['doff', 'snow'] } as const satisfies Record<Rest, readonly Clip[]>;

/** How long a mouse rests on the control before the next scene, in ms: long enough to pass over it. */
const DWELL = 240;
/** Between blinks at rest, at the least and at the most, and how long one takes, in ms. */
const BLINKS = [2200, 6000] as const;
const BLINK = 150;
/** How far the hat's tip lags behind the head, in seconds. */
const LAG = 0.07;

const MOTION = '--crewlet-christmas-motion';

/** Starts the scenes, and returns what stops them. */
export function perform(svg: SVGSVGElement, { entrance, opening, delay }: Performance): () => void {
  const parts = new Map([...svg.querySelectorAll('[data-part]')].map((part) => [part.getAttribute('data-part'), part]));
  // Inside a link or a button, all of it starts the next scene; on its own, what is drawn does.
  const control = svg.closest('a, button') ?? parts.get('hit') ?? svg;

  let clips: readonly Clip[] = ['snow'];
  let rest: Rest = 'snow';
  let room = FULL_ROOM;
  let at = lengthOf(clips);
  let lids = 1;
  let last = 0;
  let frame = 0;
  let timer = 0;
  let dwell = 0;
  let drawn: Drawing = {};

  const draw = () => {
    const pose = poseAt(clips, at, room);
    const next = drawingOf({ ...pose, eyes: pose.eyes * lids }, poseAt(clips, at - LAG, room));
    for (const [name, attributes] of Object.entries(next)) {
      for (const [key, value] of Object.entries(attributes)) {
        if (drawn[name]?.[key] !== value) parts.get(name)?.setAttribute(key, String(value));
      }
    }
    drawn = next;
  };

  /** Whether the stylesheet lets it move: it does not for a reader who asked for less motion. */
  const moves = () => getComputedStyle(svg).getPropertyValue(MOTION).trim() !== '0';

  const idle = () => {
    const [least, most] = BLINKS;
    timer = window.setTimeout(blink, least + Math.random() * (most - least));
  };
  const blink = () => {
    // The reader may have asked for less motion since the last one.
    if (!moves()) return;
    const from = performance.now();
    const step = (now: number) => {
      const u = Math.min(1, (now - from) / BLINK);
      lids = Math.max(0.08, Math.abs(1 - 2 * u));
      draw();
      if (u < 1) frame = requestAnimationFrame(step);
      else idle();
    };
    frame = requestAnimationFrame(step);
  };

  const tick = (now: number) => {
    // A page that was hidden or slow goes on from where it was. A reader who asks for less motion meanwhile gets the end at once.
    at = moves() ? at + Math.min(0.05, last ? (now - last) / 1000 : 0) : lengthOf(clips);
    last = now;
    draw();
    if (at < lengthOf(clips)) frame = requestAnimationFrame(tick);
    else idle();
  };

  /** The room the window leaves to the left of Crewlet and above the ground. */
  const measure = () => {
    const place = svg.getScreenCTM();
    if (!place || place.a <= 0) return FULL_ROOM;
    return roomFor(
      inScene(place.e + FEET.x * place.a, place.a),
      inScene(place.f + FEET.y * place.d, place.d),
    );
  };

  const play = (next: readonly Clip[], to: Rest) => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    clips = next;
    rest = to;
    room = measure();
    last = 0;
    lids = 1;
    if (moves()) {
      at = 0;
      frame = requestAnimationFrame(tick);
    } else {
      at = lengthOf(clips);
      draw();
    }
  };
  const playNext = () => {
    if (at >= lengthOf(clips)) play(NEXT[rest], rest === 'snow' ? 'skate' : 'snow');
  };

  if (opening && moves()) {
    // The entrance's first frame, which clears what an earlier showing left. Nothing answers the pointer until it has begun.
    clips = [entrance, 'snow'];
    at = 0;
    draw();
    timer = window.setTimeout(() => play([entrance, 'snow'], 'snow'), delay * 1000);
  } else {
    draw();
    if (moves()) idle();
  }

  const enter = (event: Event) => {
    if ((event as PointerEvent).pointerType === 'mouse') dwell = window.setTimeout(playNext, DWELL);
  };
  const leave = () => clearTimeout(dwell);
  const click = () => {
    // The pointer has only just arrived: this is one request, not two.
    clearTimeout(dwell);
    playNext();
  };
  control.addEventListener('pointerenter', enter);
  control.addEventListener('pointerleave', leave);
  control.addEventListener('click', click);
  return () => {
    clearTimeout(timer);
    clearTimeout(dwell);
    cancelAnimationFrame(frame);
    control.removeEventListener('pointerenter', enter);
    control.removeEventListener('pointerleave', leave);
    control.removeEventListener('click', click);
  };
}
