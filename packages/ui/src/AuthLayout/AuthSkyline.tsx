import { cx } from '../utils/cx.js';

/**
 * The skyline's towers, `[x, width, height]` in the drawing's units, standing
 * on its ground from the left edge. A fixed table, not a generator: the server
 * and the client draw the same city, and a template can copy its markup.
 */
const TOWERS: readonly (readonly [x: number, width: number, height: number])[] = [
  [8, 28, 40], [58, 54, 88], [124, 44, 54], [182, 54, 56], [244, 56, 86], [308, 40, 60],
  [362, 38, 162], [410, 60, 50], [478, 32, 60], [524, 56, 42], [602, 48, 102], [668, 64, 102],
  [754, 58, 40], [820, 40, 74], [866, 30, 126], [908, 44, 80], [974, 54, 112], [1038, 40, 46],
  [1086, 62, 62], [1156, 52, 64], [1214, 54, 152], [1282, 58, 106], [1362, 32, 88], [1410, 60, 160],
  [1490, 50, 160], [1562, 48, 134], [1616, 46, 64], [1680, 48, 124], [1750, 48, 134], [1810, 52, 120],
  [1876, 38, 54], [1920, 28, 156], [1968, 50, 40], [2034, 50, 116], [2106, 38, 164], [2160, 58, 102],
  [2238, 32, 166], [2284, 48, 48], [2344, 36, 132], [2400, 54, 108], [2476, 50, 120],
];

/**
 * The drawing's size: as wide as a large screen, as tall as its tallest tower and a little sky.
 * AuthLayout.css repeats both in the skyline's `aspect-ratio` and `min-height`: change them together.
 */
const AUTH_SKYLINE_WIDTH = 2560;
const AUTH_SKYLINE_HEIGHT = 168;

/** One window every 10 units both ways: 4 wide (the stroke) and 5 tall (the dash). */
const PITCH = 10;
const PANE = 5;
/** The lights come on left to right, in this many bands of the drawing's width. */
export const AUTH_SKYLINE_BANDS = 10;

/** Whether a window is one of the lit ones: a fixed hash, so about a third light, the same third every time. */
function lights(tower: number, column: number, row: number): boolean {
  let hash = Math.imul(tower + 1, 0x9e3779b1) ^ Math.imul(column + 1, 0x85ebca6b) ^ Math.imul(row + 1, 0xc2b2ae35);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  hash ^= hash >>> 13;
  return (hash >>> 0) % 100 < 36;
}

/**
 * The three drawings, as path data: the towers' silhouettes, every window as a
 * dashed column, and the lit windows by band. A run of lit windows in one
 * column is one dashed segment.
 */
function draw() {
  const ground = AUTH_SKYLINE_HEIGHT;
  const band = AUTH_SKYLINE_WIDTH / AUTH_SKYLINE_BANDS;
  let towers = '';
  let windows = '';
  const lit: string[] = Array.from({ length: AUTH_SKYLINE_BANDS }, () => '');
  TOWERS.forEach(([x, width, height], tower) => {
    towers += `M${x} ${ground}V${ground - height}h${width}V${ground}z`;
    const columns = Math.floor((width - 6) / PITCH);
    const rows = Math.floor((height - 16) / PITCH);
    const inset = (width - (columns * PITCH - 6)) / 2;
    const top = ground - height + 8;
    for (let column = 0; column < columns; column += 1) {
      const at = x + inset + column * PITCH + 2;
      windows += `M${at} ${top}v${rows * PITCH - PANE}`;
      let run = 0;
      for (let row = 0; row <= rows; row += 1) {
        if (row < rows && lights(tower, column, row)) {
          run += 1;
          continue;
        }
        if (run > 0) lit[Math.floor(at / band)] += `M${at} ${top + (row - run) * PITCH}v${run * PITCH - PANE}`;
        run = 0;
      }
    }
  });
  return { towers, windows, lit };
}

const DRAWING = draw();

export interface AuthSkylineProps {
  /** The windows are lit: the reader is signed in. */
  lit?: boolean | undefined;
}

/**
 * A row of towers along the foot of the sign-in page, decoration only: hidden
 * from assistive technology, nothing focusable, no script. Its windows are
 * dark while a reader signs in and light, left to right, once they are in.
 * The geometry is markup and the colours are the stylesheet's tokens, so a
 * server template that copies this markup draws the same city.
 */
export function AuthSkyline({ lit = false }: AuthSkylineProps) {
  return (
    <div className={cx('crewlet-auth-layout__backdrop', lit && 'crewlet-auth-layout__backdrop--lit')} aria-hidden="true">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="crewlet-auth-layout__skyline"
        viewBox={`0 0 ${AUTH_SKYLINE_WIDTH} ${AUTH_SKYLINE_HEIGHT}`}
        preserveAspectRatio="xMinYMax slice"
        focusable="false"
      >
        <path className="crewlet-auth-layout__towers" d={DRAWING.towers} />
        <path className="crewlet-auth-layout__windows" d={DRAWING.windows} fill="none" strokeWidth="4" strokeDasharray="5 5" />
        <g className="crewlet-auth-layout__lights" fill="none" strokeWidth="4" strokeDasharray="5 5">
          {DRAWING.lit.map((d, band) => (
            <path key={band} d={d} />
          ))}
        </g>
      </svg>
    </div>
  );
}
