export const reactionEmojis = ["👏", "🔥", "🤯", "😂", "❤️"] as const;
export type ReactionEmoji = (typeof reactionEmojis)[number];
export type ReactionCounts = Partial<Record<ReactionEmoji, number>>;

export const maxPerEmoji = 10;
// shortcut: the 1/s limit lives only on the phone; a hand-written client can flood the big
// screen (accepted for the demo, DV-08). Upgrade with a server-side rate limit if it ships.
export const reactionBatchMs = 1000;

// Trust boundary: only the 5 emoji, integer counts from 1 to 10; anything else is dropped.
export function parseReactions(payload: unknown): ReactionCounts {
  const counts: ReactionCounts = {};
  if (typeof payload !== "object" || payload === null) return counts;
  const raw = payload as Record<string, unknown>;
  for (const emoji of reactionEmojis) {
    const n = raw[emoji];
    if (
      typeof n === "number" &&
      Number.isInteger(n) &&
      n >= 1 &&
      n <= maxPerEmoji
    )
      counts[emoji] = n;
  }
  return counts;
}

// Groups taps into at most one message per interval, so no tap is silently lost.
export function createReactionBatcher(
  send: (counts: ReactionCounts) => void,
  intervalMs = reactionBatchMs,
) {
  let pending: ReactionCounts = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastSent = -Infinity;
  const flush = () => {
    timer = undefined;
    if (Object.keys(pending).length === 0) return;
    const counts = pending;
    pending = {};
    lastSent = Date.now();
    send(counts);
  };
  return {
    tap(emoji: ReactionEmoji) {
      pending[emoji] = Math.min((pending[emoji] ?? 0) + 1, maxPerEmoji);
      if (timer) return;
      timer = setTimeout(
        flush,
        Math.max(0, lastSent + intervalMs - Date.now()),
      );
    },
    dispose() {
      clearTimeout(timer);
      timer = undefined;
    },
  };
}
