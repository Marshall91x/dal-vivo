import { createTapBatcher, flushMs, parseReactionBatch } from './reactions';

describe('createTapBatcher', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('sends the first tap at once, then groups taps into one message per interval', () => {
    const send = jest.fn();
    const batcher = createTapBatcher(send);

    batcher.tap('🔥');
    expect(send).toHaveBeenLastCalledWith({ '🔥': 1 });

    batcher.tap('🔥');
    batcher.tap('🔥');
    batcher.tap('👏');
    jest.advanceTimersByTime(flushMs - 1);
    expect(send).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(1);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenLastCalledWith({ '🔥': 2, '👏': 1 });
  });

  it('caps each emoji at 10 per message and carries the rest over, dropping no tap', () => {
    const send = jest.fn();
    const batcher = createTapBatcher(send);
    batcher.tap('😂');
    for (let i = 0; i < 13; i++) batcher.tap('😂');

    jest.advanceTimersByTime(flushMs);
    expect(send).toHaveBeenLastCalledWith({ '😂': 10 });
    jest.advanceTimersByTime(flushMs);
    expect(send).toHaveBeenLastCalledWith({ '😂': 3 });
    jest.advanceTimersByTime(flushMs * 3);
    expect(send).toHaveBeenCalledTimes(3);
  });
});

describe('parseReactionBatch', () => {
  it('accepts only the five emojis with integer counts from 1 to 10', () => {
    expect(parseReactionBatch({ '🔥': 4, '❤️': 10 })).toEqual({ '🔥': 4, '❤️': 10 });
    expect(parseReactionBatch({ '💩': 1 })).toBeNull();
    expect(parseReactionBatch({ '🔥': 11 })).toBeNull();
    expect(parseReactionBatch({ '🔥': 0 })).toBeNull();
    expect(parseReactionBatch({ '🔥': 1.5 })).toBeNull();
    expect(parseReactionBatch({ '🔥': '3' })).toBeNull();
    expect(parseReactionBatch({})).toBeNull();
    expect(parseReactionBatch(null)).toBeNull();
    expect(parseReactionBatch([1])).toBeNull();
  });
});
