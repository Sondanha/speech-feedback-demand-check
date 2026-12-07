// 따라 말하기 체험 화면 흐름 (UC-01 ~ UC-04).
// 기기 보존: 세션 상태는 sessionStorage, 세션을 넘는 것은 재방문 표시·전송 보류 건·유실 건수 셋(localStorage).
// 편차 지표와 결과 문구는 기기에만 두고 전송하지 않는다(NFR-01).
import { SENTENCES } from './sentences.js';

const CONTACT = '수집 주체: 한국외국어대학교 「비즈니스시스템분석및설계」 수강생(학번 202300487) · 연락처 확정 예정';
const PROCESS_LIMIT_MS = 10_000;
const RECORD_LIMIT_MS = 15_000;
const PENDING_MAX_AGE_MS = 7 * 24 * 3600 * 1000;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const params = new URLSearchParams(location.search);

// ---------- 기기 보존 ----------
const S = JSON.parse(sessionStorage.getItem('sf_state') || '{}');
const save = () => sessionStorage.setItem('sf_state', JSON.stringify(S));
const ls = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};
if (params.get('op') === '1') ls.set('sf_operator', true);
if (params.get('op') === '0') localStorage.removeItem('sf_operator');

// ---------- 집계 전송 (보류·재전송) ----------
async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r;
}
let flushing = false;
async function flush() {
  if (flushing) return;
  flushing = true;
  let q = ls.get('sf_pending', []);
  const fresh = q.filter((x) => Date.now() - x.at < PENDING_MAX_AGE_MS);
  if (fresh.length < q.length) ls.set('sf_lost', ls.get('sf_lost', 0) + (q.length - fresh.length));
  q = fresh;
  while (q.length) {
    try {
      const r = await post('/api/track', q[0].body);
      if (!r.ok && r.status >= 500) break;
    } catch { break; }
    q.shift();
    ls.set('sf_pending', q);
  }
  ls.set('sf_pending', q);
  flushing = false;
}
function track(body) {
  const q = ls.get('sf_pending', []);
  q.push({ at: Date.now(), body });
  ls.set('sf_pending', q);
  flush();
}
const update = (fields) => { if (S.token) track({ op: 'update', token: S.token, fields }); };
window.addEventListener('online', flush);
setInterval(flush, 15_000);
flush();

// ---------- 화면 전환 ----------
function show(id) {
  $$('.screen').forEach((el) => el.classList.toggle('hidden', el.id !== id));
  S.screen = id; save();
  window.scrollTo(0, 0);
}

// ---------- 1. 고지·동의·연령 ----------
$$('[data-contact]').forEach((el) => { el.textContent = CONTACT; });
$('#btn-consent').addEventListener('click', () => {
  const fixed = ['point', 'score'].includes(params.get('c')) ? params.get('c') : null;
  const src = (params.get('src') || 'direct').replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'direct';
  S.token = crypto.randomUUID();
  S.condition = fixed || (Math.random() < 0.5 ? 'point' : 'score');
  S.source = ls.get('sf_operator', false) ? '_operator' : fixed ? '_fixed' : src;
  const revisit = ls.get('sf_visited', false) === true;
  ls.set('sf_visited', true);
  S.attempt = null; S.listen = null; S.attempts = 0; S.results = []; S.skipAsked = false;
  save();
  track({ op: 'create', token: S.token, source: S.source, condition: S.condition, revisit });
  $('#consent-step').classList.add('hidden');
  $('#age-step').classList.remove('hidden');
});
$$('[data-age]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.age === 'ok') { update({ age_ok: true }); show('scr-screen'); }
  else { S.attempt = 'na_age'; save(); update({ age_ok: false, attempt_status: 'na_age' }); show('scr-age-stop'); }
}));

// ---------- 2. 선별 문항 ----------
const answers = {};
$$('#scr-screen .choices').forEach((group) => {
  group.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const same = answers[group.dataset.q] === b.dataset.v;
    answers[group.dataset.q] = same ? undefined : b.dataset.v;
    group.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(!same && x === b)));
  });
});
function finishScreening(skip) {
  update({ screen_1: (!skip && answers.screen_1) || 'no_answer', screen_2: (!skip && answers.screen_2) || 'no_answer' });
  renderPick(); show('scr-pick');
}
$('#btn-screen-next').addEventListener('click', () => finishScreening(false));
$('#btn-screen-skip').addEventListener('click', () => finishScreening(true));

// ---------- 3. 문장 선택 ----------
function renderPick() {
  const list = $('#sentence-list');
  list.replaceChildren(...Object.entries(SENTENCES).map(([id, s]) => {
    const b = document.createElement('button');
    b.innerHTML = `<span class="ko"></span><span class="rom"></span><span class="en"></span>`;
    b.querySelector('.ko').textContent = s.text;
    b.querySelector('.rom').textContent = s.romanization;
    b.querySelector('.en').textContent = s.meaning;
    b.addEventListener('click', () => enterTry(id));
    return b;
  }));
}

// ---------- 4. 체험 ----------
const isStarted = (v) => v === 'started' || v === 'started_after_unavailable';
function setAttempt(v) {
  const cur = S.attempt;
  if (isStarted(cur) && !isStarted(v)) return; // 한 번 결과를 받은 회차는 내리지 않는다
  if (v === 'started' && (cur?.startsWith('unavailable') || S.wasUnavailable)) v = 'started_after_unavailable';
  if (v.startsWith('unavailable')) S.wasUnavailable = true;
  if (cur === v) return;
  S.attempt = v; save(); update({ attempt_status: v });
}
function setListen(v) {
  if (S.listen === 'heard' || S.listen === v) return;
  S.listen = v; save(); update({ listen_status: v });
}

function enterTry(id) {
  S.sentence = id; S.triedHere = false; save();
  const s = SENTENCES[id];
  update({ sentence_id: id });
  if (!S.attempt) setAttempt('not_started');
  if (!S.listen) setListen('not_heard');
  $('#try-text').textContent = s.text;
  $('#try-rom').textContent = s.romanization;
  $('#try-meaning').textContent = s.meaning;
  resetTryView();
  show('scr-try');
}
function resetTryView() {
  $('#result').classList.add('hidden');
  $('#trial-note').classList.add('hidden');
  $('#after-result').classList.add('hidden');
  $('#btn-record').disabled = false;
  status('');
}
function status(msg, warn = false) {
  const el = $('#try-status');
  el.innerHTML = msg; el.classList.toggle('warn', warn);
}

// 기준 발화 듣기: 누름으로만 시작. 재생 실패와 재생 차단을 구분한다.
let audio;
$('#btn-listen').addEventListener('click', () => {
  audio?.pause();
  audio = new Audio(`/audio/${S.sentence}.wav`);
  let started = false;
  audio.addEventListener('playing', () => { started = true; setListen('heard'); }, { once: true });
  audio.addEventListener('error', () => {
    setListen('play_failed');
    status('기준 발화를 재생하지 못했습니다. 녹음은 계속할 수 있습니다.<span class="en">The reference audio could not be played. You can still record.</span>', true);
  }, { once: true });
  audio.play().catch((e) => {
    if (e.name === 'NotAllowedError') {
      setListen('play_blocked');
      status('브라우저가 소리 재생을 막았습니다.<span class="en">Your browser blocked audio playback.</span>', true);
    }
  });
  setTimeout(() => { if (!started && !audio.error && S.listen !== 'heard') setListen('play_blocked'); }, 4000);
});

// 녹음: 15초에서 자동 종료.
let rec, chunks, recTimer, stream;
$('#btn-record').addEventListener('click', async () => {
  if (rec?.state === 'recording') { rec.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return unavailable('unsupported');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false } });
  } catch (e) {
    return unavailable(e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'denied' : e.name === 'NotReadableError' || e.name === 'AbortError' ? 'busy' : 'unsupported');
  }
  chunks = [];
  rec = new MediaRecorder(stream);
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = onRecorded;
  rec.start();
  S.triedHere = true; save();
  resetTryView();
  const btn = $('#btn-record');
  btn.innerHTML = '■ 멈추기<span class="en">Stop</span>'; btn.classList.add('recording');
  status('녹음 중… 문장을 따라 말한 뒤 멈추기를 누르세요.<span class="en">Recording… say the sentence, then press Stop.</span>');
  recTimer = setTimeout(() => rec.state === 'recording' && rec.stop(), RECORD_LIMIT_MS);
});
function unavailable(reason) {
  setAttempt(`unavailable:${reason}`);
  const msg = {
    unsupported: '이 브라우저에서는 녹음할 수 없습니다. 듣기는 계속할 수 있습니다.<span class="en">Recording is not supported in this browser. You can still listen.</span>',
    denied: '마이크 권한이 거부되었습니다. 브라우저 설정에서 허용한 뒤 다시 누르세요.<span class="en">Microphone permission was denied. Allow it in your browser settings and try again.</span>',
    busy: '다른 앱이 마이크를 쓰고 있습니다.<span class="en">Another app is using the microphone.</span>',
  }[reason];
  status(msg, true);
}

async function onRecorded() {
  clearTimeout(recTimer);
  stream.getTracks().forEach((t) => t.stop());
  const btn = $('#btn-record');
  btn.innerHTML = '● 녹음<span class="en">Record</span>'; btn.classList.remove('recording'); btn.disabled = true;
  status('결과를 만드는 중…<span class="en">Working on your result…</span>');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PROCESS_LIMIT_MS);
  try {
    const pcm = await toPcm16k(new Blob(chunks, { type: rec.mimeType }));
    chunks = null;
    const r = await fetch(`/api/analyze?s=${S.sentence}`, { method: 'POST', body: pcm, signal: ctrl.signal, headers: { 'content-type': 'application/octet-stream' } });
    const j = await r.json();
    clearTimeout(timer);
    if (!j.ok) {
      status(j.reason === 'ref_missing'
        ? '이 문장은 아직 준비 중입니다.<span class="en">This sentence is not ready yet.</span>'
        : '처리하지 못했습니다. 다시 녹음해 주세요.<span class="en">Something went wrong. Please record again.</span>', true);
    } else if (j.rejected) {
      setAttempt('rejected');
      status(`${REJECT[j.rejected] ?? ''} 다시 녹음해 주세요.<span class="en">${REJECT_EN[j.rejected] ?? ''} Please record again.</span>`, true);
    } else {
      showResult(j);
    }
  } catch (e) {
    clearTimeout(timer);
    if (e.name === 'AbortError') {
      setAttempt('aborted');
      status('처리가 너무 오래 걸려 중단했습니다. 다시 녹음해 주세요.<span class="en">Processing took too long and was stopped. Please record again.</span>', true);
    } else {
      status('녹음을 처리하지 못했습니다. 다시 녹음해 주세요.<span class="en">The recording could not be processed. Please record again.</span>', true);
    }
  } finally {
    btn.disabled = false;
  }
}
const REJECT = { too_short: '녹음이 너무 짧습니다.', too_quiet: '소리가 너무 작습니다.', too_noisy: '주변 소음이 큽니다.', syllable_mismatch: '제시한 문장과 길이가 많이 다릅니다.' };
const REJECT_EN = { too_short: 'The recording was too short.', too_quiet: 'The sound was too quiet.', too_noisy: 'There was too much background noise.', syllable_mismatch: "The recording doesn't match the length of the sentence." };

async function toPcm16k(blob) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC();
  const buf = await ac.decodeAudioData(await blob.arrayBuffer());
  ac.close();
  const oac = new OfflineAudioContext(1, Math.max(1, Math.ceil(buf.duration * 16000)), 16000);
  const src = oac.createBufferSource();
  src.buffer = buf; src.connect(oac.destination); src.start();
  const f = (await oac.startRendering()).getChannelData(0);
  const out = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) out[i] = Math.max(-32768, Math.min(32767, Math.round(f[i] * 32767)));
  return out;
}

function showResult(r) {
  S.attempts += 1;
  S.results.push({ sentence: S.sentence, pick: r.pick, score: r.score });
  save();
  setAttempt('started');
  update({ attempts: S.attempts, result_shown: true });
  const s = SENTENCES[S.sentence];
  const box = $('#result');
  if (S.condition === 'point') {
    const k = r.pick, pos = k + 1;
    box.innerHTML = `<p></p><p class="en"></p>`;
    box.children[0].textContent = `문장의 ${pos}번째 음절 「${s.syllables[k]}」(${s.roman[k]})이 기준 발화와 가장 크게 달랐습니다.`;
    box.children[1].textContent = `Syllable ${pos} of the sentence, “${s.syllables[k]}” (${s.roman[k]}), differed most from the reference.`;
    const t = $('#try-text');
    t.replaceChildren(...s.text.split('').map((ch) => document.createTextNode(ch)));
    markSyllable(t, s, k);
  } else {
    box.innerHTML = `<span>종합 점수 · Overall score</span><span class="score"></span>`;
    box.querySelector('.score').textContent = `${r.score} / 100`;
  }
  box.classList.remove('hidden');
  $('#trial-note').classList.remove('hidden');
  $('#after-result').classList.remove('hidden');
  status('');
}
function markSyllable(el, s, k) {
  let n = -1;
  const parts = [];
  for (const ch of s.text) {
    if (/[가-힣]/.test(ch)) n++;
    if (n === k && /[가-힣]/.test(ch)) { const m = document.createElement('mark'); m.textContent = ch; parts.push(m); }
    else parts.push(document.createTextNode(ch));
  }
  el.replaceChildren(...parts);
}

$('#btn-again').addEventListener('click', () => { $('#try-text').textContent = SENTENCES[S.sentence].text; resetTryView(); });

// 미착수 이유: 녹음하지 않고 체험 화면을 떠날 때 1회 묻는다.
function leaveTry(next) {
  if (S.triedHere || S.skipAsked || isStarted(S.attempt)) return next();
  S.skipAsked = true; save();
  const dlg = $('#dlg-skip');
  dlg.onclick = (e) => {
    const b = e.target.closest('[data-skip]');
    if (!b) return;
    update({ skip_reason: b.dataset.skip });
    dlg.close(); next();
  };
  dlg.oncancel = () => { update({ skip_reason: 'no_answer' }); next(); };
  dlg.showModal();
}
$('#btn-back-pick').addEventListener('click', () => leaveTry(() => { renderPick(); show('scr-pick'); }));
$('#btn-skip-record').addEventListener('click', () => leaveTry(goSummary));
$('#btn-summary').addEventListener('click', goSummary);

// ---------- 5. 결과 요약·출시 안내·사전 등록 ----------
function goSummary() {
  update({ summary_reached: true });
  const body = $('#summary-body');
  if (!S.results.length) {
    body.innerHTML = '<p>이번에는 결과를 받지 않았습니다.<span class="en">You did not get a result this time.</span></p>';
  } else {
    body.replaceChildren(...S.results.map((r) => {
      const s = SENTENCES[r.sentence];
      const p = document.createElement('p');
      p.textContent = S.condition === 'point'
        ? `${s.text} — ${r.pick + 1}번째 음절 「${s.syllables[r.pick]}」(${s.roman[r.pick]})`
        : `${s.text} — ${r.score} / 100`;
      return p;
    }));
  }
  show('scr-summary');
}
$('#btn-summary-again').addEventListener('click', () => { renderPick(); show('scr-pick'); });

$('#form-register').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#register-error');
  const email = $('#email').value.trim();
  const btn = e.submitter || $('#form-register button');
  err.classList.add('hidden');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    err.innerHTML = '이메일 형식을 확인해 주세요.<span class="en">Please check the email format.</span>';
    return err.classList.remove('hidden');
  }
  btn.disabled = true;
  try {
    const r = await post('/api/register', { email, token: S.token });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) { $('#email').value = ''; show('scr-done'); return; }
    err.innerHTML = j.reason === 'format'
      ? '이메일 형식을 확인해 주세요.<span class="en">Please check the email format.</span>'
      : '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.<span class="en">Could not save. Please try again shortly.</span>';
  } catch {
    err.innerHTML = '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.<span class="en">Could not save. Please try again shortly.</span>';
  } finally { btn.disabled = false; }
  err.classList.remove('hidden');
});

// ---------- 6. 등록 완료 ----------
$('#btn-done-again').addEventListener('click', () => { renderPick(); show('scr-pick'); });

// ---------- 새로고침 복원 ----------
if (S.token && S.screen && S.screen !== 'scr-notice') {
  if (S.screen === 'scr-try' && S.sentence) enterTry(S.sentence);
  else if (S.screen === 'scr-summary') goSummary();
  else { if (S.screen === 'scr-pick') renderPick(); show(S.screen); }
}
