export const reactionEmojis = ["👏", "🔥", "🤯", "😂", "❤️"] as const;
export type ReactionEmoji = (typeof reactionEmojis)[number];
export type ReactionCounts = Partial<Record<ReactionEmoji, number>>;

const maxPerEmoji = 10;

// Groups the phone's taps: at most one message per interval, no tap dropped (DV-08).
export function createTapBatcher(
  send: (counts: ReactionCounts) => void,
  intervalMs: number,
) {
  const pending: ReactionCounts = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    timer = undefined;
    const message: ReactionCounts = {};
    for (const emoji of reactionEmojis) {
      const count = pending[emoji] ?? 0;
      if (count === 0) continue;
      message[emoji] = Math.min(count, maxPerEmoji);
      pending[emoji] = count - message[emoji];
    }
    if (Object.keys(message).length === 0) return;
    send(message);
    // Leftovers over the cap go out in the next message.
    if (reactionEmojis.some((emoji) => (pending[emoji] ?? 0) > 0)) {
      timer = setTimeout(flush, intervalMs);
    }
  };
  return {
    tap(emoji: ReactionEmoji) {
      pending[emoji] = (pending[emoji] ?? 0) + 1;
      timer ??= setTimeout(flush, intervalMs);
    },
    dispose() {
      clearTimeout(timer);
    },
  };
}

// Trust boundary: anyone with the publishable key can broadcast on the channel.
export function parseReactions(payload: unknown): ReactionCounts {
  const counts: ReactionCounts = {};
  if (typeof payload !== "object" || payload === null || Array.isArray(payload))
    return counts;
  const raw = payload as Record<string, unknown>;
  for (const emoji of reactionEmojis) {
    const count = raw[emoji];
    if (
      Number.isInteger(count) &&
      (count as number) >= 1 &&
      (count as number) <= maxPerEmoji
    ) {
      counts[emoji] = count as number;
    }
  }
  return counts;
}
