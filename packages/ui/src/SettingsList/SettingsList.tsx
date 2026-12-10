import { createElement, useId, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { TriangleAlertGlyph } from '@crewlethq/icons/glyphs';
import { Button } from '../Button/index.js';
import { useEscapeWithin } from '../Layer/index.js';
import { cx } from '../utils/cx.js';
import { returnFocus } from '../utils/focusModality.js';
import { headingTag, useHeadingLevel, type HeadingLevel } from '../utils/headingLevel.js';
import { VisuallyHidden } from '../VisuallyHidden/index.js';

export interface SettingsListProps extends HTMLAttributes<HTMLDivElement> {
  /** The settings: `SettingsList.Row` elements. */
  children?: ReactNode;
}

/**
 * A page of settings as a list of rows between hairlines: each says what the
 * setting is and how it stands, and ends in the one action that changes it.
 *
 * A LIST, NOT A TABLE. `SettingsTable` is the table of many small values with
 * a source column; this is the page of a few settings read one at a time,
 * each with a sentence, where the editor opens inside its own row.
 *
 * NO CARD. The rows stand on the page's own surface and the hairlines are the
 * only chrome, so a page of three lists is three runs of rows rather than
 * three boxes.
 */
export function SettingsList({ className, children, ...rest }: SettingsListProps) {
  return (
    <div {...rest} role="list" className={cx('crewlet-settings-list', className)}>
      {children}
    </div>
  );
}

/** Every string a row draws itself. */
export interface SettingsListRowLabels {
  /**
   * The action that opens and closes the row's editor. One word in both
   * states: `aria-expanded` says which it is, and a name that changed with it
   * would say it twice.
   */
  open: string;
}

export const SETTINGS_LIST_ROW_LABELS: SettingsListRowLabels = { open: 'Edit' };

/** What an editor drawn as a function is handed. */
export interface SettingsListRowRender {
  /** Closes the editor and returns focus to the row's action: a form's Cancel, or its save landing. */
  close: () => void;
}

export interface SettingsListRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What the setting is called. It is a heading, so a reader can move from setting to setting. */
  label: ReactNode;
  /** The heading element. It follows the surrounding heading level by default. */
  headingLevel?: HeadingLevel | undefined;
  /** One or two quiet lines saying what the setting does. */
  description?: ReactNode;
  /** How the setting stands now, beside its name: a tag saying "On". */
  status?: ReactNode;
  /** The value in force, under the description: an address, a plan's name. */
  value?: ReactNode;
  /**
   * The row's editor, revealed inline under the row by its action. As a
   * function it is handed `close`. With an editor, or while held
   * (`disabledReason`), the row draws its own action; otherwise pass `action`.
   */
  children?: ((row: SettingsListRowRender) => ReactNode) | ReactNode;
  /** The row's action when it opens nothing inline: a link drawn as a button ("Manage"). */
  action?: ReactNode;
  /** Whether the editor is open, for a caller that keeps the state. */
  expanded?: boolean | undefined;
  /** Whether the editor starts open, for a caller that leaves the state to the row. */
  defaultExpanded?: boolean | undefined;
  /** Every open and close of the editor. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /**
   * Why the setting cannot be changed now: the row draws its action held,
   * with the reason, and it stays reachable. It needs no editor to hold.
   */
  disabledReason?: string | undefined;
  /** The action's word: "Edit" by default; often "Add", "Expand" or "Set up". */
  labels?: Partial<SettingsListRowLabels> | undefined;
  /** A tile before the text: an `IconTile` for a passkey, a device or a provider. Decoration. */
  tile?: ReactNode;
  /**
   * Why the row wants a second look, as a few words ("New device"): the row
   * is tinted, a warning glyph follows the name, and the words are read with
   * it. Left out, the row is drawn as any other.
   */
  flagged?: string | undefined;
}

/**
 * One setting: its name, a sentence, how it stands, and one action at the
 * row's end.
 *
 * THE ACTION IS A DISCLOSURE. It says `aria-expanded`, names the editor it
 * controls and is named by its word and the setting ("Edit Display name"),
 * the editor is a region named by the setting, and it opens under its own
 * row, so the reader never loses the setting they are changing.
 *
 * ESCAPE INSIDE THE EDITOR closes it and returns focus to the action, unless
 * a control inside answered the key or a layer is open: a select's list or a
 * menu opened from the editor closes first, and the draft stays.
 */
export function SettingsListRow({
  label,
  headingLevel,
  description,
  status,
  value,
  children,
  action,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  disabledReason,
  labels: overrides,
  tile,
  flagged,
  className,
  ...rest
}: SettingsListRowProps) {
  const labels = { ...SETTINGS_LIST_ROW_LABELS, ...overrides };
  const id = useId();
  const level = useHeadingLevel();
  const [own, setOwn] = useState(defaultExpanded);
  const toggle = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const expandable = children !== undefined && children !== null && children !== false;
  const held = disabledReason !== undefined;
  const open = expandable && !held && (expanded ?? own);

  const set = (next: boolean) => {
    if (expanded === undefined) setOwn(next);
    onExpandedChange?.(next);
  };
  const close = () => {
    set(false);
    returnFocus(toggle.current);
  };

  // Heard at the document after everything inside, and not while a layer owns the key.
  useEscapeWithin(editor, close, open);

  const heading = createElement(
    headingTag(headingLevel ?? level),
    { className: 'crewlet-settings-list__label', id: `${id}-label` },
    label,
  );

  const hasTile = tile !== undefined && tile !== null && tile !== false;
  const text = (
    <div className="crewlet-settings-list__text">
      <div className="crewlet-settings-list__titles">
        {heading}
        {flagged ? (
          <>
            <TriangleAlertGlyph size="xs" className="crewlet-settings-list__flag" aria-hidden="true" />
            <VisuallyHidden>, {flagged}</VisuallyHidden>
          </>
        ) : null}
        {status ? <span className="crewlet-settings-list__status">{status}</span> : null}
      </div>
      {description ? <p className="crewlet-settings-list__description">{description}</p> : null}
      {value ? <div className="crewlet-settings-list__value">{value}</div> : null}
    </div>
  );

  return (
    <div
      {...rest}
      role="listitem"
      data-expanded={open ? '' : undefined}
      className={cx('crewlet-settings-list__row', flagged ? 'crewlet-settings-list__row--flagged' : undefined, className)}
    >
      <div className="crewlet-settings-list__main">
        {hasTile ? (
          <div className="crewlet-settings-list__lead">
            <span className="crewlet-settings-list__tile" aria-hidden="true">
              {tile}
            </span>
            {text}
          </div>
        ) : (
          text
        )}
        {expandable || held || action ? (
          <div className="crewlet-settings-list__action">
            {action}
            {expandable || held ? (
              <Button
                ref={toggle}
                id={`${id}-action`}
                type="button"
                variant="secondary"
                size="small"
                aria-expanded={expandable ? open : undefined}
                aria-controls={expandable ? `${id}-editor` : undefined}
                aria-labelledby={`${id}-action ${id}-label`}
                disabledReason={disabledReason}
                tooltip={held}
                onClick={() => {
                  if (!held) set(!open);
                }}
              >
                {labels.open}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {expandable ? (
        <div
          ref={editor}
          id={`${id}-editor`}
          role="region"
          aria-labelledby={`${id}-label`}
          className="crewlet-settings-list__editor"
          hidden={!open}
        >
          {open ? (typeof children === 'function' ? children({ close }) : children) : null}
        </div>
      ) : null}
    </div>
  );
}

SettingsList.Row = SettingsListRow;
