import { act, render, screen } from "@testing-library/react-native";

import { fakeTalkBackend } from "../testing/fake-talk-backend";
import { FlyingReactions } from "./flying-reactions";

describe("FlyingReactions", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("keeps a flight through re-renders and removes it only when its animation ends", async () => {
    const { backend, react } = fakeTalkBackend();
    const view = await render(<FlyingReactions backend={backend} />);
    await act(async () => react({ "🔥": 3 }));
    expect(screen.getAllByTestId("flying-reaction")).toHaveLength(3);
    await view.rerender(<FlyingReactions backend={backend} />);
    await act(async () => jest.advanceTimersByTime(1500));
    expect(screen.getAllByTestId("flying-reaction")).toHaveLength(3);
    // Longest possible flight: 1000 ms stagger + 3600 ms duration.
    await act(async () => jest.advanceTimersByTime(3200));
    expect(screen.queryAllByTestId("flying-reaction")).toHaveLength(0);
  });

  it("shows at most 40 emoji at once and drops the rest", async () => {
    const { backend, react } = fakeTalkBackend();
    await render(<FlyingReactions backend={backend} />);
    await act(async () => {
      for (let i = 0; i < 5; i++) react({ "👏": 10 });
    });
    expect(screen.getAllByTestId("flying-reaction")).toHaveLength(40);
  });
});
