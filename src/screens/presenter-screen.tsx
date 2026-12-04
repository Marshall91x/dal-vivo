import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { renderSVG } from 'uqr';

import { copy } from '../copy';
import { phases, type Phase } from '../phase';
import type { TalkBackend } from '../talk-backend';
import brand from '../theme/brand.json';
import { useTalk } from '../use-talk';
import { ConnectingScreen } from './connecting-screen';

type Props = {
  backend: TalkBackend;
  code: string;
  // Where the audience joins: the origin of this very page, production or a PR preview.
  publicUrl: string;
};

// The big screen (SPEC S2, S4, S11). The commands are visible to anyone who reads the bundle:
// what protects the talk is the server, which refuses them without the code.
export function PresenterScreen({ backend, code, publicUrl }: Props) {
  const [valid, setValid] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    // A failed check (offline) keeps the connecting indicator: reloading the tab retries.
    backend.checkPresenterCode(code).then(
      (ok) => active && setValid(ok),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [backend, code]);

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

function PresenterConsole({ backend, code, publicUrl }: Props) {
  // null: the big screen follows the talk without counting itself (SPEC S11).
  const { phase, closed, connectedDevices } = useTalk(backend, null);
  const [askingReset, setAskingReset] = useState(false);
  const [failed, setFailed] = useState(false);

  if (phase === null) return <ConnectingScreen />;

  const index = phases.indexOf(phase);
  const run = (command: (code: string) => Promise<void>) => {
    setAskingReset(false);
    setFailed(false);
    command(code).catch(() => setFailed(true));
  };
  const goTo = (target: Phase | undefined) => target && run((c) => backend.setPhase(c, target));
  const canClose = !closed && (phase === 'survey' || phase === 'candidates');

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="grow items-center justify-center gap-6 p-6"
    >
      {phase === 'waiting' ? (
        <>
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
        </>
      ) : (
        <Text accessibilityRole="header" className="text-center text-6xl font-extrabold text-text">
          {copy.phaseTitles[phase]}
        </Text>
      )}
      {closed && (
        <Text className="text-2xl font-bold text-accent-alt">{copy.presenter.closed}</Text>
      )}
      <Text className="text-2xl text-text">
        {copy.presenter.connectedDevices(connectedDevices)}
      </Text>
      {phase === 'waiting' && (
        <Text className="text-center text-xl text-muted">{copy.waiting.privacy}</Text>
      )}

      {askingReset ? (
        <View className="items-center gap-4">
          <Text className="text-center text-xl text-text">{copy.presenter.resetQuestion}</Text>
          <View className="flex-row flex-wrap justify-center gap-3">
            <Command label={copy.presenter.resetConfirm} onPress={() => run(backend.resetTalk)} />
            <Command label={copy.presenter.resetCancel} onPress={() => setAskingReset(false)} />
          </View>
        </View>
      ) : (
        <View className="flex-row flex-wrap justify-center gap-3">
          <Command
            label={copy.presenter.previous}
            disabled={index === 0}
            onPress={() => goTo(phases[index - 1])}
          />
          <Command
            label={copy.presenter.next}
            disabled={index === phases.length - 1}
            onPress={() => goTo(phases[index + 1])}
          />
          <Command
            label={copy.presenter.close}
            disabled={!canClose}
            onPress={() => run(backend.closePhase)}
          />
          <Command label={copy.presenter.reset} onPress={() => setAskingReset(true)} />
        </View>
      )}
      {failed && (
        <Text accessibilityLiveRegion="polite" className="text-center text-xl text-accent-alt">
          {copy.presenter.commandFailed}
        </Text>
      )}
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
