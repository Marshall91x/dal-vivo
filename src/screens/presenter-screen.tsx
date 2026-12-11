import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { renderSVG } from "uqr";

import logo from "../../assets/software-industriale-logo.png";

import { ballots, type Ballot, type BallotId, type Tally } from "../ballots";
import { copy } from "../copy";
import { phases, type Phase } from "../phase";
import type { Reaction } from "../reactions";
import type { TalkBackend } from "../talk-backend";
import brand from "../theme/brand.json";
import { useTalk } from "../use-talk";
import { ConnectingScreen } from "./connecting-screen";
import { RevealSentence } from "./reveal-screen";

// Retry delay for a code check that failed for the network.
const retryMs = 3000;
// How often the big screen reads the vote count: the phones cannot read the votes, so no realtime.
const tallyMs = 2000;

type Props = {
  backend: TalkBackend;
  code: string;
  // Where the audience joins: the origin of this very page, production or a PR preview.
  publicUrl: string;
  onInvalidCode: () => void;
};

// The big screen (SPEC S2, S4, S11). The commands are visible to anyone who reads the bundle:
// what protects the talk is the server, which refuses them without the code.
export function PresenterScreen({
  backend,
  code,
  publicUrl,
  onInvalidCode,
}: Props) {
  const [valid, setValid] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const check = () =>
      backend.checkPresenterCode(code).then(
        (ok) => {
          if (!active) return;
          setValid(ok);
          if (!ok) onInvalidCode();
        },
        // Network failure: keep connecting and ask again, no action needed mid-talk.
        () => {
          if (active) retry = setTimeout(check, retryMs);
        },
      );
    void check();
    return () => {
      active = false;
      clearTimeout(retry);
    };
  }, [backend, code, onInvalidCode]);

  if (valid === null) return <ConnectingScreen />;
  if (!valid) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-6">
        <Text
          accessibilityRole="header"
          className="text-center text-3xl font-bold text-text"
        >
          {copy.presenter.invalidLink}
        </Text>
      </View>
    );
  }
  return (
    <PresenterConsole backend={backend} code={code} publicUrl={publicUrl} />
  );
}

function PresenterConsole({
  backend,
  code,
  publicUrl,
}: Omit<Props, "onInvalidCode">) {
  // null: the big screen follows the talk without counting itself (SPEC S11).
  const [flying, setFlying] = useState<
    { id: number; emoji: Reaction; right: number }[]
  >([]);
  const nextId = useRef(0);
  const { phase, closed, connectedDevices, refresh } = useTalk(
    backend,
    null,
    (emoji) =>
      setFlying((current) => [
        ...current,
        { id: nextId.current++, emoji, right: 16 + Math.random() * 64 },
      ]),
  );
  const land = (id: number) =>
    setFlying((current) => current.filter((item) => item.id !== id));
  const [askingReset, setAskingReset] = useState(false);
  const [failed, setFailed] = useState(false);
  const ballot = phase === null ? undefined : ballots[phase];
  const tally = useTally(backend, code, ballot?.id, closed);
  // One command at a time. Safety comes from the server, which refuses a command sent from a
  // stale phase; this only keeps the screen readable while a command is in flight.
  const [busy, setBusy] = useState(false);

  if (phase === null) return <ConnectingScreen />;

  const index = phases.indexOf(phase);
  // shortcut: a request that never settles keeps the commands disabled; reloading the page recovers
  // (the code stays in the tab). Add a timeout if the venue network proves that flaky.
  const run = (command: () => Promise<void>) => {
    setBusy(true);
    setAskingReset(false);
    setFailed(false);
    command()
      // Refused, or the reply was lost (the server may still have applied it).
      .catch(() => setFailed(true))
      // Show the phase the server has before the next command: realtime may come later or never.
      .then(() => refresh().catch(() => undefined))
      .finally(() => setBusy(false));
  };
  const goTo = (target: Phase | undefined) =>
    target && run(() => backend.setPhase(code, phase, target));
  const canClose = !closed && (phase === "survey" || phase === "candidates");

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="grow items-center justify-center gap-6 p-6"
      >
        {/* The talk's brand, on the big screen only (DV-09). */}
        <Image
          source={logo}
          accessible
          accessibilityRole="image"
          accessibilityLabel={copy.presenter.logo}
          // Sized by style like the QR (className does not reach Image); the PNG is 1140×208.
          style={{ width: 440, height: 80 }}
          resizeMode="contain"
        />
        {phase === "waiting" ? (
          <>
            <Text className="text-xl font-bold uppercase tracking-widest text-accent-alt">
              {copy.phaseTitles.waiting}
            </Text>
            <Text
              accessibilityRole="header"
              className="text-center text-4xl font-extrabold text-text"
            >
              {copy.presenter.scanHint}
            </Text>
            <JoinQr url={publicUrl} />
            <Text className="text-center text-3xl font-bold text-accent-alt">
              {new URL(publicUrl).host}
            </Text>
            {/* Only here (S11): the voting phases show the vote count instead. */}
            <Text className="text-2xl text-text">
              {copy.presenter.connectedDevices(connectedDevices)}
            </Text>
            <Text className="text-center text-xl text-muted">
              {copy.waiting.privacy}
            </Text>
          </>
        ) : phase === "reveal" ? (
          <RevealSentence />
        ) : (
          <Text
            accessibilityRole="header"
            className="text-center text-6xl font-extrabold text-text"
          >
            {copy.phaseTitles[phase]}
          </Text>
        )}
        {ballot && <VoteTally ballot={ballot} tally={tally} closed={closed} />}
        {closed && (
          <Text className="text-2xl font-bold text-accent-alt">
            {copy.presenter.closed}
          </Text>
        )}

        {askingReset ? (
          <View className="items-center gap-4">
            {/* An alert: it replaces the focused button, so screen readers must announce it. */}
            <Text
              accessibilityRole="alert"
              className="text-center text-xl text-text"
            >
              {copy.presenter.resetQuestion}
            </Text>
            <View className="flex-row flex-wrap justify-center gap-3">
              <Command
                label={copy.presenter.resetConfirm}
                onPress={() => run(() => backend.resetTalk(code))}
              />
              <Command
                label={copy.presenter.resetCancel}
                onPress={() => setAskingReset(false)}
              />
            </View>
          </View>
        ) : (
          <View className="flex-row flex-wrap justify-center gap-3">
            <Command
              label={copy.presenter.previous}
              disabled={busy || index === 0}
              onPress={() => goTo(phases[index - 1])}
            />
            <Command
              label={copy.presenter.next}
              disabled={busy || index === phases.length - 1}
              onPress={() => goTo(phases[index + 1])}
            />
            <Command
              label={copy.presenter.close}
              disabled={busy || !canClose}
              onPress={() => run(() => backend.closePhase(code, phase))}
            />
            <Command
              label={copy.presenter.reset}
              disabled={busy}
              onPress={() => setAskingReset(true)}
            />
          </View>
        )}
        {/* Always mounted: screen readers skip a live region inserted together with its text. */}
        <Text
          testID="command-status"
          accessibilityLiveRegion="polite"
          className="text-center text-xl text-accent-alt"
        >
          {failed ? copy.presenter.commandFailed : ""}
        </Text>
      </ScrollView>
      {/* Right-edge lane, above the content but outside the centered results (DV-08). */}
      {flying.map((item) => (
        <FlyingReaction key={item.id} {...item} onDone={land} />
      ))}
    </View>
  );
}

// Rises from the bottom and fades out; then it is dropped, nothing is kept (DV-08).
type FlyingProps = {
  id: number;
  emoji: Reaction;
  right: number;
  onDone: (id: number) => void;
};

function FlyingReaction({ id, emoji, right, onDone }: FlyingProps) {
  const { height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 3000,
      useNativeDriver: false,
    });
    animation.start(() => onDone(id));
    return () => animation.stop();
  }, [progress, onDone, id]);
  return (
    <Animated.Text
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{
        position: "absolute",
        bottom: 0,
        right,
        fontSize: 48,
        opacity: progress.interpolate({
          inputRange: [0, 0.7, 1],
          outputRange: [1, 1, 0],
        }),
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -height * 0.8],
            }),
          },
        ],
      }}
    >
      {emoji}
    </Animated.Text>
  );
}

// Reads the tally now and every few seconds while a ballot is on screen; also right after closing,
// so the percentages start from the final count. A failed read keeps the last count.
function useTally(
  backend: TalkBackend,
  code: string,
  ballot: BallotId | undefined,
  closed: boolean,
): Tally {
  // Tagged with its ballot, so another ballot never shows these counts, even for a moment.
  const [last, setLast] = useState<{ ballot: BallotId; tally: Tally } | null>(
    null,
  );
  useEffect(() => {
    if (!ballot) return;
    let active = true;
    const read = () =>
      backend.fetchTally(code, ballot).then(
        (tally) => active && setLast({ ballot, tally }),
        () => undefined,
      );
    void read();
    const timer = setInterval(read, tallyMs);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [backend, code, ballot, closed]);
  return last && last.ballot === ballot ? last.tally : {};
}

// Live count while the phase is open, the split only once it is closed (SPEC S9).
function VoteTally({
  ballot,
  tally,
  closed,
}: {
  ballot: Ballot;
  tally: Tally;
  closed: boolean;
}) {
  const total = ballot.options.reduce(
    (sum, { id }) => sum + (tally[id] ?? 0),
    0,
  );
  return (
    <View className="w-full max-w-3xl items-center gap-4">
      <Text className="text-center text-3xl text-text">{ballot.question}</Text>
      <Text className="text-4xl font-extrabold text-accent-alt">
        {copy.presenter.votes(total)}
      </Text>
      {closed &&
        ballot.options.map(({ id, label }) => {
          const percent =
            total === 0 ? 0 : Math.round(((tally[id] ?? 0) / total) * 100);
          return (
            <View
              key={id}
              accessible
              accessibilityLabel={copy.presenter.optionShare(label, percent)}
              className="w-full gap-1"
            >
              <View className="flex-row justify-between">
                <Text className="text-2xl text-text">{label}</Text>
                <Text className="text-2xl font-bold text-text">{percent}%</Text>
              </View>
              <View className="h-4 w-full rounded-full bg-surface">
                <View
                  className="h-4 rounded-full bg-accent"
                  style={{ width: `${percent}%` }}
                />
              </View>
            </View>
          );
        })}
    </View>
  );
}

type CommandProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

function Command({ label, onPress, disabled = false }: CommandProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={`min-h-14 justify-center rounded-xl border border-border bg-surface px-6 ${disabled ? "opacity-40" : ""}`}
    >
      <Text className="text-xl font-bold text-text">{label}</Text>
    </Pressable>
  );
}

// Light modules on the brand's text color: scanners need a light quiet zone around the code.
function JoinQr({ url }: { url: string }) {
  const { width, height } = useWindowDimensions();
  // Huge, but the whole waiting column (logo, titles, URL, buttons: ~520 px) must fit without scrolling.
  const size = Math.round(Math.min(width * 0.55, height - 540));
  const svg = renderSVG(url, {
    border: 4,
    whiteColor: brand.colors.text,
    blackColor: brand.colors.background,
  });
  return (
    <Image
      accessibilityLabel={copy.presenter.scanHint}
      // Raw SVG on purpose: react-native-web encodes utf8 SVG data URIs itself.
      source={{ uri: `data:image/svg+xml;utf8,${svg}` }}
      style={{ width: size, height: size }}
    />
  );
}
