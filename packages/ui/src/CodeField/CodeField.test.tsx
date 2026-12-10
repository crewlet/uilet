/**
 * A one-time code field: one input a paste and an autofill fill whole, named
 * by its label, its error read with it, and the static markup a page with no
 * script draws held to what the component renders.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { createRef } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import { CODE_FIELD_LENGTH, CodeField } from './index.js';

afterEach(cleanup);

/** The html blocks README.md documents for a page that renders without script, in order. */
function documentedMarkup(): Element[] {
  const readme = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../README.md'), 'utf8');
  const start = readme.indexOf('## One-time code field');
  const section = readme.slice(readme.indexOf('### Without script', start), readme.indexOf('\n## ', start + 1));
  return [...section.matchAll(/```html\n([\s\S]*?)```/g)].map(([, html = '']) => {
    const page = new DOMParser().parseFromString(html, 'text/html');
    return page.body.firstElementChild!;
  });
}

/** An element as a reader's browser receives it: tag, every attribute, text, children, with no layout white space. */
interface Shape {
  tag: string;
  attributes: Record<string, string>;
  text: string;
  children: Shape[];
}

function shape(element: Element): Shape {
  const attributes = Object.fromEntries(
    [...element.attributes].map((attribute) => [attribute.name, attribute.value] as const).sort(([a], [b]) => a.localeCompare(b)),
  );
  const text = [...element.childNodes]
    .filter((node) => node.nodeType === node.TEXT_NODE)
    .map((node) => node.textContent ?? '')
    .join('')
    .trim();
  return { tag: element.tagName.toLowerCase(), attributes, text, children: [...element.children].map(shape) };
}

const helper = 'The six digits from the email.';
const refusal = 'That code does not match.';

describe('CodeField', () => {
  test('is one text input named by its label, asking for a one-time code', () => {
    render(<CodeField name="code" label="Code" />);
    const fields = screen.getAllByRole('textbox');
    expect(fields).toHaveLength(1);
    const field = screen.getByRole('textbox', { name: 'Code' });
    expect(field.getAttribute('type')).toBe('text');
    expect(field.getAttribute('inputmode')).toBe('numeric');
    expect(field.getAttribute('autocomplete')).toBe('one-time-code');
    expect(field.getAttribute('pattern')).toBe('[0-9]{6}');
    expect(field.getAttribute('maxlength')).toBe(String(CODE_FIELD_LENGTH));
    expect(field.getAttribute('name')).toBe('code');
    expect((field as HTMLInputElement).required).toBe(true);
    expect(field.getAttribute('aria-invalid')).toBeNull();
  });

  test('draws six cells, hidden from assistive technology', () => {
    const { container } = render(<CodeField label="Code" />);
    const cells = container.querySelector('.crewlet-code-field__cells')!;
    expect(cells.getAttribute('aria-hidden')).toBe('true');
    expect(cells.querySelectorAll('.crewlet-code-field__cell')).toHaveLength(CODE_FIELD_LENGTH);
    expect(cells.textContent).toBe('');
  });

  test('reads the help and the error with the field, help first, and marks it invalid', () => {
    render(<CodeField label="Code" helper={helper} error={refusal} />);
    const field = screen.getByRole('textbox', { name: 'Code' });
    expect(field.getAttribute('aria-invalid')).toBe('true');
    const described = (field.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent);
    expect(described).toEqual([helper, refusal]);
    expect(screen.getByRole('alert').textContent).toBe(refusal);
  });

  test("joins the caller's own description ahead of the help", () => {
    render(
      <>
        <p id="sent-to">Sent to the address on the account.</p>
        <CodeField label="Code" helper={helper} aria-describedby="sent-to" />
      </>,
    );
    const ids = screen.getByRole('textbox', { name: 'Code' }).getAttribute('aria-describedby')!.split(' ');
    expect(ids[0]).toBe('sent-to');
    expect(ids).toHaveLength(2);
  });

  test('a pasted six-digit code fills the one field, and a seventh digit is not taken', async () => {
    const user = userEvent.setup();
    render(<CodeField label="Code" />);
    const field = screen.getByRole('textbox', { name: 'Code' }) as HTMLInputElement;
    await user.click(field);
    await user.paste('482913');
    expect(field.value).toBe('482913');
    expect(field.validity.valid).toBe(true);

    await user.clear(field);
    await user.paste('4829135');
    expect(field.value).toBe('482913');
  });

  test('a partial code is refused by the browser before the form is sent', async () => {
    const user = userEvent.setup();
    render(<CodeField label="Code" />);
    const field = screen.getByRole('textbox', { name: 'Code' }) as HTMLInputElement;
    expect(field.validity.valueMissing).toBe(true);
    await user.type(field, '482');
    expect(field.validity.patternMismatch).toBe(true);
  });

  test('takes a ref, a size and the input attributes it does not own', () => {
    const ref = createRef<HTMLInputElement>();
    const { container } = render(<CodeField ref={ref} label="Code" size="md" disabled defaultValue="12" form="sign-in" />);
    expect(ref.current).toBe(screen.getByRole('textbox', { name: 'Code' }));
    expect(container.querySelector('.crewlet-code-field')!.className).toBe('crewlet-code-field crewlet-code-field--md');
    expect(ref.current!.disabled).toBe(true);
    expect(ref.current!.value).toBe('12');
    expect(ref.current!.getAttribute('form')).toBe('sign-in');
  });

  test('keeps its label for assistive technology when it is hidden', () => {
    const { container } = render(<CodeField label="Code" hideLabel />);
    expect(screen.getByRole('textbox', { name: 'Code' })).toBeTruthy();
    expect(container.querySelector('label')!.className).toContain('crewlet-visually-hidden');
  });

  test('the static markup README.md documents is the markup the component renders', () => {
    const [plain, refused] = documentedMarkup();
    expect(plain).toBeDefined();
    expect(refused).toBeDefined();

    const drawn = render(<CodeField id="code" name="code" label="Code" helper={helper} />);
    expect(shape(plain!)).toEqual(shape(drawn.container.firstElementChild!));
    cleanup();

    const drawnRefused = render(<CodeField id="code" name="code" label="Code" helper={helper} error={refusal} />);
    expect(shape(refused!)).toEqual(shape(drawnRefused.container.firstElementChild!));
  });

  test('carries no axe violation, empty, refused and disabled', async () => {
    const { container } = render(
      <div>
        <CodeField label="Code" helper={helper} />
        <CodeField label="Code again" error={refusal} defaultValue="000" />
        <CodeField label="Code held" disabled size="md" />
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
