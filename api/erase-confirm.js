// 확인 링크 클릭 후 처리. 매직 링크 세션으로 이메일 소유를 확인하고 토큰이 맞을 때만 명단에서 삭제한다.
// 처리 직후 auth 계정도 지워 이메일이 auth.users에 남지 않게 한다. 익명 집계의 등록 여부는 되돌리지 않는다(고지 ⑤).
// 지운 행이 0건이면 삭제 완료로 안내하지 않는다(이미 삭제됨·더 새 링크가 발급됨·명단에 없음).
import { db, json, readJson } from '../lib/server.js';

export async function POST(request) {
  const b = await readJson(request);
  if (typeof b?.access_token !== 'string' || typeof b?.t !== 'string') return json({ ok: false }, 400);

  const { data, error } = await db().auth.getUser(b.access_token);
  if (error || !data?.user?.email) return json({ ok: false }, 401);
  const email = data.user.email.toLowerCase();

  const { count, error: delError } = await db().from('registrant').delete({ count: 'exact' }).eq('email', email).eq('erase_token', b.t);
  if (delError) return json({ ok: false, reason: 'store' }, 500);

  // 명단에 이 주소가 더 남아 있지 않을 때만 인증 계정을 지운다.
  // (더 새 링크가 발급된 상태에서 옛 링크를 누른 경우 계정을 남겨 새 링크가 동작하게 한다.)
  const { data: rest } = await db().from('registrant').select('email').eq('email', email).maybeSingle();
  if (!rest) await db().auth.admin.deleteUser(data.user.id);

  if (!count) return json({ ok: false, reason: 'none' }, 409);
  return json({ ok: true });
}
