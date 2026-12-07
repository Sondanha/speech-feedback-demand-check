// 확인 링크 클릭 후 처리. 매직 링크 세션으로 이메일 소유를 확인하고 토큰이 맞을 때만 명단에서 삭제한다.
// 처리 직후 auth 계정도 지워 이메일이 auth.users에 남지 않게 한다. 익명 집계의 등록 여부는 되돌리지 않는다(고지 ⑤).
import { db, json, readJson } from '../lib/server.js';

export async function POST(request) {
  const b = await readJson(request);
  if (typeof b?.access_token !== 'string' || typeof b?.t !== 'string') return json({ ok: false }, 400);

  const { data, error } = await db().auth.getUser(b.access_token);
  if (error || !data?.user?.email) return json({ ok: false }, 401);
  const email = data.user.email.toLowerCase();

  await db().from('registrant').delete().eq('email', email).eq('erase_token', b.t);
  await db().auth.admin.deleteUser(data.user.id);
  return json({ ok: true });
}
