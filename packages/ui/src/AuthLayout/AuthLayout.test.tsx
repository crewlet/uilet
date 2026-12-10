/**
 * The sign-in page: a main landmark, the product's lockup, and one card named
 * by the page's only `h1`, and the skyline backdrop a page can opt into.
 */

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test } from 'vitest';
import { installMotion } from '../../../../apps/ui-tests/src/cascade.js';
import { AUTH_SKYLINE_BANDS } from './AuthSkyline.js';
import { AuthLayout } from './index.js';

afterEach(cleanup);

describe('AuthLayout', () => {
  test('is the main landmark, with one card named by the page heading', () => {
    render(
      <AuthLayout title="Sign in" description="Use your login and password.">
        <form aria-label="Sign in">
          <button type="submit">Sign in</button>
        </form>
      </AuthLayout>,
    );
    expect(screen.getByRole('main')).toBeTruthy();
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings.map((heading) => heading.textContent)).toEqual(['Sign in']);
    expect(screen.getByRole('region', { name: 'Sign in' })).toBeTruthy();
    expect(screen.getByText('Use your login and password.')).toBeTruthy();
  });

  test('draws the lockup with the mark as decoration, and the name as the text', () => {
    const { container } = render(<AuthLayout title="Sign in" />);
    const brand = container.querySelector('.crewlet-auth-layout__brand')!;
    expect(brand.classList.contains('crewlet-brand')).toBe(true);
    expect(brand.querySelector('.crewlet-brand__mark')?.getAttribute('aria-hidden')).toBe('true');
    expect(brand.querySelector('.crewlet-brand__mark svg')).not.toBeNull();
    expect(brand.querySelector('img')).toBeNull();
    expect(brand.textContent).toBe('Crewlet');
    // Not a link until there is somewhere to go.
    expect(screen.queryByRole('link')).toBeNull();
  });

  test('a card that says it all draws no empty body', () => {
    const { container } = render(<AuthLayout title="This link is incomplete" description="Part of it is missing." />);
    expect(container.querySelector('.crewlet-auth-layout__body')).toBeNull();
  });

  test('the lockup is the way home when it is given one', () => {
    render(<AuthLayout title="Sign in" homeHref="/" productName="Acme" />);
    expect(screen.getByRole('link', { name: 'Acme' }).getAttribute('href')).toBe('/');
  });

  test('draws a footer under the card, outside it, only when given one', () => {
    const { container, rerender } = render(<AuthLayout title="Sign in" />);
    expect(container.querySelector('.crewlet-auth-layout__footer')).toBeNull();
    rerender(
      <AuthLayout title="Sign in" footer={<a href="/signup">Create an account</a>}>
        <button type="submit">Sign in</button>
      </AuthLayout>,
    );
    const footer = container.querySelector('.crewlet-auth-layout__footer')!;
    expect(footer.textContent).toBe('Create an account');
    expect(screen.getByRole('region', { name: 'Sign in' }).contains(footer)).toBe(false);
    expect(screen.getByRole('main').contains(footer)).toBe(true);
  });

  test('carries no axe violation', async () => {
    const { container } = render(
      <AuthLayout title="Set your password" description="Choose a password for jane.founder.">
        <form aria-label="Set your password">
          <label>
            Password
            <input type="password" autoComplete="new-password" />
          </label>
          <button type="submit">Set password</button>
        </form>
      </AuthLayout>,
    );
    const result = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      rules: { 'color-contrast': { enabled: false } },
      resultTypes: ['violations'],
    });
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
  });
});

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, 'AuthLayout.css'), 'utf8');
/** The published markup a server template inlines, one element to a line. */
const publishedSvg = readFileSync(join(here, 'skyline.svg'), 'utf8').replace(/>\s+</g, '><').trim();

/** The backdrop exactly as the server renders it: the element after the column, up to the end of `main`. */
function serverBackdrop(lit: boolean): string {
  const html = renderToStaticMarkup(<AuthLayout title="Sign in" backdrop="skyline" lit={lit} />);
  return html.slice(html.indexOf('<div class="crewlet-auth-layout__backdrop'), html.lastIndexOf('</main>'));
}

const backdropMarkup = (lit: boolean) =>
  `<div class="crewlet-auth-layout__backdrop${lit ? ' crewlet-auth-layout__backdrop--lit' : ''}" aria-hidden="true">${publishedSvg}</div>`;

describe('AuthLayout backdrop', () => {
  test('is off by default: the page draws exactly the column it drew before', () => {
    const { container } = render(<AuthLayout title="Sign in" footer="Footer">Body</AuthLayout>);
    const main = screen.getByRole('main');
    expect(main.className).toBe('crewlet-auth-layout');
    expect([...main.children].map((child) => child.className)).toEqual(['crewlet-auth-layout__column']);
    expect(container.querySelector('.crewlet-auth-layout__backdrop, .crewlet-auth-layout__skyline')).toBeNull();
    // `lit` alone draws nothing: it only lights a backdrop that is there.
    cleanup();
    render(<AuthLayout title="Sign in" lit />);
    expect(screen.getByRole('main').className).toBe('crewlet-auth-layout');
    expect(screen.getByRole('main').children).toHaveLength(1);
  });

  test('draws the skyline after the column, hidden from assistive technology, with nothing to focus or read', () => {
    const { container } = render(<AuthLayout title="Sign in" backdrop="skyline" />);
    const main = screen.getByRole('main');
    expect(main.classList.contains('crewlet-auth-layout--backdrop')).toBe(true);
    const backdrop = main.lastElementChild!;
    expect(backdrop.className).toBe('crewlet-auth-layout__backdrop');
    expect(backdrop.getAttribute('aria-hidden')).toBe('true');
    expect(backdrop.querySelector('svg')?.getAttribute('focusable')).toBe('false');
    expect(backdrop.querySelector('a, button, input, [tabindex], title, desc, text')).toBeNull();
    expect(backdrop.textContent).toBe('');
    expect(container.querySelectorAll('.crewlet-auth-layout__lights > path')).toHaveLength(AUTH_SKYLINE_BANDS);
    for (const band of container.querySelectorAll('.crewlet-auth-layout__lights > path')) {
      expect(band.getAttribute('d')).toMatch(/^M\d/);
    }
  });

  test('lit is one modifier class on the same markup', () => {
    render(<AuthLayout title="Signed in" backdrop="skyline" lit />);
    expect(screen.getByRole('main').lastElementChild!.className).toBe(
      'crewlet-auth-layout__backdrop crewlet-auth-layout__backdrop--lit',
    );
  });

  test('the server renders the published static markup, unlit and lit, with no script, handler or inline style', () => {
    expect(serverBackdrop(false)).toBe(backdropMarkup(false));
    expect(serverBackdrop(true)).toBe(backdropMarkup(true));
    expect(publishedSvg).not.toMatch(/<script|\son[a-z]+=|\sstyle=|\sid=|<title|<text/i);
  });

  test('the build publishes the same bytes as dist/AuthLayout/skyline.svg', () => {
    const out = mkdtempSync(join(tmpdir(), 'crewlet-markup-'));
    try {
      execFileSync(process.execPath, [join(here, '../../scripts/copy-markup.mjs'), out], { stdio: 'pipe' });
      expect(readFileSync(join(out, 'AuthLayout', 'skyline.svg')).equals(readFileSync(join(here, 'skyline.svg')))).toBe(true);
      // And the package exports it at the path the build writes it to.
      const manifest = JSON.parse(readFileSync(join(here, '../../package.json'), 'utf8')) as { exports: Record<string, unknown> };
      expect(manifest.exports['./AuthLayout/skyline.svg']).toBe('./dist/AuthLayout/skyline.svg');
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  test('the client draws the same city as the server: nothing is random', () => {
    const { container } = render(<AuthLayout title="Sign in" backdrop="skyline" />);
    expect(container.querySelector('.crewlet-auth-layout__backdrop')!.outerHTML).toBe(serverBackdrop(false));
  });

  test('the lights come on once, band by band, and under reduced motion they are simply on', () => {
    // Every band after the first waits its turn, and nothing repeats or runs forever.
    for (let band = 2; band <= AUTH_SKYLINE_BANDS; band += 1) {
      expect(css).toContain(`.crewlet-auth-layout__lights > path:nth-child(${band}) {\n  animation-delay:`);
    }
    expect(css).not.toMatch(/infinite|animation-iteration-count/);
    for (const preference of ['no-preference', 'reduce'] as const) {
      const uninstall = installMotion(preference, 'AuthLayout/AuthLayout.css');
      const { container } = render(<AuthLayout title="Signed in" backdrop="skyline" lit />);
      const band = container.querySelector('.crewlet-auth-layout__lights > path')!;
      expect(getComputedStyle(band).animation === 'none', preference).toBe(preference === 'reduce');
      expect(getComputedStyle(band).opacity, preference).toBe('1');
      cleanup();
      uninstall();
    }
  });

  test('unlit, no window is lit and nothing moves', () => {
    const uninstall = installMotion('no-preference', 'AuthLayout/AuthLayout.css');
    const { container } = render(<AuthLayout title="Sign in" backdrop="skyline" />);
    const band = container.querySelector('.crewlet-auth-layout__lights > path')!;
    expect(getComputedStyle(band).opacity).toBe('0');
    expect(getComputedStyle(band).animation).not.toMatch(/crewlet-auth-layout-light/);
    uninstall();
  });

  test('carries no axe violation with the backdrop drawn', async () => {
    const { container } = render(
      <AuthLayout title="Sign in" backdrop="skyline" lit>
        <button type="button">Continue</button>
      </AuthLayout>,
    );
    const result = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      rules: { 'color-contrast': { enabled: false } },
      resultTypes: ['violations'],
    });
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
  });
});
