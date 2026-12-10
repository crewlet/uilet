/*
 * @crewlethq/tokens/boot/theme: puts the reader's stored theme on <html>
 * before the first paint.
 *
 * Load it as a classic, blocking script in the document head, before the
 * stylesheets, naming the storage key the application's theme control uses:
 *
 *   <script src="/theme-boot.js" data-storage-key="my-app-theme"></script>
 *
 * It is an external file rather than inline text, so a Content-Security-Policy
 * that allows the page's own scripts allows it with no hash and no nonce.
 * `light` and `dark` are written as data-theme, `system` removes the attribute,
 * and anything else (nothing stored, or storage refused) leaves the document
 * as it was served, following the system.
 */
(function () {
  var script = document.currentScript;
  var key = script && script.getAttribute('data-storage-key');
  if (!key) throw new Error('@crewlethq/tokens/boot/theme: set data-storage-key on the script element.');
  var theme;
  try {
    theme = window.localStorage.getItem(key);
  } catch (_refused) {
    // Storage off (a private window, blocked site data, a sandboxed frame): nothing was kept.
    return;
  }
  var root = document.documentElement;
  if (theme === 'light' || theme === 'dark') root.setAttribute('data-theme', theme);
  else if (theme === 'system') root.removeAttribute('data-theme');
})();
