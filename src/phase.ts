// Talk phases in presenter order (SPEC S1); same values as the talk_phase migration.
export const phases = ['waiting', 'survey', 'candidates', 'reveal'] as const;

export type Phase = (typeof phases)[number];

export type PhaseSnapshot = {
  phase: Phase;
  revision: number;
  // A closed phase stops taking votes and shows the results (SPEC S3, S9).
  closed: boolean;
};

// Trust boundary: rows come from the network, so anything unexpected is dropped.
export function parsePhaseRow(row: unknown): PhaseSnapshot | null {
  if (typeof row !== 'object' || row === null) return null;
  const { phase, revision, closed } = row as Record<string, unknown>;
  if (!phases.includes(phase as Phase)) return null;
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision)) return null;
  // Anything but a literal true reads as open: the server enforces closing anyway.
  return { phase: phase as Phase, revision, closed: closed === true };
}

// A read and a realtime event can arrive in any order: only a newer revision moves the phone.
export function newerSnapshot(
  current: PhaseSnapshot | null,
  incoming: PhaseSnapshot,
): PhaseSnapshot {
  return current && current.revision >= incoming.revision ? current : incoming;
}
