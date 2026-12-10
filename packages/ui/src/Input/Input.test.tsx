/**
 * The form row: what a control is named by, what it is described by, and what
 * survives a refusal.
 *
 * The case this file exists for is the last one. `FormField` used to swap the
 * help line out for the error, so the sentence saying what a valid value
 * looks like vanished at the exact moment somebody needed it.
 *
 * It also holds the two guards the whole FIELD REGISTER shares, over every
 * stylesheet that draws one: that a focused field shows ONE ring and that
 * every field kind is clean under axe. Both are one rule each, and a rule
 * written out once per component is five copies free to drift, which is how
 * two spellings of the focus ring came to be there in the first place. Their
 * own headers are down the file.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { channels, installSheets, installThemed, themeColour, userAction } from '../../../../apps/ui-tests/src/cascade.js';
import { Announcer } from '../Announcer/index.js';
import { Button } from '../Button/index.js';
import { Checkbox } from '../Checkbox/index.js';
import { Combobox } from '../Combobox/index.js';
import { IconButton } from '../IconButton/index.js';
import { ListInput } from '../ListInput/index.js';
import { SegmentedControl } from '../SegmentedControl/index.js';
import { Select } from '../Select/index.js';
import { Switch } from '../Switch/index.js';
import { TagsInput } from '../TagsInput/index.js';
import { HeadingLevelProvider } from '../utils/headingLevel.js';
import { FormField } from './FormField.js';
import { FormSection } from './FormSection.js';
import { Input, InputAffix } from './Input.js';
import { Label } from './Label.js';
import { ReadOnlyField } from './ReadOnlyField.js';
import { Textarea } from './Textarea.js';

afterEach(cleanup);

const describedText = (control: Element): string =>
  (control.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' | ');

test('help and error are both read, in reading order, with the help first', () => {
  render(
    <FormField
      label="Workspace"
      helper="The subdomain, not the whole address."
      error="That workspace does not exist."
    >
      {(field) => <Input id={field.id} aria-describedby={field.describedBy} error={field.invalid} />}
    </FormField>,
  );
  const box = screen.getByRole('textbox', { name: 'Workspace' });
  expect(describedText(box)).toBe('The subdomain, not the whole address. | That workspace does not exist.');
  expect(box.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByRole('alert').textContent).toBe('That workspace does not exist.');
});

test('a caller-supplied sentence is described before the help and the error', () => {
  render(
    <FormField label="Site" helper="Where the engine reaches you." describedBy="site-affix">
      {(field) => (
        <Input
          id={field.id}
          aria-describedby={field.describedBy}
          leading={<InputAffix id="site-affix" text="https://" />}
        />
      )}
    </FormField>,
  );
  expect(describedText(screen.getByRole('textbox', { name: 'Site' }))).toBe(
    'Begins with https:// | Where the engine reaches you.',
  );
  // The characters are a picture, and the sentence is what is read: drawn
  // twice, a screen reader spells the punctuation out before the value.
  expect(screen.getByText('https://').getAttribute('aria-hidden')).toBe('true');
});

// A PASSWORD FIELD THAT NAMES NO AUTOCOMPLETE HOLDS A SECRET TO STORE, so no
// browser or password manager offers a saved login into it; one that names
// `current-password` is a sign-in, and is left for them to fill. The Combobox
// a ValueField draws its secret through lets the caller's choice through too.
// Mutation: drop the default and the bare password field carries nothing.
test('a password field refuses saved logins unless it names its own autocomplete', () => {
  render(
    <>
      <Input aria-label="Token" type="password" />
      <Input aria-label="Password" type="password" autoComplete="current-password" />
      {/* The popup variant, with the props a ValueField's secret passes it. */}
      <Combobox
        aria-label="Key"
        label="Secrets"
        type="password"
        mono
        tabCommits
        value=""
        options={[]}
        open={false}
        onOpenChange={() => {}}
        onValueChange={() => {}}
      />
      <Combobox
        aria-label="Name"
        label="Secrets"
        mono
        tabCommits
        value=""
        options={[]}
        open={false}
        onOpenChange={() => {}}
        onValueChange={() => {}}
      />
    </>,
  );
  const token = screen.getByLabelText('Token');
  expect(token.getAttribute('autocomplete')).toBe('new-password');
  expect(token.hasAttribute('data-1p-ignore')).toBe(true);
  const signIn = screen.getByLabelText('Password');
  expect(signIn.getAttribute('autocomplete')).toBe('current-password');
  expect(signIn.hasAttribute('data-1p-ignore')).toBe(false);
  expect(screen.getByLabelText('Key').getAttribute('autocomplete')).toBe('new-password');
  expect(screen.getByLabelText('Name').getAttribute('autocomplete')).toBe('off');
});

test('requiredness is a mark for the eye and an attribute for the reader', () => {
  const { rerender } = render(
    <FormField label="Name" required>
      {(field) => <Input id={field.id} aria-required={field.required} />}
    </FormField>,
  );
  const box = screen.getByRole('textbox', { name: 'Name' });
  expect(box.getAttribute('aria-required')).toBe('true');
  // The asterisk says nothing out loud, so the name stays the label alone.
  expect(screen.getByText('*').getAttribute('aria-hidden')).toBe('true');

  rerender(
    <FormField label="Name" optional>
      {(field) => <Input id={field.id} aria-required={field.required} />}
    </FormField>,
  );
  expect(screen.getByRole('textbox', { name: /Name/ }).getAttribute('aria-required')).toBe('false');
  expect(screen.getByText('(optional)')).toBeTruthy();

  rerender(
    <Label requiredNews htmlFor="gated">
      Token
    </Label>,
  );
  expect(screen.getByText('(required)')).toBeTruthy();
});

test('a group of controls is a fieldset named by its legend', () => {
  render(
    <FormField as="fieldset" label="Goals" helper="The first one is read first.">
      <input aria-label="Goal 1 of 1" />
    </FormField>,
  );
  const group = screen.getByRole('group', { name: 'Goals' });
  expect(group.tagName).toBe('FIELDSET');
  // A legend names the group, so nothing inside it claims to label one control.
  expect(group.querySelector('label')).toBeNull();
});

test('a section takes its heading level from the surface around it, clamped at six', () => {
  render(
    <HeadingLevelProvider level={5}>
      <FormSection title="Schedule" hint="When the seat wakes up.">
        <FormSection title="Catch-up">
          <p>Inner</p>
        </FormSection>
      </FormSection>
    </HeadingLevelProvider>,
  );
  expect(screen.getByRole('heading', { name: 'Schedule', level: 5 })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Catch-up', level: 6 })).toBeTruthy();
  // Named regions, so a screen reader can jump to one and say which it is.
  expect(screen.getByRole('region', { name: 'Schedule' })).toBeTruthy();
});

test('a section nested three deep stops at six rather than becoming a div', () => {
  render(
    <HeadingLevelProvider level={6}>
      <FormSection title="Deepest">
        <FormSection title="Deeper still">
          <p>Inner</p>
        </FormSection>
      </FormSection>
    </HeadingLevelProvider>,
  );
  expect(screen.getByRole('heading', { name: 'Deepest', level: 6 })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Deeper still', level: 6 })).toBeTruthy();
});

test('a fact the form shows and does not collect is text, not a disabled box', () => {
  render(
    <ReadOnlyField
      label="Handle"
      value="software-engineer"
      reason="Derived from the seat's name."
      mono
    />,
  );
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getByText('software-engineer')).toBeTruthy();
  expect(screen.getByText("Derived from the seat's name.")).toBeTruthy();
});

test('the width steps are a ramp, and the widest one holds a sentence', () => {
  /*
   * The steps are named for what they HOLD, so they have to keep their order:
   * xs is a figure, sm a handle, md a name, and lg the one a reader types a
   * sentence into. The widest step is measured against the longest of those in
   * the product, the knowledge search, whose own placeholder runs past sixty
   * characters; drawn at the step below it the sentence was cut mid-word.
   */
  const here = dirname(fileURLToPath(import.meta.url));
  const css = readFileSync(resolve(here, 'Input.css'), 'utf8');
  const step = (name: string) => {
    const found = new RegExp(`--crewlet-input-width-${name}:\\s*(\\d+)px`).exec(css);
    if (!found) throw new Error(`Input.css declares no --crewlet-input-width-${name}`);
    return Number(found[1]);
  };
  const ramp = ['xs', 'sm', 'md', 'lg'].map(step);
  expect(ramp).toEqual([...ramp].sort((a, b) => a - b));
  expect(new Set(ramp).size).toBe(ramp.length);
  expect(step('lg')).toBe(520);
});

test('a search field keeps its type', () => {
  render(<Input type="search" aria-label="Search seats" width="sm" />);
  expect(screen.getByRole('searchbox', { name: 'Search seats' }).getAttribute('type')).toBe('search');
});

test('the clear control is a real button, drawn only while there is something to clear', () => {
  const cleared = vi.fn();
  render(<Input type="search" aria-label="Search seats" onClear={cleared} clearLabel="Clear search" />);
  // Nothing typed, nothing to clear: a control that does nothing is not drawn.
  expect(screen.queryByRole('button', { name: 'Clear search' })).toBe(null);

  const box = screen.getByRole('searchbox', { name: 'Search seats' });
  fireEvent.change(box, { target: { value: 'ada' } });
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));

  expect(cleared).toHaveBeenCalledTimes(1);
  // An uncontrolled field is emptied here, because nobody else holds its value.
  expect((box as HTMLInputElement).value).toBe('');
  /*
   * And focus goes back to the field: the button that was just pressed has
   * been removed with the text it cleared, and focus left on it falls to the
   * page body, where the next keystroke reaches nothing.
   */
  expect(document.activeElement).toBe(box);
});

test('a controlled field takes its clear control from the value the caller holds', () => {
  render(<Input type="search" aria-label="Search seats" value="ada" onChange={() => {}} onClear={() => {}} clearLabel="Clear search" />);
  expect(screen.getByRole('button', { name: 'Clear search' })).toBeDefined();
  cleanup();

  render(<Input type="search" aria-label="Search seats" value="" onChange={() => {}} onClear={() => {}} clearLabel="Clear search" />);
  expect(screen.queryByRole('button', { name: 'Clear search' })).toBe(null);
});

test("a caller's own onChange still fires with the clear control drawn", () => {
  const changed = vi.fn();
  render(<Input aria-label="Handle" onChange={changed} onClear={() => {}} />);
  fireEvent.change(screen.getByRole('textbox', { name: 'Handle' }), { target: { value: 'ada' } });
  expect(changed).toHaveBeenCalledTimes(1);
});

/*
 * ── One ring, over every field this package draws ──────────────────────────
 *
 * WHY THESE THREE TESTS ARE HERE AND NOT SPLIT ACROSS SIX SUITES. This is one
 * rule, and it broke in one way in five stylesheets at once: a field drew its
 * indicator as the border recoloured to --color-focus AND --shadow-focus,
 * which is itself a ring (a background-coloured gap, then a band), so a
 * focused field showed two accent edges with a gap between them. Written out
 * per component the rule would be five copies free to drift, which is how the
 * two spellings were there to be found in the first place. Input.css is where
 * the field register is defined, so the guard over all of it reads here.
 *
 * Each test breaks in the way the defect actually arrived, so none of them can
 * pass while the field draws two rings.
 */

const FIELD_SHEETS = [
  'Input/Input.css',
  'Select/Select.css',
  'TagsInput/TagsInput.css',
  'Checkbox/Checkbox.css',
  'Switch/Switch.css',
  // Neither draws a field of its own: Combobox and ListInput compose the ones
  // above. Listed so the day one of them grows a ring, this table is what says
  // so, rather than a scan that quietly never looked.
  'Combobox/Combobox.css',
  'ListInput/ListInput.css',
  // The two pickers are fields too: a box on the control boundary, with typed
  // boxes inside their panels. Both drew the old indicator (a recoloured
  // border under a ring 2px off it, and the masked box --shadow-focus as well)
  // because they were outside this table, so nothing asked them.
  'DateTimePicker/DateTimePicker.css',
  'TimeWindowPicker/TimeWindowPicker.css',
  // One input drawn over six cells, each a box that rings.
  'CodeField/CodeField.css',
];

/** A rule for a refused field: a class on the box, or the control's own aria-invalid. */
const refusal = (selector: string) => selector.includes('.is-error') || selector.includes("[aria-invalid='true']");

/**
 * Everything about a rule that can paint an edge a reader sees, plus the one
 * property that can stop an edge being painted at all: see the zero-opacity
 * case below.
 */
const RING = /^(outline(-[a-z]+)?|box-shadow|border(-color)?|opacity)$/;

interface RingRule {
  where: string;
  selector: string;
  declared: Map<string, string>;
}

/**
 * Every rule in the field stylesheets, with its ring declarations, comments
 * blanked so prose about a rule is never read as the rule.
 */
function sheetRules(): RingRule[] {
  const here = dirname(fileURLToPath(import.meta.url));
  const found: RingRule[] = [];
  for (const sheet of FIELD_SHEETS) {
    const text = readFileSync(resolve(here, '..', sheet), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
    for (const [, selector = '', body = ''] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const declared = new Map<string, string>();
      for (const part of body.split(';')) {
        const at = part.indexOf(':');
        if (at < 0) continue;
        const property = part.slice(0, at).trim().toLowerCase();
        if (RING.test(property)) declared.set(property, part.slice(at + 1).trim().replace(/\s+/g, ' '));
      }
      found.push({ where: sheet, selector: selector.trim().replace(/\s+/g, ' '), declared });
    }
  }
  return found;
}

const focusRules = (): RingRule[] => sheetRules().filter((rule) => rule.selector.includes(':focus'));

test('the field stylesheets are read, and they are the ones that draw a field', () => {
  // A scan that found nothing would pass the two tests below for any tree.
  const rules = sheetRules();
  expect(rules.length).toBeGreaterThan(80);
  expect(new Set(rules.map((rule) => rule.where)).size).toBe(FIELD_SHEETS.length);
  expect(focusRules().length).toBeGreaterThan(5);
});

test('a focused field draws its ring as one outline, never a shadow or a recoloured boundary', () => {
  /*
   * The two halves of what was there before, each stated on its own so a
   * failure says which one came back.
   *
   * A SHADOW IS NOT AN INDICATOR. Forced-colors mode drops every box-shadow
   * and keeps outlines, so a ring drawn as a shadow is no ring at all for the
   * readers who most need one; --shadow-focus is two rings besides.
   *
   * AND THE BOUNDARY IS NOT ONE EITHER. It is already drawn, at 3:1, in
   * --color-border-field. Recolouring it under an outline adds an edge and
   * says nothing, and it is what painted the error state out from under the
   * reader fixing it.
   */
  const shadowed = focusRules()
    .filter((rule) => (rule.declared.get('box-shadow') ?? 'none') !== 'none')
    .map((rule) => `${rule.where}  ${rule.selector}  box-shadow: ${rule.declared.get('box-shadow')}`);
  expect(shadowed).toEqual([]);

  const recoloured = focusRules()
    .filter((rule) => rule.declared.has('border') || rule.declared.has('border-color'))
    .map((rule) => `${rule.where}  ${rule.selector}  border: ${rule.declared.get('border') ?? rule.declared.get('border-color')}`);
  expect(recoloured).toEqual([]);
});

/*
 * ONE EDGE FOR THE CONTROL FAMILY. A text box's outline IS the control, so it
 * draws --color-border-field, the strong border lifted to 3:1 on every rung a
 * field stands on. Every other bordered control a row puts beside it (a
 * picker, a secondary or danger button, a bordered square, a segmented well,
 * the date and time-window pickers) draws the same edge, and the control
 * boundary under the pointer as a text box does: on the strong hairline they
 * read as lighter controls than the field beside them, two weights in one row.
 */
/** A token's custom property, named without spelling a declaration the CSS checks would read. */
const token = (name: string) => `--${name}`;

const FAMILY_EDGE = [
  ['Input/Input.css', '.crewlet-input'],
  ['Input/Input.css', '.crewlet-textarea'],
  ['TagsInput/TagsInput.css', '.crewlet-tags-input__box'],
  ['Select/Select.css', '.crewlet-select'],
  ['DateTimePicker/DateTimePicker.css', '.crewlet-datetime'],
  ['DateTimePicker/DateTimePicker.css', '.crewlet-datetime__time-input'],
  ['TimeWindowPicker/TimeWindowPicker.css', '.crewlet-time-window'],
  ['TimeWindowPicker/TimeWindowPicker.css', '.crewlet-time-window__masked'],
  ['Button/Button.css', '.crewlet-btn--secondary'],
  ['Button/Button.css', '.crewlet-btn--danger'],
  ['IconButton/IconButton.css', '.crewlet-icon-btn--secondary'],
  ['SegmentedControl/SegmentedControl.css', '.crewlet-tabs.crewlet-tabs--pill.crewlet-segmented'],
  ['CodeField/CodeField.css', '.crewlet-code-field__cell'],
] as const;

test('every bordered control in a row draws the field edge at rest', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  // The edge a rule declares for one member of its selector list, comments blanked.
  const edge = (where: string, selector: string): string => {
    const text = readFileSync(resolve(here, '..', where), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
    for (const [, list = '', body = ''] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!list.split(',').some((one) => one.trim().replace(/\s+/g, ' ') === selector)) continue;
      const found = /(?:^|;)\s*border(?:-color)?\s*:\s*([^;]+)/.exec(body);
      if (found) return found[1]!.trim();
    }
    return '';
  };
  for (const [where, selector] of FAMILY_EDGE) {
    expect(edge(where, selector), selector).toContain('var(--color-border-field)');
  }
  // The markdown editor draws its own ring and is outside the ring table, so
  // its box is read on its own.
  const editor = readFileSync(resolve(here, '..', 'MarkdownEditor/MarkdownEditor.css'), 'utf8');
  expect(/\n\.crewlet-markdown-editor\s*\{([^}]*)\}/.exec(editor)?.[1]).toContain('var(--color-border-field)');
});

test('a row of controls is one edge, as painted, at rest and under the pointer, in both palettes', () => {
  const SHEETS = [
    'Input/Input.css',
    'Select/Select.css',
    'Button/Button.css',
    'IconButton/IconButton.css',
    'Tabs/Tabs.css',
    'SegmentedControl/SegmentedControl.css',
  ];
  for (const theme of ['light', 'dark'] as const) {
    const uninstall = installThemed(theme, ...SHEETS);
    try {
      const { container } = render(
        <>
          <Input aria-label="Search work" />
          <Select ariaLabel="Group by" value="due" onChange={() => {}} options={[{ value: 'due', label: 'Due' }]} />
          <Button variant="secondary">Display</Button>
          <Button variant="danger">Delete</Button>
          <IconButton variant="secondary" label="Next" icon={<svg aria-hidden="true" />} />
          <SegmentedControl label="Show" semantics="radio" value="a" onValueChange={() => {}} options={[{ value: 'a', label: 'Active' }, { value: 'b', label: 'All' }]} />
        </>,
      );
      const boxes = {
        field: container.querySelector('.crewlet-input')!,
        picker: container.querySelector('.crewlet-select')!,
        secondary: screen.getByRole('button', { name: 'Display' }),
        danger: screen.getByRole('button', { name: 'Delete' }),
        square: screen.getByRole('button', { name: 'Next' }),
        well: screen.getByRole('radiogroup', { name: 'Show' }),
      };
      const rest = channels(themeColour(theme, token('color-border-field')));
      for (const [name, box] of Object.entries(boxes)) {
        expect(channels(getComputedStyle(box).borderTopColor), `${theme}: ${name} at rest`).toEqual(rest);
      }
      const hover = channels(themeColour(theme, token('color-border-control')));
      for (const name of ['field', 'picker', 'secondary', 'square'] as const) {
        const release = userAction(boxes[name], 'hover');
        expect(channels(getComputedStyle(boxes[name]).borderTopColor), `${theme}: ${name} under the pointer`).toEqual(hover);
        release();
      }
    } finally {
      cleanup();
      uninstall();
    }
  }
});

test('one element draws the ring, and it is the one a reader reads as the field', () => {
  /*
   * THE EXACT LIST, not a count: the way the second ring arrives is a NEW
   * rule, on a nested element, drawn inside the one already there. Both had
   * shipped. `.crewlet-input:focus-within` put the whole field's ring around
   * the IconButton's own the moment a reader tabbed onto a search box's clear
   * control, which is a ring around a button inside a ring around the field;
   * and `.crewlet-select__trigger:focus-visible` held a transparent outline
   * that forced-colors mode turns into a second system-coloured ring, two
   * pixels outside the frame's.
   *
   * So a new entry here is the question "is this drawn inside another ring?"
   * being asked, which is the only thing that stops the answer being two.
   */
  // A pointer's narrowing (`:where(:root[data-crewlet-focus='pointer']) …`) restyles
  // a ring listed here and draws none of its own, so it is not counted: the
  // test above holds every one of them to that.
  const ringed = focusRules()
    .filter((rule) => !rule.selector.startsWith(':where(:root'))
    .filter((rule) => rule.declared.has('outline') || rule.declared.has('outline-color'))
    .map((rule) => rule.selector)
    .sort();
  expect(ringed).toEqual(
    [
      // The box, and the two states that only change its colour.
      '.crewlet-input:has(.crewlet-input__control:focus-visible)',
      '.crewlet-input.is-error:has(.crewlet-input__control:focus-visible)',
      '.crewlet-input--command:has(.crewlet-input__control:focus-visible)',
      '.crewlet-textarea:focus-visible',
      '.crewlet-textarea.is-error:focus-visible',
      '.crewlet-select:focus-within',
      '.crewlet-select.is-error:focus-within',
      /*
       * AND ITS SEARCH BOX, WHICH IS NOT INSIDE THAT RING — which is the
       * question this list exists to force, and here the answer is the reason
       * the rule had to be added at all. `.crewlet-select:focus-within` cannot
       * match while focus is in the search field: the panel is PORTALLED into
       * the layer host, outside the `.crewlet-select` subtree entirely. The
       * input clears the user agent's outline and nothing replaced it, so the
       * one control a searchable Select puts a reader in on every open was the
       * only field in the package with no focus indicator.
       */
      '.crewlet-select__search:focus-within',
      '.crewlet-tags-input__box:focus-visible',
      // The two small controls that ARE their own target, so their ring is
      // outside them: an inset one on a 16px box is a box with no middle left.
      '.crewlet-checkbox__control:focus-visible',
      // On the TRACK, not on the control: the control is at zero opacity, and
      // an outline on an element at zero alpha is drawn for nobody.
      '.crewlet-switch__track:has(.crewlet-switch__control:focus-visible)',
      // The pickers' triggers, which ring for focus and for open alike: the
      // open state is the panel's anchor, never inside another ring.
      '.crewlet-datetime:focus-visible, .crewlet-datetime.is-open',
      '.crewlet-time-window:focus-visible, .crewlet-time-window.is-open',
      // And the boxes inside their panels, which are portalled out of the
      // trigger's subtree, so neither is drawn inside the trigger's ring.
      '.crewlet-datetime__time-input:focus-visible',
      '.crewlet-time-window__preset:focus-visible',
      '.crewlet-time-window__masked:has(.crewlet-time-window__masked-input:focus-visible)',
      // A code field's cells, keyed on its one input: the input draws no box.
      '.crewlet-code-field:has(.crewlet-code-field__control:focus-visible) .crewlet-code-field__cell',
      ".crewlet-code-field:has(.crewlet-code-field__control[aria-invalid='true']:focus-visible) .crewlet-code-field__cell",
    ].sort(),
  );

  /*
   * THE FIELD'S RING IS KEYED ON ITS OWN CONTROL. A field that asks
   * :focus-within answers yes for anything inside it, and a search box holds
   * a second focusable.
   */
  const shell = ringed.find((selector) => selector === '.crewlet-input:has(.crewlet-input__control:focus-visible)');
  expect(shell).toBeDefined();

  /*
   * And the control inside a ringed frame suppresses its own. Left to the
   * document baseline's :focus-visible, each of these would paint a second
   * ring inside the frame's; the frame is what a reader reads as the field.
   */
  const suppressed = [
    '.crewlet-input__control',
    '.crewlet-select__native',
    '.crewlet-select__trigger',
    '.crewlet-time-window__masked-input',
    '.crewlet-code-field__control',
  ];
  const silent = sheetRules().filter(
    (rule) => !rule.selector.includes(':focus') && rule.declared.get('outline') === 'none',
  );
  for (const control of suppressed) {
    expect(silent.some((rule) => rule.selector.split(',').some((part) => part.trim() === control))).toBe(true);
  }

  /*
   * AND NO RING IS DRAWN ON SOMETHING THE SHEET PAINTS AT ZERO ALPHA. Opacity
   * applies to the whole of an element's rendering, its outline included, so a
   * ring on a hidden control is a ring nobody is shown, and it is invisible to
   * every other check here, because the declaration is perfectly correct. The
   * Switch shipped that way: its native checkbox is drawn over the track at
   * `opacity: 0` so the pointer hits a real input, and its focus ring went on
   * the control, so tabbing onto a switch showed nothing at all.
   *
   * The subject is what matters, not the whole selector: a ring keyed on a
   * hidden control with `:has()` and drawn on the visible box is the FIX, so
   * the test reads the selector with its `:has()` argument removed.
   */
  const invisible = sheetRules()
    .filter((rule) => rule.declared.get('opacity') === '0')
    .flatMap((rule) => rule.selector.split(',').map((part) => part.trim()));
  expect(invisible.length).toBeGreaterThan(0);
  const drawnOnNothing = ringed.filter((selector) => {
    const subject = selector.replace(/:has\([^()]*\)/g, '');
    return invisible.some((hidden) => subject.includes(hidden));
  });
  expect(drawnOnNothing).toEqual([]);
});

test('a boxed ring narrows to a tinted hairline where a pointer put the caret, and nowhere else', () => {
  /*
   * THE KEYBOARD'S RING IS THE DEFAULT, and the pointer's is a narrowing of
   * it rather than a ring of its own: a rule under `data-crewlet-focus` that
   * sets the WIDTH and the COLOUR alone, so it cannot move the ring or draw a
   * second one. One pixel in the selected edge, the accent mixed toward the
   * page: the reader put the caret there and is looking at it, and a page that
   * focuses its first field on load drew the focus colour round it before
   * anybody had touched a key. Every boxed field has exactly one, and nothing
   * else does: a checkbox, a switch and a chip ring outside or inside
   * themselves at 2px, and are reached by a pointer only through a press the
   * platform already keeps off :focus-visible.
   *
   * A REFUSED FIELD KEEPS ITS COLOUR under a pointer too, by a rule of its
   * own that says nothing but the danger colour.
   *
   * THE MODALITY IS MATCHED INSIDE :where(), so a narrowing never outranks a
   * variant's own ring. Matched bare, it beat `.crewlet-input--command` and
   * drew a square accent hairline round the palette's borderless field.
   */
  const pointer = ":where(:root[data-crewlet-focus='pointer']) ";
  const under = sheetRules().filter((rule) => rule.selector.startsWith(pointer));
  const strip = (rule: RingRule) =>
    rule.selector
      .split(',')
      .map((part) => part.trim().slice(pointer.length))
      .join(', ');
  const narrowed = under
    .filter((rule) => !refusal(rule.selector))
    .map((rule) => {
      expect([...rule.declared.keys()], rule.selector).toEqual(['outline-width', 'outline-color']);
      expect(rule.declared.get('outline-width'), rule.selector).toBe('1px');
      expect(rule.declared.get('outline-color'), rule.selector).toBe('var(--color-border-selected)');
      return strip(rule);
    })
    .sort();
  const boxed = focusRules()
    .filter((rule) => !rule.selector.startsWith(pointer))
    .filter((rule) => rule.declared.get('outline') === '2px solid var(--color-focus)' && rule.declared.get('outline-offset') === '-1px')
    .map((rule) => rule.selector)
    .sort();
  expect(boxed.length).toBeGreaterThan(5);
  expect(narrowed).toEqual(boxed);
  const refused = under.filter((rule) => refusal(rule.selector));
  expect(refused.map(strip).sort()).toEqual(
    [
      '.crewlet-input.is-error:has(.crewlet-input__control:focus-visible)',
      '.crewlet-select.is-error:focus-within',
      '.crewlet-textarea.is-error:focus-visible',
      ".crewlet-code-field:has(.crewlet-code-field__control[aria-invalid='true']:focus-visible) .crewlet-code-field__cell",
    ].sort(),
  );
  for (const rule of refused) {
    expect([...rule.declared.entries()], rule.selector).toEqual([['outline-color', 'var(--color-feedback-danger)']]);
  }
});

test('every field rings on one geometry, and a boxed one rings on its own boundary', () => {
  /*
   * ONE OUTLINE, --color-focus, and two geometries for one reason.
   *
   * A BOXED FIELD RINGS ON ITS OWN BOUNDARY: two pixels laid over its
   * one-pixel hairline and one pixel into the box, the area WCAG 2.2's focus
   * appearance asks of a keyboard indicator. On the boundary it is clipped by
   * no scroller, grows no halo, and shows no second edge under the ring. A
   * pointer narrows it to the hairline alone: see the next test.
   *
   * A CHECKBOX AND A SWITCH RING OUTSIDE, because each IS its own target
   * rather than a frame around one: 2px eaten off a 16px box is a box with no
   * middle left. But FLUSH against it, at offset 0, never 2px off it: the box
   * and the track each draw a boundary of their own, and a ring with a gap
   * round a drawn boundary is two edges, which reads as a second outline
   * rather than as focus.
   */
  const onBoundary = ['2px', '-1px'] as const;
  const inset = ['2px', 'var(--size-focus-ring-inset-offset)'] as const;
  const flush = ['2px', '0'] as const;
  const geometry = focusRules()
    .filter((rule) => rule.declared.get('outline')?.includes('var(--color-focus)'))
    .map((rule) => `${rule.selector} | ${rule.declared.get('outline')} | ${rule.declared.get('outline-offset')}`)
    .sort();
  expect(geometry).toEqual(
    (
      [
        ['.crewlet-input:has(.crewlet-input__control:focus-visible)', onBoundary],
        ['.crewlet-textarea:focus-visible', onBoundary],
        ['.crewlet-select:focus-within', onBoundary],
        // On its boundary for the boxed reason AND for a second one: the
        // panel it sits in clips, so an outset ring on the band would be cut.
        ['.crewlet-select__search:focus-within', onBoundary],
        ['.crewlet-tags-input__box:focus-visible', onBoundary],
        ['.crewlet-checkbox__control:focus-visible', flush],
        ['.crewlet-switch__track:has(.crewlet-switch__control:focus-visible)', flush],
        ['.crewlet-datetime:focus-visible, .crewlet-datetime.is-open', onBoundary],
        ['.crewlet-datetime__time-input:focus-visible', onBoundary],
        ['.crewlet-time-window:focus-visible, .crewlet-time-window.is-open', onBoundary],
        // A preset is a chip in the panel's rail rather than a box a caret
        // lands in, so it rings as the package's chips do, inside itself.
        ['.crewlet-time-window__preset:focus-visible', inset],
        ['.crewlet-time-window__masked:has(.crewlet-time-window__masked-input:focus-visible)', onBoundary],
        ['.crewlet-code-field:has(.crewlet-code-field__control:focus-visible) .crewlet-code-field__cell', onBoundary],
      ] as const
    )
      .map(([selector, [width, offset]]) => `${selector} | ${width} solid var(--color-focus) | ${offset}`)
      .sort(),
  );

  /*
   * A REFUSED FIELD KEEPS ITS OWN COLOUR WHILE THE READER IS IN IT. The ring
   * covers the boundary, so a focus-coloured one over an error would paint
   * out the one mark on the field saying the value cannot be saved, at the
   * moment somebody is fixing it. Only the colour changes: the ring is in the
   * same place, so "here" and "refused" stay one edge rather than two.
   */
  const refused = focusRules()
    .filter((rule) => refusal(rule.selector) && !rule.selector.startsWith(':where(:root'))
    .map((rule) => `${rule.selector} | ${rule.declared.get('outline-color')}`)
    .sort();
  expect(refused).toEqual(
    [
      '.crewlet-input.is-error:has(.crewlet-input__control:focus-visible)',
      '.crewlet-textarea.is-error:focus-visible',
      '.crewlet-select.is-error:focus-within',
      ".crewlet-code-field:has(.crewlet-code-field__control[aria-invalid='true']:focus-visible) .crewlet-code-field__cell",
    ]
      .map((selector) => `${selector} | var(--color-feedback-danger)`)
      .sort(),
  );
});

test('a password field with reveal shows and hides its value from one toggle button', () => {
  render(<Input aria-label="Password" type="password" autoComplete="current-password" defaultValue="hunter22" reveal />);
  const field = screen.getByLabelText('Password');
  const toggle = screen.getByRole('button', { name: 'Show password' });
  expect(field.getAttribute('type')).toBe('password');
  expect(toggle.getAttribute('aria-pressed')).toBe('false');
  expect(field.closest('.crewlet-input')?.contains(toggle)).toBe(true);

  fireEvent.click(toggle);
  expect(field.getAttribute('type')).toBe('text');
  expect(toggle.getAttribute('aria-pressed')).toBe('true');
  // The sign-in form's own autocomplete survives, so a saved login is still offered.
  expect(field.getAttribute('autocomplete')).toBe('current-password');

  fireEvent.click(toggle);
  expect(field.getAttribute('type')).toBe('password');
});

test('a shown password is hidden again when its form is submitted', () => {
  render(
    <form onSubmit={(event) => event.preventDefault()}>
      <Input aria-label="New password" type="password" autoComplete="new-password" reveal />
      <button type="submit">Save</button>
    </form>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(screen.getByLabelText('New password').getAttribute('type')).toBe('text');
  fireEvent.submit(screen.getByRole('button', { name: 'Save' }).closest('form')!);
  expect(screen.getByLabelText('New password').getAttribute('type')).toBe('password');
});

test('reveal draws nothing on a field that is not a password', () => {
  render(<Input aria-label="Email" type="email" reveal />);
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByLabelText('Email').getAttribute('type')).toBe('email');
});

test('a stored secret keeps refusing saved logins while it is shown', () => {
  render(<Input aria-label="Token" type="password" reveal revealLabel="Show token" />);
  fireEvent.click(screen.getByRole('button', { name: 'Show token' }));
  const token = screen.getByLabelText('Token');
  expect(token.getAttribute('type')).toBe('text');
  expect(token.getAttribute('autocomplete')).toBe('new-password');
  expect(token.hasAttribute('data-1p-ignore')).toBe(true);
});

test('the clear control sits inside the field, which is why the ring names the control', () => {
  /*
   * The markup the rule above is written against, asserted rather than
   * assumed: if the clear control ever moved outside the box, :focus-within
   * would be correct again and the selector could be simplified. While it is
   * in here, it cannot be.
   */
  render(<Input type="search" aria-label="Search seats" defaultValue="ada" onClear={() => {}} clearLabel="Clear search" />);
  const clear = screen.getByRole('button', { name: 'Clear search' });
  const box = screen.getByRole('searchbox', { name: 'Search seats' });
  const shell = box.closest('.crewlet-input');
  expect(shell).not.toBeNull();
  expect(shell?.contains(clear)).toBe(true);
});

/*
 * ── Every field kind, through axe, under each theme ────────────────────────
 *
 * The audit the field register did not have. `Select`, `Combobox` and
 * `TagsInput` each run their own over the surface they open; `Input`,
 * `Textarea`, `Checkbox`, `Switch` and `ListInput` ran none at all, here or in
 * apps/ui-tests, so the register's commonest markup was the part nothing
 * checked. It is one form rather than five, because that is what a reader
 * meets and because a name, a description and a refusal are asserted together
 * or not at all.
 *
 * AND WHAT THE THEME DOES AND DOES NOT CHANGE, said plainly. What a theme
 * repaints is COLOUR, and colour is the one thing jsdom cannot answer: it
 * computes no layout and resolves no custom property, so axe reports
 * `color-contrast` as incomplete rather than running it, and the contrast of
 * every step, the focus ring's included, is measured from the stylesheets by
 * @crewlethq/tokens' palette suite instead. What running the audit under each
 * root ATTRIBUTE holds is the other half: that no field reaches for the theme
 * and draws different markup in it. Nothing should, and a field that started
 * to would be a name or a description that exists in one theme only.
 */
async function fieldViolations(container: Element): Promise<string[]> {
  const result = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
    resultTypes: ['violations'],
  });
  return result.violations.map(
    (violation) => `${violation.id}: ${violation.help} (${violation.nodes.map((node) => node.html).join(', ')})`,
  );
}

function EveryFieldKind() {
  const [tags, setTags] = useState<string[]>(['eu-west-1']);
  const [goals, setGoals] = useState<string[]>(['Ship the beta', 'Hire two engineers']);
  const [region, setRegion] = useState<string | number | undefined>('eu');
  const [completion, setCompletion] = useState('');
  const [pager, setPager] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  return (
    <main>
      <h1>Company</h1>
      <Announcer />
      <FormField label="Handle" helper="Lower case, no spaces.">
        {(field) => <Input id={field.id} aria-describedby={field.describedBy} defaultValue="ada" />}
      </FormField>
      <FormField label="Site" describedBy="site-scheme">
        {(field) => (
          <Input
            id={field.id}
            aria-describedby={field.describedBy}
            leading={<InputAffix id="site-scheme" text="https://" />}
            defaultValue="example.com"
          />
        )}
      </FormField>
      {/* The refusal, which is the state the ring's colour turns on. */}
      <FormField label="Workspace" helper="The subdomain, not the whole address." error="That workspace does not exist.">
        {(field) => <Input id={field.id} aria-describedby={field.describedBy} error={field.invalid} defaultValue="nope" />}
      </FormField>
      {/* The search box, whose clear control is the second focusable inside a
          field and the reason the ring is keyed on the control. */}
      <Input type="search" aria-label="Search seats" defaultValue="ada" onClear={() => {}} clearLabel="Clear search" />
      {/* Read-only, which draws no control at all: the value and why it cannot
          be edited here. */}
      <ReadOnlyField label="Seat id" value="software-engineer" reason="Derived from the seat's name." mono />
      <FormField label="Mission" helper="A sentence the unit is read by.">
        {(field) => <Textarea id={field.id} aria-describedby={field.describedBy} defaultValue="Ship it." />}
      </FormField>
      <FormField label="Notes" error="Too long.">
        {(field) => <Textarea id={field.id} aria-describedby={field.describedBy} error={field.invalid} defaultValue="…" />}
      </FormField>
      <Select
        ariaLabel="Region"
        value={region}
        onChange={(next) => setRegion(next as string)}
        options={[
          { value: 'eu', label: 'Europe' },
          { value: 'us', label: 'North America' },
        ]}
      />
      <Select
        mode="native"
        ariaLabel="Fallback region"
        error
        value={region}
        onChange={(next) => setRegion(next as string)}
        options={[
          { value: 'eu', label: 'Europe' },
          { value: 'us', label: 'North America' },
        ]}
      />
      {/* Resting, with its list shut. Combobox's own suite audits the open
          one; what nothing audited is the field a form is read at rest. */}
      <Combobox
        aria-label="Token"
        label="Secrets"
        value={completion}
        onValueChange={setCompletion}
        open={false}
        onOpenChange={() => {}}
        options={[{ value: 'SLACK_BOT_TOKEN' }]}
      />
      {/* Named by a FormField, the way a form uses it: TagsInput's own `label`
          names the chip list and the offered listbox, and the box takes its
          name from the label the field draws over it. */}
      <FormField label="Regions" helper="Where seats may run.">
        {(field) => <TagsInput id={field.id} label="Regions" value={tags} onChange={setTags} placeholder="Add a region" />}
      </FormField>
      <ListInput label="Goals" itemName="goal" value={goals} onChange={setGoals} placeholder="Add a goal" />
      <Checkbox label="Pause delivery" description="Stops webhooks without removing the app." checked={confirmed} onCheckedChange={setConfirmed} />
      <Switch label="Deliver webhooks" description="Pauses delivery without removing the app." checked={pager} onCheckedChange={setPager} />
    </main>
  );
}

for (const theme of ['light', 'dark'] as const) {
  test(`every field kind carries no violation in the ${theme} theme`, async () => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      const { container } = render(<EveryFieldKind />);
      // Asserted, not assumed. An audit of a tree that failed to render would
      // pass for the wrong reason, and this one holds eleven controls.
      expect(container.querySelectorAll('input, textarea, select, [role="combobox"]').length).toBeGreaterThan(9);
      expect(document.documentElement.getAttribute('data-theme')).toBe(theme);
      expect(await fieldViolations(container)).toEqual([]);
    } finally {
      document.documentElement.removeAttribute('data-theme');
    }
  });
}

/*
 * AN UNCONTROLLED AUTO-RESIZING TEXTAREA GROWS. The effect was keyed on the
 * `value` PROP, which for an uncontrolled field stays undefined however much
 * is typed — so it measured once at mount and never again, and
 * `.crewlet-textarea.is-auto-resize` sets `overflow: hidden` precisely because
 * a box that grows needs no scrollbar. The text went below the fold with no
 * way to scroll to it. The controlled case was the only one that worked.
 *
 * jsdom reports `scrollHeight` as 0, so the assertion is that a measurement
 * HAPPENED on input — the stub is what supplies the number a browser would.
 */
test('an uncontrolled auto-resizing textarea re-measures as it is typed into', () => {
  const heights: string[] = [];
  let content = 1;
  Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
    configurable: true,
    get() {
      return content * 20;
    },
  });
  try {
    render(<Textarea autoResize defaultValue="one line" aria-label="Notes" style={{ width: '200px' }} />);
    const box = screen.getByLabelText('Notes') as HTMLTextAreaElement;
    heights.push(box.style.height);

    content = 3;
    fireEvent.input(box, { target: { value: 'one\ntwo\nthree' } });
    heights.push(box.style.height);

    expect(heights[0]).toBe('20px');
    expect(heights[1]).toBe('60px');
  } finally {
    delete (HTMLTextAreaElement.prototype as unknown as Record<string, unknown>).scrollHeight;
  }
});

/*
 * ONE LINE THAT GROWS STANDS AT THE SINGLE-LINE FIELD'S HEIGHT, and what
 * trails it sits on that first line. At the large step it stood sixteen pixels
 * taller than the fields round it, with its hint pinned near the top.
 */
test('a one-line auto-resizing box is a single-line field tall, and its hint sits on its first line', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const css = readFileSync(resolve(here, 'Input.css'), 'utf8');
  const box = /\.crewlet-textarea\.is-auto-resize\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(box).toContain('min-height: var(--size-control-md)');
  // The block padding is what the step leaves after the border and one line.
  expect(box.replace(/\s+/g, ' ')).toContain(
    'calc((var(--size-control-md) - 2px - var(--font-line-height-control) * var(--font-size-control)) / 2)',
  );
  const hint =
    /\.crewlet-textarea-shell:has\(> \.crewlet-textarea\.is-auto-resize\) > \.crewlet-input__trailing\s*\{([^}]*)\}/.exec(
      css,
    )?.[1] ?? '';
  expect(hint).toContain('top: 0');
  expect(hint).toContain('align-items: center');
  expect(hint).toContain('height: var(--size-control-md)');
});

test('and it adds back the border scrollHeight leaves out', () => {
  // `scrollHeight` excludes the border and the element is `border-box`, so
  // assigning it straight left the box a border short of its own content —
  // enough to clip the last line's descenders.
  Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
    configurable: true,
    get() {
      return 40;
    },
  });
  const realStyle = globalThis.getComputedStyle;
  globalThis.getComputedStyle = ((el: Element, pseudo?: string | null) =>
    el instanceof HTMLTextAreaElement
      ? ({ width: '200px', boxSizing: 'border-box', borderTopWidth: '1px', borderBottomWidth: '1px' } as CSSStyleDeclaration)
      : realStyle(el, pseudo)) as typeof globalThis.getComputedStyle;
  try {
    render(<Textarea autoResize defaultValue="x" aria-label="Notes" />);
    expect((screen.getByLabelText('Notes') as HTMLTextAreaElement).style.height).toBe('42px');
  } finally {
    globalThis.getComputedStyle = realStyle;
    delete (HTMLTextAreaElement.prototype as unknown as Record<string, unknown>).scrollHeight;
  }
});

/*
 * A GROWING FIELD IS MEASURED WITHOUT BEING COLLAPSED. Setting its own height
 * to `auto` to read its content laid the page out with a one-line box for a
 * moment on every keystroke, and a message list above a growing composer had
 * its scroll clamped and stopped following its newest message. Mutation:
 * measure by setting the field's height to `auto`, and the field's height
 * passes through `auto` on input.
 */
test('an auto-resizing textarea never collapses its own height to measure it', () => {
  let content = 1;
  Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
    configurable: true,
    get() {
      return content * 20;
    },
  });
  try {
    render(<Textarea autoResize defaultValue="one line" aria-label="Notes" style={{ width: '200px' }} />);
    const box = screen.getByLabelText('Notes') as HTMLTextAreaElement;
    const seen: string[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) seen.push(record.oldValue ?? '');
    });
    observer.observe(box, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
    content = 3;
    fireEvent.input(box, { target: { value: 'one\ntwo\nthree' } });
    for (const record of observer.takeRecords()) seen.push(record.oldValue ?? '');
    observer.disconnect();
    expect(box.style.height).toBe('60px');
    expect([...seen, box.getAttribute('style') ?? ''].some((style) => /height:\s*auto/.test(style))).toBe(false);
  } finally {
    delete (HTMLTextAreaElement.prototype as unknown as Record<string, unknown>).scrollHeight;
  }
});

// THE MIRROR KEEPS NO WORDS: a draft measured on it is cleared from it once
// its height is read. Mutation: leave the value, and the hidden field holds
// the draft.
test('the hidden field an auto-resizing textarea is measured on is emptied after each measurement', () => {
  render(<Textarea autoResize defaultValue="" placeholder="Message the room" aria-label="Notes" style={{ width: '200px' }} />);
  const box = screen.getByLabelText('Notes') as HTMLTextAreaElement;
  fireEvent.input(box, { target: { value: 'a private draft' } });
  const hidden = Array.from(document.querySelectorAll<HTMLTextAreaElement>('textarea[aria-hidden="true"]'));
  expect(hidden.length).toBeGreaterThan(0);
  for (const mirror of hidden) {
    expect(mirror.value).toBe('');
    expect(mirror.placeholder).toBe('');
  }
});

test('helperOnFocus keeps the helper described but shows it only while the field has focus', () => {
  const { container } = render(
    <FormField label="Name" helper="Seat names are unique." helperOnFocus>
      {(field) => <input id={field.id} aria-describedby={field.describedBy} />}
    </FormField>,
  );
  const fieldEl = container.querySelector('.crewlet-form-field')!;
  expect(fieldEl.className).toContain('crewlet-form-field--helper-on-focus');
  const input = screen.getByRole('textbox', { name: 'Name' });
  expect(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toBe('Seat names are unique.');
  const sheet = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'Input.css'), 'utf8');
  expect(sheet).toMatch(
    /\.crewlet-form-field--helper-on-focus:not\(:focus-within\) \.crewlet-form-field__helper\s*\{\s*display:\s*none;/,
  );
  // Without a helper there is nothing to hide, so the field takes no class.
  cleanup();
  const { container: plain } = render(<FormField label="Email" helperOnFocus><input /></FormField>);
  expect(plain.querySelector('.crewlet-form-field')!.className).not.toContain('helper-on-focus');
});

test('ListInput passes helperOnFocus to its field', () => {
  const { container } = render(
    <ListInput label="Repositories" itemName="repository" value={[]} onChange={() => {}} helper="Empty means every repository." helperOnFocus />,
  );
  expect(container.querySelector('.crewlet-list-input')!.className).toContain('crewlet-form-field--helper-on-focus');
});

test('a hidden label names its field and is hidden as a whole element', () => {
  render(
    <FormField label="Mission" hideLabel>
      {(field) => <Textarea id={field.id} />}
    </FormField>,
  );
  const box = screen.getByRole('textbox', { name: 'Mission' });
  const label = document.querySelector(`label[for="${box.id}"]`)!;
  expect(label.classList.contains('crewlet-visually-hidden')).toBe(true);
});

test('a label’s action keeps its own case and spacing, not the label’s capitals', () => {
  /*
   * DECLARED, not only computed: text-transform and letter-spacing inherit in
   * a browser, but the cascade under test computes an unset one as its initial
   * value, so a computed "none" passed with the reset removed. The rule itself
   * is what holds the action out of the label's capitals.
   */
  const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'Input.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const action = /\.crewlet-label__action \{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(action).toMatch(/text-transform:\s*none;/);
  expect(action).toMatch(/letter-spacing:\s*var\(--font-letter-spacing-normal\);/);
  // And the label it sits in is the one in capitals, which the action must not take.
  const uninstall = installSheets('Input/Input.css');
  try {
    const { container } = render(
      <FormField label="Or another model" labelAction={<a href="https://example.com/models">Claude Code’s model names</a>}>
        {(field) => <Input id={field.id} aria-describedby={field.describedBy} />}
      </FormField>,
    );
    expect(getComputedStyle(container.querySelector('.crewlet-label')!).textTransform).toBe('uppercase');
    expect(container.querySelector('.crewlet-label .crewlet-label__action')).not.toBeNull();
  } finally {
    uninstall();
  }
});

test("a wrapped label keeps its optional note after its last word, not in a column of its own", () => {
  // As a flex row, the words and the note were two items: a label that
  // wrapped ("DAILY TOKEN / CEILING") stood "(OPTIONAL)" apart beside it.
  const uninstall = installSheets('Input/Input.css');
  try {
    render(
      <>
        <Label optional htmlFor="daily">
          Daily token ceiling
        </Label>
        <Label optional htmlFor="weekly" action={<button type="button">Clear</button>}>
          Weekly token ceiling
        </Label>
      </>,
    );
    const [plain, withAction] = [...document.querySelectorAll('.crewlet-label')];
    expect(getComputedStyle(plain!).display).not.toMatch(/flex/);
    expect(getComputedStyle(withAction!.querySelector('.crewlet-label__text')!).display).not.toMatch(/flex/);
    // The note is inline text with its own leading space.
    expect(plain!.querySelector('.crewlet-label__note')!.textContent).toBe(' (optional)');
  } finally {
    uninstall();
  }
});

test("a field's refused value draws its control's error edge without the caller wiring it", () => {
  // FormField knew the field was invalid, but its control drew the error edge
  // only when the caller also passed error={field.invalid}; about forty
  // callers spelled aria-invalid by hand and got no edge.
  render(
    <>
      <FormField label="Login" error="Use lowercase letters, digits and hyphens.">
        {(field) => <Input id={field.id} aria-describedby={field.describedBy} value="Bad Name" onChange={() => {}} />}
      </FormField>
      <FormField label="Notes" error="Too long.">
        <Textarea aria-label="Notes" value="x" onChange={() => {}} />
      </FormField>
      <FormField label="Owner" error="Choose one.">
        <Select ariaLabel="Owner" options={[{ value: 'a', label: 'Ada' }]} value={undefined} />
      </FormField>
      <FormField label="Kept" error="Shown elsewhere.">
        {(field) => <Input id={field.id} error={false} value="" onChange={() => {}} />}
      </FormField>
    </>,
  );
  const login = screen.getByRole('textbox', { name: 'Login' });
  expect(login.closest('.crewlet-input')!.classList.contains('is-error')).toBe(true);
  expect(login.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByRole('textbox', { name: 'Notes' }).className).toContain('is-error');
  expect(document.querySelector('.crewlet-select')!.classList.contains('is-error')).toBe(true);
  // A caller's own error still decides.
  expect(screen.getByRole('textbox', { name: 'Kept' }).closest('.crewlet-input')!.classList.contains('is-error')).toBe(false);
});
