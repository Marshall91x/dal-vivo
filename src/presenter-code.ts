import { useEffect, useState } from "react";

type PresenterBrowser = {
  location: Pick<Location, "hash" | "pathname" | "search">;
  history: Pick<History, "replaceState">;
  sessionStorage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
};

const storageKey = "dal-vivo.presenter-code";

const currentBrowser = (): PresenterBrowser | undefined =>
  globalThis.location ? (globalThis as unknown as PresenterBrowser) : undefined;

// The presenter link is `/#presenter=<code>` (SPEC S2). Browsers never send the fragment to the
// hosting server, so the code stays out of its logs; the app then sends it only to the Supabase
// functions, which decide whether it is valid.
export function takePresenterCode(browser = currentBrowser()): string | null {
  if (!browser) return null;
  const code = new URLSearchParams(browser.location.hash.slice(1)).get(
    "presenter",
  );
  if (code) {
    // Out of the address bar, so the projector never shows it; kept for reloads of this tab only.
    browser.history.replaceState(
      null,
      "",
      browser.location.pathname + browser.location.search,
    );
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

// After the server refuses the code, so a reload or the public link in this tab works again.
export function forgetPresenterCode(browser = currentBrowser()): void {
  try {
    browser?.sessionStorage.removeItem(storageKey);
  } catch {
    // Storage blocked: nothing was kept.
  }
}

// The presenter code of this tab, also when the link is pasted into a tab already open: that
// changes only the fragment, so the page does not reload.
export function usePresenterCode(): string | null {
  const [code, setCode] = useState(takePresenterCode);
  useEffect(() => {
    const onHashChange = () => setCode(takePresenterCode());
    globalThis.addEventListener?.("hashchange", onHashChange);
    return () => globalThis.removeEventListener?.("hashchange", onHashChange);
  }, []);
  return code;
}
