// 따라 말하기 체험 화면 흐름 (UC-01 ~ UC-04).
// 기기 보존: 세션 상태는 sessionStorage, 세션을 넘는 것은 재방문 표시·전송 보류 건·유실 건수 셋(localStorage).
// 편차 지표와 결과 문구는 기기에만 두고 전송하지 않는다(NFR-01). 화면 언어는 주소 변수로만 유지한다.
import { SENTENCES } from './sentences.js';
import { bi, t, lang, mountLangSelect, CONTACT } from './i18n.js';

const PROCESS_LIMIT_MS = 10_000;
const RECORD_LIMIT_MS = 15_000;
const PENDING_MAX_AGE_MS = 7 * 24 * 3600 * 1000;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
// 처음으로(?home=1): 이 탭의 회차 상태를 비우고 첫 화면(고지)부터 다시 시작한다.
// 재방문 표시·전송 보류 건(localStorage)은 지우지 않는다. 다시 동의하면 새 회차가 시작된다.
if (params.get('home') === '1') {
  sessionStorage.removeItem('sf_state');
  params.delete('home');
  history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}`);
}
const curLang = () => document.documentElement.dataset.lang || lang;

mountLangSelect($('#lang-select'));
$('#contact').textContent = `${CONTACT.ko} · ${CONTACT.tr}`;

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
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
// 대기열은 저장소가 단일 출처다. 전송 중에 track()이 새 건을 덧붙일 수 있으므로
// 지역 사본으로 덮어쓰지 않고, 매 전송 뒤 저장소를 다시 읽어 보낸 건만 뺀다.
let flushing = false;
const sameItem = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function flush() {
  if (flushing) return;
  flushing = true;
  try {
    const q = ls.get('sf_pending', []);
    const fresh = q.filter((x) => Date.now() - x.at < PENDING_MAX_AGE_MS);
    if (fresh.length < q.length) {
      ls.set('sf_lost', ls.get('sf_lost', 0) + (q.length - fresh.length));
      ls.set('sf_pending', fresh);
    }
    for (;;) {
      const head = ls.get('sf_pending', [])[0];
      if (!head) break;
      try {
        const r = await post('/api/track', head.body);
        if (!r.ok && r.status >= 500) break;
      } catch { break; }
      const cur = ls.get('sf_pending', []);
      const i = cur.findIndex((x) => sameItem(x, head));
      if (i >= 0) cur.splice(i, 1);
      ls.set('sf_pending', cur);
    }
  } finally { flushing = false; }
}
function track(body) {
  const q = ls.get('sf_pending', []);
  q.push({ id: crypto.randomUUID(), at: Date.now(), body });
  ls.set('sf_pending', q);
  flush();
}
const update = (fields) => { if (S.token) track({ op: 'update', token: S.token, fields }); };
window.addEventListener('online', flush);
setInterval(flush, 15_000);
flush();

// ---------- 화면 전환·진행 단계 ----------
function show(id) {
  $$('.screen').forEach((el) => el.classList.toggle('hidden', el.id !== id));
  const step = Number($(`#${id}`).dataset.step);
  $('#steps').classList.toggle('hidden', !S.token || id === 'scr-age-stop');
  $$('#steps li').forEach((li) => {
    const n = Number(li.dataset.step);
    li.classList.toggle('on', n === step);
    li.classList.toggle('done', n < step);
  });
  S.screen = id; save();
  window.scrollTo(0, 0);
}
function status(key, warn = false) {
  const el = $('#try-status');
  el.innerHTML = key ? bi(key) : '';
  el.classList.toggle('warn', warn);
}

// ---------- 1. 고지·동의·연령 ----------
$('#btn-consent').addEventListener('click', () => {
  const fixed = ['point', 'score'].includes(params.get('c')) ? params.get('c') : null;
  const src = (params.get('src') || 'direct').replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'direct';
  S.token = crypto.randomUUID();
  S.condition = fixed || (Math.random() < 0.5 ? 'point' : 'score');
  S.source = ls.get('sf_operator', false) ? '_operator' : fixed ? '_fixed' : src;
  const revisit = ls.get('sf_visited', false) === true;
  ls.set('sf_visited', true);
  S.attempt = null; S.listen = null; S.attempts = 0; S.rejects = 0; S.aborts = 0; S.results = []; S.skipAsked = false; S.disputed = false; S.q1order = null;
  save();
  track({ op: 'create', token: S.token, source: S.source, condition: S.condition, revisit });
  $('#consent-bar').classList.add('hidden');
  $('#age-step').classList.remove('hidden');
  $('#age-step').scrollIntoView({ behavior: 'smooth', block: 'center' });
});
$$('[data-age]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.age === 'ok') { update({ age_ok: true }); arrangeQ1(); show('scr-screen'); }
  else { S.attempt = 'na_age'; save(); update({ age_ok: false, attempt_status: 'na_age' }); show('scr-age-stop'); }
}));

// ---------- 2. 선별 문항 ----------
// 계기 선택지(문항 ①)의 순서는 회차마다 무작위로 섞는다. 「기타」는 맨 끝에 둔다. 새로고침해도 같은 회차면 순서를 유지한다.
function arrangeQ1() {
  const group = $('#scr-screen [data-q="screen_1"]');
  const btns = [...group.querySelectorAll('button')];
  const pool = btns.filter((b) => b.dataset.v !== 'other').map((b) => b.dataset.v);
  if (!S.q1order || S.q1order.length !== pool.length) {
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    S.q1order = pool; save();
  }
  const by = Object.fromEntries(btns.map((b) => [b.dataset.v, b]));
  group.replaceChildren(...S.q1order.map((v) => by[v]), by.other);
}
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
const meaning = (s) => s.meaning[curLang()] ?? s.meaning.en;
function renderPick() {
  $('#sentence-list').replaceChildren(...Object.entries(SENTENCES).map(([id, s], i) => {
    const b = document.createElement('button');
    b.className = 's-card';
    b.innerHTML = `<span class="idx">${i + 1}</span><span><span class="k"></span><span class="r"></span><span class="m"></span></span>
      <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    b.querySelector('.k').textContent = s.text;
    b.querySelector('.r').textContent = s.romanization;
    b.querySelector('.m').textContent = meaning(s);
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
  update({ sentence_id: id });
  if (!S.attempt) setAttempt('not_started');
  if (!S.listen) setListen('not_heard');
  renderSentence();
  resetTryView();
  show('scr-try');
}
function renderSentence(markIdx = null) {
  const s = SENTENCES[S.sentence];
  const el = $('#try-text');
  if (markIdx == null) el.textContent = s.text;
  else {
    let n = -1;
    el.replaceChildren(...[...s.text].map((ch) => {
      if (/[가-힣]/.test(ch)) n++;
      if (n === markIdx && /[가-힣]/.test(ch)) { const m = document.createElement('mark'); m.textContent = ch; return m; }
      return document.createTextNode(ch);
    }));
  }
  $('#try-rom').textContent = s.romanization;
  $('#try-meaning').textContent = meaning(s);
}
function resetTryView() {
  $('#result').classList.add('hidden');
  $('#trial-note').classList.add('hidden');
  $('#after-result').classList.add('hidden');
  $('#dispute-wrap').classList.add('hidden');
  $('#copy-wrap').classList.add('hidden');
  $('#recorder').classList.remove('hidden');
  $('#btn-skip-record').parentElement.classList.remove('hidden');
  setMic('idle');
  status('');
}
function setMic(state) {
  const mic = $('#btn-record');
  mic.classList.toggle('rec', state === 'rec');
  mic.classList.toggle('busy', state === 'busy');
  mic.disabled = state === 'busy';
  $('#rec-label').innerHTML = bi(state === 'rec' ? 'try.stop' : state === 'busy' ? 'try.processing' : 'try.tap');
  $('#timer').classList.toggle('hidden', state !== 'rec');
  $('#meter').classList.toggle('on', state === 'rec');
  if (state !== 'rec') $$('#meter i').forEach((i) => { i.style.height = '6px'; });
}

// 기준 발화 듣기: 누름으로만 시작. 재생 실패와 재생 차단을 구분한다.
let audio;
$('#btn-listen').addEventListener('click', () => {
  audio?.pause();
  const pill = $('#btn-listen');
  audio = new Audio(`/audio/${S.sentence}.wav`);
  let started = false;
  audio.addEventListener('playing', () => { started = true; pill.classList.add('playing'); setListen('heard'); }, { once: true });
  audio.addEventListener('ended', () => pill.classList.remove('playing'), { once: true });
  audio.addEventListener('error', () => { pill.classList.remove('playing'); setListen('play_failed'); status('try.play_failed', true); }, { once: true });
  audio.play().catch((e) => { if (e.name === 'NotAllowedError') { setListen('play_blocked'); status('try.play_blocked', true); } });
  setTimeout(() => { if (!started && !audio.error && S.listen !== 'heard') setListen('play_blocked'); }, 4000);
});

// 녹음: 15초에서 자동 종료. 녹음 중 입력 크기를 막대로 보인다.
let rec, chunks, recTimer, tickTimer, stream, meterCtx, raf;
$('#btn-record').addEventListener('click', async () => {
  if (rec?.state === 'recording') { rec.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return unavailable('unsupported');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (e) {
    return unavailable(e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'denied' : e.name === 'NotReadableError' || e.name === 'AbortError' ? 'busy' : 'unsupported');
  }
  audio?.pause();
  chunks = [];
  rec = new MediaRecorder(stream);
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = onRecorded;
  rec.start();
  S.triedHere = true; save();
  resetTryView();
  setMic('rec');
  status('try.recording');
  const t0 = Date.now();
  const fmt = (ms) => `0:${String(Math.floor(ms / 1000)).padStart(2, '0')}`;
  tickTimer = setInterval(() => { $('#timer').textContent = `${fmt(Date.now() - t0)} / 0:15`; }, 200);
  recTimer = setTimeout(() => rec.state === 'recording' && rec.stop(), RECORD_LIMIT_MS);
  startMeter(stream);
});
function startMeter(st) {
  try {
    meterCtx = new (window.AudioContext || window.webkitAudioContext)();
    const an = meterCtx.createAnalyser(); an.fftSize = 512;
    meterCtx.createMediaStreamSource(st).connect(an);
    const buf = new Uint8Array(an.fftSize);
    const bars = $$('#meter i');
    const loop = () => {
      an.getByteTimeDomainData(buf);
      let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
      bars.forEach((b, i) => { const h = 6 + Math.max(0, peak / 128 * 22 * (0.55 + 0.45 * Math.sin(i * 1.7 + Date.now() / 120))); b.style.height = `${h.toFixed(1)}px`; });
      raf = requestAnimationFrame(loop);
    };
    loop();
  } catch { /* 막대 표시는 부가 기능 */ }
}
function stopMeter() { cancelAnimationFrame(raf); meterCtx?.close().catch(() => {}); meterCtx = null; }

function unavailable(reason) {
  setAttempt(`unavailable:${reason}`);
  status(`try.${reason}`, true);
  // 인앱 브라우저처럼 녹음이 막힌 환경: 다른 브라우저로 열 수 있게 주소 복사 버튼을 보인다.
  $('#copy-wrap').classList.toggle('hidden', reason !== 'unsupported');
}
$('#btn-copy-url').addEventListener('click', async () => {
  const u = new URL(location.href);
  u.searchParams.delete('op'); u.searchParams.delete('c');
  const text = u.href;
  let done = false;
  try { await navigator.clipboard.writeText(text); done = true; } catch { /* 아래 대체 경로 */ }
  if (!done) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select();
    try { done = document.execCommand('copy'); } catch { done = false; }
    ta.remove();
  }
  // 다른 브라우저로 여는 안내는 그대로 두고 버튼 문구만 바꾼다.
  if (done) { const b = $('#btn-copy-url'); b.innerHTML = bi('try.copied'); setTimeout(() => { b.innerHTML = bi('try.copy_url'); }, 2500); }
  else window.prompt(t('try.copy_url').ko, text);
});

async function onRecorded() {
  clearTimeout(recTimer); clearInterval(tickTimer); stopMeter();
  stream.getTracks().forEach((tr) => tr.stop());
  setMic('busy');
  status('');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PROCESS_LIMIT_MS);
  // 결과를 만들지 못한 경우(10초 초과·서버 오류·기준 발화 부재·음성 해석 실패·응답 형식 오류)는 모두 `처리 중단`으로 기록한다.
  try {
    const pcm = await toPcm16k(new Blob(chunks, { type: rec.mimeType }));
    chunks = null;
    const r = await fetch(`/api/analyze?s=${S.sentence}`, { method: 'POST', body: pcm, signal: ctrl.signal, headers: { 'content-type': 'application/octet-stream' } });
    const j = await r.json().catch(() => ({ ok: false }));
    clearTimeout(timer);
    setMic('idle');
    if (!r.ok || !j.ok) { countAbort(); status('try.error', true); }
    else if (j.rejected) { countReject(); status(`rej.${j.rejected}`, true); }
    else showResult(j);
  } catch (e) {
    clearTimeout(timer);
    setMic('idle');
    countAbort();
    status(e.name === 'AbortError' ? 'try.aborted' : 'try.error', true);
  }
}

// ⑲·⑳ 회차 안의 거절·처리 중단 횟수. 착수 여부(⑨)는 결과를 받은 뒤 내리지 않으므로 횟수는 따로 누적한다.
function countReject() { S.rejects = (S.rejects || 0) + 1; save(); update({ reject_count: Math.min(S.rejects, 999) }); setAttempt('rejected'); }
function countAbort() { S.aborts = (S.aborts || 0) + 1; save(); update({ abort_count: Math.min(S.aborts, 999) }); setAttempt('aborted'); }
// ⑱ 결과 출력 종류: 표시한 형태의 범주값만 보낸다(편차 지표·점수 값은 보내지 않는다).
function outputKind(r) {
  if (S.condition === 'point') return r.pick == null ? 'none' : `point:${r.pick + 1}`;
  const b = Math.min(4, Math.floor(r.score / 20));
  return `score:${['0-19', '20-39', '40-59', '60-79', '80-100'][b]}`;
}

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
  S.last = { pick: r.pick, score: r.score };
  S.results.push({ sentence: S.sentence, pick: r.pick, score: r.score });
  save();
  setAttempt('started');
  update({ attempts: S.attempts, result_shown: true, output_kind: outputKind(r) });
  renderResult();
  $('#recorder').classList.add('hidden');
  $('#btn-skip-record').parentElement.classList.add('hidden');
  $('#result').classList.remove('hidden');
  $('#trial-note').classList.remove('hidden');
  $('#after-result').classList.remove('hidden');
  showDispute();
  $('#result').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function renderResult() {
  if (!S.last) return;
  const s = SENTENCES[S.sentence];
  const box = $('#result');
  if (S.condition === 'point') {
    const k = S.last.pick; // null = 크게 어긋난 곳이 없다
    renderSentence(k);
    box.innerHTML = `<div class="chips">${s.syllables.map((syl, i) => `<span class="chip${i === k ? ' hit' : ''}"><span class="pos">${i + 1}</span><b>${syl}</b><small>${s.roman[i]}</small></span>`).join('')}</div>
      <p class="lead">${k == null ? bi('res.none') : bi('res.point', { n: k + 1, s: s.syllables[k], r: s.roman[k] })}</p>`;
  } else {
    renderSentence();
    const v = S.last.score, C = 2 * Math.PI * 62;
    box.innerHTML = `<div class="gauge"><svg viewBox="0 0 150 150"><defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6d5dfc"/><stop offset="1" stop-color="#ff7a59"/></linearGradient></defs>
      <circle cx="75" cy="75" r="62" fill="none" stroke="#efecff" stroke-width="12"/>
      <circle cx="75" cy="75" r="62" fill="none" stroke="url(#gg)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(C * v / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 75 75)"/>
      <text x="75" y="82" text-anchor="middle" font-size="36" font-weight="800" fill="#1b1a2e">${v}</text><text x="75" y="104" text-anchor="middle" font-size="12" fill="#6b6a80">/ 100</text></svg>
      <div class="lbl">${bi('res.score')}</div></div>`;
  }
}

// 결과 이의: 두 조건 모두 같은 자리에 둔다. 회차(집계 토큰)당 1회만 반영한다.
function showDispute() {
  $('#dispute-wrap').classList.remove('hidden');
  const b = $('#btn-dispute');
  b.disabled = !!S.disputed;
  b.innerHTML = bi(S.disputed ? 'res.dispute_done' : 'res.dispute');
}
$('#btn-dispute').addEventListener('click', () => {
  if (S.disputed) return;
  S.disputed = true; save();
  update({ result_dispute: true });
  showDispute();
});

$('#btn-again').addEventListener('click', () => { S.last = null; save(); renderSentence(); resetTryView(); });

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
function renderSummary() {
  const body = $('#summary-body');
  if (!S.results?.length) { body.innerHTML = `<p class="muted">${bi('sum.none')}</p>`; return; }
  body.innerHTML = S.results.map((r) => {
    const s = SENTENCES[r.sentence];
    const v = S.condition !== 'point' ? `${r.score} / 100` : r.pick == null ? bi('res.none_short') : `${r.pick + 1} · ${s.syllables[r.pick]} (${s.roman[r.pick]})`;
    return `<div class="row"><span>${s.text}</span><span class="v">${v}</span></div>`;
  }).join('');
}
function goSummary() {
  update({ summary_reached: true });
  renderSummary();
  show('scr-summary');
}
$('#btn-summary-again').addEventListener('click', () => { renderPick(); show('scr-pick'); });

$('#form-register').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#register-error');
  const email = $('#email').value.trim();
  const btn = $('#form-register button');
  err.classList.add('hidden');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { err.innerHTML = bi('reg.format'); return err.classList.remove('hidden'); }
  btn.disabled = true;
  try {
    const r = await post('/api/register', { email, token: S.token });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) { $('#email').value = ''; show('scr-done'); return; }
    err.innerHTML = bi(j.reason === 'format' ? 'reg.format' : j.reason === 'closed' ? 'reg.closed' : 'reg.store');
  } catch {
    err.innerHTML = bi('reg.store');
  } finally { btn.disabled = false; }
  err.classList.remove('hidden');
});

// ---------- 6. 등록 완료 ----------
$('#btn-done-again').addEventListener('click', () => { renderPick(); show('scr-pick'); });

// ---------- 처음으로 (상단 로고) ----------
// 체험 화면에서 녹음하지 않고 떠나면 다른 화면 내 버튼과 같이 미착수 이유를 1회 묻는다.
$('#brand-home').addEventListener('click', (e) => {
  if (S.screen !== 'scr-try') return;
  e.preventDefault();
  const href = e.currentTarget.href;
  leaveTry(() => { location.href = href; });
});

// ---------- 언어 변경 시 동적 영역 다시 그리기 ----------
window.addEventListener('langchange', () => {
  if (S.screen === 'scr-pick') renderPick();
  if (S.screen === 'scr-try' && S.sentence) {
    if ($('#result').classList.contains('hidden')) renderSentence(); else { renderResult(); showDispute(); }
    const recState = $('#btn-record').classList.contains('rec') ? 'rec' : $('#btn-record').classList.contains('busy') ? 'busy' : 'idle';
    $('#rec-label').innerHTML = bi(recState === 'rec' ? 'try.stop' : recState === 'busy' ? 'try.processing' : 'try.tap');
  }
  if (S.screen === 'scr-summary') renderSummary();
});

// ---------- 새로고침 복원 ----------
if (S.token && S.screen && S.screen !== 'scr-notice') {
  if (S.screen === 'scr-try' && S.sentence) enterTry(S.sentence);
  else if (S.screen === 'scr-summary') goSummary();
  else { if (S.screen === 'scr-pick') renderPick(); show(S.screen); }
}
