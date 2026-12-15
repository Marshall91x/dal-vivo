import { act, render, screen } from "@testing-library/react-native";

import { fakeTalkBackend } from "../testing/fake-talk-backend";
import { baseFlightMs, maxFlights, ReactionSky } from "./reaction-sky";

describe("ReactionSky", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("keeps a flying emoji through re-renders and removes it only when the flight ends", async () => {
    const { backend, react } = fakeTalkBackend();
    const { rerender } = await render(<ReactionSky backend={backend} />);

    await act(async () => react({ "🔥": 3 }));
    await act(async () => jest.advanceTimersByTime(500));
    expect(
      screen.getAllByTestId("flying-reaction", { includeHiddenElements: true }),
    ).toHaveLength(3);

    await rerender(<ReactionSky backend={backend} />);
    await act(async () => react({ "👏": 1 }));
    await act(async () => jest.advanceTimersByTime(baseFlightMs / 2));
    expect(
      screen.getAllByTestId("flying-reaction", { includeHiddenElements: true }),
    ).toHaveLength(4);

    await act(async () => jest.advanceTimersByTime(baseFlightMs * 2));
    expect(
      screen.queryAllByTestId("flying-reaction", {
        includeHiddenElements: true,
      }),
    ).toHaveLength(0);
  });

  it("drops new emojis beyond 40 in flight", async () => {
    const { backend, react } = fakeTalkBackend();
    await render(<ReactionSky backend={backend} />);

    await act(async () => {
      for (let i = 0; i < 5; i++) react({ "🔥": 10 });
    });
    await act(async () => jest.advanceTimersByTime(500));

    expect(
      screen.getAllByTestId("flying-reaction", { includeHiddenElements: true }),
    ).toHaveLength(maxFlights);
  });
});
