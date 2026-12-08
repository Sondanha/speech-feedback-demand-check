// 변별 검증 3조건 시험 (과제 2 FR-01 「변별」).
// 사용법: node tools/discrimination-test.mjs [--ref s1=2] [--save]
//   samples/ 안의 {문장}_{ref1~3|ok1|ok2|errA|errB}.{wav|m4a|...} 를 읽는다.
//   --ref s1=2  : s1의 기준 발화로 ref2를 쓴다(기본 ref1). 기준 샘플 교체 시험용.
//   --dir 경로  : samples/ 대신 다른 폴더의 녹음을 읽는다.
//   --save      : 고른 기준 발화로 lib/ref/{문장}.js(서버 전용 모델)와 public/audio/{문장}.wav(재생용)를 만든다.
import { spawnSync } from 'node:child_process';
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpeg from 'ffmpeg-static';
import { SENTENCES } from '../lib/sentences.js';
import { buildReference, analyze, measure } from '../lib/analyze.js';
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

const files = readdirSync(SAMPLES).filter((f) => /^s\d_(ref\d|ok\d|err[AB])\./.test(f));
const find = (id, tag) => files.find((f) => f.startsWith(`${id}_${tag}.`));
const fmt = (r) => (r.rejected ? `거절(${r.rejected})` : `${r.pick + 1}번 음절`);

let allPass = true;
for (const [id, s] of Object.entries(SENTENCES)) {
  const n = s.syllables.length;
  const refTag = `ref${refChoice[id] ?? 1}`;
  console.log(`\n[${id}] ${s.text}  (음절 ${n}개, 기준 ${refTag})`);
  if (!find(id, refTag)) { console.log('  기준 발화 파일 없음 → 건너뜀'); allPass = false; continue; }
  const refPcm = load(join(SAMPLES, find(id, refTag)));
  const alts = ['ref1', 'ref2', 'ref3'].filter((t) => t !== refTag && find(id, t)).map((t) => load(join(SAMPLES, find(id, t))));
  let ref;
  try { ref = buildReference(refPcm, n, alts); } catch (e) { console.log(`  기준 발화 분할 실패: ${e.message}`); allPass = false; continue; }
  console.log(`  음절 경계(초): ${ref.bounds.map((b) => ((b * HOP) / SR).toFixed(2)).join(' | ')}  · 대체 녹음 ${alts.length}개로 기준 비용 산출`);

  const res = {};
  for (const tag of ['ok1', 'ok2', 'errA', 'errB']) {
    const f = find(id, tag);
    if (!f) { console.log(`  ${tag}: 파일 없음`); continue; }
    const r = analyze(load(join(SAMPLES, f)), ref, n);
    res[tag] = r;
    const detail = r.rejected ? '' : `  비율 [${r.ratios.map((x) => x.toFixed(2)).join(' ')}]  점수 ${r.score}`;
    console.log(`  ${tag.padEnd(4)}: ${fmt(r).padEnd(10)} 피크 ${r.peaks}개 · ${r.meanDbfs.toFixed(1)}dBFS · SNR ${r.snrDb.toFixed(1)}dB${detail}`);
  }

  // 조건 ③-a: 같은 파일을 두 번 넣으면 결과가 같다.
  if (find(id, 'ok1')) {
    const pcm = load(join(SAMPLES, find(id, 'ok1')));
    const a = analyze(pcm, ref, n), b = analyze(pcm, ref, n);
    res.same = JSON.stringify(a) === JSON.stringify(b);
  }
  const ok = (r) => r && !r.rejected;
  const c1 = ok(res.errA) && ok(res.errB) && res.errA.pick + 1 === EXPECTED[id].errA && res.errB.pick + 1 === EXPECTED[id].errB;
  const c2 = ok(res.errA) && ok(res.errB) && res.errA.pick !== res.errB.pick;
  const c3 = res.same === true && ok(res.ok1) && ok(res.ok2) && res.ok1.pick === res.ok2.pick;
  console.log(`  ① 지목 일치(errA→${EXPECTED[id].errA}, errB→${EXPECTED[id].errB}): ${c1 ? '통과' : '불통과'}`);
  console.log(`  ② 회차 간 상이(errA≠errB): ${c2 ? '통과' : '불통과'}`);
  console.log(`  ③ 재현성(같은 파일 2회 동일 ${res.same ? 'O' : 'X'} · ok1=ok2 ${ok(res.ok1) && ok(res.ok2) && res.ok1.pick === res.ok2.pick ? 'O' : 'X'}): ${c3 ? '통과' : '불통과'}`);
  allPass &&= c1 && c2 && c3;

  if (save) {
    mkdirSync(join(ROOT, 'lib', 'ref'), { recursive: true });
    writeFileSync(join(ROOT, 'lib', 'ref', `${id}.js`), `// ${refTag} 기준, tools/discrimination-test.mjs --save 로 생성\nexport default ${JSON.stringify(ref)};\n`);
    const m = measure(refPcm);
    const t0 = Math.max(0, (m.start * HOP) / SR - 0.15), t1 = (m.end * HOP) / SR + 0.15;
    mkdirSync(join(ROOT, 'public', 'audio'), { recursive: true });
    const r = spawnSync(ffmpeg, ['-v', 'error', '-y', '-i', join(SAMPLES, find(id, refTag)), '-ss', t0.toFixed(3), '-to', t1.toFixed(3), '-ac', '1', '-ar', '24000', join(ROOT, 'public', 'audio', `${id}.wav`)]);
    console.log(`  저장: lib/ref/${id}.js · public/audio/${id}.wav ${r.status === 0 ? '완료' : '실패'}`);
  }
}
console.log(`\n종합: ${allPass ? '변별 3조건 통과' : '불통과 항목 있음'}`);
