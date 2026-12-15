export const reactionEmojis = ['👏', '🔥', '🤯', '😂', '❤️'] as const;
export type ReactionEmoji = (typeof reactionEmojis)[number];
export type ReactionBatch = Partial<Record<ReactionEmoji, number>>;

// Per emoji per message; taps beyond it wait for the next message, never dropped.
export const maxPerEmoji = 10;
// One message per second at most from each phone (user decision, within the issue's 500 ms floor).
export const flushMs = 1000;

// Trust boundary: anyone with the publishable key can broadcast on the reactions channel.
export function parseReactionBatch(payload: unknown): ReactionBatch | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
  const batch: ReactionBatch = {};
  for (const [emoji, count] of Object.entries(payload as Record<string, unknown>)) {
    if (!(reactionEmojis as readonly string[]).includes(emoji)) return null;
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > maxPerEmoji) {
      return null;
    }
    batch[emoji as ReactionEmoji] = count;
  }
  return Object.keys(batch).length > 0 ? batch : null;
}

// Groups taps and sends at most one batch every `flushMs`; the excess over the cap carries over.
export function createTapBatcher(send: (batch: ReactionBatch) => void) {
  const pending = new Map<ReactionEmoji, number>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    timer = undefined;
    if (pending.size === 0) return;
    const batch: ReactionBatch = {};
    for (const [emoji, count] of pending) {
      const sent = Math.min(count, maxPerEmoji);
      batch[emoji] = sent;
      if (count > sent) pending.set(emoji, count - sent);
      else pending.delete(emoji);
    }
    send(batch);
    // Keep the cadence while something is left or new taps arrive.
    timer = setTimeout(flush, flushMs);
  };
  return {
    tap(emoji: ReactionEmoji) {
      pending.set(emoji, (pending.get(emoji) ?? 0) + 1);
      if (!timer) flush();
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
