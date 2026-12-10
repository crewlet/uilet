import type { Meta, StoryObj } from '@storybook/react-vite';
import { AuthLayout, Button, Divider, FormField, Input, Link, ProviderButton, Text, type AuthLayoutProps } from '@crewlethq/ui';

const meta: Meta<typeof AuthLayout> = {
  title: 'UI/AuthLayout',
  component: AuthLayout,
  parameters: { layout: 'fullscreen' },
  args: { title: 'Sign in', description: 'Sign in with your login and password.' },
};

export default meta;
type Story = StoryObj<typeof AuthLayout>;

/**
 * The page a sign-in screen is drawn on, outside the application shell: the
 * product's lockup over one card, in a narrow column held near the top, so
 * the form does not jump when an error line appears.
 */
export const SignIn: Story = {
  render: (args) => (
    <AuthLayout {...args}>
      <form aria-label="Sign in" onSubmit={(event) => event.preventDefault()}>
        <FormField label="Login">{(field) => <Input id={field.id} autoComplete="username" width="full" />}</FormField>
        <FormField label="Password">
          {(field) => <Input id={field.id} type="password" autoComplete="current-password" width="full" />}
        </FormField>
        <Button type="submit" variant="primary">
          Sign in
        </Button>
      </form>
      <Text as="p" variant="caption" tone="secondary">
        For first-time setup, or when password sign-in fails, use an API token instead.
      </Text>
    </AuthLayout>
  ),
};

/**
 * A message and its one action: the card's own title and description say it,
 * and the button stands under them, left-aligned like a form's submit.
 */
export const Done: Story = {
  args: { title: 'You’re all set', description: 'Sign in as jane.founder.' },
  render: (args) => (
    <AuthLayout {...args}>
      <Button variant="primary">Sign in</Button>
    </AuthLayout>
  ),
};

/**
 * Sign-in with identity providers above the email form, and the way to the
 * sign-up screen in the footer under the card.
 */
export const WithProviders: Story = {
  args: { title: 'Sign in to your account', description: 'Welcome back. Choose how you want to sign in.' },
  render: (args) => (
    <AuthLayout
      {...args}
      footer={
        <>
          New here? <Link href="#signup">Create an account</Link>
        </>
      }
    >
      <ProviderButton provider="google" />
      <ProviderButton provider="github" />
      <Divider label="or" align="center" />
      <form aria-label="Sign in with email" onSubmit={(event) => event.preventDefault()}>
        <FormField label="Email">
          {(field) => <Input id={field.id} type="email" autoComplete="email" width="full" />}
        </FormField>
        <FormField label="Password" labelAction={<Link href="#forgot">Forgot password?</Link>}>
          {(field) => <Input id={field.id} type="password" autoComplete="current-password" width="full" reveal />}
        </FormField>
        <Button type="submit" variant="primary" block>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  ),
};

const PHONE = {
  phone: { name: 'A phone', styles: { width: '390px', height: '844px' }, type: 'mobile' },
} as const;

const signInForm = (args: AuthLayoutProps) => (
  <AuthLayout {...args}>
    <ProviderButton provider="google" />
    <ProviderButton provider="github" />
    <Divider label="or" align="center" />
    <form aria-label="Sign in with email" onSubmit={(event) => event.preventDefault()}>
      <FormField label="Email">{(field) => <Input id={field.id} type="email" autoComplete="email" width="full" />}</FormField>
      <Button type="submit" variant="primary">
        Email me a code
      </Button>
    </form>
  </AuthLayout>
);

const signedIn = (args: AuthLayoutProps) => <AuthLayout {...args} />;

/**
 * `backdrop="skyline"`: a row of towers along the foot of the page, under the
 * column and never over it. Decoration only (hidden from assistive technology,
 * nothing to focus), drawn in markup and tokens with no script, so a server
 * template draws the same city. Its windows are dark while the reader signs
 * in. Toggle `lit` to watch them come on.
 */
export const Skyline: Story = {
  args: { title: 'Sign in', description: 'Choose how you want to sign in.', backdrop: 'skyline', lit: false },
  render: signInForm,
};

/**
 * `lit` once the reader is in: about a third of the windows take the live
 * state's ink and glow, band by band from the left, once. Under reduced
 * motion they are simply on.
 */
export const SkylineLit: Story = {
  args: { title: 'You’re signed in', description: 'Taking you to your workspace.', backdrop: 'skyline', lit: true },
  render: signedIn,
};

/** The unlit city in the light palette: the raised surface and the border step, quiet on the page. */
export const SkylineLight: Story = { ...Skyline, globals: { theme: 'light' } };

/** The lit city in the light palette. */
export const SkylineLitLight: Story = { ...SkylineLit, globals: { theme: 'light' } };

/** The lit city in the dark palette. */
export const SkylineLitDark: Story = { ...SkylineLit, globals: { theme: 'dark' } };

/**
 * On a phone the city is drawn at two thirds, from the start edge, so the
 * first towers show whole; a form taller than the window scrolls to it.
 */
export const SkylinePhone: Story = {
  ...Skyline,
  parameters: { viewport: { options: PHONE } },
  globals: { viewport: { value: 'phone' } },
};

/** The lit city on a phone. */
export const SkylineLitPhone: Story = {
  ...SkylineLit,
  parameters: { viewport: { options: PHONE } },
  globals: { viewport: { value: 'phone' } },
};

/** The unlit city in the amethyst theme. */
export const SkylineAmethyst: Story = { ...Skyline, globals: { palette: 'amethyst' } };

/** The lit city in the amethyst theme: its live state is amber, so the windows light in amber. */
export const SkylineLitAmethyst: Story = { ...SkylineLit, globals: { palette: 'amethyst' } };

/** The lit city in the amethyst theme by day. */
export const SkylineLitAmethystLight: Story = { ...SkylineLit, globals: { palette: 'amethyst', theme: 'light' } };

/** The sign-in form at the comfortable control scale, over the unlit city. */
export const SkylineComfortable: Story = { ...Skyline, globals: { controlScale: 'comfortable' } };
