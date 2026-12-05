-- The server, not the screen, owns the phase order (SPEC S1): a phase change may only move to the
-- next or the previous phase. Before, a caller holding the code could jump, e.g. waiting → reveal.
-- «Azzera tutto» (presenter_reset) stays the only way back to waiting from any phase.
create or replace function public.presenter_set_phase(code text, from_phase text, next_phase text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  phase_order constant text[] := array['waiting', 'survey', 'candidates', 'reveal'];
begin
  perform private.require_presenter(code);
  update public.talk_phase set phase = next_phase, closed = false
  where id = 1
    and phase = from_phase
    and abs(array_position(phase_order, next_phase) - array_position(phase_order, from_phase)) = 1;
  if not found then
    raise exception 'presenter command does not match the current phase' using errcode = 'PT409';
  end if;
end;
$$;
