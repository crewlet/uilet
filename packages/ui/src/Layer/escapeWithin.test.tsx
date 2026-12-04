/**
 * Escape for a surface that is not on the stack, when it stands inside one
 * that is: the surface answers first, and only while it has something to call.
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { Modal } from '../Modal/index.js';
import { useEscapeWithin } from './index.js';

afterEach(cleanup);

function Surface({ onEscape }: { onEscape: (() => void) | null }) {
  const root = useRef<HTMLDivElement>(null);
  useEscapeWithin(root, onEscape);
  return (
    <div ref={root}>
      <input aria-label="Inside the surface" />
    </div>
  );
}

test('a surface inside a dialog takes Escape before the dialog does', () => {
  const onEscape = vi.fn();
  const onClose = vi.fn();
  render(
    <Modal open onClose={onClose} title="Settings">
      <Surface onEscape={onEscape} />
    </Modal>,
  );
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
  expect(onEscape).toHaveBeenCalledTimes(1);
  expect(onClose).not.toHaveBeenCalled();
});

test('a surface with nothing to call leaves Escape to the dialog it stands in', () => {
  const onClose = vi.fn();
  render(
    <Modal open onClose={onClose} title="Settings">
      <Surface onEscape={null} />
    </Modal>,
  );
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('Escape elsewhere in the dialog is still the dialog\'s', () => {
  const onEscape = vi.fn();
  const onClose = vi.fn();
  render(
    <Modal open onClose={onClose} title="Settings">
      <Surface onEscape={onEscape} />
      <button type="button">Beside the surface</button>
    </Modal>,
  );
  fireEvent.keyDown(screen.getByRole('button', { name: 'Beside the surface' }), { key: 'Escape' });
  expect(onEscape).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledTimes(1);
});
