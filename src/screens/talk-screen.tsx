import { ballots } from "../ballots";
import type { Phase } from "../phase";
import type { TalkBackend } from "../talk-backend";
import { useTalk } from "../use-talk";
import { View } from "react-native";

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
  // The reactions bar is on every phase but the waiting one (DV-08).
  return (
    <View className="flex-1 bg-background">
      <View className="flex-1">
        <PhaseScreen
          backend={backend}
          deviceId={deviceId}
          phase={phase}
          closed={closed}
        />
      </View>
      <ReactionBar backend={backend} />
    </View>
  );
}

function PhaseScreen({
  backend,
  deviceId,
  phase,
  closed,
}: Props & { phase: Exclude<Phase, "waiting">; closed: boolean }) {
  const ballot = ballots[phase];
  if (ballot) {
    // Keyed by ballot: each ballot starts with no choice on screen.
    return (
      <VoteScreen
        key={ballot.id}
        backend={backend}
        deviceId={deviceId}
        ballot={ballot}
        closed={closed}
      />
    );
  }
  return <RevealScreen />;
}
