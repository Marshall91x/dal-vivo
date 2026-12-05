-- Run with `supabase test db` against a local stack (pgTAP).
-- Presenter commands (SPEC S2, S4): only a caller holding the presenter code changes the phase.
begin;
select plan(29);

-- No code configured yet: nobody is the presenter, not even with an empty or null code.
set local role anon;
select is(public.presenter_check('any-code'), false, 'rejects every code while none is configured');
select is(public.presenter_check(null), false, 'rejects a null code');
reset role;

-- The test code; the real one is set by hand on the hosted project and never committed.
insert into private.presenter_code (code_hash) values (sha256(convert_to('test-code', 'UTF8')));

select throws_ok(
  $$insert into private.presenter_code (id, code_hash) values (2, '\x00')$$,
  '23514', null, 'holds at most one presenter code'
);
select is((select closed from public.talk_phase), false, 'a phase starts open');

set local role anon;
select is(public.presenter_check('test-code'), true, 'accepts the presenter code');
select is(public.presenter_check('wrong-code'), false, 'rejects a wrong code');

select throws_ok(
  $$select public.presenter_set_phase('wrong-code', 'waiting', 'survey')$$,
  '28P01', 'invalid presenter code', 'a wrong code cannot change the phase'
);
select throws_ok(
  $$select public.presenter_set_phase(null, 'waiting', 'survey')$$,
  '28P01', 'invalid presenter code', 'a null code cannot change the phase'
);
select throws_ok(
  $$select public.presenter_close_phase('wrong-code', 'waiting')$$,
  '28P01', 'invalid presenter code', 'a wrong code cannot close the phase'
);
select throws_ok(
  $$select public.presenter_reset('wrong-code')$$,
  '28P01', 'invalid presenter code', 'a wrong code cannot reset the talk'
);
select is((select phase from public.talk_phase), 'waiting', 'rejected commands leave the phase alone');

select lives_ok(
  $$select public.presenter_set_phase('test-code', 'waiting', 'survey')$$,
  'the presenter code changes the phase'
);
select is((select phase from public.talk_phase), 'survey', 'the phase is the requested one');
select throws_ok(
  $$select public.presenter_set_phase('test-code', 'survey', 'sondaggio')$$,
  'PT409', null, 'rejects an unknown phase even with the right code'
);

-- A command carries the phase it starts from: one sent from a stale screen is refused, so a
-- lost reply or a late realtime event can never make the presenter skip a phase.
select throws_ok(
  $$select public.presenter_set_phase('test-code', 'waiting', 'survey')$$,
  'PT409', 'presenter command does not match the current phase',
  'refuses a phase change sent from a stale phase'
);
select throws_ok(
  $$select public.presenter_close_phase('test-code', 'candidates')$$,
  'PT409', 'presenter command does not match the current phase',
  'refuses to close a phase the presenter is not looking at'
);
select throws_ok(
  $$select public.presenter_set_phase('test-code', 'survey', 'reveal')$$,
  'PT409', 'presenter command does not match the current phase',
  'refuses a jump to a phase that is not next to the current one'
);
select throws_ok(
  $$select public.presenter_set_phase('test-code', 'survey', 'survey')$$,
  'PT409', 'presenter command does not match the current phase',
  'refuses a change to the same phase, so no hidden reopen exists'
);
select results_eq(
  $$select phase, revision from public.talk_phase$$,
  $$values ('survey'::text, 1::bigint)$$,
  'refused commands leave the row and its revision alone'
);

select public.presenter_close_phase('test-code', 'survey');
select is((select closed from public.talk_phase), true, 'closes a voting phase');

select public.presenter_set_phase('test-code', 'survey', 'candidates');
select is((select closed from public.talk_phase), false, 'moving to another phase opens it');

select public.presenter_set_phase('test-code', 'candidates', 'reveal');
select throws_ok(
  $$select public.presenter_close_phase('test-code', 'reveal')$$,
  'PT409', null, 'only voting phases can be closed'
);

select public.presenter_set_phase('test-code', 'reveal', 'candidates');
select public.presenter_set_phase('test-code', 'candidates', 'survey');
select public.presenter_close_phase('test-code', 'survey');
select public.presenter_reset('test-code');
select results_eq(
  $$select phase, closed, revision from public.talk_phase$$,
  $$values ('waiting'::text, false, 8::bigint)$$,
  'reset updates the same row back to an open waiting phase, with a newer revision'
);

select throws_ok(
  $$select code_hash from private.presenter_code$$,
  '42501', null, 'anon cannot read the presenter code hash'
);
select throws_ok(
  $$select private.is_presenter('test-code')$$,
  '42501', null, 'anon cannot call the private check directly'
);
reset role;

select is(
  (select bool_or(has_function_privilege(r, f, 'execute'))
   from unnest(array['anon', 'authenticated']) r,
        unnest(array['private.is_presenter(text)', 'private.require_presenter(text)']) f),
  false, 'the public roles cannot execute the private functions, not even through PUBLIC'
);
select function_privs_are(
  'public', 'presenter_set_phase', array['text', 'text', 'text'], 'anon', array['EXECUTE'],
  'anon can call the phase command, guarded by the code'
);
select table_privs_are(
  'private', 'presenter_code', 'anon', array[]::text[],
  'anon holds no privilege on the presenter code'
);

set local role authenticated;
select throws_ok(
  $$select public.presenter_reset('wrong-code')$$,
  '28P01', 'invalid presenter code', 'authenticated cannot reset without the code either'
);
reset role;

select * from finish();
rollback;
