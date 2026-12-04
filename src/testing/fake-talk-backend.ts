import type { TalkBackend, TalkHandlers } from '../talk-backend';

// Test double for the Supabase seam: reads return the queued rows, `live()` drives realtime.
export function fakeTalkBackend(rows: unknown[] = []) {
  const reads = [...rows];
  let handlers: TalkHandlers | undefined;
  const disconnect = jest.fn();
  const backend = {
    fetchPhaseRow: jest.fn(() => Promise.resolve(reads.shift())),
    connect: jest.fn((_deviceId: string, next: TalkHandlers) => {
      handlers = next;
      return disconnect;
    }),
  } satisfies TalkBackend;
  const live = () => {
    if (!handlers) throw new Error('not connected');
    return handlers;
  };
  return { backend, disconnect, live };
}
