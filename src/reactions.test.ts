import { createReactionBatcher, parseReactions } from "./reactions";

describe("createReactionBatcher", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("groups taps into at most one message per second, keeping every tap", () => {
    const send = jest.fn();
    const batcher = createReactionBatcher(send);
    batcher.tap("🔥");
    jest.advanceTimersByTime(0);
    expect(send).toHaveBeenLastCalledWith({ "🔥": 1 });
    batcher.tap("🔥");
    batcher.tap("🔥");
    batcher.tap("👏");
    jest.advanceTimersByTime(999);
    expect(send).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    expect(send).toHaveBeenLastCalledWith({ "🔥": 2, "👏": 1 });
  });

  it("caps each emoji at 10 per message", () => {
    const send = jest.fn();
    const batcher = createReactionBatcher(send);
    for (let i = 0; i < 15; i++) batcher.tap("😂");
    jest.advanceTimersByTime(0);
    expect(send).toHaveBeenCalledWith({ "😂": 10 });
  });
});

describe("parseReactions", () => {
  it("keeps only the 5 emoji with integer counts from 1 to 10", () => {
    expect(
      parseReactions({
        "🔥": 4,
        "👏": 0,
        "😂": 11,
        "❤️": 1.5,
        "💩": 3,
        "🤯": "2",
      }),
    ).toEqual({ "🔥": 4 });
    expect(parseReactions(null)).toEqual({});
  });
});
