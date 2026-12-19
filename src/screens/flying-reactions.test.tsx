import { act, render, screen } from "@testing-library/react-native";

import { fakeTalkBackend } from "../testing/fake-talk-backend";
import { FlyingReactions, maxFlying } from "./flying-reactions";

describe("FlyingReactions", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("flies N emoji for N taps, keeps them across re-renders and removes them only when landed", async () => {
    const { backend, react } = fakeTalkBackend();
    const view = await render(<FlyingReactions backend={backend} />);
    await act(() => react({ "🔥": 3 }));
    await act(() => jest.advanceTimersByTime(500));
    expect(screen.getAllByTestId("flying-reaction")).toHaveLength(3);

    await act(() => jest.advanceTimersByTime(1000));
    await view.rerender(<FlyingReactions backend={backend} />);
    await act(() => react({ "👏": 1 }));
    await act(() => jest.advanceTimersByTime(500));
    expect(screen.getAllByTestId("flying-reaction")).toHaveLength(4);

    await act(() => jest.advanceTimersByTime(4000));
    expect(screen.queryAllByTestId("flying-reaction")).toHaveLength(0);
  });

  it("drops new emoji beyond 40 at once", async () => {
    const { backend, react } = fakeTalkBackend();
    await render(<FlyingReactions backend={backend} />);
    await act(() => {
      for (let i = 0; i < 5; i++) react({ "👏": 10 });
    });
    await act(() => jest.advanceTimersByTime(500));
    expect(screen.getAllByTestId("flying-reaction")).toHaveLength(maxFlying);
  });
});
