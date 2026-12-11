import type { BallotId, Tally } from '../ballots';
import type { Phase } from '../phase';
import type { ReactionCounts } from '../reactions';
import type { TalkBackend, TalkHandlers } from '../talk-backend';

// Test double for the Supabase seam: reads return the queued rows, `live()` drives realtime.
export function fakeTalkBackend(rows: unknown[] = []) {
  const reads = [...rows];
  let handlers: TalkHandlers | undefined;
  let onReaction: ((counts: ReactionCounts) => void) | undefined;
  const disconnect = jest.fn();
  const backend = {
    fetchPhaseRow: jest.fn(() => Promise.resolve(reads.shift())),
    connect: jest.fn((_deviceId: string | null, next: TalkHandlers) => {
      handlers = next;
      return disconnect;
    }),
    checkPresenterCode: jest.fn((_code: string) => Promise.resolve(true)),
    setPhase: jest.fn((_code: string, _from: Phase, _to: Phase) => Promise.resolve()),
    closePhase: jest.fn((_code: string, _from: Phase) => Promise.resolve()),
    resetTalk: jest.fn((_code: string) => Promise.resolve()),
    castVote: jest.fn((_deviceId: string, _ballot: BallotId, _choice: string) => Promise.resolve()),
    fetchMyVote: jest.fn(
      (_deviceId: string, _ballot: BallotId): Promise<string | null> => Promise.resolve(null),
    ),
    fetchTally: jest.fn((_code: string, _ballot: BallotId): Promise<Tally> => Promise.resolve({})),
    sendReaction: jest.fn((_counts: ReactionCounts) => Promise.resolve()),
    listenReactions: jest.fn((next: (counts: ReactionCounts) => void) => {
      onReaction = next;
      return () => {
        onReaction = undefined;
      };
    }),
  } satisfies TalkBackend;
  // Delivers a broadcast reaction to the big screen, as Realtime would.
  const react = (counts: ReactionCounts) => {
    if (!onReaction) throw new Error('not listening');
    onReaction(counts);
  };
  const live = () => {
    if (!handlers) throw new Error('not connected');
    return handlers;
  };
  return { backend, disconnect, live, react };
}
