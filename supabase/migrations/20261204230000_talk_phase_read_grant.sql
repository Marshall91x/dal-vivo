-- Hosted projects no longer grant table privileges to anon by default, while the local stack
-- still does: state them explicitly so both environments match. Read only (SPEC S2).
revoke all on public.talk_phase from anon, authenticated;
grant select on public.talk_phase to anon, authenticated;
