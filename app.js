'use strict';

// ---------- Plan v5 ----------
const PLAN = {
  A: [['Squat', 'S1', 5], ['Flat Bench BB', 'S2', 2.5], ['Pullup', 'T3b', 2.5], ['Hip Thrust', 'T3c', 2.5],
      ['Chest Flyes DB', 'T3a', 2.5], ['Bicep Curl DB', 'T3c', 2.5], ['Tricep Pushdown', 'T3c', 2.5], ['Ab Pulldown', 'T3c', 2.5]],
  B: [['Shoulder Press BB', 'S1', 2.5], ['Romanian Deadlift', 'S2', 2.5], ['Seated Row', 'T3b', 2.5], ['Lateral Raise Cable', 'T3a', 1.5],
      ['Leg Curl', 'T3a', 2.5], ['Rear Delt Fly Cable', 'T3c', 2.5], ['Bicep Curl DB', 'T3c', 2.5], ['Hanging Leg Raise', 'T3c', 2.5]],
  C: [['Bench Press BB', 'S1', 2.5], ['Bulgarian Split Squat', 'S2', 2.5], ['Lat Pulldown', 'T3b', 2.5], ['Incline Bench DB', 'T3a', 2.5],
      ['Hip Thrust', 'T3c', 2.5], ['Tricep Pushdown', 'T3c', 2.5], ['Bicep Curl DB', 'T3c', 2.5], ['Ab Pulldown', 'T3c', 2.5]],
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
const EQUIP = { bar: 'BB', db: 'DB', db2: '2DB', cable: 'CBL', machine: 'MCH', body: 'BW' };
const TL = { S1: 'T1', S2: 'T2', T3a: 'T3a', T3b: 'T3b', T3c: 'T3c' };
let histIdx = 0;
const WN = { A: 'A1', B: 'B1', C: 'A2', D: 'B2' };
const THEMES = ['auto', 'day', 'night'];
const KEY = 'gzclp-v1';
let loadsCache = {};
let statId = '';

// ---------- Zustand ----------
let S = load();
if (S.gear) applyGear(S.gear);
// Hip Thrust und Bicep Curl: 3×12-Regel (T3c) statt 15er-Regel, einmalig
function to12() {
  if (S.m12) return;
  const fix = (id) => id.replace(/^(Hip Thrust|Bicep Curl DB)\|T3[ab]$/, '$1|T3c');
  Object.keys(S.ex).forEach((k) => { const n = fix(k); if (n !== k) { if (!S.ex[n]) S.ex[n] = S.ex[k]; delete S.ex[k]; } });
  Object.values(S.plan).forEach((list) => list.forEach((x) => { const n = fix(x.id); if (n !== x.id) { x.id = n; x.type = 'T3c'; } }));
  S.history.concat(S.cur ? [S.cur] : []).forEach((h) => h.sets.forEach((s) => { s.id = fix(s.id); }));
  S.m12 = 1;
  save();
}
// Flat Bench ist immer Langhantel: Name, Verlauf und Gerät einmalig umstellen
function migrate() {
  to12();
  if (!JSON.stringify(S).includes('Flat Bench DB')) return;
  S = JSON.parse(JSON.stringify(S).split('Flat Bench DB').join('Flat Bench BB'));
  const e = S.ex['Flat Bench BB|S2'];
  if (e) {
    e.equip = 'bar';
    if (e.w > 0) { e.w = snapNear(e.w, 'bar'); e.note = 'Changed to barbell: please check the weight.'; }
  }
  save();
}
migrate();
if (!S.dbPair) { // einmalig: beidseitige Kurzhantel-Übungen auf Paar-Gewicht umstellen
  Object.keys(S.ex).forEach((id) => { if (S.ex[id].equip === 'db' && defaultEquip(id.split('|')[0]) === 'db2') S.ex[id].equip = 'db2'; });
  S.dbPair = 1; save();
}
let view = 'home';
let cfgK = 'A';
let wOpen = false;
const $ = (id) => document.getElementById(id);

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.ex && Array.isArray(s.history)) {
      if (!s.plan) s.plan = defaultPlan();
      if (s.cur) { s.cur.ss = s.cur.ss || {}; s.cur.xtra = s.cur.xtra || {}; s.cur.rest = s.cur.rest || {}; }
      return s;
    }
  } catch (e) { /* leer starten */ }
  return { v: 1, ex: {}, history: [], cur: null, plan: defaultPlan() };
}
function applyGear(g) {
  Object.keys(g).forEach((k) => { GEAR[k] = Object.assign({}, GEAR[k], g[k]); });
  loadsCache = {};
}
function defaultPlan() {
  const p = {};
  for (const k in PLAN) p[k] = PLAN[k].map(([name, type, step]) => ({ id: name + '|' + type, name, type, step, ss: '' }));
  return p;
}
function saveGear() { loadsCache = {}; S.gear = JSON.parse(JSON.stringify(GEAR)); save(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { alert('Saving failed: ' + e.message); } }

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r2 = (n) => Math.round(n * 1000) / 1000;
const fmt = (n) => String(r2(n));
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? 0 : n; };
const today = () => new Date().toLocaleDateString('sv');

const items = (k) => S.plan[k];
function defaultEquip(name) {
  if (/BB$/.test(name) || ['Squat', 'Deadlift', 'Hip Thrust', 'Romanian Deadlift'].includes(name)) return 'bar';
  if (name === 'Bicep Curl DB') return 'db';
  if (/DB$/.test(name) || name === 'Bulgarian Split Squat') return 'db2'; // Gewicht = beide Hanteln zusammen
  if (['Pullup', 'Hanging Leg Raise'].includes(name)) return 'body';
  if (name === 'Leg Curl') return 'machine';
  return 'cable';
}
function ex(it) {
  const e = S.ex[it.id] || (S.ex[it.id] = { w: 0, stage: 0, step: it.step || 2.5 });
  if (!e.equip) e.equip = defaultEquip(it.name);
  return e;
}
const restOf = (it) => (S.cur && S.cur.rest && S.cur.rest[it.id]) || ex(it).rest || REST[it.type];
function target(type, stage) {
  const [n, r] = SCHEME[type][SCHEME[type].length > 1 ? stage : 0];
  return { n, r };
}
const needOf = (it) => target(it.type, ex(it).stage).n;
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

// ---------- Gewichte, Scheiben ----------
function barLoads() { // alle symmetrisch ladbaren Gewichte (Summen in 0,5 kg gerechnet)
  if (loadsCache.bar) return loadsCache.bar;
  let sums = new Set([0]);
  GEAR.bar.plates.forEach(([kg, total]) => {
    const per = Math.floor(total / 2), u = Math.round(kg * 2);
    for (let c = 0; c < per; c++) sums = new Set([...sums, ...[...sums].map((s) => s + u)]);
  });
  loadsCache.bar = [...sums].sort((a, b) => a - b).map((s) => GEAR.bar.weight + s);
  return loadsCache.bar;
}
function loadsOf(eq) { // Liste ladbarer Gewichte oder null (= nicht runden)
  if (eq === 'bar') return barLoads();
  if ((eq === 'cable' || eq === 'machine') && GEAR[eq].stack.length) {
    if (!loadsCache[eq]) {
      let ext = new Set([0]);
      GEAR[eq].extras.forEach(([kg, n]) => { for (let c = 0; c < n; c++) ext = new Set([...ext, ...[...ext].map((x) => r2(x + kg))]); });
      const all = new Set();
      GEAR[eq].stack.forEach((b) => ext.forEach((x) => all.add(r2(b + x))));
      loadsCache[eq] = [...all].sort((a, b) => a - b);
    }
    return loadsCache[eq];
  }
  return null;
}
function snapUp(w, eq) {
  if (eq === 'db2') return r2(2 * snapUp(w / 2, 'db'));
  const L = loadsOf(eq);
  if (L) return L.find((x) => x >= w - 1e-9) || w;
  if (eq === 'db') { const g = GEAR.dumbbell.step; return r2(Math.ceil(w / g - 1e-9) * g); }
  return w;
}
function snapNear(w, eq) {
  if (eq === 'db2') return r2(2 * snapNear(w / 2, 'db'));
  const L = loadsOf(eq);
  if (L) return L.reduce((b, x) => (Math.abs(x - w) < Math.abs(b - w) ? x : b), L[0]);
  const g = eq === 'db' ? GEAR.dumbbell.step : 2.5;
  return Math.max(0, r2(Math.round(w / g) * g));
}
function nextW(w, eq, step, dir) {
  if (eq === 'db2') return r2(2 * nextW(w / 2, 'db', step / 2, dir));
  const L = loadsOf(eq);
  if (L) {
    if (dir > 0) { const x = L.find((v) => v > w + 1e-9); return x === undefined ? w : x; }
    const r = L.filter((v) => v < w - 1e-9);
    return r.length ? r[r.length - 1] : w;
  }
  return Math.max(0, r2(w + dir * (eq === 'db' ? GEAR.dumbbell.step : step)));
}
function plates(w) { // Scheiben je Seite
  let rest = (w - GEAR.bar.weight) / 2;
  if (rest < 0) return '';
  const out = [];
  [...GEAR.bar.plates].sort((a, b) => b[0] - a[0]).forEach(([kg, total]) => {
    let c = Math.floor(total / 2);
    while (c > 0 && rest >= kg - 1e-9) { out.push(fmt(kg)); rest = r2(rest - kg); c--; }
  });
  if (rest > 1e-9) return 'not loadable evenly, next: ' + fmt(snapUp(w, 'bar')) + ' kg';
  return out.length ? 'per side: ' + out.join(' + ') : 'bar only';
}

// ---------- Progression ----------
function progress(it, sets) {
  const e = ex(it);
  const t = target(it.type, e.stage);
  const reps = sets.map((s) => s.reps);
  const best = Math.max(...sets.map((s) => s.w * (1 + s.reps / 30)));
  if (it.type === 'S1' && (!e.cycleBest || best > e.cycleBest)) e.cycleBest = best;
  let ok;
  if (it.type === 'T3a') ok = reps[reps.length - 1] >= 25;
  else if (it.type === 'T3b') ok = reps.reduce((a, b) => a + b, 0) >= 36;
  else ok = reps.every((r) => r >= t.r);
  e.note = ''; e.reset5 = false;
  if (ok) {
    if (it.type === 'S2' && e.stage === 0) e.ok10 = e.w;
    e.w = snapUp(r2(e.w + e.step), e.equip);
    return;
  }
  if (it.type === 'S1' || it.type === 'S2') {
    if (e.stage < 2) { e.stage++; return; }
    e.stage = 0;
    if (it.type === 'S1') {
      e.w = snapNear(e.cycleBest / 1.167 * 0.85, e.equip);
      e.pend = true; e.pendTxt = 'Last set of the cycle failed. Best set of the cycle gives an estimated 5RM of about ' + fmt(snapNear(e.cycleBest / 1.167, e.equip)) + ' kg (Epley). 85 % of that, rounded to your gear:';
      e.cycleBest = 0; e.reset5 = true;
      e.note = 'Reset: 85 % of 5RM (best set of the cycle, Epley). Suggestion, please check.';
    } else {
      e.pend = true; e.pendTxt = 'Last set of the cycle failed. Last successful 3×10 weight was ' + fmt(e.ok10 || e.w) + ' kg, plus 7.5 kg, rounded to your gear:';
      e.w = snapNear((e.ok10 || e.w) + 7.5, e.equip);
      e.note = 'Reset: last 3×10 weight + 7.5 kg. Suggestion, please check.';
    }
  }
}

// ---------- Audio, Timer, Wake Lock ----------
let ctx = null;
const beeps = {};
let wake = null;
const alarmLog = [];
const clock = () => new Date().toLocaleTimeString('en-GB');

function beepAt(at) {
  const list = [];
  for (let i = 0; i < 3; i++) {
    const o = ctx.createOscillator(), g = ctx.createGain(), s = at + i * 0.35;
    o.type = 'square'; o.frequency.value = 1000;
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.7, s + 0.02);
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
  if (dt > 0) {
    t.at = ctx.currentTime + dt - (ctx.outputLatency || 0);
    beeps[t.id] = beepAt(Math.max(ctx.currentTime, t.at));
    beeps[t.id][0].onended = () => { t.sounded = true; };
  }
}
// Notbremse: Wenn der vorab geplante Ton nicht gespielt wurde (z. B. Audio-Kontext durch Musik angehalten), jetzt spielen
function checkAlarms() {
  if (!S.cur) return;
  const now = Date.now();
  S.cur.timers.forEach((t) => {
    // Audio-Uhr und Wanduhr laufen auseinander: Ton bei Abweichung neu an den Ablauf hängen
    if (ctx && ctx.state === 'running' && !t.rung && now < t.end && beeps[t.id] && Math.abs((t.at - ctx.currentTime) - (t.end - now) / 1000 + (ctx.outputLatency || 0)) > 0.15) { killBeeps(t.id); schedule(t); }
    if (t.rung || now < t.end + 900) return;
    if (!ctx) { t.rung = true; return; }
    if (t.sounded) { t.rung = true; alarmLog.unshift(clock() + ' ' + t.name + ': tone played'); return; }
    t.tries = (t.tries || 0) + 1;
    killBeeps(t.id);
    if (ctx.state === 'running') {
      t.rung = true;
      alarmLog.unshift(clock() + ' ' + t.name + ': fallback tone');
      beepAt(ctx.currentTime + 0.05);
      return;
    }
    // Kontext hängt (z. B. durch Musik unterbrochen): erst resume, nach 3 s einen neuen Kontext
    if (t.tries === 3) {
      alarmLog.unshift(clock() + ' ' + t.name + ': context ' + ctx.state + ', new context');
      try { ctx.close(); } catch (e) { /* ignorieren */ }
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    ctx.resume().catch(() => {});
    if (t.tries > 30) { t.rung = true; alarmLog.unshift(clock() + ' ' + t.name + ': no sound possible, context ' + ctx.state); }
  });
  alarmLog.length = Math.min(alarmLog.length, 6);
}
function soundInfo() {
  return 'audioSession: ' + (navigator.audioSession ? navigator.audioSession.type : 'not supported') + ' · context: ' + (ctx ? ctx.state : 'not started yet');
}
function ensureAudio() {
  if (!ctx) {
    // Typ erst in der Nutzer-Geste setzen, direkt vor dem ersten Ton (wie im Timer-Test), danach nie mehr ändern
    if (navigator.audioSession) { try { navigator.audioSession.type = 'transient'; } catch (e) { /* ignorieren */ } }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (ctx.state !== 'running') { ctx.resume(); Object.keys(beeps).forEach(killBeeps); } // Zeitplan nach Unterbrechung neu aufbauen
  if (S.cur) S.cur.timers.forEach(schedule);
}
function killBeeps(id) {
  (beeps[id] || []).forEach((o) => { try { o.stop(); } catch (e) { /* schon fertig */ } });
  delete beeps[id];
}
// Jede Übung hat ihren eigenen Timer, der nach ihrem Satz startet; Superset-Timer werden optisch gruppiert
function startTimer(it) {
  const now = Date.now(), key = groupOf(it);
  S.cur.timers.filter((t) => t.key === it.id).forEach((t) => killBeeps(t.id));
  S.cur.timers = S.cur.timers.filter((t) => t.key !== it.id);
  const t = { id: 't' + now, key: it.id, ids: [it.id], grp: members(key).length > 1 ? key : '', name: it.name, end: now + restOf(it) * 1000 };
  S.cur.timers.push(t);
  schedule(t);
  ensureAudio();
}
const groupKeys = () => [...new Set(items(S.cur.w).map(groupOf).filter(Boolean))];
function gcol(key) { // jede Superset-Gruppe behält ihre Farbe für das ganze Training
  S.cur.gc = S.cur.gc || {};
  if (S.cur.gc[key] === undefined) S.cur.gc[key] = Object.keys(S.cur.gc).length % 4;
  return S.cur.gc[key];
}
function renderTimers() {
  const box = $('timers'), ts = S.cur ? S.cur.timers : [], now = Date.now();
  box.querySelectorAll('.chip').forEach((c) => { if (!ts.some((t) => t.id === c.dataset.id)) c.remove(); });
  box.querySelectorAll('.tg').forEach((g) => { if (!g.children.length) g.remove(); });
  ts.forEach((t) => {
    let c = box.querySelector('[data-id="' + t.id + '"]');
    if (!c) {
      c = document.createElement('button');
      c.className = 'chip'; c.dataset.a = 'tgo'; c.dataset.id = t.id;
      let parent = box;
      if (t.grp) {
        parent = box.querySelector('.tg[data-g="' + t.grp + '"]');
        if (!parent) { parent = document.createElement('div'); parent.className = 'tg'; parent.dataset.g = t.grp; box.appendChild(parent); }
      }
      c.innerHTML = '<span class="cn"></span><span class="ct"></span>';
      parent.appendChild(c);
    }
    if (t.grp) c.parentNode.className = 'tg g' + gcol(t.grp);
    const left = Math.ceil((t.end - now) / 1000);
    const txt = left <= 0 ? 'Done' : Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    const cn = c.firstChild, ct = c.lastChild;
    if (cn.textContent !== t.name) cn.textContent = t.name;
    if (ct.textContent !== txt) ct.textContent = txt;
    c.classList.toggle('done', left <= 0);
    c.classList.toggle('cur', view === 'train' && !!S.cur && items(S.cur.w)[S.cur.i].id === t.key);
  });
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
setInterval(() => { renderTimers(); checkAlarms(); }, 250);

// ---------- Supersets ----------
function groupOf(it) {
  const o = S.cur.ss[it.id];
  return o !== undefined ? o : (it.ss || '');
}
const members = (key) => (key ? items(S.cur.w).filter((x) => groupOf(x) === key) : []);
const cnt = (it) => S.cur.sets.filter((s) => s.id === it.id).length;
const idxOf = (it) => items(S.cur.w).findIndex((x) => x.id === it.id);

function nextOpen(from, skipKey) { // nächste unfertige Übung nach Position from (mit Umlauf)
  const its = items(S.cur.w);
  for (let k = 1; k <= its.length; k++) {
    const x = its[(from + k) % its.length];
    if (cnt(x) < needOf(x) && !(skipKey && groupOf(x) === skipKey)) return idxOf(x);
  }
  return -1;
}
function progressTxt() {
  let d = 0, n = 0;
  items(S.cur.w).forEach((it) => { const k = needOf(it); n += k; d += Math.min(cnt(it), k); });
  return d + '/' + n;
}
function afterSet(it) {
  const done = cnt(it) >= needOf(it);
  if (done) { // letzter Satz: kein Timer mehr für diese Übung
    S.cur.timers.filter((t) => t.key === it.id).forEach((t) => killBeeps(t.id));
    S.cur.timers = S.cur.timers.filter((t) => t.key !== it.id);
  } else startTimer(it);
  const key = groupOf(it), mem = members(key);
  if (mem.length < 2) { if (done) { const n = nextOpen(S.cur.i); if (n >= 0) S.cur.i = n; } return; }
  // Abwechseln: zuerst eine andere offene Übung der Gruppe (die mit den wenigsten Sätzen), sonst bei dieser bleiben
  const p = mem.findIndex((x) => x.id === it.id);
  const others = [...mem.slice(p + 1), ...mem.slice(0, p)].filter((x) => cnt(x) < needOf(x));
  const nxt = others.sort((x, y) => cnt(x) - cnt(y))[0] || (done ? null : it);
  if (nxt) { S.cur.i = idxOf(nxt); return; }
  const n = nextOpen(Math.max(...mem.map(idxOf)), key); // Superset fertig: weiter zur nächsten regulären Übung
  if (n >= 0) S.cur.i = n;
}

// ---------- Views ----------
function render() {
  const m = $('main'), nav = $('nav'), top = $('top');
  nav.innerHTML = '';
  const back = (to) => '<button data-a="' + to + '" class="sm">‹ Back</button>';
  if (view === 'train' && S.cur) {
    top.innerHTML = '<h1>Workout ' + WN[S.cur.w] + ' · ' + progressTxt() + '</h1><button data-a="home" class="sm">Menu</button><button data-a="finish" class="sm warn">Finish</button>';
    m.innerHTML = trainHtml() + '<button data-a="discard" class="sm warn gap">Discard workout</button>';
    const gk = groupKeys();
    nav.innerHTML = items(S.cur.w).map((it, i) => {
      const d = cnt(it) >= needOf(it), run = !d && cnt(it) > 0, g = groupOf(it);
      return '<button data-a="go" data-i="' + i + '" aria-label="' + esc(it.name) + (d ? ', done' : run ? ', in progress' : '') + '" class="' + (i === S.cur.i ? 'on ' : '') + (d ? 'ok ' : run ? 'run ' : '') + (g ? 'gm g' + gcol(g) : '') + '">' + (i + 1) + '</button>';
    }).join('') + groupKeys().map((g, gi) => {
      const ix = items(S.cur.w).map((x, i) => (groupOf(x) === g ? i : -1)).filter((i) => i >= 0);
      return ix.length < 2 ? '' : '<span class="br g' + gcol(g) + ' cs' + (ix[0] + 1) + ' ce' + (ix[ix.length - 1] + 2) + ' r' + (gi + 2) + '"></span>';
    }).join('');
  } else if (view === 'cfg' && !S.cur) {
    top.innerHTML = '<h1>Configuration</h1>' + back('home');
    m.innerHTML = cfgHtml();
  } else if (view === 'hist') {
    top.innerHTML = '<h1>History</h1>' + back('home');
    m.innerHTML = histHtml();
  } else if (view === 'hdet' && S.history[histIdx]) {
    top.innerHTML = '<h1>Workout detail</h1>' + back('hist');
    m.innerHTML = detailHtml(S.history[histIdx]);
  } else if (view === 'gear' && !S.cur) {
    top.innerHTML = '<h1>Equipment</h1>' + back('home');
    m.innerHTML = gearHtml();
  } else if (view === 'stats') {
    top.innerHTML = '<h1>Progress</h1>' + back('home');
    m.innerHTML = statsHtml();
    drawChart();
  } else if (view === 'backup') {
    top.innerHTML = '<h1>Backup</h1>' + back('home');
    m.innerHTML = '<p class="muted">Data lives only on this device (Safari and the Home Screen app have separate storage). Export regularly. The file contains your training data: never put it in the repo.</p>' +
      '<button class="pri" data-a="export">Export backup</button><button class="pri" data-a="import">Import backup</button>' +
      '<div class="lbl">Sound</div><div class="muted">' + soundInfo() + '</div><button data-a="beeptest">Sound test (plays in 3 s)</button><div class="muted">' + alarmLog.join('<br>') + '</div>';
  } else {
    view = 'home';
    top.innerHTML = '<h1>Training</h1>';
    let h = '';
    const fresh = !Object.keys(S.plan).some((k) => S.plan[k].some((it) => ex(it).w > 0));
    if (fresh && !S.cur) h += '<div class="note">First start: enter your starting weights first.</div><button class="pri" data-a="cfg">Enter starting weights</button>';
    if (S.history.length && (!S.lastExport || Date.now() - S.lastExport > 14 * 864e5)) h += '<div class="note">No backup in the last 14 days. <button data-a="backup" class="sm">Back up now</button></div>';
    h += '<div class="lbl">Other workout</div><div class="row">' +
      'ABCD'.split('').map((k) => '<button data-a="start" data-w="' + k + '">' + WN[k] + '<small>' + ago(lastDone(k)) + '</small></button>').join('') + '</div>';
    h += S.cur ? '<button class="pri" data-a="resume">Resume workout (' + WN[S.cur.w] + ')</button><button data-a="discard" class="sm warn">Discard workout</button>'
      : '<button class="pri" data-a="start" data-w="' + nextWorkout() + '">Start: Workout ' + WN[nextWorkout()] + '</button>';
    if (S.history.length) {
      h += '<div class="lbl">Last workouts</div>';
      for (let n = S.history.length - 1; n >= Math.max(0, S.history.length - 4); n--) {
        const x = S.history[n];
        h += '<button class="hrow" data-a="hdet" data-i="' + n + '"><b>' + WN[x.w] + '</b> · ' + ago(x.date) + ' <span class="muted">' + x.date + '</span></button>';
      }
    }
    h += '<div class="grid2">' + (S.cur ? '' : '<button data-a="cfg">Plan</button><button data-a="gear">Equipment</button>') +
      '<button data-a="stats">Progress</button><button data-a="hist">History</button><button data-a="backup">Backup</button><button data-a="theme">Theme: ' + (S.theme || 'auto') + '</button></div>';
    m.innerHTML = h;
  }
  document.querySelectorAll('[data-w]').forEach((x) => { x.style.width = x.dataset.w + '%'; });
  renderTimers();
}

function trainHtml() {
  const it = items(S.cur.w)[S.cur.i], e = ex(it), t = target(it.type, e.stage);
  const done = S.cur.sets.filter((s) => s.id === it.id);
  const last = lastTime(it.id);
  const idx = done.length;
  const rows = Math.max(t.n, idx) + (S.cur.xtra[it.id] ? 1 : 0);
  const mem = members(groupOf(it));
  const gk = groupOf(it);
  let h = '<div class="hl' + (mem.length > 1 ? ' g' + gcol(gk) : '') + '"><div><div class="nm">' + esc(it.name) + '</div><div class="big">' + fmt(e.w) + ' kg · ' + label(it.type, e.stage) + '</div></div><button data-a="wtoggle" class="sm">Change weight</button></div>';
  if (wOpen) h += '<div class="stepper"><button data-a="wm" aria-label="Weight down">−</button><input id="w" inputmode="decimal" value="' + fmt(e.w) + '"><button data-a="wp" aria-label="Weight up">+</button></div>';
  h += '<div class="meta"><span>' + EQUIP[e.equip] + (e.equip === 'db2' ? ' · 2×' + fmt(e.w / 2) : '') + (e.equip === 'bar' && plates(e.w) ? ' · ' + plates(e.w) : '') + '</span><span class="rest">Rest <input id="rest" aria-label="Rest seconds" inputmode="numeric" value="' + restOf(it) + '"> s <button data-a="rest30" class="sm">+30</button></span></div>';
  const hand = e.equip === 'db2' ? e.w / 2 : e.w;
  if ((e.equip === 'db' || e.equip === 'db2') && e.w > 0 && (hand > GEAR.dumbbell.max || hand < GEAR.dumbbell.min)) h += '<div class="note">Outside your dumbbells (' + fmt(GEAR.dumbbell.min) + '–' + fmt(GEAR.dumbbell.max) + ' kg)</div>';
  if (mem.length > 1) h += '<div class="note">Superset: ' + mem.map((x) => esc(x.name)).join(' + ') + '</div>';
  if (e.pend) h += '<div class="note pend"><b>New weight needed</b><div>' + esc(e.pendTxt || '') + '</div><div class="big">' + fmt(e.w) + ' kg</div><div class="row"><button data-a="pendok" class="agree">Agree</button><button data-a="pendset">Set different weight</button></div></div>';
  else if (e.note) h += '<div class="note">' + e.note + '</div>';
  if (e.reset5) h += '<details><summary class="muted">Enter tested 5RM</summary><div class="stepper gap"><input id="t5" inputmode="decimal" placeholder="5RM in kg"><button data-a="use5rm" class="sm">Apply</button></div></details>';
  h += '<div class="tr hd"><span></span><span>Last time</span><span>kg</span><span>Goal</span><span>Reps</span><span></span></div>';
  for (let i = 0; i < rows; i++) {
    const ls = last && last.sets[i];
    const lr = ls ? fmt(ls.w) + '×' + ls.reps : '–';
    const tl = t.r ? t.r + (isAmrap(it.type, i, t.n) ? '+' : '') : 'max';
    const head = '<span>' + (i + 1) + '</span><span class="lt">' + lr + '</span>';
    if (i < idx) {
      const s = done[i];
      h += '<div class="tr ok">' + head + '<span>' + fmt(s.w) + '</span><span>' + tl + '</span><input data-f="rep" data-t="' + s.t + '" inputmode="numeric" value="' + s.reps + '"><button data-a="sedit" aria-label="Set done, tap to edit reps">✓</button></div>';
    } else if (i === idx) {
      const pre = t.r || (ls ? ls.reps : 10);
      h += '<div class="tr next">' + head + '<span>' + fmt(e.w) + '</span><span>' + tl + '</span><input id="r" aria-label="Reps" inputmode="numeric" value="' + pre + '"><button data-a="setdone" class="go" aria-label="Save set">✓</button></div>';
    } else {
      h += '<div class="tr off">' + head + '<span>' + fmt(e.w) + '</span><span>' + tl + '</span><span></span><span></span></div>';
    }
  }
  h += '<div class="row">' + (idx > 0 && done[idx - 1] ? '<button data-a="sdel" data-t="' + done[idx - 1].t + '" class="sm">Redo last set</button>' : '') + (idx >= rows ? '<button data-a="xtra" class="sm">+ Extra set</button>' : '') +
    (mem.length > 1 ? '<button data-a="ssoff" class="sm">Leave superset</button>' : '<button data-a="ssask" class="sm">Start superset…</button>') + '</div>';
  return h;
}

function cfgHtml() {
  const types = Object.keys(SCHEME);
  let h = '<div class="row">' + 'ABCD'.split('').map((x) => '<button data-a="cfgk" data-k="' + x + '" class="' + (x === cfgK ? 'on' : '') + '">' + WN[x] + '</button>').join('') + '</div>';
  h += '<div class="muted">T1 = 5×3+ / 6×2+ / 10×1+, T2 = 3×10 / 8 / 6, T3a = 3×15+, T3b = 3×max, T3c = 3×12. Equipment: BB barbell, DB dumbbell, CBL cable, MCH machine, BW bodyweight. Weight, equipment, step and rest apply to the exercise in all workouts. Same SS number = superset.</div>';
  h += '<div class="tw"><table><thead><tr><th>Exercise</th><th>Eq.</th><th>Type</th><th>kg</th><th>Step</th><th>Rest s</th><th>SS</th><th></th></tr></thead><tbody>';
  S.plan[cfgK].forEach((it, i) => {
    const e = ex(it), d = ' data-i="' + i + '" data-f=';
    const opt = (list, cur, lab) => list.map((v) => '<option value="' + v + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + (lab ? lab[v] : v) + '</option>').join('');
    h += '<tr><td><input class="txt"' + d + '"name" value="' + esc(it.name) + '"></td>' +
      '<td><select' + d + '"equip">' + opt(Object.keys(EQUIP), e.equip, EQUIP) + '</select></td>' +
      '<td><select' + d + '"type">' + opt(types, it.type, TL) + '</select></td>' +
      '<td><input' + d + '"w" inputmode="decimal" value="' + fmt(e.w) + '"></td>' +
      '<td><input' + d + '"step" inputmode="decimal" value="' + fmt(e.step) + '"></td>' +
      '<td><input' + d + '"rest" inputmode="numeric" value="' + restOf(it) + '"></td>' +
      '<td><select' + d + '"ss">' + opt(['', 1, 2, 3, 4], it.ss || '', { '': '–', 1: '1', 2: '2', 3: '3', 4: '4' }) + '</select></td>' +
      '<td class="act"><button data-a="cup" data-i="' + i + '" class="sm">▲</button><button data-a="cdn" data-i="' + i + '" class="sm">▼</button><button data-a="cdel" data-i="' + i + '" class="sm warn">✕</button></td></tr>';
  });
  return h + '</tbody></table></div><button data-a="cadd">+ Add exercise</button><button data-a="creset" class="warn">Start over: default plan, weights 0</button>';
}

const hm = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function histHtml() {
  if (!S.history.length) return '<p class="muted">No entries yet.</p>';
  return S.history.map((h, i) => {
    const n = new Set(h.sets.map((s) => s.id)).size;
    const dur = h.start && h.end ? ' · ' + Math.round((h.end - h.start) / 60000) + ' min' : '';
    return '<button class="hrow" data-a="hdet" data-i="' + i + '"><b>' + h.date + '</b> · Workout ' + WN[h.w] + '<br><span class="muted">' + n + ' exercises, ' + h.sets.length + ' sets' + dur + '</span></button>';
  }).reverse().join('');
}

function detailHtml(h) {
  const ids = [...new Set(h.sets.map((s) => s.id))];
  let head = '<h2>' + h.date + ' · Workout ' + WN[h.w] + '</h2>';
  if (h.start && h.end) head += '<div class="muted">' + hm(h.start) + ' – ' + hm(h.end) + ' · ' + Math.round((h.end - h.start) / 60000) + ' min</div>';
  return head + ids.map((id) => {
    const ss = h.sets.filter((s) => s.id === id);
    return '<div class="hist"><b>' + esc(id.split('|')[0]) + '</b>' + ss.map((s, i) => {
      const n = h.sets.indexOf(s);
      return '<div class="hs"><span>' + (i + 1) + '</span><input data-f="hw" data-n="' + n + '" inputmode="decimal" aria-label="Weight" value="' + fmt(s.w) + '"><span>kg ×</span><input data-f="hr" data-n="' + n + '" inputmode="numeric" aria-label="Reps" value="' + s.reps + '"><button data-a="hsdel" data-n="' + n + '" class="sm warn" aria-label="Delete set">✕</button></div>';
    }).join('') + '</div>';
  }).join('') + '<p class="muted">Edits here fix the history only. Current weights and progression stay unchanged.</p><button data-a="hwdel" class="warn">Delete this workout</button>';
}

function lastDone(k) {
  for (let i = S.history.length - 1; i >= 0; i--) if (S.history[i].w === k) return S.history[i].date;
  return '';
}
function ago(date) {
  if (!date) return '–';
  const d = Math.round((new Date(today()) - new Date(date)) / 864e5);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago';
}

function gearHtml() {
  let h = '<div class="muted">What you own. Weights are rounded to what you can actually load. Plates: total number of pieces (both sides together), loaded evenly.</div>';
  h += '<div class="gl"><span>Bar weight (kg)</span><input data-g="bar" inputmode="decimal" value="' + fmt(GEAR.bar.weight) + '"></div>';
  h += '<div class="lbl">Plates</div>';
  GEAR.bar.plates.forEach((p, i) => {
    h += '<div class="gl"><input data-g="pk" data-i="' + i + '" inputmode="decimal" value="' + fmt(p[0]) + '"><span>kg ×</span><input data-g="pn" data-i="' + i + '" inputmode="numeric" value="' + p[1] + '"><button data-a="gdel" data-i="' + i + '" class="sm warn">✕</button></div>';
  });
  h += '<button data-a="gadd" class="sm">+ Add plate</button>';
  h += '<div class="lbl">Dumbbells (per hand)</div><div class="gl"><span>Lightest / heaviest / step</span><input data-g="dbmin" inputmode="decimal" value="' + fmt(GEAR.dumbbell.min) + '"><input data-g="dbmax" inputmode="decimal" value="' + fmt(GEAR.dumbbell.max) + '"><input data-g="dbstep" inputmode="decimal" value="' + fmt(GEAR.dumbbell.step) + '"></div>';
  ['cable', 'machine'].forEach((k) => {
    h += '<div class="lbl">' + (k === 'cable' ? 'Cable stack' : 'Machine stack (leg curl)') + '</div>' +
      '<div class="muted">Stack weights in kg, comma separated (empty = no rounding).</div>' +
      '<input class="txt" data-g="stack" data-k="' + k + '" value="' + GEAR[k].stack.map(fmt).join(', ') + '">' +
      '<button data-a="ggen" data-k="' + k + '" class="sm">Generate min, max, step…</button>' +
      '<div class="muted">Add-on weights as kg×max count, e.g. 0.625×2</div>' +
      '<input class="txt" data-g="extras" data-k="' + k + '" value="' + GEAR[k].extras.map((e) => fmt(e[0]) + '×' + e[1]).join(', ') + '">';
  });
  h += '<div class="muted">Loadable with the bar: ' + barLoads().filter((x) => x <= 120).map(fmt).join(', ') + ' …</div>';
  return h;
}

function statData(id) {
  const type = id.split('|')[1], t12 = type === 'S1' || type === 'S2';
  const pts = [], hasW = S.history.some((h) => h.sets.some((s) => s.id === id && s.w > 0));
  S.history.forEach((h) => {
    const ss = h.sets.filter((s) => s.id === id);
    if (!ss.length) return;
    const vol = ss.reduce((a, s) => a + s.w * s.reps, 0);
    let y, lab;
    if (t12) {
      const b = ss.reduce((m, s) => (s.w * (1 + s.reps / 30) > m.w * (1 + m.reps / 30) ? s : m), ss[0]);
      y = Math.round(b.w * (1 + b.reps / 30) * 10) / 10; lab = fmt(b.w) + '×' + b.reps;
    } else if (hasW) { y = Math.round(vol); lab = fmt(ss[0].w) + ' kg'; }
    else { y = ss.reduce((a, s) => a + s.reps, 0); lab = ss.reduce((a, s) => a + s.reps, 0) + ' reps'; }
    pts.push({ d: h.date, t: Date.parse(h.date), y, lab, vol: Math.round(vol) });
  });
  return { pts, unit: t12 ? 'Estimated 1RM (kg)' : hasW ? 'Volume (kg × reps)' : 'Total reps' };
}

// Bruchteil-Zählung: Hauptmuskel 1, Hilfsmuskel 0,5 (Satz zählt für jeden beteiligten Muskel anteilig)
const MV = {
  'Squat': { Quads: 1, Glutes: 0.5 }, 'Bulgarian Split Squat': { Quads: 1, Glutes: 0.5 },
  'Deadlift': { Glutes: 1, Hamstrings: 1, Quads: 0.5, Back: 0.5 }, 'Romanian Deadlift': { Hamstrings: 1, Glutes: 0.5 },
  'Hip Thrust': { Glutes: 1, Hamstrings: 0.5 }, 'Leg Curl': { Hamstrings: 1 },
  'Bench Press BB': { Chest: 1, Triceps: 0.5, Shoulders: 0.5 }, 'Flat Bench BB': { Chest: 1, Triceps: 0.5, Shoulders: 0.5 },
  'Incline Bench DB': { Chest: 1, Triceps: 0.5, Shoulders: 0.5 }, 'Chest Flyes DB': { Chest: 1 },
  'Pullup': { Back: 1, Biceps: 0.5 }, 'Lat Pulldown': { Back: 1, Biceps: 0.5 }, 'Seated Row': { Back: 1, Biceps: 0.5, 'Rear delts': 0.5 },
  'Shoulder Press BB': { Shoulders: 1, Triceps: 0.5 }, 'Lateral Raise Cable': { Shoulders: 1 }, 'Rear Delt Fly Cable': { 'Rear delts': 1 },
  'Bicep Curl DB': { Biceps: 1 }, 'Tricep Pushdown': { Triceps: 1 },
  'Ab Pulldown': { Core: 1 }, 'Hanging Leg Raise': { Core: 1 },
};
const PPL = { Chest: 'Push', Shoulders: 'Push', Triceps: 'Push', Back: 'Pull', 'Rear delts': 'Pull', Biceps: 'Pull', Quads: 'Legs', Hamstrings: 'Legs', Glutes: 'Legs', Core: 'Core' };
const wOf = (id, g) => (MV[id.split('|')[0]] || {})[g] || 0;
let stTab = 'main';
let mGroup = 'Chest';
let chartSeries = [];
let chartOpt = {};

function weekStart(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toLocaleDateString('sv');
}
function weeklySets(pred, weeks) {
  const cur = new Date(weekStart(today()) + 'T00:00:00'), arr = [];
  for (let k = weeks - 1; k >= 0; k--) {
    const d = new Date(cur); d.setDate(d.getDate() - 7 * k);
    arr.push({ d: d.toLocaleDateString('sv'), t: +d, y: 0 });
  }
  S.history.forEach((h) => {
    const a = arr.find((p) => p.d === weekStart(h.date));
    if (a) h.sets.forEach((s) => { a.y += pred(s.id); });
  });
  arr.forEach((p) => { p.lab = String(p.y); });
  return arr;
}
function avgWeekly(pred) { // Schnitt der letzten 4 Wochen (nur Wochen seit dem ersten Training)
  if (!S.history.length) return 0;
  const first = new Date(weekStart(S.history[0].date) + 'T00:00:00'), cur = new Date(weekStart(today()) + 'T00:00:00');
  const n = Math.min(4, Math.round((cur - first) / (7 * 864e5)) + 1);
  const w = weeklySets(pred, 4).slice(4 - n);
  return Math.round(w.reduce((a, p) => a + p.y, 0) / n * 10) / 10;
}
function allIds() {
  const ids = [];
  S.history.forEach((h) => h.sets.forEach((s) => { if (!ids.includes(s.id)) ids.push(s.id); }));
  return ids;
}
const chg = (pts) => (pts.length > 1 && pts[0].y ? Math.round((pts[pts.length - 1].y / pts[0].y - 1) * 100) : null);
const chgTxt = (c) => (c === null ? '–' : (c > 0 ? '+' : '') + c + ' %');
function spark(pts) {
  if (pts.length < 2) return '';
  const lo = Math.min(...pts.map((p) => p.y)), hi = Math.max(...pts.map((p) => p.y)), r = hi - lo || 1;
  return '<svg class="sp" viewBox="0 0 80 24"><polyline points="' + pts.map((p, i) => (i / (pts.length - 1) * 78 + 1).toFixed(1) + ',' + (22 - (p.y - lo) / r * 20).toFixed(1)).join(' ') + '"/></svg>';
}

function statsHtml() {
  const ids = allIds();
  const tabs = [['main', 'Overview'], ['acc', 'Accessories'], ['mus', 'Muscles'], ['ex', 'Detail']];
  let h = '<div class="row tabs">' + tabs.map((t) => '<button class="sm' + (t[0] === stTab ? ' on' : '') + '" data-a="sttab" data-k="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
  if (!ids.length) return h + '<p class="muted">No data yet.</p>';
  chartOpt = {};
  if (stTab === 'main') {
    const cand = ids.filter((id) => id.endsWith('|S1') || id.endsWith('|S2'));
    const sel = S.statSel || mainDefault();
    chartSeries = cand.filter((id) => sel.includes(id)).map((id) => ({ name: id.split('|')[0], ci: cand.indexOf(id), pts: statData(id).pts }));
    chartOpt = { last: true };
    h += '<div class="card2"><div class="lbl">Last workout</div>' + summaryHtml(S.history.length - 1) + '</div>';
    h += '<div class="muted">Estimated 1RM (kg), best set per workout. Tick what to show.</div><canvas id="ch" class="chart"></canvas>';
    h += cand.map((id, i) => '<label class="chk"><input type="checkbox" data-f="stchk" data-id="' + esc(id) + '"' + (sel.includes(id) ? ' checked' : '') + '><span class="dot c' + (i % 5) + '"></span>' + esc(id.split('|')[0]) + ' <small>' + (id.endsWith('S1') ? 'T1' : 'T2') + '</small></label>').join('');
  } else if (stTab === 'acc') {
    chartSeries = [];
    const rows = ids.filter((id) => !id.endsWith('|S1')).map((id) => ({ id, d: statData(id) }));
    h += '<div class="muted">T2 = estimated 1RM, T3 = volume (weight × reps), bodyweight = reps. Tap for details.</div>' + (rows.map((r) =>
      '<button class="arow" data-a="exsel" data-id="' + esc(r.id) + '"><span class="an">' + esc(r.id.split('|')[0]) + '<small>' + (r.d.unit.startsWith('Est') ? 'e1RM' : r.d.unit.startsWith('Vol') ? 'volume' : 'reps') + '</small></span>' + spark(r.d.pts) +
      '<span class="av">' + fmt(r.d.pts[r.d.pts.length - 1].y) + '<small>' + chgTxt(chg(r.d.pts)) + '</small></span></button>').join('') || '<p class="muted">No data yet.</p>');
  } else if (stTab === 'mus') {
    const groups = Object.keys(PPL);
    const of = (g) => (id) => wOf(id, g), ofc = (c) => (id) => Object.keys(PPL).reduce((s, g) => s + (PPL[g] === c ? wOf(id, g) : 0), 0);
    h += '<div class="muted">Weekly sets per muscle, average of the last 4 weeks. A set counts 1 for the main muscle and 0.5 for helpers (bench: chest 1, triceps 0.5, front shoulder 0.5; deadlift: glutes 1, hamstrings 1, quads 0.5, back 0.5). Target for growth: about 10–20 per week (green). Under 10 = orange, over 20 = red. The bar is full at 20.</div>';
    h += '<div class="ppl">' + ['Push', 'Pull', 'Legs', 'Core'].map((c) => '<div><b>' + avgWeekly(ofc(c)) + '</b><small>' + c + '</small></div>').join('') + '</div>';
    h += groups.map((g) => (() => { const v = avgWeekly(of(g)); return '<button class="mrow' + (g === mGroup ? ' sel' : '') + '" data-a="mgrp" data-g="' + g + '"><span>' + g + '<small>' + PPL[g] + ' · 10–20</small></span><span class="mbar"><i data-w="' + Math.min(100, v / 20 * 100) + '"></i></span><b class="' + (v < 10 ? 'lo' : v > 20 ? 'hi' : 'in') + '">' + v + '</b></button>'; })()).join('');
    chartSeries = [{ name: mGroup, pts: weeklySets(of(mGroup), 8) }];
    chartOpt = { zero: true, all: true };
    h += '<div class="lbl">' + mGroup + ': sets per week (8 weeks)</div><canvas id="ch" class="chart"></canvas>';
    h += '<div class="hist">' + ids.filter((id) => of(mGroup)(id) > 0).map((id) => { const d = statData(id); return '<div><b>' + esc(id.split('|')[0]) + '</b> · ' + chgTxt(chg(d.pts)) + '</div>'; }).join('') + '</div>';
  } else {
    if (!ids.includes(statId)) statId = ids[0];
    const d = statData(statId);
    chartSeries = [{ name: statId, pts: d.pts }];
    chartOpt = { all: true };
    h += '<select id="statsel">' + ids.map((id) => '<option value="' + esc(id) + '"' + (id === statId ? ' selected' : '') + '>' + esc(id.split('|')[0]) + '</option>').join('') + '</select>' +
      '<div class="muted">' + d.unit + ' per workout. T1/T2: best set by Epley estimate (less exact above ~10 reps). T3: volume = weight × reps summed over all sets (bodyweight moves: total reps), so heavier weight counts.</div><canvas id="ch" class="chart"></canvas>' +
      '<div class="hist">' + d.pts.slice().reverse().map((p) => '<div>' + p.d + ' · <b>' + p.lab + '</b> · ' + fmt(p.y) + ' · vol ' + p.vol + ' kg</div>').join('') + '</div>';
  }
  return h;
}

function drawChart() {
  const cv = $('ch');
  if (!cv) return;
  const ser = chartSeries.filter((s) => s.pts.length), dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const css = getComputedStyle(document.documentElement), col = (n) => css.getPropertyValue(n).trim();
  if (!ser.length) { c.fillStyle = col('--mut'); c.font = '14px sans-serif'; c.fillText('No data yet', 16, 30); return; }
  const L = 38, R = 16, T = 22, B = 24;
  const all = ser.flatMap((s) => s.pts);
  let lo = chartOpt.zero ? 0 : Math.min(...all.map((p) => p.y)), hi = Math.max(...all.map((p) => p.y));
  if (hi - lo < 1) { lo = chartOpt.zero ? 0 : lo - 1; hi += 1; }
  if (!chartOpt.zero) { const pad = (hi - lo) * 0.15; lo -= pad; hi += pad; } else hi *= 1.1;
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  const X = (p, i, n) => (t1 > t0 ? L + (p.t - t0) / (t1 - t0) * (W - L - R) : n === 1 ? (L + W - R) / 2 : L + i / (n - 1) * (W - L - R));
  const Y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  c.font = '11px -apple-system, sans-serif'; c.fillStyle = col('--mut'); c.strokeStyle = col('--bd'); c.lineWidth = 1;
  for (let k = 0; k <= 3; k++) {
    const v = lo + (hi - lo) * k / 3, y = Y(v);
    c.beginPath(); c.moveTo(L, y); c.lineTo(W - R, y); c.stroke();
    c.textAlign = 'right'; c.fillText(String(Math.round(v * 10) / 10), L - 4, y + 4);
  }
  const fd = new Date(t0).toLocaleDateString('sv').slice(5), ld = new Date(t1).toLocaleDateString('sv').slice(5);
  c.textAlign = 'left'; c.fillText(fd, L, H - 6); c.textAlign = 'right'; c.fillText(ld, W - R, H - 6);
  ser.forEach((s, si) => {
    const color = col('--c' + ((s.ci !== undefined ? s.ci : si) % 5)), n = s.pts.length;
    c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 2; c.beginPath();
    s.pts.forEach((p, i) => { const x = X(p, i, n), y = Y(p.y); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
    c.stroke();
    s.pts.forEach((p, i) => {
      const x = X(p, i, n), y = Y(p.y);
      c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill();
      const lab = chartOpt.all ? (n <= 10 || i === n - 1 ? p.lab : '') : (i === n - 1 ? fmt(p.y) : '');
      if (lab) { c.fillStyle = col('--fg'); c.textAlign = 'center'; c.fillText(lab, Math.min(Math.max(x, L + 14), W - R - 14), y - 8); c.fillStyle = color; }
    });
  });
}

function metric(ss, type) {
  if (type === 'S1' || type === 'S2') return Math.max(...ss.map((s) => s.w * (1 + s.reps / 30)));
  const v = ss.reduce((a, s) => a + s.w * s.reps, 0);
  return v > 0 ? v : ss.reduce((a, s) => a + s.reps, 0);
}
function compare(n) {
  const cur = S.history[n];
  let prev = null;
  for (let i = n - 1; i >= 0; i--) if (S.history[i].w === cur.w) { prev = S.history[i]; break; }
  const ids = [...new Set(cur.sets.map((s) => s.id))];
  const rows = ids.map((id) => {
    const a = cur.sets.filter((s) => s.id === id), b = prev ? prev.sets.filter((s) => s.id === id) : [];
    if (!b.length) return { id, state: 'new' };
    const m0 = metric(b, id.split('|')[1]), d = m0 ? (metric(a, id.split('|')[1]) / m0 - 1) * 100 : 0;
    return { id, d, state: d > 1.5 ? 'up' : d < -1.5 ? 'down' : 'same' };
  });
  const st = rows.map((r) => r.state).filter((x) => x !== 'new');
  const up = st.includes('up'), dn = st.includes('down');
  return { rows, prev, overall: !st.length ? 'first' : up && dn ? 'mixed' : up ? 'up' : dn ? 'down' : 'same' };
}
const VERDICT = { up: '↑ Up: better than last time', same: '= Same as last time', down: '↓ Down: below last time', mixed: '↕ Mixed: some up, some down', first: 'First time, nothing to compare yet' };
function summaryHtml(n) {
  const h = S.history[n], c = compare(n);
  let out = '<b>' + WN[h.w] + ' · ' + h.date + '</b><div class="verdict ' + c.overall + '">' + VERDICT[c.overall] + '</div>';
  if (c.prev) out += '<div class="muted">vs ' + WN[h.w] + ' on ' + c.prev.date + '</div>';
  out += c.rows.map((r) => {
    const it = S.plan[h.w].find((x) => x.id === r.id), e = it ? ex(it) : null;
    const arrow = r.state === 'up' ? '↑' : r.state === 'down' ? '↓' : r.state === 'same' ? '=' : '•';
    return '<div class="srow"><span class="ar ' + r.state + '">' + arrow + '</span><span class="sn">' + esc(r.id.split('|')[0]) + (r.d !== undefined ? ' <small>' + chgTxt(Math.round(r.d)) + '</small>' : '') + '</span>' +
      (e ? '<span class="nx">next ' + fmt(e.w) + ' kg · ' + label(it.type, e.stage) + '</span>' : '') + '</div>';
  }).join('');
  return out;
}
function mainDefault() { return allIds().filter((id) => id.endsWith('|S1')); }

function showModal(html) { $('modal').innerHTML = '<div>' + html + '</div>'; $('modal').hidden = false; }
function hideModal() { $('modal').hidden = true; }

// ---------- Aktionen ----------
function saveInputs() {
  if (!S.cur || view !== 'train') return;
  const w = $('w');
  if (!w) return;
  const e = ex(items(S.cur.w)[S.cur.i]);
  e.w = snapUp(Math.max(0, num(w.value)), e.equip);
  save();
}
function go(i) {
  saveInputs();
  const n = items(S.cur.w).length; S.cur.i = (i + n) % n; save(); render();
}
function missing() {
  const out = [];
  items(S.cur.w).forEach((it) => {
    const n = needOf(it), d = cnt(it);
    if (d < n) out.push(esc(it.name) + ': ' + d + '/' + n + ' sets');
  });
  return out;
}
function finish(force) {
  saveInputs();
  if (!S.cur.sets.length) {
    showModal('<b>No set logged.</b><button data-a="discard" class="warn">Discard workout</button><button data-a="close">Back</button>');
    return;
  }
  const miss = missing();
  if (miss.length && !force) {
    showModal('<b>Missing entries:</b><div>' + miss.join('<br>') + '</div><button data-a="close" class="pri">Back to workout</button><button data-a="finish2" class="warn">Finish anyway</button><button data-a="discard">Discard workout</button>');
    return;
  }
  items(S.cur.w).forEach((it) => {
    const sets = S.cur.sets.filter((s) => s.id === it.id);
    if (sets.length >= needOf(it)) progress(it, sets);
  });
  S.cur.timers.forEach((t) => killBeeps(t.id));
  S.history.push({ date: S.cur.date, w: S.cur.w, start: S.cur.start, end: Date.now(), sets: S.cur.sets.map(({ id, w, reps, t }) => ({ id, w, reps, t })) });
  S.cur = null; view = 'home'; wOpen = false; save(); hideModal(); syncWake(); render();
  showModal('<div class="sum">' + summaryHtml(S.history.length - 1) + '</div><button data-a="close" class="pri">OK</button>');
}

function doExport() {
  S.lastExport = Date.now(); save();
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
      if (!d || typeof d.ex !== 'object' || !Array.isArray(d.history)) throw new Error('Not a valid backup');
      if (!confirm('Replace all current data with the backup? (' + d.history.length + ' workouts)')) return;
      S = { v: 1, ex: d.ex, history: d.history, cur: null, plan: d.plan || defaultPlan(), theme: d.theme || S.theme, gear: d.gear, m12: d.m12, lastExport: Date.now() };
      if (S.gear) applyGear(S.gear);
      migrate(); save(); view = 'home'; render();
    } catch (e) { alert('Import failed: ' + e.message); }
  };
  r.readAsText(f);
  ev.target.value = '';
});

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-a]');
  if (!b) return;
  const a = b.dataset.a;
  const it = S.cur && view === 'train' ? items(S.cur.w)[S.cur.i] : null;
  switch (a) {
    case 'home': saveInputs(); view = 'home'; render(); break;
    case 'theme': S.theme = THEMES[(THEMES.indexOf(S.theme || 'auto') + 1) % 3]; save(); applyTheme(); render(); break;
    case 'sttab': stTab = b.dataset.k; render(); break;
    case 'exsel': statId = b.dataset.id; stTab = 'ex'; render(); break;
    case 'mgrp': mGroup = b.dataset.g; render(); break;
    case 'gear': view = 'gear'; render(); break;
    case 'stats': view = 'stats'; render(); break;
    case 'ggen': {
      const v = (prompt('Stack: min, max, step (e.g. 5, 100, 5)', '5, 100, 5') || '').split(/[\s,;]+/).map(num);
      if (v.length >= 3 && v[2] > 0 && v[1] >= v[0]) {
        const L = []; for (let x = v[0]; x <= v[1] + 1e-9; x += v[2]) L.push(r2(x));
        GEAR[b.dataset.k].stack = L; saveGear(); render();
      }
      break;
    }
    case 'gadd': GEAR.bar.plates.push([1, 2]); saveGear(); render(); break;
    case 'gdel': GEAR.bar.plates.splice(Number(b.dataset.i), 1); saveGear(); render(); break;
    case 'hist': view = 'hist'; render(); break;
    case 'hdet': histIdx = Number(b.dataset.i); view = 'hdet'; render(); break;
    case 'rest30': S.cur.rest[it.id] = restOf(it) + 30; save(); render(); break;
    case 'backup': view = 'backup'; render(); break;
    case 'export': doExport(); break;
    case 'beeptest': { ensureAudio(); const t = { id: 'test' + Date.now(), name: 'test', end: Date.now() + 3000 }; schedule(t); setTimeout(() => { alarmLog.unshift(clock() + ' test: ' + (t.sounded ? 'tone played' : 'no tone detected') + ', context ' + ctx.state); render(); }, 4500); render(); break; }
    case 'import': $('imp').click(); break;
    case 'resume': view = 'train'; syncWake(); render(); break;
    case 'start':
      S.cur = { w: b.dataset.w, date: today(), start: Date.now(), i: 0, sets: [], timers: [], ss: {}, xtra: {}, rest: {} };
      view = 'train'; wOpen = false;
      { const ps = items(S.cur.w).map((x, n) => [x, n]).filter(([x]) => ex(x).pend);
        if (ps.length) { S.cur.i = ps[0][1]; save(); syncWake(); render(); showModal('<b>New weight needed</b><div>' + ps.map(([x]) => esc(x.name) + ': suggestion ' + fmt(ex(x).w) + ' kg').join('<br>') + '</div><div class="muted">Check each one at the top of its exercise: Agree or set a different weight.</div><button data-a="close" class="pri">OK</button>'); break; } }
      save(); syncWake(); render(); break;
    case 'go': go(Number(b.dataset.i)); break;
    case 'prev': go(S.cur.i - 1); break;
    case 'next': go(S.cur.i + 1); break;
    case 'pendok': { const e = ex(it); e.pend = false; e.note = ''; save(); render(); break; }
    case 'pendset': { const e = ex(it); e.pend = false; e.note = ''; wOpen = true; save(); render(); break; }
    case 'wtoggle': saveInputs(); wOpen = !wOpen; render(); break;
    case 'wm': case 'wp': {
      const e = ex(it);
      const cur = $('w') ? snapUp(num($('w').value), e.equip) : e.w;
      e.w = nextW(cur, e.equip, e.step, a === 'wp' ? 1 : -1); save(); render(); break;
    }
    case 'use5rm': {
      const v = num($('t5').value), e = ex(it);
      if (v > 0) { e.w = snapNear(v * 0.85, e.equip); e.reset5 = false; e.pend = false; e.note = ''; save(); render(); }
      break;
    }
    case 'setdone': {
      saveInputs();
      const e = ex(it), reps = Math.max(0, Math.round(num($('r').value)));
      S.cur.sets.push({ id: it.id, w: e.w, reps, t: Date.now() });
      e.note = ''; e.reset5 = false; e.pend = false;
      afterSet(it); save(); render(); break;
    }
    case 'sedit': { const r = b.parentNode.querySelector('input'); if (r) { r.focus(); r.select(); } break; }
    case 'sdel':
      S.cur.sets = S.cur.sets.filter((s) => String(s.t) !== b.dataset.t); save(); render();
      break;
    case 'hsdel': { const h = S.history[histIdx]; if (h) { h.sets.splice(Number(b.dataset.n), 1); save(); render(); } break; }
    case 'hwdel':
      if (confirm('Delete this whole workout from the history? This cannot be undone.')) { S.history.splice(histIdx, 1); save(); view = 'hist'; render(); }
      break;
    case 'xtra': S.cur.xtra[it.id] = 1; render(); break;
    case 'ssask': {
      const others = items(S.cur.w).filter((x) => x.id !== it.id && !groupOf(x) && cnt(x) < needOf(x));
      showModal('<b>Superset with which exercise?</b>' + others.map((x) => '<button data-a="ssadd" data-id="' + esc(x.id) + '">' + esc(x.name) + '</button>').join('') + '<button data-a="close">Cancel</button>');
      break;
    }
    case 'ssadd': {
      const key = groupOf(it) || 'x' + Date.now();
      S.cur.ss[it.id] = key; S.cur.ss[b.dataset.id] = key;
      hideModal(); save(); render(); break;
    }
    case 'ssoff': S.cur.ss[it.id] = ''; save(); render(); break;
    case 'tgo': {
      const t = S.cur.timers.find((x) => x.id === b.dataset.id);
      if (!t) break;
      if (t.end <= Date.now()) { killBeeps(t.id); S.cur.timers = S.cur.timers.filter((x) => x !== t); }
      const list = items(S.cur.w);
      const pick = t.ids.map((id) => list.findIndex((x) => x.id === id)).filter((i) => i >= 0);
      const open = pick.find((i) => cnt(list[i]) < needOf(list[i]));
      const idx = open !== undefined ? open : pick[0];
      if (view !== 'train') { view = 'train'; if (idx !== undefined) S.cur.i = idx; save(); render(); }
      else if (idx !== undefined) go(idx); else { save(); renderTimers(); }
      break;
    }
    case 'cfg': view = 'cfg'; render(); break;
    case 'cfgk': cfgK = b.dataset.k; render(); break;
    case 'cadd': S.plan[cfgK].push({ id: 'New exercise|T3c', name: 'New exercise', type: 'T3c', step: 2.5, ss: '' }); save(); render(); break;
    case 'cdel': if (confirm('Remove exercise from workout?')) { S.plan[cfgK].splice(Number(b.dataset.i), 1); save(); render(); } break;
    case 'cup': case 'cdn': {
      const i = Number(b.dataset.i), j = a === 'cup' ? i - 1 : i + 1, l = S.plan[cfgK];
      if (j >= 0 && j < l.length) { [l[i], l[j]] = [l[j], l[i]]; save(); render(); }
      break;
    }
    case 'creset':
      if (confirm('Reset plan, weights and progress completely? History is kept.')) { S.plan = defaultPlan(); S.ex = {}; save(); render(); }
      break;
    case 'finish': finish(false); break;
    case 'finish2': finish(true); break;
    case 'close': hideModal(); break;
    case 'discard':
      if (!confirm('Discard this workout? All its logged sets are lost.')) break;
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

document.addEventListener('focusin', (ev) => {
  const t = ev.target;
  if (t.tagName === 'INPUT' && t.getAttribute('inputmode')) setTimeout(() => { try { t.select(); } catch (e) { /* ignorieren */ } }, 0);
});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.id === 'w') { const before = t.value; saveInputs(); if (fmt(ex(items(S.cur.w)[S.cur.i]).w) !== before) render(); return; }
  if (t.id === 'statsel') { statId = t.value; render(); return; }
  if (view === 'gear' && t.dataset.g) {
    const k = t.dataset.g, v = Math.max(0, num(t.value)), i = Number(t.dataset.i);
    if (k === 'bar') GEAR.bar.weight = v;
    else if (k === 'pk') { if (v > 0) GEAR.bar.plates[i][0] = v; }
    else if (k === 'pn') GEAR.bar.plates[i][1] = Math.round(v);
    else if (k === 'dbmin') GEAR.dumbbell.min = v;
    else if (k === 'dbmax') GEAR.dumbbell.max = v;
    else if (k === 'dbstep') { if (v > 0) GEAR.dumbbell.step = v; }
    else if (k === 'stack') GEAR[t.dataset.k].stack = [...new Set(t.value.split(/[\s,;]+/).map(num).filter((x) => x > 0))].sort((a, b) => a - b);
    else if (k === 'extras') GEAR[t.dataset.k].extras = [...t.value.matchAll(/([\d.,]+)\s*[x×*]?\s*(\d*)/g)].map((m) => [num(m[1]), Math.max(1, parseInt(m[2], 10) || 1)]).filter((e) => e[0] > 0);
    saveGear(); render(); return;
  }
  if (t.dataset.f === 'stchk') {
    const sel = new Set(S.statSel || mainDefault());
    if (t.checked) sel.add(t.dataset.id); else sel.delete(t.dataset.id);
    S.statSel = [...sel]; save(); render(); return;
  }
  if (view === 'train' && t.id === 'rest') {
    const v = Math.round(num(t.value));
    if (v > 0) S.cur.rest[items(S.cur.w)[S.cur.i].id] = v;
    save(); render(); return;
  }
  if (view === 'hdet' && (t.dataset.f === 'hw' || t.dataset.f === 'hr')) {
    const s = S.history[histIdx] && S.history[histIdx].sets[Number(t.dataset.n)];
    if (s) { if (t.dataset.f === 'hw') s.w = Math.max(0, num(t.value)); else s.reps = Math.max(0, Math.round(num(t.value))); save(); }
    return;
  }
  if (view === 'train' && t.dataset.f === 'rep') {
    const s = S.cur.sets.find((x) => String(x.t) === t.dataset.t);
    if (s) { s.reps = Math.max(0, Math.round(num(t.value))); save(); }
    return;
  }
  if (view !== 'cfg' || !t.dataset.f) return;
  const it = S.plan[cfgK][Number(t.dataset.i)], f = t.dataset.f, e = ex(it);
  if (f === 'w') { e.w = snapUp(Math.max(0, num(t.value)), e.equip); t.value = fmt(e.w); }
  else if (f === 'step') { if (num(t.value) > 0) e.step = num(t.value); }
  else if (f === 'rest') { if (num(t.value) > 0) e.rest = Math.round(num(t.value)); else { delete e.rest; t.value = REST[it.type]; } }
  else if (f === 'equip') { e.equip = t.value; e.w = snapUp(e.w, e.equip); render(); }
  else if (f === 'ss') it.ss = t.value;
  else {
    const old = it.id;
    if (f === 'name' && t.value.trim()) it.name = t.value.trim();
    if (f === 'type') it.type = t.value;
    it.id = it.name + '|' + it.type;
    if (it.id !== old && !S.ex[it.id]) S.ex[it.id] = Object.assign({}, S.ex[old] || { w: 0, step: 2.5 }, { stage: 0, equip: defaultEquip(it.name) });
  }
  save();
});

function applyTheme() {
  const th = S.theme || 'auto';
  const day = th === 'day' || (th === 'auto' && !matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('day', day);
  document.querySelector('meta[name=theme-color]').content = day ? '#f3f3ee' : '#000000';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
applyTheme();
syncWake();
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
