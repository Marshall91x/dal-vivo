import { createTapBatcher, parseReactions } from "./reactions";

describe("createTapBatcher", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("groups taps into one message per interval, without dropping any", () => {
    const send = jest.fn();
    const batcher = createTapBatcher(send, 1000);
    batcher.tap("🔥");
    batcher.tap("🔥");
    batcher.tap("👏");
    expect(send).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1000);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({ "🔥": 2, "👏": 1 });
    jest.advanceTimersByTime(5000);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("caps 10 per emoji per message and carries the rest to the next one", () => {
    const send = jest.fn();
    const batcher = createTapBatcher(send, 1000);
    for (let i = 0; i < 13; i++) batcher.tap("❤️");
    jest.advanceTimersByTime(1000);
    expect(send).toHaveBeenLastCalledWith({ "❤️": 10 });
    jest.advanceTimersByTime(1000);
    expect(send).toHaveBeenLastCalledWith({ "❤️": 3 });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("stops sending once disposed", () => {
    const send = jest.fn();
    const batcher = createTapBatcher(send, 1000);
    batcher.tap("😂");
    batcher.dispose();
    jest.advanceTimersByTime(2000);
    expect(send).not.toHaveBeenCalled();
  });
});

describe("parseReactions", () => {
  it("keeps only the five emoji with integer counts from 1 to 10", () => {
    expect(parseReactions({ "🔥": 4, "🤯": 1 })).toEqual({ "🔥": 4, "🤯": 1 });
    expect(
      parseReactions({ "🔥": 11, "👏": 0, "😂": 1.5, x: 3, "❤️": "2" }),
    ).toEqual({});
    expect(parseReactions(null)).toEqual({});
    expect(parseReactions([1])).toEqual({});
  });
});
