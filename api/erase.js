// 삭제 요청(UC-05). 등록된 주소일 때만 확인 링크(Supabase Auth 매직 링크)를 보낸다.
// 응답 문구와 응답 시간은 등록 여부·발송 여부와 무관하게 같다(등록 여부 열거 방지):
// 조회·발송은 응답 뒤(waitUntil)에서 처리하고, 응답은 형식 검사 뒤 고정 지연을 두고 돌려준다.
import { randomBytes } from 'node:crypto';
import { waitUntil } from '@vercel/functions';
import { db, json, readJson, normalizeEmail, isEmail } from '../lib/server.js';

const WINDOW_MS = 24 * 3600 * 1000; // 같은 주소 24시간 안 5회까지
const MAX_REQUESTS = 5;
const RESPONSE_DELAY_MS = 800;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function process(email, origin) {
  const { data: row, error } = await db().from('registrant').select('erase_requests,last_request_at').eq('email', email).maybeSingle();
  if (error || !row) return;
  const last = row.last_request_at ? Date.parse(row.last_request_at) : 0;
  // 최근 요청에서 24시간이 지나면 횟수를 새로 센다.
  const count = Date.now() - last >= WINDOW_MS ? 0 : row.erase_requests;
  if (count >= MAX_REQUESTS) return;

  const t = randomBytes(24).toString('base64url');
  const { error: sendError } = await db().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: `${origin}/erase-confirm.html?t=${t}` },
  });
  // 발송 실패는 횟수를 올리지 않고 토큰도 바꾸지 않는다(이전 링크가 있으면 그대로 유효).
  if (sendError) { console.error('erase: send failed'); return; } // 주소·사유는 기록하지 않는다
  await db().from('registrant')
    .update({ erase_token: t, erase_requests: count + 1, last_request_at: new Date().toISOString() })
    .eq('email', email);
}

export async function POST(request) {
  const b = await readJson(request);
  const email = normalizeEmail(b?.email);
  if (!isEmail(email)) return json({ ok: false, reason: 'format' }, 400);
  const work = process(email, new URL(request.url).origin).catch(() => console.error('erase: failed'));
  waitUntil(work);
  await sleep(RESPONSE_DELAY_MS);
  return json({ ok: true });
}
