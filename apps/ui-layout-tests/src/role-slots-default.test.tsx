/**
 * THE ROLE SLOTS DRAW WHAT THE STEPS DREW. A primitive reads the slot for its
 * role (a field's ground, an overlay's ground and lift, disabled words, the
 * accent as a line, a control that is on, a meter's track, a skeleton, the
 * live state, the control and label type roles) in place of the step it read
 * before. Every shipped palette writes each slot as that step, so in the
 * default palette, in both themes, every colour, shadow, size and height the
 * browser computes for the primitive is the one the old step resolves to.
 */
import { afterEach, describe, expect, test } from 'vitest';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';
import { Button, Checkbox, Input, Label, Link, Meter, Select, Skeleton, StatusDot, Switch, Tabs, Textarea } from '@crewlethq/ui';

const THEMES = ['dark', 'light'] as const;
type Theme = (typeof THEMES)[number];

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  delete document.documentElement.dataset.theme;
});

async function mount(theme: Theme, node: ReactNode): Promise<HTMLElement> {
  // The palettes are declared on the root, so the theme is set there.
  document.documentElement.dataset.theme = theme;
  host = document.createElement('div');
  host.style.cssText = 'width: 480px; padding: 16px;';
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(node));
  await document.fonts.ready;
  return host;
}

/**
 * What `property: value` computes to on a fresh element in the mounted theme:
 * the old step, resolved. `context` sets what the value is relative to, such
 * as the font size a unitless line height multiplies.
 */
function step(property: string, value: string, context = ''): string {
  const probe = document.createElement('div');
  probe.style.cssText = context;
  probe.style.setProperty(property, value);
  host!.append(probe);
  const computed = getComputedStyle(probe).getPropertyValue(property);
  probe.remove();
  return computed;
}

function find(at: HTMLElement, selector: string): HTMLElement {
  const el = at.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`${selector} is not rendered`);
  return el;
}

/** Asserts each [property, old step, context] computes on the element (or its pseudo-element) as the old step does. */
function same(theme: Theme, el: HTMLElement, pairs: [string, string, string?][], pseudo?: string) {
  const style = getComputedStyle(el, pseudo);
  for (const [property, old, context] of pairs) {
    const drawn = style.getPropertyValue(property);
    const name = `${theme} ${el.className}${pseudo ?? ''} ${property}`;
    expect(drawn, name).not.toBe('');
    expect(drawn, name).toBe(step(property, old, context));
  }
}

/** A value's line, at the step a field's value was set in. */
const VALUE_LINE: [string, string, string] = ['line-height', 'var(--font-line-height-normal)', 'font-size: var(--font-size-compact)'];

function height(theme: Theme, el: HTMLElement, old: string) {
  expect(el.getBoundingClientRect().height, `${theme} ${el.className} height`).toBeCloseTo(Number.parseFloat(step('height', old)), 1);
}

describe.each(THEMES)('in the default palette, %s', (theme) => {
  test('a field: its ground, its value, its label and its height', async () => {
    const at = await mount(
      theme,
      <>
        <Label htmlFor="name">Name</Label>
        <Input id="name" defaultValue="Value" />
        <Textarea aria-label="Notes" defaultValue="Notes" />
      </>,
    );
    const field = find(at, '.crewlet-input');
    same(theme, field, [['background-color', 'var(--color-surface-subtle)']]);
    height(theme, field, 'var(--size-control-md)');
    same(theme, find(at, '.crewlet-input__control'), [
      ['font-size', 'var(--font-size-compact)'],
      VALUE_LINE,
    ]);
    same(theme, find(at, '.crewlet-textarea'), [
      ['background-color', 'var(--color-surface-subtle)'],
      ['font-size', 'var(--font-size-compact)'],
      VALUE_LINE,
    ]);
    same(theme, find(at, '.crewlet-label'), [['font-size', 'var(--font-size-2xs)']]);
  });

  test('a select: its ground, its value and its height', async () => {
    const at = await mount(theme, <Select ariaLabel="Region" value="a" options={[{ value: 'a', label: 'First' }]} />);
    const select = find(at, '.crewlet-select');
    same(theme, select, [['background-color', 'var(--color-surface-subtle)']]);
    height(theme, select, 'var(--size-control-md)');
    same(theme, find(at, '.crewlet-select__trigger, .crewlet-select__native'), [['font-size', 'var(--font-size-compact)']]);
  });

  test('an overlay: a menu, a dialog, a popover, a select list and a toast, and their disabled rows', async () => {
    const at = await mount(
      theme,
      <>
        <div className="crewlet-menu">
          <div className="crewlet-menu__item is-disabled">Unavailable</div>
          <div className="crewlet-menu__separator" />
        </div>
        <div className="crewlet-menu crewlet-menu--descendant">
          <div className="crewlet-menu__item is-active is-disabled">Unavailable, current</div>
        </div>
        <div className="crewlet-modal">
          <div className="crewlet-modal__footer" />
        </div>
        <div className="crewlet-popover" style={{ position: 'static' }}>
          <div className="crewlet-popover__item is-disabled">Unavailable</div>
          <div className="crewlet-popover__divider" />
        </div>
        <div className="crewlet-select__menu">
          <div className="crewlet-listbox__option is-disabled" aria-disabled="true">
            Unavailable
          </div>
        </div>
        <div className="crewlet-toast" />
      </>,
    );
    const panel = find(at, '.crewlet-menu');
    same(theme, panel, [
      ['background-color', 'var(--color-surface-subtle)'],
      ['box-shadow', 'var(--shadow-xl)'],
    ]);
    same(theme, find(at, '.crewlet-menu__item.is-disabled'), [['color', 'var(--color-text-tertiary)']]);
    same(theme, find(at, '.crewlet-menu__separator'), [['background-color', 'var(--color-border-default)']]);
    same(theme, find(at, '.crewlet-menu--descendant .crewlet-menu__item'), [
      ['color', 'var(--color-text-tertiary)'],
      ['box-shadow', 'inset 2px 0 0 var(--color-brand-accent)'],
    ]);
    same(theme, find(at, '.crewlet-modal'), [
      ['background-color', 'var(--color-surface-subtle)'],
      ['box-shadow', 'var(--shadow-xl)'],
    ]);
    same(theme, find(at, '.crewlet-modal__footer'), [['background-color', 'var(--color-surface-subtle)']]);
    same(theme, find(at, '.crewlet-popover'), [
      ['background-color', 'var(--color-surface-subtle)'],
      ['box-shadow', 'var(--shadow-xl)'],
    ]);
    same(theme, find(at, '.crewlet-popover__item'), [['color', 'var(--color-text-tertiary)']]);
    same(theme, find(at, '.crewlet-popover__divider'), [['background-color', 'var(--color-border-default)']]);
    same(theme, find(at, '.crewlet-select__menu'), [['background-color', 'var(--color-surface-subtle)']]);
    same(theme, find(at, '.crewlet-listbox__option'), [['color', 'var(--color-text-tertiary)']]);
    same(theme, find(at, '.crewlet-toast'), [['box-shadow', 'var(--shadow-xl), var(--shadow-rim-lit)']]);
  });

  test('a control: a switch that is on, a checked box, a medium and an outline button, and tabs', async () => {
    const at = await mount(
      theme,
      <>
        <Switch label="Alerts" defaultChecked />
        <Checkbox label="Remember" defaultChecked />
        <Button size="medium" variant="outline">
          Save
        </Button>
        <Tabs variant="underline" ariaLabel="Views" value="a" items={[{ value: 'a', label: 'First' }, { value: 'b', label: 'Second' }]} />
      </>,
    );
    same(theme, find(at, '.crewlet-switch__track'), [
      ['background-color', 'var(--color-brand-accent)'],
      ['border-top-color', 'var(--color-brand-accent)'],
    ]);
    same(theme, find(at, '.crewlet-checkbox__control'), [['accent-color', 'var(--color-brand-accent)']]);
    const button = find(at, '.crewlet-btn');
    same(theme, button, [
      ['font-size', 'var(--font-size-compact)'],
      ['border-top-color', 'var(--color-brand-accent)'],
    ]);
    height(theme, button, 'var(--size-control-md)');
    same(theme, find(at, '.crewlet-tabs__tab'), [['font-size', 'var(--font-size-compact)']]);
    same(theme, find(at, '.crewlet-tabs--underline'), [['background-color', 'var(--color-brand-accent)']], '::after');
  });

  test('a state, a meter, a skeleton and a link', async () => {
    const at = await mount(
      theme,
      <>
        <StatusDot />
        <Meter label="Used" value={40} max={100} />
        <Skeleton variant="text" rows={1} />
        <ol className="crewlet-stepper crewlet-stepper--plan">
          <li className="crewlet-stepper__step crewlet-stepper__step--in-progress">
            <span className="crewlet-stepper__mark">1</span>
          </li>
        </ol>
        <Link href="#here">Here</Link>
      </>,
    );
    same(theme, find(at, '.crewlet-status-dot'), [['background-color', 'var(--color-text-tertiary)']]);
    same(theme, find(at, '.crewlet-meter__track'), [['background-color', 'var(--color-surface-elevated)']]);
    same(theme, find(at, '.crewlet-skeleton__line'), [
      [
        'background-image',
        'linear-gradient(90deg, var(--color-surface-inset) 25%, var(--color-surface-hover) 37%, var(--color-surface-inset) 63%)',
      ],
    ]);
    same(theme, find(at, '.crewlet-stepper__mark'), [
      ['background-color', 'var(--color-feedback-info-soft)'],
      ['color', 'var(--color-feedback-info-ink)'],
    ]);
    same(theme, find(at, '.crewlet-link'), [['text-decoration-color', 'var(--color-brand-accent-ink)']]);
  });
});
