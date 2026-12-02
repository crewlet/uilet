/**
 * A page open elsewhere, as a chat shows it: an article named by the page's
 * title and described by its site and state, a still drawn only from an
 * address the card trusts, a loading state said in words, and one control
 * that brings the page forward.
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, expect, test, vi } from 'vitest';
import { PageCard, pageCardStill } from './index.js';

afterEach(cleanup);

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

const described = (element: Element) =>
  (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)
    .join(' | ');

// NAMED BY ITS TITLE, DESCRIBED BY ITS SITE AND STATE. Mutation: label the
// card by its site, or leave the status out of its description, and this fails.
test('the card is an article named by the page title and described by its site and status', () => {
  render(<PageCard title="Keys" site="appstoreconnect.apple.com" status="Waiting for you" statusTone="warning" />);
  const card = screen.getByRole('article', { name: 'Keys' });
  expect(described(card)).toBe('appstoreconnect.apple.com | Waiting for you');
});

// A STILL IS DRAWN ONLY FROM AN ADDRESS THE CARD TRUSTS: an inlined PNG or
// JPEG, a blob or a secure page. Mutation: draw any address, and the script,
// the HTML document and the plain HTTP page are drawn.
test('a still is drawn only from an inlined image, a blob or a secure address', () => {
  for (const ok of [PNG, 'data:image/jpeg;base64,/9j/4AAQ', 'blob:https://app.example/1', 'https://example.com/a.png']) {
    expect(pageCardStill(ok), ok).toBe(true);
  }
  for (const refused of ['javascript:alert(1)', 'data:text/html;base64,PGI+', 'data:image/svg+xml;base64,PHN2Zz4=', 'http://example.com/a.png', '']) {
    expect(pageCardStill(refused), refused).toBe(false);
  }
  const { rerender } = render(<PageCard title="Keys" site="appstoreconnect.apple.com" thumbnail={{ src: PNG, alt: 'The Keys page' }} />);
  expect(screen.getByRole('img', { name: 'The Keys page' }).getAttribute('src')).toBe(PNG);
  rerender(<PageCard title="Keys" site="appstoreconnect.apple.com" thumbnail={{ src: 'javascript:alert(1)', alt: 'The Keys page' }} />);
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByRole('article', { name: 'Keys' })).toBeTruthy();
});

// LOADING IS SAID IN WORDS and marked busy, never by the spinner alone.
// Mutation: draw the spinner without the words, and this fails.
test('a loading page says so and is marked busy', () => {
  const { rerender } = render(<PageCard title="Keys" site="appstoreconnect.apple.com" status="Ready" loading />);
  const card = screen.getByRole('article', { name: 'Keys' });
  expect(card.getAttribute('aria-busy')).toBe('true');
  expect(described(card)).toBe('appstoreconnect.apple.com | Loading');
  rerender(<PageCard title="Keys" site="appstoreconnect.apple.com" status="Ready" loading={false} />);
  expect(card.getAttribute('aria-busy')).toBeNull();
  expect(described(card)).toBe('appstoreconnect.apple.com | Ready');
});

// ONE CONTROL, NAMED BY WHAT IT DOES. Mutation: drop the label or the press,
// and this fails; a held control says why and does not press.
test('its one control is named by what it does, presses once, and says why it is held', () => {
  const onPress = vi.fn();
  const { rerender } = render(
    <PageCard title="Keys" site="appstoreconnect.apple.com" action={{ label: 'Show the browser', onPress }} />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Show the browser' }));
  expect(onPress).toHaveBeenCalledOnce();
  rerender(
    <PageCard
      title="Keys"
      site="appstoreconnect.apple.com"
      action={{ label: 'Show the browser', onPress, disabledReason: 'The browser is closed' }}
    />,
  );
  const held = screen.getByRole('button', { name: /Show the browser/ });
  expect(held.getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(held);
  expect(onPress).toHaveBeenCalledOnce();
  expect(screen.getByText('The browser is closed')).toBeTruthy();
});

test('no WCAG 2.2 A or AA violations, with a still, a status and a control', async () => {
  const { container } = render(
    <PageCard
      title="Keys"
      site="appstoreconnect.apple.com"
      thumbnail={{ src: PNG, alt: 'The Keys page' }}
      status="Waiting for you"
      statusTone="warning"
      action={{ label: 'Show the browser', onPress: () => {} }}
    />,
  );
  const result = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
    resultTypes: ['violations'],
  });
  expect(result.violations.map((violation) => violation.id)).toEqual([]);
});
