/**
 * A button's shortcut is part of the button: after the label in its ink, a
 * type step down, with no box of its own, and the button keeps its control
 * height at every size, on every variant, in both palettes.
 */
import { afterEach, expect, test } from 'vitest';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { Button, type ButtonSize, type ButtonVariant } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  delete document.documentElement.dataset.theme;
});

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'outline', 'ghost', 'accent', 'danger'];
const SIZES: ButtonSize[] = ['small', 'medium', 'large'];

async function mount(theme: 'light' | 'dark'): Promise<HTMLElement> {
  document.documentElement.dataset.theme = theme;
  host = document.createElement('div');
  host.style.cssText = 'display: grid; gap: 8px; justify-items: start; padding: 16px;';
  document.body.append(host);
  root = createRoot(host);
  flushSync(() =>
    root!.render(
      <>
        {SIZES.flatMap((size) =>
          VARIANTS.flatMap((variant) => [
            <Button key={`${size}-${variant}`} variant={variant} size={size} shortcut={['Mod', 'Enter']}>
              {`${variant} ${size}`}
            </Button>,
            <Button key={`${size}-${variant}-bare`} variant={variant} size={size}>
              {`${variant} ${size} bare`}
            </Button>,
          ]),
        )}
      </>,
    ),
  );
  await document.fonts.ready;
  for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
  return host;
}

const px = (value: string) => Number.parseFloat(value);

for (const theme of ['light', 'dark'] as const) {
  test(`${theme}: the hint takes the label's ink a type step down, with no frame and no fill, at the control height`, async () => {
    const el = await mount(theme);
    for (const size of SIZES) {
      for (const variant of VARIANTS) {
        const where = `${theme} ${variant} ${size}`;
        const button = [...el.querySelectorAll<HTMLButtonElement>('button')].find((one) => one.textContent?.startsWith(`${variant} ${size}`) && !one.textContent.includes('bare'))!;
        const bare = [...el.querySelectorAll<HTMLButtonElement>('button')].find((one) => one.textContent === `${variant} ${size} bare`)!;
        const label = button.querySelector('.crewlet-btn__label')!;
        const hint = button.querySelector('.crewlet-btn__shortcut')!;
        const keys = getComputedStyle(hint.querySelector('.crewlet-kbd')!);

        expect(keys.color, where).toBe(getComputedStyle(button).color);
        expect(keys.backgroundColor, where).toBe('rgba(0, 0, 0, 0)');
        expect(keys.borderTopWidth, where).toBe('0px');
        expect(keys.opacity, where).toBe('1');
        expect(px(keys.fontSize), where).toBeLessThan(px(getComputedStyle(label).fontSize));
        expect(keys.fontFamily, where).toBe(getComputedStyle(label).fontFamily);

        // Same height as the button without one, and centred on the label's line.
        expect(button.getBoundingClientRect().height, where).toBeCloseTo(bare.getBoundingClientRect().height, 1);
        const centre = (box: DOMRect) => box.top + box.height / 2;
        expect(Math.abs(centre(hint.getBoundingClientRect()) - centre(label.getBoundingClientRect())), where).toBeLessThanOrEqual(1);
        expect(hint.getBoundingClientRect().left, where).toBeGreaterThan(label.getBoundingClientRect().right);
      }
    }
  });
}
