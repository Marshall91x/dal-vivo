// Live reactions (DV-08): the five fixed emoji and how the phones send them.
export const reactionEmojis = ['👏', '🔥', '🤯', '😂', '❤️'] as const;
export type ReactionEmoji = (typeof reactionEmojis)[number];
export type ReactionCounts = Partial<Record<ReactionEmoji, number>>;

// At most one message per interval; at most this many of one emoji per message.
export const reactionIntervalMs = 500;
const maxPerEmoji = 10;

const isEmoji = (value: string): value is ReactionEmoji =>
  (reactionEmojis as readonly string[]).includes(value);

// Trust boundary: anyone with the publishable key can broadcast. Only the five emoji, whole counts
// from 1 to maxPerEmoji; anything else drops the whole message.
export function parseReactions(payload: unknown): ReactionCounts | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
  const entries = Object.entries(payload as Record<string, unknown>);
  if (entries.length === 0) return null;
  const counts: ReactionCounts = {};
  for (const [emoji, count] of entries) {
    if (!isEmoji(emoji) || !Number.isInteger(count)) return null;
    if ((count as number) < 1 || (count as number) > maxPerEmoji) return null;
    counts[emoji] = count as number;
  }
  return counts;
}

// Groups taps without dropping any: the first tap after a quiet interval leaves at once, the rest
// leave together at most once per interval, the excess above the cap in the following messages.
export function createReactionBatcher(
  send: (counts: ReactionCounts) => void,
  intervalMs = reactionIntervalMs,
) {
  const pending = new Map<ReactionEmoji, number>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    const counts: ReactionCounts = {};
    for (const [emoji, count] of pending) {
      const sent = Math.min(count, maxPerEmoji);
      counts[emoji] = sent;
      if (count > sent) pending.set(emoji, count - sent);
      else pending.delete(emoji);
    }
    send(counts);
  };
  const tick = () => {
    timer = undefined;
    if (pending.size === 0) return;
    flush();
    timer = setTimeout(tick, intervalMs);
  };

  return {
    tap(emoji: ReactionEmoji) {
      pending.set(emoji, (pending.get(emoji) ?? 0) + 1);
      if (timer === undefined) tick();
    },
    dispose() {
      clearTimeout(timer);
    },
  };
}
