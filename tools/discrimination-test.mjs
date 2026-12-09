// 편차 산출 시험 (과제 2 FR-01).
//   [이번 범위] 입력 의존성: 기준 발화 자체 투입 → 「크게 어긋난 곳이 없다」, 같은 파일 2회 → 같은 결과,
//                서로 다른 녹음 두 개 → 지목 위치나 점수가 다름.
//   [후속 검증, 참고 출력] 변별 3조건: 틀린 음절과 지목 일치 · errA≠errB · 재현성.
// 사용법: node tools/discrimination-test.mjs [--dir 경로] [--ref s1=2] [--save]
//   녹음 이름은 {문장}_{ref1~3|ok1~|errA|errB}[회차].{wav|m4a|...} (예: s1_errA, s1_errA2)
//   --ref s1=2  : s1의 기준 발화로 ref2를 쓴다(기본 ref1).
//   --dir 경로  : samples/ 대신 다른 폴더의 녹음을 읽는다.
//   --save      : 고른 기준 발화로 lib/ref/{문장}.js(서버 전용 모델)와 public/audio/{문장}.wav(재생용)를 만든다.
import { spawnSync } from 'node:child_process';
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpeg from 'ffmpeg-static';
import { SENTENCES } from '../lib/sentences.js';
import { buildReference, analyze, measure, NO_DEVIATION_RATIO } from '../lib/analyze.js';
import { HOP, SR } from '../lib/dsp.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// 일부러 틀린 음절 위치(1부터). samples/녹음목록.txt 와 같다.
const EXPECTED = { s1: { errA: 2, errB: 3 }, s2: { errA: 2, errB: 5 }, s3: { errA: 2, errB: 4 } };

const args = process.argv.slice(2);
const save = args.includes('--save');
const refChoice = {};
const dirIdx = args.indexOf('--dir');
const SAMPLES = dirIdx >= 0 ? args[dirIdx + 1] : join(ROOT, 'samples');
args.forEach((a, i) => { if (a === '--ref') { const [s, n] = args[i + 1].split('='); refChoice[s] = n; } });

function load(file) {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`${file}: ${r.stderr}`);
  const b = r.stdout;
  const out = new Float32Array(b.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = b.readInt16LE(i * 2) / 32768;
  return out;
}

const NAME_RE = /^(s\d)_(ref\d|ok\d+|err[AB]\d*)\.[a-z0-9]+$/i;
const files = readdirSync(SAMPLES).filter((f) => NAME_RE.test(f));
const tagOf = (f) => f.match(NAME_RE)[2];
const fmt = (r) => (r.rejected ? `거절(${r.rejected})` : r.pick == null ? '어긋남 없음' : `${r.pick + 1}번 음절`);
const ok = (r) => r && !r.rejected;

let depPass = true;
for (const [id, s] of Object.entries(SENTENCES)) {
  const n = s.syllables.length;
  const refTag = `ref${refChoice[id] ?? 1}`;
  const mine = files.filter((f) => f.startsWith(`${id}_`));
  const refFile = mine.find((f) => tagOf(f) === refTag);
  console.log(`\n[${id}] ${s.text}  (음절 ${n}개, 기준 ${refTag})`);
  if (!refFile) { console.log('  기준 발화 파일 없음 → 건너뜀'); depPass = false; continue; }
  const refPcm = load(join(SAMPLES, refFile));
  let ref;
  try { ref = buildReference(refPcm, n); } catch (e) { console.log(`  기준 발화 분할 실패: ${e.message}`); depPass = false; continue; }
  console.log(`  음절 경계(초): ${ref.bounds.map((b) => ((b * HOP) / SR).toFixed(2)).join(' | ')}`);

  const res = {};
  for (const f of mine) {
    const r = analyze(load(join(SAMPLES, f)), ref, n);
    res[tagOf(f)] = r;
    const detail = r.rejected ? '' : `  비율 [${r.ratios.map((x) => x.toFixed(2)).join(' ')}]  최대 ${Math.max(...r.ratios).toFixed(2)}  점수 ${r.score}`;
    console.log(`  ${tagOf(f).padEnd(6)}: ${fmt(r).padEnd(10)} 피크 ${r.peaks}개 · ${r.voicedSec.toFixed(2)}초 · ${r.meanDbfs.toFixed(1)}dBFS · SNR ${r.snrDb.toFixed(1)}dB${detail}`);
  }

  // 입력 의존성 (이번 범위)
  const d1 = ok(res[refTag]) && res[refTag].pick == null;
  const others = mine.filter((f) => f !== refFile);
  const twice = others[0] ?? refFile;
  const pcm = load(join(SAMPLES, twice));
  const d2 = JSON.stringify(analyze(pcm, ref, n)) === JSON.stringify(analyze(pcm, ref, n));
  // 서로 다른 녹음의 출력 상이: 두 조건을 따로 본다(재검증 C-3). 점수는 연속값이라 녹음이 다르면 거의 늘 달라지므로,
  // 지목 조건은 점수가 아니라 지목 위치(「어긋남 없음」 포함) 자체가 둘 이상으로 나뉘어야 통과다. 상수 지목은 여기서 걸린다.
  const shown = others.map((f) => res[tagOf(f)]).filter(ok);
  const label = (x) => (x == null ? '없음' : x + 1);
  let d3p = null, d3s = null;
  if (shown.length >= 2) {
    d3p = new Set(shown.map((r) => r.pick)).size >= 2;
    d3s = new Set(shown.map((r) => r.score)).size >= 2;
  }
  const v = (x) => (x == null ? '녹음 부족(결과가 나온 녹음 2개 미만)' : x ? '통과' : '불통과');
  console.log(`  [입력 의존성] 기준 발화 자체 → 어긋남 없음: ${d1 ? '통과' : '불통과'} · 같은 파일 2회(${tagOf(twice)}) 동일: ${d2 ? '통과' : '불통과'}`);
  console.log(`                지목 위치 상이(${shown.map((r) => label(r.pick)).join(',')}): ${v(d3p)} · 점수 상이(${shown.map((r) => r.score).join(',')}): ${v(d3s)}`);
  depPass &&= d1 && d2 && d3p !== false && d3s !== false;

  // 변별 3조건 (후속 검증, 참고)
  const eA = res.errA, eB = res.errB;
  const c1 = ok(eA) && ok(eB) && eA.pick + 1 === EXPECTED[id].errA && eB.pick + 1 === EXPECTED[id].errB;
  const c2 = ok(eA) && ok(eB) && eA.pick !== eB.pick;
  console.log(`  [변별·후속 검증 참고] ① 지목 일치(errA→${EXPECTED[id].errA}, errB→${EXPECTED[id].errB}): ${c1 ? '통과' : '불통과'} · ② errA≠errB: ${c2 ? '통과' : '불통과'}`);

  if (save) {
    mkdirSync(join(ROOT, 'lib', 'ref'), { recursive: true });
    writeFileSync(join(ROOT, 'lib', 'ref', `${id}.js`), `// ${refTag} 기준, tools/discrimination-test.mjs --save 로 생성\nexport default ${JSON.stringify(ref)};\n`);
    const m = measure(refPcm);
    const t0 = Math.max(0, (m.start * HOP) / SR - 0.15), t1 = (m.end * HOP) / SR + 0.15;
    mkdirSync(join(ROOT, 'public', 'audio'), { recursive: true });
    const r = spawnSync(ffmpeg, ['-v', 'error', '-y', '-i', join(SAMPLES, refFile), '-ss', t0.toFixed(3), '-to', t1.toFixed(3), '-ac', '1', '-ar', '24000', join(ROOT, 'public', 'audio', `${id}.wav`)]);
    console.log(`  저장: lib/ref/${id}.js · public/audio/${id}.wav ${r.status === 0 ? '완료' : '실패'}`);
  }
}
console.log(`\n「어긋남 없음」 기준값 ${NO_DEVIATION_RATIO} · 입력 의존성 종합: ${depPass ? '통과' : '불통과 항목 있음'}`);
