import { isReaction, reactionLimiter } from './reactions';

describe('reactionLimiter', () => {
  it('lets at most one reaction a second through', () => {
    let now = 0;
    const allow = reactionLimiter(() => now);

    expect(allow()).toBe(true);
    now = 999;
    expect(allow()).toBe(false);
    now = 1000;
    expect(allow()).toBe(true);
    now = 1500;
    expect(allow()).toBe(false);
  });
});

describe('isReaction', () => {
  it('accepts only the five fixed emoji', () => {
    expect(isReaction('🔥')).toBe(true);
    expect(isReaction('💩')).toBe(false);
    expect(isReaction({ emoji: '🔥' })).toBe(false);
  });
});
