import { copy } from '../copy';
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
  // Until the first read the phone waits: the talk starts from the waiting phase anyway.
  if (phase === null || phase === 'waiting') return <WaitingScreen />;
  return <PhaseScreen title={copy.phaseTitles[phase]} />;
}
