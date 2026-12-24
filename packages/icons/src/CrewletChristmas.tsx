import { useEffect, useId, useLayoutEffect, useRef, useState, type SVGProps } from 'react';

import './CrewletChristmas.css';
import { CHIPS, FEET, ON_SCENE, SCENE } from './christmasDrawing.js';
import { perform, type Entrance } from './christmasPlayer.js';
import { CREWLET_MARK } from './generated/crewletMark.js';

export interface CrewletChristmasProps extends Omit<SVGProps<SVGSVGElement>, 'children' | 'ref' | 'viewBox'> {
  /**
   * How Crewlet comes on. `hat`: the mark is there from the start, and a Santa
   * hat drops onto it. `rise`: it comes up from behind the edge its feet stand
   * on. Read when it mounts.
   */
  entrance?: Entrance | undefined;
  /** Plays the entrance and the first scene. `false` starts with the snowman built. Read when it mounts. */
  opening?: boolean | undefined;
  /** Seconds before the entrance. Read when it mounts. */
  delay?: number | undefined;
}

/** Before the first paint. A server has none, and there React 18 warns about a layout effect. */
const useBeforePaint = typeof document === 'undefined' ? useEffect : useLayoutEffect;

const [KEYLINE, BODY] = CREWLET_MARK.paths;
/** The body's own outline, without the hole its visor sits in. */
const OUTLINE = BODY.slice(0, BODY.indexOf('m'));

/**
 * What of the mark belongs to its trunk and to each limb. A limb reaches past
 * its joint, so turning it opens no gap, and the cuts keep clear of the lines
 * they pass, which would leave a faint edge at small sizes.
 */
const CUTS = {
  trunk: 'M292 0H1225V280L1140 442V474H1112V757H1011V731.6H857V757H661V731.6H509V757H404V471H375V436L292 280Z',
  armL: 'M23 280H292L374.7 436V483.7H444V701H23ZM381 543L428 495H502L549 543V627L502 674H428L381 627Z',
  armR: 'M1497 280H1225L1141 440V488H1076V701H1497ZM1139 543L1092 495H1018L971 543V627L1018 674H1092L1139 627Z',
  legL: 'M535 658H634V731H661V870H509V731H535Z',
  legR: 'M884 658H985V731H1011V870H857V731H884Z',
};

/** A box with its corners cut at 45 degrees, as the mark's are. */
const cut = (x: number, y: number, w: number, h: number, c: number) =>
  `M${x + c} ${y}H${x + w - c}L${x + w} ${y + c}V${y + h - c}L${x + w - c} ${y + h}H${x + c}L${x} ${y + h - c}V${y + c}Z`;
const LUMP = cut(-1, -1, 2, 2, 0.58);
const LUMP_SHADE = 'M-0.42 -1L-1 -0.42V0.42L-0.42 1H0.42L0.74 0.68H-0.2L-0.62 0.26V-0.34L-0.12 -1Z';
const BUTTON = cut(-1.3, -1.3, 2.6, 2.6, 0.8);

const NAMES = ['trunk', 'armL', 'armR', 'legL', 'legR'] as const;
type Cut = (typeof NAMES)[number];

/** Everything the scenes use, drawn once and hidden. The player only moves it. */
function Stage({ id, rises, waits }: { id: string; rises: boolean; waits: boolean }) {
  const clip = (name: Cut | 'face' | 'edge') => `${id}-${name}`;
  const cutOut = (name: Cut, edge?: string) => (
    <g clipPath={`url(#${clip(name)})`}>
      <path data-part={edge} d={KEYLINE} />
      <path d={OUTLINE} />
    </g>
  );
  const skate = (name: string) => (
    <g data-part={name} display="none">
      <path className="crewlet-christmas__snow" d="M-52 -100H56V21H-107V-17L-80 -41H-52Z" />
      <path className="crewlet-christmas__shade" d="M-52 -100H56V-67H-52Z" />
      <path className="crewlet-christmas__blade" d="M-74 21V57M27 21V57M-137 34L-114 59H69" />
    </g>
  );
  return (
    // The mark's own violet, as CrewletIcon draws it.
    <g fill="#7c56ff" clipPath={rises ? `url(#${clip('edge')})` : undefined}>
      <defs>
        {/* Nothing is drawn below the edge it comes up from, and the outline under its feet stays off what it stands on. */}
        <clipPath id={clip('edge')}>
          <path d={`M-4000 -4000H5000V${FEET.y}H-4000Z`} />
        </clipPath>
        {NAMES.map((name) => (
          <clipPath key={name} id={clip(name)}>
            <path d={CUTS[name]} />
          </clipPath>
        ))}
        <clipPath id={clip('face')}>
          <path data-part="face" clipRule="evenodd" />
        </clipPath>
      </defs>

      <g transform={SCENE}>
        <path data-part="line0" className="crewlet-christmas__line" display="none" />
        <path data-part="line1" className="crewlet-christmas__line" display="none" />
        <g data-part="snowman" display="none">
          <g data-part="twigs" className="crewlet-christmas__twig">
            <path data-part="twigL" d="M0 0L-10 -9M-6.4 -5.8L-7.2 -10.6" />
            <path data-part="twigR" d="M0 0L9 -8M5.8 -5.2L6.6 -9.8" />
          </g>
          <path data-part="drift" className="crewlet-christmas__snow" d="M-1 0L-0.8 -0.62L-0.5 -1H0.5L0.8 -0.62L1 0Z" />
          {[0, 1, 2].map((i) => (
            <g key={i} data-part={`ball${i}`}>
              <path className="crewlet-christmas__snow" d={LUMP} />
              <path className="crewlet-christmas__shade" d={LUMP_SHADE} />
            </g>
          ))}
          <g data-part="look">
            <path data-part="see" className="crewlet-christmas__coal" d="M-3.6 -3.1H-1.5V0.9H-3.6ZM2 -3.1H4.1V0.9H2Z" />
            <path data-part="button0" d={BUTTON} />
            <path data-part="button1" d={BUTTON} />
          </g>
        </g>
        <path data-part="nose" className="crewlet-christmas__carrot" d="M-1 -1.7L8.6 0.3L-1 1.7Z" display="none" />
      </g>

      <g data-part="mark" display={waits ? 'none' : 'inline'}>
        {CREWLET_MARK.paths.map((d) => (
          <path key={d} d={d} />
        ))}
        <path data-part="lids" display="none" />
      </g>

      <g transform={SCENE}>
        <g data-part="crewlet" display="none">
          <g transform={ON_SCENE} clipPath={`url(#${clip('face')})`}>
            <g data-part="footL">
              {cutOut('legL', 'edgeL')}
              {skate('skateL')}
            </g>
            <g data-part="footR">
              {cutOut('legR', 'edgeR')}
              {skate('skateR')}
            </g>
            <g data-part="arms">
              <g data-part="armL">{cutOut('armL')}</g>
              <g data-part="armR">{cutOut('armR')}</g>
            </g>
            <g data-part="trunk">{cutOut('trunk')}</g>
          </g>
        </g>
        <g data-part="hat" display="none">
          <g data-part="cone">
            <path className="crewlet-christmas__felt" d="M-14.5 -4.5L-10.5 -11.8L-4.5 -16.8L4 -18.5L9.5 -15.5L13 -11L14.5 -4.5Z" />
            <g data-part="tip">
              <path className="crewlet-christmas__felt" d="M-1 -16L4 -18.5L13 -16.3L19.5 -9.8L16.5 -6.5L10.5 -10L4 -10Z" />
              <path className="crewlet-christmas__fold" d="M2.5 -11.5L10.5 -10L16.5 -6.5L18.3 -8.5L12 -12.5L4.5 -13.8Z" />
              <path className="crewlet-christmas__snow" d={cut(14.3, -10.3, 7.5, 7.5, 2.2)} />
            </g>
          </g>
          <path className="crewlet-christmas__snow" d={cut(-17.5, -5.3, 35, 5.8, 1.8)} />
          <path className="crewlet-christmas__shade" d="M-17.5 -1.5V-1.3L-15.7 0.5H15.7L17.5 -1.3V-1.5Z" />
        </g>
        {Array.from({ length: CHIPS }, (_, i) => (
          <path key={i} data-part={`chip${i}`} d={LUMP} display="none" />
        ))}
        <rect data-part="hit" className="crewlet-christmas__hit" fill="none" x="-31" y="-46" width="62" height="46" />
      </g>
    </g>
  );
}

/**
 * The Crewlet mark at Christmas, for the season's own surfaces: a drop-in for
 * `CrewletIcon` that is the mark, and now and then plays. Crewlet gets a Santa
 * hat, builds a snowman and gives it the hat; rest the pointer on it, tap it,
 * or click the link or button it stands in, and it skates, then builds again.
 *
 * It keeps `CrewletIcon`'s box and draws outside it: about one box to the left
 * and one above, less where the window leaves less. It is decoration and
 * hidden from assistive technology, so what surrounds it carries the name. A
 * reader who asked for less motion gets each scene's finished picture.
 */
const CrewletChristmas = ({ entrance = 'hat', opening = true, delay = 1, className, ...rest }: CrewletChristmasProps) => {
  const svg = useRef<SVGSVGElement>(null);
  const id = `crewlet-christmas-${useId().replace(/[^\w-]/g, '')}`;
  const [start] = useState({ entrance, opening, delay });
  // The same element every time: React draws the stage once and leaves it to the player.
  const [stage] = useState(() => <Stage id={id} rises={entrance === 'rise'} waits={entrance === 'rise' && opening} />);
  useBeforePaint(() => (svg.current ? perform(svg.current, start) : undefined), [start]);
  const classes = `crewlet-christmas${className === undefined ? '' : ` ${className}`}`;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1467 978"
      width="1em"
      height="1em"
      aria-hidden="true"
      focusable="false"
      {...rest}
      ref={svg}
      className={classes}
    >
      {stage}
    </svg>
  );
};

export default CrewletChristmas;
