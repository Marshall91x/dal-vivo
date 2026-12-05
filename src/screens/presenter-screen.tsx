import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { renderSVG } from 'uqr';

import { copy } from '../copy';
import { phases, type Phase } from '../phase';
import type { TalkBackend } from '../talk-backend';
import brand from '../theme/brand.json';
import { useTalk } from '../use-talk';
import { ConnectingScreen } from './connecting-screen';

// Retry delay for a check or a read that failed for the network.
const retryMs = 3000;

type Props = {
  backend: TalkBackend;
  code: string;
  // Where the audience joins: the origin of this very page, production or a PR preview.
  publicUrl: string;
  onInvalidCode: () => void;
};

// The big screen (SPEC S2, S4, S11). The commands are visible to anyone who reads the bundle:
// what protects the talk is the server, which refuses them without the code.
export function PresenterScreen({ backend, code, publicUrl, onInvalidCode }: Props) {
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
        <Text accessibilityRole="header" className="text-center text-3xl font-bold text-text">
          {copy.presenter.invalidLink}
        </Text>
      </View>
    );
  }
  return <PresenterConsole backend={backend} code={code} publicUrl={publicUrl} />;
}

function PresenterConsole({ backend, code, publicUrl }: Omit<Props, 'onInvalidCode'>) {
  // null: the big screen follows the talk without counting itself (SPEC S11).
  const { phase, closed, connectedDevices, refresh } = useTalk(backend, null);
  const [askingReset, setAskingReset] = useState(false);
  const [failed, setFailed] = useState(false);
  // One command at a time: two requests in flight could reach the server in either order. The ref
  // locks at once, even before React renders the disabled buttons; the state drives the rendering.
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  // Counts finished commands: it changes every time, even when busy flips within one React batch.
  const [finished, setFinished] = useState(0);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  // Unlock only once a render with the new phase is on screen, so no command starts from a stale one.
  useEffect(() => {
    running.current = false;
  }, [finished]);

  if (phase === null) return <ConnectingScreen />;

  const index = phases.indexOf(phase);
  const run = (command: (code: string) => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setAskingReset(false);
    setFailed(false);
    command(code)
      // A lost reply does not mean the server did nothing: mark the failure, then read either way.
      .catch(() => setFailed(true))
      // Realtime may bring the new phase after the reply: read it now, and again until it comes,
      // so the next command never starts from a stale phase.
      .then(readUntilApplied)
      .finally(() => {
        setBusy(false);
        setFinished((count) => count + 1);
      });
  };
  const readUntilApplied = (): Promise<void> =>
    mounted.current
      ? refresh().catch(() =>
          new Promise((resolve) => setTimeout(resolve, retryMs)).then(readUntilApplied),
        )
      : Promise.resolve();
  const goTo = (target: Phase | undefined) => target && run((c) => backend.setPhase(c, target));
  const canClose = !closed && (phase === 'survey' || phase === 'candidates');

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="grow items-center justify-center gap-6 p-6"
    >
      {phase === 'waiting' ? (
        <>
          <Text className="text-xl font-bold uppercase tracking-widest text-accent">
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
          {/* Only here (S11): from DV-04 the voting phases show the vote count instead. */}
          <Text className="text-2xl text-text">
            {copy.presenter.connectedDevices(connectedDevices)}
          </Text>
          <Text className="text-center text-xl text-muted">{copy.waiting.privacy}</Text>
        </>
      ) : (
        <Text accessibilityRole="header" className="text-center text-6xl font-extrabold text-text">
          {copy.phaseTitles[phase]}
        </Text>
      )}
      {closed && (
        <Text className="text-2xl font-bold text-accent-alt">{copy.presenter.closed}</Text>
      )}

      {askingReset ? (
        <View className="items-center gap-4">
          {/* An alert: it replaces the focused button, so screen readers must announce it. */}
          <Text accessibilityRole="alert" className="text-center text-xl text-text">
            {copy.presenter.resetQuestion}
          </Text>
          <View className="flex-row flex-wrap justify-center gap-3">
            <Command label={copy.presenter.resetConfirm} onPress={() => run(backend.resetTalk)} />
            <Command label={copy.presenter.resetCancel} onPress={() => setAskingReset(false)} />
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
            onPress={() => run(backend.closePhase)}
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
        {failed ? copy.presenter.commandFailed : ''}
      </Text>
    </ScrollView>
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
      className={`min-h-14 justify-center rounded-xl border border-border bg-surface px-6 ${disabled ? 'opacity-40' : ''}`}
    >
      <Text className="text-xl font-bold text-text">{label}</Text>
    </Pressable>
  );
}

// Light modules on the brand's text color: scanners need a light quiet zone around the code.
function JoinQr({ url }: { url: string }) {
  const { width, height } = useWindowDimensions();
  const size = Math.round(Math.min(width, height) * 0.55);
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
