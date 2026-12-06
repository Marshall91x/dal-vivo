-- Anonymous votes (SPEC S3, S9). Generic: a ballot is the voting phase it belongs to, so the
-- candidates vote (DV-05) reuses the same table and functions and only adds its options below.
create table public.votes (
  ballot text not null check (ballot in ('survey', 'candidates')),
  device_id uuid not null,
  choice text not null,
  updated_at timestamptz not null default now(),
  -- One vote per device and ballot: voting again replaces it (SPEC S3).
  primary key (ballot, device_id),
  constraint votes_choice_on_ballot check (
    ballot = 'survey' and choice in ('never', 'sometimes', 'daily', 'cant_live_without')
  )
);

-- Rows tie a device id to its choice and reveal the results: no public role reads or writes the
-- table. Phones vote through cast_vote, the big screen counts through presenter_tally.
alter table public.votes enable row level security;
revoke all on public.votes from public, anon, authenticated;

-- Accepted only on the ballot of the current phase while it is open (SPEC S3).
-- shortcut: anyone with the publishable key can script votes under random device ids; accepted
-- like incognito double votes (S3) for an anonymous talk poll, add a per-IP limit if it is abused.
-- SQLSTATE PT409 makes PostgREST answer 409 Conflict.
create function public.cast_vote(device_id uuid, ballot text, choice text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Locks the phase row, so a vote cannot slip in while the presenter closes the phase.
  perform 1 from public.talk_phase
  where id = 1 and phase = cast_vote.ballot and not closed
  for share;
  if not found then
    raise exception 'the ballot is not open' using errcode = 'PT409';
  end if;
  insert into public.votes as v (ballot, device_id, choice)
  values (cast_vote.ballot, cast_vote.device_id, cast_vote.choice)
  on conflict on constraint votes_pkey
  do update set choice = excluded.choice, updated_at = now();
end;
$$;

-- A phone that reloads (iOS discards background tabs) shows its vote again instead of empty
-- options. Only the device's own vote: the device id is known to that phone alone (SPEC S3, S9).
create function public.my_vote(device_id uuid, ballot text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select v.choice from public.votes v
  where v.ballot = my_vote.ballot and v.device_id = my_vote.device_id;
$$;

-- Votes per option of a ballot, for the big screen only (SPEC S9). Options without votes are absent.
create function public.presenter_tally(code text, ballot text)
returns table (choice text, votes bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_presenter(code);
  return query
    select v.choice, count(*) from public.votes v
    where v.ballot = presenter_tally.ballot
    group by v.choice;
end;
$$;

-- «Azzera tutto» (SPEC S4, S22) now deletes the votes too: each replica starts empty.
create or replace function public.presenter_reset(code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_presenter(code);
  update public.talk_phase set phase = 'waiting', closed = false where id = 1;
  -- `where true`: Supabase's safeupdate refuses a DELETE without WHERE coming from the API.
  delete from public.votes where true;
end;
$$;

-- Functions are executable by PUBLIC by default: state the intended callers explicitly.
revoke all on function public.cast_vote(uuid, text, text) from public, anon, authenticated;
revoke all on function public.presenter_tally(text, text) from public, anon, authenticated;
revoke all on function public.my_vote(uuid, text) from public, anon, authenticated;
grant execute on function public.cast_vote(uuid, text, text) to anon, authenticated;
grant execute on function public.presenter_tally(text, text) to anon, authenticated;
grant execute on function public.my_vote(uuid, text) to anon, authenticated;
