/** Words only a screen reader hears ([VisuallyHidden]), which a title shows nobody. */
const HEARD_ONLY = '.crewlet-visually-hidden';

/** The element's text as a reader sees it: less any words only a screen reader hears. */
function shownText(element: HTMLElement): string {
  if (element.querySelector(HEARD_ONLY) === null) return element.textContent ?? '';
  let text = '';
  const walk = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (!node.parentElement?.closest(HEARD_ONLY)) text += node.textContent ?? '';
  }
  return text;
}

/**
 * Puts the element's whole words on its title while they are cut, and takes
 * the title off while they fit. One line is cut across (`inline`), a clamp
 * down (`block`). The words are read from the element itself, so a run of
 * marked-up text (a mono id inside the line) reads as it is shown, with its
 * white space collapsed as the line collapses it. Words only a screen reader
 * hears are left out, so a loading tab's cut title shows without ", loading".
 *
 * MEASURED WHEN THE POINTER ARRIVES, the only moment a title is read, so it
 * never goes stale after a resize or a new value, and a table of a thousand
 * cut cells costs nothing until one is hovered. One helper for every element
 * the kit cuts with an ellipsis (`Text`, the table cells, a grid's heads), so
 * no cut is drawn without its words on hover.
 */
export function titleIfCut(element: HTMLElement, axis: 'inline' | 'block' = 'inline'): void {
  const cut =
    axis === 'inline' ? element.scrollWidth > element.clientWidth : element.scrollHeight > element.clientHeight;
  const words = shownText(element).replace(/\s+/g, ' ').trim();
  if (cut && words !== '') element.setAttribute('title', words);
  else element.removeAttribute('title');
}

/** `onMouseEnter` for a one-line cut: see [titleIfCut]. */
export const titleWhenCut = (event: { currentTarget: HTMLElement }): void => titleIfCut(event.currentTarget, 'inline');
