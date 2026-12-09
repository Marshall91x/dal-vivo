import { copy } from "./copy";
import type { Phase } from "./phase";

// A ballot is a question with options, voted in the phase of the same name (SPEC S3). Generic:
// survey and candidates share it, and an option may carry a report card (SPEC S10). Option ids
// match the votes migration.
export type BallotId = Extract<Phase, "survey" | "candidates">;

export type ReportRow = { label: string; value: boolean | number };

export type Ballot = {
  id: BallotId;
  question: string;
  options: readonly {
    id: string;
    label: string;
    card?: readonly ReportRow[];
  }[];
};

// Votes per option id; options without votes may be missing.
export type Tally = Partial<Record<string, number>>;

// Keyed by phase: the phases without an entry take no votes.
export const ballots: Partial<Record<Phase, Ballot>> = {
  survey: {
    id: "survey",
    question: copy.survey.question,
    options: Object.entries(copy.survey.options).map(([id, label]) => ({
      id,
      label,
    })),
  },
  candidates: {
    id: "candidates",
    question: copy.candidates.question,
    options: (
      Object.keys(
        copy.candidates.options,
      ) as (keyof typeof copy.candidates.options)[]
    ).map((id) => ({
      id,
      label: copy.candidates.options[id],
      card: copy.candidates.reportCard.map(({ label, values }) => ({
        label,
        value: values[id],
      })),
    })),
  },
};
