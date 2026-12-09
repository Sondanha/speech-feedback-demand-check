// 보관 상한 일괄 삭제(과제 1 4번 「기록 활용(이메일)」, 과제 2 NFR-01 「보관 상한」).
// 등록자 명단 전체와 Supabase 인증 계정 전체를 지우고 실행 일시·삭제 건수를 출력하며 tools/purge-log.txt에 덧붙인다.
// 이메일은 출력·기록하지 않는다. 진행자가 2027-03-07(또는 출시 안내 발송 후 30일 중 먼저 오는 날)에 직접 실행한다.
// 같은 날 삭제 확인 메일을 보낸 계정의 보낸편지함도 진행자가 직접 비운다(고지 ⑤). 이 스크립트는 메일함을 건드리지 않는다.
// 사용법: node tools/purge-registrants.mjs          → 지울 건수만 보인다(삭제하지 않음)
//         node tools/purge-registrants.mjs --yes    → 실제로 삭제한다
//         --label 시험  → 기록 줄 끝에 표시를 붙인다(시험 실행 구분용)
// 환경 변수 SUPABASE_URL·SUPABASE_SECRET_KEY 는 .env.local 에서 읽는다(`vercel env pull .env.local`).
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
for (const line of (existsSync(join(ROOT, '.env.local')) ? readFileSync(join(ROOT, '.env.local'), 'utf8') : '').split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^"|"$/g, '');
}
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const execute = process.argv.includes('--yes');
const li = process.argv.indexOf('--label');
const label = li >= 0 ? `	[${process.argv[li + 1]}]` : '';

async function allAuthUsers() {
  const ids = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    ids.push(...data.users.map((u) => u.id));
    if (data.users.length < 1000) return ids;
  }
}

const { count: regCount, error: cErr } = await db.from('registrant').select('email', { count: 'exact', head: true });
if (cErr) throw cErr;
const authIds = await allAuthUsers();
const at = new Date().toISOString();

if (!execute) {
  console.log(`[확인만] ${at} · 등록자 명단 ${regCount}건 · 인증 계정 ${authIds.length}건. 삭제하려면 --yes 를 붙인다.`);
  process.exit(0);
}

const { count: delReg, error: dErr } = await db.from('registrant').delete({ count: 'exact' }).neq('email', '');
if (dErr) throw dErr;
let delAuth = 0, failAuth = 0;
for (const id of authIds) {
  const { error } = await db.auth.admin.deleteUser(id);
  if (error) failAuth++; else delAuth++;
}
const { count: leftReg } = await db.from('registrant').select('email', { count: 'exact', head: true });
const leftAuth = (await allAuthUsers()).length;

const line = `${at}\t명단 삭제 ${delReg}건\t인증 계정 삭제 ${delAuth}건(실패 ${failAuth})\t남은 명단 ${leftReg}건\t남은 인증 계정 ${leftAuth}건${label}`;
console.log(line);
appendFileSync(join(ROOT, 'tools', 'purge-log.txt'), `${line}\n`);
console.log('남은 수동 단계: 발송 계정의 보낸편지함에서 삭제 확인 메일을 모두 지운다(고지 ⑤).');
if (leftReg || leftAuth) { console.error('남은 항목이 있다. 다시 실행하거나 대시보드에서 확인한다.'); process.exit(1); }
