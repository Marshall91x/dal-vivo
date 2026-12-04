import { copy } from '../copy';
import type { TalkBackend } from '../talk-backend';
import { useTalk } from '../use-talk';
import { ConnectingScreen } from './connecting-screen';
import { PhaseScreen } from './phase-screen';
import { WaitingScreen } from './waiting-screen';

type Props = {
  backend: TalkBackend;
  deviceId: string;
};

// Follows the presenter: one screen per phase (SPEC S1).
export function TalkScreen({ backend, deviceId }: Props) {
  const { phase } = useTalk(backend, deviceId);
  if (phase === null) return <ConnectingScreen />;
  if (phase === 'waiting') return <WaitingScreen />;
  return <PhaseScreen title={copy.phaseTitles[phase]} />;
}
