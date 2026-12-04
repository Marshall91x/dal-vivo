import { ActivityIndicator, View } from 'react-native';

import { copy } from '../copy';
import brand from '../theme/brand.json';
import type { TalkBackend } from '../talk-backend';
import { useTalk } from '../use-talk';
import { PhaseScreen } from './phase-screen';
import { WaitingScreen } from './waiting-screen';

type Props = {
  backend: TalkBackend;
  deviceId: string;
};

// Follows the presenter: one screen per phase (SPEC S1).
export function TalkScreen({ backend, deviceId }: Props) {
  const { phase } = useTalk(backend, deviceId);
  // Unknown phase: a phone opened mid-talk must not claim the talk is about to start.
  if (phase === null) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator
          size="large"
          color={brand.colors.accent}
          accessibilityLabel={copy.connecting}
        />
      </View>
    );
  }
  if (phase === 'waiting') return <WaitingScreen />;
  return <PhaseScreen title={copy.phaseTitles[phase]} />;
}
