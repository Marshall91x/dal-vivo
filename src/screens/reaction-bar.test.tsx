import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { fakeTalkBackend } from "../testing/fake-talk-backend";
import { ReactionBar } from "./reaction-bar";

it("sends grouped taps with their count per emoji", async () => {
  jest.useFakeTimers();
  const { backend } = fakeTalkBackend();
  await render(<ReactionBar backend={backend} />);
  await act(async () => fireEvent.press(screen.getByLabelText("Manda 🔥")));
  await act(async () => jest.advanceTimersByTime(0));
  await act(async () => fireEvent.press(screen.getByLabelText("Manda 🔥")));
  await act(async () => fireEvent.press(screen.getByLabelText("Manda 🔥")));
  await act(async () => jest.advanceTimersByTime(1000));
  expect(backend.sendReactions.mock.calls).toEqual([
    [{ "🔥": 1 }],
    [{ "🔥": 2 }],
  ]);
  jest.useRealTimers();
});
