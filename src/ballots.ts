import { copy } from './copy';
import type { Phase } from './phase';

// A ballot is a question with options, voted in the phase of the same name (SPEC S3). Generic, so
// the candidates vote (DV-05) only adds its entry. Option ids match the votes migration.
export type BallotId = Extract<Phase, 'survey' | 'candidates'>;

export type Ballot = {
  id: BallotId;
  question: string;
  options: readonly { id: string; label: string }[];
};

// Votes per option id; options without votes may be missing.
export type Tally = Partial<Record<string, number>>;

// Keyed by phase: the phases without an entry take no votes.
export const ballots: Partial<Record<Phase, Ballot>> = {
  survey: {
    id: 'survey',
    question: copy.survey.question,
    options: Object.entries(copy.survey.options).map(([id, label]) => ({ id, label })),
  },
};
