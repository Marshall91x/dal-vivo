import { View } from "react-native";

import { ballots } from "../ballots";
import type { TalkBackend } from "../talk-backend";
import { useTalk } from "../use-talk";
import { ConnectingScreen } from "./connecting-screen";
import { ReactionBar } from "./reaction-bar";
import { RevealScreen } from "./reveal-screen";
import { VoteScreen } from "./vote-screen";
import { WaitingScreen } from "./waiting-screen";

type Props = {
  backend: TalkBackend;
  deviceId: string;
};

// Follows the presenter: one screen per phase (SPEC S1).
export function TalkScreen({ backend, deviceId }: Props) {
  const { phase, closed } = useTalk(backend, deviceId);
  if (phase === null) return <ConnectingScreen />;
  if (phase === "waiting") return <WaitingScreen />;
  const ballot = ballots[phase];
  // The reaction bar shows in every phase but waiting (DV-08).
  return (
    <View className="flex-1 bg-background">
      <View className="flex-1">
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
      </View>
      <ReactionBar backend={backend} />
    </View>
  );
}
