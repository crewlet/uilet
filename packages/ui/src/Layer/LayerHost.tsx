import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { cx } from '../utils/cx.js';
import { useRegionCovered } from './stack.js';

/**
 * Where an overlay is drawn, when `document.body` is the wrong answer.
 *
 * A FULLSCREEN ELEMENT RENDERS ONLY ITS OWN SUBTREE. Everything in the
 * document outside it, `document.body` included, is not painted at all, so a
 * dialog, a menu or a toast portalled to the body while a builder canvas is
 * fullscreen is simply invisible: the reader presses a button and nothing
 * happens. The same is true of a browser print view and of any element drawn
 * in the top layer.
 *
 * So an overlay portals into the NEAREST HOST and falls back to the body, and
 * a surface that can go fullscreen wraps its content in one. The host does not
 * decide what paints on top; the layer stack does, from opening order.
 */
/**
 * What a host takes. `all` (the default) holds every overlay opened inside it, a
 * fullscreen surface's case. `anchored` holds only overlays placed against an anchor
 * (menus, popovers, tooltips); a dialog or a toast skips it for the next host or the body.
 */
export type LayerHostTakes = 'all' | 'anchored';

/** Where an overlay is drawn: `anchored` beside its trigger, `viewport` over the screen. */
export type LayerPlacement = 'anchored' | 'viewport';

/**
 * What a dialog or a sheet opened inside a host is modal to. `document` (the
 * default) is the whole page. `region` is the host's own box: see
 * `LayerHostProps.scope`.
 */
export type LayerHostScope = 'document' | 'region';

interface Host {
  node: HTMLElement | null;
  takes: LayerHostTakes;
  parent: Host | null;
  /** The region element of a `region` host, null for a `document` one. */
  region: HTMLElement | null;
}

const LayerContext = createContext<Host | null>(null);

interface LayerHostBase {
  children?: ReactNode;
  /** The portal target's class; on a `region` host, the region's. */
  className?: string | undefined;
  /** `all` (the default) or `anchored`: see `LayerHostTakes`. */
  takes?: LayerHostTakes | undefined;
}

export type LayerHostProps = LayerHostBase &
  (
    | { scope?: 'document' | undefined; label?: undefined }
    | {
        /**
         * `region`: a dialog or a sheet opened inside is modal to this region
         * alone, for a page that works beside a panel the reader keeps using
         * (an assistant's drawer). The region is a labelled landmark wrapping
         * the children; while a modal is open in it, the children are inert,
         * the modal traps Tab and answers Escape only from inside the region,
         * and it is not `aria-modal`, because the panel beside it is still
         * there to be used. Focus goes into the modal on open and back to its
         * opener on close, wherever that opener is. The region's
         * `--crewlet-layer-region-inset-end` keeps overlays clear of a panel
         * that lies over the region's end edge.
         *
         * For a region the application lays out itself: a split view, a
         * pane beside a panel. The page of an `AppShell` takes the shell's
         * `pageLabel` instead, which wraps the shell's content column rather
         * than the screen, so the screen stays the column's direct child.
         */
        scope: 'region';
        /** The region's name, read by a screen reader as the landmark's: "Page". REQUIRED. */
        label: string;
      }
  );

/**
 * Provides a portal target for every overlay rendered inside it.
 *
 * The target is a sibling AFTER the children, covering the host's own box, so
 * a surface placed against `getBoundingClientRect()` is placed against the
 * container rather than the window. It takes no pointer events itself, so the
 * content beneath stays live while nothing is open; each overlay inside takes
 * them back for its own panel.
 */
export function LayerHost({ children, className, takes = 'all', scope = 'document', label }: LayerHostProps) {
  const parent = useContext(LayerContext);
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [regionNode, setRegion] = useState<HTMLElement | null>(null);
  const region = scope === 'region' ? regionNode : null;
  const host = useMemo<Host>(() => ({ node, takes, parent, region }), [node, takes, parent, region]);
  const covered = useRegionCovered(region);
  if (scope !== 'region') {
    return (
      <LayerContext.Provider value={host}>
        {children}
        <div ref={setNode} className={cx('crewlet-layer-host', className)} data-takes={takes} />
      </LayerContext.Provider>
    );
  }
  return (
    <LayerContext.Provider value={host}>
      <div ref={setRegion} role="region" aria-label={label} className={cx('crewlet-layer-region', className)}>
        {/* THE CHILDREN BOX NOTHING (`display: contents`), so the region lays out as it did. */}
        <div className="crewlet-layer-region__content" inert={covered || undefined}>
          {children}
        </div>
        <div ref={setNode} className="crewlet-layer-host" data-takes={takes} data-scope="region" />
      </div>
    </LayerContext.Provider>
  );
}

/**
 * The region a dialog or a sheet rendered here is modal to: the nearest host
 * that takes all, when that host is a `region` one; null for the document.
 */
export function useLayerRegion(): HTMLElement | null {
  let host = useContext(LayerContext);
  while (host && host.takes !== 'all') host = host.parent;
  return host?.region ?? null;
}

/**
 * The element an overlay rendered here should portal into: for an `anchored` one
 * (the default) the nearest host, for a `viewport` one (a dialog, a sheet, a toast)
 * the nearest host that takes all, else the document body.
 *
 * `null` on the server; a host whose element is not yet measured gives the body.
 */
export function useLayerContainer(kind: LayerPlacement = 'anchored'): HTMLElement | null {
  let host = useContext(LayerContext);
  if (kind === 'viewport') while (host && host.takes !== 'all') host = host.parent;
  if (host?.node) return host.node;
  return typeof document === 'undefined' ? null : document.body;
}
