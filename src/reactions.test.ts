import { isReaction, reactionThrottle, reactions } from './reactions';

describe('reactionThrottle', () => {
  it('allows the first reaction and refuses another within the same second', () => {
    let now = 10_000;
    const tryTake = reactionThrottle(() => now);

    expect(tryTake()).toBe(true);
    now += 999;
    expect(tryTake()).toBe(false);
  });

  it('allows a reaction again once a full second has passed', () => {
    let now = 10_000;
    const tryTake = reactionThrottle(() => now);
    tryTake();

    now += 1000;

    expect(tryTake()).toBe(true);
  });

  it('does not let refused taps push the window forward', () => {
    let now = 10_000;
    const tryTake = reactionThrottle(() => now);
    tryTake();
    now += 600;
    tryTake();

    now += 400;

    expect(tryTake()).toBe(true);
  });
});

describe('isReaction', () => {
  it('accepts only the five fixed emoji', () => {
    expect(reactions).toEqual(['👏', '🔥', '🤯', '😂', '❤️']);
    expect(reactions.every(isReaction)).toBe(true);
    expect(isReaction('💩')).toBe(false);
    expect(isReaction(42)).toBe(false);
  });
});
