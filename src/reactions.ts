// Live reactions (DV-08): five fixed emoji, sent over Realtime broadcast and never stored.
export const reactions = ['👏', '🔥', '🤯', '😂', '❤️'] as const;

export type Reaction = (typeof reactions)[number];

// Trust boundary: broadcast payloads come from any client.
export const isReaction = (value: unknown): value is Reaction =>
  reactions.includes(value as Reaction);

// shortcut: one reaction a second per device is enforced only on the phone; the backend limit
// of issue #8 is still open (broadcast has no server-side rate limit per device).
export function reactionLimiter(now: () => number = Date.now) {
  let last = -Infinity;
  return () => {
    const t = now();
    if (t - last < 1000) return false;
    last = t;
    return true;
  };
}
