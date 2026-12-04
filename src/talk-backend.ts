import { createClient, type SupabaseClient } from '@supabase/supabase-js';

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
      // Presence keyed by device id: several tabs on one phone count once (SPEC S11).
      const channel = client.channel('talk', { config: { presence: { key: deviceId } } });
      channel
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'talk_phase' }, (change) =>
          handlers.onPhaseRow(change.new),
        )
        .on('presence', { event: 'sync' }, () =>
          handlers.onConnectedDevicesChange(Object.keys(channel.presenceState()).length),
        )
        .subscribe((status) => {
          if (status !== 'SUBSCRIBED') return;
          handlers.onSubscribed();
          void channel.track({});
        });
      return () => void client.removeChannel(channel);
    },
  };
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
