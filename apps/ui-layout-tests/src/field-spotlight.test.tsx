/**
 * FIELDSPOTLIGHT MOVES NOTHING AND COVERS NOTHING, measured at a phone's
 * width in both themes: the control, its help line and its error stand where
 * they stood without it, the ring stays in the gap above the help line, and
 * the pinned label sits above the ring inside the field's width.
 */
import { afterEach, expect, test } from 'vitest';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';
import { FieldSpotlight, FormField, Input } from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  delete document.documentElement.dataset.theme;
});

async function mount(node: ReactNode): Promise<HTMLElement> {
  host = document.createElement('div');
  host.style.width = '358px';
  host.style.padding = '32px 16px';
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(node));
  await document.fonts.ready;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return host;
}

function Field({ active }: { active: boolean }) {
  return (
    <FormField
      label="API key"
      helper="Create one on your API keys page."
      error="This key was refused."
      describedBy="spot"
    >
      {(field) => (
        <FieldSpotlight active={active} label="Ask Crewlet: paste your key here" labelId="spot">
          <Input id={field.id} aria-describedby={field.describedBy} />
        </FieldSpotlight>
      )}
    </FormField>
  );
}

const rect = (at: HTMLElement, selector: string) => at.querySelector(selector)!.getBoundingClientRect();

for (const theme of ['light', 'dark'] as const) {
  test(`the ring and its label leave the field where it was, and its hint and error readable (${theme})`, async () => {
    document.documentElement.dataset.theme = theme;
    const off = await mount(<Field active={false} />);
    const before = ['.crewlet-input', '.crewlet-form-field__helper', '.crewlet-form-field__error'].map((s) => rect(off, s).toJSON());
    flushSync(() => root!.render(<Field active />));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const at = host!;
    const after = ['.crewlet-input', '.crewlet-form-field__helper', '.crewlet-form-field__error'].map((s) => rect(at, s).toJSON());
    expect(after).toEqual(before);

    const spot = at.querySelector<HTMLElement>('.crewlet-field-spotlight')!;
    const style = getComputedStyle(spot);
    const reach = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    expect(style.outlineStyle).toBe('solid');
    const ring = spot.getBoundingClientRect();
    expect(ring.bottom + reach).toBeLessThanOrEqual(rect(at, '.crewlet-form-field__helper').top + 0.5);

    const label = rect(at, '#spot');
    expect(label.bottom).toBeLessThanOrEqual(ring.top - reach + 0.5);
    expect(label.right).toBeLessThanOrEqual(ring.right + 0.5);
    expect(label.left).toBeGreaterThanOrEqual(ring.left - 0.5);
    for (const line of ['.crewlet-form-field__helper', '.crewlet-form-field__error']) {
      const text = rect(at, line);
      expect(label.bottom <= text.top || label.top >= text.bottom, line).toBe(true);
    }
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
  });
}

test('a label too long for the field is cut at the field’s width rather than spilling past it', async () => {
  const at = await mount(
    <FieldSpotlight label={'Ask Crewlet: paste the application key from the Datadog organization settings page here'}>
      <Input aria-label="Application key" />
    </FieldSpotlight>,
  );
  const label = at.querySelector<HTMLElement>('.crewlet-field-spotlight__label')!;
  expect(label.getBoundingClientRect().width).toBeLessThanOrEqual(rect(at, '.crewlet-field-spotlight').width + 0.5);
  expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
});
