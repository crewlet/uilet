/**
 * A secret shown once: drawn whole, copied whole, focus on Copy as it appears.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, expect, test, vi } from 'vitest';
import { SecretReveal } from './index.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SHEET = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'SecretReveal.css'), 'utf8');
const SECRET = 'tok_example_0123456789abcdefghijklmnopqrstuvwxyz';

test('the value is drawn whole and copied whole, and Done puts the block away', async () => {
  const written: string[] = [];
  vi.stubGlobal('navigator', {
    ...globalThis.navigator,
    clipboard: { writeText: (text: string) => (written.push(text), Promise.resolve()) },
  });
  const done = vi.fn();
  render(<SecretReveal value={SECRET} title="Your new token. Copy it now: it shows once." onDone={done} />);
  const group = screen.getByRole('group', { name: 'Your new token. Copy it now: it shows once.' });
  expect(group.querySelector('code')!.textContent).toBe(SECRET);
  // Never on an attribute, where a tooltip or a log could keep it.
  expect(group.outerHTML.split(SECRET).length).toBe(2);

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
  });
  expect(written).toEqual([SECRET]);
  expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(done).toHaveBeenCalledTimes(1);
});

test('a clipboard the browser refuses is said on the control and out loud', async () => {
  vi.stubGlobal('navigator', {
    ...globalThis.navigator,
    clipboard: { writeText: () => Promise.reject(new Error('refused')) },
  });
  render(<SecretReveal value={SECRET} title="New token" />);
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
  });
  expect(screen.getByRole('button', { name: 'Copy failed' })).toBeTruthy();
  expect(screen.getByRole('status').textContent).toBe('the browser refused the clipboard');
});

test('focus lands on Copy as the block appears, unless the host moves it', () => {
  render(<SecretReveal value={SECRET} title="New token" />);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Copy' }));
  cleanup();
  render(<SecretReveal value={SECRET} title="New token" focusOnMount={false} />);
  expect(document.activeElement).toBe(document.body);
  // No Done without `onDone`.
  expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
});

test('the words are labels, and the description describes the block', () => {
  render(
    <SecretReveal
      value={SECRET}
      title="Nuevo token"
      description="Para tus scripts."
      onDone={() => {}}
      labels={{ copy: 'Copiar', done: 'Listo' }}
    />,
  );
  expect(screen.getByRole('group', { name: 'Nuevo token', description: 'Para tus scripts.' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Copiar' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Listo' })).toBeTruthy();
});

test('the value breaks anywhere rather than being cut', () => {
  expect(SHEET).toMatch(/\.crewlet-secret-reveal__value \{[^}]*overflow-wrap: anywhere;/);
  expect(SHEET).not.toMatch(/text-overflow/);
});

test('has no accessibility violations', async () => {
  const { container } = render(
    <main>
      <SecretReveal value={SECRET} title="New token" description="Shown once." onDone={() => {}} />
    </main>,
  );
  const result = await axe.run(container);
  expect(result.violations).toEqual([]);
});
