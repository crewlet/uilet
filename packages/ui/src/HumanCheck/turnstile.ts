/**
 * The Cloudflare Turnstile script, loaded once per page and only on demand.
 *
 * ONE LOADER FOR THE PAGE. Two checks on one screen, or a check that mounts,
 * unmounts and mounts again, share one script element and one promise: a second
 * copy of the script would define the API twice and leave widgets rendered by
 * the first copy unmanaged.
 *
 * A SCRIPT THAT FAILED IS REMOVED, ONE THAT IS SLOW IS KEPT. An `error` means
 * the script never ran, so the element goes and the next attempt asks the
 * network again. A timeout keeps it: an async script still runs when it
 * arrives late, so the next attempt waits on that same element instead of
 * loading a second copy.
 *
 * SAFE ON A SERVER. Nothing here runs at import time; the first call happens in
 * an effect, and a call without a document rejects instead of throwing.
 */

/** The explicit-render entry point, so the script never scans the page for widgets on its own. */
export const TURNSTILE_SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** Where the script and its frame come from, which is all a Content-Security-Policy needs to name. */
export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';

/** How long a load may take before the check reports it as failed. */
export const TURNSTILE_LOAD_TIMEOUT_MS = 20_000;

/** Why the script is not usable: it failed or timed out, the page's policy refused it, or it defined no API. */
export type TurnstileLoadFailure = 'load-failed' | 'script-blocked';

/** A failed load, with the code `HumanCheck` hands to `onError`. */
export class TurnstileLoadError extends Error {
  readonly code: TurnstileLoadFailure;

  constructor(code: TurnstileLoadFailure, message: string) {
    super(message);
    this.name = 'TurnstileLoadError';
    this.code = code;
  }
}

/** The subset of the render options this package passes. */
export interface TurnstileRenderOptions {
  sitekey: string;
  action?: string | undefined;
  theme?: 'light' | 'dark' | 'auto' | undefined;
  size?: 'normal' | 'compact' | 'flexible' | undefined;
  retry?: 'auto' | 'never' | undefined;
  'refresh-expired'?: 'auto' | 'manual' | 'never' | undefined;
  'response-field'?: boolean | undefined;
  callback?: ((token: string) => void) | undefined;
  'expired-callback'?: (() => void) | undefined;
  'timeout-callback'?: (() => void) | undefined;
  'error-callback'?: ((code: string) => boolean | void) | undefined;
}

/** The subset of the Turnstile API this package calls. */
export interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileRenderOptions): string | null | undefined;
  reset(widgetId?: string): void;
  remove(widgetId?: string): void;
}

/** The page's Turnstile API, read without declaring it on every consumer's `Window`. */
function readyApi(): TurnstileApi | undefined {
  if (typeof window === 'undefined') return undefined;
  const api = (window as Window & { turnstile?: Partial<TurnstileApi> }).turnstile;
  return api && typeof api.render === 'function' ? (api as TurnstileApi) : undefined;
}

/** Marks the element this loader inserted, so it can tell its own from a consumer's. */
const OWN = 'data-crewlet-human-check';

let pending: Promise<TurnstileApi> | null = null;
/** Scripts that once timed out, so a consumer's stuck tag is not waited on again. */
let timedOut = new WeakSet<HTMLScriptElement>();

function isTurnstileScript(script: HTMLScriptElement): boolean {
  return script.src.startsWith(`${TURNSTILE_ORIGIN}/turnstile/v0/api.js`);
}

/** The script to wait on: this loader's own, else a consumer's that has not timed out before. */
function scriptToWaitOn(): HTMLScriptElement | null {
  const scripts = Array.from(document.getElementsByTagName('script')).filter(isTurnstileScript);
  return scripts.find((script) => script.hasAttribute(OWN)) ?? scripts.find((script) => !timedOut.has(script)) ?? null;
}

/** Inserts this loader's script, or throws when the page's policy refuses the URL (Trusted Types). */
function insertScript(): HTMLScriptElement {
  const script = document.createElement('script');
  script.setAttribute(OWN, '');
  script.async = true;
  try {
    script.src = TURNSTILE_SCRIPT_URL;
  } catch (error) {
    throw new TurnstileLoadError(
      'script-blocked',
      `The page's Trusted Types policy refused the human check script (${error instanceof Error ? error.message : String(error)}).`,
    );
  }
  // A late failure, after a timeout stopped listening, still frees the next attempt.
  script.addEventListener('error', () => script.remove(), { once: true });
  document.head.appendChild(script);
  return script;
}

/**
 * Resolves with the Turnstile API, inserting its script the first time.
 * Rejects with a `TurnstileLoadError` when there is no document, when the
 * script fails, times out, is refused by the page's policy, or loads
 * without defining the API.
 */
export function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new TurnstileLoadError('load-failed', 'The human check needs a browser document.'));
  }
  const ready = readyApi();
  if (ready) return Promise.resolve(ready);
  if (pending) return pending;

  const attempt = new Promise<TurnstileApi>((resolve, reject) => {
    let script: HTMLScriptElement;
    try {
      script = scriptToWaitOn() ?? insertScript();
    } catch (error) {
      reject(error);
      return;
    }

    const settle = (outcome: () => void) => {
      clearTimeout(timer);
      script.removeEventListener('load', loaded);
      script.removeEventListener('error', failed);
      outcome();
    };
    function loaded() {
      const api = readyApi();
      if (api) {
        settle(() => resolve(api));
        return;
      }
      settle(() => {
        // It ran and defined nothing; a fresh copy is the only thing left to try.
        if (script.hasAttribute(OWN)) script.remove();
        reject(new TurnstileLoadError('load-failed', 'The human check script loaded but did not define its API.'));
      });
    }
    function failed() {
      settle(() => {
        if (script.hasAttribute(OWN)) script.remove();
        reject(new TurnstileLoadError('load-failed', 'The human check script could not be loaded.'));
      });
    }

    const timer = setTimeout(() => {
      settle(() => {
        timedOut.add(script);
        reject(new TurnstileLoadError('load-failed', 'The human check script took too long to load.'));
      });
    }, TURNSTILE_LOAD_TIMEOUT_MS);
    script.addEventListener('load', loaded);
    script.addEventListener('error', failed);
  });

  pending = attempt;
  attempt.catch(() => {
    if (pending === attempt) pending = null;
  });
  return attempt;
}

/** Forgets the shared load. For test suites only. */
export function resetTurnstileLoaderForTests(): void {
  pending = null;
  timedOut = new WeakSet();
}
