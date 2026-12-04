import {
  createElement,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Button } from '../Button/index.js';
import { cx } from '../utils/cx.js';
import { returnFocus } from '../utils/focusModality.js';
import { headingTag, useHeadingLevel, type HeadingLevel } from '../utils/headingLevel.js';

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
  /** The action that opens the row's editor. */
  open: string;
  /** The same action while the editor is open. */
  close: string;
}

export const SETTINGS_LIST_ROW_LABELS: SettingsListRowLabels = { open: 'Edit', close: 'Close' };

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
   * function it is handed `close`. With an editor the row draws its own
   * action; without one, pass `action`.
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
  /** Why the editor cannot be opened now: said on the action, which stays reachable. */
  disabledReason?: string | undefined;
  /** The action's words: "Edit" and "Close" by default; `open` is often "Add", "Expand" or "Manage". */
  labels?: Partial<SettingsListRowLabels> | undefined;
}

/**
 * One setting: its name, a sentence, how it stands, and one action at the
 * row's end.
 *
 * THE ACTION IS A DISCLOSURE. It says `aria-expanded` and names the editor it
 * controls, the editor is a region named by the setting, and it opens under
 * its own row, so the reader never loses the setting they are changing.
 * Escape inside the editor closes it and returns focus to the action.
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
  className,
  ...rest
}: SettingsListRowProps) {
  const labels = { ...SETTINGS_LIST_ROW_LABELS, ...overrides };
  const id = useId();
  const level = useHeadingLevel();
  const [own, setOwn] = useState(defaultExpanded);
  const toggle = useRef<HTMLButtonElement>(null);
  const expandable = children !== undefined && children !== null && children !== false;
  const open = expandable && (expanded ?? own);
  const held = disabledReason !== undefined;

  const set = (next: boolean) => {
    if (expanded === undefined) setOwn(next);
    onExpandedChange?.(next);
  };
  const close = () => {
    set(false);
    returnFocus(toggle.current);
  };

  // Escape closes the editor unless a control inside it answered the key first.
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };

  const heading = createElement(
    headingTag(headingLevel ?? level),
    { className: 'crewlet-settings-list__label', id: `${id}-label` },
    label,
  );

  return (
    <div
      {...rest}
      role="listitem"
      data-expanded={open ? '' : undefined}
      className={cx('crewlet-settings-list__row', className)}
    >
      <div className="crewlet-settings-list__main">
        <div className="crewlet-settings-list__text">
          <div className="crewlet-settings-list__titles">
            {heading}
            {status ? <span className="crewlet-settings-list__status">{status}</span> : null}
          </div>
          {description ? <p className="crewlet-settings-list__description">{description}</p> : null}
          {value ? <div className="crewlet-settings-list__value">{value}</div> : null}
        </div>
        {expandable || action ? (
          <div className="crewlet-settings-list__action">
            {action}
            {expandable ? (
              <Button
                ref={toggle}
                type="button"
                variant="secondary"
                size="small"
                aria-expanded={open}
                aria-controls={`${id}-editor`}
                aria-describedby={`${id}-label`}
                disabledReason={disabledReason}
                tooltip={held}
                onClick={() => {
                  if (!held) set(!open);
                }}
              >
                {open ? labels.close : labels.open}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {expandable ? (
        // The editor's own key: Escape closes it, as it closes any disclosure.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <div
          id={`${id}-editor`}
          role="region"
          aria-labelledby={`${id}-label`}
          className="crewlet-settings-list__editor"
          hidden={!open}
          onKeyDown={keys}
        >
          {open ? (typeof children === 'function' ? children({ close }) : children) : null}
        </div>
      ) : null}
    </div>
  );
}

SettingsList.Row = SettingsListRow;
