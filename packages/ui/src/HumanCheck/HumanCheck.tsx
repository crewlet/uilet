import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
  type HTMLAttributes,
} from 'react';
import { Button } from '../Button/index.js';
import { Callout } from '../Callout/index.js';
import { useSystemTheme, type ResolvedTheme } from '../ThemeSwitcher/preferences.js';
import { cx } from '../utils/cx.js';
import { TURNSTILE_ORIGIN, TurnstileLoadError, loadTurnstile, type TurnstileApi } from './turnstile.js';

/** The widget's footprint: `flexible` fills its line (at least 300px), `compact` fits a narrow column. */
export type HumanCheckSize = 'normal' | 'compact' | 'flexible';

/** The code `onError` receives when the provider's script could not be loaded at all. */
export const HUMAN_CHECK_LOAD_FAILED = 'load-failed';

/** The code `onError` receives when the page's Trusted Types policy refused the provider's script. */
export const HUMAN_CHECK_SCRIPT_BLOCKED = 'script-blocked';

/** The origins a Content-Security-Policy must allow in `script-src` and `frame-src` for the check to load. */
export const HUMAN_CHECK_CSP_ORIGINS: readonly string[] = [TURNSTILE_ORIGIN];

/** The code `onError` receives when the script loaded but refused to draw the widget (a malformed site key). */
export const HUMAN_CHECK_RENDER_FAILED = 'render-failed';

export interface HumanCheckLabels {
  /** The group's name for assistive technology. */
  name: string;
  /** Said when the provider's script did not load. */
  loadFailed: string;
  /** Said when the provider reports an error, a failed challenge included. */
  failed: string;
  /** The retry button. */
  retry: string;
}

export const HUMAN_CHECK_LABELS: HumanCheckLabels = {
  name: 'Human check',
  loadFailed: 'The human check could not load. Check your connection, then try again.',
  failed: 'The human check did not complete. Try again.',
  retry: 'Try again',
};

export interface HumanCheckHandle {
  /** Starts a fresh check and forgets the last token. Call it after every submit: a token is good for one request. */
  reset(): void;
}

export interface HumanCheckProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onError' | 'children'> {
  /** The public site key the provider issued for this site. */
  siteKey: string;
  /** Names the form (`login`, `signup`), so the server can refuse a token solved on another one. */
  action?: string | undefined;
  /** A token is ready. It is good for one request and expires after a few minutes. */
  onToken: (token: string) => void;
  /** The last token expired or was dropped. The widget asks for a new one on its own. */
  onExpire?: (() => void) | undefined;
  /** The check failed; `code` is the provider's error code, `load-failed`, `script-blocked` or `render-failed`. */
  onError?: ((code: string) => void) | undefined;
  /** Follows the kit's theme on the root element when left out. */
  theme?: ResolvedTheme | undefined;
  size?: HumanCheckSize | undefined;
  labels?: Partial<HumanCheckLabels> | undefined;
}

/** What went wrong, and for which render of the widget: a new site key or a retry starts clean. */
interface Problem {
  kind: 'load' | 'provider';
  render: string;
}

const THEME_ATTRIBUTE = 'data-theme';

function rootTheme(): ResolvedTheme | null {
  if (typeof document === 'undefined') return null;
  const value = document.documentElement.getAttribute(THEME_ATTRIBUTE);
  return value === 'light' || value === 'dark' ? value : null;
}

function subscribeToRootTheme(notify: () => void): () => void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: [THEME_ATTRIBUTE] });
  return () => observer.disconnect();
}

/** The palette the kit paints: the root's explicit theme, else the system's. */
function useKitTheme(): ResolvedTheme {
  const chosen = useSyncExternalStore(subscribeToRootTheme, rootTheme, () => null);
  const system = useSystemTheme();
  return chosen ?? system;
}

/**
 * Asks the provider whether the reader is a person, and hands the form a token
 * to send with its request.
 *
 * THE PROVIDER IS CLOUDFLARE TURNSTILE, and nothing in the props names it, so
 * the form a consumer writes does not change if the provider does. Its script
 * is the one third-party request this package makes, and only while a check
 * is on the screen: see "Human check" in the README for the
 * Content-Security-Policy it needs.
 *
 * A TOKEN IS SINGLE USE. Call `reset()` through the ref after every submit,
 * successful or not, and hold the submit until `onToken` has fired again.
 *
 * A FAILURE IS SAID, NOT ONLY DRAWN. The problem appears in a status region
 * that was already on the page, so a screen reader announces it, with a
 * button that starts the check again. Focus never moves on its own.
 */
export const HumanCheck = forwardRef<HumanCheckHandle, HumanCheckProps>(function HumanCheck(
  { siteKey, action, onToken, onExpire, onError, theme, size = 'flexible', labels, className, ...rest },
  ref,
) {
  const words = { ...HUMAN_CHECK_LABELS, ...labels };
  const kitTheme = useKitTheme();
  const painted = theme ?? kitTheme;
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: TurnstileApi; id: string } | null>(null);
  const holdsToken = useRef(false);
  // No widget stands after a failure, so a retry has to load and draw one again.
  const needsRender = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState<Problem | null>(null);
  const render = [siteKey, action ?? '', painted, size, attempt].join('\u0000');
  const failed = problem?.render === render ? problem.kind : null;

  // The latest callbacks, read at call time, so a new closure never re-renders the widget.
  const handlers = useRef({ onToken, onExpire, onError });
  useEffect(() => {
    handlers.current = { onToken, onExpire, onError };
  });

  const dropToken = useCallback(() => {
    if (!holdsToken.current) return;
    holdsToken.current = false;
    handlers.current.onExpire?.();
  }, []);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let cancelled = false;

    loadTurnstile().then(
      (api) => {
        if (cancelled) return;
        let id: string | null | undefined;
        try {
          id = api.render(element, {
            sitekey: siteKey,
            action,
            theme: painted,
            size,
            retry: 'never',
            'refresh-expired': 'auto',
            'response-field': false,
            callback: (token) => {
              holdsToken.current = true;
              setProblem(null);
              handlers.current.onToken(token);
            },
            'expired-callback': dropToken,
            'timeout-callback': dropToken,
            'error-callback': (code) => {
              dropToken();
              setProblem({ kind: 'provider', render });
              handlers.current.onError?.(String(code));
              return true;
            },
          });
        } catch (error) {
          console.error('[crewlet] HumanCheck: the provider refused to render the widget.', error);
        }
        if (!id) {
          needsRender.current = true;
          setProblem({ kind: 'provider', render });
          handlers.current.onError?.(HUMAN_CHECK_RENDER_FAILED);
          return;
        }
        needsRender.current = false;
        widget.current = { api, id };
      },
      (error: unknown) => {
        if (cancelled) return;
        needsRender.current = true;
        setProblem({ kind: 'load', render });
        handlers.current.onError?.(error instanceof TurnstileLoadError ? error.code : HUMAN_CHECK_LOAD_FAILED);
      },
    );

    return () => {
      cancelled = true;
      const rendered = widget.current;
      widget.current = null;
      if (rendered) rendered.api.remove(rendered.id);
      dropToken();
    };
  }, [siteKey, action, painted, size, render, dropToken]);

  const reset = useCallback(() => {
    dropToken();
    setProblem(null);
    const rendered = widget.current;
    if (rendered) rendered.api.reset(rendered.id);
    else if (needsRender.current) setAttempt((n) => n + 1);
  }, [dropToken]);

  useImperativeHandle(ref, () => ({ reset }), [reset]);

  return (
    <div
      role="group"
      aria-label={words.name}
      className={cx('crewlet-human-check', `crewlet-human-check--${size}`, className)}
      {...rest}
    >
      <div ref={container} className="crewlet-human-check__widget" hidden={failed === 'load'} />
      <div role="status" className="crewlet-human-check__status">
        {failed ? (
          <Callout
            variant="danger"
            action={
              <Button size="small" variant="outline" onClick={reset}>
                {words.retry}
              </Button>
            }
          >
            {failed === 'load' ? words.loadFailed : words.failed}
          </Callout>
        ) : null}
      </div>
    </div>
  );
});
