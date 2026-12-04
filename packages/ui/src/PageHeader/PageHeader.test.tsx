/**
 * The header's one hard rule is the heading: a level that does not follow the
 * page's outline is a document a reader navigating by heading cannot move
 * around at all.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { installSheets, px } from '../../../../apps/ui-tests/src/cascade.js';
import { ObjectHeader } from '../ObjectHeader/index.js';
import { HeadingLevelProvider } from '../utils/index.js';
import { PageHeader } from './index.js';

afterEach(cleanup);

test('the title is a level 2 heading under the shell that spends the h1', () => {
  render(<PageHeader title="Coding runs" />);
  expect(screen.getByRole('heading', { level: 2, name: 'Coding runs' })).toBeDefined();
});

test('it follows the level of the surface it is in', () => {
  render(
    <HeadingLevelProvider level={3}>
      <PageHeader title="Access" />
    </HeadingLevelProvider>,
  );
  expect(screen.getByRole('heading', { level: 3, name: 'Access' })).toBeDefined();
});

test('an explicit level wins over the surrounding one', () => {
  render(
    <HeadingLevelProvider level={3}>
      <PageHeader title="Access" headingLevel={4} />
    </HeadingLevelProvider>,
  );
  expect(screen.getByRole('heading', { level: 4, name: 'Access' })).toBeDefined();
});

test('badges and actions are beside the heading, never inside it', () => {
  render(
    <PageHeader
      title="People"
      badges={<span>12 seats</span>}
      actions={<button>Add a seat</button>}
      description="Every seat and what it is doing."
    />,
  );
  // The heading is the screen's name. A heading that also read "Add a seat"
  // would announce the screen as its name plus every verb on it.
  const heading = screen.getByRole('heading', { level: 2 });
  expect(heading.textContent).toBe('People');
  expect(heading.contains(screen.getByRole('button', { name: 'Add a seat' }))).toBe(false);
  expect(screen.getByText('12 seats')).toBeDefined();
  expect(screen.getByText('Every seat and what it is doing.')).toBeDefined();
});

test('the heading can be named as a region label', () => {
  render(
    <section aria-labelledby="runs-title">
      <PageHeader title="Coding runs" titleId="runs-title" />
    </section>,
  );
  expect(screen.getByRole('region', { name: 'Coding runs' })).toBeDefined();
});

test('the screen title keeps the page leading', () => {
  // A heading element takes the baseline's tight step, and the head is one
  // line above one sentence: at 1.2 the two sit closer than the gap between
  // them and the head reads as three lines of something rather than a title
  // with a caption under it.
  const css = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'PageHeader.css'),
    'utf8',
  );
  const title = /\.crewlet-page-header__title\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(title).toMatch(/line-height:\s*var\(--font-line-height-normal\)/);
});

test("a header's sentence takes the wide measure, in PageHeader and ObjectHeader alike", () => {
  // One statement read once, not prose: at prose's 68ch a 100-character
  // caption wrapped onto a second line beside a header row over 800px wide.
  // The two headers' sentences are one decision, so they are held together.
  const uninstall = installSheets('PageHeader/PageHeader.css', 'ObjectHeader/ObjectHeader.css');
  try {
    const { container } = render(
      <>
        <PageHeader title="Integrations" description="The tools your agents work with." />
        <ObjectHeader kind="Integration" title="Slack" description="Where the company talks." />
      </>,
    );
    // jsdom resolves `ch` against the element's own size, so each sentence is
    // compared with a probe at the same size set to each measure's token.
    const size = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../tokens/tokens/size.json'), 'utf8')).size;
    const resolved = (element: Element, measure: string) => {
      const probe = document.createElement('div');
      probe.style.fontSize = getComputedStyle(element).fontSize;
      probe.style.maxWidth = measure;
      element.parentElement!.append(probe);
      return getComputedStyle(probe).maxWidth;
    };
    for (const selector of ['.crewlet-page-header__description', '.crewlet-object-header__description']) {
      const sentence = container.querySelector(selector)!;
      expect(getComputedStyle(sentence).maxWidth).toBe(resolved(sentence, size.measureWide.value));
      expect(getComputedStyle(sentence).maxWidth).not.toBe(resolved(sentence, size.measure.value));
    }
  } finally {
    uninstall();
  }
});

test('a large head draws the title at the display step in bold, and the default keeps the dense one', () => {
  const uninstall = installSheets('PageHeader/PageHeader.css');
  try {
    const { container } = render(
      <>
        <PageHeader title="Coding runs" description="Every run." />
        <PageHeader size="lg" title="Members" description="Everyone with a role." />
      </>,
    );
    const [dense, large] = [...container.querySelectorAll('.crewlet-page-header__title')] as [Element, Element];
    const [denseSentence, largeSentence] = [...container.querySelectorAll('.crewlet-page-header__description')] as [Element, Element];
    expect(px(dense, 'font-size')).toBe(20);
    expect(getComputedStyle(dense).fontWeight).toBe('600');
    expect(px(large, 'font-size')).toBe(28);
    expect(getComputedStyle(large).fontWeight).toBe('700');
    expect(px(denseSentence, 'font-size')).toBe(13);
    expect(px(largeSentence, 'font-size')).toBe(14);
  } finally {
    uninstall();
  }
});

test('tabs take a line of their own after the actions, outside the heading', () => {
  const uninstall = installSheets('PageHeader/PageHeader.css');
  try {
    const { container } = render(
      <PageHeader
        title="Members"
        actions={<button>Invite people</button>}
        tabs={
          <div role="tablist" aria-label="Members">
            <button role="tab" aria-selected="true">
              Active
            </button>
          </div>
        }
      />,
    );
    const header = container.querySelector('.crewlet-page-header')!;
    const tabs = container.querySelector('.crewlet-page-header__tabs')!;
    expect(header.lastElementChild).toBe(tabs);
    expect(tabs.contains(screen.getByRole('tablist', { name: 'Members' }))).toBe(true);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Members');
    // The whole row, so it wraps under the title and the actions at every width.
    expect(getComputedStyle(tabs).flexBasis).toBe('100%');
    expect(getComputedStyle(tabs).flexShrink).toBe('0');
  } finally {
    uninstall();
  }
});

test('a head with no tabs draws no row for them', () => {
  const { container } = render(<PageHeader title="Members" />);
  expect(container.querySelector('.crewlet-page-header__tabs')).toBeNull();
});
