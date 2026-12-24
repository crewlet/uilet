import { Fragment, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../utils/cx.js';

/** One marked stretch of a text, as `[start, end)` offsets into it. */
export type HighlightRange = readonly [start: number, end: number];

/**
 * The words of a query a reader typed, as the terms a match is made of:
 * folded to lower case, each one once, the longest first, and none shorter than
 * two characters.
 *
 * A ONE LETTER TERM MARKS NOTHING. "a plan for q3" would otherwise mark every
 * `a` in a snippet, and a page of yellow is a page with nothing marked.
 *
 * THE LONGEST FIRST, so where two terms start at the same place the mark covers
 * the longer one: "settle" and "settlement" in one query mark "settlement"
 * whole rather than its first six letters.
 */
export function highlightTerms(query: string): string[] {
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => [...word].length >= 2);
  return [...new Set(words)].sort((a, b) => b.length - a.length || a.localeCompare(b));
}

const escape = (term: string) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * A letter of a script written without spaces between its words, or, as Korean
 * is, with a word's particles joined to it. The kana's length and voicing marks
 * are letters of no script, so they are named.
 */
const UNSPACED =
  '[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}' +
  '\\p{Script=Thai}\\p{Script=Lao}\\p{Script=Khmer}\\p{Script=Myanmar}ーｰﾞﾟ]';
/**
 * A letter or digit of any other script, which a word is a run of. A superscript, a subscript or a
 * fraction is neither: "deploy¹" is the word "deploy" with a note's mark behind it.
 */
const SPACED = `(?!${UNSPACED})[\\p{L}\\p{Nd}]`;

/**
 * A word starts where no letter stands before it. An accent written after its letter goes with it,
 * and the same kind of mark ends an emoji, which no word goes on from.
 *
 * THE TWO EDGES ARE PATTERNS OF THEIR OWN, built once and asked about one place. Written into each
 * term's pattern they took a tenth of a second to build for 64 terms: a pattern that ignores case
 * works out the other case of every letter there is, for each of them.
 */
const STARTS = new RegExp(`(?<!${SPACED}\\p{M}*)`, 'uy');
/** A word ends where neither an accent on its last letter nor another letter follows. */
const ENDS = new RegExp(`(?!\\p{M}|${SPACED})`, 'uy');

const isEdge = (edge: RegExp, text: string, at: number) => {
  edge.lastIndex = at;
  return edge.test(text);
};

const opensUnspaced = new RegExp(`^${UNSPACED}`, 'u');
const closesUnspaced = new RegExp(`${UNSPACED}\\p{M}*$`, 'u');

/**
 * Every place one term stands in `text`: anywhere beside an unspaced script, else at the edge of a
 * word. In any case: one Unicode pattern over the original string, never a lower-cased copy.
 */
function places(text: string, term: string, whole: boolean): HighlightRange[] {
  const startsAnywhere = opensUnspaced.test(term);
  const endsAnywhere = !whole || closesUnspaced.test(term);
  const found: HighlightRange[] = [];
  // A LOOKAHEAD, so the next place is looked for from the next character and not from this one's
  // end: "go-go" stands in "ago-go-go", across the end of the one that is no word's start.
  for (const match of text.matchAll(new RegExp(`(?=(${escape(term)}))`, 'giu'))) {
    const start = match.index;
    const end = start + (match[1] ?? '').length;
    if ((startsAnywhere || isEdge(STARTS, text, start)) && (endsAnywhere || isEdge(ENDS, text, end))) {
      found.push([start, end]);
    }
  }
  return found;
}

/**
 * Where `terms` start a word of `text`, as ranges in reading order. Terms that meet or overlap
 * there are one range, so where two start at the same place it covers the longer.
 *
 * A TERM MATCHES THE START OF A WORD, never its middle: "cent" marks "cents"
 * and "centre" but not "percent", because a search engine matches words, and a
 * mark inside a word points at a match the engine never made.
 *
 * WHOLE, IT MATCHES THE WORD ALONE: "go" marks "go" and not the start of
 * "Google". For a search that says which words it matched, as the text writes
 * them, where the start of a longer one is a match it never made either.
 *
 * IN A SCRIPT WRITTEN WITHOUT SPACES IT MATCHES ANYWHERE, in both: Chinese or
 * Thai text says nowhere that a word starts.
 *
 * THE OFFSETS ARE THE TEXT'S OWN, because lower-casing can change a string's
 * length ("İ" becomes two code units) and every offset after it would point one
 * character off.
 */
export function highlightRanges(text: string, terms: readonly string[], whole = false): HighlightRange[] {
  const wanted = [...new Set(terms.map((term) => term.trim()).filter((term) => term !== ''))];
  if (text === '' || wanted.length === 0) return [];
  // Most pieces of a page hold none of them, which one pass says.
  if (!new RegExp(wanted.map(escape).join('|'), 'iu').test(text)) return [];
  const ranges: HighlightRange[] = [];
  const found = wanted.flatMap((term) => places(text, term, whole));
  for (const [start, end] of found.sort(([a], [b]) => a - b)) {
    const last = ranges[ranges.length - 1];
    if (last && start <= last[1]) ranges[ranges.length - 1] = [last[0], Math.max(last[1], end)];
    else ranges.push([start, end]);
  }
  return ranges;
}

export interface HighlightProps extends HTMLAttributes<HTMLSpanElement> {
  /** The text to draw. */
  text: string;
  /** What to mark: `highlightTerms(query)`, or, with `whole`, the words the search says it matched. */
  terms: readonly string[];
  /**
   * Marks a term only where it is a whole word, never the start of a longer one: for terms that are
   * words of the text as the search found them, rather than what was typed.
   */
  whole?: boolean;
}

/**
 * A line of text with the words a search matched marked in it: a result's
 * title, its snippet, a passage of a page opened from a search.
 *
 * A `mark` ELEMENT, because a match is part of what the text says to a reader
 * who came looking for it, and the element is what tells assistive technology
 * so. The ink stays the text's own and the mark is a ground behind it, so a
 * marked word reads at the same contrast as the words beside it.
 */
export function Highlight({ text, terms, whole = false, className, ...rest }: HighlightProps) {
  const ranges = highlightRanges(text, terms, whole);
  const parts: ReactNode[] = [];
  let at = 0;
  ranges.forEach(([start, end], index) => {
    if (start > at) parts.push(<Fragment key={`t${index}`}>{text.slice(at, start)}</Fragment>);
    parts.push(
      <mark key={`m${index}`} className="crewlet-highlight__match">
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  });
  if (at < text.length) parts.push(<Fragment key="tail">{text.slice(at)}</Fragment>);
  return (
    <span {...rest} className={cx('crewlet-highlight', className)}>
      {parts}
    </span>
  );
}
