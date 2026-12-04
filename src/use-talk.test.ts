import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import type { TalkBackend, TalkHandlers } from './talk-backend';
import { useTalk } from './use-talk';

function fakeBackend(rows: unknown[]) {
  const reads = [...rows];
  let handlers: TalkHandlers | undefined;
  const backend = {
    fetchPhaseRow: jest.fn(() => Promise.resolve(reads.shift())),
    connect: jest.fn((_deviceId: string, next: TalkHandlers) => {
      handlers = next;
      return disconnect;
    }),
  } satisfies TalkBackend;
  const disconnect = jest.fn();
  const live = () => {
    if (!handlers) throw new Error('not connected');
    return handlers;
  };
  return { backend, disconnect, live };
}

// The preset mocks AppState: grab the listener the hook registered.
function appStateListener(): (state: AppStateStatus) => void {
  const calls = jest.mocked(AppState.addEventListener).mock.calls;
  const [event, listener] = calls[calls.length - 1];
  expect(event).toBe('change');
  return listener;
}

describe('useTalk', () => {
  it('reads the current phase once subscribed', async () => {
    const { backend, live } = fakeBackend([{ phase: 'survey', revision: 1 }]);
    const { result } = await renderHook(() => useTalk(backend, 'device-1'));

    expect(result.current.phase).toBeNull();
    await act(async () => live().onSubscribed());

    expect(result.current.phase).toBe('survey');
    expect(backend.connect).toHaveBeenCalledWith('device-1', expect.anything());
  });

  it('switches phase on a realtime change without reloading', async () => {
    const { backend, live } = fakeBackend([{ phase: 'waiting', revision: 0 }]);
    const { result } = await renderHook(() => useTalk(backend, 'device-1'));
    await act(async () => live().onSubscribed());

    await act(async () => live().onPhaseRow({ phase: 'candidates', revision: 2 }));

    expect(result.current.phase).toBe('candidates');
  });

  it('re-reads the phase after a rejoin and catches the change it missed offline', async () => {
    const { backend, live } = fakeBackend([
      { phase: 'waiting', revision: 0 },
      { phase: 'reveal', revision: 3 },
    ]);
    const { result } = await renderHook(() => useTalk(backend, 'device-1'));
    await act(async () => live().onSubscribed());

    await act(async () => live().onSubscribed());

    expect(result.current.phase).toBe('reveal');
  });

  it('re-reads the phase when the phone comes back to the page', async () => {
    const { backend } = fakeBackend([{ phase: 'candidates', revision: 2 }]);
    const { result } = await renderHook(() => useTalk(backend, 'device-1'));

    await act(async () => appStateListener()('active'));

    expect(result.current.phase).toBe('candidates');
  });

  it('does not re-read when the page goes to the background', async () => {
    const { backend } = fakeBackend([{ phase: 'candidates', revision: 2 }]);
    await renderHook(() => useTalk(backend, 'device-1'));

    await act(async () => appStateListener()('background'));

    expect(backend.fetchPhaseRow).not.toHaveBeenCalled();
  });

  it('keeps the newer phase when a slow read returns an older revision', async () => {
    let resolveRead: (row: unknown) => void = () => undefined;
    const { backend, live } = fakeBackend([]);
    backend.fetchPhaseRow.mockImplementationOnce(
      () => new Promise((resolve) => (resolveRead = resolve)),
    );
    const { result } = await renderHook(() => useTalk(backend, 'device-1'));

    live().onSubscribed();
    await act(async () => live().onPhaseRow({ phase: 'candidates', revision: 2 }));
    await act(async () => resolveRead({ phase: 'survey', revision: 1 }));

    expect(result.current.phase).toBe('candidates');
  });

  it('survives a failed read and recovers on the next rejoin', async () => {
    const { backend, live } = fakeBackend([{ phase: 'survey', revision: 1 }]);
    backend.fetchPhaseRow.mockRejectedValueOnce(new Error('offline'));
    const { result } = await renderHook(() => useTalk(backend, 'device-1'));
    await act(async () => live().onSubscribed());
    expect(result.current.phase).toBeNull();

    await act(async () => live().onSubscribed());

    expect(result.current.phase).toBe('survey');
  });

  it('exposes the number of connected devices', async () => {
    const { backend, live } = fakeBackend([]);
    const { result } = await renderHook(() => useTalk(backend, 'device-1'));

    await act(async () => live().onConnectedDevicesChange(42));

    expect(result.current.connectedDevices).toBe(42);
  });

  it('disconnects and stops listening on unmount', async () => {
    const { backend, disconnect } = fakeBackend([]);
    const { unmount } = await renderHook(() => useTalk(backend, 'device-1'));
    const subscription = jest.mocked(AppState.addEventListener).mock.results.at(-1)?.value;

    await act(async () => unmount());

    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(subscription.remove).toHaveBeenCalledTimes(1);
  });
});
