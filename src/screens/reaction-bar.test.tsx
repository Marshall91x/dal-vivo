import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { copy } from "../copy";
import { fakeTalkBackend } from "../testing/fake-talk-backend";
import { ReactionBar, reactionIntervalMs } from "./reaction-bar";

it("sends grouped taps once per interval", async () => {
  jest.useFakeTimers();
  const { backend } = fakeTalkBackend();
  await render(<ReactionBar backend={backend} />);
  await fireEvent.press(screen.getByLabelText(copy.reactions.send("🔥")));
  await fireEvent.press(screen.getByLabelText(copy.reactions.send("🔥")));
  expect(backend.sendReactions).not.toHaveBeenCalled();
  await act(() => jest.advanceTimersByTime(reactionIntervalMs));
  expect(backend.sendReactions).toHaveBeenCalledWith({ "🔥": 2 });
  jest.useRealTimers();
});
