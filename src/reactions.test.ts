import { parseReaction } from './reactions';

describe('parseReaction', () => {
  it('accepts only the fixed emoji', () => {
    expect(parseReaction({ emoji: '🔥' })).toBe('🔥');
    expect(parseReaction({ emoji: '💩' })).toBeNull();
    expect(parseReaction('🔥')).toBeNull();
    expect(parseReaction(null)).toBeNull();
  });
});
