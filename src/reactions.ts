import { copy } from './copy';

// The five fixed reactions (DV-08); the copy gives each its spoken name.
export type Reaction = keyof typeof copy.reactions;
export const reactions = Object.keys(copy.reactions) as Reaction[];

// One reaction per second per device (DV-08).
export const reactionIntervalMs = 1000;

// Trust boundary: a broadcast payload comes from any client with the publishable key.
export function parseReaction(payload: unknown): Reaction | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const { emoji } = payload as Record<string, unknown>;
  return reactions.includes(emoji as Reaction) ? (emoji as Reaction) : null;
}
