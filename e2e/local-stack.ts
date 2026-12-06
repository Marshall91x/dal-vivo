import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

// The end-to-end tests only ever talk to the local Supabase stack (`npm run e2e:db`), never to
// the talk's hosted project (DV-07).
const supabase = (...args: string[]) =>
  execFileSync('supabase', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// Every query goes through here, so `--local` cannot be dropped by accident.
const localQuery = (sql: string) => supabase('db', 'query', '--local', sql);

const localHosts = ['127.0.0.1', 'localhost'];

export function localStack(): { url: string; key: string } {
  let status: { API_URL?: unknown; PUBLISHABLE_KEY?: unknown };
  try {
    status = JSON.parse(supabase('status', '-o', 'json'));
  } catch {
    throw new Error('Local Supabase stack not running: start it with `npm run e2e:db`');
  }
  const { API_URL: url, PUBLISHABLE_KEY: key } = status;
  if (typeof url !== 'string' || typeof key !== 'string' || !localHosts.includes(new URL(url).hostname)) {
    throw new Error('`supabase status` did not report a local stack: refusing to run');
  }
  return { url, key };
}

// Same storage as on the hosted project: only the SHA-256 of the code (README, Vista presentatore).
export function setLocalPresenterCode(code: string) {
  const hash = createHash('sha256').update(code).digest('hex');
  localQuery(
    `insert into private.presenter_code (code_hash) values (decode('${hash}', 'hex'))
     on conflict (id) do update set code_hash = excluded.code_hash`,
  );
}

// What «Azzera tutto» does, so every test starts in waiting with no votes.
export function resetLocalTalk() {
  localQuery(
    // One statement: `db query` runs a prepared statement, which takes a single command.
    `with cleared as (delete from public.votes where true)
     update public.talk_phase set phase = 'waiting', closed = false where id = 1`,
  );
}
