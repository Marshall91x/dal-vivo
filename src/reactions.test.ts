import { createReactionBatcher, parseReactionCounts } from './reactions';

describe('createReactionBatcher', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('groups taps into one message every 500 ms at most, with the count per emoji', () => {
    const send = jest.fn();
    const batcher = createReactionBatcher(send);

    batcher.tap('🔥');
    batcher.tap('🔥');
    batcher.tap('👏');
    jest.advanceTimersByTime(499);
    expect(send).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenLastCalledWith({ '🔥': 2, '👏': 1 });

    batcher.tap('😂');
    jest.advanceTimersByTime(499);
    expect(send).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    expect(send).toHaveBeenLastCalledWith({ '😂': 1 });
  });

  it('caps each emoji at 10 per message and sends the rest later, dropping nothing', () => {
    const send = jest.fn();
    const batcher = createReactionBatcher(send);

    for (let i = 0; i < 23; i++) batcher.tap('❤️');
    jest.advanceTimersByTime(1500);

    expect(send.mock.calls).toEqual([[{ '❤️': 10 }], [{ '❤️': 10 }], [{ '❤️': 3 }]]);
  });

  it('sends nothing after dispose', () => {
    const send = jest.fn();
    const batcher = createReactionBatcher(send);
    batcher.tap('🤯');
    batcher.dispose();
    jest.advanceTimersByTime(1000);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('parseReactionCounts', () => {
  it('keeps the 5 emojis with integer counts from 1 to 10', () => {
    expect(parseReactionCounts({ '🔥': 4, '👏': 10 })).toEqual({
      '🔥': 4,
      '👏': 10,
    });
  });

  it.each([
    null,
    'x',
    [],
    {},
    { '💩': 1 },
    { '🔥': 0 },
    { '🔥': 11 },
    { '🔥': 1.5 },
    { '🔥': '1' },
  ])('refuses %p', (payload) => expect(parseReactionCounts(payload)).toBeNull());
});
