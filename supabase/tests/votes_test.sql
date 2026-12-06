-- Run with `supabase test db` against a local stack (pgTAP).
-- Anonymous votes (SPEC S3, S4, S9): one per device and ballot, changeable while the phase is open,
-- counted only for the presenter.
begin;
select plan(29);

insert into private.presenter_code (code_hash) values (sha256(convert_to('test-code', 'UTF8')));

set local role anon;
select throws_ok(
  $$select public.cast_vote('00000000-0000-4000-8000-000000000001', 'survey', 'daily')$$,
  'PT409', 'the ballot is not open', 'refuses a vote while the talk is waiting'
);

select public.presenter_set_phase('test-code', 'waiting', 'survey');
select lives_ok(
  $$select public.cast_vote('00000000-0000-4000-8000-000000000001', 'survey', 'daily')$$,
  'accepts a vote on the open ballot'
);
select public.cast_vote('00000000-0000-4000-8000-000000000002', 'survey', 'daily');
select public.cast_vote('00000000-0000-4000-8000-000000000003', 'survey', 'never');
select lives_ok(
  $$select public.cast_vote('00000000-0000-4000-8000-000000000003', 'survey', 'sometimes')$$,
  'a device can change its vote while the phase is open'
);
select results_eq(
  $$select choice, votes from public.presenter_tally('test-code', 'survey') order by choice$$,
  $$values ('daily'::text, 2::bigint), ('sometimes'::text, 1::bigint)$$,
  'counts one vote per device, the last one it cast'
);

-- A phone that reloads reads back its own vote, and only its own (SPEC S3).
select is(
  public.my_vote('00000000-0000-4000-8000-000000000003', 'survey'), 'sometimes',
  'a device reads back the last vote it cast'
);
select is(
  public.my_vote('00000000-0000-4000-8000-000000000009', 'survey'), null,
  'a device that has not voted reads nothing'
);
select is(
  public.my_vote('00000000-0000-4000-8000-000000000001', 'candidates'), null,
  'a vote counts only for its own ballot'
);

select throws_ok(
  $$select public.cast_vote('00000000-0000-4000-8000-000000000004', 'candidates', 'daily')$$,
  'PT409', 'the ballot is not open', 'refuses a vote on a ballot other than the current phase'
);
select throws_ok(
  $$select public.cast_vote('00000000-0000-4000-8000-000000000004', 'survey', 'always')$$,
  '23514', null, 'refuses an option that is not on the ballot'
);
select throws_ok(
  $$select public.cast_vote('00000000-0000-4000-8000-000000000004', 'survey', 'candidate_1')$$,
  '23514', null, 'refuses a candidate on the survey'
);
select throws_ok(
  $$select public.cast_vote(null, 'survey', 'daily')$$,
  '23502', null, 'refuses a vote without a device id'
);
select throws_ok(
  $$select public.cast_vote('00000000-0000-4000-8000-000000000004', 'survey', null)$$,
  '23502', null, 'refuses a vote without a choice'
);

select public.presenter_close_phase('test-code', 'survey');
select throws_ok(
  $$select public.cast_vote('00000000-0000-4000-8000-000000000004', 'survey', 'daily')$$,
  'PT409', 'the ballot is not open', 'refuses a new vote once the phase is closed'
);
select throws_ok(
  $$select public.cast_vote('00000000-0000-4000-8000-000000000001', 'survey', 'never')$$,
  'PT409', 'the ballot is not open', 'refuses a changed vote once the phase is closed'
);
select is(
  (select sum(votes) from public.presenter_tally('test-code', 'survey')),
  3::numeric, 'the closed tally keeps the votes cast while open'
);

-- The candidates vote (SPEC S10) reuses the same table and functions with its own two options.
select public.presenter_set_phase('test-code', 'survey', 'candidates');
select lives_ok(
  $$select public.cast_vote('00000000-0000-4000-8000-000000000001', 'candidates', 'candidate_2')$$,
  'accepts a vote for a candidate'
);
select throws_ok(
  $$select public.cast_vote('00000000-0000-4000-8000-000000000002', 'candidates', 'daily')$$,
  '23514', null, 'refuses a survey option on the candidates ballot'
);
select results_eq(
  $$select choice, votes from public.presenter_tally('test-code', 'candidates')$$,
  $$values ('candidate_2'::text, 1::bigint)$$,
  'counts the candidates ballot apart from the survey'
);

-- Results only on the big screen (SPEC S9): phones can neither read the votes nor count them.
select throws_ok(
  $$select public.presenter_tally('wrong-code', 'survey')$$,
  '28P01', 'invalid presenter code', 'a wrong code cannot read the tally'
);
select throws_ok(
  $$select * from public.votes$$,
  '42501', null, 'anon cannot read the votes'
);
select throws_ok(
  $$insert into public.votes (ballot, device_id, choice)
    values ('survey', '00000000-0000-4000-8000-000000000009', 'daily')$$,
  '42501', null, 'anon cannot write the votes table directly'
);

-- «Azzera tutto» (SPEC S4, S22) deletes the votes of the replica.
select public.presenter_reset('test-code');
select public.presenter_set_phase('test-code', 'waiting', 'survey');
select is(
  (select count(*) from public.presenter_tally('test-code', 'survey')),
  0::bigint, 'reset deletes every vote'
);
select is(
  public.my_vote('00000000-0000-4000-8000-000000000001', 'survey'), null,
  'after a reset a device reads back no vote'
);
select is(
  public.my_vote('00000000-0000-4000-8000-000000000001', 'candidates'), null,
  'reset deletes the candidates votes too'
);
reset role;

select table_privs_are(
  'public', 'votes', 'anon', array[]::text[], 'anon holds no privilege on the votes table'
);
select table_privs_are(
  'public', 'votes', 'authenticated', array[]::text[],
  'authenticated holds no privilege on the votes table'
);
select function_privs_are(
  'public', 'cast_vote', array['uuid', 'text', 'text'], 'anon', array['EXECUTE'],
  'anon can vote, through the function only'
);
select function_privs_are(
  'public', 'my_vote', array['uuid', 'text'], 'anon', array['EXECUTE'],
  'anon can read back its own vote, through the function only'
);
select is(
  (select rowsecurity from pg_tables where schemaname = 'public' and tablename = 'votes'),
  true, 'row level security is on for the votes table'
);

select * from finish();
rollback;
