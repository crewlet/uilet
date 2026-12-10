import { forwardRef } from 'react';
import { VendorMark } from '@crewlethq/icons';
import { Button, type ButtonProps } from '../Button/index.js';
import { cx } from '../utils/cx.js';

/** The identity providers a person can sign in with. */
export type SignInProvider = 'google' | 'github';

/** What pressing the button does, in the words each provider's guidelines allow. */
export type ProviderButtonAction = 'continue' | 'sign-in' | 'sign-up';

/** Whose look the button wears: the kit's outline button, or each provider's own sign-in branding. */
export type ProviderButtonBrand = 'kit' | 'provider';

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
  /**
   * `kit` (the default) is the kit's outline button. `provider` follows each
   * provider's current sign-in guidance: Google's own button colours per theme,
   * its gradient G and its geometry, and GitHub's current mark in GitHub's
   * colours on a neutral button of the same size. `size` does not apply to it.
   */
  brand?: ProviderButtonBrand | undefined;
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
 * THE OUTLINE BUTTON BY DEFAULT. A filled button would put the mark on a fill
 * it was not drawn for, and a sign-in screen's one primary action is its own
 * form's submit. It fills its line, as sign-in buttons stacked under each
 * other do.
 *
 * `brand="provider"` draws each provider's own sign-in branding instead, and
 * works without script: README.md, "Provider sign-in buttons", spells the
 * static markup a server-rendered page writes for it.
 */
export const ProviderButton = forwardRef<HTMLButtonElement, ProviderButtonProps>(function ProviderButton(
  { provider, action = 'continue', brand = 'kit', block = true, type = 'button', className, ...rest },
  ref,
) {
  const branded = brand === 'provider';
  return (
    <Button
      ref={ref}
      type={type}
      // The neutral button under the provider's own colours (ProviderButton.css).
      variant={branded ? 'secondary' : 'outline'}
      block={block}
      leadingIcon={
        branded ? (
          <VendorMark vendor={`${provider}-sign-in`} size="lg" className="crewlet-provider-button__mark" />
        ) : (
          <VendorMark vendor={provider} size="md" />
        )
      }
      className={cx(
        'crewlet-provider-button',
        `crewlet-provider-button--${provider}`,
        branded && 'crewlet-provider-button--branded',
        className,
      )}
      {...rest}
    >
      {providerButtonLabel(provider, action)}
    </Button>
  );
});
