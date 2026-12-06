import { useState } from 'react';

import type { BallotId } from './ballots';
import type { TalkBackend } from './talk-backend';

export type VoteStatus = 'idle' | 'sending' | 'saved' | 'failed';

// The phone's side of a ballot (SPEC S3, S9): what it chose and whether the server took it.
// Shared by every ballot, so the candidates vote (DV-05) only changes how options look.
export function useVote(backend: TalkBackend, deviceId: string, ballot: BallotId) {
  const [choice, setChoice] = useState<string | null>(null);
  const [status, setStatus] = useState<VoteStatus>('idle');

  // One vote in flight at a time: two racing requests could leave an older choice on the server.
  const vote = (next: string) => {
    if (status === 'sending') return;
    setChoice(next);
    setStatus('sending');
    backend.castVote(deviceId, ballot, next).then(
      () => setStatus('saved'),
      () => setStatus('failed'),
    );
  };

  return { choice, status, vote };
}
