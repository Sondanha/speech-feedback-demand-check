// 사전 등록(FR-02, UC-04). 이메일은 명단에만, 집계에는 등록 여부만 쓴다. 두 저장소를 잇는 값을 남기지 않는다.
// 중복 등록은 새 등록과 같은 응답을 준다. 명단 저장이 실패하면 등록 여부를 갱신하지 않는다.
import { db, json, readJson, normalizeEmail, isEmail, isUuid, collectionClosed } from '../lib/server.js';

export async function POST(request) {
  if (collectionClosed()) return json({ ok: false, reason: 'closed' }, 410);
  const b = await readJson(request);
  const email = normalizeEmail(b?.email);
  if (!isEmail(email)) return json({ ok: false, reason: 'format' }, 400);

  const { error } = await db().from('registrant').upsert({ email }, { onConflict: 'email', ignoreDuplicates: true });
  if (error) return json({ ok: false, reason: 'store' }, 500);

  if (isUuid(b?.token)) {
    // 집계 갱신 실패는 등록 완료 안내를 막지 않는다(명단 저장은 이미 끝났다).
    await db().from('aggregate').update({ registered: true }).eq('token', b.token);
  }
  return json({ ok: true });
}
