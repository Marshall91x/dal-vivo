type PresenterBrowser = {
  location: Pick<Location, 'hash' | 'pathname' | 'search'>;
  history: Pick<History, 'replaceState'>;
  sessionStorage: Pick<Storage, 'getItem' | 'setItem'>;
};

const storageKey = 'dal-vivo.presenter-code';

const currentBrowser = (): PresenterBrowser | undefined =>
  globalThis.location ? (globalThis as unknown as PresenterBrowser) : undefined;

// The presenter link is `/#presenter=<code>` (SPEC S2). The fragment never reaches the server, so
// the code stays out of the hosting logs; only the server functions decide whether it is valid.
export function takePresenterCode(browser = currentBrowser()): string | null {
  if (!browser) return null;
  const code = new URLSearchParams(browser.location.hash.slice(1)).get('presenter');
  if (code) {
    // Out of the address bar, so the projector never shows it; kept for reloads of this tab only.
    browser.history.replaceState(null, '', browser.location.pathname + browser.location.search);
    try {
      browser.sessionStorage.setItem(storageKey, code);
    } catch {
      // shortcut: with storage blocked a reload loses the code, reopen the link.
    }
    return code;
  }
  try {
    return browser.sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}
