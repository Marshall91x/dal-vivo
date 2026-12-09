import { useEffect, useRef, useState } from "react";

import type { BallotId } from "./ballots";
import type { TalkBackend } from "./talk-backend";

export type VoteStatus = "idle" | "sending" | "saved" | "failed";

// The phone's side of a ballot (SPEC S3, S9): what the server holds and whether a vote is in flight.
// Shared by every ballot, so the candidates vote (DV-05) only changes how options look.
export function useVote(
  backend: TalkBackend,
  deviceId: string,
  ballot: BallotId,
) {
  // The last choice the server accepted: a failed vote never shows as chosen.
  const [saved, setSaved] = useState<string | null>(null);
  const [status, setStatus] = useState<VoteStatus>("idle");
  // A ref, not the state: two taps can land before the re-render that disables the options.
  const sending = useRef(false);
  // Set by the first tap: from then on the phone knows better than a read still in flight.
  const tapped = useRef(false);

  // A reloaded phone shows its vote again. A failed read leaves the options empty, still votable.
  useEffect(() => {
    let active = true;
    backend.fetchMyVote(deviceId, ballot).then(
      (choice) => {
        if (!active || tapped.current || choice === null) return;
        setSaved(choice);
        setStatus("saved");
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [backend, deviceId, ballot]);

  // One vote in flight at a time: two racing requests could leave an older choice on the server.
  const vote = (choice: string) => {
    if (sending.current) return;
    sending.current = true;
    tapped.current = true;
    setStatus("sending");
    backend
      .castVote(deviceId, ballot, choice)
      .then(
        () => {
          setSaved(choice);
          setStatus("saved");
        },
        () => setStatus("failed"),
      )
      .finally(() => (sending.current = false));
  };

  return { saved, status, vote };
}
