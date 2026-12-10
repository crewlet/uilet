import type { CSSProperties } from 'react';
import { DEFAULT_THEME_ID, isThemeId, themes, type ThemeId, type ThemeName } from '@crewlethq/tokens';

/**
 * One palette, scoped to ONE element, for a story that draws both modes side
 * by side.
 *
 * WHY A DATA-THEME ON A PANEL IS NOT ENOUGH. @crewlethq/tokens/css/themes
 * paints on the root element and nowhere else: its three blocks are `:root`,
 * a media-queried `:root:not([data-theme="dark"])` and
 * `:root[data-theme="light"]`, so a `data-theme` attribute on a div selects
 * nothing, and the div paints whatever the root is painting. The four stories
 * that compare the two palettes put one there, and drew the root's palette
 * twice, under a "Light" heading and a "Dark" one.
 *
 * What this returns is the palette's own declarations as the element's inline
 * custom properties, and the palette's `color-scheme`. Every descendant
 * reading one of them gets this palette's value whatever the root has, which
 * is what a theme block does for the whole document. The var() aliases
 * tokens.css declares on the root (the code host's family among them) keep the
 * root's palette inside a panel.
 *
 * WHICH THEME. `palette` is the named theme (`data-palette`), and by default
 * the one the root paints, which the Theme toolbar sets: a panel draws the
 * toolbar's theme in the mode it names. The default theme's declarations are
 * read from the typed export (the tokens suite holds that export to
 * themes.css, value for value); a named theme's from its own sheet, which
 * only the stylesheets carry (see `namedPaletteScope`).
 */
export function themeScope(theme: ThemeName, palette: ThemeId = rootPalette()): CSSProperties {
  if (palette !== DEFAULT_THEME_ID) {
    return { colorScheme: theme, ...namedPaletteScope(loadedPaletteRules(), palette, theme) } as CSSProperties;
  }
  const scope: Record<string, string> = { colorScheme: theme };
  const kebab = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  const walk = (name: string, node: unknown): void => {
    if (typeof node === 'string') {
      scope[name] = node;
      return;
    }
    if (node === null || typeof node !== 'object') return;
    for (const [key, child] of Object.entries(node)) walk(`${name}-${kebab(key)}`, child);
  };
  walk('--color', themes[theme].color);
  walk('--shadow', themes[theme].shadow);
  return scope as CSSProperties;
}

/** A style rule as the CSSOM gives it: its selector, and the properties it declares. */
export interface PaletteRule {
  readonly selectorText: string;
  readonly style: Iterable<string> & { getPropertyValue(name: string): string };
}

/** The selector a named theme's block for one mode is written under, as the tokens build writes it. */
export function paletteSelector(palette: ThemeId, theme: ThemeName): string {
  const dark = `:root[data-palette="${palette}"]`;
  return theme === 'dark' ? dark : `${dark}[data-theme="light"]`;
}

/**
 * A named theme's custom properties in one mode, from top-level style rules:
 * its dark block, and for light its light block over that, which is what the
 * cascade does on a root carrying both attributes. A theme no rule paints
 * throws, since a panel would otherwise draw the root's theme under the
 * other's name.
 */
export function namedPaletteScope(rules: Iterable<PaletteRule>, palette: ThemeId, theme: ThemeName): Record<string, string> {
  const dark = paletteSelector(palette, 'dark');
  const light = paletteSelector(palette, 'light');
  const base: Record<string, string> = {};
  const over: Record<string, string> = {};
  for (const rule of rules) {
    const into = rule.selectorText === dark ? base : theme === 'light' && rule.selectorText === light ? over : null;
    if (into === null) continue;
    for (const name of rule.style) if (name.startsWith('--')) into[name] = rule.style.getPropertyValue(name).trim();
  }
  const scope = { ...base, ...over };
  if (Object.keys(scope).length === 0) throw new Error(`No loaded stylesheet paints data-palette="${palette}"`);
  return scope;
}

/** The theme the root paints: its data-palette, or the default without one (or with a value no build ships). */
function rootPalette(): ThemeId {
  const palette = document.documentElement.getAttribute('data-palette');
  return isThemeId(palette) ? palette : DEFAULT_THEME_ID;
}

const PALETTE_RULE = ':root[data-palette=';
// Each sheet's palette rules, read once: a sheet's rules do not change, and a
// sheet the dev server replaces is a new object.
const paletteRules = new WeakMap<CSSStyleSheet, CSSStyleRule[]>();

/** The top-level named-theme rules of every sheet the preview loaded. */
function loadedPaletteRules(): CSSStyleRule[] {
  const found: CSSStyleRule[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    // A sheet from another origin refuses to be read and carries no theme of
    // the kit's; the preview loads none, but an extension may add one.
    if (sheet.href !== null && new URL(sheet.href).origin !== window.location.origin) continue;
    let rules = paletteRules.get(sheet);
    if (rules === undefined) {
      rules = Array.from(sheet.cssRules).filter(
        (rule): rule is CSSStyleRule => rule instanceof CSSStyleRule && rule.selectorText.startsWith(PALETTE_RULE),
      );
      paletteRules.set(sheet, rules);
    }
    found.push(...rules);
  }
  return found;
}
