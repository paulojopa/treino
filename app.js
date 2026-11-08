'use strict';

/* ================= Utilidades ================= */
const KEY = 'treino.v1';
const DAYS = Object.keys(PROGRAM);
const ALL = {};
for (const day of DAYS) for (const ex of PROGRAM[day].exercises) ALL[ex.id] = { ...ex, day };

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
    version: 1, history: {}, workouts: [], measures: [], overrides: {}, active: null, timer: null,
    settings: { warnLead: 5, sound: true, silentMode: false },
  };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Erro ao salvar: ' + e.message); } }
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch { S = null; }
  if (!S || S.version !== 1) { S = defaults(); importSeed(); save(); }
  const d = defaults();
  for (const k of Object.keys(d)) if (S[k] === undefined) S[k] = d[k];
  S.settings = { ...d.settings, ...S.settings };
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
  const bySeed = {};
  for (const ex of Object.values(ALL)) bySeed[(ex.seed || ex.name).toLowerCase()] = ex;
  S.history = {};
  for (const list of Object.values(SEED.historico_treino)) {
    for (const item of list) {
      const ex = bySeed[item.exercicio.toLowerCase()];
      if (!ex) continue;
      S.history[ex.id] = item.historico_semanal.map((w, i) => ({
        id: 'seed' + i, week: i + 1, date: null, raw: w.value, registrado: w.registrado, source: 'seed', ...parseEntry(w.value),
      }));
    }
  }
  S.measures = SEED.historico_medidas.map((m) => ({ id: uid(), ...m }));
}

/* ================= Lógica de histórico / sugestão ================= */
const cfg = (ex) => ({ ...ex, ...(S.overrides[ex.id] || {}) });
const validSets = (e) => e.sets.filter((s) => !s.bad);
function topW(e) { const ws = validSets(e).filter((s) => s.w != null).map((s) => s.w); return ws.length ? Math.max(...ws) : null; }
function work(e) { const t = topW(e); return validSets(e).filter((s) => t == null || s.w === t); }
const vol = (e) => validSets(e).reduce((a, s) => a + (s.w || 0) * (s.r || 0), 0);
const realEntries = (id) => (S.history[id] || []).filter((e) => e.registrado && validSets(e).length);
const label = (e) => (e.date ? fmtDateTime(e.date) : `semana ${e.week}`);

function suggest(ex) {
  const c = cfg(ex);
  const [lo, hi] = c.reps;
  const hist = realEntries(ex.id);
  const res = { sets: [], reason: '', flags: [], progress: false, hist };
  if (!hist.length) {
    for (let i = 0; i < c.sets; i++) res.sets.push({ w: null, r: lo });
    res.reason = 'Sem histórico ainda — escolha a carga e registre.';
    return res;
  }
  const last = hist.at(-1);
  let base = last;
  if (!c.bodyweight && topW(last) == null) {
    const lw = [...hist].reverse().find((e) => topW(e) != null);
    res.flags.push(`Último registro sem peso anotado ("${last.raw}").` + (lw ? ` Usando ${label(lw)} (${lw.raw}) como referência — confira.` : ''));
    if (lw) base = lw;
  } else if (last.incomplete) {
    res.flags.push(`Último registro incompleto ("${last.raw}") — confira as séries.`);
  }

  const bs = validSets(base);
  const top = topW(base);
  const wr = work(base).map((s) => s.r).filter((r) => r != null);
  const fallbackR = wr.length ? Math.min(...wr) : lo;
  const n = Math.max(c.sets, bs.length);
  for (let i = 0; i < n; i++) {
    const b = bs[i] || bs.at(-1) || {};
    res.sets.push({ w: c.bodyweight ? (b.w || null) : (b.w ?? top), r: b.r ?? fallbackR });
  }

  const two = hist.slice(-2);
  const hit = (e) => !e.incomplete && e.sets.every((s) => !s.bad && s.r != null && s.r >= hi) && (c.bodyweight || topW(e) != null);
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
    if (wr.length && wr.every((r) => r < lo)) res.flags.push(`Reps abaixo da faixa alvo (${lo}–${hi}). Considere reduzir a carga pra ficar dentro da faixa.`);
  }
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
    const sets = st.sets.filter((s) => s.done && s.r != null).map((s) => ({ w: s.w || null, r: +s.r }));
    if (!sets.length) continue;
    const prev = realEntries(ex.id).at(-1) || null;
    const entry = { id: uid(), week: null, date: now, raw: serialize(sets), registrado: true, source: 'app', sets, incomplete: false, note: null };
    (S.history[ex.id] ||= []).push(entry);
    items.push({
      exId: ex.id, sets,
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
  releaseWake();
  save();
  renderTimer();
  go(w ? { name: 'summary', id: w.id } : { name: 'home' });
}

/* ================= Áudio / timer ================= */
let actx = null;
function unlockAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = S.settings.silentMode ? 'playback' : 'ambient';
  } catch {}
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state !== 'running') actx.resume();
  } catch {}
}
function tone(freq, dur, when = 0, gain = 0.35, type = 'sine') {
  if (!actx) return;
  const t = actx.currentTime + when;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(actx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
const beepWarn = () => tone(880, 0.12, 0, 0.3, 'square');
const beepEnd = () => { tone(784, 0.16, 0, 0.45); tone(1047, 0.16, 0.18, 0.45); tone(1568, 0.5, 0.36, 0.5); };

function startRest(exId) {
  const c = cfg(ALL[exId]);
  if (!c.rest) return;
  S.timer = { endAt: Date.now() + c.rest * 1000, total: c.rest, exId };
  lastBeep = null;
  save();
  renderTimer();
}
let lastBeep = null;
function tickTimer() {
  const t = S && S.timer;
  if (!t) return;
  const rem = (t.endAt - Date.now()) / 1000;
  if (rem <= 0) {
    if (rem > -3 && S.settings.sound) beepEnd();
    S.timer = null; save(); renderTimer();
    if (rem > -3) { document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 1500); toast('Descanso acabou — bora pra próxima série!'); }
    return;
  }
  const sec = Math.ceil(rem);
  if (sec <= S.settings.warnLead && sec !== lastBeep) { lastBeep = sec; if (S.settings.sound) beepWarn(); }
  const el = $timer.querySelector('.tm-time');
  if (el) {
    el.textContent = fmtClock(rem);
    $timer.querySelector('.tm-bar i').style.width = Math.min(100, (rem / t.total) * 100) + '%';
    $timer.classList.toggle('warn', sec <= S.settings.warnLead);
  }
}
function renderTimer() {
  const t = S.timer;
  document.body.classList.toggle('has-timer', !!t);
  if (!t) { $timer.hidden = true; $timer.innerHTML = ''; return; }
  $timer.hidden = false;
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
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { keepAwake(); tickTimer(); } });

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
  const nextDay = lastW ? DAYS[(DAYS.indexOf(lastW.day) + 1) % DAYS.length] : null;
  const lastOf = (d) => [...S.workouts].reverse().find((w) => w.day === d);
  const now = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return `${header('Treino de hoje', { sub: now, right: `<button class="icon" data-a="nav" data-to='{"name":"settings"}' aria-label="Ajustes">⚙︎</button>` })}
  ${a && a.startedAt ? `<button class="banner" data-a="open-day" data-day="${a.day}"><b>Treino ${a.day} em andamento</b><span>Continuar ›</span></button>` : ''}
  <div class="days">
    ${DAYS.map((d) => {
      const lw = lastOf(d);
      const n = PROGRAM[d].exercises.filter((e) => !e.cardio).length;
      return `<button class="day day-${d.toLowerCase()}" data-a="open-day" data-day="${d}">
        <span class="day-n">${d}</span>
        <span class="day-s">${PROGRAM[d].subtitle}</span>
        <span class="day-m">${n} exercícios + cardio · ~1h15${lw ? ` · último: ${fmtDateTime(lw.endedAt)}` : ''}</span>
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
      meta = `${c.sets} × ${c.reps[0]}–${c.reps[1]} · ${fmtRest(c.rest)}`;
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
      <button class="check" data-a="set-done" data-i="${i}" aria-label="Série feita">✓</button>
    </div>`).join('');

  return `${header(esc(ex.name), { back: { name: 'day', day: ex.day }, sub: `${ex.day} · ${c.sets} × ${c.reps[0]}–${c.reps[1]} reps` })}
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
        ${it.cardio ? '' : `<small>${cmp(it)}${it.prev ? ` <span class="muted">vs ${esc(it.prev.label)}: ${esc(it.prev.raw)}</span>` : ''}</small>`}</span>
      </div>`).join('')}
    </div>
    ${view.from === 'history' ? `<div class="actions"><button class="btn ghost" data-a="del-workout" data-id="${w.id}">Apagar este treino</button></div>` : '<div class="actions"><button class="btn primary" data-a="nav" data-to=\'{"name":"home"}\'>Fechar</button></div>'}`;
}

function vHistory(tab = 'exercicios') {
  const seg = `<div class="seg">
    <button class="${tab === 'exercicios' ? 'on' : ''}" data-a="nav" data-to='{"name":"history","tab":"exercicios"}'>Exercícios</button>
    <button class="${tab === 'treinos' ? 'on' : ''}" data-a="nav" data-to='{"name":"history","tab":"treinos"}'>Treinos</button></div>`;
  if (tab === 'treinos') {
    const ws = [...S.workouts].reverse();
    return `${header('Histórico')}${seg}
      ${ws.length ? `<div class="list">${ws.map((w) => `<button class="row" data-a="open-workout" data-id="${w.id}">
        <span class="row-i tag day-${w.day.toLowerCase()}">${w.day[0]}</span>
        <span class="row-t"><b>${w.day}</b><small>${fmtDateTime(w.endedAt)} · ${w.items.filter((i) => !i.cardio).length} exercícios · ${w.items.reduce((a, i) => a + (i.sets?.length || 0), 0)} séries</small></span><span class="chev">›</span></button>`).join('')}</div>`
        : '<p class="empty">Nenhum treino registrado no app ainda. O histórico das planilhas está na aba Exercícios.</p>'}`;
  }
  return `${header('Histórico')}${seg}
    ${DAYS.map((d) => `<h2 class="sec">${d}</h2><div class="list">${PROGRAM[d].exercises.filter((e) => !e.cardio).map((ex) => {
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
  return `${header(esc(ex.name), { back: { name: 'history' }, sub: `${ex.day} · ${h.length} registros` })}
    <p class="hint">Peso máximo de cada sessão. Semanas marcadas como “cópia” não foram registradas na planilha (valor repetido da semana anterior) e não contam pra sugestão.</p>
    <div class="hist">${[...h].reverse().map((e) => {
      const t = topW(e);
      return `<div class="hrow ${e.registrado ? '' : 'copy'}">
        <div class="hrow-h"><span>${label(e)}${e.registrado ? '' : ' · cópia'}${e.note ? ` · <i>${esc(e.note)}</i>` : ''}${e.incomplete ? ' · <i>incompleto</i>' : ''}</span>
        <b>${t != null ? fmt(t) + 'kg' : ex.bodyweight ? 'PC' : '—'}</b>
        ${e.source === 'app' ? `<button class="x" data-a="del-entry" data-id="${id}" data-e="${e.id}" aria-label="Apagar">×</button>` : ''}</div>
        <div class="bar"><i style="width:${t != null ? (t / maxW) * 100 : 0}%"></i></div>
        <code>${esc(e.raw ?? '—')}</code>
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
  return `${header('Medidas', { sub: 'Registre ~1x por mês' })}
    <section class="card">
      <div class="chips">${MFIELDS.map(([k, l]) => `<button class="chip ${k === metric ? 'on' : ''}" data-a="m-metric" data-k="${k}">${l}</button>`).join('')}</div>
      ${chart(metric)}
    </section>
    <details class="card form" ${view.openForm ? 'open' : ''}>
      <summary>+ Nova medição</summary>
      <form id="mform">
        <label class="field"><span>Data</span><input type="date" name="data" value="${todayISO()}"></label>
        ${MFIELDS.map(([k, l, u]) => `<label class="field"><span>${l} (${u})</span><input name="${k}" inputmode="decimal"></label>`).join('')}
        <label class="field"><span>Altura (m)</span><input name="altura_m" inputmode="decimal" value="${fmt(lastAlt)}"></label>
        <label class="field wide"><span>Observação</span><input name="obs"></label>
        <button class="btn primary" data-a="m-save" type="button">Salvar medição</button>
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
      </div>`;
    }).join('')}</div>`;
}

function vSettings() {
  const st = S.settings;
  return `${header('Ajustes', { back: { name: 'home' } })}
    <section class="card">
      <div class="opt"><span>Aviso sonoro antes do fim do descanso</span>
        <div class="chips">${[3, 5, 10].map((n) => `<button class="chip ${st.warnLead === n ? 'on' : ''}" data-a="set-lead" data-v="${n}">${n}s</button>`).join('')}</div></div>
      <div class="opt"><span>Sons do timer</span><button class="chip ${st.sound ? 'on' : ''}" data-a="toggle" data-k="sound">${st.sound ? 'Ligado' : 'Desligado'}</button></div>
      <div class="opt"><span>Tocar mesmo com o iPhone no silencioso<small>Pode pausar a música que estiver tocando. Desligado = o som mistura com a música, mas respeita a chave de silêncio.</small></span><button class="chip ${st.silentMode ? 'on' : ''}" data-a="toggle" data-k="silentMode">${st.silentMode ? 'Sim' : 'Não'}</button></div>
      <div class="opt"><span>Testar som</span><button class="chip" data-a="test-sound">▶︎ Tocar</button></div>
    </section>
    <section class="card">
      <h3>Backup</h3>
      <p class="hint">Os dados ficam só neste iPhone. Exporte um backup de vez em quando (salve no Arquivos/iCloud).</p>
      <div class="actions row2">
        <button class="btn" data-a="export">Exportar backup</button>
        <label class="btn">Importar backup<input type="file" accept="application/json,.json" data-in="import" hidden></label>
      </div>
      <button class="btn ghost danger" data-a="reset">Apagar tudo e recarregar dados iniciais</button>
    </section>
    <p class="hint center">App de Treino · v1</p>`;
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
  'set-done': (d) => {
    const s = curSets()[+d.i];
    if (!s.done && (s.r == null || s.r === 0)) { toast('Preencha as reps da série.'); return; }
    s.done = !s.done;
    if (s.done) {
      if (!S.active.startedAt) S.active.startedAt = new Date().toISOString();
      startRest(view.id);
      keepAwake();
    }
    save(); render();
  },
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
  'discard-workout': () => { if (confirm('Descartar o treino em andamento? Nada será salvo.')) { S.active = null; S.timer = null; releaseWake(); save(); renderTimer(); go({ name: 'home' }); } },
  'del-workout': (d) => {
    if (!confirm('Apagar este treino e os registros dele no histórico?')) return;
    const w = S.workouts.find((x) => x.id === d.id);
    if (w) for (const h of Object.values(S.history)) { const i = h.findIndex((e) => e.date === w.endedAt && e.source === 'app'); if (i >= 0) h.splice(i, 1); }
    S.workouts = S.workouts.filter((x) => x.id !== d.id);
    save(); go({ name: 'history', tab: 'treinos' });
  },
  'del-entry': (d) => { if (confirm('Apagar este registro?')) { S.history[d.id] = S.history[d.id].filter((e) => e.id !== d.e); save(); render(); } },
  't-minus': () => { if (S.timer) { S.timer.endAt -= 15000; save(); tickTimer(); } },
  't-plus': () => { if (S.timer) { S.timer.endAt += 15000; S.timer.total += 15; lastBeep = null; save(); tickTimer(); } },
  't-skip': () => { S.timer = null; save(); renderTimer(); },
  'm-metric': (d) => { view.metric = d.k; render(); },
  'm-save': () => {
    const f = new FormData(document.getElementById('mform'));
    const m = { id: uid(), data: f.get('data') || todayISO() };
    let any = false;
    for (const [k] of MFIELDS) { const v = num(f.get(k)); m[k] = isNaN(v) ? null : v; if (!isNaN(v)) any = true; }
    const alt = num(f.get('altura_m')); m.altura_m = isNaN(alt) ? null : alt;
    m.obs = (f.get('obs') || '').trim() || null;
    if (!any) { toast('Preencha pelo menos uma medida.'); return; }
    S.measures.push(m); save(); view.openForm = false; render(); toast('Medição salva.');
  },
  'm-del': (d) => { if (confirm('Apagar esta medição?')) { S.measures = S.measures.filter((m) => m.id !== d.id); save(); render(); } },
  'set-lead': (d) => { S.settings.warnLead = +d.v; save(); render(); },
  toggle: (d) => { S.settings[d.k] = !S.settings[d.k]; save(); unlockAudio(); render(); },
  'test-sound': () => { unlockAudio(); let k = 0; const t = setInterval(() => { if (++k <= 3) beepWarn(); else { beepEnd(); clearInterval(t); } }, 1000); },
  export: () => exportBackup(),
  reset: () => { if (confirm('Apagar TODOS os dados do app e voltar ao histórico inicial?')) { localStorage.removeItem(KEY); load(); renderTimer(); go({ name: 'home' }); } },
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
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
