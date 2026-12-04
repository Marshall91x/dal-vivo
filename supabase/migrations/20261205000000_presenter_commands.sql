-- Presenter commands (SPEC S2, S4). The public client still never writes talk_phase: phase
-- changes, closing and reset go through these functions, which check the presenter code.

-- A closed phase keeps its screen but stops accepting votes and shows the results (SPEC S3, S9).
alter table public.talk_phase add column closed boolean not null default false;

-- Not exposed by the API and not usable by the public roles: only the functions below read it.
create schema private;
revoke all on schema private from public, anon, authenticated;

-- Only the SHA-256 of the code is stored. The code itself is a long random value set by hand
-- on the hosted project (see README) and never committed: without a row nobody is presenter.
create table private.presenter_code (
  id smallint primary key default 1 check (id = 1),
  code_hash bytea not null
);
revoke all on private.presenter_code from public, anon, authenticated;

create function private.is_presenter(code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.presenter_code
    where code_hash = sha256(convert_to(code, 'UTF8'))
  );
$$;
revoke all on function private.is_presenter(text) from public, anon, authenticated;

create function private.require_presenter(code text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not coalesce(private.is_presenter(code), false) then
    raise exception 'invalid presenter code' using errcode = '28P01';
  end if;
end;
$$;
revoke all on function private.require_presenter(text) from public, anon, authenticated;

-- Lets the presenter view tell a valid link from a wrong one before showing the commands.
create function public.presenter_check(code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.is_presenter(code), false);
$$;

-- Every change is an UPDATE of the single row, so the revision always grows (see talk_phase).
create function public.presenter_set_phase(code text, next_phase text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_presenter(code);
  update public.talk_phase set phase = next_phase, closed = false where id = 1;
end;
$$;

-- Only the voting phases close; elsewhere the command changes nothing.
create function public.presenter_close_phase(code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_presenter(code);
  update public.talk_phase set closed = true
  where id = 1 and phase in ('survey', 'candidates');
end;
$$;

-- «Azzera tutto» (SPEC S4, S22): back to an open waiting phase. DV-04 deletes the votes here too.
create function public.presenter_reset(code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_presenter(code);
  update public.talk_phase set phase = 'waiting', closed = false where id = 1;
end;
$$;

-- Functions are executable by PUBLIC by default: state the intended callers explicitly.
revoke all on function public.presenter_check(text) from public, anon, authenticated;
revoke all on function public.presenter_set_phase(text, text) from public, anon, authenticated;
revoke all on function public.presenter_close_phase(text) from public, anon, authenticated;
revoke all on function public.presenter_reset(text) from public, anon, authenticated;
grant execute on function public.presenter_check(text) to anon, authenticated;
grant execute on function public.presenter_set_phase(text, text) to anon, authenticated;
grant execute on function public.presenter_close_phase(text) to anon, authenticated;
grant execute on function public.presenter_reset(text) to anon, authenticated;
