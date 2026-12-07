// 음성 특징 추출. 입력은 16kHz 모노 Float32Array(-1~1)다.
export const SR = 16000;
export const FRAME = 400; // 25ms
export const HOP = 160; // 10ms
const NFFT = 512;
const NMEL = 26;
const NMFCC = 13;

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

const hz2mel = (h) => 2595 * Math.log10(1 + h / 700);
const mel2hz = (m) => 700 * (10 ** (m / 2595) - 1);

const HAMMING = Float32Array.from({ length: FRAME }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (FRAME - 1)));

const MEL_FB = (() => {
  const lo = hz2mel(80), hi = hz2mel(7600);
  const pts = Array.from({ length: NMEL + 2 }, (_, i) => Math.floor(((NFFT + 1) * mel2hz(lo + ((hi - lo) * i) / (NMEL + 1))) / SR));
  return Array.from({ length: NMEL }, (_, m) => {
    const f = new Float32Array(NFFT / 2 + 1);
    for (let k = pts[m]; k < pts[m + 1]; k++) f[k] = (k - pts[m]) / Math.max(1, pts[m + 1] - pts[m]);
    for (let k = pts[m + 1]; k < pts[m + 2]; k++) f[k] = (pts[m + 2] - k) / Math.max(1, pts[m + 2] - pts[m + 1]);
    return f;
  });
})();

const DCT = Array.from({ length: NMFCC }, (_, i) => Float32Array.from({ length: NMEL }, (_, j) => Math.cos((Math.PI * i * (j + 0.5)) / NMEL)));

// 프레임별 RMS(dBFS)와 MFCC(c1~c12)를 돌려준다.
export function features(pcm) {
  const nFrames = Math.max(0, Math.floor((pcm.length - FRAME) / HOP) + 1);
  const db = new Float32Array(nFrames);
  const mfcc = [];
  const re = new Float64Array(NFFT), im = new Float64Array(NFFT);
  for (let f = 0; f < nFrames; f++) {
    const off = f * HOP;
    let pow = 0;
    re.fill(0); im.fill(0);
    let prev = off > 0 ? pcm[off - 1] : 0;
    for (let i = 0; i < FRAME; i++) {
      const x = pcm[off + i];
      pow += x * x;
      re[i] = (x - 0.97 * prev) * HAMMING[i];
      prev = x;
    }
    db[f] = 10 * Math.log10(pow / FRAME + 1e-12);
    fft(re, im);
    const spec = new Float64Array(NFFT / 2 + 1);
    for (let k = 0; k <= NFFT / 2; k++) spec[k] = re[k] * re[k] + im[k] * im[k];
    const logmel = MEL_FB.map((fb) => {
      let s = 0;
      for (let k = 0; k < fb.length; k++) s += fb[k] * spec[k];
      return Math.log(s + 1e-10);
    });
    const c = new Float32Array(NMFCC - 1);
    for (let i = 1; i < NMFCC; i++) {
      let s = 0;
      for (let j = 0; j < NMEL; j++) s += DCT[i][j] * logmel[j];
      c[i - 1] = s;
    }
    mfcc.push(c);
  }
  return { db, mfcc };
}

// 발화 구간의 평균·표준편차로 정규화한다(마이크·음량 차이 제거).
export function cmvn(frames) {
  if (!frames.length) return frames;
  const d = frames[0].length;
  const mean = new Float64Array(d), sd = new Float64Array(d);
  for (const f of frames) for (let i = 0; i < d; i++) mean[i] += f[i] / frames.length;
  for (const f of frames) for (let i = 0; i < d; i++) sd[i] += (f[i] - mean[i]) ** 2 / frames.length;
  for (let i = 0; i < d; i++) sd[i] = Math.sqrt(sd[i]) + 1e-6;
  return frames.map((f) => Float32Array.from(f, (v, i) => (v - mean[i]) / sd[i]));
}

export function movingAverage(arr, w) {
  const out = new Float32Array(arr.length);
  const h = Math.floor(w / 2);
  for (let i = 0; i < arr.length; i++) {
    let s = 0, n = 0;
    for (let j = Math.max(0, i - h); j <= Math.min(arr.length - 1, i + h); j++) { s += arr[j]; n++; }
    out[i] = s / n;
  }
  return out;
}
