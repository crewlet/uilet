/**
 * FieldSpotlight's contract: the ring and the label move nothing and cover
 * neither the hint nor the error, the label describes the control, and
 * `reveal` scrolls the field into view and focuses it.
 */

import { createRef } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { contrast, flatten, OPAQUE_SURFACES, parseHex } from '@crewlethq/tokens/test/palette';
import { channels, installMotion, installThemed, px, themeColours } from '../../../../apps/ui-tests/src/cascade.js';
import { FormField, Input } from '../Input/index.js';
import { FieldSpotlight, type FieldSpotlightHandle } from './index.js';

let uninstall: (() => void) | undefined;
afterEach(() => {
  uninstall?.();
  uninstall = undefined;
  cleanup();
  vi.restoreAllMocks();
});

const token = (name: string) => `--${name}`;

function KeyField({ active = true, tone }: { active?: boolean; tone?: 'accent' | 'success' }) {
  return (
    <FormField label="API key" helper="Create one on your API keys page." describedBy="spot">
      {(field) => (
        <FieldSpotlight label="Ask Crewlet: paste your key here" labelId="spot" active={active} tone={tone}>
          <Input id={field.id} aria-describedby={field.describedBy} />
        </FieldSpotlight>
      )}
    </FormField>
  );
}

describe('what a reader is told', () => {
  test('the label describes the control, ahead of its help line', () => {
    render(<KeyField />);
    const input = screen.getByRole('textbox', { name: 'API key' });
    expect(input.getAttribute('aria-describedby')?.split(' ')[0]).toBe('spot');
    expect(document.getElementById('spot')?.textContent).toBe('Ask Crewlet: paste your key here');
  });

  test('off, it draws nothing, and the control is the same element', () => {
    const { rerender } = render(<KeyField />);
    const input = screen.getByRole('textbox');
    rerender(<KeyField active={false} />);
    expect(screen.getByRole('textbox')).toBe(input);
    expect(document.getElementById('spot')).toBeNull();
    expect(input.closest('.crewlet-field-spotlight')!.className).toBe('crewlet-field-spotlight');
  });

  test('axe finds nothing to report', async () => {
    const { container } = render(<KeyField />);
    const result = await axe.run(container, { rules: { region: { enabled: false } } });
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
  });
});

describe('reveal', () => {
  test('scrolls the field to the middle and focuses its control', () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });
    const spot = createRef<FieldSpotlightHandle>();
    render(
      <FieldSpotlight ref={spot} label="Ask Crewlet: paste your key here">
        <Input aria-label="API key" />
      </FieldSpotlight>,
    );
    spot.current!.reveal();
    expect(document.activeElement).toBe(screen.getByRole('textbox'));
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' });
  });

  test('can leave focus where it is, and does not glide under reduced motion', () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) => ({ matches: query.includes('reduce'), media: query }) as MediaQueryList,
    );
    const spot = createRef<FieldSpotlightHandle>();
    render(
      <FieldSpotlight ref={spot} label="Filled by Ask Crewlet">
        <Input aria-label="Name" />
      </FieldSpotlight>,
    );
    spot.current!.reveal({ focus: false });
    expect(document.activeElement).toBe(document.body);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'auto' });
  });
});

describe('what it draws', () => {
  test('the ring stays inside the gap above the help line, and the label takes no room', () => {
    uninstall = installThemed('light', 'Input/Input.css', 'FieldSpotlight/FieldSpotlight.css');
    render(<KeyField />);
    const spot = document.querySelector('.crewlet-field-spotlight')!;
    const gap = px(document.querySelector('.crewlet-form-field')!, 'gap');
    expect(px(spot, 'outline-width')).toBe(2);
    expect(gap).toBeGreaterThan(0);
    expect(px(spot, 'outline-width') + px(spot, 'outline-offset')).toBeLessThanOrEqual(gap);
    for (const side of ['top', 'right', 'bottom', 'left']) {
      expect(px(spot, `padding-${side}`), side).toBe(0);
      expect(px(spot, `margin-${side}`), side).toBe(0);
    }
    const label = getComputedStyle(document.getElementById('spot')!);
    expect(label.position).toBe('absolute');
    expect(label.whiteSpace).toBe('nowrap');
  });

  test('the label’s words clear 4.5:1 on its ground in both themes and tones', () => {
    const PAIRS = {
      accent: ['color-brand-accent', 'color-text-on-accent'],
      success: ['color-feedback-success-soft', 'color-feedback-success-ink'],
    } as const;
    for (const theme of ['dark', 'light'] as const) {
      for (const [tone, [ground, ink]] of Object.entries(PAIRS)) {
        uninstall?.();
        cleanup();
        uninstall = installThemed(theme, 'FieldSpotlight/FieldSpotlight.css');
        const palette = themeColours(theme);
        render(<KeyField tone={tone as 'accent' | 'success'} />);
        const label = getComputedStyle(document.getElementById('spot')!);
        expect(label.backgroundColor, `${theme} ${tone}`).toBe(normalised(palette.get(token(ground)) ?? ''));
        for (const surface of OPAQUE_SURFACES) {
          const painted = flatten(label.backgroundColor, parseHex(palette.get(surface) ?? '')!);
          expect(contrast(channels(label.color), painted), `${theme} ${tone} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
        expect(channels(label.color), `${theme} ${tone}`).toEqual(parseHex(palette.get(token(ink)) ?? ''));
      }
    }
  });

  test('the ring breathes only for a reader who has not asked for less motion', () => {
    for (const preference of ['no-preference', 'reduce'] as const) {
      uninstall?.();
      cleanup();
      uninstall = installMotion(preference, 'FieldSpotlight/FieldSpotlight.css');
      render(
        <FieldSpotlight label="Filling" pulse>
          <Input aria-label="Name" />
        </FieldSpotlight>,
      );
      const animation = getComputedStyle(document.querySelector('.crewlet-field-spotlight')!).animation;
      if (preference === 'reduce') expect(animation).toBe('none');
      else expect(animation).toContain('crewlet-field-spotlight-pulse');
    }
  });
});

function normalised(value: string): string {
  const probe = document.createElement('i');
  probe.style.backgroundColor = value;
  document.body.append(probe);
  const out = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return out;
}
