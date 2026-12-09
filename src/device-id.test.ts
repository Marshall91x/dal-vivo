import { getDeviceId } from "./device-id";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

describe("getDeviceId", () => {
  it("generates an id on the first visit and keeps it on the next ones", () => {
    const storage = memoryStorage();
    const newId = jest
      .fn()
      .mockReturnValueOnce("first")
      .mockReturnValueOnce("second");

    expect(getDeviceId(storage, newId)).toBe("first");
    expect(getDeviceId(storage, newId)).toBe("first");
    expect(newId).toHaveBeenCalledTimes(1);
  });

  it("still returns an id when the browser blocks storage", () => {
    const blocked = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
    };

    expect(getDeviceId(blocked, () => "fresh")).toBe("fresh");
  });

  it("uses a random UUID by default", () => {
    expect(getDeviceId(memoryStorage())).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("still returns an id when reading localStorage itself throws", () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "localStorage",
    );
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get: () => {
        throw new Error("SecurityError");
      },
    });
    try {
      expect(getDeviceId()).toMatch(/^[0-9a-f-]{36}$/);
    } finally {
      if (descriptor)
        Object.defineProperty(globalThis, "localStorage", descriptor);
      else delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  });

  it("builds a v4 UUID when crypto.randomUUID is unavailable", () => {
    // Shadows Crypto.prototype.randomUUID on this instance only; deleting it restores the original.
    Object.defineProperty(crypto, "randomUUID", {
      configurable: true,
      value: undefined,
    });
    try {
      expect(getDeviceId(memoryStorage())).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    } finally {
      delete (crypto as { randomUUID?: unknown }).randomUUID;
    }
    expect(typeof crypto.randomUUID).toBe("function");
  });
});
