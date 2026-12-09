// 서버 함수 공통. Supabase는 서버에서만 접근한다(클라이언트에 키를 내보내지 않는다).
import { createClient } from '@supabase/supabase-js';

let client;
export function db() {
  client ??= createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function readJson(request) {
  try { return await request.json(); } catch { return null; }
}

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
export const normalizeEmail = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : '');
export const isEmail = (v) => v.length <= 254 && EMAIL_RE.test(v);
export const isUuid = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

// 수집 종료(과제 1 1-3): 2027-01-31 23:59(한국 시간)가 지나면 집계·등록을 서버에서 받지 않는다. 삭제 요청은 계속 받는다.
export const COLLECTION_END_MS = Date.parse('2027-02-01T00:00:00+09:00');
export const collectionClosed = (now = Date.now()) => now >= COLLECTION_END_MS;
