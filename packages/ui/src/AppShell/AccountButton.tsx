/**
 * The signed-in reader at the end of a top bar: their face, as the way to
 * their own account, with a count of what waits on them on its corner.
 */

import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { Count } from '../Count/index.js';
import { Tooltip } from '../Tooltip/index.js';
import { cx } from '../utils/cx.js';

interface AccountButtonOwnProps {
  /** The reader's face, normally an `Avatar` (`size="md"`). Decoration: `label` names the control. */
  avatar: ReactNode;
  /** Who it is and where it goes: "Dana Reyes, your account". The control's name and its tooltip. */
  label: string;
  /** What waits on the reader, the accent badge on the face's corner. Nothing, `0` or `''` draws none. */
  count?: number | string | undefined;
  /** The count in words, read after the label: "2 things to check". Defaults to the count alone. */
  countLabel?: string | undefined;
  /** The reader is on their account page: read as `aria-current="page"`, drawn as the accent ring. */
  current?: boolean | undefined;
  className?: string | undefined;
}

type OwnKeys = keyof AccountButtonOwnProps | 'children' | 'aria-label' | 'aria-current';

/** The face as a button: it opens a menu, or a page through the caller's router. */
export interface AccountButtonButtonProps
  extends AccountButtonOwnProps,
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, OwnKeys> {
  href?: undefined;
  ref?: Ref<HTMLButtonElement> | undefined;
}

/** The face as a link to the account page. */
export interface AccountButtonLinkProps
  extends AccountButtonOwnProps,
    Omit<AnchorHTMLAttributes<HTMLAnchorElement>, OwnKeys> {
  href: string;
  ref?: Ref<HTMLAnchorElement> | undefined;
}

export type AccountButtonProps = AccountButtonButtonProps | AccountButtonLinkProps;

/**
 * The reader's face in the top bar's `account` slot (`AppShell.AccountButton`).
 *
 * THE BADGE IS SAID, NOT ONLY DRAWN: the count joins the control's name after
 * the label, in `countLabel`'s words, and the drawing is hidden. A tooltip
 * shows a pointer the same name.
 *
 * Anything else a menu hands its trigger (`aria-expanded`, a ref, a press
 * handler) lands on the control, so it can open the reader's own menu.
 */
export function AccountButton({ avatar, label, count, countLabel, current = false, className, ...rest }: AccountButtonProps) {
  const counted = count !== undefined && count !== 0 && count !== '';
  const name = counted ? `${label}, ${countLabel ?? String(count)}` : label;
  const classes = cx('crewlet-account-button', className);
  const inside = (
    <>
      <span className="crewlet-account-button__face" aria-hidden>
        {avatar}
      </span>
      {counted ? (
        <span className="crewlet-account-button__badge" aria-hidden>
          <Count value={count} tone="attention" />
        </span>
      ) : null}
    </>
  );
  const control =
    rest.href !== undefined ? (
      <a {...rest} className={classes} aria-label={name} aria-current={current ? 'page' : undefined}>
        {inside}
      </a>
    ) : (
      <button
        type="button"
        {...rest}
        className={classes}
        aria-label={name}
        aria-current={current ? 'page' : undefined}
      >
        {inside}
      </button>
    );
  return (
    <Tooltip content={name} describes={false} placement="bottom">
      {control}
    </Tooltip>
  );
}
