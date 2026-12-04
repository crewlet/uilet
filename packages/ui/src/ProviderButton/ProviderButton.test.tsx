/**
 * A provider sign-in button: named by its words, the provider's mark as
 * decoration, and a plain button that never submits the form it sits in.
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ProviderButton, providerButtonLabel } from './index.js';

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

  test('carries no axe violation', async () => {
    const { container } = render(
      <div>
        <ProviderButton provider="google" />
        <ProviderButton provider="github" />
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
