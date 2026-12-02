/**
 * The button's contract, which is more than its markup: what it forwards, how
 * an icon-only one is named, that a link wears exactly the same recipe, and
 * the two unavailable states that are deliberately not the native `disabled`.
 *
 * The first three cases are ported from the engine dashboard's
 * `ui/primitives.test.tsx`; the rest are what the merged API adds.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { EllipsisVerticalGlyph } from '@crewlethq/icons/glyphs';
import { themes } from '@crewlethq/tokens';
import { contrast, paletteStates, parseHex } from '@crewlethq/tokens/test/palette';
import { channels, installCss, installSheets, installThemed, px, userAction } from '../../../../apps/ui-tests/src/cascade.js';
import { Button, ButtonLink } from './index.js';
import { IconButton } from '../IconButton/index.js';
import { SearchTrigger } from '../SearchTrigger/index.js';

afterEach(cleanup);

describe('Button', () => {
  // A menu trigger and a list's Move buttons are built on it, and each needs
  // something a plain click target does not: a ref to hand focus back to, the
  // popup state a screen reader announces, a way out of the tab order.
  test('hands a ref, aria and data attributes, tabIndex and keys to the element it draws', () => {
    const ref = createRef<HTMLButtonElement>();
    const onKeyDown = vi.fn();
    render(
      <Button
        ref={ref}
        leadingIcon={<EllipsisVerticalGlyph />}
        variant="ghost"
        size="small"
        title="Actions"
        aria-haspopup="menu"
        aria-expanded={false}
        aria-controls="actions-menu"
        tabIndex={-1}
        data-node="seat:ceo"
        id="seat-actions"
        onKeyDown={onKeyDown}
      />,
    );
    const button = screen.getByRole('button', { name: 'Actions' });
    expect(ref.current).toBe(button);
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-controls')).toBe('actions-menu');
    expect(button.getAttribute('tabindex')).toBe('-1');
    expect(button.getAttribute('data-node')).toBe('seat:ceo');
    expect(button.id).toBe('seat-actions');
    // The recipe is still the primitive's own.
    expect(button.className).toBe('crewlet-btn crewlet-btn--ghost crewlet-btn--small crewlet-btn--square');
    fireEvent.keyDown(button, { key: 'ArrowDown' });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });

  test('an icon button is named by its title unless the caller names it more precisely', () => {
    render(
      <>
        <Button leadingIcon={<EllipsisVerticalGlyph />} title="Move up" />
        <Button leadingIcon={<EllipsisVerticalGlyph />} title="Move up" aria-label="Move goal 2 of 3 up" />
        <Button leadingIcon={<EllipsisVerticalGlyph />}>Add</Button>
      </>,
    );
    const [plain, named, labelled] = screen.getAllByRole('button');
    expect(plain!.getAttribute('aria-label')).toBe('Move up');
    expect(named!.getAttribute('aria-label')).toBe('Move goal 2 of 3 up');
    expect(named!.getAttribute('title')).toBe('Move up');
    // A button with visible text is named by that text, not by a duplicate.
    expect(labelled!.getAttribute('aria-label')).toBeNull();
  });

  test('a toggle says whether it is on', () => {
    const { rerender } = render(<Button pressed={false}>Only failures</Button>);
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false');
    rerender(<Button pressed>Only failures</Button>);
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
  });

  test('a loading button keeps its focus and refuses the press', () => {
    // The native `disabled` takes focus off the control the reader just used
    // and drops it on the page body, then refuses to give it back when the
    // action finishes.
    const onClick = vi.fn();
    const { rerender } = render(
      <Button leadingIcon={<EllipsisVerticalGlyph />} onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    button.focus();
    rerender(
      <Button leadingIcon={<EllipsisVerticalGlyph />} loading onClick={onClick}>
        Save
      </Button>,
    );

    expect(document.activeElement).toBe(button);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect((button as HTMLButtonElement).disabled).toBe(false);
    // The label is untouched, so the button still says what it does.
    expect(button.textContent).toBe('Save');
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  test('a disabled reason is reachable, and read after the name rather than instead of it', () => {
    const onClick = vi.fn();
    render(
      <Button disabledReason="Add at least one reporting line first" onClick={onClick}>
        Review and save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Review and save' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect((button as HTMLButtonElement).disabled).toBe(false);
    // Focusable, which a natively disabled button is not: the explanation is
    // unreachable by keyboard otherwise.
    button.focus();
    expect(document.activeElement).toBe(button);
    const described = button.getAttribute('aria-describedby');
    expect(described).toBeTruthy();
    expect(document.getElementById(described!)?.textContent).toBe('Add at least one reporting line first');
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  test('asChild puts the recipe on somebody else’s element without a nested button', () => {
    render(
      <Button asChild variant="secondary" size="small">
        <a href="#/org">Open</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Open' });
    expect(link.className).toBe('crewlet-btn crewlet-btn--secondary crewlet-btn--small crewlet-btn--square');
    expect(screen.queryByRole('button')).toBeNull();
  });
});

/**
 * A SHORTCUT IS DRAWN, NAMED AND NEVER READ AS THE NAME. The keys follow the
 * label in the button's own ink, spelled for the reader's platform; a screen
 * reader hears the label as the name and the keys from `aria-keyshortcuts`.
 */
describe('a shortcut', () => {
  /** Runs `body` as if on an Apple platform or not, whatever this machine is. */
  function onPlatform(apple: boolean, body: () => void) {
    Object.defineProperty(navigator, 'userAgentData', {
      value: { platform: apple ? 'macOS' : 'Windows' },
      configurable: true,
    });
    try {
      body();
    } finally {
      delete (navigator as Navigator & { userAgentData?: unknown }).userAgentData;
      cleanup();
    }
  }
  const hint = (button: HTMLElement) => button.querySelector<HTMLElement>('.crewlet-btn__shortcut');

  test('follows the label, before a trailing icon, and is no part of the name', () => {
    onPlatform(false, () => {
      render(
        <Button shortcut={['Mod', 'Enter']} trailingIcon={<EllipsisVerticalGlyph />}>
          Allow this step
        </Button>,
      );
      const button = screen.getByRole('button', { name: 'Allow this step' });
      const drawn = hint(button)!;
      expect(drawn.getAttribute('aria-hidden')).toBe('true');
      expect(drawn.textContent).toBe('Ctrl+Enter');
      expect([...button.children].map((part) => part.className)).toEqual([
        'crewlet-btn__label',
        'crewlet-kbd-combo crewlet-btn__shortcut',
        'crewlet-btn__icon',
      ]);
      // Hidden by its caller, it carries no sentence for nothing to read.
      expect(button.querySelector('.crewlet-visually-hidden')).toBeNull();
      expect(button.textContent).toBe('Allow this stepCtrl+Enter');
    });
  });

  test('names its keys in aria-keyshortcuts, and the caller\'s own value wins', () => {
    onPlatform(false, () => {
      render(
        <>
          <Button shortcut={['Mod', 'Enter']}>Allow this step</Button>
          <Button shortcut={['Mod', 'Enter']} aria-keyshortcuts="Control+Enter Meta+Enter">
            Approve
          </Button>
          <Button variant="ghost" shortcut={['Escape']}>
            Not now
          </Button>
        </>,
      );
      expect(screen.getByRole('button', { name: 'Allow this step' }).getAttribute('aria-keyshortcuts')).toBe('Control+Enter');
      expect(screen.getByRole('button', { name: 'Approve' }).getAttribute('aria-keyshortcuts')).toBe('Control+Enter Meta+Enter');
      expect(screen.getByRole('button', { name: 'Not now' }).getAttribute('aria-keyshortcuts')).toBe('Escape');
    });
  });

  test('is spelled for the reader\'s platform, on the hint and in the attribute alike', () => {
    for (const [apple, drawn, named] of [
      [true, '⌘↵', 'Meta+Enter'],
      [false, 'Ctrl+Enter', 'Control+Enter'],
    ] as const) {
      onPlatform(apple, () => {
        render(<Button shortcut={['Mod', 'Enter']}>Allow this step</Button>);
        const button = screen.getByRole('button', { name: 'Allow this step' });
        expect(hint(button)?.textContent, String(apple)).toBe(drawn);
        expect(button.getAttribute('aria-keyshortcuts'), String(apple)).toBe(named);
      });
    }
  });

  test('draws nothing and names nothing without one', () => {
    render(
      <>
        <Button>Save</Button>
        <Button shortcut={[]}>Keep</Button>
      </>,
    );
    for (const name of ['Save', 'Keep']) {
      const button = screen.getByRole('button', { name });
      expect(hint(button), name).toBeNull();
      expect(button.hasAttribute('aria-keyshortcuts'), name).toBe(false);
      expect(button.textContent, name).toBe(name);
    }
  });

  test('stays drawn and named while the button is loading or held, so it keeps its width', () => {
    onPlatform(false, () => {
      render(
        <>
          <Button shortcut={['Mod', 'Enter']} loading>
            Allow this step
          </Button>
          <Button shortcut={['Escape']} variant="secondary" disabledReason="The step is already running.">
            Cancel
          </Button>
        </>,
      );
      for (const [name, keys] of [
        ['Allow this step', 'Control+Enter'],
        ['Cancel', 'Escape'],
      ] as const) {
        const button = screen.getByRole('button', { name });
        expect(button.getAttribute('aria-disabled'), name).toBe('true');
        expect(hint(button), name).not.toBeNull();
        expect(button.getAttribute('aria-keyshortcuts'), name).toBe(keys);
      }
    });
  });

  test('asChild draws and names it on the child, where the child\'s own keys win', () => {
    onPlatform(true, () => {
      render(
        <>
          <Button asChild variant="secondary" shortcut={['Mod', ',']}>
            <a href="#/settings">Settings</a>
          </Button>
          <Button asChild variant="secondary" shortcut={['Mod', 'k']}>
            <a href="#/search" aria-keyshortcuts="/">
              Search
            </a>
          </Button>
        </>,
      );
      const settings = screen.getByRole('link', { name: 'Settings' });
      expect(hint(settings)?.textContent).toBe('⌘,');
      expect(settings.getAttribute('aria-keyshortcuts')).toBe('Meta+,');
      expect(screen.getByRole('link', { name: 'Search' }).getAttribute('aria-keyshortcuts')).toBe('/');
    });
  });

  test('takes the button\'s own ink, with no frame and no fill, on every variant in both palettes', () => {
    const transparent = (value: string) => value === '' || value === 'transparent' || /^rgba\(0, 0, 0, 0\)$/.test(value);
    for (const theme of ['dark', 'light'] as const) {
      const uninstall = installThemed(theme, 'Kbd/Kbd.css', 'Button/Button.css');
      const variants = ['primary', 'secondary', 'outline', 'ghost', 'accent', 'danger'] as const;
      const { unmount } = render(
        <>
          {variants.map((variant) => (
            <Button key={variant} variant={variant} shortcut={['Mod', 'Enter']}>
              {variant}
            </Button>
          ))}
        </>,
      );
      for (const variant of variants) {
        const button = screen.getByRole('button', { name: variant });
        const cap = getComputedStyle(button.querySelector('.crewlet-kbd')!);
        const where = `${theme}: ${variant}`;
        expect(channels(cap.color), where).toEqual(channels(getComputedStyle(button).color));
        expect(transparent(cap.backgroundColor), `${where}: ${cap.backgroundColor}`).toBe(true);
        expect(cap.borderTopWidth === '' || cap.borderTopWidth === '0px', `${where}: ${cap.borderTopWidth}`).toBe(true);
        expect(cap.opacity === '' || cap.opacity === '1', `${where}: ${cap.opacity}`).toBe(true);
      }
      unmount();
      uninstall();
    }
  });
});

/**
 * THE PRIMARY ACTION IS THE ACCENT, at rest, under the pointer and pressed,
 * with the on-accent label on all three. @crewlethq/tokens measures those
 * three fills against that label; what it cannot see is which tokens this
 * stylesheet spends, so the pairs are read back out of the CSS here, and the
 * cascade is asked what a rendered button actually paints.
 */
describe('the primary action', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const css = readFileSync(resolve(here, 'Button.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const tokensCss = resolve(here, '../../../tokens/dist/css');
  const states = paletteStates({
    tokens: readFileSync(resolve(tokensCss, 'tokens.css'), 'utf8'),
    themes: readFileSync(resolve(tokensCss, 'themes.css'), 'utf8'),
  });
  /*
   * Token names are written without their leading dashes and prefixed at use:
   * the package's variable check reads a quoted `--name` in a .tsx file as a
   * DECLARATION, and a component may declare only `--crewlet-*` names.
   */
  const token = (name: string) => `--${name}`;
  const PRESSABLE = ":not(:disabled):not([aria-disabled='true'])";
  const STEPS = [
    ['at rest', '', 'color-brand-accent'],
    ['under the pointer', `:hover${PRESSABLE}`, 'color-brand-accent-hover'],
    ['pressed', `:active${PRESSABLE}`, 'color-brand-accent-active'],
  ] as const;

  /** The one rule whose selector list names `selector`, and what it binds. */
  function rule(selector: string): { selectors: string[]; fill: string | null; ink: string | null } {
    const found = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .map(([, list, body]) => ({ selectors: (list ?? '').split(',').map((one) => one.trim()), body: body ?? '' }))
      .filter(({ selectors }) => selectors.includes(selector));
    if (found.length !== 1) throw new Error(`Button.css has ${found.length} rules for ${selector}`);
    const { selectors, body } = found[0]!;
    return {
      selectors,
      fill: /(?:^|;|\s)background:\s*var\((--[\w-]+)\)/.exec(body)?.[1] ?? null,
      ink: /(?:^|;|\s)color:\s*var\((--[\w-]+)\)/.exec(body)?.[1] ?? null,
    };
  }

  test('primary and accent are one recipe, and it paints the accent in each of its three states', () => {
    for (const [when, state, fill] of STEPS) {
      const bound = rule(`.crewlet-btn--primary${state}`);
      // One rule for both names, so the pair cannot drift into two violets.
      expect(bound.selectors, when).toContain(`.crewlet-btn--accent${state}`);
      expect(bound.fill, when).toBe(token(fill));
      // The label is set once, at rest, and a state that named its own would
      // be a second answer the palette suite never measured.
      expect(bound.ink, when).toBe(state === '' ? token('color-text-on-accent') : null);
    }
  });

  test('its label clears 4.5:1 on every fill it takes, and gains as the button is pressed, in every palette', () => {
    const failures: string[] = [];
    for (const [name, values] of Object.entries(states)) {
      const label = parseHex(values.get(token('color-text-on-accent')) ?? '');
      if (label === null) throw new Error(`${name} has no opaque on-accent label`);
      let previous = 0;
      for (const [when, , fill] of STEPS) {
        const ground = parseHex(values.get(token(fill)) ?? '');
        if (ground === null) throw new Error(`${name}: ${fill} is not an opaque colour`);
        const ratio = contrast(label, ground);
        if (ratio < 4.5) failures.push(`${name}: the label ${when}: ${ratio.toFixed(2)}:1`);
        // A hover that brightens moves the fill TOWARD a white label, which is
        // how the approved design's hover took it under the floor.
        if (ratio <= previous) failures.push(`${name}: the label ${when} loses contrast (${ratio.toFixed(2)}:1)`);
        previous = ratio;
      }
    }
    expect(failures).toEqual([]);
  });

  test('as the cascade decides it, a primary button, an accent one and a link drawn as one paint the accent', () => {
    for (const theme of ['dark', 'light'] as const) {
      const uninstall = installThemed(theme, 'Button/Button.css');
      const { unmount } = render(
        <>
          <Button>Default</Button>
          <Button variant="primary">Create</Button>
          <Button variant="accent">Continue</Button>
          <ButtonLink variant="primary" href="#/tasks/new">
            New task
          </ButtonLink>
        </>,
      );
      const palette = themes[theme].color;
      for (const element of [
        screen.getByRole('button', { name: 'Default' }),
        screen.getByRole('button', { name: 'Create' }),
        screen.getByRole('button', { name: 'Continue' }),
        screen.getByRole('link', { name: 'New task' }),
      ]) {
        const style = getComputedStyle(element);
        const where = `${theme}: ${element.textContent}`;
        expect(channels(style.backgroundColor), where).toEqual(parseHex(palette.brand.accent));
        expect(channels(style.color), where).toEqual(parseHex(palette.text.onAccent));
      }
      unmount();
      uninstall();
    }
  });
});

/**
 * THE APPROVED REGISTER, as the cascade paints it: the heights a button stands
 * at, and what the two everyday variants are drawn with. The palette suite
 * measures every pair these spend; what it cannot see is which ones a
 * rendered button actually takes.
 */
describe('the register', () => {
  const transparent = (value: string) => value === 'transparent' || /^rgba\(0, 0, 0, 0\)$/.test(value);

  test('a medium button is the design\'s 30px and a small one its 26px, and every control on the line shares them', () => {
    /*
     * THE HEIGHT IS THE CONTROL STEP, never a number of the button's own: the
     * approved design stands a button, an icon button, a field in a bar and a
     * segmented well at one 30px line, and a small button at 26px. Asserted as
     * the design's numbers, because a step that drifted back to 32 would still
     * be "the token" and would still stand every control two pixels proud of
     * the line the design draws.
     */
    const uninstall = installSheets('Button/Button.css', 'IconButton/IconButton.css', 'SearchTrigger/SearchTrigger.css');
    try {
      render(
        <>
          <Button>Medium</Button>
          <Button size="small">Small</Button>
          <IconButton label="Medium glyph" icon={<EllipsisVerticalGlyph />} />
          <IconButton label="Small glyph" size="sm" icon={<EllipsisVerticalGlyph />} />
          <SearchTrigger variant="toolbar" label="Search ENG" />
        </>,
      );
      expect(px(screen.getByRole('button', { name: 'Medium' }), 'min-height')).toBe(30);
      expect(px(screen.getByRole('button', { name: 'Small' }), 'min-height')).toBe(26);
      expect(px(screen.getByRole('button', { name: 'Medium glyph' }), 'height')).toBe(30);
      expect(px(screen.getByRole('button', { name: 'Small glyph' }), 'height')).toBe(26);
      expect(px(screen.getByRole('button', { name: 'Search ENG' }), 'height')).toBe(30);
    } finally {
      uninstall();
    }
  });

  test("secondary is the card inside the control family's edge, and ghost is no ground and no boundary, in both palettes", () => {
    /*
     * A button stands on the very card it is filled with, so its boundary is
     * the whole of it: the field's edge, which every bordered control in a row
     * wears (Input.test.tsx), where the default one is the panel's own divider.
     * Danger holds the same weight until it is pointed at. Ghost draws
     * nothing until it is pointed at, in the secondary ink.
     */
    for (const theme of ['dark', 'light'] as const) {
      const uninstall = installThemed(theme, 'Button/Button.css');
      const { unmount } = render(
        <>
          <Button variant="secondary">Cancel</Button>
          <Button variant="danger">Delete</Button>
          <Button variant="ghost">Reassign</Button>
        </>,
      );
      const palette = themes[theme].color;
      for (const name of ['Cancel', 'Delete']) {
        const style = getComputedStyle(screen.getByRole('button', { name }));
        const where = `${theme}: ${name}`;
        expect(channels(style.backgroundColor), where).toEqual(parseHex(palette.surface.subtle));
        expect(style.borderTopStyle, where).toBe('solid');
        expect(channels(style.borderTopColor), where).toEqual(parseHex(palette.border.field));
      }
      const ghost = getComputedStyle(screen.getByRole('button', { name: 'Reassign' }));
      expect(transparent(ghost.backgroundColor), `${theme}: ghost ground ${ghost.backgroundColor}`).toBe(true);
      expect(transparent(ghost.borderTopColor), `${theme}: ghost boundary ${ghost.borderTopColor}`).toBe(true);
      expect(channels(ghost.color), theme).toEqual(parseHex(palette.text.secondary));
      unmount();
      uninstall();
    }
  });
});

describe('ButtonLink', () => {
  // A control that goes somewhere is a real link, drawn by the same recipe as
  // the button beside it rather than a class list spelled at the call site.
  test('is an anchor wearing exactly the class list the matching Button wears', () => {
    render(
      <>
        <Button variant="primary" size="small" leadingIcon={<EllipsisVerticalGlyph />}>
          Create
        </Button>
        <ButtonLink variant="primary" size="small" leadingIcon={<EllipsisVerticalGlyph />} href="#/org?lens=builder">
          Create
        </ButtonLink>
        <ButtonLink variant="ghost" leadingIcon={<EllipsisVerticalGlyph />} title="Open" href="#/org" />
      </>,
    );
    const button = screen.getByRole('button', { name: 'Create' });
    const link = screen.getByRole('link', { name: 'Create' });
    expect(link.className).toBe(button.className);
    expect(link.getAttribute('href')).toBe('#/org?lens=builder');
    // In an application's own routes, it stays in this tab.
    expect(link.getAttribute('target')).toBeNull();

    const iconOnly = screen.getByRole('link', { name: 'Open' });
    expect(iconOnly.className).toBe('crewlet-btn crewlet-btn--ghost crewlet-btn--medium crewlet-btn--square');
  });

  test('an external link opens a new tab without handing over the referrer or the opener', () => {
    render(
      <ButtonLink external href="https://example.com/install">
        Install
      </ButtonLink>,
    );
    const link = screen.getByRole('link', { name: 'Install' });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noreferrer');
    // And it says so on the page: the mark is the only warning a pointer
    // reader gets that the press leaves the application.
    expect(link.querySelector('svg')).not.toBeNull();
  });
});

describe('IconButton', () => {
  test('is named by its label, which is also what its tooltip says', () => {
    render(<IconButton label="Row actions" icon={<EllipsisVerticalGlyph />} />);
    const button = screen.getByRole('button', { name: 'Row actions' });
    // The LABEL names it, and the kit's tip repeats the same words, so no
    // native title is drawn beside the tip.
    expect(button.getAttribute('aria-label')).toBe('Row actions');
    expect(button.getAttribute('title')).toBe('');
    expect(button.className).toContain('crewlet-icon-btn--md');
  });

  test('its smallest step is a control step, so no density takes it under the target floor', () => {
    // 22px squares are what it used to draw, which is under the 24px a pointer
    // target needs, and compact density took them to 18.
    render(<IconButton label="Copy" size="sm" icon={<EllipsisVerticalGlyph />} />);
    expect(screen.getByRole('button').className).toContain('crewlet-icon-btn--sm');
  });

  /*
   * The bordered square. A row action, a step in a toolbar and a month's back
   * and forward are controls with nothing around them to say they are
   * controls, and before this variant existed a call site drew a Button with
   * no label and squared it off with a stylesheet of its own.
   */
  test('draws the bordered square when it is asked for, and stays borderless otherwise', () => {
    const { rerender } = render(<IconButton label="Previous month" variant="secondary" icon={<EllipsisVerticalGlyph />} />);
    expect(screen.getByRole('button').className).toContain('crewlet-icon-btn--secondary');
    rerender(<IconButton label="Previous month" icon={<EllipsisVerticalGlyph />} />);
    expect(screen.getByRole('button').className).toContain('crewlet-icon-btn--ghost');
    expect(screen.getByRole('button').className).not.toContain('crewlet-icon-btn--secondary');
  });

  test('a disabled reason keeps its focus and is read', () => {
    const onClick = vi.fn();
    render(<IconButton label="Delete" disabledReason="The last unit cannot be deleted" onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Delete' });
    button.focus();
    expect(document.activeElement).toBe(button);
    expect(document.getElementById(button.getAttribute('aria-describedby')!)?.textContent).toBe(
      'The last unit cannot be deleted',
    );
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});

// FLUSH: a ghost button drawn as a value starts on its column's line. Its
// padding and edge are taken back at its start by the size's own inset, and
// its ring is drawn inside, so a clipping container never cuts it.
test('a flush button takes back its own inset at its start and rings inside', () => {
  render(
    <Button variant="ghost" size="small" flush>
      In progress
    </Button>,
  );
  expect(screen.getByRole('button', { name: 'In progress' }).classList.contains('crewlet-btn--flush')).toBe(true);
  const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'Button.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  // A CONTAINER WITH NO GUTTER (a table's first column, its card rows) sets the
  // outdent to 0 through the one variable the rule reads.
  expect(css).toMatch(
    /\.crewlet-btn--flush \{[^}]*margin-inline-start: var\(--crewlet-btn-flush-outdent, calc\(-1 \* \(var\(--crewlet-btn-inset\) \+ 1px\)\)\)/,
  );
  expect(css).toMatch(/\.crewlet-btn--flush:focus-visible \{[^}]*outline-offset: var\(--size-focus-ring-inset-offset\)/);
  for (const size of ['small', 'medium', 'large']) {
    expect(css).toMatch(new RegExp(`\\.crewlet-btn--${size} \\{[^}]*--crewlet-btn-inset:[^}]*padding: 0 var\\(--crewlet-btn-inset\\)`));
  }
});

// A NAME READ WHOLE WRAPS WITHIN ITS LINE: a wrapping button and link let
// their words run onto more lines, start-aligned, and never grow past the
// line, at the control step's height; every other button keeps one line.
// Mutation: drop the rule or the class, and this fails.
test('a wrapping button keeps to its line and wraps its words, start-aligned', () => {
  const uninstall = installSheets('Button/Button.css');
  try {
    render(
      <div style={{ width: '160px' }}>
        <Button variant="secondary" size="small" wrap>
          Open Site Reliability Engineer's App Store Connect identity
        </Button>
        <ButtonLink href="#/agents" variant="ghost" size="small" wrap>
          Open Site Reliability Engineer on App Store Connect
        </ButtonLink>
        <Button size="small">Open</Button>
      </div>,
    );
    for (const control of [
      screen.getByRole('button', { name: /^Open Site Reliability/ }),
      screen.getByRole('link', { name: /^Open Site Reliability/ }),
    ]) {
      expect(control.classList.contains('crewlet-btn--wrap')).toBe(true);
      const style = getComputedStyle(control);
      expect(style.whiteSpace).toBe('normal');
      expect(style.maxWidth).toBe('100%');
      expect(style.textAlign).toBe('start');
      expect(px(control, 'min-height')).toBe(26);
    }
    expect(getComputedStyle(screen.getByRole('button', { name: 'Open' })).whiteSpace).toBe('nowrap');
  } finally {
    uninstall();
  }
});

describe('a held control says why in the kit Tooltip, when asked to', () => {
  const tip = () => document.querySelector<HTMLElement>('[role="tooltip"]');
  const rest = () =>
    act(() => {
      vi.advanceTimersByTime(1000);
    });

  test('a held button shows its reason on hover and reads it once', () => {
    vi.useFakeTimers();
    try {
      render(
        <Button tooltip disabledReason="Changing the configuration needs Admin access.">
          Add
        </Button>,
      );
      const button = screen.getByRole('button', { name: 'Add' });
      fireEvent.pointerEnter(button);
      rest();
      expect(tip()?.textContent).toBe('Changing the configuration needs Admin access.');
      // Shown, not read: the reason is already the button's description.
      expect(tip()?.getAttribute('aria-hidden')).toBe('true');
      // The description as it is read: what an element says, past anything hidden from it.
      const read = (el: HTMLElement | null) => {
        const copy = el?.cloneNode(true) as HTMLElement | undefined;
        copy?.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
        return copy?.textContent ?? '';
      };
      const described = (button.getAttribute('aria-describedby') ?? '').split(' ').map((id) => read(document.getElementById(id)));
      expect(described.filter((text) => text === 'Changing the configuration needs Admin access.')).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  test('a hint of its own comes first, then the reason; an available button with `true` shows nothing', () => {
    vi.useFakeTimers();
    try {
      render(
        <>
          <Button tooltip="Add a seat or a team" disabledReason="This draft is read-only.">
            Add
          </Button>
          <Button tooltip>Save</Button>
        </>,
      );
      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Add' }));
      rest();
      expect(tip()?.textContent).toBe('Add a seat or a team. This draft is read-only.');
      fireEvent.pointerLeave(screen.getByRole('button', { name: 'Add' }));
      rest();
      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Save' }));
      rest();
      expect(tip()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  test('an icon button shows its label in place of the native title, and the reason while held', () => {
    vi.useFakeTimers();
    try {
      render(
        <>
          <IconButton label="Pause Product Lead" icon={<EllipsisVerticalGlyph />} disabledReason="Pausing needs Admin access." />
          <IconButton label="More actions" icon={<EllipsisVerticalGlyph />} tooltip={false} />
        </>,
      );
      // ON BY DEFAULT: no prop is needed for a glyph to say what it does.
      const held = screen.getByRole('button', { name: 'Pause Product Lead' });
      expect(held.getAttribute('title')).toBe('');
      fireEvent.pointerEnter(held);
      rest();
      expect(tip()?.textContent).toBe('Pause Product Lead. Pausing needs Admin access.');
      // Turned off for a caller's own Tooltip, the native title stays as it was.
      expect(screen.getByRole('button', { name: 'More actions' }).getAttribute('title')).toBe('More actions');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a held control answers a press with its reason, which is how touch is told', () => {
  const tip = () => document.querySelector<HTMLElement>('[role="tooltip"]');

  test('a press on a held icon button opens its tip, and the press does nothing else', () => {
    const onClick = vi.fn();
    render(
      <IconButton
        label="Change Time zone"
        icon={<EllipsisVerticalGlyph />}
        tooltip
        disabledReason="Changing settings needs Admin."
        onClick={onClick}
      />,
    );
    const held = screen.getByRole('button', { name: 'Change Time zone' });
    fireEvent.pointerDown(held, { pointerType: 'touch' });
    fireEvent.pointerLeave(held, { pointerType: 'touch' });
    fireEvent.click(held);
    expect(tip()?.textContent).toBe('Change Time zone. Changing settings needs Admin.');
    expect(onClick).not.toHaveBeenCalled();
  });

  test('a press on a held button opens its tip; a press on one that is not held does what it says', () => {
    const onSave = vi.fn();
    render(
      <>
        <Button tooltip disabledReason="Type a name first.">
          Rename
        </Button>
        <Button tooltip="Save the name" onClick={onSave}>
          Save
        </Button>
      </>,
    );
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Rename' }), { pointerType: 'touch' });
    expect(tip()?.textContent).toBe('Type a name first.');
    const save = screen.getByRole('button', { name: 'Save' });
    fireEvent.pointerDown(save, { pointerType: 'touch' });
    fireEvent.click(save);
    // The live button's press acts and opens no tip.
    expect(tip()).toBeNull();
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe("a button drawn as a link keeps its own ink", () => {
  const sheet = () => readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'Button.css'), 'utf8');

  test('every variant is restated for an anchor in every link state', () => {
    const css = sheet().replace(/\/\*[\s\S]*?\*\//g, '');
    for (const variant of ['primary', 'accent', 'secondary', 'outline', 'ghost', 'danger']) {
      expect(css, variant).toContain(`a.crewlet-btn--${variant}.crewlet-btn--${variant}:is(:link, :visited, :hover, :active, :focus)`);
    }
  });

  test("an application's link colours cannot recolour a link's label on hover", () => {
    // `a:hover` (one class and an element) outweighed the variant's one class,
    // so a primary link's white label turned dark on its violet: 3.2:1.
    for (const theme of ['dark', 'light'] as const) {
      const removeKit = installThemed(theme, 'Button/Button.css');
      const removeApp = installCss('a:hover { color: rgb(255, 0, 0); } .crewlet-document a:hover { color: rgb(0, 0, 255); }');
      try {
        render(
          <div className="crewlet-document">
            <ButtonLink href="#/install" variant="primary">
              Install
            </ButtonLink>
            <ButtonLink href="#/docs" variant="secondary">
              Read the guide
            </ButtonLink>
          </div>,
        );
        const palette = themes[theme].color;
        for (const [name, ink] of [
          ['Install', palette.text.onAccent],
          ['Read the guide', palette.text.primary],
        ] as const) {
          const link = screen.getByRole('link', { name });
          const release = userAction(link, 'hover');
          expect(channels(getComputedStyle(link).color), `${theme}: ${name}`).toEqual(parseHex(ink));
          release();
        }
      } finally {
        cleanup();
        removeApp();
        removeKit();
      }
    }
  });
});
