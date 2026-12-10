/**
 * A one-time code field in a browser: each digit stands in its cell, the gap
 * after the third is wider, the text never scrolls once six digits are in,
 * the row narrows to a phone, and the static markup a page with no script
 * draws is the component's drawing.
 */
import { afterEach, expect, test } from 'vitest';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { CodeField, type CodeFieldSize } from '@crewlethq/ui';
import '@crewlethq/tokens/css/control-scale';
import readme from '../../../packages/ui/README.md?raw';

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  flushSync(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

/** The documented markup for a page with no script: the plain field, then the refused one. */
function staticMarkup(): string[] {
  const start = readme.indexOf('## One-time code field');
  const section = readme.slice(readme.indexOf('### Without script', start), readme.indexOf('\n## ', start + 1));
  return [...section.matchAll(/```html\n([\s\S]*?)```/g)].map(([, html = '']) => html);
}

const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

/** Draws the component and the documented markup side by side, each in a column `width` wide. */
async function mount(width: number, { size = 'lg', region = '' }: { size?: CodeFieldSize; region?: string } = {}) {
  host = document.createElement('div');
  host.className = region;
  host.style.cssText = `display: grid; grid-template-columns: ${width}px ${width}px; gap: 24px; padding: 16px; width: max-content;`;
  const drawn = document.createElement('div');
  const documented = document.createElement('div');
  documented.innerHTML = staticMarkup()[0]!.replace('crewlet-code-field--lg', `crewlet-code-field--${size}`);
  host.append(drawn, documented);
  document.body.append(host);
  root = createRoot(drawn);
  flushSync(() => root!.render(<CodeField name="code" label="Code" helper="The six digits from the email." size={size} />));
  // The digits are drawn only once typed, so their face is asked for up front.
  await Promise.all(['500 20px "Geist Mono"', '500 16px "Geist Mono"'].map((font) => document.fonts.load(font)));
  await frames();
  return [drawn, documented].map((column) => ({
    column,
    field: column.querySelector<HTMLElement>('.crewlet-code-field')!,
    input: column.querySelector<HTMLInputElement>('.crewlet-code-field__control')!,
    cells: [...column.querySelectorAll<HTMLElement>('.crewlet-code-field__cell')],
  }));
}

/** Where each digit of the input's value is centred, from its padding, its font's advance and its letter spacing. */
function digitCentres(input: HTMLInputElement): number[] {
  const style = getComputedStyle(input);
  const context = document.createElement('canvas').getContext('2d')!;
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const advance = context.measureText('0').width;
  const step = advance + Number.parseFloat(style.letterSpacing);
  const start = input.getBoundingClientRect().left + Number.parseFloat(style.paddingLeft);
  return [...input.value].map((_, index) => start + index * step + advance / 2);
}

/** Types a full code, puts the caret after it, and gives the browser a frame to scroll if it was going to. */
async function fill(input: HTMLInputElement) {
  input.focus();
  input.value = '482913';
  input.setSelectionRange(6, 6);
  await frames();
}

type Mounted = Awaited<ReturnType<typeof mount>>[number];

const centre = (box: DOMRect) => box.left + box.width / 2;

for (const width of [480, 248]) {
  test(`${width}px: every digit stands in its own cell, and six of them never scroll the field`, async () => {
    for (const { column, field, input, cells } of await mount(width)) {
      const where = `${width}px ${column === host!.firstElementChild ? 'component' : 'static markup'}`;
      expect(cells, where).toHaveLength(6);
      await fill(input);
      expect(input.scrollLeft, where).toBe(0);
      expect(input.scrollWidth, where).toBeLessThanOrEqual(input.clientWidth);

      const boxes = cells.map((cell) => cell.getBoundingClientRect());
      digitCentres(input).forEach((x, index) => {
        const box = boxes[index]!;
        expect(x, `${where} digit ${index + 1} inside its cell`).toBeGreaterThan(box.left);
        expect(x, `${where} digit ${index + 1} inside its cell`).toBeLessThan(box.right);
        // The gap after the third is shared out over the row: 0.4 of its extra 4px at most.
        expect(Math.abs(x - centre(box)), `${where} digit ${index + 1} off centre`).toBeLessThanOrEqual(1.7);
      });

      // The row fits its column, and its run past the last cell is hidden rather than laid out.
      const row = field.getBoundingClientRect();
      expect(boxes[5]!.right - boxes[0]!.left, where).toBeLessThanOrEqual(width);
      expect(column.scrollWidth, where).toBeLessThanOrEqual(column.clientWidth);
      // Room for the focus ring, which stands a pixel outside each cell.
      expect(boxes[0]!.left - row.left, where).toBeGreaterThanOrEqual(1);
      expect(boxes[0]!.top - row.top, where).toBeGreaterThanOrEqual(1);
      expect(row.right - boxes[5]!.right, where).toBeGreaterThanOrEqual(1);
      input.blur();
    }
  });
}

test('the cells are 44px tall and square at their widest, with a wider gap after the third', async () => {
  const [drawn] = await mount(480);
  const boxes = drawn!.cells.map((cell) => cell.getBoundingClientRect());
  for (const box of boxes) {
    expect(box.height).toBe(44);
    expect(box.width).toBeCloseTo(44, 1);
  }
  const gaps = boxes.slice(1).map((box, index) => box.left - boxes[index]!.right);
  expect(gaps.map((gap) => Math.round(gap))).toEqual([8, 8, 12, 8, 8]);
});

test('a phone narrows the cells and keeps them a control tall', async () => {
  const [drawn] = await mount(248);
  for (const cell of drawn!.cells) {
    const box = cell.getBoundingClientRect();
    expect(box.height).toBe(44);
    expect(box.width).toBeLessThan(44);
    expect(box.width).toBeGreaterThanOrEqual(24);
  }
});

test('the medium field follows the control scale: 30px by default, 36px comfortable', async () => {
  const [plain] = await mount(480, { size: 'md' });
  expect(plain!.cells[0]!.getBoundingClientRect().height).toBe(30);
  flushSync(() => root?.unmount());
  host?.remove();

  const [comfortable] = await mount(480, { size: 'md', region: 'crewlet-control-scale-comfortable' });
  expect(comfortable!.cells[0]!.getBoundingClientRect().height).toBe(36);
  // The large step is kept by the comfortable scale.
  flushSync(() => root?.unmount());
  host?.remove();
  const [large] = await mount(480, { region: 'crewlet-control-scale-comfortable' });
  expect(large!.cells[0]!.getBoundingClientRect().height).toBe(44);
});

test('the documented static markup draws exactly what the component draws', async () => {
  const [drawn, documented] = await mount(480);
  const look = ({ field, cells, input }: Mounted) => {
    const origin = field.getBoundingClientRect();
    const style = getComputedStyle(input);
    return {
      cells: cells.map((cell) => {
        const box = cell.getBoundingClientRect();
        const seen = getComputedStyle(cell);
        return [box.left - origin.left, box.top - origin.top, box.width, box.height, seen.backgroundColor, seen.borderTopColor, seen.borderTopLeftRadius];
      }),
      text: [style.fontFamily, style.fontSize, style.letterSpacing, style.paddingLeft, style.color],
    };
  };
  expect(look(documented!)).toEqual(look(drawn!));
});

test('a refused field draws every cell on the danger edge, from the input it describes', async () => {
  host = document.createElement('div');
  host.style.cssText = 'width: 480px; padding: 16px;';
  host.innerHTML = `${staticMarkup()[1]}<span class="probe" style="color: var(--color-feedback-danger)"></span>`;
  document.body.append(host);
  await frames();
  const danger = getComputedStyle(host.querySelector('.probe')!).color;
  const input = host.querySelector<HTMLInputElement>('.crewlet-code-field__control')!;
  for (const cell of host.querySelectorAll('.crewlet-code-field__cell')) {
    expect(getComputedStyle(cell).borderTopColor).toBe(danger);
  }
  // Focused, the ring keeps the danger colour.
  input.focus();
  await frames();
  for (const cell of host.querySelectorAll('.crewlet-code-field__cell')) {
    expect(getComputedStyle(cell).outlineColor).toBe(danger);
    expect(getComputedStyle(cell).outlineStyle).toBe('solid');
  }
  input.blur();
});
