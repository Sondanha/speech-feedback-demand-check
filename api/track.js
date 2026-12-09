// 익명 집계 전송(FR-02). 동의 직후 create 1건, 이후 같은 토큰으로 update만 한다.
// 허용 목록 밖의 열·값은 버린다. 편차 지표·점수 값·결과 문구·이메일은 받지 않는다(NFR-01). 결과는 범주값(⑱)으로만 받는다.
import { db, json, readJson, isUuid, collectionClosed } from '../lib/server.js';

const SOURCE_RE = /^[a-z0-9_-]{1,32}$/i;
const ONE_OF = (...xs) => (v) => xs.includes(v);
const BOOL = (v) => typeof v === 'boolean';
const COUNT = (v) => Number.isInteger(v) && v >= 0 && v <= 999;
const UPDATABLE = {
  age_ok: BOOL,
  screen_1: ONE_OF('kcontent', 'travel', 'work_study', 'people', 'other', 'no_answer'),
  screen_2: ONE_OF('yes', 'no', 'no_answer'),
  sentence_id: ONE_OF('s1', 's2', 's3'),
  attempt_status: (v) => typeof v === 'string' && /^(started|started_after_unavailable|not_started|rejected|unavailable:(unsupported|denied|busy)|aborted|na_age)$/.test(v),
  listen_status: ONE_OF('heard', 'not_heard', 'play_failed', 'play_blocked'),
  attempts: (v) => Number.isInteger(v) && v >= 0 && v <= 999,
  result_shown: BOOL,
  summary_reached: BOOL,
  skip_reason: ONE_OF('cannot_speak_now', 'later', 'browsing', 'unsure', 'no_answer'),
  result_dispute: (v) => v === true, // ⑰ 결과 이의 여부. 참으로만 갱신한다(회차당 1회)
  output_kind: (v) => typeof v === 'string' && /^(point:[1-9]|none|score:(0-19|20-39|40-59|60-79|80-100))$/.test(v), // ⑱ 결과 출력 종류
  reject_count: COUNT, // ⑲ 거절 횟수(회차 누적)
  abort_count: COUNT, // ⑳ 처리 중단 횟수(회차 누적)
};

export async function POST(request) {
  const b = await readJson(request);
  if (!b || !isUuid(b.token)) return json({ ok: false }, 400);
  // 수집 종료 뒤에는 받지 않는다. 410은 클라이언트 대기열에서 재전송 없이 빠진다. ㉑ 수집일은 DB 기본값으로만 기록한다.
  if (collectionClosed()) return json({ ok: false, reason: 'closed' }, 410);

  if (b.op === 'create') {
    if (!SOURCE_RE.test(b.source ?? '') || !['point', 'score'].includes(b.condition) || !BOOL(b.revisit)) return json({ ok: false }, 400);
    const { error } = await db().from('aggregate').upsert(
      { token: b.token, source: b.source, condition: b.condition, consent: true, revisit: b.revisit },
      { onConflict: 'token', ignoreDuplicates: true },
    );
    return error ? json({ ok: false }, 500) : json({ ok: true });
  }

  if (b.op === 'update' && b.fields && typeof b.fields === 'object') {
    const row = {};
    for (const [k, v] of Object.entries(b.fields)) if (UPDATABLE[k]?.(v)) row[k] = v;
    if (!Object.keys(row).length) return json({ ok: false }, 400);
    const { error } = await db().from('aggregate').update(row).eq('token', b.token);
    return error ? json({ ok: false }, 500) : json({ ok: true });
  }
  return json({ ok: false }, 400);
}
