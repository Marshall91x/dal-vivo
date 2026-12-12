import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ballots } from '../ballots';
import { createReactionBatcher } from '../reactions';
import type { TalkBackend } from '../talk-backend';
import { useTalk } from '../use-talk';
import { ConnectingScreen } from './connecting-screen';
import { ReactionBar } from './reaction-bar';
import { RevealScreen } from './reveal-screen';
import { VoteScreen } from './vote-screen';
import { WaitingScreen } from './waiting-screen';

type Props = {
  backend: TalkBackend;
  deviceId: string;
};

// Follows the presenter: one screen per phase (SPEC S1).
export function TalkScreen({ backend, deviceId }: Props) {
  const { phase, closed } = useTalk(backend, deviceId);
  const batcher = useReactionBatcher(backend);
  if (phase === null) return <ConnectingScreen />;
  if (phase === 'waiting') return <WaitingScreen />;
  const ballot = ballots[phase];
  return (
    <View className="flex-1 bg-background">
      {ballot ? (
        // Keyed by ballot: each ballot starts with no choice on screen.
        <VoteScreen
          key={ballot.id}
          backend={backend}
          deviceId={deviceId}
          ballot={ballot}
          closed={closed}
        />
      ) : (
        <RevealScreen />
      )}
      <ReactionBar onTap={batcher.tap} />
    </View>
  );
}

// Lives with the talk, not the phase: taps still pending when the phase changes are sent too.
function useReactionBatcher(backend: TalkBackend) {
  const [batcher] = useState(() =>
    createReactionBatcher((counts) => backend.sendReactions(counts)),
  );
  useEffect(() => () => batcher.dispose(), [batcher]);
  return batcher;
}
