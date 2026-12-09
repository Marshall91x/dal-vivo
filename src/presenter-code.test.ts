import { forgetPresenterCode, takePresenterCode } from "./presenter-code";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

function browser(hash: string, storage = memoryStorage()) {
  return {
    location: { hash, pathname: "/", search: "" },
    history: { replaceState: jest.fn() },
    sessionStorage: storage,
  };
}

describe("takePresenterCode", () => {
  it("reads the code from the link fragment, which never reaches the server", () => {
    expect(takePresenterCode(browser("#presenter=s3cret-code"))).toBe(
      "s3cret-code",
    );
  });

  it("removes the code from the address bar, so the projector never shows it", () => {
    const page = browser("#presenter=s3cret-code");
    page.location.search = "?utm=x";

    takePresenterCode(page);

    expect(page.history.replaceState).toHaveBeenCalledWith(null, "", "/?utm=x");
  });

  it("keeps the code for this tab, so a reload stays on the presenter view", () => {
    const storage = memoryStorage();
    takePresenterCode(browser("#presenter=s3cret-code", storage));

    expect(takePresenterCode(browser("", storage))).toBe("s3cret-code");
  });

  it.each([
    ["no fragment", ""],
    ["another fragment", "#other=1"],
    ["an empty code", "#presenter="],
  ])("is null for the public link (%s)", (_, hash) => {
    const page = browser(hash);

    expect(takePresenterCode(page)).toBeNull();
    expect(page.history.replaceState).not.toHaveBeenCalled();
  });

  it("still works for this load when the browser blocks storage", () => {
    const blocked = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
      removeItem: () => undefined,
    };

    expect(takePresenterCode(browser("#presenter=s3cret-code", blocked))).toBe(
      "s3cret-code",
    );
    expect(takePresenterCode(browser("", blocked))).toBeNull();
  });

  it("is null outside a browser", () => {
    expect(takePresenterCode(undefined)).toBeNull();
  });
});

describe("forgetPresenterCode", () => {
  it("drops the stored code, so the tab goes back to the public view", () => {
    const storage = memoryStorage();
    takePresenterCode(browser("#presenter=wrong", storage));

    forgetPresenterCode(browser("", storage));

    expect(takePresenterCode(browser("", storage))).toBeNull();
  });

  it("ignores blocked storage and the absence of a browser", () => {
    const blocked = {
      ...memoryStorage(),
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };

    expect(() => forgetPresenterCode(browser("", blocked))).not.toThrow();
    expect(() => forgetPresenterCode(undefined)).not.toThrow();
  });
});
