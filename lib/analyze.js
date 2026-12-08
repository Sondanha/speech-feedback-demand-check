// 편차 산출(더미 구현): 기준 발화와 학습자 발화를 MFCC + DTW로 정렬하고,
// 기준 발화의 음절 구간별 정렬 비용을 기준 발화 대체 녹음의 비용으로 나눈 비율이 가장 큰 음절을 지목한다.
// 지목의 정확성은 보증하지 않는다(과제 1 제외 ②).
import { features, cmvn, movingAverage, HOP, SR } from './dsp.js';

// 거절 임계값 (과제 2 FR-01). 배포 전 기기 3대 이상에서 실측 후 고정한다.
export const THRESHOLDS = {
  minVoicedSec: 0.5,
  minMeanDbfs: -45,
  minSnrDb: 10,
  syllableTolerance: (n) => (n <= 6 ? 1 : 2),
  peakProminenceDb: 4,
};

const pct = (arr, p) => {
  const s = Float32Array.from(arr).sort();
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const lin = (db) => 10 ** (db / 10);
const toDb = (x) => 10 * Math.log10(x + 1e-12);

function findPeaks(env, lo, hi, { minDist = 8, minProm = 0, minHeight = -Infinity } = {}) {
  const peaks = [];
  for (let i = lo + 1; i < hi - 1; i++) {
    if (!(env[i] >= env[i - 1] && env[i] > env[i + 1]) || env[i] < minHeight) continue;
    let l = env[i], r = env[i];
    for (let j = i - 1; j >= lo && env[j] <= env[i]; j--) l = Math.min(l, env[j]);
    for (let j = i + 1; j < hi && env[j] <= env[i]; j++) r = Math.min(r, env[j]);
    const prom = env[i] - Math.max(l, r);
    if (prom >= minProm) peaks.push({ i, prom, h: env[i] });
  }
  // 가까운 피크는 높은 쪽만 남긴다.
  const kept = [];
  for (const p of [...peaks].sort((a, b) => b.h - a.h)) {
    if (kept.every((k) => Math.abs(k.i - p.i) >= minDist)) kept.push(p);
  }
  return kept.sort((a, b) => a.i - b.i);
}

// 녹음의 기본 측정값: 발화 구간, 평균 음압, 신호대잡음비, 음절 피크.
export function measure(pcm) {
  const { db, mfcc } = features(pcm);
  if (db.length < 10) return { db, mfcc, voicedSec: 0, meanDbfs: -120, snrDb: 0, start: 0, end: 0, peaks: [] };
  let sum = 0;
  for (const x of pcm) sum += x * x;
  const meanDbfs = toDb(sum / pcm.length);
  // 녹음기가 앞뒤에 넣는 디지털 무음(-120dB 근처)을 잡음 바닥 계산에서 뺀다.
  // 빼지 않으면 바닥이 -120으로 잡혀 방 잡음 전체가 발화 구간으로 들어간다.
  const live = db.filter((v) => v > -100);
  const floor = pct(live.length >= 10 ? live : db, 0.1);
  const active = [];
  for (let i = 0; i < db.length; i++) if (db[i] > floor + 10 && db[i] > -60) active.push(i);
  const start = active.length ? Math.max(0, active[0] - 3) : 0;
  const end = active.length ? Math.min(db.length, active[active.length - 1] + 4) : 0;
  const noise = [...db].filter((v) => v <= floor + 3);
  const actPow = active.reduce((s, i) => s + lin(db[i]), 0) / Math.max(1, active.length);
  const noisePow = noise.reduce((s, v) => s + lin(v), 0) / Math.max(1, noise.length);
  const snrDb = active.length ? toDb(actPow) - toDb(noisePow) : 0;
  const env = movingAverage(db, 5);
  const peaks = findPeaks(env, start, end, { minDist: 8, minProm: THRESHOLDS.peakProminenceDb, minHeight: floor + 12 });
  return { db, env, mfcc, floor, voicedSec: ((end - start) * HOP) / SR, meanDbfs, snrDb, start, end, peaks };
}

// 거절 판정 4종. 통과하면 null, 아니면 사유 코드.
export function rejectReason(m, expectedSyllables) {
  if (m.voicedSec < THRESHOLDS.minVoicedSec) return 'too_short';
  if (m.meanDbfs < THRESHOLDS.minMeanDbfs) return 'too_quiet';
  if (m.snrDb < THRESHOLDS.minSnrDb) return 'too_noisy';
  if (Math.abs(m.peaks.length - expectedSyllables) > THRESHOLDS.syllableTolerance(expectedSyllables)) return 'syllable_mismatch';
  return null;
}

// 기준 발화의 음절 경계: 알려진 음절 수 N만큼 두드러진 피크를 고르고 피크 사이 최저점을 경계로 둔다.
export function segmentReference(m, n) {
  const cands = findPeaks(m.env, m.start, m.end, { minDist: 6, minProm: 0.5, minHeight: m.floor + 6 });
  if (cands.length < n) throw new Error(`기준 발화에서 음절 피크를 ${n}개 찾지 못했다(${cands.length}개)`);
  const chosen = [...cands].sort((a, b) => b.prom - a.prom).slice(0, n).sort((a, b) => a.i - b.i);
  const bounds = [m.start];
  for (let k = 0; k < n - 1; k++) {
    let best = chosen[k].i;
    for (let j = chosen[k].i; j <= chosen[k + 1].i; j++) if (m.env[j] < m.env[best]) best = j;
    bounds.push(best);
  }
  bounds.push(m.end);
  return bounds; // 길이 n+1, 기준 발화 구간 내부 프레임 번호(start 기준이 아님)
}

const dist = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
};

// DTW 정렬 후 기준 프레임별 평균 비용을 돌려준다.
function alignCost(ref, usr) {
  const R = ref.length, U = usr.length;
  const band = Math.max(Math.abs(R - U) + 10, Math.floor(Math.max(R, U) * 0.3));
  const D = new Float64Array((R + 1) * (U + 1)).fill(Infinity);
  const C = new Float64Array((R + 1) * (U + 1));
  const at = (i, j) => i * (U + 1) + j;
  D[0] = 0;
  for (let i = 1; i <= R; i++) {
    const jc = Math.round((i * U) / R);
    for (let j = Math.max(1, jc - band); j <= Math.min(U, jc + band); j++) {
      const c = dist(ref[i - 1], usr[j - 1]);
      C[at(i, j)] = c;
      D[at(i, j)] = c + Math.min(D[at(i - 1, j - 1)], D[at(i - 1, j)], D[at(i, j - 1)]);
    }
  }
  const sum = new Float64Array(R), cnt = new Uint32Array(R);
  let i = R, j = U;
  while (i > 0 && j > 0) {
    sum[i - 1] += C[at(i, j)]; cnt[i - 1]++;
    const d = D[at(i - 1, j - 1)], u = D[at(i - 1, j)], l = D[at(i, j - 1)];
    if (d <= u && d <= l) { i--; j--; } else if (u <= l) i--; else j--;
  }
  return Float64Array.from(sum, (s, k) => (cnt[k] ? s / cnt[k] : 0));
}

const voicedMfcc = (m) => cmvn(m.mfcc.slice(m.start, m.end));

function syllableCosts(refFeat, bounds, usrFeat) {
  const perFrame = alignCost(refFeat, usrFeat);
  const out = [];
  for (let k = 0; k < bounds.length - 1; k++) {
    const a = bounds[k] - bounds[0], b = bounds[k + 1] - bounds[0];
    let s = 0;
    for (let f = a; f < b; f++) s += perFrame[f];
    out.push(s / Math.max(1, b - a));
  }
  return out;
}

// 기준 발화 모델: 특징, 음절 경계, 대체 녹음으로 잰 음절별 기준 비용.
export function buildReference(refPcm, n, alternatePcms = []) {
  const m = measure(refPcm);
  const bounds = segmentReference(m, n);
  const feat = voicedMfcc(m);
  const alt = alternatePcms.map((p) => syllableCosts(feat, bounds, voicedMfcc(measure(p))));
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const baseline = alt.length
    ? bounds.slice(1).map((_, k) => mean(alt.map((c) => c[k])))
    : null;
  return { feat: feat.map((f) => Array.from(f, (v) => Math.round(v * 1000) / 1000)), bounds, baseline };
}

// 학습자 발화 1건을 판정한다.
export function analyze(pcm, ref, n) {
  const m = measure(pcm);
  const reason = rejectReason(m, n);
  const base = { voicedSec: m.voicedSec, meanDbfs: m.meanDbfs, snrDb: m.snrDb, peaks: m.peaks.length };
  if (reason) return { rejected: reason, ...base };
  const feat = ref.feat.map((f) => Float32Array.from(f));
  const costs = syllableCosts(feat, ref.bounds, voicedMfcc(m));
  const baseline = ref.baseline ?? costs.map(() => costs.reduce((a, b) => a + b, 0) / costs.length);
  const ratios = costs.map((c, k) => c / Math.max(1e-6, baseline[k]));
  let pick = 0;
  ratios.forEach((r, k) => { if (r > ratios[pick]) pick = k; });
  const overall = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  const score = Math.max(0, Math.min(100, Math.round(100 - 40 * (overall - 1))));
  return { rejected: null, ...base, ratios, pick, score };
}
