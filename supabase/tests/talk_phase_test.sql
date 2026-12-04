-- Run with `supabase test db` against a local stack (pgTAP).
begin;
select plan(12);

select is((select phase from public.talk_phase), 'waiting', 'starts in the waiting phase');
select is((select count(*)::int from public.talk_phase), 1, 'holds exactly one row');

select throws_ok(
  $$update public.talk_phase set phase = 'sondaggio'$$,
  '23514', null, 'rejects an unknown phase'
);
select throws_ok(
  $$insert into public.talk_phase (id, phase) values (2, 'survey')$$,
  '23514', null, 'rejects a second row'
);

update public.talk_phase set phase = 'survey';
select is((select revision from public.talk_phase), 1::bigint, 'bumps the revision on every change');

select ok(
  exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'talk_phase'
  ),
  'is published to realtime'
);

select table_privs_are(
  'public', 'talk_phase', 'anon', array['SELECT'],
  'anon holds only the read privilege, explicitly granted'
);

-- The public client: anon reads, never writes (SPEC S2).
set local role anon;
select is((select phase from public.talk_phase), 'survey', 'anon can read the phase');
select throws_ok(
  $$update public.talk_phase set phase = 'reveal'$$,
  '42501', null, 'anon cannot update the phase'
);
select throws_ok(
  $$delete from public.talk_phase$$,
  '42501', null, 'anon cannot delete the phase'
);
select throws_ok(
  $$insert into public.talk_phase (id, phase) values (1, 'reveal')$$,
  '42501', null, 'anon cannot insert a phase'
);
reset role;

set local role authenticated;
select throws_ok(
  $$update public.talk_phase set phase = 'reveal'$$,
  '42501', null, 'authenticated cannot update the phase either'
);
reset role;

select * from finish();
rollback;
