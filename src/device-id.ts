type IdStorage = Pick<Storage, "getItem" | "setItem">;

const storageKey = "dal-vivo.device-id";

// Some browsers throw on the localStorage getter itself when storage is blocked.
function browserStorage(): IdStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

// randomUUID is missing outside secure contexts (http on a LAN IP) and on old Safari.
function randomId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = toHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// Anonymous id per device (SPEC S3): random, never derived from the person or the device.
export function getDeviceId(
  storage: IdStorage | undefined = browserStorage(),
  newId: () => string = randomId,
): string {
  try {
    const saved = storage?.getItem(storageKey);
    if (saved) return saved;
  } catch {
    // Storage blocked (e.g. strict privacy settings): fall through to a fresh id.
  }
  const id = newId();
  try {
    storage?.setItem(storageKey, id);
  } catch {
    // shortcut: without storage the id lasts until reload, so a reload counts as a new device (accepted like incognito, S3).
  }
  return id;
}
