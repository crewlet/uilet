/**
 * A provider's branded sign-in button: drawn alike from the component and
 * from the static markup the package README documents for a page with no
 * script, at Google's size, in each provider's colours for the page's theme.
 */
import { afterEach, expect, test } from 'vitest';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { ProviderButton, type SignInProvider } from '@crewlethq/ui';
import readme from '../../../packages/ui/README.md?raw';
import googleMark from '../../../packages/icons/svg/vendor/google-sign-in.svg?raw';
import githubMark from '../../../packages/icons/svg/vendor/github-sign-in.svg?raw';

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  delete document.documentElement.dataset.theme;
});

const PROVIDERS: SignInProvider[] = ['google', 'github'];

/** The drawing inside a mark's file, which a server-rendered page inlines in the documented <svg>. */
const drawing = (svg: string) => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));

function staticMarkup(): string {
  const section = readme.slice(readme.indexOf('### Without script'));
  const html = /```html\n([\s\S]*?)```/.exec(section)?.[1];
  if (html === undefined) throw new Error('README.md documents no static markup for ProviderButton');
  return html
    .replace('<!-- svg/vendor/google-sign-in.svg -->', drawing(googleMark))
    .replace('<!-- svg/vendor/github-sign-in.svg -->', drawing(githubMark));
}

async function mount(theme: 'light' | 'dark') {
  document.documentElement.dataset.theme = theme;
  host = document.createElement('div');
  host.style.cssText = 'display: grid; grid-template-columns: 320px 320px; gap: 24px; padding: 16px;';
  const drawn = document.createElement('div');
  const documented = document.createElement('div');
  for (const column of [drawn, documented]) column.style.cssText = 'display: grid; gap: 12px;';
  documented.innerHTML = staticMarkup();
  host.append(drawn, documented);
  document.body.append(host);
  root = createRoot(drawn);
  flushSync(() =>
    root!.render(
      <>
        {PROVIDERS.map((provider) => (
          <ProviderButton key={provider} provider={provider} brand="provider" />
        ))}
      </>,
    ),
  );
  await document.fonts.ready;
  for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
  const pick = (column: HTMLElement, provider: SignInProvider) => column.querySelector<HTMLElement>(`.crewlet-provider-button--${provider}`)!;
  return PROVIDERS.map((provider) => ({ provider, button: pick(drawn, provider), link: pick(documented, provider) }));
}

/** What a reader sees of one button: its box, ground, edge, words and mark. */
function look(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  const mark = el.querySelector('svg')!;
  const markBox = mark.getBoundingClientRect();
  const label = el.querySelector('.crewlet-btn__label')!.getBoundingClientRect();
  return {
    width: box.width,
    height: box.height,
    background: style.backgroundColor,
    edge: style.borderTopColor,
    edgeWidth: style.borderTopWidth,
    radius: style.borderTopLeftRadius,
    ink: style.color,
    font: `${style.fontFamily} ${style.fontWeight} ${style.fontSize}/${style.lineHeight}`,
    decoration: style.textDecorationLine,
    padding: `${style.paddingLeft} ${style.paddingRight}`,
    mark: [markBox.width, markBox.height, markBox.left - box.left, markBox.top - box.top],
    markInk: getComputedStyle(mark).color,
    gap: label.left - markBox.right,
    label: [label.left - box.left, label.width],
  };
}

/** Google's values per theme, from its Sign in with Google Branding Guidelines. */
const GOOGLE = {
  light: { background: 'rgb(255, 255, 255)', edge: 'rgb(116, 119, 117)', ink: 'rgb(31, 31, 31)' },
  dark: { background: 'rgb(19, 19, 20)', edge: 'rgb(142, 145, 143)', ink: 'rgb(227, 227, 227)' },
};

/** GitHub's mark: black on a light page, white on a dark one, as GitHub's own files draw it. */
const GITHUB_MARK = { light: 'rgb(0, 0, 0)', dark: 'rgb(255, 255, 255)' };

for (const theme of ['light', 'dark'] as const) {
  test(`${theme}: the documented static markup draws exactly what the component draws`, async () => {
    for (const { provider, button, link } of await mount(theme)) {
      expect(look(link), `${theme} ${provider}`).toEqual(look(button));
    }
  });

  test(`${theme}: Google's button wears Google's colours, GitHub's mark GitHub's, both at Google's size`, async () => {
    for (const { provider, button } of await mount(theme)) {
      const seen = look(button);
      const where = `${theme} ${provider}`;
      expect(seen.height, where).toBe(40);
      expect(seen.edgeWidth, where).toBe('1px');
      expect(seen.padding, where).toBe('12px 12px');
      expect(seen.mark.slice(0, 2), where).toEqual([20, 20]);
      expect(seen.gap, where).toBeCloseTo(10, 1);
      expect(seen.radius, where).toBe('4px');
      expect(seen.font, where).toMatch(/ 500 14px\/20px$/);
      if (provider === 'google') {
        expect({ background: seen.background, edge: seen.edge, ink: seen.ink }, where).toEqual(GOOGLE[theme]);
        expect(seen.font, where).toMatch(/^"Google Sans", Roboto, Arial, sans-serif /);
      } else {
        expect(seen.markInk, where).toBe(GITHUB_MARK[theme]);
      }
    }
  });
}
