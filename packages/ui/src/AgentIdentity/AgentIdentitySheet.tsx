import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { ExternalLinkGlyph } from '@crewlethq/icons/glyphs';
import { Button, ButtonLink } from '../Button/index.js';
import { Callout } from '../Callout/index.js';
import { Copyable } from '../Copyable/index.js';
import { Disclosure } from '../Disclosure/index.js';
import { FileDrop, FilePickButton, type PickedFile } from '../FileDrop/index.js';
import { FormField, Input } from '../Input/index.js';
import { List, ListItem } from '../List/index.js';
import { Modal, type ModalProps } from '../Modal/index.js';
import { StepList, Stepper, type StepListStep, type StepState } from '../Stepper/index.js';
import { Tag } from '../Tag/index.js';
import { Text } from '../Text/index.js';
import { cx } from '../utils/cx.js';
import { groupInOrder } from '../utils/groupInOrder.js';
import { headingTag, useHeadingLevel } from '../utils/headingLevel.js';
import { AGENT_IDENTITY_CHIPS, AGENT_IDENTITY_WORDS, type AgentIdentityChip } from './AgentIdentity.js';

/** A value the person copies at the vendor, and the vendor's rule it was made to. */
export interface AgentIdentityCopy {
  /** What the value is, for the copy control's name: "key's name". */
  label: string;
  value: string;
  /**
   * The rule the value keeps: "Lowercase letters, digits and hyphens, at most 30."
   * @deprecated Not drawn: the suggested value is copied as it is.
   */
  rule?: ReactNode;
}

/** One numbered step at the vendor, in the vendor's own labels. */
export interface AgentIdentityVendorStep {
  text: ReactNode;
  /** The value to copy at this step, drawn after its words on the same line. */
  copy?: AgentIdentityCopy | undefined;
}

/** One read the check makes, or one thing Crewlet does when it makes the identity itself. */
export interface AgentIdentityRead {
  id: string;
  label: ReactNode;
}

/** What the person brings back from the vendor. */
export type AgentIdentityHandIn =
  | {
      kind: 'file';
      /** The file's extension, as an input's `accept`: ".p8". */
      accept: string;
      /** What the file is and where it came from, under the drop area. */
      hint: ReactNode;
      /** A value read from the file's name, editable: Apple's key ID from `AuthKey_<ID>.p8`. */
      field?: { label: string; fromName?: RegExp | undefined } | undefined;
      /** One more value beside the file, typed and optional, drawn under the field with one line of hint. */
      detail?: { label: string; hint?: ReactNode; inputMode?: 'text' | 'numeric' | undefined } | undefined;
    }
  | { kind: 'token'; label: string; hint?: ReactNode }
  | { kind: 'nothing'; text: ReactNode };

/** What the person brought back, for the page to send to the check. */
export interface AgentIdentityBrought {
  /** Whether the identity was made by Crewlet (Make it for me), with nothing brought back. */
  made: boolean;
  file?: File;
  field?: string;
  /** The hand-in's `detail`, trimmed; left out where the person typed nothing. */
  detail?: string;
  token?: string;
}

/** The check's answer. */
export interface AgentIdentityVerdict {
  /** Whether the identity works and Crewlet keeps it. */
  ok: boolean;
  /** The verdict as the page words it: what was read back and what to do. */
  view: ReactNode;
  /** The read the check stopped at, by its id; the last read where it is left out. */
  failedAt?: string | undefined;
  /**
   * What each read that ran found, by its id: `note` is the sentence under it
   * (why it failed), `detail` the vendor's answers in the mono face. A read
   * the check did not reach draws neither.
   */
  steps?: Readonly<Record<string, AgentIdentityStepNote>> | undefined;
}

/** What one read of the check found. */
export interface AgentIdentityStepNote {
  note?: ReactNode;
  detail?: ReactNode;
}

/** Crewlet can make the identity itself, with one button. */
export interface AgentIdentityMake {
  title: ReactNode;
  /** What pressing it does, in the vendor's words, and any limit it counts against. */
  body: ReactNode;
  /** Why it cannot be pressed now, such as the vendor's limit reached; the steps by hand then stand open. */
  disabledReason?: string | undefined;
  /** What Crewlet does before the reads, listed with them in the check: "Make the system user". */
  reads?: readonly AgentIdentityRead[] | undefined;
}

/**
 * Where the identity stands on one thing at the vendor, such as one Analytics
 * property: `missing` (not added yet), `added`, `applying` (added, and the
 * vendor is still applying it), `wrong_role`, `unchecked` (added, its role not
 * shown to Crewlet), or `unknown`.
 */
export type AgentIdentityEntryState = 'missing' | 'added' | 'applying' | 'wrong_role' | 'unchecked' | 'unknown';

/** One thing at the vendor the identity is added to, a row of the checklist under the steps. */
export interface AgentIdentityEntry {
  /** Its ID at the vendor, quiet in monospace under its name. */
  id: string;
  name: string;
  /** What holds it, such as the Analytics account: a heading over its group's rows. */
  group?: string | undefined;
  /** Its page at the vendor, opened in a new tab from every row that is not `added`. */
  href?: string | undefined;
  state: AgentIdentityEntryState;
  /** One quiet line under it: what was read, or what to do there. */
  note?: ReactNode;
}

/** A way round adding the identity entry by entry, such as adding it once to the account that holds them. */
export interface AgentIdentityWider {
  title: ReactNode;
  /** What it does, and what it reaches beyond the entries. */
  body: ReactNode;
  /** The vendor's pages for it, each opened in a new tab. */
  links: readonly { label: string; href: string }[];
}

/** An entry's tag, its word and tone; `null` for `unknown`, which draws none. */
export function agentIdentityEntryChip(state: AgentIdentityEntryState, vendor: string): AgentIdentityChip | null {
  switch (state) {
    case 'missing':
      return { label: 'Not added yet', tone: 'warning' };
    case 'added':
      return { label: 'Added', tone: 'success' };
    case 'applying':
      return { label: `${vendor} is applying it`, tone: 'info' };
    case 'wrong_role':
      return AGENT_IDENTITY_CHIPS.wrong_role;
    case 'unchecked':
      return AGENT_IDENTITY_CHIPS.unchecked;
    case 'unknown':
      return null;
  }
}

/** The sheet's three steps. */
export type AgentIdentitySheetStep = 'vendor' | 'back' | 'check';

export interface AgentIdentitySheetProps {
  open: boolean;
  onClose: () => void;
  /** The agent's name, for the title: "Set up identity: Growth Marketer". */
  agent: string;
  /** The vendor, by its own name: "Apple". */
  vendor: string;
  /** One line under the title: what the agent's own identity changes. */
  why: ReactNode;
  /** A new identity for an agent that holds one: the title says Replace identity. */
  replacing?: boolean | undefined;
  /** The steps at the vendor, numbered, in its own labels. */
  steps: readonly AgentIdentityVendorStep[];
  /**
   * The vendor's page, as a button under the steps, only where no step names
   * it; a step that names the page links its own words (`VendorText`).
   */
  link?: { label: string; href: string } | undefined;
  /** Who at the vendor may do it, and what never to choose there. */
  note?: ReactNode;
  /** A limit or a caution that applies now, over the steps. */
  caution?: ReactNode;
  /**
   * What the identity is added to at the vendor, a checklist after the steps:
   * each one's name, ID and state, grouped under what holds it, and a link to
   * its page on every one not yet added.
   */
  entries?: readonly AgentIdentityEntry[] | undefined;
  /** The words on each entry's link. "Open" by default. */
  entryAction?: string | undefined;
  /** An explicit alternative under the entries, such as adding it once to the account that holds them. */
  wider?: AgentIdentityWider | undefined;
  /**
   * The vendor cannot take the identity yet ("Ready to add in about a
   * minute."): said first in the step, and while it is set every entry's link
   * and the alternative's links are held, with its words as their reason.
   */
  notReady?: ReactNode;
  /** Crewlet can make it: one button, with the steps by hand folded under it. */
  make?: AgentIdentityMake | undefined;
  /** What comes back from the vendor: a file, a token, or nothing. */
  handIn: AgentIdentityHandIn;
  /** The reads the check makes, in order. */
  reads: readonly AgentIdentityRead[];
  /** Checks what was brought back or made, and answers the verdict. A rejection is drawn as a check that did not finish. */
  onCheck: (brought: AgentIdentityBrought) => Promise<AgentIdentityVerdict>;
  /** The step the sheet opens on: `back` for a person who holds the new file or token already. */
  startAt?: Exclude<AgentIdentitySheetStep, 'check'> | undefined;
  /**
   * A file handed in from outside the sheet, as when the Crewlet desktop app
   * downloaded it during a plan step: taken as if the person had chosen it,
   * with the walk at the step that shows it. `from` names who handed it over.
   */
  handed?: { file: File; from: string } | undefined;
  /**
   * The dialog the sheet opens in: the kit's `Modal` by default, or an
   * application's own wrapper around it with the same props.
   */
  modal?: ComponentType<ModalProps> | undefined;
}

/**
 * The one sheet every vendor's Set up identity opens, in the same three steps:
 *
 * 1. At the vendor: numbered steps in its own labels, the vendor's page linked
 *    on the step that names it, each value to copy after its step's words;
 *    or, where Crewlet can, one button that makes it, the steps by hand
 *    folded under it.
 * 2. Back here: the file or the token the vendor gave, or nothing.
 * 3. Check: the reads Crewlet makes, then the verdict.
 *
 * It holds no vendor words and no data: the page passes the steps, the hand-in
 * and the check. What the person brought back lives only in the sheet until
 * the check, and goes when it closes.
 */
export function AgentIdentitySheet(props: AgentIdentitySheetProps) {
  // A CLOSED SHEET KEEPS NOTHING: the walk mounts fresh each time it opens.
  return props.open ? <Walk {...props} /> : null;
}

const STEPS: readonly AgentIdentitySheetStep[] = ['vendor', 'back', 'check'];

/** Whether a file's name ends with one of the extensions an `accept` lists; any file where it lists none. */
function accepted(name: string, accept: string): boolean {
  const extensions = accept
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.startsWith('.'));
  return extensions.length === 0 || extensions.some((e) => name.toLowerCase().endsWith(e));
}

/** What a person brings back to a hand-in before it is checked, as the sheet holds it. */
export interface AgentIdentityBringing {
  file?: File | null | undefined;
  /**
   * The value read from the file's name, as the person left it. Read from
   * the name when not given (`agentIdentityNameField`); an empty string is a
   * value the person cleared.
   */
  field?: string | undefined;
  detail?: string | undefined;
  token?: string | undefined;
}

/** What a hand-in makes of what was brought: ready to check, or what is missing, in the sheet's words. */
export type AgentIdentityBroughtResult =
  | { ok: true; brought: AgentIdentityBrought }
  | { ok: false; missing: 'file' | 'wrong-file' | 'field' | 'token'; message: string };

/** The value a file hand-in reads from a file's name (Apple's key ID from `AuthKey_<ID>.p8`), or "" for none. */
export function agentIdentityNameField(handIn: AgentIdentityHandIn, name: string): string {
  return handIn.kind === 'file' ? (handIn.field?.fromName?.exec(name)?.[1] ?? '') : '';
}

/**
 * What a hand-in makes of what was brought back: the one rule the sheet's
 * Check holds it to, for any surface that hands in on the person's behalf
 * (a plan step saving a file a browser step downloaded) to hold it to too.
 *
 * A FILE is one the hand-in accepts, with its value (read from its name unless
 * the person changed it) where the hand-in asks for one, and its detail where
 * one was typed. A TOKEN is one that is not blank. NOTHING needs nothing.
 * Values are trimmed; one left blank is not sent.
 */
export function agentIdentityBrought(
  handIn: AgentIdentityHandIn,
  vendor: string,
  bringing: AgentIdentityBringing,
): AgentIdentityBroughtResult {
  switch (handIn.kind) {
    case 'file': {
      const file = bringing.file ?? null;
      if (file === null) return { ok: false, missing: 'file', message: 'Choose the file first.' };
      if (!accepted(file.name, handIn.accept)) {
        return { ok: false, missing: 'wrong-file', message: `Choose the ${handIn.accept} file ${vendor} gave you.` };
      }
      const field = (bringing.field ?? agentIdentityNameField(handIn, file.name)).trim();
      if (handIn.field && field === '') {
        return { ok: false, missing: 'field', message: `Fill in the ${handIn.field.label} first.` };
      }
      const detail = bringing.detail?.trim() ?? '';
      return {
        ok: true,
        brought: {
          made: false,
          file,
          ...(handIn.field ? { field } : {}),
          ...(handIn.detail && detail ? { detail } : {}),
        },
      };
    }
    case 'token': {
      const token = bringing.token?.trim() ?? '';
      return token ? { ok: true, brought: { made: false, token } } : { ok: false, missing: 'token', message: 'Paste it first.' };
    }
    default:
      return { ok: true, brought: { made: false } };
  }
}

/** The message of whatever a rejected check threw. */
function messageOf(error: unknown): string | null {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return null;
}

function Walk({
  onClose,
  agent,
  vendor,
  why,
  replacing,
  steps,
  link,
  note,
  caution,
  entries,
  entryAction = 'Open',
  wider,
  notReady: notYet,
  make,
  handIn,
  reads,
  onCheck,
  startAt = 'vendor',
  handed,
  modal: Dialog = Modal,
}: AgentIdentitySheetProps) {
  const [step, setStep] = useState<AgentIdentitySheetStep>(startAt);
  const [reached, setReached] = useState<AgentIdentitySheetStep>(startAt);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [handedFrom, setHandedFrom] = useState<string | null>(null);
  const tookHanded = useRef<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [field, setField] = useState('');
  const [detail, setDetail] = useState('');
  const [token, setToken] = useState('');
  const [made, setMade] = useState(false);
  const [running, setRunning] = useState(false);
  const [verdict, setVerdict] = useState<AgentIdentityVerdict | null>(null);
  // A CHECK THAT THREW answered nothing about any read, so none is drawn done or failed.
  const [unfinished, setUnfinished] = useState(false);
  // THE LATEST CHECK ONLY: an answer to one the person has since left behind
  // (the sheet closed, or Try again) is dropped, never drawn over the next.
  const run = useRef(0);
  useEffect(
    () => () => {
      run.current += 1;
    },
    [],
  );

  // FOCUS FOLLOWS THE STEP, as SetupWizard's does: the control pressed
  // (Back, Make it for me) often belongs to the step it leaves, and focus left
  // on it would fall to the page behind the sheet. The step's region takes it,
  // which also says which step this is; the first render takes no focus.
  const region = useRef<HTMLElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    region.current?.focus({ preventScroll: true });
  }, [step]);

  const makeable = make !== undefined && !make.disabledReason;
  // WHAT IS BROUGHT, held to the one rule a Check is (`agentIdentityBrought`).
  const bringing = agentIdentityBrought(handIn, vendor, { file: file?.file ?? null, field, detail, token });
  const go = (id: AgentIdentitySheetStep) => {
    setStep(id);
    if (STEPS.indexOf(id) > STEPS.indexOf(reached)) setReached(id);
  };

  const check = (byMaking: boolean) => {
    if (running) return;
    const mine = ++run.current;
    setMade(byMaking);
    setVerdict(null);
    setUnfinished(false);
    setRunning(true);
    go('check');
    if (!byMaking && !bringing.ok) return;
    const brought: AgentIdentityBrought = byMaking ? { made: true } : bringing.ok ? bringing.brought : { made: false };
    const settle = (answer: AgentIdentityVerdict, threw = false) => {
      if (run.current !== mine) return;
      setVerdict(answer);
      setUnfinished(threw);
      setRunning(false);
      // THE VALUE IS SENT ONCE: kept nowhere once Crewlet has it, and cleared for a retry.
      if (answer.ok) setToken('');
    };
    let answer: Promise<AgentIdentityVerdict>;
    try {
      answer = onCheck(brought);
    } catch (error) {
      answer = Promise.reject(error);
    }
    answer.then(
      (verdict) => settle(verdict),
      (error: unknown) =>
        settle(
          {
            ok: false,
            view: (
              <Callout variant="danger" title="The check did not finish">
                {messageOf(error) ?? 'Crewlet kept nothing. Try again.'}
              </Callout>
            ),
          },
          true,
        ),
    );
  };

  const again = () => {
    run.current += 1;
    setVerdict(null);
    setUnfinished(false);
    setRunning(false);
    setFile(null);
    setFileError(null);
    setField('');
    setDetail('');
    setToken('');
    const back: AgentIdentitySheetStep = made || handIn.kind === 'nothing' ? 'vendor' : 'back';
    // A FAILED MAKE IS FORGOTTEN: the person may now go by hand, and Back here
    // asks for what they bring rather than saying there is nothing to bring.
    setMade(false);
    setStep(back);
    // THE CHECK IS REACHED ONLY BY RUNNING IT: left reached, the stepper would
    // offer a Check step with nothing under it but a button that never ends.
    setReached(back);
  };

  const pick = (files: PickedFile[], from: string | null = null) => {
    const picked = files[0];
    if (!picked || handIn.kind !== 'file') return;
    // A REFUSED OR NEW FILE TAKES THE OLD ONE'S PLACE WHOLE: neither the old
    // file nor the value read from its name is sent under the new one's error.
    setHandedFrom(null);
    const read = agentIdentityBrought(handIn, vendor, { file: picked.file });
    if (!read.ok && read.missing === 'wrong-file') {
      setFileError(read.message);
      setFile(null);
      setField('');
      return;
    }
    setFileError(null);
    setFile(picked);
    setHandedFrom(from);
    setField(agentIdentityNameField(handIn, picked.file.name));
  };

  // A HANDED FILE IS TAKEN ONCE, as if chosen, and the walk goes to where it is shown.
  const handedFile = handed?.file;
  const handedBy = handed?.from;
  const takesFile = handIn.kind === 'file';
  const pickHanded = useRef(pick);
  pickHanded.current = pick;
  useEffect(() => {
    if (!takesFile || !handedFile || handedBy === undefined || handedFile === tookHanded.current) return;
    tookHanded.current = handedFile;
    pickHanded.current([{ path: handedFile.name, file: handedFile }], handedBy);
    setStep((at) => (at === 'check' ? at : 'back'));
    setReached((at) => (STEPS.indexOf(at) < STEPS.indexOf('back') ? 'back' : at));
  }, [takesFile, handedFile, handedBy]);

  const listed = made ? [...(make?.reads ?? []), ...reads] : reads;
  const failed = verdict !== null && !verdict.ok;
  const failedIndex = failed
    ? (() => {
        const at = listed.findIndex((r) => r.id === verdict.failedAt);
        return at >= 0 ? at : listed.length - 1;
      })()
    : -1;
  // NOTHING IS SAID DONE BEFORE THE ANSWER: while the check runs, its first
  // read is the one under way and the rest wait; once it answers, every read
  // before a refusal is done, the refused one failed, and any after it unmade.
  // A check that threw says nothing of any read: each is stopped.
  const readSteps: StepListStep[] = listed.map((r, i) => {
    let state: StepState;
    if (running) state = i === 0 ? 'running' : 'pending';
    else if (!verdict) state = 'pending';
    else if (unfinished) state = 'stopped';
    else if (verdict.ok) state = 'done';
    else state = i < failedIndex ? 'done' : i === failedIndex ? 'failed' : 'pending';
    const found = state === 'done' || state === 'failed' ? verdict?.steps?.[r.id] : undefined;
    return {
      id: r.id,
      label: r.label,
      state,
      ...(found?.note ? { note: found.note } : {}),
      ...(found?.detail ? { detail: found.detail } : {}),
    };
  });

  const vendorSteps = <VendorSteps steps={steps} link={link} />;
  const held = shownNode(notYet) ? plainText(notYet) || 'Not ready yet.' : undefined;
  const content: Record<AgentIdentitySheetStep, ReactNode> = {
    vendor: (
      <>
        {shownNode(notYet) ? <Callout variant="info">{notYet}</Callout> : null}
        {caution}
        {make ? (
          <Callout
            variant="info"
            title={make.title}
            action={
              <Button size="small" variant="primary" disabledReason={make.disabledReason} onClick={() => check(true)}>
                {AGENT_IDENTITY_WORDS.makeForMe}
              </Button>
            }
          >
            {make.body}
          </Callout>
        ) : null}
        {makeable ? (
          <Disclosure title={`Or make it by hand at ${vendor}`} size="compact">
            {vendorSteps}
          </Disclosure>
        ) : (
          vendorSteps
        )}
        {entries && entries.length > 0 ? (
          <Entries entries={entries} vendor={vendor} action={entryAction} held={held} />
        ) : null}
        {wider ? (
          <Callout variant="neutral" appearance="quiet" title={wider.title}>
            <div>{wider.body}</div>
            {wider.links.length > 0 ? (
              <div className="crewlet-agent-identity-sheet__wider-links">
                {wider.links.map((l) => (
                  <VendorLink key={l.href} href={l.href} held={held}>
                    {l.label}
                  </VendorLink>
                ))}
              </div>
            ) : null}
          </Callout>
        ) : null}
        {note ? (
          <Text as="p" variant="caption" tone="secondary" className="crewlet-agent-identity-sheet__note">
            {note}
          </Text>
        ) : null}
      </>
    ),
    back:
      handIn.kind === 'file' ? (
        <>
          <FormField label="The file" hideLabel error={fileError ?? undefined}>
            <FileDrop
              title={file ? file.file.name : 'Drop the file here'}
              hint={file ? `${handedFrom ? `Handed over by ${handedFrom}.` : 'Chosen.'} Crewlet reads it once, then seals it.` : handIn.hint}
              onFiles={pick}
              actions={
                <FilePickButton size="small" variant="secondary" accept={handIn.accept} multiple={false} onFiles={pick}>
                  {file ? 'Choose another file' : 'Choose file'}
                </FilePickButton>
              }
            />
          </FormField>
          {handIn.field ? (
            <FormField label={handIn.field.label} helper={handIn.field.fromName ? "Read from the file's name." : undefined}>
              {({ id, describedBy }) => (
                <Input
                  id={id}
                  value={field}
                  aria-describedby={describedBy}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setField(e.target.value)}
                />
              )}
            </FormField>
          ) : null}
          {handIn.detail ? (
            <FormField label={handIn.detail.label} optional helper={handIn.detail.hint}>
              {({ id, describedBy }) => (
                <Input
                  id={id}
                  value={detail}
                  inputMode={handIn.detail?.inputMode}
                  aria-describedby={describedBy}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setDetail(e.target.value)}
                />
              )}
            </FormField>
          ) : null}
        </>
      ) : handIn.kind === 'token' ? (
        <FormField label={handIn.label} helper={handIn.hint}>
          {({ id, describedBy }) => (
            <Input
              id={id}
              type="password"
              value={token}
              aria-describedby={describedBy}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setToken(e.target.value)}
            />
          )}
        </FormField>
      ) : (
        <Text as="p">{handIn.text}</Text>
      ),
    check: (
      <>
        <StepList label={`Checking ${agent}'s identity at ${vendor}`} steps={readSteps} />
        <div className="crewlet-agent-identity-sheet__verdict" aria-live="polite">
          {verdict?.view}
        </div>
      </>
    ),
  };

  const labels: Record<AgentIdentitySheetStep, { label: string; description: string }> = {
    vendor: { label: `At ${vendor}`, description: makeable ? 'Crewlet can make it' : 'Make it there' },
    back: {
      label: 'Back here',
      description:
        made || handIn.kind === 'nothing'
          ? 'Nothing to bring'
          : handIn.kind === 'file'
            ? 'Choose the file'
            : 'Paste it',
    },
    check: { label: 'Check', description: 'Crewlet reads it and keeps it' },
  };

  const ready = bringing.ok;
  const notReady = bringing.ok ? undefined : bringing.message;
  const index = STEPS.indexOf(step);
  const done = verdict?.ok === true;
  // ONE ROW OF THREE PLACES, the primary always the last: the button pressed
  // becomes the next one in place (Check to Done or Try again, when a verdict
  // arrives on the same step), so focus stays on it there.
  const footer = (
    <>
      {!done && (failed || step === 'vendor') ? (
        <Button size="small" variant="ghost" onClick={onClose}>
          Close
        </Button>
      ) : null}
      {!done && index > 0 && !running && !failed ? (
        <Button size="small" variant="ghost" onClick={() => setStep(STEPS[index - 1]!)}>
          Back
        </Button>
      ) : null}
      {done ? (
        <Button size="small" variant="primary" onClick={onClose}>
          Done
        </Button>
      ) : failed ? (
        <Button size="small" variant="primary" onClick={again}>
          Try again
        </Button>
      ) : step === 'vendor' ? (
        // ONE PRIMARY PER VIEW: beside Make it for me, going by hand is the quiet choice.
        <Button size="small" variant={makeable ? 'secondary' : 'primary'} onClick={() => go('back')}>
          {makeable ? 'I made it by hand' : 'Next'}
        </Button>
      ) : step === 'back' ? (
        <Button
          size="small"
          variant="primary"
          disabledReason={ready ? undefined : notReady}
          onClick={() => check(false)}
        >
          Check
        </Button>
      ) : (
        <Button size="small" variant="primary" loading>
          Check
        </Button>
      )}
    </>
  );

  return (
    <Dialog
      open
      variant="sheet"
      size="md"
      stackBody
      onClose={onClose}
      title={`${replacing ? AGENT_IDENTITY_WORDS.replace : AGENT_IDENTITY_WORDS.setUp}: ${agent}`}
      subtitle={why}
      footer={footer}
      className="crewlet-agent-identity-sheet"
    >
      <Stepper
        orientation="vertical"
        label={`Setting up ${agent}'s identity at ${vendor}`}
        steps={STEPS.map((id) => ({ id, ...labels[id] }))}
        current={done ? null : step}
        tone={failed ? 'danger' : 'info'}
        reached={reached}
        onSelect={running || verdict ? undefined : (id) => setStep(id as AgentIdentitySheetStep)}
      />
      <section
        ref={region}
        tabIndex={-1}
        className="crewlet-agent-identity-sheet__step"
        aria-label={labels[step].label}
      >
        {content[step]}
      </section>
    </Dialog>
  );
}

/** The vendor's steps, numbered, each value to copy after its step's words, and the vendor's page where no step names it. */
function VendorSteps({
  steps,
  link,
}: {
  steps: readonly AgentIdentityVendorStep[];
  link: { label: string; href: string } | undefined;
}) {
  return (
    <>
      <List variant="numbered" className="crewlet-agent-identity-sheet__steps">
        {steps.map((s, i) => (
          <ListItem key={i}>
            {s.text}
            {s.copy ? (
              <>
                {' '}
                <Copyable variant="compact" value={s.copy.value} ariaLabel={`Copy the ${s.copy.label}`} />
              </>
            ) : null}
          </ListItem>
        ))}
      </List>
      {link ? (
        <span className="crewlet-agent-identity-sheet__link">
          <ButtonLink size="small" variant="secondary" href={link.href} external>
            {link.label}
          </ButtonLink>
        </span>
      ) : null}
    </>
  );
}

/** Whether a node draws anything: not null, undefined, a boolean or empty words. */
function shownNode(node: ReactNode): boolean {
  return node !== null && node !== undefined && typeof node !== 'boolean' && node !== '';
}

/** The words a node carries, from its strings and its elements' children, spaces collapsed. */
function plainText(node: ReactNode): string {
  const words = (n: ReactNode): string =>
    Children.toArray(n)
      .map((child) =>
        typeof child === 'string' || typeof child === 'number'
          ? String(child)
          : isValidElement<{ children?: ReactNode }>(child)
            ? words(child.props.children)
            : '',
      )
      .join('');
  return words(node).replace(/\s+/g, ' ').trim();
}

/**
 * A link to a vendor's page, in a new tab. While `held`, the same button
 * drawn held with that reason, since a link cannot be disabled.
 */
function VendorLink({
  href,
  held,
  children,
  ...aria
}: {
  href: string;
  held: string | undefined;
  children: ReactNode;
  'aria-label'?: string | undefined;
  'aria-describedby'?: string | undefined;
}) {
  return held === undefined ? (
    <ButtonLink size="small" variant="secondary" href={href} external {...aria}>
      {children}
    </ButtonLink>
  ) : (
    <Button
      size="small"
      variant="secondary"
      disabledReason={held}
      tooltip
      trailingIcon={<ExternalLinkGlyph size="sm" />}
      {...aria}
    >
      {children}
    </Button>
  );
}

/**
 * The checklist of entries: a row each, its name and ID first, its tag and
 * its link at the end, wrapping under the name on a phone. Entries that name a
 * group sit under its heading, as `ScopeList` draws them, in a labelled group.
 */
function Entries({
  entries,
  vendor,
  action,
  held,
}: {
  entries: readonly AgentIdentityEntry[];
  vendor: string;
  action: string;
  held: string | undefined;
}) {
  const base = useId();
  const Heading = headingTag(useHeadingLevel());
  // AN ENTRY'S INDEX IS ITS PLACE IN THE LIST GIVEN, so its ID's element id is unique across groups.
  const at = new Map(entries.map((e, i) => [e, i]));
  return (
    <div className="crewlet-agent-identity-sheet__entries">
      {groupInOrder(entries).map((run, r) => {
        // BY POSITION, NOT BY NAME: a group's name may hold spaces, and an id is one token.
        const groupId = run.name === undefined ? undefined : `${base}-group-${r}`;
        const rows = (
          <ul className="crewlet-agent-identity-sheet__entry-rows">
            {run.items.map((entry) => {
              const idId = `${base}-id-${at.get(entry)!}`;
              const chip = agentIdentityEntryChip(entry.state, vendor);
              return (
                <li key={entry.id} className="crewlet-agent-identity-sheet__entry" data-state={entry.state}>
                  <span className="crewlet-agent-identity-sheet__entry-words">
                    <Text className="crewlet-agent-identity-sheet__entry-name">{entry.name}</Text>
                    <Text id={idId} variant="caption" tone="tertiary" mono className="crewlet-agent-identity-sheet__entry-id">
                      {entry.id}
                    </Text>
                    {shownNode(entry.note) ? (
                      <Text variant="caption" tone="secondary">
                        {entry.note}
                      </Text>
                    ) : null}
                  </span>
                  {chip || (entry.state !== 'added' && entry.href) ? (
                    <span className="crewlet-agent-identity-sheet__entry-end">
                      {chip ? (
                        <Tag size="sm" variant={chip.tone}>
                          {chip.label}
                        </Tag>
                      ) : null}
                      {entry.state !== 'added' && entry.href ? (
                        <VendorLink
                          href={entry.href}
                          held={held}
                          aria-label={`${action}: ${entry.name}`}
                          aria-describedby={cx(idId, groupId)}
                        >
                          {action}
                        </VendorLink>
                      ) : null}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        );
        return groupId === undefined ? (
          <div key="" className="crewlet-agent-identity-sheet__entry-group">
            {rows}
          </div>
        ) : (
          <div
            key={run.name}
            role="group"
            aria-labelledby={groupId}
            className="crewlet-agent-identity-sheet__entry-group"
          >
            <Text as={Heading} id={groupId} variant="label" className="crewlet-agent-identity-sheet__entry-group-name">
              {run.name}
            </Text>
            {rows}
          </div>
        );
      })}
    </div>
  );
}
