export const reactionEmojis = ["👏", "🔥", "🤯", "😂", "❤️"] as const;
export type ReactionEmoji = (typeof reactionEmojis)[number];
export type ReactionCounts = Partial<Record<ReactionEmoji, number>>;

export const maxPerEmoji = 10;
// User instruction (talk of 17/12): at most one message per second per phone; the issue says 500 ms.
export const flushMs = 1000;

// Trust boundary: only the 5 emojis, integer counts 1..10; anything else yields null.
export function parseReactions(payload: unknown): ReactionCounts | null {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload))
    return null;
  const counts: ReactionCounts = {};
  for (const [emoji, count] of Object.entries(
    payload as Record<string, unknown>,
  )) {
    if (!(reactionEmojis as readonly string[]).includes(emoji)) return null;
    if (
      typeof count !== "number" ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > maxPerEmoji
    )
      return null;
    counts[emoji as ReactionEmoji] = count;
  }
  return Object.keys(counts).length > 0 ? counts : null;
}

// Groups taps: no tap is dropped, at most one message per `flushMs`, capped per emoji.
export function createReactionBatcher(send: (counts: ReactionCounts) => void) {
  let pending: ReactionCounts = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastSent = -Infinity;
  const flush = () => {
    timer = undefined;
    lastSent = Date.now();
    const counts = pending;
    pending = {};
    send(counts);
  };
  return {
    tap(emoji: ReactionEmoji) {
      pending[emoji] = Math.min((pending[emoji] ?? 0) + 1, maxPerEmoji);
      if (timer === undefined)
        timer = setTimeout(flush, Math.max(0, lastSent + flushMs - Date.now()));
    },
    dispose() {
      clearTimeout(timer);
    },
  };
}
