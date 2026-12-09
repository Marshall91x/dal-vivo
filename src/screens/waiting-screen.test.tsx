import { render, screen } from "@testing-library/react-native";

import { copy } from "../copy";
import { WaitingScreen } from "./waiting-screen";

describe("WaitingScreen", () => {
  it("tells the audience the talk is about to start", async () => {
    await render(<WaitingScreen />);

    expect(
      screen.getByRole("header", { name: copy.waiting.title }),
    ).toBeOnTheScreen();
  });

  it("promises anonymous votes deleted after the talk", async () => {
    await render(<WaitingScreen />);

    expect(screen.getByText(copy.waiting.privacy)).toBeOnTheScreen();
  });

  it("shows the app name as a live badge", async () => {
    await render(<WaitingScreen />);

    expect(screen.getByText(copy.appName)).toBeOnTheScreen();
  });
});
