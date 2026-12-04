/**
 * The Cloudflare Turnstile script, loaded once per page and only on demand.
 *
 * ONE LOADER FOR THE PAGE. Two checks on one screen, or a check that mounts,
 * unmounts and mounts again, share one script element and one promise: a second
 * copy of the script would define the API twice and leave widgets rendered by
 * the first copy unmanaged.
 *
 * A FAILED LOAD IS FORGOTTEN. The element is removed and the promise dropped,
 * so the next attempt (the reader pressing "Try again") asks the network again
 * instead of replaying the same rejection.
 *
 * SAFE ON A SERVER. Nothing here runs at import time; the first call happens in
 * an effect, and a call without a document rejects instead of throwing.
 */

/** The explicit-render entry point, so the script never scans the page for widgets on its own. */
export const TURNSTILE_SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** Where the script comes from, which is all a Content-Security-Policy needs to name. */
export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';

/** How long a load may take before the check reports it as failed. */
export const TURNSTILE_LOAD_TIMEOUT_MS = 20_000;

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

/** The subset of `window.turnstile` this package calls. */
export interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileRenderOptions): string | null | undefined;
  reset(widgetId?: string): void;
  remove(widgetId?: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi | undefined;
  }
}

/** Marks the element this loader inserted, so it can tell its own from a consumer's. */
const OWN = 'data-crewlet-human-check';

let pending: Promise<TurnstileApi> | null = null;

function readyApi(): TurnstileApi | undefined {
  const api = typeof window === 'undefined' ? undefined : window.turnstile;
  return api && typeof api.render === 'function' ? api : undefined;
}

/** A Turnstile script already on the page, whoever put it there. */
function existingScript(): HTMLScriptElement | null {
  for (const script of Array.from(document.getElementsByTagName('script'))) {
    if (script.src.startsWith(`${TURNSTILE_ORIGIN}/turnstile/v0/api.js`)) return script;
  }
  return null;
}

/**
 * Resolves with the Turnstile API, inserting its script the first time.
 * Rejects when there is no document, when the script fails or times out, and
 * when it loads without defining the API.
 */
export function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('The human check needs a browser document.'));
  }
  const ready = readyApi();
  if (ready) return Promise.resolve(ready);
  if (pending) return pending;

  const attempt = new Promise<TurnstileApi>((resolve, reject) => {
    const found = existingScript();
    const script = found ?? document.createElement('script');

    const settle = (outcome: () => void) => {
      clearTimeout(timer);
      script.removeEventListener('load', loaded);
      script.removeEventListener('error', failed);
      outcome();
    };
    const fail = (message: string) =>
      settle(() => {
        if (script.hasAttribute(OWN)) script.remove();
        reject(new Error(message));
      });
    function loaded() {
      const api = readyApi();
      if (api) settle(() => resolve(api));
      else fail('The human check script loaded but did not define its API.');
    }
    function failed() {
      fail('The human check script could not be loaded.');
    }

    const timer = setTimeout(() => fail('The human check script took too long to load.'), TURNSTILE_LOAD_TIMEOUT_MS);
    script.addEventListener('load', loaded);
    script.addEventListener('error', failed);
    if (!found) {
      script.src = TURNSTILE_SCRIPT_URL;
      script.async = true;
      script.setAttribute(OWN, '');
      document.head.appendChild(script);
    }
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
}
