// 편차 산출(FR-01). 본문은 16kHz 모노 16비트 PCM이다. 음성은 메모리에서만 쓰고 저장·로그하지 않는다(NFR-01).
// 기준 발화 모델(lib/ref/*.js)은 녹음 확정 후 tools/discrimination-test.mjs --save 로 생성한다.
import { json } from '../lib/server.js';
import { analyze } from '../lib/analyze.js';
import { SENTENCES } from '../lib/sentences.js';

const MAX_BYTES = 16000 * 2 * 16; // 16초
const refs = {};
async function loadRef(id) {
  if (!(id in refs)) {
    try { refs[id] = (await import(`../lib/ref/${id}.js`)).default; } catch { refs[id] = null; }
  }
  return refs[id];
}

export async function POST(request) {
  const id = new URL(request.url).searchParams.get('s');
  const s = SENTENCES[id];
  if (!s) return json({ ok: false, reason: 'bad_sentence' }, 400);
  const ref = await loadRef(id);
  if (!ref) return json({ ok: false, reason: 'ref_missing' }, 503);

  const buf = await request.arrayBuffer();
  if (buf.byteLength < 2 || buf.byteLength > MAX_BYTES) return json({ ok: false, reason: 'bad_audio' }, 400);
  const i16 = new Int16Array(buf, 0, Math.floor(buf.byteLength / 2));
  const pcm = Float32Array.from(i16, (v) => v / 32768);

  let r;
  try { r = analyze(pcm, ref, s.syllables.length); } catch { return json({ ok: false, reason: 'analyze_failed' }, 500); }
  if (r.rejected) return json({ ok: true, rejected: r.rejected });
  // pick이 null이면 「크게 어긋난 곳이 없다」(지목 조건). 점수 조건은 score만 쓴다.
  return json({ ok: true, rejected: null, pick: r.pick, score: r.score });
}
