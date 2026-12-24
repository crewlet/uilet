/**
 * A Christmas pose as the attributes of the drawing's parts, one record per
 * `data-part`. A pure function, so a frame is written straight to the
 * elements and React never renders one.
 *
 * Two units meet here: the scene's (christmasScenes.ts), and the mark's own,
 * which Crewlet's body, limbs, face and skates are drawn in.
 */

import { STAND, type Pose } from './christmasScenes.js';

type Attributes = Readonly<Record<string, string | number>>;
export type Drawing = Readonly<Record<string, Attributes>>;

/** The mark's units in one of the scene's, and the point of the mark that rests on the scene's origin. */
const UNIT = 21;
export const FEET = { x: 760, y: 842.7 } as const;

/** Places the scene on the mark, and the mark back on the scene. */
export const SCENE = `translate(${FEET.x} ${FEET.y}) scale(${UNIT})`;
export const ON_SCENE = `scale(${1 / UNIT}) translate(${-FEET.x} ${-FEET.y})`;

/** Lengths on the screen, in scene units, from a scale in pixels per unit of the mark. */
export const inScene = (pixels: number, scale: number) => pixels / (scale * UNIT);

/** How many bits of snow and ice can be in the air at once. */
export const CHIPS = 44;

/** The mark's face: the gap round its visor, the visor, and the two eyes. */
const GAP = { left: 530.1, top: 290.9, right: 979.2, bottom: 530.2 };
const VISOR = { left: 546, top: 303.3, right: 966.3, bottom: 517.2 };
const EYES = { middles: [633, 894.3], y: 415.7, w: 34.6, h: 66.3 };

/** Everything Crewlet reaches, which the face is cut out of. */
const REACH = 'M-600 -600H2100V1700H-600Z';

/** The skate under each foot, in the mark's units. */
const SOLES = { left: 584.2, right: 934.7 };

/** The head turns as a drum of this radius with the face wrapped round it. */
const DRUM = 358;
const FAR_SIDE = Math.PI / 2;
const angleOf = (x: number) => Math.asin((x - FEET.x) / DRUM);
const turned = (x: number, turn: number) =>
  FEET.x + DRUM * Math.sin(Math.min(FAR_SIDE, Math.max(-FAR_SIDE, angleOf(x) + turn)));

const HIDDEN: Attributes = { display: 'none' };
const shown = (attributes: Attributes = {}): Attributes => ({ display: 'inline', ...attributes });

const round = (value: number) => Math.round(value * 100) / 100;
const move = (x: number, y: number) => `translate(${round(x)} ${round(y)})`;
const scale = (x: number, y = x) => `scale(${round(x)} ${round(y)})`;
const rotate = (degrees: number, x = 0, y = 0) => `rotate(${round(degrees)} ${round(x)} ${round(y)})`;
const place = (...steps: string[]): Attributes => ({ transform: steps.join(' ') });
const box = (left: number, top: number, right: number, bottom: number) =>
  `M${round(left)} ${round(top)}H${round(right)}V${round(bottom)}H${round(left)}Z`;

/** Crewlet's clip path: the face is cut through all of it, so what is behind shows, as it does on the mark. */
function faceOf(turn: number, eyes: number): string {
  let d = REACH;
  // From behind there is no face.
  if (Math.cos(turn) <= -0.6) return d;
  for (const { left, top, right, bottom } of [GAP, VISOR]) d += box(turned(left, turn), top, turned(right, turn), bottom);
  for (const middle of EYES.middles) {
    const front = Math.cos(angleOf(middle) + turn) / Math.cos(angleOf(middle));
    if (front <= 0.14) continue;
    const x = turned(middle, turn);
    const w = EYES.w * Math.min(1.1, front);
    d += box(x - w, EYES.y - EYES.h * eyes, x + w, EYES.y + EYES.h * eyes);
  }
  return d;
}

/** The mark's own eyes as they shut: the visor's colour over them, from above and from below. */
function lidsOf(eyes: number): string {
  const [w, h] = [EYES.w + 5, EYES.h + 5];
  const open = EYES.h * eyes;
  return EYES.middles
    .map((x) => box(x - w, EYES.y - h, x + w, EYES.y - open) + box(x - w, EYES.y + open, x + w, EYES.y + h))
    .join('');
}

const JOINTED = ['x', 'y', 'lean', 'tall', 'turn', 'armL', 'armR', 'legL', 'legR', 'skates'] as const;

/** Whether Crewlet stands exactly as the mark does, which the mark itself then draws, blinks included. */
const isMark = (pose: Pose) => JOINTED.every((key) => pose[key] === STAND[key]);

function crewletParts(pose: Pose): Drawing {
  if (isMark(pose)) {
    return { mark: shown(), lids: pose.eyes < 1 ? shown({ d: lidsOf(pose.eyes) }) : HIDDEN, crewlet: HIDDEN };
  }
  const cos = Math.cos(pose.turn);
  const sin = Math.sin(pose.turn);
  // Seen from the side the body is a little narrower, and the limbs fold in.
  const thin = 1 - 0.13 * sin * sin;
  const squeeze = (by: number) => `${move(FEET.x * (1 - by), 0)} ${scale(by, 1)}`;
  const inward = 176 * (1 - cos);
  const skate = (x: number, toe: number) =>
    pose.skates > 0.02
      ? shown(place(move(x, FEET.y), scale(-Math.sign(toe || 1) * Math.max(0.5, Math.abs(toe)) * pose.skates, pose.skates)))
      : HIDDEN;
  // A skate stands inside the outline of the foot it is on, so the outline goes.
  const edge = pose.skates > 0.5 ? HIDDEN : shown();
  return {
    mark: HIDDEN,
    crewlet: shown(place(...stance(pose))),
    trunk: place(squeeze(thin)),
    face: { d: faceOf(Math.atan2(sin, cos), pose.eyes), ...place(squeeze(thin)) },
    arms: place(squeeze(cos)),
    armL: place(rotate(pose.armL, 465.3, 579.5)),
    armR: place(rotate(-pose.armR, 1054.7, 579.5)),
    footL: place(move(inward, 0), rotate(pose.legL, 584.2, 700.6)),
    footR: place(move(-inward, 0), rotate(-pose.legR, 934.7, 700.6)),
    edgeL: edge,
    edgeR: edge,
    skateL: skate(SOLES.left, pose.toeL),
    skateR: skate(SOLES.right, pose.toeR),
  };
}

/** Where Crewlet stands, how it leans, and how it is stretched: what is squashed is also wider. */
const stance = ({ x, y, skates, lean, foot, tall }: Pose) => [
  move(x, y - 3.6 * skates),
  rotate(lean, foot),
  scale(1 / Math.sqrt(tall), tall),
];

/** The hat, on Crewlet's head, in the air or on the snowman. `before` is the pose a moment ago, which its tip lags behind. */
function hatParts(pose: Pose, before: Pose): Drawing {
  const cos = Math.cos(pose.turn);
  const limit = (value: number, most: number) => Math.max(-most, Math.min(most, value));
  const drag = limit((before.x - pose.x) * 1.5, 26) + limit((pose.y - before.y) * 2.2, 20);
  if (pose.hat) {
    const { x, y, turn, size } = pose.hat;
    return {
      hat: shown(place(move(x, y), rotate(turn), scale(size))),
      cone: place(scale(1)),
      tip: place(rotate(pose.tip + drag * 0.4, 3, -14)),
    };
  }
  const thin = 1 - 0.13 * Math.sin(pose.turn) ** 2;
  return {
    hat: shown(place(...stance(pose), move(0, -26), scale(thin, 1))),
    cone: place(scale(Math.sign(cos || 1) * Math.max(0.42, Math.abs(cos)), 1)),
    tip: place(rotate(pose.tip + drag, 3, -14)),
  };
}

function snowmanParts(pose: Pose): Drawing {
  const [base, middle, head] = pose.balls;
  const ball = (i: number) => {
    const at = pose.balls[i];
    return at && at.w > 0.2 ? shown(place(move(at.x, at.y), rotate(at.turn), scale(at.w, at.h))) : HIDDEN;
  };
  const nose = pose.nose
    ? shown(place(rotate(pose.sway, base?.x ?? 0), move(pose.nose.x, pose.nose.y)))
    : HIDDEN;
  if (!base) return { snowman: HIDDEN, nose };
  const parts: Record<string, Attributes> = {
    snowman: shown(place(rotate(pose.sway, base.x))),
    drift: pose.drift > 0.02 ? shown(place(move(base.x, 0), scale(17.5 * pose.drift, 4.4 * pose.drift))) : HIDDEN,
    ball0: ball(0),
    ball1: ball(1),
    ball2: ball(2),
    look: HIDDEN,
    twigs: HIDDEN,
    nose,
  };
  if (!middle || !head) return parts;
  const button = (i: 0 | 1) =>
    pose.buttons[i] > 0.02 ? shown(place(move(middle.x + 2, middle.y - 1.6 + 5.4 * i), scale(pose.buttons[i]))) : HIDDEN;
  return {
    ...parts,
    look: shown(),
    see: pose.face > 0.04 ? shown(place(move(head.x + 1.4, head.y + 0.4), scale(1, pose.face))) : HIDDEN,
    button0: button(0),
    button1: button(1),
    twigs: pose.twigs > 0.01 ? shown() : HIDDEN,
    twigL: place(move(middle.x - 8.4, middle.y), scale(pose.twigs)),
    twigR: place(move(middle.x + 8.4, middle.y), scale(pose.twigs)),
  };
}

function groundParts(pose: Pose): Drawing {
  const parts: Record<string, Attributes> = {};
  for (let i = 0; i < 2; i += 1) {
    const [from, to, strong] = pose.lines[i] ?? [0, 0, 0];
    parts[`line${i}`] = strong > 0 ? shown({ d: `M${round(from)} -0.6H${round(to)}`, opacity: round(strong) }) : HIDDEN;
  }
  for (let i = 0; i < CHIPS; i += 1) {
    const chip = pose.chips[i];
    parts[`chip${i}`] = chip
      ? shown({
          class: chip.ice ? 'crewlet-christmas__ice' : 'crewlet-christmas__snow',
          opacity: round(chip.fade),
          ...place(move(chip.x, chip.y), scale(chip.size / 2)),
        })
      : HIDDEN;
  }
  return parts;
}

/** Every part's attributes in a pose. */
export const drawingOf = (pose: Pose, before: Pose = pose): Drawing => ({
  ...crewletParts(pose),
  ...hatParts(pose, before),
  ...snowmanParts(pose),
  ...groundParts(pose),
  // What the pointer can rest on: Crewlet, and the snowman beside it.
  hit: pose.balls.length > 0 ? { x: -62, width: 93 } : { x: -31, width: 62 },
});
