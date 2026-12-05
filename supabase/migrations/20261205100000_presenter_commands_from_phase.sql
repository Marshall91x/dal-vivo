-- Phase commands carry the phase they start from (DV-03 review). The big screen computes «next»
-- and «previous» from the phase it shows; if a reply is lost or a realtime event is late, that
-- phase can be stale. The server now refuses such a command instead of applying it, so the
-- presenter can never skip a phase. A change to the same phase is refused too: there is no
-- reopen command (decision on «Chiudi fase»).
-- SQLSTATE PT409 makes PostgREST answer 409 Conflict instead of a generic 500.
drop function public.presenter_set_phase(text, text);
drop function public.presenter_close_phase(text);

create function public.presenter_set_phase(code text, from_phase text, next_phase text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_presenter(code);
  update public.talk_phase set phase = next_phase, closed = false
  where id = 1 and phase = from_phase and from_phase <> next_phase;
  if not found then
    raise exception 'presenter command does not match the current phase' using errcode = 'PT409';
  end if;
end;
$$;

-- Only the voting phases close.
create function public.presenter_close_phase(code text, from_phase text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_presenter(code);
  update public.talk_phase set closed = true
  where id = 1 and phase = from_phase and phase in ('survey', 'candidates');
  if not found then
    raise exception 'presenter command does not match the current phase' using errcode = 'PT409';
  end if;
end;
$$;

-- Functions are executable by PUBLIC by default: state the intended callers explicitly.
revoke all on function public.presenter_set_phase(text, text, text) from public, anon, authenticated;
revoke all on function public.presenter_close_phase(text, text) from public, anon, authenticated;
grant execute on function public.presenter_set_phase(text, text, text) to anon, authenticated;
grant execute on function public.presenter_close_phase(text, text) to anon, authenticated;
