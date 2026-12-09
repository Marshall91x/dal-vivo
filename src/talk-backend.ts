import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';

import { loadConfig } from './config';
import { toHex } from './device-id';
import type { BallotId, Tally } from './ballots';
import type { Phase } from './phase';
import { isReaction, type Reaction } from './reactions';

export type TalkHandlers = {
  onPhaseRow: (row: unknown) => void;
  // Fires on the first join, after every rejoin (e.g. when the network comes back) and when the
  // database feed is ready: the moments to re-read the phase.
  onSubscribed: () => void;
  onConnectedDevicesChange: (count: number) => void;
};

// The narrow seam between the screens and Supabase, so the sync logic is testable without network.
export type TalkBackend = {
  fetchPhaseRow: () => Promise<unknown>;
  // A null device id watches without being counted: the big screen is not a person (SPEC S11).
  connect: (deviceId: string | null, handlers: TalkHandlers) => () => void;
  // Presenter commands: server functions that refuse a wrong code (SPEC S2, S4).
  checkPresenterCode: (code: string) => Promise<boolean>;
  // `from` is the phase the presenter sees: the server refuses the command if it has changed.
  setPhase: (code: string, from: Phase, to: Phase) => Promise<void>;
  closePhase: (code: string, from: Phase) => Promise<void>;
  resetTalk: (code: string) => Promise<void>;
  // Votes (SPEC S3): the server refuses a vote unless its ballot is the open phase.
  castVote: (deviceId: string, ballot: BallotId, choice: string) => Promise<void>;
  // The device's own vote, so a reloaded phone shows it again; null when it has not voted.
  fetchMyVote: (deviceId: string, ballot: BallotId) => Promise<string | null>;
  // Votes per option, for the big screen only: the server refuses it without the code (SPEC S9).
  fetchTally: (code: string, ballot: BallotId) => Promise<Tally>;
  // Live reactions (DV-08): broadcast only, never stored. Phones send without joining the channel,
  // so a reaction reaches the big screen alone instead of being fanned out to every phone.
  sendReaction: (reaction: Reaction) => void;
  listenReactions: (onReaction: (reaction: Reaction) => void) => () => void;
};

const reactionsChannel = 'reactions';
const reactionEvent = 'reaction';

export function createSupabaseTalkBackend(client: SupabaseClient): TalkBackend {
  const call = async (fn: string, args: Record<string, string>): Promise<unknown> => {
    const { data, error } = await client.rpc(fn, args);
    if (error) throw error;
    return data;
  };
  return {
    async fetchPhaseRow() {
      const { data, error } = await client
        .from('talk_phase')
        .select('phase, revision, closed')
        .eq('id', 1)
        .single();
      if (error) throw error;
      return data;
    },
    connect(deviceId, handlers) {
      let channel: RealtimeChannel | undefined;
      let closed = false;
      const presenceKey = deviceId === null ? Promise.resolve(null) : presenceKeyFor(deviceId);
      void presenceKey.then((key) => {
        if (closed) return;
        // Keyed per device so several tabs on one phone count once (SPEC S11).
        const joined = client.channel(
          'talk',
          key === null ? undefined : { config: { presence: { key } } },
        );
        channel = joined;
        joined
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'talk_phase' },
            (change) => handlers.onPhaseRow(change.new),
          )
          // On a cold start the database feed is ready after the join: a change in between is never
          // delivered, so re-read when the server confirms it.
          .on('system', {}, (message: unknown) => {
            if (typeof message !== 'object' || message === null) return;
            const { extension, status } = message as Record<string, unknown>;
            if (extension === 'postgres_changes' && status === 'ok') handlers.onSubscribed();
          })
          // shortcut: anyone with the publishable key can join and inflate the count; accepted as
          // cosmetic, it decides nothing (DV-03).
          .on('presence', { event: 'sync' }, () =>
            handlers.onConnectedDevicesChange(Object.keys(joined.presenceState()).length),
          )
          .subscribe((status) => {
            if (status !== 'SUBSCRIBED') return;
            handlers.onSubscribed();
            if (key !== null) void joined.track({});
          });
      });
      return () => {
        closed = true;
        if (channel) void client.removeChannel(channel);
      };
    },
    // Anything but a literal true is a wrong code: the server answers a boolean.
    checkPresenterCode: async (code) => (await call('presenter_check', { code })) === true,
    setPhase: async (code, from, to) => {
      await call('presenter_set_phase', { code, from_phase: from, next_phase: to });
    },
    closePhase: async (code, from) => {
      await call('presenter_close_phase', { code, from_phase: from });
    },
    resetTalk: async (code) => {
      await call('presenter_reset', { code });
    },
    castVote: async (deviceId, ballot, choice) => {
      await call('cast_vote', { device_id: deviceId, ballot, choice });
    },
    // Anything but a string means no vote: the server answers text or null.
    fetchMyVote: async (deviceId, ballot) => {
      const choice = await call('my_vote', { device_id: deviceId, ballot });
      return typeof choice === 'string' ? choice : null;
    },
    fetchTally: async (code, ballot) => parseTally(await call('presenter_tally', { code, ballot })),
    // shortcut: one reaction per second is enforced only on the phone, not server-side (issue #8
    // criterion left open: the preview shares the production database). Add a server function
    // before this is ever merged.
    sendReaction: (reaction) => {
      // A lost reaction is not worth an error on screen.
      client
        .channel(reactionsChannel)
        .httpSend(reactionEvent, { reaction })
        .catch(() => undefined);
    },
    listenReactions(onReaction) {
      const channel = client
        .channel(reactionsChannel)
        .on('broadcast', { event: reactionEvent }, ({ payload }: { payload: unknown }) => {
          // Trust boundary: anyone with the publishable key can broadcast anything.
          const reaction = (payload as { reaction?: unknown } | null)?.reaction;
          if (isReaction(reaction)) onReaction(reaction);
        })
        .subscribe();
      return () => void client.removeChannel(channel);
    },
  };
}

// Trust boundary: keeps only the rows shaped like the server function's (choice, votes).
function parseTally(rows: unknown): Tally {
  const tally: Tally = {};
  if (!Array.isArray(rows)) return tally;
  for (const row of rows as unknown[]) {
    if (typeof row !== 'object' || row === null) continue;
    const { choice, votes } = row as Record<string, unknown>;
    if (typeof choice === 'string' && typeof votes === 'number') tally[choice] = votes;
  }
  return tally;
}

// Presence state is visible to every phone: publish a one-way hash, never the device id that
// identifies the device's votes. Without WebCrypto (non-secure context) the key is '', the
// library default, and the server assigns a random key per connection: the tab still counts.
export async function presenceKeyFor(deviceId: string): Promise<string> {
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(deviceId));
    return toHex(new Uint8Array(digest));
  } catch {
    return '';
  }
}

let defaultBackend: TalkBackend | undefined;

// Created on first use, so importing a screen never needs the environment.
export function getTalkBackend(): TalkBackend {
  if (!defaultBackend) {
    const { supabaseUrl, supabaseKey } = loadConfig();
    defaultBackend = createSupabaseTalkBackend(
      createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } }),
    );
  }
  return defaultBackend;
}
