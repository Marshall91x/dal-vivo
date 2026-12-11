import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { newerSnapshot, parsePhaseRow, type Phase, type PhaseSnapshot } from './phase';
import type { Reaction } from './reactions';
import type { TalkBackend } from './talk-backend';

export type TalkState = {
  // null until the first read: the phone does not know the phase yet.
  phase: Phase | null;
  closed: boolean;
  connectedDevices: number;
  // Reads the phase now; resolves once it is applied (the presenter waits for it after a command).
  refresh: () => Promise<void>;
};

// deviceId null: the big screen, which follows the talk without counting itself (SPEC S11).
// onReaction: the big screen shows the audience's live reactions (DV-08).
export function useTalk(
  backend: TalkBackend,
  deviceId: string | null,
  onReaction?: (reaction: Reaction) => void,
): TalkState {
  const reactionHandler = useRef(onReaction);
  useEffect(() => {
    reactionHandler.current = onReaction;
  });
  const [snapshot, setSnapshot] = useState<PhaseSnapshot | null>(null);
  const [connectedDevices, setConnectedDevices] = useState(0);
  const read = useRef<() => Promise<void>>(() => Promise.resolve());
  const refresh = useCallback(() => read.current(), []);

  useEffect(() => {
    let active = true;
    const apply = (row: unknown) => {
      const incoming = parsePhaseRow(row);
      if (active && incoming) setSnapshot((current) => newerSnapshot(current, incoming));
    };
    read.current = () => backend.fetchPhaseRow().then(apply);
    // A failed read is retried by the next rejoin or the next return to the page.
    const reread = () => void read.current().catch(() => undefined);

    // The channel rejoins by itself after a network loss and then calls onSubscribed.
    const disconnect = backend.connect(deviceId, {
      onPhaseRow: apply,
      onSubscribed: reread,
      onConnectedDevicesChange: (count) => active && setConnectedDevices(count),
      onReaction: (reaction) => active && reactionHandler.current?.(reaction),
    });
    // Read right away too: a network that blocks WebSockets must not leave the phone waiting.
    reread();
    // A locked phone can miss events before its socket notices: re-read as soon as it is back.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') reread();
    });

    return () => {
      active = false;
      disconnect();
      appState.remove();
    };
  }, [backend, deviceId]);

  return {
    phase: snapshot?.phase ?? null,
    closed: snapshot?.closed ?? false,
    connectedDevices,
    refresh,
  };
}
