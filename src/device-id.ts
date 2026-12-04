type IdStorage = Pick<Storage, 'getItem' | 'setItem'>;

const storageKey = 'dal-vivo.device-id';

// Anonymous id per device (SPEC S3): random, never derived from the person or the device.
export function getDeviceId(
  storage: IdStorage | undefined = globalThis.localStorage,
  newId: () => string = () => crypto.randomUUID(),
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
