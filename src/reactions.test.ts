import { createReactionBatcher, parseReactions } from "./reactions";

describe("createReactionBatcher", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("groups taps into one message per second, without dropping any", () => {
    const send = jest.fn();
    const batcher = createReactionBatcher(send);
    batcher.tap("🔥");
    batcher.tap("🔥");
    batcher.tap("👏");
    jest.advanceTimersByTime(0);
    expect(send).toHaveBeenCalledWith({ "🔥": 2, "👏": 1 });
    batcher.tap("😂");
    jest.advanceTimersByTime(999);
    expect(send).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    expect(send).toHaveBeenLastCalledWith({ "😂": 1 });
  });

  it("caps each emoji at 10 per message", () => {
    const send = jest.fn();
    const batcher = createReactionBatcher(send);
    for (let i = 0; i < 15; i++) batcher.tap("❤️");
    jest.advanceTimersByTime(0);
    expect(send).toHaveBeenCalledWith({ "❤️": 10 });
  });
});

describe("parseReactions", () => {
  it("accepts the five emojis with counts 1..10", () => {
    expect(parseReactions({ "🔥": 4, "🤯": 10 })).toEqual({
      "🔥": 4,
      "🤯": 10,
    });
  });
  it.each([
    null,
    [],
    {},
    { "💩": 1 },
    { "🔥": 0 },
    { "🔥": 11 },
    { "🔥": 1.5 },
    { "🔥": "2" },
  ])("rejects %p", (payload) => expect(parseReactions(payload)).toBeNull());
});
