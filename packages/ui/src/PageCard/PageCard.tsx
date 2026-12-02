import { useId, type HTMLAttributes, type ReactNode } from 'react';
import { GlobeGlyph, Maximize2Glyph } from '@crewlethq/icons/glyphs';
import { IconButton } from '../IconButton/index.js';
import { Spinner } from '../Spinner/index.js';
import { cx } from '../utils/cx.js';

/** The state a page is in, as its status dot draws it. The words carry the meaning. */
export type PageCardTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/** A small still of the page. */
export interface PageCardThumbnail {
  /**
   * The image: a `data:image/png` or `data:image/jpeg` address, a `blob:`
   * address, or an `https:` one. Anything else is not drawn.
   */
  src: string;
  /** What the still shows, for a reader who cannot see it. */
  alt: string;
}

/** The card's one control, which brings the page forward where it is open. */
export interface PageCardAction {
  /** What it does, in words: "Show the browser". The button's name and its tooltip. */
  label: string;
  onPress: () => void;
  /** The glyph on the button; the expand glyph by default. */
  icon?: ReactNode;
  /** Why it cannot be pressed now, said on the button. */
  disabledReason?: string | undefined;
}

export interface PageCardProps extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> {
  /** The page's title, one line, cut at its end. */
  title: string;
  /** The site the page is on, as a host name: "appstoreconnect.apple.com". */
  site: string;
  /** The site's small mark before its name. Decorative: the name says it. A globe by default. */
  mark?: ReactNode;
  /** A small still of the page, kept by the application and never fetched by the card. */
  thumbnail?: PageCardThumbnail | undefined;
  /** The page is loading: a spinner stands over the still, and the card says so. */
  loading?: boolean | undefined;
  /** Said while `loading`. "Loading" by default. */
  loadingLabel?: string | undefined;
  /** The page's state in words, beside the site: "Waiting for you". */
  status?: string | undefined;
  /** The state's tone, which colours the status dot. */
  statusTone?: PageCardTone | undefined;
  /** The one control, at the card's end. */
  action?: PageCardAction | undefined;
}

/** The addresses a still may come from: an image inlined, a blob, or a secure page. */
const SAFE_STILL = /^(?:data:image\/(?:png|jpeg);base64,|blob:|https:\/\/)/i;

/** Whether a still's address is one the card draws. */
export function pageCardStill(src: string): boolean {
  return SAFE_STILL.test(src.trim());
}

/**
 * A page somebody has open elsewhere, as a chat shows it: its title, the
 * site it is on, a small still of it, and one control that brings it forward.
 *
 * NOT A LINK. The page is already open in another surface (an application's
 * own browser, a window beside this one), so the card names it and offers to
 * show it rather than to load it again. Where a page should be opened, the
 * unfurl is `LinkCard`.
 *
 * A REGION NAMED BY ITS TITLE. The card is an `article` labelled by the
 * page's title and described by its site and status, so a reader moving by
 * landmarks hears "App Store Connect, article, appstoreconnect.apple.com,
 * Waiting for you". The still is an image with the words it is given; a
 * still whose address is not an inlined image, a blob or a secure page is
 * left out, and the card keeps its shape without it.
 *
 * NOTHING IS FETCHED BY THE CARD. The still is what the application holds; a
 * card never reaches a site to draw its page.
 */
export function PageCard({
  title,
  site,
  mark,
  thumbnail,
  loading = false,
  loadingLabel = 'Loading',
  status,
  statusTone = 'neutral',
  action,
  className,
  ...rest
}: PageCardProps) {
  const id = useId();
  const ids = { title: `${id}-title`, site: `${id}-site`, status: `${id}-status` };
  const still = thumbnail && pageCardStill(thumbnail.src) ? thumbnail : null;
  const said = loading ? loadingLabel : status;
  const describedBy = [ids.site, said ? ids.status : null].filter(Boolean).join(' ');
  return (
    <article
      {...rest}
      className={cx('crewlet-page-card', `crewlet-page-card--${statusTone}`, loading && 'crewlet-page-card--loading', className)}
      aria-labelledby={ids.title}
      aria-describedby={describedBy}
      aria-busy={loading || undefined}
    >
      <span className="crewlet-page-card__still">
        {still ? (
          <img className="crewlet-page-card__image" src={still.src} alt={still.alt} draggable={false} />
        ) : (
          <span className="crewlet-page-card__blank" aria-hidden="true">
            {mark ?? <GlobeGlyph size="sm" />}
          </span>
        )}
        {loading ? (
          <span className="crewlet-page-card__spinner" aria-hidden="true">
            <Spinner size="xs" />
          </span>
        ) : null}
      </span>
      <span className="crewlet-page-card__text">
        <span id={ids.title} className="crewlet-page-card__title">
          {title}
        </span>
        <span className="crewlet-page-card__line">
          <span id={ids.site} className="crewlet-page-card__site">
            <span className="crewlet-page-card__mark" aria-hidden="true">
              {mark ?? <GlobeGlyph size="xs" />}
            </span>
            {site}
          </span>
          {said ? (
            <span id={ids.status} className="crewlet-page-card__status">
              <span className="crewlet-page-card__dot" aria-hidden="true" />
              {said}
            </span>
          ) : null}
        </span>
      </span>
      {action ? (
        <IconButton
          className="crewlet-page-card__action"
          size="sm"
          variant="ghost"
          label={action.label}
          icon={action.icon ?? <Maximize2Glyph size="sm" />}
          disabledReason={action.disabledReason}
          onClick={action.onPress}
        />
      ) : null}
    </article>
  );
}
