/**
 * A provider sign-in button: named by its words, the provider's mark as
 * decoration, and a plain button that never submits the form it sits in.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ProviderButton, providerButtonLabel, type SignInProvider } from './index.js';

/** The static markup README.md documents for a page that renders without script. */
function documentedMarkup(): Document {
  const readme = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../README.md'), 'utf8');
  const section = readme.slice(readme.indexOf('### Without script'));
  const html = /```html\n([\s\S]*?)```/.exec(section)?.[1];
  if (html === undefined) throw new Error('README.md documents no static markup for ProviderButton');
  return new DOMParser().parseFromString(html, 'text/html');
}

/** Every element that carries a class, in document order, as its sorted class list. */
const classTree = (root: Element) =>
  [root, ...root.querySelectorAll('[class]')].map((element) => [...element.classList].sort().join(' '));

afterEach(cleanup);

describe('ProviderButton', () => {
  test('is named by the action and the provider, as its guidelines spell it', () => {
    render(
      <>
        <ProviderButton provider="google" />
        <ProviderButton provider="github" action="sign-in" />
        <ProviderButton provider="google" action="sign-up" />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign in with GitHub' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign up with Google' })).toBeTruthy();
    expect(providerButtonLabel('github')).toBe('Continue with GitHub');
  });

  test("draws the provider's own mark, hidden from assistive technology", () => {
    render(<ProviderButton provider="google" />);
    const mark = screen.getByRole('button').querySelector('svg.crewlet-vendor-mark--google');
    expect(mark).not.toBeNull();
    expect(mark?.getAttribute('aria-hidden')).toBe('true');
  });

  test('is an outline button that fills its line and does not submit a form', () => {
    const submit = vi.fn((event: Event) => event.preventDefault());
    const press = vi.fn();
    render(
      <form onSubmit={(event) => submit(event.nativeEvent)}>
        <ProviderButton provider="github" onClick={press} />
      </form>,
    );
    const button = screen.getByRole('button');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.classList.contains('crewlet-btn--outline')).toBe(true);
    expect(button.classList.contains('crewlet-btn--block')).toBe(true);
    fireEvent.click(button);
    expect(press).toHaveBeenCalledTimes(1);
    expect(submit).not.toHaveBeenCalled();
  });

  test('a held button says why and does not start the sign-in', () => {
    const press = vi.fn();
    render(<ProviderButton provider="google" disabledReason="Agree to the terms first." onClick={press} />);
    const button = screen.getByRole('button', { name: 'Continue with Google' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
    expect(press).not.toHaveBeenCalled();
  });

  test('keeps the kit treatment by default: the outline button and the kit marks', () => {
    render(<ProviderButton provider="github" />);
    const button = screen.getByRole('button');
    expect(button.classList.contains('crewlet-provider-button--branded')).toBe(false);
    expect(button.querySelector('svg.crewlet-vendor-mark--github')).not.toBeNull();
    expect(button.querySelector('.crewlet-provider-button__mark')).toBeNull();
  });

  test("brand=\"provider\" draws each provider's sign-in mark on the neutral button, hidden from assistive technology", () => {
    render(
      <>
        <ProviderButton provider="google" brand="provider" />
        <ProviderButton provider="github" brand="provider" action="sign-in" />
      </>,
    );
    for (const [name, vendor] of [
      ['Continue with Google', 'google-sign-in'],
      ['Sign in with GitHub', 'github-sign-in'],
    ] as const) {
      const button = screen.getByRole('button', { name });
      expect(button.classList.contains('crewlet-provider-button--branded')).toBe(true);
      expect(button.classList.contains('crewlet-btn--secondary')).toBe(true);
      expect(button.classList.contains('crewlet-btn--outline')).toBe(false);
      const mark = button.querySelector(`svg.crewlet-vendor-mark--${vendor}`);
      expect(mark?.classList.contains('crewlet-provider-button__mark')).toBe(true);
      expect(mark?.getAttribute('aria-hidden')).toBe('true');
    }
  });

  test('the static markup README.md documents is the markup the component renders', () => {
    const page = documentedMarkup();
    const links = [...page.querySelectorAll('a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/sign-in/google', '/sign-in/github']);
    for (const link of links) {
      const provider = /crewlet-provider-button--(google|github)\b/.exec(link.className)?.[1] as SignInProvider;
      const { container } = render(<ProviderButton provider={provider} brand="provider" />);
      const button = container.querySelector('button')!;
      // Class for class, element for element; the mark's drawing is the icon file's, inlined.
      expect(classTree(link)).toEqual(classTree(button));
      const [documented, drawn] = [link.querySelector('svg')!, button.querySelector('svg')!];
      for (const name of ['viewBox', 'fill', 'width', 'height', 'aria-hidden', 'focusable']) {
        expect(documented.getAttribute(name), `${provider} ${name}`).toBe(drawn.getAttribute(name));
      }
      expect(link.textContent?.trim()).toBe(providerButtonLabel(provider));
      cleanup();
    }
  });

  test('carries no axe violation', async () => {
    const { container } = render(
      <div>
        <ProviderButton provider="google" />
        <ProviderButton provider="github" />
        <ProviderButton provider="google" brand="provider" />
        <ProviderButton provider="github" brand="provider" />
      </div>,
    );
    const result = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      rules: { 'color-contrast': { enabled: false } },
      resultTypes: ['violations'],
    });
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
  });
});
