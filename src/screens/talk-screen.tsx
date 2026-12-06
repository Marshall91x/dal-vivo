import { ballots } from '../ballots';
import { copy } from '../copy';
import type { TalkBackend } from '../talk-backend';
import { useTalk } from '../use-talk';
import { ConnectingScreen } from './connecting-screen';
import { PhaseScreen } from './phase-screen';
import { VoteScreen } from './vote-screen';
import { WaitingScreen } from './waiting-screen';

type Props = {
  backend: TalkBackend;
  deviceId: string;
};

// Follows the presenter: one screen per phase (SPEC S1).
export function TalkScreen({ backend, deviceId }: Props) {
  const { phase, closed } = useTalk(backend, deviceId);
  if (phase === null) return <ConnectingScreen />;
  if (phase === 'waiting') return <WaitingScreen />;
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
  return <PhaseScreen title={copy.phaseTitles[phase]} />;
}
