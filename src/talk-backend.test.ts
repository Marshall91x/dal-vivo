import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { act, waitFor } from '@testing-library/react-native';

import {
  createSupabaseTalkBackend,
  getTalkBackend,
  presenceKeyFor,
  type TalkHandlers,
} from './talk-backend';

// Only getTalkBackend uses these; the adapter tests pass their own fake client.
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({})) }));
jest.mock('./config', () => ({
  loadConfig: () => ({ supabaseUrl: 'https://x.supabase.co', supabaseKey: 'sb_publishable_x' }),
}));

type Payload = Record<string, unknown>;
type Listener = (payload: Payload) => void;

// Hand-written stand-in for the few supabase-js calls the adapter makes.
type Result = { data: unknown; error: unknown };

function fakeClient(read: Result, rpcResult: Result = { data: null, error: null }) {
  const listeners = new Map<string, Listener>();
  let onStatus: (status: string) => void = () => undefined;
  let presence: Record<string, unknown[]> = {};
  type FakeChannel = {
    on: jest.Mock;
    subscribe: jest.Mock;
    presenceState: () => Record<string, unknown[]>;
    track: jest.Mock;
    httpSend: jest.Mock;
  };
  const channel: FakeChannel = {
    on: jest.fn((type: string, filter: { event?: string }, listener: Listener): FakeChannel => {
      listeners.set(`${type}:${filter.event ?? ''}`, listener);
      return channel;
    }),
    subscribe: jest.fn((callback: (status: string) => void): FakeChannel => {
      onStatus = callback;
      return channel;
    }),
    presenceState: () => presence,
    track: jest.fn(() => Promise.resolve('ok')),
    httpSend: jest.fn(() => Promise.resolve({ success: true })),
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
    rpc: jest.fn(() => Promise.resolve(rpcResult)),
  };
  return {
    client,
    channel,
    query,
    status: (s: string) => onStatus(s),
    emit: (key: string, payload: Payload = {}) => listeners.get(key)?.(payload),
    setPresence: (state: Record<string, unknown[]>) => (presence = state),
  };
}

function handlers(): jest.Mocked<TalkHandlers> {
  return { onPhaseRow: jest.fn(), onSubscribed: jest.fn(), onConnectedDevicesChange: jest.fn() };
}

async function connected(fake: ReturnType<typeof fakeClient>, talkHandlers = handlers()) {
  const backend = createSupabaseTalkBackend(fake.client as unknown as SupabaseClient);
  const disconnect = backend.connect('device-1', talkHandlers);
  // The presence key is hashed off the main thread: wait for the join itself.
  await waitFor(() => expect(fake.client.channel).toHaveBeenCalled());
  return { talkHandlers, disconnect };
}

describe('createSupabaseTalkBackend', () => {
  it('reads the single phase row', async () => {
    const row = { phase: 'survey', revision: 1, closed: false };
    const fake = fakeClient({ data: row, error: null });
    const backend = createSupabaseTalkBackend(fake.client as unknown as SupabaseClient);

    await expect(backend.fetchPhaseRow()).resolves.toEqual(row);
    expect(fake.client.from).toHaveBeenCalledWith('talk_phase');
    expect(fake.query.select).toHaveBeenCalledWith('phase, revision, closed');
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
    const { talkHandlers } = await connected(fake);

    fake.emit('postgres_changes:UPDATE', { new: { phase: 'reveal', revision: 3 } });

    expect(talkHandlers.onPhaseRow).toHaveBeenCalledWith({ phase: 'reveal', revision: 3 });
    expect(fake.channel.on).toHaveBeenCalledWith(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'talk_phase' },
      expect.any(Function),
    );
  });

  it('reports subscribed and tracks presence on every join, ignoring other statuses', async () => {
    const fake = fakeClient({ data: null, error: null });
    const { talkHandlers } = await connected(fake);

    fake.status('SUBSCRIBED');
    fake.status('CHANNEL_ERROR');
    fake.status('SUBSCRIBED');

    expect(talkHandlers.onSubscribed).toHaveBeenCalledTimes(2);
    expect(fake.channel.track).toHaveBeenCalledTimes(2);
  });

  it('re-reads once the database feed is ready, which on a cold start comes after the join', async () => {
    const fake = fakeClient({ data: null, error: null });
    const { talkHandlers } = await connected(fake);

    fake.status('SUBSCRIBED');
    fake.emit('system:', { extension: 'postgres_changes', status: 'ok' });
    fake.emit('system:', { extension: 'postgres_changes', status: 'error' });
    fake.emit('system:', { extension: 'broadcast', status: 'ok' });
    fake.emit('system:', null as unknown as Record<string, unknown>);

    // A change made between the join and the feed being ready is never delivered: re-read then.
    expect(talkHandlers.onSubscribed).toHaveBeenCalledTimes(2);
  });

  it('counts one device per presence key', async () => {
    const fake = fakeClient({ data: null, error: null });
    const { talkHandlers } = await connected(fake);

    fake.setPresence({ a: [{}, {}], b: [{}] });
    fake.emit('presence:sync');

    expect(talkHandlers.onConnectedDevicesChange).toHaveBeenCalledWith(2);
  });

  it('watches without being counted when there is no device id', async () => {
    const fake = fakeClient({ data: null, error: null });
    const backend = createSupabaseTalkBackend(fake.client as unknown as SupabaseClient);
    const talkHandlers = handlers();

    backend.connect(null, talkHandlers);
    await waitFor(() => expect(fake.client.channel).toHaveBeenCalledWith('talk', undefined));
    fake.status('SUBSCRIBED');
    fake.setPresence({ a: [{}], b: [{}] });
    fake.emit('presence:sync');

    expect(fake.channel.track).not.toHaveBeenCalled();
    expect(talkHandlers.onSubscribed).toHaveBeenCalledTimes(1);
    expect(talkHandlers.onConnectedDevicesChange).toHaveBeenCalledWith(2);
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

    let finishDigest: (digest: ArrayBuffer) => void = () => undefined;
    const digest = jest
      .spyOn(crypto.subtle, 'digest')
      .mockReturnValueOnce(new Promise((resolve) => (finishDigest = resolve)));

    backend.connect('device-1', handlers())();
    await act(async () => finishDigest(new ArrayBuffer(32)));
    digest.mockRestore();

    expect(fake.client.channel).not.toHaveBeenCalled();
  });
});

describe('live reactions', () => {
  const backendWith = () => {
    const fake = fakeClient({ data: null, error: null });
    return { fake, backend: createSupabaseTalkBackend(fake.client as unknown as SupabaseClient) };
  };

  it('sends over HTTP on the dedicated channel, without subscribing to it', () => {
    const { fake, backend } = backendWith();

    backend.sendReactions({ '🔥': 4 });
    backend.sendReactions({ '👏': 1 });

    expect(fake.client.channel).toHaveBeenCalledWith('reactions');
    expect(fake.channel.httpSend).toHaveBeenCalledWith('reactions', { '🔥': 4 });
    expect(fake.channel.httpSend).toHaveBeenCalledWith('reactions', { '👏': 1 });
    expect(fake.channel.subscribe).not.toHaveBeenCalled();
    expect(fake.channel.on).not.toHaveBeenCalled();
  });

  it('ignores a failed send: a reaction is never worth an error on the phone', async () => {
    const { fake, backend } = backendWith();
    fake.channel.httpSend.mockRejectedValue(new Error('offline'));

    backend.sendReactions({ '🔥': 1 });
    await act(async () => {});
  });

  it('listens on the dedicated channel and forwards only valid payloads', () => {
    const { fake, backend } = backendWith();
    const onReactions = jest.fn();

    const stop = backend.listenReactions(onReactions);
    fake.emit('broadcast:reactions', { payload: { '🔥': 2 } });
    fake.emit('broadcast:reactions', { payload: { '💩': 2 } });
    fake.emit('broadcast:reactions', { payload: { '🔥': 50 } });

    expect(fake.client.channel).toHaveBeenCalledWith('reactions');
    expect(fake.channel.subscribe).toHaveBeenCalled();
    expect(onReactions.mock.calls).toEqual([[{ '🔥': 2 }]]);

    stop();
    expect(fake.client.removeChannel).toHaveBeenCalledWith(fake.channel);
  });
});

describe('presenter commands', () => {
  const backendWith = (rpcResult: Result) => {
    const fake = fakeClient({ data: null, error: null }, rpcResult);
    return { fake, backend: createSupabaseTalkBackend(fake.client as unknown as SupabaseClient) };
  };

  it.each([true, false])('asks the server whether the code is valid (%s)', async (valid) => {
    const { fake, backend } = backendWith({ data: valid, error: null });

    await expect(backend.checkPresenterCode('code-1')).resolves.toBe(valid);
    expect(fake.client.rpc).toHaveBeenCalledWith('presenter_check', { code: 'code-1' });
  });

  it('treats an unexpected answer as an invalid code', async () => {
    const { backend } = backendWith({ data: 'yes', error: null });

    await expect(backend.checkPresenterCode('code-1')).resolves.toBe(false);
  });

  it('sends every command with the code to its server function', async () => {
    const { fake, backend } = backendWith({ data: null, error: null });

    await backend.setPhase('code-1', 'survey', 'candidates');
    await backend.closePhase('code-1', 'candidates');
    await backend.resetTalk('code-1');

    expect(fake.client.rpc.mock.calls).toEqual([
      ['presenter_set_phase', { code: 'code-1', from_phase: 'survey', next_phase: 'candidates' }],
      ['presenter_close_phase', { code: 'code-1', from_phase: 'candidates' }],
      ['presenter_reset', { code: 'code-1' }],
    ]);
  });

  it('rethrows a refused command so the screen can say it failed', async () => {
    const error = { code: '28P01', message: 'invalid presenter code' };
    const { backend } = backendWith({ data: null, error });

    await expect(backend.setPhase('wrong', 'waiting', 'survey')).rejects.toBe(error);
    await expect(backend.checkPresenterCode('wrong')).rejects.toBe(error);
  });
});

describe('votes', () => {
  const backendWith = (rpcResult: Result) => {
    const fake = fakeClient({ data: null, error: null }, rpcResult);
    return { fake, backend: createSupabaseTalkBackend(fake.client as unknown as SupabaseClient) };
  };

  it('casts a vote through its server function', async () => {
    const { fake, backend } = backendWith({ data: null, error: null });

    await backend.castVote('device-1', 'survey', 'daily');

    expect(fake.client.rpc).toHaveBeenCalledWith('cast_vote', {
      device_id: 'device-1',
      ballot: 'survey',
      choice: 'daily',
    });
  });

  it('rethrows a refused vote so the phone can say it did not go through', async () => {
    const error = { code: 'PT409', message: 'the ballot is not open' };
    const { backend } = backendWith({ data: null, error });

    await expect(backend.castVote('device-1', 'survey', 'daily')).rejects.toBe(error);
  });

  it.each([
    ['daily', 'daily'],
    [null, null],
    [42, null],
  ])('reads back the device\'s own vote (%p)', async (data, expected) => {
    const { fake, backend } = backendWith({ data, error: null });

    await expect(backend.fetchMyVote('device-1', 'survey')).resolves.toBe(expected);
    expect(fake.client.rpc).toHaveBeenCalledWith('my_vote', {
      device_id: 'device-1',
      ballot: 'survey',
    });
  });

  it('reads the tally with the code, as votes per option', async () => {
    const { fake, backend } = backendWith({
      data: [
        { choice: 'daily', votes: 2 },
        { choice: 'never', votes: 1 },
      ],
      error: null,
    });

    await expect(backend.fetchTally('code-1', 'survey')).resolves.toEqual({ daily: 2, never: 1 });
    expect(fake.client.rpc).toHaveBeenCalledWith('presenter_tally', {
      code: 'code-1',
      ballot: 'survey',
    });
  });

  it('drops tally rows it does not understand', async () => {
    const { backend } = backendWith({
      data: [{ choice: 'daily', votes: '2' }, null, { choice: 'never', votes: 1 }],
      error: null,
    });

    await expect(backend.fetchTally('code-1', 'survey')).resolves.toEqual({ never: 1 });
  });
});

describe('presenceKeyFor', () => {
  it('is stable for the same device and differs across devices', async () => {
    expect(await presenceKeyFor('device-1')).toBe(await presenceKeyFor('device-1'));
    expect(await presenceKeyFor('device-1')).not.toBe(await presenceKeyFor('device-2'));
  });

  it("falls back to the library's empty key when WebCrypto is unavailable", async () => {
    const digest = jest.spyOn(crypto.subtle, 'digest').mockRejectedValueOnce(new Error('insecure'));

    await expect(presenceKeyFor('device-1')).resolves.toBe('');
    digest.mockRestore();
  });
});

describe('getTalkBackend', () => {
  it('creates one Supabase client on first use, without persisting a session', () => {
    expect(createClient).not.toHaveBeenCalled();

    expect(getTalkBackend()).toBe(getTalkBackend());

    expect(createClient).toHaveBeenCalledTimes(1);
    expect(createClient).toHaveBeenCalledWith('https://x.supabase.co', 'sb_publishable_x', {
      auth: { persistSession: false },
    });
  });
});
