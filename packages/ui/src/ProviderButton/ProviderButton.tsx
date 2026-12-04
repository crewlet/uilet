import { forwardRef } from 'react';
import { VendorMark } from '@crewlethq/icons';
import { Button, type ButtonProps } from '../Button/index.js';
import { cx } from '../utils/cx.js';

/** The identity providers a person can sign in with. */
export type SignInProvider = 'google' | 'github';

/** What pressing the button does, in the words each provider's guidelines allow. */
export type ProviderButtonAction = 'continue' | 'sign-in' | 'sign-up';

/** The provider's own name, as its brand guidelines spell it. */
export const SIGN_IN_PROVIDER_NAMES: Record<SignInProvider, string> = {
  google: 'Google',
  github: 'GitHub',
};

const VERBS: Record<ProviderButtonAction, string> = {
  continue: 'Continue with',
  'sign-in': 'Sign in with',
  'sign-up': 'Sign up with',
};

/** "Continue with Google": the button's whole name. */
export function providerButtonLabel(provider: SignInProvider, action: ProviderButtonAction = 'continue'): string {
  return `${VERBS[action]} ${SIGN_IN_PROVIDER_NAMES[provider]}`;
}

export interface ProviderButtonProps
  extends Omit<ButtonProps, 'variant' | 'leadingIcon' | 'trailingIcon' | 'children' | 'asChild' | 'shortcut'> {
  provider: SignInProvider;
  /** Defaults to `continue`, which reads right on a sign-in and a sign-up screen alike. */
  action?: ProviderButtonAction | undefined;
}

/**
 * A button that starts a sign-in with an identity provider: the provider's own
 * mark, then "Continue with Google".
 *
 * THE MARK IS THE PROVIDER'S, UNCHANGED. Google's "G" keeps its four colours
 * and GitHub's mark takes the text colour, as each provider's brand guidelines
 * ask, and the mark sits before the provider's name, never alone. It is
 * decoration to a screen reader, since the words already name the provider.
 *
 * ALWAYS THE OUTLINE BUTTON. A filled button would put the mark on a fill it
 * was not drawn for, and a sign-in screen's one primary action is its own
 * form's submit. It fills its line, as sign-in buttons stacked under each
 * other do.
 */
export const ProviderButton = forwardRef<HTMLButtonElement, ProviderButtonProps>(function ProviderButton(
  { provider, action = 'continue', block = true, type = 'button', className, ...rest },
  ref,
) {
  return (
    <Button
      ref={ref}
      type={type}
      variant="outline"
      block={block}
      leadingIcon={<VendorMark vendor={provider} size="md" />}
      className={cx('crewlet-provider-button', `crewlet-provider-button--${provider}`, className)}
      {...rest}
    >
      {providerButtonLabel(provider, action)}
    </Button>
  );
});
