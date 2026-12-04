import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';

import { loadConfig } from './config';

export type TalkHandlers = {
  onPhaseRow: (row: unknown) => void;
  // Fires on the first join and again after every rejoin, e.g. when the network comes back.
  onSubscribed: () => void;
  onConnectedDevicesChange: (count: number) => void;
};

// The narrow seam between the screens and Supabase, so the sync logic is testable without network.
export type TalkBackend = {
  fetchPhaseRow: () => Promise<unknown>;
  connect: (deviceId: string, handlers: TalkHandlers) => () => void;
};

export function createSupabaseTalkBackend(client: SupabaseClient): TalkBackend {
  return {
    async fetchPhaseRow() {
      const { data, error } = await client
        .from('talk_phase')
        .select('phase, revision')
        .eq('id', 1)
        .single();
      if (error) throw error;
      return data;
    },
    connect(deviceId, handlers) {
      let channel: RealtimeChannel | undefined;
      let closed = false;
      void presenceKeyFor(deviceId).then((key) => {
        if (closed) return;
        // Keyed per device so several tabs on one phone count once (SPEC S11).
        const joined = client.channel('talk', { config: { presence: { key } } });
        channel = joined;
        joined
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'talk_phase' },
            (change) => handlers.onPhaseRow(change.new),
          )
          .on('presence', { event: 'sync' }, () =>
            handlers.onConnectedDevicesChange(Object.keys(joined.presenceState()).length),
          )
          .subscribe((status) => {
            if (status !== 'SUBSCRIBED') return;
            handlers.onSubscribed();
            void joined.track({});
          });
      });
      return () => {
        closed = true;
        if (channel) void client.removeChannel(channel);
      };
    },
  };
}

// Presence state is visible to every phone: publish a one-way hash, never the device id that
// identifies the device's votes. Without WebCrypto (non-secure context) the server picks a random
// per-connection key, so that tab still counts, just not deduplicated.
export async function presenceKeyFor(deviceId: string): Promise<string | undefined> {
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(deviceId));
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return undefined;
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
