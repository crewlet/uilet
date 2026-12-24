/**
 * Crewlet's Christmas scenes as numbers: where everything stands at a moment.
 * Nothing here draws; christmasDrawing.ts turns a pose into attributes.
 *
 * A clip is a pure function of its own time, in seconds. Lengths are scene
 * units: the ground is y 0, Crewlet rests at x 0, and the mark is 61 wide.
 */

type Ease = (u: number) => number;
type Stop = readonly [at: number, to: number, ease?: Ease];

const smooth: Ease = (u) => u * u * (3 - 2 * u);
const steep: Ease = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);
const out: Ease = (u) => 1 - (1 - u) ** 3;
const into: Ease = (u) => u * u;
const over: Ease = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
const even: Ease = (u) => u;

/** A value that goes from stop to stop, each with its own easing. */
const go = (t: number, first: Stop, ...rest: Stop[]): number => {
  let [from, was] = first;
  if (t <= from) return was;
  for (const [at, to, ease = smooth] of rest) {
    if (t < at) return was + (to - was) * ease((t - from) / (at - from));
    from = at;
    was = to;
  }
  return was;
};

/** How far through a stretch of time, 0 to 1. */
const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));

/** The arc of something thrown or jumping: 0 at both ends, `high` above them halfway. Up is negative. */
const arc = (u: number, high: number) => -4 * high * u * (1 - u);
const hop = (t: number, from: number, to: number, high: number) => arc(part(t, from, to), high);

/** The shake a landing leaves behind. */
const shake = (t: number, at: number, size: number, speed = 5, calm = 7) =>
  t < at ? 0 : size * Math.exp(-calm * (t - at)) * Math.sin(Math.PI * 2 * speed * (t - at));

/** The eyes over a clip: open, and nearly shut in the middle of each blink. */
const blinks = (t: number, ...at: number[]) => 1 + at.reduce((sum, from) => sum + hop(t, from, from + 0.13, 0.92), 0);

/** One ball of the snowman: its middle, half its width and height, and how far it has rolled. */
export interface Ball {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly turn: number;
}

/** A bit of snow or ice in the air or on the ground. */
export interface Chip {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly fade: number;
  readonly ice: boolean;
}

export interface Pose {
  /** Crewlet's feet, its lean in degrees, and the foot it leans over. */
  readonly x: number;
  readonly y: number;
  readonly lean: number;
  readonly foot: number;
  /** Its height, 1 at rest. */
  readonly tall: number;
  /** Its turn round its own axis, in radians. */
  readonly turn: number;
  /** Its eyes, 1 open and 0 shut. */
  readonly eyes: number;
  /** Its limbs, in degrees from the mark's own pose: arms up, legs out. */
  readonly armL: number;
  readonly armR: number;
  readonly legL: number;
  readonly legR: number;
  /** Its skates, 0 off and 1 on, and where each toe points: -1 left, 1 right. */
  readonly skates: number;
  readonly toeL: number;
  readonly toeR: number;
  /** The hat away from its head, or null while Crewlet wears it, and how far its tip swings. */
  readonly hat: { readonly x: number; readonly y: number; readonly turn: number; readonly size: number } | null;
  readonly tip: number;
  /** The snowman, from the ground up, and what is on it. */
  readonly balls: readonly Ball[];
  readonly drift: number;
  readonly sway: number;
  readonly face: number;
  readonly buttons: readonly [number, number];
  readonly twigs: number;
  readonly nose: { readonly x: number; readonly y: number } | null;
  /** Lines the blades leave: from, to, how strong. */
  readonly lines: ReadonlyArray<readonly [from: number, to: number, strong: number]>;
  readonly chips: readonly Chip[];
}

/** The mark's own pose. */
export const STAND: Pose = {
  x: 0,
  y: 0,
  lean: 0,
  foot: 0,
  tall: 1,
  turn: 0,
  eyes: 1,
  armL: 0,
  armR: 0,
  legL: 0,
  legR: 0,
  skates: 0,
  toeL: -1,
  toeR: 1,
  hat: null,
  tip: 0,
  balls: [],
  drift: 0,
  sway: 0,
  face: 0,
  buttons: [0, 0],
  twigs: 0,
  nose: null,
  lines: [],
  chips: [],
};

/** How much of their full reach the scenes use, 0 to 1. */
export interface Room {
  /** How far the skating goes to the left. */
  readonly glide: number;
  /** How high the hat, the snow and the jump go. */
  readonly air: number;
}

export const FULL_ROOM: Room = { glide: 1, air: 1 };

/** What the scenes take to the left of Crewlet's middle and above the ground, with nothing of their reach and with all of it. */
const REACH = { left: [31, 117.5], above: [52, 77.5] } as const;
/** What stays free at the window's edge. */
const MARGIN = 5;
const share = (has: number, [none, all]: readonly [number, number]) =>
  Math.min(1, Math.max(0.3, (has - MARGIN - none) / (all - none)));

/** The reach that fits the space there is. */
export const roomFor = (left: number, above: number): Room => ({
  glide: share(left, REACH.left),
  air: share(above, REACH.above),
});

/** One bit of a spray: its speed, its size and where it starts from the middle. */
type Bit = readonly [vx: number, vy: number, size: number, dx?: number, dy?: number];

/** Half of how fast a bit falls faster, per second. */
const PULL = 210;

/** Bits thrown up at one moment. They fall, lie where they land, shrink and fade. */
const spray = (t: number, at: number, x: number, y: number, bits: readonly Bit[], ice = false, life = 0.75): Chip[] => {
  const age = t - at;
  if (age < 0 || age > life) return [];
  const left = 1 - part(age, life * 0.5, life);
  return bits.map(([vx, vy, full, dx = 0, dy = 0]) => {
    const from = Math.min(0, y + dy);
    const lands = (-vy + Math.sqrt(vy * vy - 4 * PULL * from)) / (2 * PULL);
    const u = Math.min(age, lands);
    const size = full * (0.55 + 0.45 * left);
    return { x: x + dx + vx * u, y: Math.min(-size / 2, from + vy * u + PULL * u * u), size, fade: left, ice };
  });
};

const mirrored = (bits: readonly Bit[]): Bit[] => bits.map(([vx, vy, size, dx = 0, dy = 0]) => [-vx, vy, size, -dx, dy]);

/** Off a hand or a blade, to one side. */
const LEFT: readonly Bit[] = [
  [-52, -30, 1.8],
  [-40, -52, 1.6],
  [-30, -34, 2.2],
  [-22, -60, 1.4],
  [-64, -48, 1.4],
];
const RIGHT = mirrored(LEFT);

/** Out from under both feet. */
const OUTWARD: readonly Bit[] = [
  [-52, -20, 1.9, -12],
  [-34, -40, 1.6, -11],
  [-68, -34, 1.4, -12],
];
const STOMP = [...OUTWARD, ...mirrored(OUTWARD)];

/** From where one ball lands on another. */
const PUFF: readonly Bit[] = [
  [-44, -22, 2, -8],
  [-26, -40, 1.6, -6],
  [-58, -34, 1.4, -8],
  [44, -22, 2, 8],
  [26, -40, 1.6, 6],
  [58, -34, 1.4, 8],
];

/** The snowman, in pieces. */
const PIECES: readonly Bit[] = [
  [-40, -24, 6.4, -9, -6],
  [-14, -36, 7.4, -3, -9],
  [12, -32, 7, 5, -7],
  [36, -22, 6, 10, -8],
  [-26, -30, 5, -10, -14],
  [24, -34, 5.4, 8, -15],
  [-46, -52, 5.6, -7, -22],
  [-12, -68, 6.6, -1, -25],
  [16, -60, 6, 5, -21],
  [44, -48, 5.2, 8, -27],
  [-26, -76, 4.2, -5, -30],
  [-34, -90, 4.6, -5, -36],
  [-4, -108, 6, 0, -39],
  [28, -92, 4.8, 5, -35],
  [12, -118, 3.6, 3, -43],
  [-16, -104, 3.6, -3, -42],
];

/** Where the snowman stands, and half the width and height of each ball once it has settled. */
const AT = -47;
const BASE = [13.6, 9.6] as const;
const MIDDLE = [10.6, 7.8] as const;
const HEAD = [8.6, 7.2] as const;

/** The top of Crewlet's head, and the hat's size on the snowman beside its size there. */
const CROWN = -26;
const SMALL = 0.54;

/** The snowman whole. `give` is how much each ball is pressed, 1 at rest. */
const stack = (give: readonly [number, number, number]) => {
  const [a, b, c] = give;
  const base = BASE[1] * a;
  const middle = MIDDLE[1] * b;
  const head = HEAD[1] * c;
  const y1 = -base;
  const y2 = y1 - base - middle + 2.4;
  const y3 = y2 - middle - head + 2;
  const balls: [Ball, Ball, Ball] = [
    { x: AT, y: y1, w: BASE[0] / a, h: base, turn: 0 },
    { x: AT, y: y2, w: MIDDLE[0] / b, h: middle, turn: 0 },
    { x: AT, y: y3, w: HEAD[0] / c, h: head, turn: 0 },
  ];
  return { balls, top: y3 - head };
};

/** The hat's place on the snowman's head. */
const capped = (top: number) => ({ x: AT, y: top + 3.2, turn: -4, size: SMALL });

type Scene = (t: number, room: Room) => Pose;

/** An entrance: the hat drops onto the mark, which was there all along. */
const hat: Scene = (t) => ({
  ...STAND,
  hat:
    t < 0.5
      ? {
          x: go(t, [0, 7], [0.26, -3], [0.5, 0]),
          y: go(t, [0, CROWN - 72], [0.5, CROWN, into]),
          turn: go(t, [0, 16], [0.26, -9], [0.5, 0]),
          size: go(t, [0, 0], [0.1, 1, out]),
        }
      : null,
  // The tip trails above the falling hat, then drops and swings.
  tip: t < 0.5 ? go(t, [0, -14], [0.5, -30]) : shake(t, 0.422, -44, 3.2, 5),
  tall: go(t, [0.5, 1], [0.57, 0.84, out], [0.7, 1.05], [0.82, 1]),
  eyes: blinks(t, 0.49) + go(t, [0.2, 0], [0.32, 0.18], [0.48, 0.18], [0.5, 0]),
  armL: go(t, [0.48, 0], [0.57, -20, out], [0.7, 14], [0.88, 0]),
  armR: go(t, [0.48, 0], [0.57, -20, out], [0.7, 14], [0.88, 0]),
});

/** An entrance: up from behind the edge it stands on, a look round, and out. */
const rise: Scene = (t) => {
  const arms = go(t, [1.06, -30], [1.2, 22, out], [1.42, 0]);
  const legs = go(t, [1.1, 0], [1.22, 16], [1.4, 0]);
  return {
    ...STAND,
    y:
      t < 1.06
        ? go(t, [0, 48], [0.34, 16, out], [0.98, 16], [1.06, 20])
        : 20 - 20 * part(t, 1.06, 1.42) + hop(t, 1.06, 1.42, 15),
    turn: go(t, [0.38, 0], [0.5, -0.5], [0.68, -0.5], [0.82, 0.45], [0.96, 0.45], [1.06, 0]),
    eyes: blinks(t, 0.58),
    armL: arms,
    armR: arms,
    legL: legs,
    legR: legs,
    tall: go(t, [0.98, 1], [1.06, 0.92], [1.14, 1.08, out], [1.42, 1], [1.48, 0.84, out], [1.62, 1.03], [1.7, 1]),
    chips: spray(t, 1.42, 0, 0, STOMP, false, 0.5),
  };
};

/** Crewlet builds a snowman and gives it its own hat. */
const snow: Scene = (t, { air }) => {
  // The first ball rolls from the hand to its place and grows on the way.
  const roll = part(t, 0.26, 1.16);
  const rolled = go(t, [0.12, 0], [0.26, 3, over], [1.16, BASE[0], even]);
  const settled = go(t, [1.16, 0], [1.3, 1, out]);
  // Two more are thrown up and land on it at 2.1 and 2.84, and the hat at 4.38.
  const second = part(t, 1.66, 2.1);
  const third = part(t, 2.38, 2.84);
  const toss = part(t, 3.96, 4.38);
  const man = stack([
    1 - go(t, [1.16, 0], [1.22, 0.1, out], [1.34, 0]) + shake(t, 2.1, -0.13) + shake(t, 2.84, -0.09) + shake(t, 4.38, -0.05),
    1 + shake(t, 2.1, -0.16) + shake(t, 2.86, -0.14) + shake(t, 4.38, -0.07),
    1 + shake(t, 2.84, -0.18) + shake(t, 4.38, -0.16),
  ]);
  const [base, middle, head] = man.balls;

  /** A ball pulled up from the ground at `from`, thrown for as long as `u` runs, then in its place. */
  const thrown = (u: number, from: number, high: number, size: number, place: Ball): Ball | null => {
    if (u >= 1) return place;
    const s = size * go(t, [from, 0], [from + 0.14, 1, out]);
    if (s <= 0) return null;
    return { x: -18 + (place.x + 18) * u, y: -s + (place.y + s) * u + arc(u, high * air), w: s, h: s, turn: -200 * u };
  };
  const balls: Ball[] = [];
  if (roll >= 1) {
    const h = BASE[0] + (base.h - BASE[0]) * settled;
    balls.push({ ...base, h, y: -h });
  } else if (rolled > 0) {
    balls.push({ x: go(t, [0.26, -16], [1.16, AT]), y: -rolled, w: rolled, h: rolled, turn: -300 * roll });
  }
  for (const ball of [thrown(second, 1.44, 27, 9.6, middle), thrown(third, 2.18, 31, 7.8, head)]) {
    if (ball) balls.push(ball);
  }

  const rest = capped(man.top);
  const dart = part(t, 3.2, 3.34);
  const step = roll > 0 && roll < 1 ? Math.sin(roll * Math.PI * 7) : 0;
  const legs = 15 * step + go(t, [4.5, 0], [4.6, 18], [4.78, 0]);
  /** Both arms go down for snow and up with it, twice. */
  const heave = (low: number): Stop[] => [
    [1.3, 0],
    [1.46, low],
    [1.58, low],
    [1.76, 26],
    [2.0, 0],
    [2.18, low],
    [2.3, low],
    [2.48, 26],
    [2.74, 0],
  ];
  return {
    ...STAND,
    x: go(t, [0, 0], [0.24, 5], [1.16, -14], [1.4, 0, steep]),
    y:
      -Math.abs(step) * 1.6 +
      hop(t, 1.66, 1.86, 5) +
      hop(t, 2.38, 2.58, 5) +
      hop(t, 4.5, 4.8, 11) +
      hop(t, 4.86, 5.02, 3.5),
    lean: go(
      t, [0, 0], [0.24, -11], [1.1, -13], [1.3, 3], [1.44, -9], [1.6, -9], [1.76, 7, out], [2.04, 0], [2.2, -9], [2.32, -9],
      [2.48, 7, out], [2.78, 0], [3.06, 0], [3.18, 7], [3.3, -6, out], [3.46, -3], [3.74, 0], [3.92, 7], [4.06, -8, out], [4.3, 0],
    ),
    tall: go(
      t, [0, 1], [0.12, 0.86], [0.3, 0.95], [1.1, 0.95], [1.28, 1.02], [1.46, 0.84], [1.6, 0.84], [1.74, 1.1, out], [1.98, 1],
      [2.18, 0.85], [2.32, 0.85], [2.46, 1.1, out], [2.7, 1], [4.38, 1], [4.48, 0.84], [4.6, 1.08, out], [4.78, 1],
      [4.85, 0.87, out], [5.04, 1.02], [5.14, 1],
    ),
    turn: go(t, [0.04, 0], [0.2, -0.62], [1.2, -0.62], [1.42, -0.5], [2.86, -0.5], [3.02, -0.62], [4.42, -0.62], [4.58, 0]),
    eyes: blinks(t, 1.28, 2.92, 5.08),
    armL: go(
      t, [0, 0], [0.18, -78], [0.4, -46], [1.12, -40], ...heave(-84), [3.04, -18], [3.18, 34], [3.31, -46], [3.4, -8],
      [3.49, -40], [3.58, -10], [3.67, -40], [3.78, 0], [3.9, 44], [3.95, 44], [4.09, -52], [4.32, 0], [4.5, -14],
      [4.62, 16, out], [4.84, 0],
    ),
    armR: go(
      t, [0, 0], [0.18, -30], [1.12, -24], ...heave(-44), [3.78, 0], [3.94, -24], [4.09, 10], [4.32, 0], [4.5, -14],
      [4.62, 16, out], [4.84, 0],
    ),
    legL: legs,
    legR: legs,
    hat:
      t < 3.96
        ? null
        : toss >= 1
          ? rest
          : {
              x: rest.x * toss,
              y: CROWN + (rest.y - CROWN) * toss + arc(toss, 28 * air),
              turn: 7 * (1 - toss) - 364 * smooth(toss),
              size: 1 + (SMALL - 1) * toss,
            },
    tip: shake(t, 4.38, 34, 3.2, 5),
    balls,
    drift: go(t, [1.12, 0], [1.32, 1, over]),
    sway: shake(t, 2.86, 3.4, 2.6, 4.2) + shake(t, 3.34, -3, 3.4, 6) + shake(t, 4.38, 2.6, 3, 5),
    face: go(t, [3.06, 0], [3.16, 1, out], [4.58, 1], [4.65, 0], [4.72, 1]),
    buttons: [go(t, [3.47, 0], [3.59, 1, over]), go(t, [3.65, 0], [3.77, 1, over])],
    twigs: go(t, [3.76, 0], [3.94, 1, over]),
    nose: t < 3.2 ? null : { x: -20 + (AT + 21.2) * dart, y: -20 + (man.top + 30.4) * dart + arc(dart, 1.5) },
    chips: [
      ...spray(t, 0.12, -15, 0, LEFT),
      ...spray(t, 1.46, -20, 0, LEFT.slice(0, 4)),
      ...spray(t, 2.1, AT, -19, PUFF, false, 0.6),
      ...spray(t, 2.2, -20, 0, LEFT.slice(1, 4)),
      ...spray(t, 2.84, AT, -31, PUFF, false, 0.6),
      ...spray(t, 4.8, 0, 0, STOMP, false, 0.6),
    ],
  };
};

/** From the snowman to the ice: it bursts into snow, and the hat comes back. */
const don: Scene = (t, { air }) => {
  // The snowman ducks together with Crewlet first.
  const duck = go(t, [0, 0], [0.13, 1]);
  const man = stack([1 - 0.16 * duck, 1 - 0.18 * duck, 1 - 0.2 * duck]);
  const from = capped(man.top);
  const fly = part(t, 0.14, 0.52);
  const arms = go(t, [0, 0], [0.1, -36], [0.24, 22, out], [0.52, -8], [0.7, -30]);
  const legs = go(t, [0.12, 0], [0.26, 20], [0.52, 6], [0.7, 0]);
  // Crewlet has its skates on by the time the hat is back, which lifts its head.
  const back = CROWN - 3.6;
  const whole: Partial<Pose> = {
    hat: from,
    balls: man.balls,
    drift: 1,
    face: 1,
    buttons: [1, 1],
    twigs: 1,
    nose: { x: AT + 1.2, y: man.top + 10.4 },
  };
  const burst: Partial<Pose> = {
    hat:
      t < 0.52
        ? {
            x: AT * (1 - fly),
            y: from.y + (back - from.y) * fly + arc(fly, 27 * air),
            turn: -4 + 364 * smooth(fly),
            size: SMALL + (1 - SMALL) * fly,
          }
        : null,
    tip: shake(t, 0.52, -26, 3, 6),
  };
  return {
    ...STAND,
    y: hop(t, 0.12, 0.52, 19),
    tall: go(t, [0, 1], [0.1, 0.8], [0.22, 1.1, out], [0.5, 1], [0.58, 0.82, out], [0.7, 1]),
    armL: arms,
    armR: arms,
    legL: legs,
    legR: legs,
    skates: go(t, [0.2, 0], [0.32, 1, over]),
    ...(t < 0.14 ? whole : burst),
    chips: [...spray(t, 0.14, AT, 0, PIECES, false, 0.95), ...spray(t, 0.53, 0, 0, STOMP, true, 0.6)],
  };
};

/** Crewlet on the ice: a slip, out and back, a jump, and a spin to finish. */
const skate: Scene = (t, { glide, air }) => {
  const slip = part(t, 0, 0.08) * (1 - part(t, 0.08, 0.72));
  const beat = Math.sin(t * 26);
  const far = -86 * glide;
  const near = -34 * glide;
  const x = go(t, [0.8, 0], [1.72, far + 2 * glide], [1.96, far, out], [2.72, near, into], [3.22, -2, even], [3.7, 0]);
  const spin = go(
    t,
    [2.72, 0],
    [3.2, Math.PI * 4, even],
    [3.42, Math.PI * 4],
    [3.6, Math.PI * 4.9, into],
    [4.5, Math.PI * 8, out],
  );
  const line = (from: number, to: number, on: number, off: number) =>
    [from, to, part(t, on, on + 0.05) * (1 - part(t, off, off + 0.7))] as const;
  const wobble = 30 * Math.abs(beat) * slip;
  return {
    ...STAND,
    skates: 1,
    x,
    foot: go(
      t, [0.8, 0], [1.0, -8.4], [1.7, -8.4], [1.84, 0], [2.0, 8.4], [2.5, 8.4], [2.62, 0], [3.22, 0], [3.26, 8.4], [3.42, 0],
    ),
    y: hop(t, 2.72, 3.22, 25 * air),
    lean: 8 * beat * slip + go(
      t, [0.72, 0], [0.86, 5], [1.12, -15, out], [1.6, -13], [1.78, 13, out], [1.92, 6], [2.12, 13], [2.5, 10], [2.66, 0],
      [3.22, 0], [3.28, 9, out], [3.5, 0],
    ),
    tall: go(
      t, [0, 1], [0.7, 1], [0.84, 0.86], [1.04, 1.02], [1.64, 1], [1.78, 0.88, out], [1.96, 1], [2.5, 1], [2.68, 0.78],
      [2.78, 1.12, out], [3.18, 1.02], [3.26, 0.82, out], [3.46, 1], [3.6, 1.05], [4.4, 1.03], [4.52, 0.94, out], [4.66, 1],
    ),
    turn: go(t, [0.8, 0], [1.0, -0.55], [1.7, -0.55], [1.9, 0.5], [2.6, 0.5], [2.72, 0]) + spin,
    eyes: blinks(t, 1.8, 4.62) + 0.18 * slip,
    armL: -34 * slip + 34 * beat * slip + go(
      t, [0, -30], [0.7, -20], [0.86, -10], [1.1, -58, out], [1.64, -46], [1.84, -20], [2.1, -30], [2.5, -34], [2.66, -66],
      [2.84, 30], [3.1, 30], [3.28, -46], [3.42, -30], [3.6, 34], [4.2, 30], [4.46, -12], [4.66, 0],
    ),
    armR: -34 * slip - 34 * beat * slip + go(
      t, [0, -30], [0.7, -20], [0.86, -10], [1.1, -28, out], [1.64, -34], [1.84, -20], [2.1, -58], [2.5, -46], [2.66, -66],
      [2.84, 30], [3.1, 30], [3.28, -46], [3.42, -30], [3.6, 34], [4.2, 30], [4.46, -12], [4.66, 0],
    ),
    legL: wobble + go(t, [1.72, 0], [1.96, 0], [2.16, 66, out], [2.46, 58], [2.62, 0], [3.14, 0], [3.32, 56], [3.54, 0]),
    legR: wobble + go(t, [0.84, 0], [1.08, 66, out], [1.56, 58], [1.74, 0]),
    toeL: go(t, [2.0, -1], [2.1, 1], [3.7, 1], [3.72, -1]),
    toeR: go(t, [0.86, 1], [0.96, -1], [1.76, -1], [1.88, 1]),
    lines: [
      line(-8, Math.min(-8, x - 8), 0.86, 1.5),
      line(far - 2, Math.max(far - 2, t > 1.98 ? Math.min(x, near) + 8 : far - 2), 1.98, 2.66),
    ],
    chips: [
      ...spray(t, 0.88, 8, 0, RIGHT, true),
      ...spray(t, 1.74, far - 8, 0, LEFT, true),
      ...spray(t, 2.04, far - 2, 0, LEFT.slice(0, 3), true),
      ...spray(t, 3.23, 4, 0, RIGHT, true),
      ...spray(t, 3.24, -4, 0, LEFT.slice(1, 4), true),
      ...spray(t, 3.56, 0, 0, STOMP, true),
    ],
  };
};

/** From the ice back to the snow: the skates are gone in one hop. */
const doff: Scene = (t) => {
  const arms = go(t, [0, 0], [0.09, -30], [0.2, 18, out], [0.42, 0]);
  const legs = go(t, [0.1, 0], [0.2, 24], [0.4, 0]);
  return {
    ...STAND,
    y: hop(t, 0.1, 0.42, 13),
    tall: go(t, [0, 1], [0.09, 0.84], [0.18, 1.08, out], [0.4, 1], [0.47, 0.84, out], [0.58, 1]),
    armL: arms,
    armR: arms,
    legL: legs,
    legR: legs,
    skates: 1 - go(t, [0.16, 0], [0.26, 1]),
    chips: spray(t, 0.18, 0, -8, STOMP, true, 0.55),
  };
};

const CLIPS = { hat, rise, snow, don, skate, doff } as const satisfies Record<string, Scene>;
export type Clip = keyof typeof CLIPS;

/** How long each clip runs, in seconds. */
export const LENGTH: Readonly<Record<Clip, number>> = { hat: 1, rise: 1.75, snow: 5.4, don: 0.7, skate: 4.8, doff: 0.58 };

export const lengthOf = (clips: readonly Clip[]) => clips.reduce((sum, clip) => sum + LENGTH[clip], 0);

/**
 * The pose at a moment of a run of clips. Past the end it is how the last one
 * rests, and what one clip threw up goes on falling into the next.
 */
export const poseAt = (clips: readonly Clip[], t: number, room: Room = FULL_ROOM): Pose => {
  let left = Math.max(0, t);
  let i = 0;
  while (i < clips.length - 1 && left >= LENGTH[clips[i]!]) left -= LENGTH[clips[i++]!];
  const clip = clips[i]!;
  const before = clips[i - 1];
  const pose = CLIPS[clip](Math.min(left, LENGTH[clip]), room);
  if (!before || left >= 1) return pose;
  return { ...pose, chips: [...pose.chips, ...CLIPS[before](LENGTH[before] + left, room).chips] };
};
