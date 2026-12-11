// Live reactions (DV-08): fixed emojis, taps grouped on the phone, validated on the big screen.
export const reactionEmojis = ['👏', '🔥', '🤯', '😂', '❤️'] as const;
export type ReactionEmoji = (typeof reactionEmojis)[number];
export type ReactionCounts = Partial<Record<ReactionEmoji, number>>;

export const batchMs = 500;
export const maxPerMessage = 10;

// Trust boundary: anyone with the publishable key can broadcast, so keep only the 5 emojis with
// integer counts from 1 to 10; anything else drops the whole message.
export function parseReactionCounts(payload: unknown): ReactionCounts | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
  const entries = Object.entries(payload as Record<string, unknown>);
  if (entries.length === 0) return null;
  const counts: ReactionCounts = {};
  for (const [emoji, count] of entries) {
    if (!(reactionEmojis as readonly string[]).includes(emoji)) return null;
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > maxPerMessage)
      return null;
    counts[emoji as ReactionEmoji] = count;
  }
  return counts;
}

// Groups taps into at most one message every 500 ms; no tap is dropped: above 10 per emoji the
// rest waits for the next message.
export function createReactionBatcher(send: (counts: ReactionCounts) => void) {
  const pending: ReactionCounts = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    timer = undefined;
    const message: ReactionCounts = {};
    for (const emoji of reactionEmojis) {
      const count = pending[emoji] ?? 0;
      if (count === 0) continue;
      message[emoji] = Math.min(count, maxPerMessage);
      if (count > maxPerMessage) pending[emoji] = count - maxPerMessage;
      else delete pending[emoji];
    }
    if (Object.keys(message).length === 0) return;
    send(message);
    // The window restarts after each message, so leftovers keep the 500 ms spacing.
    timer = setTimeout(flush, batchMs);
  };
  return {
    tap(emoji: ReactionEmoji) {
      pending[emoji] = (pending[emoji] ?? 0) + 1;
      timer ??= setTimeout(flush, batchMs);
    },
    dispose() {
      clearTimeout(timer);
    },
  };
}
