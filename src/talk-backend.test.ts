import type { SupabaseClient } from '@supabase/supabase-js';
import { act, waitFor } from '@testing-library/react-native';

import { createSupabaseTalkBackend, presenceKeyFor, type TalkHandlers } from './talk-backend';

type Listener = (payload: { new?: unknown }) => void;

// Hand-written stand-in for the few supabase-js calls the adapter makes.
function fakeClient(read: { data: unknown; error: unknown }) {
  const listeners = new Map<string, Listener>();
  let onStatus: (status: string) => void = () => undefined;
  let presence: Record<string, unknown[]> = {};
  type FakeChannel = {
    on: jest.Mock;
    subscribe: jest.Mock;
    presenceState: () => Record<string, unknown[]>;
    track: jest.Mock;
  };
  const channel: FakeChannel = {
    on: jest.fn((type: string, filter: { event: string }, listener: Listener): FakeChannel => {
      listeners.set(`${type}:${filter.event}`, listener);
      return channel;
    }),
    subscribe: jest.fn((callback: (status: string) => void): FakeChannel => {
      onStatus = callback;
      return channel;
    }),
    presenceState: () => presence,
    track: jest.fn(() => Promise.resolve('ok')),
  };
  type FakeQuery = { select: jest.Mock; eq: jest.Mock; single: jest.Mock };
  const query: FakeQuery = {
    select: jest.fn((): FakeQuery => query),
    eq: jest.fn((): FakeQuery => query),
    single: jest.fn(() => Promise.resolve(read)),
  };
  const client = {
    from: jest.fn(() => query),
    channel: jest.fn(() => channel),
    removeChannel: jest.fn(() => Promise.resolve('ok')),
  };
  return {
    client,
    channel,
    query,
    status: (s: string) => onStatus(s),
    emit: (key: string, payload: { new?: unknown } = {}) => listeners.get(key)?.(payload),
    setPresence: (state: Record<string, unknown[]>) => (presence = state),
  };
}

function handlers(): jest.Mocked<TalkHandlers> {
  return { onPhaseRow: jest.fn(), onSubscribed: jest.fn(), onConnectedDevicesChange: jest.fn() };
}

const flush = () => act(async () => {});

async function connected(fake: ReturnType<typeof fakeClient>, h = handlers()) {
  const backend = createSupabaseTalkBackend(fake.client as unknown as SupabaseClient);
  const disconnect = backend.connect('device-1', h);
  // The presence key is hashed off the main thread: wait for the join itself.
  await waitFor(() => expect(fake.client.channel).toHaveBeenCalled());
  return { h, disconnect };
}

describe('createSupabaseTalkBackend', () => {
  it('reads the single phase row', async () => {
    const fake = fakeClient({ data: { phase: 'survey', revision: 1 }, error: null });
    const backend = createSupabaseTalkBackend(fake.client as unknown as SupabaseClient);

    await expect(backend.fetchPhaseRow()).resolves.toEqual({ phase: 'survey', revision: 1 });
    expect(fake.client.from).toHaveBeenCalledWith('talk_phase');
    expect(fake.query.select).toHaveBeenCalledWith('phase, revision');
    expect(fake.query.eq).toHaveBeenCalledWith('id', 1);
  });

  it('rethrows a failed read so the caller can retry later', async () => {
    const error = new Error('offline');
    const fake = fakeClient({ data: null, error });
    const backend = createSupabaseTalkBackend(fake.client as unknown as SupabaseClient);

    await expect(backend.fetchPhaseRow()).rejects.toBe(error);
  });

  it('joins presence with a hash of the device id, never the id itself', async () => {
    const fake = fakeClient({ data: null, error: null });
    await connected(fake);

    const key = await presenceKeyFor('device-1');
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(fake.client.channel).toHaveBeenCalledWith('talk', {
      config: { presence: { key } },
    });
  });

  it('forwards phase updates from realtime', async () => {
    const fake = fakeClient({ data: null, error: null });
    const { h } = await connected(fake);

    fake.emit('postgres_changes:UPDATE', { new: { phase: 'reveal', revision: 3 } });

    expect(h.onPhaseRow).toHaveBeenCalledWith({ phase: 'reveal', revision: 3 });
    expect(fake.channel.on).toHaveBeenCalledWith(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'talk_phase' },
      expect.any(Function),
    );
  });

  it('reports subscribed and tracks presence on every join, ignoring other statuses', async () => {
    const fake = fakeClient({ data: null, error: null });
    const { h } = await connected(fake);

    fake.status('SUBSCRIBED');
    fake.status('CHANNEL_ERROR');
    fake.status('SUBSCRIBED');

    expect(h.onSubscribed).toHaveBeenCalledTimes(2);
    expect(fake.channel.track).toHaveBeenCalledTimes(2);
  });

  it('counts one device per presence key', async () => {
    const fake = fakeClient({ data: null, error: null });
    const { h } = await connected(fake);

    fake.setPresence({ a: [{}, {}], b: [{}] });
    fake.emit('presence:sync');

    expect(h.onConnectedDevicesChange).toHaveBeenCalledWith(2);
  });

  it('removes the channel on disconnect', async () => {
    const fake = fakeClient({ data: null, error: null });
    const { disconnect } = await connected(fake);

    disconnect();

    expect(fake.client.removeChannel).toHaveBeenCalledWith(fake.channel);
  });

  it('never joins when disconnected before the presence key is ready', async () => {
    const fake = fakeClient({ data: null, error: null });
    const backend = createSupabaseTalkBackend(fake.client as unknown as SupabaseClient);

    backend.connect('device-1', handlers())();
    // Same digest, queued after the adapter's: once it resolves, the adapter's has too.
    await presenceKeyFor('device-1');
    await flush();

    expect(fake.client.channel).not.toHaveBeenCalled();
  });
});

describe('presenceKeyFor', () => {
  it('is stable for the same device and differs across devices', async () => {
    expect(await presenceKeyFor('device-1')).toBe(await presenceKeyFor('device-1'));
    expect(await presenceKeyFor('device-1')).not.toBe(await presenceKeyFor('device-2'));
  });

  it('lets the server pick a key when WebCrypto is unavailable', async () => {
    const digest = jest.spyOn(crypto.subtle, 'digest').mockRejectedValueOnce(new Error('insecure'));

    await expect(presenceKeyFor('device-1')).resolves.toBeUndefined();
    digest.mockRestore();
  });
});
