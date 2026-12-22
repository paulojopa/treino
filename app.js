'use strict';

/* ================= Utilidades ================= */
const KEY = 'treino.v1';
const DAYS = Object.keys(PROGRAM);
const ARCHIVE = window.ARCHIVE || {};
const OLD_DAYS = Object.keys(ARCHIVE);
const ALL = {};
for (const day of OLD_DAYS) for (const ex of ARCHIVE[day].exercises) ALL[ex.id] = { ...ex, day, archived: true };
for (const day of DAYS) for (const ex of PROGRAM[day].exercises) ALL[ex.id] = { ...ex, day };
// Grupos pro histórico e pra planilha: plano atual primeiro, depois o anterior.
const HIST_GROUPS = [
  ...DAYS.map((d) => ({ day: d, title: d, exercises: PROGRAM[d].exercises })),
  ...OLD_DAYS.map((d) => ({ day: d, title: `${d} · treino anterior`, exercises: ARCHIVE[d].exercises })),
];

const $app = document.getElementById('app');
const $timer = document.getElementById('timer');
const $tabs = document.getElementById('tabs');

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (s) => parseFloat(String(s).replace(',', '.'));
const round2 = (n) => Math.round(n * 100) / 100;
const fmt = (n) => (n == null || isNaN(n) ? '—' : String(round2(n)).replace('.', ','));
const fmtClock = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmtRest = (s) => (s >= 60 ? (s % 60 ? `${Math.floor(s / 60)}min${s % 60}s` : `${s / 60} min`) : `${s}s`);
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtDay = (iso) => { const [y, m, d] = iso.slice(0, 10).split('-'); return `${d}/${m}/${y.slice(2)}`; };
const fmtDateTime = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });

/* ================= Estado ================= */
let S;
let view = { name: 'home' };

function defaults() {
  return {
    version: 1, history: {}, workouts: [], measures: [], overrides: {}, active: null, timer: null, running: null, fixes: [],
    settings: { warnLead: 5, sound: true, voice: true, silentMode: false },
  };
}

// Correções de registro do histórico inicial (aplicadas também em quem já tinha o app instalado).
const FIXES = [{
  id: '2026-11-08-rosca-extensora',
  changes: {
    'rosca-barra': { 1: '18x8/20x7/20x8', 2: '19x8/20x8/20x7', 3: '20x8/22x7/22x7', 4: '22x6/22x6/22x6', 5: '22x6/22x6/22x' },
    extensora: { 1: '35x7/35x6/35x6', 2: '35x8/37,5x7/40x6' },
  },
}];
function applyFixes() {
  for (const f of FIXES) {
    if (S.fixes.includes(f.id)) continue;
    for (const [id, weeks] of Object.entries(f.changes)) {
      for (const e of S.history[id] || []) {
        if (e.source === 'seed' && weeks[e.week]) Object.assign(e, { raw: weeks[e.week] }, parseEntry(weeks[e.week]));
      }
    }
    S.fixes.push(f.id);
  }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Erro ao salvar: ' + e.message); } }
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch { S = null; }
  if (!S || S.version !== 1) { S = defaults(); importSeed(); save(); }
  const d = defaults();
  for (const k of Object.keys(d)) if (S[k] === undefined) S[k] = d[k];
  S.settings = { ...d.settings, ...S.settings };
  // Treino em aberto de um plano que não existe mais (ex.: depois de trocar o plano): descarta.
  if (S.active && !PROGRAM[S.active.day]) { S.active = null; S.timer = null; S.running = null; }
  if (S.running && !S.active) S.running = null;
  applyFixes();
  save();
}

/* ================= Parse do formato "pesoxreps/..." ================= */
function parseEntry(raw) {
  if (raw == null || String(raw).trim() === '') return { sets: [], note: null, incomplete: true };
  let s = String(raw).trim();
  const notes = [];
  const paren = s.match(/\(([^)]*)\)/);
  if (paren) { notes.push(paren[1].trim()); s = s.replace(paren[0], ''); }
  const pre = s.match(/^([A-Za-zÀ-ÿ]+)\s*/);
  if (pre) { notes.push(pre[1]); s = s.slice(pre[0].length); }
  const tokens = s.split('/').map((t) => t.replace(/[^\dx.,]/gi, '').replace(/[.,]+$/, '')).filter(Boolean);
  const hasX = tokens.some((t) => /x/i.test(t));
  const sets = [];
  let incomplete = false;
  for (const t of tokens) {
    let m = t.match(/^(\d+(?:[.,]\d+)?)x(\d+)?$/i);
    if (m) {
      const r = m[2] ? parseInt(m[2], 10) : null;
      if (r == null) incomplete = true;
      sets.push({ w: num(m[1]), r });
      continue;
    }
    m = t.match(/^(\d+)$/);
    if (m && !hasX && +m[1] <= 50) { sets.push({ w: null, r: +m[1] }); continue; }
    incomplete = true;
    sets.push({ w: null, r: null, bad: t });
  }
  return { sets, note: notes.join(' · ') || null, incomplete };
}

function serialize(sets) {
  return sets.map((s) => (s.w ? fmt(s.w) + 'x' : '') + (s.r ?? '')).join('/');
}

function importSeed() {
  const seed = JSON.parse(JSON.stringify(SEED));
  S.history = seed.history || {};
  S.workouts = seed.workouts || [];
  S.measures = seed.measures || [];
  S.fixes = seed.fixes || [];
}

/* ================= Lógica de histórico / sugestão ================= */
const cfg = (ex) => ({ ...ex, ...(S.overrides[ex.id] || {}) });
const validSets = (e) => e.sets.filter((s) => !s.bad);
function topW(e) { const ws = validSets(e).filter((s) => s.w != null).map((s) => s.w); return ws.length ? Math.max(...ws) : null; }
function work(e) { const t = topW(e); return validSets(e).filter((s) => t == null || s.w === t); }
const vol = (e) => validSets(e).reduce((a, s) => a + (s.w || 0) * (s.r || 0), 0);
const realEntries = (id) => (S.history[id] || []).filter((e) => e.registrado && validSets(e).length);
const label = (e) => (e.date ? fmtDateTime(e.date) : `semana ${e.week}`);
const repsTxt = (c) => (c.reps[0] === c.reps[1] ? `${c.reps[0]}` : `${c.reps[0]}–${c.reps[1]}`);
const planTxt = (c) => (c.warmup ? `1 × ${c.warmup} + ` : '') + (c.plan || `${c.sets} × ${repsTxt(c)}`);

function suggest(ex) {
  const c = cfg(ex);
  const [lo, hi] = c.reps;
  const wu = c.warmup || 0; // reps da série de aquecimento (sempre a 1ª), quando o exercício tem
  const hist = realEntries(ex.id);
  const res = { sets: [], reason: '', flags: [], progress: false, hist };
  if (!hist.length) {
    if (wu) res.sets.push({ w: null, r: wu });
    for (let i = 0; i < c.sets; i++) res.sets.push({ w: null, r: lo });
    res.reason = 'Sem histórico ainda — escolha a carga e registre.';
    return res;
  }
  // Separa o aquecimento das séries de trabalho: só as de trabalho contam pra progressão.
  const split = (e) => {
    const vs = validSets(e);
    return wu && vs.length > c.sets ? { wuSet: vs[0], main: { ...e, sets: e.sets.slice(e.sets.indexOf(vs[0]) + 1) } } : { wuSet: null, main: e };
  };
  const last = hist.at(-1);
  let base = last;
  if (!c.bodyweight && topW(last) == null) {
    const lw = [...hist].reverse().find((e) => topW(e) != null);
    res.flags.push(`Último registro sem peso anotado ("${last.raw}").` + (lw ? ` Usando ${label(lw)} (${lw.raw}) como referência — confira.` : ''));
    if (lw) base = lw;
  } else if (last.incomplete) {
    res.flags.push(`Último registro incompleto ("${last.raw}") — confira as séries.`);
  }

  const { wuSet, main } = split(base);
  const bs = validSets(main);
  const top = topW(main);
  const wr = work(main).map((s) => s.r).filter((r) => r != null);
  const fallbackR = wr.length ? Math.min(...wr) : lo;
  const n = Math.max(c.sets, bs.length);
  for (let i = 0; i < n; i++) {
    const b = bs[i] || bs.at(-1) || {};
    res.sets.push({ w: c.bodyweight ? (b.w || null) : (b.w ?? top), r: b.r ?? fallbackR });
  }

  const two = hist.slice(-2).map((e) => split(e).main);
  const hit = (e) => !e.incomplete && e.sets.length > 0 && e.sets.every((s) => !s.bad && s.r != null && s.r >= hi) && (c.bodyweight || topW(e) != null);
  if (base === last && two.length === 2 && two.every(hit) && topW(two[0]) === topW(two[1])) {
    res.progress = true;
    if (c.bodyweight) {
      res.reason = `Bateu ${hi} reps em todas as séries nas 2 últimas sessões → progrida: adicione ~${fmt(c.inc)}kg (cinto/halter) ou faça mais reps.`;
    } else {
      res.sets.forEach((s) => { if (s.w === top) { s.w = round2(s.w + c.inc); s.r = lo; } });
      res.reason = `Bateu ${hi} reps em todas as séries nas 2 últimas sessões → +${fmt(c.inc)}kg nas séries de trabalho.`;
    }
  } else {
    const drop = wr.some((r, i) => i > 0 && r < wr[i - 1]);
    res.reason = drop
      ? 'Queda de reps entre as séries na última sessão (fadiga) → manter o mesmo peso.'
      : 'Repetir o peso da última sessão' + (wr.length && Math.min(...wr) < hi ? ` e buscar ${hi} reps em todas as séries.` : '.');
    res.sets.forEach((s) => { if (s.r != null) s.r = Math.min(hi, Math.max(lo, s.r)); });
    if (wr.length && wr.every((r) => r < lo)) res.flags.push(`Reps abaixo da faixa alvo (${repsTxt(c)}). Considere reduzir a carga pra ficar dentro da faixa.`);
  }
  if (wu) res.sets.unshift({ w: wuSet?.w ?? null, r: wu });
  return res;
}

function setsText(sets, bodyweight) {
  return sets.map((s) => {
    const w = s.w ? fmt(s.w) : bodyweight ? 'PC' : '?';
    return `${w}×${s.r ?? '?'}`;
  }).join(' · ');
}

/* ================= Treino ativo ================= */
function exState(id) {
  const a = S.active;
  if (!a.ex[id]) {
    const ex = ALL[id];
    a.ex[id] = ex.cardio
      ? { finished: false, minutes: ex.minutes }
      : { finished: false, sets: suggest(ex).sets.map((s) => ({ ...s, done: false })) };
  }
  return a.ex[id];
}

function openDay(day) {
  const a = S.active;
  if (a && a.day !== day && a.startedAt) {
    if (!confirm(`Tem um treino ${a.day} em andamento. Descartar e começar ${day}?`)) return;
  }
  if (!a || a.day !== day) S.active = { day, startedAt: null, ex: {} };
  save();
  go({ name: 'day', day });
}

function nextOpen(day) {
  return PROGRAM[day].exercises.find((e) => !S.active.ex[e.id]?.finished);
}

function finishEx(id) {
  const st = exState(id);
  st.finished = true;
  if (S.running && S.running.exId === id) { const r = runningSet(); if (r) r.s.startedAt = null; S.running = null; renderTimer(); }
  if (!S.active.startedAt) S.active.startedAt = new Date().toISOString();
  save();
  const next = nextOpen(S.active.day);
  if (next) go({ name: 'ex', id: next.id });
  else finishWorkout(true);
}

function finishWorkout(auto) {
  const a = S.active;
  if (!a) return;
  const pending = PROGRAM[a.day].exercises.filter((e) => !a.ex[e.id]?.finished).length;
  if (!auto && pending && !confirm(`Ainda faltam ${pending} exercício(s). Finalizar o treino mesmo assim?`)) return;
  const now = new Date().toISOString();
  const items = [];
  for (const ex of PROGRAM[a.day].exercises) {
    const st = a.ex[ex.id];
    if (!st) continue;
    if (ex.cardio) { if (st.finished) items.push({ exId: ex.id, cardio: true, minutes: st.minutes }); continue; }
    const sets = st.sets.filter((s) => s.done && s.r != null).map((s) => ({ w: s.w || null, r: +s.r, t: s.t ?? null }));
    if (!sets.length) continue;
    const prev = realEntries(ex.id).at(-1) || null;
    const dur = st.firstStart && st.lastDone ? Math.round((st.lastDone - st.firstStart) / 1000) : null;
    const entry = { id: uid(), week: null, date: now, raw: serialize(sets), registrado: true, source: 'app', sets, dur, incomplete: false, note: null };
    (S.history[ex.id] ||= []).push(entry);
    items.push({
      exId: ex.id, sets, dur,
      prev: prev ? { raw: prev.raw, label: label(prev), top: topW(prev), topReps: work(prev).reduce((t, s) => t + (s.r || 0), 0), vol: vol(prev) } : null,
    });
  }
  const hasSets = items.some((i) => !i.cardio);
  if (!hasSets && !confirm('Nenhuma série foi marcada como feita. Encerrar sem salvar?')) return;
  let w = null;
  if (hasSets) {
    w = { id: uid(), day: a.day, startedAt: a.startedAt || now, endedAt: now, items };
    S.workouts.push(w);
  }
  S.active = null;
  S.timer = null;
  S.running = null;
  cancelBeeps();
  releaseWake();
  save();
  renderTimer();
  go(w ?{ name: 'summary', id: w.id } : { name: 'home' });
}

/* ================= Áudio / voz / timer ================= */
let actx = null;
let speechReady = false;
let scheduled = [];
let beepsScheduled = false;
let lastSpoken = null;

function unlockAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = S.settings.silentMode ? 'playback' : 'ambient'; } catch {}
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state !== 'running') actx.resume().then(() => { if (S.timer && !beepsScheduled) scheduleBeeps(); }).catch(() => {});
  } catch {}
  // iOS só libera a voz se a primeira fala acontecer dentro de um toque
  if (!speechReady && 'speechSynthesis' in window) {
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); speechReady = true; } catch {}
  }
}
function tone(freq, dur, when = 0, gain = 0.6, type = 'sine') {
  if (!actx) return null;
  const t = actx.currentTime + Math.max(0, when);
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(actx.destination);
  o.start(t); o.stop(t + dur + 0.05);
  return o;
}
const beepWarn = (when = 0) => tone(1000, 0.15, when, 0.45, 'square');
const beepEnd = (when = 0) => [tone(784, 0.18, when), tone(1047, 0.18, when + 0.2), tone(1568, 0.6, when + 0.4)];

let ptVoice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices();
  ptVoice = vs.find((v) => /pt[-_]BR/i.test(v.lang)) || vs.find((v) => /^pt/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text) {
  if (!S.settings.voice || !('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR'; if (ptVoice) u.voice = ptVoice;
    u.rate = 1.15; u.volume = 1;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch {}
}
const NUMS = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];

// Os bipes são agendados direto no relógio de áudio: tocam na hora certa mesmo se o JS atrasar.
function cancelBeeps() {
  for (const o of scheduled) { try { o.stop(); } catch {} }
  scheduled = []; beepsScheduled = false;
}
function scheduleBeeps() {
  cancelBeeps();
  const t = S.timer;
  if (!t || !S.settings.sound || !actx || actx.state !== 'running') return;
  const now = Date.now();
  for (let k = S.settings.warnLead; k >= 1; k--) {
    const at = (t.endAt - k * 1000 - now) / 1000;
    if (at >= 0) scheduled.push(beepWarn(at));
  }
  const atEnd = (t.endAt - now) / 1000;
  if (atEnd >= 0) scheduled.push(...beepEnd(atEnd));
  scheduled = scheduled.filter(Boolean);
  beepsScheduled = true;
}

function startRest(exId) {
  const c = cfg(ALL[exId]);
  if (!c.rest) return;
  S.timer = { endAt: Date.now() + c.rest * 1000, total: c.rest, exId };
  lastSpoken = null;
  scheduleBeeps();
  save();
  renderTimer();
}
function tickTimer() {
  tickSet();
  const t = S && S.timer;
  if (!t) return;
  const rem = (t.endAt - Date.now()) / 1000;
  if (rem <= 0) {
    const fresh = rem > -3;
    if (fresh) {
      if (S.settings.sound && !beepsScheduled) beepEnd();
      speak('Vai! Próxima série.');
      document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 1500);
      toast('Descanso acabou — bora pra próxima série!');
    }
    S.timer = null; scheduled = []; beepsScheduled = false;
    save(); renderTimer();
    return;
  }
  const sec = Math.ceil(rem);
  if (sec <= S.settings.warnLead && sec !== lastSpoken) {
    lastSpoken = sec;
    if (sec - rem < 0.7) { // não fala números atrasados (ex.: voltando do segundo plano)
      if (S.settings.sound && !beepsScheduled) beepWarn();
      speak(NUMS[sec] || String(sec));
    }
  }
  const el = $timer.querySelector('.tm-time');
  if (el) {
    el.textContent = fmtClock(rem);
    $timer.querySelector('.tm-bar i').style.width = Math.min(100, (rem / t.total) * 100) + '%';
    $timer.classList.toggle('warn', sec <= S.settings.warnLead);
  }
}

/* Cronômetro da série em execução */
function runningSet() {
  const r = S.running;
  return r && S.active?.ex[r.exId]?.sets[r.i] ? { ...r, s: S.active.ex[r.exId].sets[r.i] } : null;
}
function tickSet() {
  const r = S && runningSet();
  if (!r) return;
  const txt = fmtClock((Date.now() - r.s.startedAt) / 1000);
  document.querySelectorAll('.check.running .clock, #setclock').forEach((el) => { el.textContent = txt; });
}
function startSet(exId, i) {
  const st = exState(exId);
  const s = st.sets[i];
  if (S.timer) { S.timer = null; cancelBeeps(); }
  const old = runningSet();
  if (old) old.s.startedAt = null;
  s.startedAt = Date.now();
  S.running = { exId, i };
  if (!st.firstStart) st.firstStart = s.startedAt;
  if (!S.active.startedAt) S.active.startedAt = new Date().toISOString();
  keepAwake();
  save(); render(); renderTimer();
}
function stopSet() {
  const r = runningSet();
  if (!r) { S.running = null; return; }
  const s = r.s;
  if (s.r == null || s.r === 0) { toast('Preencha as reps da série.'); return; }
  const secs = Math.round((Date.now() - s.startedAt) / 1000);
  s.t = secs >= 3 ? secs : null;
  s.done = true; s.startedAt = null;
  S.active.ex[r.exId].lastDone = Date.now();
  S.running = null;
  startRest(r.exId);
  save(); render();
}

function renderTimer() {
  const t = S.timer;
  const r = !t && runningSet();
  document.body.classList.toggle('has-timer', !!(t || r));
  if (!t && !r) { $timer.hidden = true; $timer.innerHTML = ''; $timer.className = ''; return; }
  $timer.hidden = false;
  if (r) {
    $timer.className = 'set-mode';
    $timer.innerHTML = `
      <div class="tm-bar"><i style="width:100%"></i></div>
      <div class="tm-row">
        <div class="tm-mid"><div class="tm-time" id="setclock">${fmtClock((Date.now() - r.s.startedAt) / 1000)}</div><div class="tm-lbl">Série ${r.i + 1} em execução · ${esc(ALL[r.exId]?.name || '')}</div></div>
        <button class="tm-btn go" data-a="set-stop">✓ Terminei</button>
      </div>`;
    return;
  }
  $timer.className = '';
  $timer.innerHTML = `
    <div class="tm-bar"><i></i></div>
    <div class="tm-row">
      <button class="tm-btn" data-a="t-minus">−15</button>
      <div class="tm-mid"><div class="tm-time">${fmtClock((t.endAt - Date.now()) / 1000)}</div><div class="tm-lbl">Descanso · ${esc(ALL[t.exId]?.name || '')}</div></div>
      <button class="tm-btn" data-a="t-plus">+15</button>
      <button class="tm-btn skip" data-a="t-skip">Pular</button>
    </div>`;
  tickTimer();
}
setInterval(tickTimer, 200);

let wake = null;
async function keepAwake() {
  try {
    if (S.active?.startedAt && 'wakeLock' in navigator && document.visibilityState === 'visible' && !wake) {
      wake = await navigator.wakeLock.request('screen');
      wake.addEventListener('release', () => { wake = null; });
    }
  } catch {}
}
function releaseWake() { try { wake?.release(); } catch {} wake = null; }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { keepAwake(); if (actx && actx.state !== 'running') actx.resume().catch(() => {}); if (S.timer) scheduleBeeps(); tickTimer(); }
});

/* ================= Toast ================= */
let toastT;
function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ================= Views ================= */
function go(v) { view = v; render(); window.scrollTo(0, 0); }

function header(title, { back, sub, right } = {}) {
  return `<header class="hd">
    ${back ? `<button class="back" data-a="nav" data-to='${esc(JSON.stringify(back))}' aria-label="Voltar">‹</button>` : ''}
    <div class="hd-t"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>
    ${right || ''}
  </header>`;
}

function vHome() {
  const a = S.active;
  const lastW = S.workouts.at(-1);
  // Se o último treino registrado é do plano anterior, parte do treino feito fora do app (START_AFTER)
  const lastDay = lastW ? (DAYS.includes(lastW.day) ? lastW.day : window.START_AFTER) : null;
  const nextDay = lastW ? DAYS[(DAYS.indexOf(lastDay) + 1) % DAYS.length] : null;
  const lastOf = (d) => [...S.workouts].reverse().find((w) => w.day === d);
  const now = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return `${header('Treino de hoje', { sub: now, right: `<button class="icon" data-a="nav" data-to='{"name":"settings"}' aria-label="Ajustes">⚙︎</button>` })}
  ${a && a.startedAt ? `<button class="banner" data-a="open-day" data-day="${a.day}"><b>Treino ${a.day} em andamento</b><span>Continuar ›</span></button>` : ''}
  <div class="days">
    ${DAYS.map((d) => {
      const lw = lastOf(d);
      const n = PROGRAM[d].exercises.filter((e) => !e.cardio).length;
      const hasCardio = PROGRAM[d].exercises.some((e) => e.cardio);
      return `<button class="day day-${d.toLowerCase()}" data-a="open-day" data-day="${d}">
        <span class="day-n">${d}</span>
        <span class="day-s">${PROGRAM[d].subtitle}</span>
        <span class="day-m">${n} exercícios${hasCardio ? ' + cardio' : ''}${lw ? ` · último: ${fmtDateTime(lw.endedAt)}` : ''}</span>
        ${d === nextDay ? '<span class="pill">próximo</span>' : ''}
      </button>`;
    }).join('')}
  </div>`;
}

function vDay(day) {
  const a = S.active;
  if (!a || a.day !== day) { S.active = { day, startedAt: null, ex: {} }; save(); }
  const list = PROGRAM[day].exercises;
  const rows = list.map((ex, i) => {
    const st = S.active.ex[ex.id];
    const c = cfg(ex);
    let right = '';
    let meta = '';
    if (ex.cardio) {
      meta = `${ex.minutes} min`;
      right = st?.finished ? '<span class="ok">✓</span>' : '';
    } else {
      meta = `${planTxt(c)} · ${fmtRest(c.rest)}`;
      if (st?.finished) right = '<span class="ok">✓</span>';
      else if (st && st.sets.some((s) => s.done)) right = `<span class="prog">${st.sets.filter((s) => s.done).length}/${st.sets.length}</span>`;
      else {
        const sg = suggest(ex);
        const top = Math.max(0, ...sg.sets.map((s) => s.w || 0));
        right = `<span class="sg">${sg.progress ? '<b class="up">↑</b> ' : ''}${top ? fmt(top) + 'kg' : c.bodyweight ? 'PC' : '?'}${sg.flags.length ? ' <b class="warn-i">!</b>' : ''}</span>`;
      }
    }
    return `<button class="row ${st?.finished ? 'done' : ''}" data-a="open-ex" data-id="${ex.id}">
      <span class="row-i">${i + 1}</span>
      <span class="row-t"><b>${esc(ex.name)}</b><small>${meta}</small></span>
      ${right}<span class="chev">›</span></button>`;
  }).join('');
  const started = !!S.active.startedAt;
  return `${header(day, { back: { name: 'home' }, sub: PROGRAM[day].subtitle })}
    <div class="list">${rows}</div>
    <div class="actions">
      ${started ? '<button class="btn primary" data-a="finish-workout">Finalizar treino</button>' : `<button class="btn primary" data-a="open-ex" data-id="${(nextOpen(day) || list[0]).id}">Começar</button>`}
      ${started ? '<button class="btn ghost" data-a="discard-workout">Descartar treino</button>' : ''}
    </div>`;
}

function vEx(id) {
  const ex = ALL[id];
  if (!S.active || S.active.day !== ex.day) { S.active = { day: ex.day, startedAt: null, ex: {} }; }
  const list = PROGRAM[ex.day].exercises;
  const idx = list.findIndex((e) => e.id === id);
  const st = exState(id);
  save();
  const nav = `<div class="exnav">
      <button class="btn ghost sm" data-a="open-ex" data-id="${list[idx - 1]?.id || ''}" ${idx === 0 ? 'disabled' : ''}>‹ Anterior</button>
      <span>${idx + 1} / ${list.length}</span>
      <button class="btn ghost sm" data-a="open-ex" data-id="${list[idx + 1]?.id || ''}" ${idx === list.length - 1 ? 'disabled' : ''}>Próximo ›</button>
    </div>`;
  const remaining = list.filter((e) => e.id !== id && !S.active.ex[e.id]?.finished).length;

  if (ex.cardio) {
    return `${header(esc(ex.name), { back: { name: 'day', day: ex.day }, sub: ex.day })}
      <section class="card">
        <label class="field"><span>Minutos</span><input data-in="cardio-min" inputmode="numeric" value="${st.minutes ?? ''}"></label>
      </section>
      <div class="actions"><button class="btn primary" data-a="ex-finish" data-id="${id}">${st.finished ? 'Feito ✓' : remaining ? 'Marcar como feito' : 'Feito — ver resumo'}</button></div>
      ${nav}`;
  }

  const c = cfg(ex);
  const sg = suggest(ex);
  const lastTwo = sg.hist.slice(-2).reverse();
  const rows = st.sets.map((s, i) => `
    <div class="set ${s.done ? 'done' : ''}">
      <span class="set-n">${i + 1}</span>
      <div class="step">
        <button data-a="w-dec" data-i="${i}" aria-label="Menos peso">−</button>
        <input data-in="w" data-i="${i}" inputmode="decimal" value="${s.w ? fmt(s.w) : ''}" placeholder="${c.bodyweight ? 'PC' : 'kg'}">
        <button data-a="w-inc" data-i="${i}" aria-label="Mais peso">+</button>
      </div>
      <div class="step">
        <button data-a="r-dec" data-i="${i}" aria-label="Menos reps">−</button>
        <input data-in="r" data-i="${i}" inputmode="numeric" value="${s.r ?? ''}" placeholder="reps">
        <button data-a="r-inc" data-i="${i}" aria-label="Mais reps">+</button>
      </div>
      ${(() => {
        const run = S.running && S.running.exId === id && S.running.i === i && s.startedAt;
        if (s.done) return `<button class="check" data-a="set-tap" data-i="${i}" aria-label="Série feita">✓${s.t ? `<small>${s.t}s</small>` : ''}</button>`;
        if (run) return `<button class="check running" data-a="set-tap" data-i="${i}" aria-label="Terminar série"><span class="clock">${fmtClock((Date.now() - s.startedAt) / 1000)}</span><small>parar</small></button>`;
        return `<button class="check start" data-a="set-tap" data-i="${i}" aria-label="Começar série">▶</button>`;
      })()}
    </div>`).join('');

  return `${header(esc(ex.name), { back: { name: 'day', day: ex.day }, sub: `${ex.day} · ${planTxt(c)} reps` })}
    <section class="card sug ${sg.progress ? 'up' : ''}">
      <div class="sug-h">Sugestão de hoje</div>
      <div class="sug-v">${esc(setsText(sg.sets, c.bodyweight))}</div>
      <p>${esc(sg.reason)}</p>
      ${sg.flags.map((f) => `<p class="flag">⚠︎ ${esc(f)}</p>`).join('')}
      ${ex.note ? `<p class="note">${esc(ex.note)}</p>` : ''}
      ${lastTwo.length ? `<div class="lastrows">${lastTwo.map((e) => `<div><span>${label(e)}</span><code>${esc(e.raw)}</code></div>`).join('')}</div>` : ''}
    </section>
    <div class="sethead"><span></span><span>${c.bodyweight ? '+kg' : 'kg'}</span><span>reps</span><span></span></div>
    <div class="sets">${rows}</div>
    <div class="setops">
      <button class="btn ghost sm" data-a="del-set">− Série</button>
      <div class="rest">Descanso <button data-a="rest-dec">−</button><b>${fmtRest(c.rest)}</b><button data-a="rest-inc">+</button></div>
      <button class="btn ghost sm" data-a="add-set">+ Série</button>
    </div>
    <div class="actions">
      <button class="btn primary" data-a="ex-finish" data-id="${id}">${remaining ? 'Concluir exercício' : 'Concluir e ver resumo'}</button>
    </div>
    ${nav}
    <details class="adv"><summary>Ajustes do exercício</summary>
      <div class="incs">Incremento de carga:
        ${[1, 2, 2.5, 5, 10].map((v) => `<button class="chip ${c.inc === v ? 'on' : ''}" data-a="set-inc" data-v="${v}">${fmt(v)}kg</button>`).join('')}
      </div>
    </details>`;
}

const fmtDur = (s) => (s >= 60 ? `${Math.floor(s / 60)}min${s % 60 ? String(s % 60).padStart(2, '0') + 's' : ''}` : `${s}s`);
function timesLine(sets, dur) {
  if (!sets.some((s) => s.t) && !dur) return '';
  return `<small class="times">⏱ ${sets.map((s) => (s.t ? s.t + 's' : '—')).join(' · ')}${dur ? ` · exercício: ${fmtDur(dur)}` : ''}</small>`;
}
function vSummary(id) {
  const w = S.workouts.find((x) => x.id === id);
  if (!w) return vHome();
  const mins = Math.max(1, Math.round((new Date(w.endedAt) - new Date(w.startedAt)) / 60000));
  const strength = w.items.filter((i) => !i.cardio);
  const totalSets = strength.reduce((a, i) => a + i.sets.length, 0);
  const totalVol = strength.reduce((a, i) => a + vol(i), 0);
  const cmp = (it) => {
    if (!it.prev) return '<span class="cmp">primeira vez</span>';
    const t = topW(it), p = it.prev.top;
    if (t != null && p != null && t !== p) return t > p ? `<span class="cmp up">↑ +${fmt(t - p)}kg</span>` : `<span class="cmp down">↓ ${fmt(t - p)}kg</span>`;
    const dr = work(it).reduce((a, s) => a + (s.r || 0), 0) - it.prev.topReps;
    return dr > 0 ? `<span class="cmp up">= peso · +${dr} reps</span>` : dr < 0 ? `<span class="cmp down">= peso · ${dr} reps</span>` : '<span class="cmp">igual à última</span>';
  };
  return `${header(`Resumo · ${w.day}`, { back: view.from === 'history' ? { name: 'history', tab: 'treinos' } : { name: 'home' }, sub: fmtDateTime(w.endedAt) })}
    <div class="stats">
      <div><b>${mins}</b><span>min</span></div>
      <div><b>${strength.length}</b><span>exercícios</span></div>
      <div><b>${totalSets}</b><span>séries</span></div>
      <div><b>${fmt(Math.round(totalVol))}</b><span>kg volume</span></div>
    </div>
    <div class="list">
      ${w.items.map((it) => `<div class="row static">
        <span class="row-t"><b>${esc(ALL[it.exId]?.name || it.exId)}</b>
        <small>${it.cardio ? `${it.minutes ?? '?'} min` : esc(setsText(it.sets, ALL[it.exId]?.bodyweight))}</small>
        ${it.cardio ? '' : timesLine(it.sets, it.dur)}
        ${it.cardio ? '' : `<small>${cmp(it)}${it.prev ? ` <span class="muted">vs ${esc(it.prev.label)}: ${esc(it.prev.raw)}</span>` : ''}</small>`}</span>
      </div>`).join('')}
    </div>
    ${view.from === 'history' ? `<div class="actions"><button class="btn ghost" data-a="del-workout" data-id="${w.id}">Apagar este treino</button></div>` : '<div class="actions"><button class="btn primary" data-a="nav" data-to=\'{"name":"home"}\'>Fechar</button></div>'}`;
}

const exportBtn = '<button class="btn sm ghost" data-a="export-xlsx">⇩ Excel</button>';
function vHistory(tab = 'exercicios') {
  const seg = `<div class="seg">
    <button class="${tab === 'exercicios' ? 'on' : ''}" data-a="nav" data-to='{"name":"history","tab":"exercicios"}'>Exercícios</button>
    <button class="${tab === 'treinos' ? 'on' : ''}" data-a="nav" data-to='{"name":"history","tab":"treinos"}'>Treinos</button></div>`;
  if (tab === 'treinos') {
    const ws = [...S.workouts].reverse();
    return `${header('Histórico', { right: exportBtn })}${seg}
      ${ws.length ? `<div class="list">${ws.map((w) => `<button class="row" data-a="open-workout" data-id="${w.id}">
        <span class="row-i tag day-${w.day.toLowerCase()}">${w.day[0]}</span>
        <span class="row-t"><b>${w.day}</b><small>${fmtDateTime(w.endedAt)} · ${w.items.filter((i) => !i.cardio).length} exercícios · ${w.items.reduce((a, i) => a + (i.sets?.length || 0), 0)} séries</small></span><span class="chev">›</span></button>`).join('')}</div>`
        : '<p class="empty">Nenhum treino registrado no app ainda. O histórico das planilhas está na aba Exercícios.</p>'}`;
  }
  return `${header('Histórico', { right: exportBtn })}${seg}
    ${HIST_GROUPS.map((g) => `<h2 class="sec">${g.title}</h2><div class="list">${g.exercises.filter((e) => !e.cardio).map((ex) => {
      const h = realEntries(ex.id);
      const last = h.at(-1);
      const first = h.find((e) => topW(e) != null);
      const lt = last ? topW(last) : null;
      const diff = first && lt != null ? lt - topW(first) : null;
      return `<button class="row" data-a="nav" data-to='${esc(JSON.stringify({ name: 'histEx', id: ex.id }))}'>
        <span class="row-t"><b>${esc(ex.name)}</b><small>${last ? `${esc(last.raw)} · ${label(last)}` : 'sem registros'}</small></span>
        ${diff != null && diff !== 0 ? `<span class="cmp ${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '+' : ''}${fmt(diff)}kg</span>` : ''}<span class="chev">›</span></button>`;
    }).join('')}</div>`).join('')}`;
}

function vHistEx(id) {
  const ex = ALL[id];
  const h = S.history[id] || [];
  const maxW = Math.max(1, ...h.map((e) => topW(e) || 0));
  return `${header(esc(ex.name), { back: { name: 'history' }, sub: `${ex.day}${ex.archived ? ' · treino anterior' : ''} · ${h.length} registros` })}
    <p class="hint">Peso máximo de cada sessão. Semanas marcadas como “cópia” não foram registradas na planilha (valor repetido da semana anterior) e não contam pra sugestão.</p>
    <div class="hist">${[...h].reverse().map((e) => {
      const t = topW(e);
      return `<div class="hrow ${e.registrado ? '' : 'copy'}">
        <div class="hrow-h"><span>${label(e)}${e.registrado ? '' : ' · cópia'}${e.note ? ` · <i>${esc(e.note)}</i>` : ''}${e.incomplete ? ' · <i>incompleto</i>' : ''}</span>
        <b>${t != null ? fmt(t) + 'kg' : ex.bodyweight ? 'PC' : '—'}</b>
        ${e.source === 'app' ? `<button class="x" data-a="del-entry" data-id="${id}" data-e="${e.id}" aria-label="Apagar">×</button>` : ''}</div>
        <div class="bar"><i style="width:${t != null ? (t / maxW) * 100 : 0}%"></i></div>
        <code>${esc(e.raw ?? '—')}</code>
        ${timesLine(e.sets, e.dur)}
      </div>`;
    }).join('')}</div>`;
}

const MFIELDS = [
  ['peso_kg', 'Peso', 'kg'], ['ombros_cm', 'Ombros', 'cm'], ['peitoral_cm', 'Peitoral', 'cm'],
  ['braco_cm', 'Braço', 'cm'], ['cintura_cm', 'Cintura', 'cm'], ['coxa_cm', 'Coxa', 'cm'],
];

function chart(metric) {
  const ms = [...S.measures].filter((m) => m[metric] != null).sort((a, b) => a.data.localeCompare(b.data));
  if (!ms.length) return '<p class="empty">Sem dados.</p>';
  const W = 340, H = 150, P = { l: 34, r: 14, t: 18, b: 24 };
  const vals = ms.map((m) => m[metric]);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 2) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.15; lo -= pad; hi += pad;
  const x = (i) => (ms.length === 1 ? (W + P.l - P.r) / 2 : P.l + (i * (W - P.l - P.r)) / (ms.length - 1));
  const y = (v) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  const pts = ms.map((m, i) => `${x(i)},${y(m[metric])}`).join(' ');
  const unit = MFIELDS.find((f) => f[0] === metric)[2];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução">
    ${[lo + pad, hi - pad].map((v) => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${P.l - 6}" y="${y(v) + 4}" text-anchor="end" class="ax">${fmt(Math.round(v * 10) / 10)}</text>`).join('')}
    <polyline points="${pts}" class="line"/>
    ${ms.map((m, i) => `<circle cx="${x(i)}" cy="${y(m[metric])}" r="4" class="dot"/>
      <text x="${x(i)}" y="${y(m[metric]) - 9}" text-anchor="middle" class="val">${fmt(m[metric])}</text>
      <text x="${x(i)}" y="${H - 6}" text-anchor="middle" class="ax">${fmtDay(m.data).slice(0, 5)}</text>`).join('')}
  </svg><div class="unit">${unit}</div>`;
}

function vMeasures() {
  const metric = view.metric || 'peso_kg';
  const ms = [...S.measures].sort((a, b) => b.data.localeCompare(a.data));
  const lastAlt = ms[0]?.altura_m ?? '';
  return `${header('Medidas e fotos', { sub: 'Avaliação ~1x por mês' })}
    <section class="card">
      <div class="chips">${MFIELDS.map(([k, l]) => `<button class="chip ${k === metric ? 'on' : ''}" data-a="m-metric" data-k="${k}">${l}</button>`).join('')}</div>
      ${chart(metric)}
    </section>
    <details class="card form" ${view.openForm ? 'open' : ''}>
      <summary>+ Nova avaliação</summary>
      <p class="hint">Depois de salvar, adicione as 4 fotos (frente, costas, frente e costas fazendo muque) no cartão da avaliação.</p>
      <form id="mform">
        <label class="field"><span>Data</span><input type="date" name="data" value="${todayISO()}"></label>
        ${MFIELDS.map(([k, l, u]) => `<label class="field"><span>${l} (${u})</span><input name="${k}" inputmode="decimal"></label>`).join('')}
        <label class="field"><span>Altura (m)</span><input name="altura_m" inputmode="decimal" value="${fmt(lastAlt)}"></label>
        <label class="field wide"><span>Observação</span><input name="obs"></label>
        <button class="btn primary" data-a="m-save" type="button">Salvar avaliação</button>
      </form>
    </details>
    <div class="mlist">${ms.map((m, i) => {
      const prev = ms[i + 1];
      return `<div class="card m">
        <div class="m-h"><b>${fmtDay(m.data)}</b><button class="x" data-a="m-del" data-id="${m.id}" aria-label="Apagar">×</button></div>
        <div class="m-g">${MFIELDS.map(([k, l, u]) => {
          const v = m[k], p = prev?.[k];
          const d = v != null && p != null ? round2(v - p) : null;
          return `<div><span>${l}</span><b>${fmt(v)}<small>${u}</small></b>${d ? `<em class="${d > 0 ? 'pos' : 'neg'}">${d > 0 ? '+' : ''}${fmt(d)}</em>` : ''}</div>`;
        }).join('')}</div>
        ${m.obs ? `<p class="note">${esc(m.obs)}</p>` : ''}
        ${photoSlots(m)}
      </div>`;
    }).join('')}</div>`;
}

function vSettings() {
  const st = S.settings;
  return `${header('Ajustes', { back: { name: 'home' } })}
    <section class="card">
      <div class="opt"><span>Aviso sonoro antes do fim do descanso</span>
        <div class="chips">${[3, 5, 10].map((n) => `<button class="chip ${st.warnLead === n ? 'on' : ''}" data-a="set-lead" data-v="${n}">${n}s</button>`).join('')}</div></div>
      <div class="opt"><span>Contagem falada<small>Fala “cinco, quatro, três…” e “Vai!” no fim do descanso.</small></span><button class="chip ${st.voice ? 'on' : ''}" data-a="toggle" data-k="voice">${st.voice ? 'Ligada' : 'Desligada'}</button></div>
      <div class="opt"><span>Bipes do timer</span><button class="chip ${st.sound ? 'on' : ''}" data-a="toggle" data-k="sound">${st.sound ? 'Ligado' : 'Desligado'}</button></div>
      <div class="opt"><span>Tocar mesmo com o iPhone no silencioso<small>Pode pausar a música que estiver tocando. Desligado = o som mistura com a música, mas respeita a chave de silêncio.</small></span><button class="chip ${st.silentMode ? 'on' : ''}" data-a="toggle" data-k="silentMode">${st.silentMode ? 'Sim' : 'Não'}</button></div>
      <div class="opt"><span>Testar som e voz</span><button class="chip" data-a="test-sound">▶︎ Tocar</button></div>
    </section>
    <section class="card">
      <h3>Exportar dados</h3>
      <p class="hint">Gera uma planilha Excel (.xlsx) com todas as séries, sessões e medidas — abre no Excel, Numbers ou Google Planilhas.</p>
      <div class="actions"><button class="btn primary" data-a="export-xlsx">Exportar planilha Excel</button></div>
    </section>
    <section class="card">
      <h3>Backup do app</h3>
      <p class="hint">Arquivo pra restaurar o app (não inclui as fotos). Os dados ficam só neste iPhone — exporte de vez em quando e salve no Arquivos/iCloud.</p>
      <div class="actions row2">
        <button class="btn" data-a="export">Exportar backup</button>
        <label class="btn">Importar backup<input type="file" accept="application/json,.json" data-in="import" hidden></label>
      </div>
      <button class="btn ghost danger" data-a="reset">Apagar tudo e recarregar dados iniciais</button>
    </section>
    <p class="hint center">App de Treino · v2 · plano do Tiago (dez/2026)</p>`;
}

function render() {
  let html;
  switch (view.name) {
    case 'day': html = vDay(view.day); break;
    case 'ex': html = vEx(view.id); break;
    case 'summary': html = vSummary(view.id); break;
    case 'history': html = vHistory(view.tab); break;
    case 'histEx': html = vHistEx(view.id); break;
    case 'measures': html = vMeasures(); break;
    case 'settings': html = vSettings(); break;
    default: html = vHome();
  }
  $app.innerHTML = html;
  hydratePhotos($app);
  const tab = ['history', 'histEx'].includes(view.name) || (view.name === 'summary' && view.from === 'history') ? 'history' : view.name === 'measures' ? 'measures' : 'home';
  $tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
}

/* ================= Eventos ================= */
function curSets() { return exState(view.id).sets; }
function stepOf(c) { return c.inc && c.inc <= 2.5 ? c.inc : 2.5; }

const actions = {
  nav: (d) => go(JSON.parse(d.to)),
  tab: (d) => go({ name: d.tab }),
  'open-day': (d) => openDay(d.day),
  'open-ex': (d) => d.id && go({ name: 'ex', id: d.id }),
  'open-workout': (d) => go({ name: 'summary', id: d.id, from: 'history' }),
  'w-dec': (d) => changeW(+d.i, -1),
  'w-inc': (d) => changeW(+d.i, +1),
  'r-dec': (d) => { const s = curSets()[+d.i]; s.r = Math.max(0, (s.r ?? 0) - 1); save(); render(); },
  'r-inc': (d) => { const s = curSets()[+d.i]; s.r = (s.r ?? 0) + 1; save(); render(); },
  'set-tap': (d) => {
    const i = +d.i;
    const s = curSets()[i];
    if (s.done) { if (confirm('Desmarcar esta série?')) { s.done = false; s.t = null; save(); render(); } return; }
    if (S.running && S.running.exId === view.id && S.running.i === i) { stopSet(); return; }
    startSet(view.id, i);
  },
  'set-stop': () => stopSet(),
  'add-set': () => { const ss = curSets(); const l = ss.at(-1) || { w: null, r: cfg(ALL[view.id]).reps[0] }; ss.push({ w: l.w, r: l.r, done: false }); save(); render(); },
  'del-set': () => { const ss = curSets(); if (ss.length > 1 && !ss.at(-1).done) { ss.pop(); save(); render(); } else toast('Só dá pra remover uma série não marcada.'); },
  'rest-dec': () => setOverride(view.id, 'rest', Math.max(15, cfg(ALL[view.id]).rest - 15)),
  'rest-inc': () => setOverride(view.id, 'rest', Math.min(300, cfg(ALL[view.id]).rest + 15)),
  'set-inc': (d) => setOverride(view.id, 'inc', +d.v),
  'ex-finish': (d) => {
    const ex = ALL[d.id];
    if (!ex.cardio) {
      const st = exState(d.id);
      if (!st.sets.some((s) => s.done) && !confirm('Nenhuma série marcada. Concluir mesmo assim (pular exercício)?')) return;
    }
    finishEx(d.id);
  },
  'finish-workout': () => finishWorkout(false),
  'discard-workout': () => { if (confirm('Descartar o treino em andamento? Nada será salvo.')) { S.active = null; S.timer = null; S.running = null; cancelBeeps(); releaseWake(); save(); renderTimer(); go({ name: 'home' }); } },
  'del-workout': (d) => {
    if (!confirm('Apagar este treino e os registros dele no histórico?')) return;
    const w = S.workouts.find((x) => x.id === d.id);
    if (w) for (const h of Object.values(S.history)) { const i = h.findIndex((e) => e.date === w.endedAt && e.source === 'app'); if (i >= 0) h.splice(i, 1); }
    S.workouts = S.workouts.filter((x) => x.id !== d.id);
    save(); go({ name: 'history', tab: 'treinos' });
  },
  'del-entry': (d) => { if (confirm('Apagar este registro?')) { S.history[d.id] = S.history[d.id].filter((e) => e.id !== d.e); save(); render(); } },
  't-minus': () => { if (S.timer) { S.timer.endAt -= 15000; scheduleBeeps(); save(); tickTimer(); } },
  't-plus': () => { if (S.timer) { S.timer.endAt += 15000; S.timer.total += 15; lastSpoken = null; scheduleBeeps(); save(); tickTimer(); } },
  't-skip': () => { S.timer = null; cancelBeeps(); save(); renderTimer(); },
  'm-metric': (d) => { view.metric = d.k; render(); },
  'm-save': () => {
    const f = new FormData(document.getElementById('mform'));
    const m = { id: uid(), data: f.get('data') || todayISO() };
    let any = false;
    for (const [k] of MFIELDS) { const v = num(f.get(k)); m[k] = isNaN(v) ? null : v; if (!isNaN(v)) any = true; }
    const alt = num(f.get('altura_m')); m.altura_m = isNaN(alt) ? null : alt;
    m.obs = (f.get('obs') || '').trim() || null;
    if (!any && !confirm('Nenhuma medida preenchida. Salvar a avaliação só com a data (pra adicionar fotos)?')) return;
    S.measures.push(m); save(); view.openForm = false; render(); toast('Avaliação salva — agora adicione as fotos.');
  },
  'm-del': (d) => { if (confirm('Apagar esta avaliação (medidas e fotos)?')) { S.measures = S.measures.filter((m) => m.id !== d.id); Photos.delMeasure(d.id); save(); render(); } },
  'ph-view': (d) => openViewer(d.key),
  'vw-close': () => closeViewer(),
  'vw-pick': (d) => setViewerKey(d.key),
  'ph-share': () => { const k = viewerKey(); if (k) sharePhoto(k); },
  'ph-del': async () => {
    const k = viewerKey();
    if (!k || !confirm('Apagar esta foto?')) return;
    await Photos.del(k); closeViewer(); render(); toast('Foto apagada.');
  },
  'set-lead': (d) => { S.settings.warnLead = +d.v; save(); render(); },
  toggle: (d) => { S.settings[d.k] = !S.settings[d.k]; save(); unlockAudio(); render(); },
  'test-sound': () => {
    unlockAudio();
    let k = 3;
    const step = () => {
      if (k > 0) { if (S.settings.sound) beepWarn(); speak(NUMS[k]); k--; setTimeout(step, 1000); }
      else { if (S.settings.sound) beepEnd(); speak('Vai! Próxima série.'); }
    };
    step();
  },
  'export-xlsx': () => exportXlsx(),
  export: () => exportBackup(),
  reset: () => { if (confirm('Apagar TODOS os dados do app e voltar ao histórico inicial?')) { localStorage.removeItem(KEY); Photos.clear(); load(); renderTimer(); go({ name: 'home' }); } },
};

function changeW(i, dir) {
  const ss = curSets();
  const c = cfg(ALL[view.id]);
  const old = ss[i].w;
  let w = round2(Math.max(0, (old || 0) + dir * stepOf(c)));
  if (w === 0) w = null;
  ss[i].w = w;
  for (let j = i + 1; j < ss.length; j++) if (!ss[j].done && ss[j].w === old) ss[j].w = w; // propaga pras séries seguintes
  save(); render();
}

function setOverride(id, k, v) { (S.overrides[id] ||= {})[k] = v; save(); render(); }

async function exportBackup() {
  const json = JSON.stringify(S, null, 1);
  const name = `treino-backup-${todayISO()}.json`;
  const file = new File([json], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

document.addEventListener('click', (e) => {
  unlockAudio();
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const fn = actions[b.dataset.a];
  if (fn) { e.preventDefault(); fn(b.dataset); }
});
$tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) go({ name: b.dataset.tab }); });

document.addEventListener('change', async (e) => {
  const el = e.target;
  const k = el.dataset.in;
  if (!k) return;
  if (k === 'w' || k === 'r') {
    const s = curSets()[+el.dataset.i];
    const v = el.value.trim();
    if (k === 'w') { const old = s.w; s.w = v === '' ? null : num(v) || null; const ss = curSets(); for (let j = +el.dataset.i + 1; j < ss.length; j++) if (!ss[j].done && ss[j].w === old) ss[j].w = s.w; }
    else s.r = v === '' ? null : parseInt(v, 10);
    save(); render();
  } else if (k === 'cardio-min') {
    exState(view.id).minutes = parseInt(el.value, 10) || null; save();
  } else if (k === 'photo') {
    const f = el.files[0];
    const key = el.dataset.key;
    if (!f || !key) return;
    toast('Salvando foto…');
    try {
      await Photos.put(key, await resizeImage(f));
      const inViewer = !!el.closest('#viewer');
      render();
      if (inViewer) openViewer(key);
      toast('Foto salva.');
    } catch (err) { toast('Não deu pra salvar a foto: ' + err.message); }
  } else if (k === 'import') {
    const f = el.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data.version !== 1 || !data.history) throw new Error('arquivo inválido');
      if (!confirm('Substituir todos os dados atuais pelo backup?')) return;
      S = data; save(); load(); renderTimer(); go({ name: 'home' }); toast('Backup importado.');
    } catch (err) { toast('Não deu pra importar: ' + err.message); }
  }
});
// Selecionar o conteúdo ao tocar no campo, pra digitar direto
document.addEventListener('focusin', (e) => { if (e.target.matches('.step input')) setTimeout(() => e.target.select(), 0); });

/* ================= Início ================= */
load();
render();
renderTimer();
Photos.init().then(() => { if (view.name === 'measures') render(); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
  // Quando sai uma versão nova, recarrega sozinho (os dados ficam salvos).
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
}
