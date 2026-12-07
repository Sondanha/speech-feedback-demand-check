// 삭제 요청(UC-05). 등록된 주소일 때만 확인 링크(Supabase Auth 매직 링크)를 보낸다.
// 응답은 등록 여부·발송 여부와 무관하게 항상 같다(등록 여부 열거 방지).
import { randomBytes } from 'node:crypto';
import { db, json, readJson, normalizeEmail, isEmail } from '../lib/server.js';

const COOLDOWN_MS = 60_000;
const MAX_REQUESTS = 5;
const SAME = () => json({ ok: true });

export async function POST(request) {
  const b = await readJson(request);
  const email = normalizeEmail(b?.email);
  if (!isEmail(email)) return json({ ok: false, reason: 'format' }, 400);

  const { data: row } = await db().from('registrant').select('erase_requests,last_request_at').eq('email', email).maybeSingle();
  if (!row) return SAME();
  const last = row.last_request_at ? Date.parse(row.last_request_at) : 0;
  if (row.erase_requests >= MAX_REQUESTS || Date.now() - last < COOLDOWN_MS) return SAME();

  const t = randomBytes(24).toString('base64url');
  await db().from('registrant')
    .update({ erase_token: t, erase_requests: row.erase_requests + 1, last_request_at: new Date().toISOString() })
    .eq('email', email);

  const origin = new URL(request.url).origin;
  await db().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: `${origin}/erase-confirm.html?t=${t}` },
  });
  return SAME();
}
