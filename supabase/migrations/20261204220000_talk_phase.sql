-- Shared talk phase (SPEC S1). A single row that every phone reads and follows in realtime.
-- Phase values are the English names of the spec's phases:
-- attesa = waiting, sondaggio = survey, candidati = candidates, rivelazione = reveal.
create table public.talk_phase (
  id smallint primary key default 1 check (id = 1),
  phase text not null default 'waiting'
    check (phase in ('waiting', 'survey', 'candidates', 'reveal')),
  -- Bumped on every change so clients can discard a stale read that arrives after a newer event.
  -- Change the phase (reset included) only with UPDATE: deleting and re-inserting the row
  -- would restart the revision at 0 and connected phones would ignore it.
  revision bigint not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.talk_phase default values;

create function public.bump_talk_phase_revision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;

create trigger talk_phase_bump_revision
before update on public.talk_phase
for each row execute function public.bump_talk_phase_revision();

-- Readable by everyone, never writable by the public client (SPEC S2): RLS has no write
-- policy, and the write privileges are revoked as well. Phase changes go through the
-- presenter's server-side path (DV-03).
alter table public.talk_phase enable row level security;

create policy "Everyone can read the talk phase"
on public.talk_phase for select
to anon, authenticated
using (true);

revoke insert, update, delete, truncate on public.talk_phase from anon, authenticated;

alter publication supabase_realtime add table public.talk_phase;
