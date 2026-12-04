/**
 * The human check: one shared script per page, a widget rendered explicitly
 * and removed on unmount, a token handed over and dropped again, and a failure
 * that is announced with a way to try again.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { createRef } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { HUMAN_CHECK_LOAD_FAILED, HUMAN_CHECK_RENDER_FAILED, HumanCheck, type HumanCheckHandle } from './index.js';
import {
  TURNSTILE_LOAD_TIMEOUT_MS,
  TURNSTILE_SCRIPT_URL,
  loadTurnstile,
  resetTurnstileLoaderForTests,
  type TurnstileApi,
  type TurnstileRenderOptions,
} from './turnstile.js';

interface Rendered {
  container: HTMLElement;
  options: TurnstileRenderOptions;
}

function fakeTurnstile() {
  const widgets = new Map<string, Rendered>();
  let next = 0;
  const api = {
    render: vi.fn((container: HTMLElement, options: TurnstileRenderOptions) => {
      next += 1;
      const id = `widget-${next}`;
      widgets.set(id, { container, options });
      return id;
    }),
    reset: vi.fn(),
    remove: vi.fn((id?: string) => {
      if (id) widgets.delete(id);
    }),
  } satisfies TurnstileApi;
  const last = (): Rendered => {
    const all = [...widgets.values()];
    const found = all[all.length - 1];
    if (!found) throw new Error('no widget is rendered');
    return found;
  };
  return { api, widgets, last };
}

function scripts(): HTMLScriptElement[] {
  return Array.from(document.querySelectorAll<HTMLScriptElement>('script')).filter((script) =>
    script.src.startsWith('https://challenges.cloudflare.com/'),
  );
}

function onlyScript(): HTMLScriptElement {
  const [script, ...more] = scripts();
  if (!script || more.length > 0) throw new Error(`expected one Turnstile script, found ${scripts().length}`);
  return script;
}

function reset() {
  cleanup();
  delete window.turnstile;
  for (const script of scripts()) script.remove();
  document.documentElement.removeAttribute('data-theme');
  resetTurnstileLoaderForTests();
}

beforeEach(reset);
afterEach(() => {
  vi.useRealTimers();
  reset();
});

describe('loadTurnstile', () => {
  test('inserts the explicit-render script once and shares the load', async () => {
    const { api } = fakeTurnstile();
    const first = loadTurnstile();
    const second = loadTurnstile();
    const script = onlyScript();
    expect(script.src).toBe(TURNSTILE_SCRIPT_URL);
    expect(script.async).toBe(true);
    window.turnstile = api;
    script.dispatchEvent(new Event('load'));
    await expect(first).resolves.toBe(api);
    await expect(second).resolves.toBe(api);
    await expect(loadTurnstile()).resolves.toBe(api);
    expect(scripts()).toHaveLength(1);
  });

  test('uses an API already on the page without inserting anything', async () => {
    const { api } = fakeTurnstile();
    window.turnstile = api;
    await expect(loadTurnstile()).resolves.toBe(api);
    expect(scripts()).toHaveLength(0);
  });

  test('a failed load removes its script, and the next call asks the network again', async () => {
    const failed = loadTurnstile();
    onlyScript().dispatchEvent(new Event('error'));
    await expect(failed).rejects.toThrow('could not be loaded');
    expect(scripts()).toHaveLength(0);

    const { api } = fakeTurnstile();
    const again = loadTurnstile();
    window.turnstile = api;
    onlyScript().dispatchEvent(new Event('load'));
    await expect(again).resolves.toBe(api);
  });

  test('a script that loads without defining the API is a failure', async () => {
    const load = loadTurnstile();
    onlyScript().dispatchEvent(new Event('load'));
    await expect(load).rejects.toThrow('did not define its API');
    expect(scripts()).toHaveLength(0);
  });

  test('a load that never finishes fails after the timeout', async () => {
    vi.useFakeTimers();
    const load = loadTurnstile();
    const outcome = expect(load).rejects.toThrow('took too long');
    vi.advanceTimersByTime(TURNSTILE_LOAD_TIMEOUT_MS);
    await outcome;
    expect(scripts()).toHaveLength(0);
  });

  test("waits on a consumer's own script and never removes it", async () => {
    const own = document.createElement('script');
    own.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    document.head.appendChild(own);
    const failed = loadTurnstile();
    expect(onlyScript()).toBe(own);
    own.dispatchEvent(new Event('error'));
    await expect(failed).rejects.toThrow();
    expect(own.isConnected).toBe(true);
  });
});

describe('HumanCheck', () => {
  test('renders nothing that loads on the server', () => {
    const html = renderToString(<HumanCheck siteKey="key" onToken={() => {}} />);
    expect(html).toContain('crewlet-human-check');
    expect(html).not.toContain('<script');
    expect(scripts()).toHaveLength(0);
  });

  test('renders the widget explicitly with the site key, action, theme and size', async () => {
    const { api, last } = fakeTurnstile();
    window.turnstile = api;
    render(<HumanCheck siteKey="site-key" action="login" size="compact" onToken={() => {}} />);
    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(1));
    const { container, options } = last();
    expect(container.classList.contains('crewlet-human-check__widget')).toBe(true);
    expect(options).toMatchObject({
      sitekey: 'site-key',
      action: 'login',
      size: 'compact',
      theme: 'dark',
      retry: 'never',
      'response-field': false,
    });
    expect(screen.getByRole('group', { name: 'Human check' })).toBeTruthy();
  });

  test('loads the script itself when the page has none, and renders once it arrives', async () => {
    const { api } = fakeTurnstile();
    render(<HumanCheck siteKey="site-key" onToken={() => {}} />);
    const script = onlyScript();
    window.turnstile = api;
    act(() => {
      script.dispatchEvent(new Event('load'));
    });
    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(1));
  });

  test('hands over each token and says when it expires', async () => {
    const { api, last } = fakeTurnstile();
    window.turnstile = api;
    const onToken = vi.fn();
    const onExpire = vi.fn();
    render(<HumanCheck siteKey="key" onToken={onToken} onExpire={onExpire} />);
    await waitFor(() => expect(api.render).toHaveBeenCalled());

    act(() => last().options['expired-callback']?.());
    expect(onExpire).not.toHaveBeenCalled();

    act(() => last().options.callback?.('token-1'));
    expect(onToken).toHaveBeenCalledWith('token-1');
    act(() => last().options['expired-callback']?.());
    expect(onExpire).toHaveBeenCalledTimes(1);

    act(() => last().options.callback?.('token-2'));
    act(() => last().options['timeout-callback']?.());
    expect(onExpire).toHaveBeenCalledTimes(2);
  });

  test('reset() starts a fresh check and drops the token it held', async () => {
    const { api, last } = fakeTurnstile();
    window.turnstile = api;
    const handle = createRef<HumanCheckHandle>();
    const onExpire = vi.fn();
    render(<HumanCheck ref={handle} siteKey="key" onToken={() => {}} onExpire={onExpire} />);
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    act(() => last().options.callback?.('token'));

    act(() => handle.current?.reset());
    expect(api.reset).toHaveBeenCalledWith('widget-1');
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  test('a provider error is announced with a retry, which resets the widget', async () => {
    const { api, last } = fakeTurnstile();
    window.turnstile = api;
    const onError = vi.fn();
    render(<HumanCheck siteKey="key" onToken={() => {}} onError={onError} />);
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');

    let handled: boolean | void = false;
    act(() => {
      handled = last().options['error-callback']?.('600010');
    });
    expect(handled).toBe(true);
    expect(onError).toHaveBeenCalledWith('600010');
    expect(status.textContent).toContain('The human check did not complete.');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(api.reset).toHaveBeenCalledWith('widget-1');
    expect(status.textContent).toBe('');
  });

  test('a script that does not load is announced, and the retry loads it again', async () => {
    const onError = vi.fn();
    const { container } = render(<HumanCheck siteKey="key" onToken={() => {}} onError={onError} />);
    act(() => {
      onlyScript().dispatchEvent(new Event('error'));
    });
    await waitFor(() => expect(onError).toHaveBeenCalledWith(HUMAN_CHECK_LOAD_FAILED));
    expect(screen.getByRole('status').textContent).toContain('could not load');
    expect(container.querySelector<HTMLElement>('.crewlet-human-check__widget')?.hidden).toBe(true);

    const { api } = fakeTurnstile();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    const script = onlyScript();
    window.turnstile = api;
    act(() => {
      script.dispatchEvent(new Event('load'));
    });
    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('status').textContent).toBe('');
    expect(container.querySelector<HTMLElement>('.crewlet-human-check__widget')?.hidden).toBe(false);
  });

  test('a widget the provider refuses to draw is reported and logged, and the retry draws it again', async () => {
    const { api } = fakeTurnstile();
    api.render.mockImplementationOnce(() => {
      throw new Error('Invalid input for parameter "sitekey"');
    });
    window.turnstile = api;
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onError = vi.fn();
    render(<HumanCheck siteKey="not-a-key" onToken={() => {}} onError={onError} />);
    await waitFor(() => expect(onError).toHaveBeenCalledWith(HUMAN_CHECK_RENDER_FAILED));
    expect(logged).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status').textContent).toContain('did not complete');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('status').textContent).toBe('');
    logged.mockRestore();
  });

  test('reset() while the script is still loading leaves the load alone', async () => {
    const { api } = fakeTurnstile();
    const handle = createRef<HumanCheckHandle>();
    render(<HumanCheck ref={handle} siteKey="key" onToken={() => {}} />);
    const script = onlyScript();
    act(() => handle.current?.reset());
    expect(onlyScript()).toBe(script);
    window.turnstile = api;
    act(() => {
      script.dispatchEvent(new Event('load'));
    });
    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(api.render).toHaveBeenCalledTimes(1);
  });

  test('unmounting removes the widget', async () => {
    const { api } = fakeTurnstile();
    window.turnstile = api;
    const { unmount } = render(<HumanCheck siteKey="key" onToken={() => {}} />);
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    unmount();
    expect(api.remove).toHaveBeenCalledWith('widget-1');
  });

  test('unmounting before the script arrives renders nothing later', async () => {
    const { api } = fakeTurnstile();
    const { unmount } = render(<HumanCheck siteKey="key" onToken={() => {}} />);
    const script = onlyScript();
    unmount();
    window.turnstile = api;
    script.dispatchEvent(new Event('load'));
    await act(async () => {});
    expect(api.render).not.toHaveBeenCalled();
  });

  test("follows the kit's theme, and repaints when it changes", async () => {
    const { api, last } = fakeTurnstile();
    window.turnstile = api;
    document.documentElement.setAttribute('data-theme', 'light');
    const onExpire = vi.fn();
    render(<HumanCheck siteKey="key" onToken={() => {}} onExpire={onExpire} />);
    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(1));
    expect(last().options.theme).toBe('light');
    act(() => last().options.callback?.('token'));

    act(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(2));
    expect(api.remove).toHaveBeenCalledWith('widget-1');
    expect(last().options.theme).toBe('dark');
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  test('an explicit theme wins over the kit', async () => {
    const { api, last } = fakeTurnstile();
    window.turnstile = api;
    document.documentElement.setAttribute('data-theme', 'dark');
    render(<HumanCheck siteKey="key" theme="light" onToken={() => {}} />);
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    expect(last().options.theme).toBe('light');
  });

  test('new callbacks are used without rendering the widget again', async () => {
    const { api, last } = fakeTurnstile();
    window.turnstile = api;
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<HumanCheck siteKey="key" onToken={first} />);
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    rerender(<HumanCheck siteKey="key" onToken={second} />);
    act(() => last().options.callback?.('token'));
    expect(api.render).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('token');
  });

  test('a new action renders a new widget, so its token names the right form', async () => {
    const { api, last } = fakeTurnstile();
    window.turnstile = api;
    const { rerender } = render(<HumanCheck siteKey="key" action="login" onToken={() => {}} />);
    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(1));
    rerender(<HumanCheck siteKey="key" action="signup" onToken={() => {}} />);
    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(2));
    expect(api.remove).toHaveBeenCalledWith('widget-1');
    expect(last().options.action).toBe('signup');
  });

  test('carries no axe violation, failure included', async () => {
    const { api, last } = fakeTurnstile();
    window.turnstile = api;
    const { container } = render(<HumanCheck siteKey="key" onToken={() => {}} />);
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    act(() => {
      last().options['error-callback']?.('300030');
    });
    const result = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      rules: { 'color-contrast': { enabled: false } },
      resultTypes: ['violations'],
    });
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
  });
});
