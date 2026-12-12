import { createReactionBatcher, parseReactions } from './reactions';

describe('parseReactions', () => {
  it('keeps the five emoji with whole counts from 1 to 10', () => {
    expect(parseReactions({ '🔥': 4, '👏': 1, '❤️': 10 })).toEqual({
      '🔥': 4,
      '👏': 1,
      '❤️': 10,
    });
  });

  it.each([
    null,
    'x',
    [],
    {},
    { '🔥': 0 },
    { '🔥': 11 },
    { '🔥': 1.5 },
    { '🔥': '2' },
    { '💩': 1 },
    { '🔥': 1, '💩': 1 },
  ])('refuses %p', (payload) => {
    expect(parseReactions(payload)).toBeNull();
  });
});

describe('createReactionBatcher', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('sends the first tap at once, then groups taps into one message every 500 ms', () => {
    const send = jest.fn();
    const batcher = createReactionBatcher(send);

    batcher.tap('🔥');
    expect(send).toHaveBeenCalledWith({ '🔥': 1 });

    batcher.tap('🔥');
    batcher.tap('🔥');
    batcher.tap('👏');
    jest.advanceTimersByTime(499);
    expect(send).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    expect(send).toHaveBeenLastCalledWith({ '🔥': 2, '👏': 1 });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('never drops a tap: above 10 per emoji the rest goes in the next message', () => {
    const send = jest.fn();
    const batcher = createReactionBatcher(send);

    for (let i = 0; i < 25; i++) batcher.tap('🤯');
    jest.advanceTimersByTime(500);
    jest.advanceTimersByTime(500);
    jest.advanceTimersByTime(500);
    jest.advanceTimersByTime(500);

    expect(send.mock.calls.map(([counts]) => counts)).toEqual([
      { '🤯': 1 },
      { '🤯': 10 },
      { '🤯': 10 },
      { '🤯': 4 },
    ]);
  });

  it('sends nothing while idle and sends at once after a quiet interval', () => {
    const send = jest.fn();
    const batcher = createReactionBatcher(send);

    batcher.tap('😂');
    jest.advanceTimersByTime(5000);
    expect(send).toHaveBeenCalledTimes(1);

    batcher.tap('😂');
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('stops its timer when disposed', () => {
    const send = jest.fn();
    const batcher = createReactionBatcher(send);
    batcher.tap('😂');
    batcher.tap('😂');

    batcher.dispose();
    jest.advanceTimersByTime(1000);

    expect(send).toHaveBeenCalledTimes(1);
  });
});
