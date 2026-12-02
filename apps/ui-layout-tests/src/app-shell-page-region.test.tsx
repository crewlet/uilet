/**
 * THE SHELL'S PAGE REGION (`pageLabel`) LEAVES THE SCREEN WHERE IT WAS.
 *
 * The region wraps the content column, never the screen, so a rule keyed on a
 * screen being the column's direct child keeps matching, and the column
 * still resolves a percentage against the scroller's height. Its layer target
 * is the scroller's view, so a sheet opened from a scrolled screen is drawn
 * on screen, beside an aside column it leaves clear.
 */
import axe from 'axe-core';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';
import {
  AppShell,
  ListDetail,
  Modal,
  SectionFrame,
  Select,
  SidePanel,
  SidebarNav,
  type AppShellProps,
} from '@crewlethq/ui';

let root: Root | null = null;
let host: HTMLDivElement | null = null;
let style: HTMLStyleElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  style?.remove();
  root = null;
  host = null;
  style = null;
});

async function mount(node: ReactNode): Promise<HTMLElement> {
  await page.viewport(1440, 900);
  host = document.createElement('div');
  host.style.cssText = 'height: 100vh;';
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root!.render(node));
  await document.fonts.ready;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await Promise.all(document.getAnimations().map((animation) => animation.finished));
  return host;
}

function unmount(): void {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
}

const part = (name: string) => host!.querySelector<HTMLElement>(`.crewlet-app-shell__${name}`)!;
const rect = (element: Element) => element.getBoundingClientRect();

function Shell({ paged, children, ...rest }: { paged: boolean; children: ReactNode } & Partial<AppShellProps>) {
  return (
    <AppShell topbar={<AppShell.Topbar title="Settings" />} pageLabel={paged ? 'Page' : undefined} {...rest}>
      {children}
    </AppShell>
  );
}

function Sections() {
  return (
    <SectionFrame columnWidth="236px">
      <SectionFrame.Nav scope="Settings" location="#/settings/people">
        <SidebarNav label="Settings sections">
          <SidebarNav.Item href="#/settings/people" label="People" current />
          <SidebarNav.Item href="#/settings/limits" label="Limits" />
        </SidebarNav>
      </SectionFrame.Nav>
      <SectionFrame.Body>
        <p>One short section.</p>
      </SectionFrame.Body>
    </SectionFrame>
  );
}

// THE KIT'S OWN DIRECT-CHILD RULE (`:has(> .crewlet-section-frame)`) takes the
// column's padding back and holds it at the view's height at least: with a
// percentage, which the column resolves against the region as it did against
// the scroller. Mutation: wrap the screen in a second box, or give the region
// no definite height, and the column keeps its padding or its height falls.
test('a section frame takes the column flush and at least the view tall, as without a region', async () => {
  const drawn = async (paged: boolean) => {
    await mount(
      <Shell paged={paged}>
        <Sections />
      </Shell>,
    );
    const column = part('content');
    const main = part('main');
    const result = {
      padding: getComputedStyle(column).padding,
      height: rect(column).height,
      view: main.clientHeight,
      frame: rect(host!.querySelector('.crewlet-section-frame')!).height,
    };
    unmount();
    return result;
  };
  const without = await drawn(false);
  const within = await drawn(true);
  expect(within.padding).toBe('0px');
  expect(within.height).toBeGreaterThanOrEqual(within.view - 0.5);
  expect(within.frame).toBeGreaterThanOrEqual(within.view - 0.5);
  expect(within).toEqual(without);
});

// AN APPLICATION'S OWN FLUSH FRAME, keyed the same way, and drawn to the
// column's full height on a fill screen.
test("an application's direct-child rule still matches, and its frame still fills a fill screen", async () => {
  style = document.createElement('style');
  style.textContent = `
    .crewlet-app-shell__content:has(> .test-frame) { padding: 0; gap: 0; }
    .test-frame { display: flex; height: 100%; min-height: 0; }
  `;
  document.head.append(style);
  await mount(
    <Shell paged fill>
      <div className="test-frame">The frame.</div>
    </Shell>,
  );
  const column = part('content');
  const frame = host!.querySelector<HTMLElement>('.test-frame')!;
  expect(frame.parentElement).toBe(column);
  expect(getComputedStyle(column).paddingTop).toBe('0px');
  expect(rect(frame).height).toBeCloseTo(part('main').clientHeight, 0);
  expect(rect(frame).top).toBeCloseTo(rect(part('main')).top, 0);
});

// AND ON A SCROLLING SCREEN the column still resolves a percentage against the
// view's height. Mutation: make the region a plain block, whose height is not
// definite, and the column falls to its content's height.
test("an application's percentage on a scrolling screen's column still reads the view's height", async () => {
  style = document.createElement('style');
  style.textContent = '.crewlet-app-shell__content:has(> .test-short) { min-height: 100%; }';
  document.head.append(style);
  await mount(
    <Shell paged>
      <p className="test-short">A short screen.</p>
    </Shell>,
  );
  expect(Math.abs(rect(part('content')).height - part('main').clientHeight)).toBeLessThanOrEqual(1);
});

// A SCROLLING SCREEN'S COLUMN keeps its measure and its place: centred at its
// maximum width, as tall as what it holds.
test('a scrolling screen draws its column where it did', async () => {
  const drawn = async (paged: boolean) => {
    await mount(
      <Shell paged={paged}>
        <p>A short screen.</p>
      </Shell>,
    );
    const box = rect(part('content'));
    unmount();
    return { left: box.left, width: box.width, top: box.top, height: box.height };
  };
  expect(await drawn(true)).toEqual(await drawn(false));
});

const LINES = Array.from({ length: 80 }, (_, at) => `Line ${String(at + 1)}`);

const aside = (
  <SidePanel title="Ask Crewlet" onClose={() => {}} initialFocus="none">
    <p>The panel stays operable.</p>
  </SidePanel>
);

/** A long screen beside the aside column, with a select halfway down it. */
function ScrolledPage({ sheet = false }: { sheet?: boolean }) {
  return (
    <Shell paged aside={aside} asideShape="column" asideLabel="Ask Crewlet" asideWidth={420}>
      {LINES.slice(0, 40).map((line) => (
        <p key={line}>{line}</p>
      ))}
      <Select
        ariaLabel="Access"
        value="read"
        options={[
          { value: 'read', label: 'Read' },
          { value: 'operate', label: 'Operate' },
          { value: 'configure', label: 'Configure' },
        ]}
      />
      {LINES.slice(40).map((line) => (
        <p key={line}>{line}</p>
      ))}
      <Modal open={sheet} onClose={() => {}} variant="sheet" title="Set up identity">
        <p>Choose the key file the vendor gave you, then check it.</p>
      </Modal>
    </Shell>
  );
}

/** A fill screen's list and detail beside the aside column, as the regression's page was drawn. */
function FillPage({ sheet = false }: { sheet?: boolean }) {
  return (
    <Shell paged fill aside={aside} asideShape="column" asideLabel="Ask Crewlet" asideWidth={420}>
      <ListDetail list={<p>GitHub</p>} showing="detail">
        {LINES.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </ListDetail>
      <Modal open={sheet} onClose={() => {}} variant="sheet" title="Set up identity">
        <p>Choose the key file the vendor gave you, then check it.</p>
      </Modal>
    </Shell>
  );
}

const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

/** Scrolls the screen to `top` (clamped by the browser), and answers where it came to rest. */
async function scrollTo(top: number): Promise<number> {
  const main = part('main');
  main.scrollTop = top;
  await frames();
  return main.scrollTop;
}

/** Opens the sheet over the drawn page, and answers its rectangle, its veil's and the view's. */
async function openSheet(page: (sheet: boolean) => ReactNode) {
  flushSync(() => root!.render(page(true)));
  await frames();
  await Promise.all(document.getAnimations().map((animation) => animation.finished));
  const main = part('main');
  const view = rect(main);
  return {
    sheet: rect(document.querySelector('.crewlet-modal')!),
    veil: rect(document.querySelector('.crewlet-modal-overlay')!),
    view: { top: view.top, left: view.left, right: view.left + main.clientWidth, bottom: view.top + main.clientHeight },
    aside: rect(part('aside')),
  };
}

/** Within a pixel: a scroll offset can be fractional. */
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1);

// THE SHEET IS DRAWN IN THE VIEW, wherever the reader is: at the screen's top,
// halfway down and at its end, its veil is the scroller's view and the sheet
// stands inside it, clear of the aside column. Opening it scrolls nothing.
// Mutation: let the target cover the screen's whole length, or stop it
// sticking, and the sheet is drawn above or below the view.
test.each([
  ['at the top of', 0],
  ['halfway down', 600],
  ['at the end of', Number.MAX_SAFE_INTEGER],
])("a sheet opened %s a long screen covers the scroller's view, clear of the aside", async (_, offset) => {
  await mount(<ScrolledPage />);
  const rest = await scrollTo(offset);
  if (offset > 0) expect(rest).toBeGreaterThan(500);
  const { sheet, veil, view, aside: beside } = await openSheet((open) => <ScrolledPage sheet={open} />);
  near(veil.top, view.top);
  near(veil.left, view.left);
  near(veil.bottom, view.bottom);
  near(veil.right, view.right);
  expect(sheet.top).toBeGreaterThanOrEqual(view.top - 1);
  expect(sheet.bottom).toBeLessThanOrEqual(view.bottom + 1);
  expect(sheet.right).toBeLessThanOrEqual(beside.left + 0.5);
  expect(part('main').scrollTop).toBe(rest);
});

test('a sheet opened on a fill screen covers the view, clear of the aside', async () => {
  await mount(<FillPage />);
  const { sheet, veil, view, aside: beside } = await openSheet((open) => <FillPage sheet={open} />);
  near(veil.top, view.top);
  near(veil.bottom, view.bottom);
  near(veil.right, view.right);
  expect(sheet.bottom).toBeLessThanOrEqual(view.bottom + 1);
  expect(sheet.right).toBeLessThanOrEqual(beside.left + 0.5);
});

// THE REGION'S END INSET, set on the region, keeps a surface clear of a panel
// drawn over the region's end edge.
test('the region end inset keeps the sheet clear of the end edge', async () => {
  style = document.createElement('style');
  style.textContent = '.crewlet-app-shell__page { --crewlet-layer-region-inset-end: 120px; }';
  document.head.append(style);
  await mount(<ScrolledPage />);
  await scrollTo(600);
  const { sheet, veil, view } = await openSheet((open) => <ScrolledPage sheet={open} />);
  near(veil.right, view.right - 120);
  near(veil.top, view.top);
  expect(sheet.right).toBeLessThanOrEqual(view.right - 120 + 0.5);
});

// A LIST OPENED LOW IN THE VIEW, on a screen scrolled halfway, is placed inside
// the view: its host is the region's target, which is the view rather than
// the screen's length.
test('a select opened low in the view of a scrolled screen opens inside the view', async () => {
  await mount(<ScrolledPage />);
  const main = part('main');
  const field = host!.querySelector<HTMLElement>('[role="combobox"]')!;
  // The field 40px above the view's foot.
  const rest = await scrollTo(main.scrollTop + rect(field).bottom - (rect(main).top + main.clientHeight) + 40);
  expect(rest).toBeGreaterThan(500);
  field.click();
  await frames();
  const panel = rect(document.querySelector('.crewlet-select__menu')!);
  const view = rect(main);
  expect(panel.height).toBeGreaterThan(0);
  expect(panel.top).toBeGreaterThanOrEqual(view.top - 1);
  expect(panel.bottom).toBeLessThanOrEqual(view.top + main.clientHeight + 1);
  expect(main.scrollTop).toBe(rest);
});

// AXE ON THE DRAWN PAGE: the WCAG rules and the landmark rules, with the region
// inside `main` and its sheet open beside the aside.
test('the shell with a page region and an open sheet beside the aside has no accessibility violations', async () => {
  await mount(<ScrolledPage sheet />);
  const result = await axe.run(host!, {
    runOnly: {
      type: 'rule',
      values: [
        ...axe
          .getRules(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .map((rule) => rule.ruleId),
        'landmark-main-is-top-level',
        'landmark-complementary-is-top-level',
        'landmark-no-duplicate-main',
        'landmark-unique',
      ],
    },
    resultTypes: ['violations'],
  });
  expect(result.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.html).join(', ')}`)).toEqual([]);
});
