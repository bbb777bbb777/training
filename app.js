'use strict';

// ---------- Plan v5 ----------
const PLAN = {
  A: [['Squat', 'S1', 5], ['Flat Bench DB', 'S2', 2.5], ['Pullup', 'T3b', 2.5], ['Hip Thrust', 'T3a', 2.5],
      ['Chest Flyes DB', 'T3a', 2.5], ['Bicep Curl DB', 'T3c', 2.5], ['Tricep Pushdown', 'T3c', 2.5], ['Ab Pulldown', 'T3c', 2.5]],
  B: [['Shoulder Press BB', 'S1', 2.5], ['Romanian Deadlift', 'S2', 2.5], ['Seated Row', 'T3b', 2.5], ['Lateral Raise Cable', 'T3a', 1.5],
      ['Leg Curl', 'T3a', 2.5], ['Rear Delt Fly Cable', 'T3c', 2.5], ['Bicep Curl DB', 'T3c', 2.5], ['Hanging Leg Raise', 'T3c', 2.5]],
  C: [['Bench Press BB', 'S1', 2.5], ['Bulgarian Split Squat', 'S2', 2.5], ['Lat Pulldown', 'T3b', 2.5], ['Incline Bench DB', 'T3a', 2.5],
      ['Hip Thrust', 'T3a', 2.5], ['Tricep Pushdown', 'T3c', 2.5], ['Bicep Curl DB', 'T3c', 2.5], ['Ab Pulldown', 'T3c', 2.5]],
  D: [['Deadlift', 'S1', 5], ['Shoulder Press BB', 'S2', 2.5], ['Seated Row', 'T3b', 2.5], ['Leg Curl', 'T3a', 2.5],
      ['Lateral Raise Cable', 'T3a', 1.5], ['Rear Delt Fly Cable', 'T3c', 2.5], ['Bicep Curl DB', 'T3c', 2.5], ['Hanging Leg Raise', 'T3a', 2.5]],
};
// Stufen: [Sätze, Wdh]; Wdh 0 = so viele wie möglich
const SCHEME = {
  S1: [[5, 3], [6, 2], [10, 1]],
  S2: [[3, 10], [3, 8], [3, 6]],
  T3a: [[3, 15]], T3b: [[3, 0]], T3c: [[3, 12]],
};
const REST = { S1: 240, S2: 150, T3a: 75, T3b: 150, T3c: 75 };
const KEY = 'gzclp-v1';

// ---------- Zustand ----------
let S = load();
let view = 'home';
let cfgK = 'A';
const $ = (id) => document.getElementById(id);

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.ex && Array.isArray(s.history)) { if (!s.plan) s.plan = defaultPlan(); return s; }
  } catch (e) { /* leer starten */ }
  return { v: 1, ex: {}, history: [], cur: null, plan: defaultPlan() };
}
function defaultPlan() {
  const p = {};
  for (const k in PLAN) p[k] = PLAN[k].map(([name, type, step]) => ({ id: name + '|' + type, name, type, step }));
  return p;
}
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { alert('Speichern fehlgeschlagen: ' + e.message); } }

const fmt = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? 0 : n; };
const today = () => new Date().toLocaleDateString('sv');
const roundStep = (x) => Math.max(0, Math.round(x / 2.5) * 2.5); // vorläufig, echte Rundung folgt

const items = (k) => S.plan[k];
function ex(it) {
  if (!S.ex[it.id]) S.ex[it.id] = { w: 0, stage: 0, step: it.step };
  return S.ex[it.id];
}
function target(type, stage) {
  const [n, r] = SCHEME[type][SCHEME[type].length > 1 ? stage : 0];
  return { n, r };
}
const isAmrap = (type, idx, n) => type === 'T3b' || ((type === 'S1' || type === 'T3a') && idx === n - 1);
function label(type, stage) {
  const t = target(type, stage);
  return t.n + '×' + (t.r || 'max') + (type === 'S1' || type === 'T3a' ? '+' : '');
}
function lastTime(id) {
  for (let i = S.history.length - 1; i >= 0; i--) {
    const sets = S.history[i].sets.filter((s) => s.id === id);
    if (sets.length) return { date: S.history[i].date, sets };
  }
  return null;
}
function nextWorkout() {
  const last = S.history.length ? S.history[S.history.length - 1].w : null;
  return last ? 'ABCD'[('ABCD'.indexOf(last) + 1) % 4] : 'A';
}

// ---------- Progression ----------
function progress(it, sets) {
  const e = ex(it);
  const t = target(it.type, e.stage);
  const reps = sets.map((s) => s.reps);
  let ok;
  if (it.type === 'T3a') ok = reps[reps.length - 1] >= 25;
  else if (it.type === 'T3b') ok = reps.reduce((a, b) => a + b, 0) >= 36;
  else ok = reps.every((r) => r >= t.r);
  e.note = '';
  if (ok) {
    if (it.type === 'S2' && e.stage === 0) e.ok10 = e.w;
    e.w = Math.round((e.w + e.step) * 100) / 100;
    return;
  }
  if (it.type === 'S1' || it.type === 'S2') {
    if (e.stage < 2) { e.stage++; return; }
    e.stage = 0;
    if (it.type === 'S1') {
      const best = Math.max(...sets.map((s) => s.w * (1 + s.reps / 30)));
      e.w = roundStep(best / 1.167 * 0.85);
      e.note = 'Reset: 85 % vom 5RM (Epley). Vorschlag, bitte prüfen.';
    } else {
      e.w = roundStep((e.ok10 || e.w) + 7.5);
      e.note = 'Reset: letztes 3×10-Gewicht + 7,5 kg. Vorschlag, bitte prüfen.';
    }
  }
}

// ---------- Audio, Timer, Wake Lock ----------
let ctx = null;
const beeps = {};
let wake = null;
if (navigator.audioSession) { try { navigator.audioSession.type = 'transient'; } catch (e) { /* ignorieren */ } }

function beepAt(at) {
  const list = [];
  for (let i = 0; i < 3; i++) {
    const o = ctx.createOscillator(), g = ctx.createGain(), s = at + i * 0.35;
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.8, s + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.25);
    o.connect(g).connect(ctx.destination);
    o.start(s); o.stop(s + 0.3);
    list.push(o);
  }
  return list;
}
function schedule(t) {
  if (!ctx || beeps[t.id]) return;
  const dt = (t.end - Date.now()) / 1000;
  if (dt > 0) beeps[t.id] = beepAt(ctx.currentTime + dt);
}
function ensureAudio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state !== 'running') ctx.resume();
  if (S.cur) S.cur.timers.forEach(schedule);
}
function killBeeps(id) {
  (beeps[id] || []).forEach((o) => { try { o.stop(); } catch (e) { /* schon fertig */ } });
  delete beeps[id];
}
function startTimer(it) {
  const old = S.cur.timers.find((t) => t.ex === it.id);
  if (old) killBeeps(old.id);
  S.cur.timers = S.cur.timers.filter((t) => t.ex !== it.id);
  const t = { id: 't' + Date.now(), ex: it.id, name: it.name, start: Date.now(), end: Date.now() + REST[it.type] * 1000 };
  S.cur.timers.push(t);
  ensureAudio();
  schedule(t);
}
function renderTimers() {
  const ts = S.cur ? S.cur.timers : [];
  const now = Date.now();
  $('timers').innerHTML = ts.map((t) => {
    const left = Math.ceil((t.end - now) / 1000);
    const txt = left <= 0 ? 'Fertig' : Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    return '<button class="chip' + (left <= 0 ? ' done' : '') + (now - t.start < 3000 ? ' fresh' : '') + '" data-a="tgo" data-id="' + t.id + '">' + t.name + ' ' + txt + '</button>';
  }).join('');
}
async function syncWake() {
  if (!('wakeLock' in navigator)) return;
  try {
    if (S.cur && !wake && document.visibilityState === 'visible') {
      wake = await navigator.wakeLock.request('screen');
      wake.addEventListener('release', () => { wake = null; });
    } else if (!S.cur && wake) { await wake.release(); wake = null; }
  } catch (e) { /* nicht kritisch */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (ctx && ctx.state !== 'running') ctx.resume();
    syncWake(); renderTimers();
  }
});
setInterval(renderTimers, 250);

// ---------- Ansichten ----------
function render() {
  const m = $('main'), nav = $('nav'), top = $('top');
  nav.innerHTML = '';
  const back = '<button data-a="home" class="sm">‹ Zurück</button>';
  if (view === 'train' && S.cur) {
    top.innerHTML = '<h1>Workout ' + S.cur.w + '</h1><button data-a="home" class="sm">Menü</button><button data-a="finish" class="sm warn">Beenden</button>';
    m.innerHTML = trainHtml();
    const its = items(S.cur.w);
    nav.innerHTML = its.map((it, i) => {
      const n = target(it.type, ex(it).stage).n;
      const d = S.cur.sets.filter((s) => s.id === it.id).length >= n;
      return '<button data-a="go" data-i="' + i + '" class="' + (i === S.cur.i ? 'on ' : '') + (d ? 'ok' : '') + '">' + (i + 1) + '</button>';
    }).join('');
  } else if (view === 'hist') {
    top.innerHTML = '<h1>Historie</h1>' + back;
    m.innerHTML = histHtml();
  } else if (view === 'cfg' && !S.cur) {
    top.innerHTML = '<h1>Konfiguration</h1>' + back;
    m.innerHTML = cfgHtml();
  } else if (view === 'backup') {
    top.innerHTML = '<h1>Backup</h1>' + back;
    m.innerHTML = '<p class="muted">Die Daten liegen nur auf diesem Gerät (Safari und Home-Bildschirm-App haben getrennte Speicher). Regelmäßig sichern. Die Datei enthält deine Trainingsdaten, nicht ins Repo legen.</p>' +
      '<button class="pri" data-a="export">Backup exportieren</button><button class="pri" data-a="import">Backup importieren</button>';
  } else {
    view = 'home';
    top.innerHTML = '<h1>Training</h1>';
    let h = '';
    const fresh = !Object.keys(S.plan).some((k) => S.plan[k].some((it) => ex(it).w > 0));
    if (fresh && !S.cur) h += '<div class="note">Erster Start: trage zuerst die Startgewichte ein.</div><button class="pri" data-a="cfg">Startgewichte eintragen</button>';
    if (S.cur) h += '<button class="pri" data-a="resume">Training fortsetzen (' + S.cur.w + ')</button>';
    else h += '<button class="pri" data-a="start" data-w="' + nextWorkout() + '">Start: Workout ' + nextWorkout() + '</button>';
    h += '<div class="lbl">Anderes Workout</div><div class="row">' +
      'ABCD'.split('').map((k) => '<button data-a="start" data-w="' + k + '">' + k + '</button>').join('') + '</div>' +
      (S.cur ? '' : '<button data-a="cfg">Konfiguration (Gewichte, Übungen, Reihenfolge)</button>') +
      '<button data-a="hist">Historie</button><button data-a="backup">Backup</button>';
    m.innerHTML = h;
  }
  renderTimers();
}

function trainHtml() {
  const it = items(S.cur.w)[S.cur.i], e = ex(it), t = target(it.type, e.stage);
  const done = S.cur.sets.filter((s) => s.id === it.id);
  const last = lastTime(it.id);
  const idx = done.length;
  let reps = t.r;
  if (!reps) reps = idx ? done[idx - 1].reps : (last ? last.sets[0].reps : 10);
  let h = '<h2>' + it.name + '</h2>';
  h += '<div>Ziel: <b>' + label(it.type, e.stage) + '</b> · Pause ' + Math.round(REST[it.type] / 60 * 10) / 10 + ' min</div>';
  h += '<div class="muted">' + (last ? 'Letztes Mal (' + last.date.slice(5).replace('-', '.') + '.): ' + fmt(last.sets[0].w) + ' kg · ' + last.sets.map((s) => s.reps).join(', ') : 'Noch keine Einträge') + '</div>';
  if (e.note) h += '<div class="note">' + e.note + '</div>';
  h += '<div><div class="lbl">Gewicht (kg) · Schritt ' + fmt(e.step) + '</div><div class="stepper"><button data-a="wm">−</button><input id="w" inputmode="decimal" value="' + fmt(e.w) + '"><button data-a="wp">+</button></div></div>';
  h += '<div><div class="lbl">Wiederholungen' + (isAmrap(it.type, idx, t.n) ? ' (so viele wie möglich)' : '') + '</div><div class="stepper"><button data-a="rm">−</button><input id="r" inputmode="numeric" value="' + reps + '"><button data-a="rp">+</button></div></div>';
  h += '<button class="pri" data-a="setdone">' + (idx >= t.n ? 'Zusatzsatz' : 'Satz ' + (idx + 1) + '/' + t.n + ' fertig') + '</button>';
  h += '<div class="sets">' + done.map((s) => '<button class="set" data-a="sdel" data-t="' + s.t + '">' + fmt(s.w) + '×' + s.reps + '</button>').join('') +
    Array.from({ length: Math.max(0, t.n - idx) }, () => '<span class="set todo">–</span>').join('') + '</div>';
  h += '<div class="row"><button data-a="prev">‹ Vorige</button><button data-a="next">Nächste ›</button></div>';
  h += '<details><summary class="muted">Schrittweite ändern</summary><div class="stepper gap"><input id="step" inputmode="decimal" value="' + fmt(e.step) + '"></div></details>';
  return h;
}

function cfgHtml() {
  const types = Object.keys(SCHEME);
  let h = '<div class="row">' + 'ABCD'.split('').map((x) => '<button data-a="cfgk" data-k="' + x + '" class="' + (x === cfgK ? 'on' : '') + '">' + x + '</button>').join('') + '</div>';
  h += '<div class="muted">Typ: S1 = 5×3+/6×2+/10×1+, S2 = 3×10/8/6, T3a = 3×15+, T3b = 3×max, T3c = 3×12. Gewicht und Schritt gelten für die Übung in allen Workouts.</div>';
  S.plan[cfgK].forEach((it, i) => {
    const e = ex(it);
    h += '<div class="card"><div class="stepper"><input class="txt" data-f="name" data-i="' + i + '" value="' + esc(it.name) + '"><button data-a="cdel" data-i="' + i + '" class="sm warn">✕</button></div>' +
      '<div class="row"><div><div class="lbl">Typ</div><select data-f="type" data-i="' + i + '">' + types.map((t) => '<option' + (t === it.type ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>' +
      '<div><div class="lbl">Gewicht kg</div><input data-f="w" data-i="' + i + '" inputmode="decimal" value="' + fmt(e.w) + '"></div>' +
      '<div><div class="lbl">Schritt kg</div><input data-f="step" data-i="' + i + '" inputmode="decimal" value="' + fmt(e.step) + '"></div></div>' +
      '<div class="row"><button data-a="cup" data-i="' + i + '" class="sm">▲ hoch</button><button data-a="cdn" data-i="' + i + '" class="sm">▼ runter</button></div></div>';
  });
  return h + '<button data-a="cadd">+ Übung hinzufügen</button><button data-a="creset" class="warn">Alles neu: Standardplan, Gewichte 0</button>';
}

function histHtml() {
  if (!S.history.length) return '<p class="muted">Noch keine Einträge.</p>';
  return S.history.slice().reverse().map((h) => {
    const ids = [...new Set(h.sets.map((s) => s.id))];
    return '<div class="hist"><b>' + h.date + ' · Workout ' + h.w + '</b>' + ids.map((id) => {
      const ss = h.sets.filter((s) => s.id === id);
      return '<div>' + id.split('|')[0] + ': ' + fmt(ss[0].w) + ' kg · ' + ss.map((s) => s.reps).join(', ') + '</div>';
    }).join('') + '</div>';
  }).join('');
}

function showModal(html) { $('modal').innerHTML = '<div>' + html + '</div>'; $('modal').hidden = false; }
function hideModal() { $('modal').hidden = true; }

// ---------- Aktionen ----------
function saveInputs() {
  if (!S.cur || view !== 'train') return;
  const it = items(S.cur.w)[S.cur.i], e = ex(it);
  const w = $('w'), st = $('step');
  if (w) e.w = num(w.value);
  if (st && num(st.value) > 0) e.step = num(st.value);
  save();
}
function go(i) {
  saveInputs();
  const n = items(S.cur.w).length; S.cur.i = (i + n) % n; save(); render();
}
function missing() {
  const out = [];
  items(S.cur.w).forEach((it) => {
    const n = target(it.type, ex(it).stage).n;
    const d = S.cur.sets.filter((s) => s.id === it.id).length;
    if (d < n) out.push(it.name + ': ' + d + '/' + n + ' Sätze');
  });
  return out;
}
function finish(force) {
  saveInputs();
  if (!S.cur.sets.length) {
    showModal('<b>Kein Satz eingetragen.</b><button data-a="discard" class="warn">Training verwerfen</button><button data-a="close">Zurück</button>');
    return;
  }
  const miss = missing();
  if (miss.length && !force) {
    showModal('<b>Es fehlen Einträge:</b><div>' + miss.join('<br>') + '</div><button data-a="close" class="pri">Zurück zum Training</button><button data-a="finish2" class="warn">Trotzdem beenden</button>');
    return;
  }
  items(S.cur.w).forEach((it) => {
    const n = target(it.type, ex(it).stage).n;
    const sets = S.cur.sets.filter((s) => s.id === it.id);
    if (sets.length >= n) progress(it, sets);
  });
  S.cur.timers.forEach((t) => killBeeps(t.id));
  S.history.push({ date: S.cur.date, w: S.cur.w, sets: S.cur.sets.map(({ id, w, reps }) => ({ id, w, reps })) });
  S.cur = null; view = 'home'; save(); hideModal(); syncWake(); render();
}

function doExport() {
  const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'training-backup-' + today() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('imp').addEventListener('change', (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (!d || typeof d.ex !== 'object' || !Array.isArray(d.history)) throw new Error('Kein gültiges Backup');
      if (!confirm('Alle aktuellen Daten durch das Backup ersetzen? (' + d.history.length + ' Trainings)')) return;
      S = { v: 1, ex: d.ex, history: d.history, cur: null, plan: d.plan || defaultPlan() };
      save(); view = 'home'; render();
    } catch (e) { alert('Import fehlgeschlagen: ' + e.message); }
  };
  r.readAsText(f);
  ev.target.value = '';
});

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-a]');
  if (!b) return;
  const a = b.dataset.a;
  const nudge = (id, d, min) => { const el = $(id); el.value = fmt(Math.max(min, num(el.value) + d)); };
  const it = S.cur && view === 'train' ? items(S.cur.w)[S.cur.i] : null;
  switch (a) {
    case 'home': saveInputs(); view = 'home'; render(); break;
    case 'hist': view = 'hist'; render(); break;
    case 'backup': view = 'backup'; render(); break;
    case 'export': doExport(); break;
    case 'import': $('imp').click(); break;
    case 'resume': view = 'train'; syncWake(); render(); break;
    case 'start':
      S.cur = { w: b.dataset.w, date: today(), i: 0, sets: [], timers: [] };
      view = 'train'; save(); syncWake(); render(); break;
    case 'go': go(Number(b.dataset.i)); break;
    case 'prev': go(S.cur.i - 1); break;
    case 'next': go(S.cur.i + 1); break;
    case 'wm': nudge('w', -ex(it).step, 0); saveInputs(); break;
    case 'wp': nudge('w', ex(it).step, 0); saveInputs(); break;
    case 'rm': nudge('r', -1, 0); break;
    case 'rp': nudge('r', 1, 0); break;
    case 'setdone': {
      saveInputs();
      const e = ex(it);
      S.cur.sets.push({ id: it.id, w: e.w, reps: Math.round(num($('r').value)), t: Date.now() });
      e.note = '';
      startTimer(it); save(); render(); break;
    }
    case 'sdel':
      if (confirm('Satz löschen?')) { S.cur.sets = S.cur.sets.filter((s) => String(s.t) !== b.dataset.t); save(); render(); }
      break;
    case 'tgo': {
      const t = S.cur.timers.find((x) => x.id === b.dataset.id);
      if (!t) break;
      if (t.end <= Date.now()) { killBeeps(t.id); S.cur.timers = S.cur.timers.filter((x) => x !== t); }
      const idx = items(S.cur.w).findIndex((x) => x.id === t.ex);
      if (view !== 'train') { view = 'train'; if (idx >= 0) S.cur.i = idx; save(); render(); }
      else if (idx >= 0) go(idx); else { save(); renderTimers(); }
      break;
    }
    case 'cfg': view = 'cfg'; render(); break;
    case 'cfgk': cfgK = b.dataset.k; render(); break;
    case 'cadd': S.plan[cfgK].push({ id: 'Neue Übung|T3c', name: 'Neue Übung', type: 'T3c', step: 2.5 }); save(); render(); break;
    case 'cdel': if (confirm('Übung aus dem Workout entfernen?')) { S.plan[cfgK].splice(Number(b.dataset.i), 1); save(); render(); } break;
    case 'cup': case 'cdn': {
      const i = Number(b.dataset.i), j = a === 'cup' ? i - 1 : i + 1, l = S.plan[cfgK];
      if (j >= 0 && j < l.length) { [l[i], l[j]] = [l[j], l[i]]; save(); render(); }
      break;
    }
    case 'creset':
      if (confirm('Plan, Gewichte und Fortschritt komplett zurücksetzen? Die Historie bleibt.')) { S.plan = defaultPlan(); S.ex = {}; save(); render(); }
      break;
    case 'finish': finish(false); break;
    case 'finish2': finish(true); break;
    case 'close': hideModal(); break;
    case 'discard':
      S.cur.timers.forEach((t) => killBeeps(t.id));
      S.cur = null; view = 'home'; save(); hideModal(); syncWake(); render(); break;
  }
  if (a !== 'tgo' && a !== 'export' && a !== 'import') ensureAudio();
});

// Wischen zwischen Übungen
let sx = 0, sy = 0;
$('main').addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
$('main').addEventListener('touchend', (e) => {
  if (view !== 'train' || !S.cur) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  if (Math.abs(dx) > 70 && Math.abs(dy) < 50) go(S.cur.i + (dx < 0 ? 1 : -1));
}, { passive: true });
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'w' || t.id === 'step') { saveInputs(); return; }
  if (view !== 'cfg' || !t.dataset.f) return;
  const it = S.plan[cfgK][Number(t.dataset.i)], f = t.dataset.f;
  if (f === 'w') ex(it).w = Math.max(0, num(t.value));
  else if (f === 'step') { if (num(t.value) > 0) { ex(it).step = num(t.value); it.step = ex(it).step; } }
  else {
    const old = it.id;
    if (f === 'name' && t.value.trim()) it.name = t.value.trim();
    if (f === 'type') it.type = t.value;
    it.id = it.name + '|' + it.type;
    if (it.id !== old) {
      if (S.ex[it.id]) { /* gleicher Name+Typ existiert schon: dessen Werte gelten */ }
      else S.ex[it.id] = Object.assign({}, S.ex[old] || { w: 0, step: it.step }, { stage: 0 });
    }
  }
  save();
});

if (S.cur) view = 'home';
syncWake();
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
