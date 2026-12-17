import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Dimensions } from "react-native";

import { ballots, type Ballot } from "../ballots";
import { copy } from "../copy";
import { fakeTalkBackend } from "../testing/fake-talk-backend";
import { VoteScreen } from "./vote-screen";

const survey = ballots.survey as Ballot;
const options = Object.values(copy.survey.options);

async function voteScreen(
  closed = false,
  myVote: Promise<string | null> = Promise.resolve(null),
) {
  const fake = fakeTalkBackend();
  fake.backend.fetchMyVote.mockReturnValue(myVote);
  const view = await render(
    <VoteScreen
      backend={fake.backend}
      deviceId="device-1"
      ballot={survey}
      closed={closed}
    />,
  );
  const close = () =>
    view.rerender(
      <VoteScreen
        backend={fake.backend}
        deviceId="device-1"
        ballot={survey}
        closed
      />,
    );
  await act(async () => {});
  return { ...fake, close };
}
const option = (name: string) => screen.getByRole("radio", { name });
const vote = async (name: string) => {
  await act(async () => fireEvent.press(option(name)));
  await act(async () => {});
};

describe("VoteScreen", () => {
  it("asks the question with its four options as one radio group", async () => {
    await voteScreen();

    expect(
      screen.getByRole("header", { name: copy.survey.question }),
    ).toBeOnTheScreen();
    // Not `accessible` (that would merge the radios), so RNTL finds the group by label, not role.
    expect(screen.getByLabelText(copy.survey.question)).toHaveProp(
      "accessibilityRole",
      "radiogroup",
    );
    expect(screen.getAllByRole("radio")).toHaveLength(4);
    options.forEach((label) => expect(option(label)).not.toBeChecked());
  });

  it("sends the vote with the device id and says only that it is registered", async () => {
    const { backend } = await voteScreen();

    await vote("Ogni giorno");

    expect(backend.castVote).toHaveBeenCalledWith(
      "device-1",
      "survey",
      "daily",
    );
    expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
    expect(option("Ogni giorno")).toBeChecked();
    expect(option("Mai")).not.toBeChecked();
    expect(backend.fetchTally).not.toHaveBeenCalled();
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it("lets the device change its vote while the phase is open", async () => {
    const { backend } = await voteScreen();

    await vote("Mai");
    await vote("Non posso più farne a meno");

    expect(backend.castVote.mock.calls).toEqual([
      ["device-1", "survey", "never"],
      ["device-1", "survey", "cant_live_without"],
    ]);
    expect(option("Non posso più farne a meno")).toBeChecked();
    expect(option("Mai")).not.toBeChecked();
  });

  it("takes one vote at a time, so the last choice is the one the server keeps", async () => {
    const { backend } = await voteScreen();
    backend.castVote.mockReturnValueOnce(new Promise(() => undefined));

    await vote("Mai");

    options.forEach((label) => expect(option(label)).toBeDisabled());
    expect(screen.queryByText(copy.vote.saved)).toBeNull();
  });

  it("ignores a second tap that lands before the screen updates", async () => {
    const { backend } = await voteScreen();

    await act(async () => {
      fireEvent.press(option("Mai"));
      fireEvent.press(option("Ogni giorno"));
    });

    expect(backend.castVote).toHaveBeenCalledTimes(1);
  });

  it("says when the vote did not go through, without marking it chosen, and accepts it again", async () => {
    const { backend } = await voteScreen();
    await vote("Mai");
    backend.castVote.mockRejectedValueOnce(new Error("offline"));

    await vote("Ogni giorno");
    expect(screen.getByText(copy.vote.failed)).toBeOnTheScreen();
    expect(screen.queryByText(copy.vote.saved)).toBeNull();
    // The server still holds the previous vote.
    expect(option("Ogni giorno")).not.toBeChecked();
    expect(option("Mai")).toBeChecked();

    await vote("Ogni giorno");
    expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
    expect(option("Ogni giorno")).toBeChecked();
  });

  it("takes no more votes once the presenter closes the phase", async () => {
    const { close } = await voteScreen();
    await vote("Qualche volta");

    await act(async () => close());

    expect(screen.getByText(copy.vote.closed)).toBeOnTheScreen();
    expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
    options.forEach((label) => expect(option(label)).toBeDisabled());
  });

  it("opens already closed after a late join, without results", async () => {
    await voteScreen(true);

    expect(screen.getByText(copy.vote.closed)).toBeOnTheScreen();
    options.forEach((label) => expect(option(label)).toBeDisabled());
    expect(screen.queryByText(/%/)).toBeNull();
  });

  describe("after a reload", () => {
    it("shows the vote the server holds for this device", async () => {
      const { backend } = await voteScreen(false, Promise.resolve("daily"));

      expect(backend.fetchMyVote).toHaveBeenCalledWith("device-1", "survey");
      expect(option("Ogni giorno")).toBeChecked();
      expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
    });

    it("shows it on a closed phase too", async () => {
      await voteScreen(true, Promise.resolve("never"));

      expect(option("Mai")).toBeChecked();
      expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
      expect(screen.getByText(copy.vote.closed)).toBeOnTheScreen();
    });

    it("leaves the options empty and votable when the read fails", async () => {
      const { backend } = await voteScreen(
        false,
        Promise.reject(new Error("offline")),
      );

      options.forEach((label) => expect(option(label)).not.toBeChecked());
      await vote("Mai");
      expect(backend.castVote).toHaveBeenCalledWith(
        "device-1",
        "survey",
        "never",
      );
    });

    it("never lets a late read replace a vote cast meanwhile", async () => {
      let answer: (choice: string | null) => void = () => undefined;
      await voteScreen(false, new Promise((resolve) => (answer = resolve)));

      await vote("Mai");
      await act(async () => answer("daily"));

      expect(option("Mai")).toBeChecked();
      expect(option("Ogni giorno")).not.toBeChecked();
    });
  });

  describe("on the candidates ballot", () => {
    const candidates = ballots.candidates as Ballot;
    const { yes, no } = copy.reportCard;
    const row = (label: string, value: string) =>
      screen.getAllByLabelText(copy.reportCard.rowSpoken(label, value));

    async function candidatesScreen() {
      const fake = fakeTalkBackend();
      await render(
        <VoteScreen
          backend={fake.backend}
          deviceId="device-1"
          ballot={candidates}
          closed={false}
        />,
      );
      await act(async () => {});
      return fake;
    }

    it("shows one card per candidate with the six rows of the report card, spoken as words", async () => {
      await candidatesScreen();

      expect(
        screen.getByRole("header", { name: copy.candidates.question }),
      ).toBeOnTheScreen();
      expect(screen.getAllByRole("radio")).toHaveLength(2);
      expect(option("Candidato 1")).toBeOnTheScreen();
      expect(option("Candidato 2")).toBeOnTheScreen();
      expect(row("Il login funziona", yes.spoken)).toHaveLength(2);
      expect(
        row("La chiave d'accesso è cifrata e protetta", no.spoken),
      ).toHaveLength(1);
      expect(
        row("La chiave d'accesso è cifrata e protetta", yes.spoken),
      ).toHaveLength(1);
      expect(row("Test automatici", "4")).toHaveLength(1);
      expect(row("Test automatici", "20")).toHaveLength(1);
      expect(screen.getAllByText(yes.mark)).toHaveLength(6);
      expect(screen.getAllByText(no.mark)).toHaveLength(4);
    });

    const onScreenWidth = async (width: number) => {
      jest
        .spyOn(Dimensions, "get")
        .mockReturnValue({ width, height: 844, scale: 1, fontScale: 1 });
      await candidatesScreen();
    };
    afterEach(() => jest.restoreAllMocks());

    it("puts the cards side by side on a phone, the second one peeking out", async () => {
      await onScreenWidth(390);

      expect(screen.getByTestId("swipe-cards")).toHaveProp("horizontal", true);
      expect(option("Candidato 1").parent).toHaveStyle({ width: 273 });
    });

    it("stacks the cards full width when the text is zoomed to 200%", async () => {
      await onScreenWidth(195);

      expect(screen.queryByTestId("swipe-cards")).toBeNull();
      expect(option("Candidato 1").parent).not.toHaveStyle({ width: 136.5 });
    });

    it("votes a candidate through the same mechanism as the survey", async () => {
      const { backend } = await candidatesScreen();

      await vote("Candidato 2");

      expect(backend.castVote).toHaveBeenCalledWith(
        "device-1",
        "candidates",
        "candidate_2",
      );
      expect(option("Candidato 2")).toBeChecked();
      expect(option("Candidato 1")).not.toBeChecked();
      expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
    });
  });
});
