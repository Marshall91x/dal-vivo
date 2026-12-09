// The five fixed live reactions (DV-08).
export const reactions = ['👏', '🔥', '🤯', '😂', '❤️'] as const;
export type Reaction = (typeof reactions)[number];

// Trust boundary: a broadcast payload is whatever any client sent.
export function isReaction(value: unknown): value is Reaction {
  return (reactions as readonly unknown[]).includes(value);
}

const minGapMs = 1000;

// At most one reaction per second per device; refused taps do not restart the second.
export function reactionThrottle(now: () => number = Date.now): () => boolean {
  let last = -Infinity;
  return () => {
    if (now() - last < minGapMs) return false;
    last = now();
    return true;
  };
}
