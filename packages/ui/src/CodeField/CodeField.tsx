import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { FormField } from '../Input/index.js';
import { useFocusModality } from '../utils/focusModality.js';

/** How many digits the field takes. Its cells, its pattern and its gap after the third are drawn for six. */
export const CODE_FIELD_LENGTH = 6;

/** `lg` is a sign-in form's field (`--size-control-lg`); `md` sits in a form row or a dialog (`--size-control-md`). */
export type CodeFieldSize = 'md' | 'lg';

export interface CodeFieldProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    | 'size'
    | 'type'
    | 'inputMode'
    | 'autoComplete'
    | 'pattern'
    | 'maxLength'
    | 'minLength'
    | 'required'
    | 'spellCheck'
    | 'children'
  > {
  /** What the field is called. Kept for assistive technology with `hideLabel`. */
  label: ReactNode;
  hideLabel?: boolean | undefined;
  /** Where the code was sent, or how long it lasts. */
  helper?: ReactNode;
  /** Why the last code was refused. Marks the field invalid and is read with it. */
  error?: ReactNode;
  size?: CodeFieldSize | undefined;
}

/**
 * A one-time code, typed into six cells with a gap after the third.
 *
 * ONE INPUT, NOT SIX. The cells are drawn under a single text field, so a
 * paste, the code a phone offers from a message or a mail, a password manager
 * and a screen reader all meet one field holding one value. The digits stand
 * in the cells by CSS alone, so a server-rendered page draws the same field
 * with no script: see the static markup in the package README, which the
 * tests hold equal to this component's output.
 */
export const CodeField = forwardRef<HTMLInputElement, CodeFieldProps>(function CodeField(
  { label, hideLabel, helper, error, size = 'lg', id, className, 'aria-describedby': describedBy, ...rest },
  ref,
) {
  useFocusModality();
  return (
    <FormField
      label={label}
      hideLabel={hideLabel}
      helper={helper}
      error={error}
      htmlFor={id}
      describedBy={describedBy}
      className={className}
    >
      {(field) => (
        <div className={`crewlet-code-field crewlet-code-field--${size}`}>
          <span className="crewlet-code-field__cells" aria-hidden="true">
            {Array.from({ length: CODE_FIELD_LENGTH }, (_, cell) => (
              <span key={cell} className="crewlet-code-field__cell" />
            ))}
          </span>
          <input
            ref={ref}
            {...rest}
            className="crewlet-code-field__control"
            id={field.id}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern={`[0-9]{${CODE_FIELD_LENGTH}}`}
            maxLength={CODE_FIELD_LENGTH}
            required
            spellCheck={false}
            aria-invalid={field.invalid || undefined}
            aria-describedby={field.describedBy}
          />
        </div>
      )}
    </FormField>
  );
});
