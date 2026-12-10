/**
 * The approval card's contract: rows read as label and value with the
 * warning said in words, the primary comes first and names its keys and its
 * confirmation, waiting is announced with its own Cancel, a held primary
 * says why, and focus is never dropped as the choices change.
 */

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { AskDock } from '../AskDock/index.js';
import { APPROVAL_CARD_LABELS, ApprovalCard, type ApprovalCardProps } from './index.js';

afterEach(cleanup);

const rows: ApprovalCardProps['rows'] = [
  { key: 'now', label: 'Now', value: 'Fifty a month' },
  { key: 'soon', label: 'At once', value: 'New work stops', tone: 'warning' },
];

function card(props: Partial<ApprovalCardProps> = {}) {
  return (
    <ApprovalCard
      title="Raise the monthly limit"
      rows={rows}
      action={{ label: 'Raise the limit', onAction: () => {} }}
      onCancel={() => {}}
      {...props}
    />
  );
}

async function violations(container: HTMLElement) {
  const result = await axe.run(container, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } });
  return result.violations.map((violation) => violation.id);
}

describe('ApprovalCard', () => {
  test('a region named by its title, with rows as terms and details', () => {
    render(card());
    const region = screen.getByRole('region', { name: 'Raise the monthly limit' });
    const terms = within(region).getAllByRole('term').map((term) => term.textContent);
    expect(terms).toEqual(['Now', 'At once']);
    const details = within(region).getAllByRole('definition').map((detail) => detail.textContent);
    expect(details).toEqual(['Fifty a month', 'Warning: New work stops']);
  });

  test('a warning row carries its tone class, a default row does not', () => {
    const { container } = render(card());
    const drawn = container.querySelectorAll('.crewlet-approval-card__row');
    expect(drawn[0]?.classList.contains('crewlet-approval-card__row--warning')).toBe(false);
    expect(drawn[1]?.classList.contains('crewlet-approval-card__row--warning')).toBe(true);
  });

  test('the primary comes first, then the alternatives, then Cancel, beside the default line', () => {
    const onAction = vi.fn();
    const other = vi.fn();
    const onCancel = vi.fn();
    const { container } = render(
      card({
        action: { label: 'Raise the limit', onAction },
        alternatives: [{ label: 'Other amount', onAction: other }],
        onCancel,
      }),
    );
    const buttons = within(container.querySelector('.crewlet-approval-card__choices') as HTMLElement).getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual(['Raise the limit', 'Other amount', 'Cancel']);
    fireEvent.click(buttons[0] as HTMLElement);
    fireEvent.click(buttons[1] as HTMLElement);
    fireEvent.click(buttons[2] as HTMLElement);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(other).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.getByText(APPROVAL_CARD_LABELS.note)).toBeTruthy();
  });

  test('the note is replaced or left out, and every word can be the caller’s', () => {
    const { rerender } = render(card({ note: 'Takes effect today.' }));
    expect(screen.getByText('Takes effect today.')).toBeTruthy();
    rerender(card({ note: null }));
    expect(screen.queryByText(APPROVAL_CARD_LABELS.note)).toBeNull();
    rerender(card({ labels: { cancel: 'Keep it', note: 'Not yet.' } }));
    expect(screen.getByRole('button', { name: 'Keep it' })).toBeTruthy();
    expect(screen.getByText('Not yet.')).toBeTruthy();
  });

  test('the key hint is named in aria-keyshortcuts, and a confirmation is read as a description', () => {
    render(card({ action: { label: 'Raise the limit', onAction: () => {}, confirm: 'passkey', shortcut: ['Enter'] } }));
    const primary = screen.getByRole('button', { name: 'Raise the limit' });
    expect(primary.getAttribute('aria-keyshortcuts')).toBe('Enter');
    expect(primary.querySelector('.crewlet-kbd')).not.toBeNull();
    const described = (primary.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent);
    expect(described).toContain(APPROVAL_CARD_LABELS.passkey);
  });

  test('waiting: the primary leaves, the message is in a polite region, and Cancel is its own', () => {
    const onCancel = vi.fn();
    const onCancelWaiting = vi.fn();
    const { rerender } = render(card({ onCancel, onCancelWaiting }));
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');
    rerender(card({ state: 'waiting', waitingMessage: 'Waiting for the payment page', onCancel, onCancelWaiting }));
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('Waiting for the payment page');
    expect(screen.queryByRole('button', { name: 'Raise the limit' })).toBeNull();
    expect(screen.queryByText(APPROVAL_CARD_LABELS.note)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: APPROVAL_CARD_LABELS.cancelWaiting }));
    expect(onCancelWaiting).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('a held primary says why, keeps focus, and does not act; Cancel stays', () => {
    const onAction = vi.fn();
    render(card({ action: { label: 'Raise the limit', onAction, shortcut: ['Enter'] }, disabledReason: 'The service is not answering.' }));
    const primary = screen.getByRole('button', { name: 'Raise the limit' });
    expect(primary.getAttribute('aria-disabled')).toBe('true');
    expect(primary.hasAttribute('disabled')).toBe(false);
    expect(primary.hasAttribute('aria-keyshortcuts')).toBe(false);
    const described = (primary.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent);
    expect(described).toContain('The service is not answering.');
    fireEvent.click(primary);
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Cancel' }).getAttribute('aria-disabled')).toBeNull();
  });

  test('busy: the primary spins, the card is busy, and the other choices are held', () => {
    const { container } = render(card({ state: 'busy', alternatives: [{ label: 'Other amount', onAction: () => {} }] }));
    expect(container.querySelector('section')?.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('button', { name: 'Raise the limit' }).getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('button', { name: 'Other amount' }).getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByRole('button', { name: 'Cancel' }).getAttribute('aria-disabled')).toBe('true');
  });

  test('focus held by a choice that leaves moves to what replaced it', () => {
    const { rerender } = render(card({ alternatives: [{ label: 'Open it again', onAction: () => {} }] }));
    screen.getByRole('button', { name: 'Raise the limit' }).focus();
    rerender(card({ state: 'waiting', waitingMessage: 'Waiting', alternatives: [{ label: 'Open it again', onAction: () => {} }] }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open it again' }));
    rerender(card({ state: 'done', receipt: 'Raised.' }));
    expect(document.activeElement?.textContent).toContain('Raised.');
  });

  test('focus elsewhere on the page is not pulled into the card', () => {
    const { rerender } = render(
      <>
        <button type="button">Elsewhere</button>
        {card()}
      </>,
    );
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });
    elsewhere.focus();
    rerender(
      <>
        <button type="button">Elsewhere</button>
        {card({ state: 'done' })}
      </>,
    );
    expect(document.activeElement).toBe(elsewhere);
    expect(screen.getByText(APPROVAL_CARD_LABELS.done)).toBeTruthy();
  });

  test('in an ask panel proposal slot, focus lands on the primary when the card arrives', () => {
    const dock = (proposal: ReactNode) => (
      <AskDock label="Ask" value="" onValueChange={() => {}} open onOpenChange={() => {}} onChoose={() => {}} emptyLabel="Nothing yet" proposal={proposal} />
    );
    const { rerender } = render(dock(undefined));
    rerender(dock(card({ alternatives: [{ label: 'Keep', onAction: () => {} }] })));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Raise the limit' }));
  });

  test('axe finds nothing in any state', async () => {
    const states: Partial<ApprovalCardProps>[] = [
      { action: { label: 'Raise the limit', onAction: () => {}, confirm: 'code', shortcut: ['Enter'] }, alternatives: [{ label: 'Keep', onAction: () => {} }] },
      { state: 'waiting', waitingMessage: 'Waiting for the payment page' },
      { state: 'busy' },
      { state: 'done', receipt: 'Raised.' },
      { disabledReason: 'The service is not answering.' },
    ];
    for (const props of states) {
      const { container, unmount } = render(<main>{card(props)}</main>);
      expect(await violations(container)).toEqual([]);
      unmount();
    }
  });
});
