'use strict';

const $ = (id) => document.getElementById(id);
let ctx = null;
let endAt = 0;          // Zeitpunkt (ms) des Timer-Endes
let tick = null;
let scheduled = [];     // vorab geplante Oszillatoren
let wakeLock = null;
let wakeWanted = false;
const log = [];

function note(msg) {
  const t = new Date().toLocaleTimeString('de-DE');
  log.unshift(t + '  ' + msg);
  log.length = Math.min(log.length, 8);
  render();
}

function applyMode() {
  const mode = $('mode').value;
  if (navigator.audioSession) {
    try { navigator.audioSession.type = mode; } catch (e) { note('audioSession Fehler: ' + e.message); }
  }
}

// AudioContext muss in einer Nutzer-Geste entstehen (iOS).
function audio() {
  applyMode();
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
}

// Plant drei Pieptöne ab Zeitpunkt `at` (AudioContext-Zeit).
function beepAt(at) {
  const c = ctx;
  const list = [];
  for (let i = 0; i < 3; i++) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = 880;
    const s = at + i * 0.35;
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.8, s + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.25);
    o.connect(g).connect(c.destination);
    o.start(s);
    o.stop(s + 0.3);
    list.push(o);
  }
  return list;
}

function cancelScheduled() {
  scheduled.forEach((o) => { try { o.stop(); } catch (e) { /* schon beendet */ } });
  scheduled = [];
}

function startTimer(sec) {
  audio();
  cancelScheduled();
  endAt = Date.now() + sec * 1000;
  scheduled = beepAt(ctx.currentTime + sec);
  $('clock').classList.remove('done');
  clearInterval(tick);
  tick = setInterval(update, 250);
  update();
  note('Timer ' + sec + ' s gestartet');
}

function stopTimer() {
  cancelScheduled();
  clearInterval(tick);
  endAt = 0;
  $('clock').textContent = '--';
  $('clock').classList.remove('done');
}

function update() {
  if (!endAt) return;
  const left = Math.ceil((endAt - Date.now()) / 1000);
  if (left <= 0) {
    clearInterval(tick);
    $('clock').textContent = 'Fertig';
    $('clock').classList.add('done');
    const late = Math.round((Date.now() - endAt) / 1000);
    note('Timer fertig' + (late > 2 ? ' (' + late + ' s zu spät bemerkt)' : ''));
    endAt = 0;
    return;
  }
  const m = Math.floor(left / 60);
  const s = String(left % 60).padStart(2, '0');
  $('clock').textContent = m + ':' + s;
}

async function requestWake() {
  if (!('wakeLock' in navigator)) { note('Wake Lock nicht unterstützt'); return; }
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; render(); });
    note('Wake Lock aktiv');
  } catch (e) {
    note('Wake Lock Fehler: ' + e.message);
  }
}

async function toggleWake() {
  wakeWanted = !wakeWanted;
  if (wakeWanted) await requestWake();
  else if (wakeLock) { await wakeLock.release(); wakeLock = null; note('Wake Lock aus'); }
  render();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    note('Seite wieder sichtbar');
    if (ctx && ctx.state !== 'running') ctx.resume();
    if (wakeWanted && !wakeLock) requestWake();
    update();
  } else {
    note('Seite verborgen/gesperrt');
  }
});

function render() {
  const btn = $('wake');
  btn.textContent = 'Bildschirm an halten: ' + (wakeLock ? 'an' : 'aus');
  btn.classList.toggle('on', !!wakeLock);
  const standalone = window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;
  $('status').textContent = [
    'audioSession: ' + (navigator.audioSession ? navigator.audioSession.type : 'nicht unterstützt'),
    'AudioContext: ' + (ctx ? ctx.state : 'noch nicht gestartet'),
    'Wake Lock: ' + (('wakeLock' in navigator) ? (wakeLock ? 'aktiv' : 'inaktiv') : 'nicht unterstützt'),
    'Home-Bildschirm-App: ' + (standalone ? 'ja' : 'nein'),
    'Sicherer Kontext (https): ' + (window.isSecureContext ? 'ja' : 'nein'),
    '',
    ...log,
  ].join('\n');
}

$('mode').addEventListener('change', () => { applyMode(); note('Modus: ' + $('mode').value); });
$('beep').addEventListener('click', () => { audio(); beepAt(ctx.currentTime + 0.05); note('Testton'); });
$('stop').addEventListener('click', stopTimer);
$('wake').addEventListener('click', toggleWake);
document.querySelectorAll('[data-sec]').forEach((b) =>
  b.addEventListener('click', () => startTimer(Number(b.dataset.sec))));
setInterval(render, 1000);
render();
