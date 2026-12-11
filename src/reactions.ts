// Live reactions (DV-08): fixed emoji, sent as Realtime broadcasts and never stored.
export const reactions = ['👏', '🔥', '🤯', '😂', '❤️'] as const;

export type Reaction = (typeof reactions)[number];

// At most one reaction per second per phone.
// shortcut: enforced only on the phone; broadcasts bypass the database, so a hand-written client
// can flood the big screen. Upgrade with a server-side limit (Edge Function or Realtime policy).
export const reactionIntervalMs = 1000;

// Trust boundary: a broadcast payload is anything a client chose to send.
export function parseReaction(payload: unknown): Reaction | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const { emoji } = payload as Record<string, unknown>;
  return reactions.find((reaction) => reaction === emoji) ?? null;
}
