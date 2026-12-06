-- Candidates vote (SPEC S10): same table and functions as the survey, only its two options here.
alter table public.votes
  drop constraint votes_choice_on_ballot,
  add constraint votes_choice_on_ballot check (
    (ballot = 'survey' and choice in ('never', 'sometimes', 'daily', 'cant_live_without'))
    or (ballot = 'candidates' and choice in ('candidate_1', 'candidate_2'))
  );
