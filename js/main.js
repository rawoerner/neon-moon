// Ablauf: Menü → Spiel → Pause / Game Over → Bestenliste.
import { W, H, MODES } from './config.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { FX } from './fx.js';
import { scoreStore } from './scores.js';
import { Sound } from './audio.js';

const $ = sel => document.querySelector(sel);
const stage = $('#stage');
const canvas = $('#game');
const pauseBtn = $('#pauseBtn');

const renderer = new Renderer(canvas);
const input = new Input(canvas);
const fx = new FX();
const sound = new Sound();

// Ton darf erst nach einer Berührung/Taste starten (Browser-Regel, v. a. iPhone)
for (const ev of ['pointerdown', 'keydown', 'touchend']) {
  addEventListener(ev, () => sound.unlock(), { capture: true, passive: true });
}

let game = null;
let modeId = 'arcade';
let state = 'menu';         // menu | playing | paused | over (inkl. Sieg)
let hiScore = 0;
let acc = 0;
let last = performance.now();
const STEP = 1 / 60;

// ---------- Größe ----------

function resize() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  stage.style.width = `${W * s}px`;
  stage.style.height = `${H * s}px`;
  stage.style.setProperty('--u', `${s}px`);
  renderer.resize(s, Math.min(devicePixelRatio || 1, 2));
  input.scale = s;
}
addEventListener('resize', resize);
resize();

// ---------- Bildschirme ----------

function show(id) {
  for (const el of document.querySelectorAll('.screen')) el.classList.toggle('hidden', el.id !== id);
}

function showStep(step) {
  for (const el of document.querySelectorAll('#gameover .step')) el.classList.toggle('hidden', el.dataset.step !== step);
  const first = document.querySelector(`#gameover .step[data-step="${step}"] input, #gameover .step[data-step="${step}"] button`);
  // Auf dem Handy nicht automatisch die Tastatur aufklappen
  if (first && (first.tagName === 'BUTTON' || !matchMedia('(pointer: coarse)').matches)) first.focus();
}

document.addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn !== pauseBtn) sound.click();
  if (btn.dataset.toggle) { sound.toggle(btn.dataset.toggle); updateToggles(); return; }
  if (btn.dataset.mode) startGame(btn.dataset.mode);
  else if (btn.dataset.go) openScreen(btn.dataset.go);
  else if (btn.dataset.action) actions[btn.dataset.action]?.();
});

function openScreen(id) {
  if (id === 'scores') renderScores(modeId);
  show(id);
  document.querySelector(`#${id} button`)?.focus({ preventScroll: true });
}

const actions = {
  resume,
  quit: () => { if (game) { game.lives = 0; endRun(); } },
  continue: () => {
    game.continueGame();
    fx.clear();
    state = 'playing';
    show(null);
    setPlaying(true);
  },
  finish: () => askForName(),
  nextLoop: () => {
    game.startLoop();
    fx.clear();
    state = 'playing';
    show(null);
    setPlaying(true);
  },
  again: () => startGame(modeId),
  menu: toMenu,
  skipName: () => showFinalList(null),
};

for (const tab of document.querySelectorAll('[data-tab]')) {
  tab.addEventListener('click', () => renderScores(tab.dataset.tab));
}

// ---------- Spielablauf ----------

async function startGame(mode) {
  modeId = mode;
  fx.clear();
  game = new Game(mode, fx, sound);
  hiScore = 0;
  state = 'playing';
  show(null);
  setPlaying(true);
  document.activeElement?.blur();
  const list = await scoreStore.top(mode);
  hiScore = list[0]?.score ?? 0;
}

function setPlaying(on) {
  input.enabled = on;
  if (!on) input.release();
  pauseBtn.classList.toggle('hidden', !on);
  acc = 0;
  last = performance.now();
}

function pause() {
  if (state !== 'playing') return;
  state = 'paused';
  sound.suspend();
  setPlaying(false);
  show('pause');
  $('#pause button').focus();
}

function resume() {
  if (state !== 'paused') return;
  sound.resume();
  state = 'playing';
  show(null);
  setPlaying(true);
  document.activeElement?.blur();
}

function toMenu() {
  state = 'menu';
  game = null;
  fx.clear();
  setPlaying(false);
  show('title');
}

pauseBtn.addEventListener('click', pause);
input.onKey = code => {
  if (code === 'Escape' || code === 'KeyP') {
    if (state === 'playing') pause();
    else if (state === 'paused') resume();
  }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function updateToggles() {
  for (const btn of document.querySelectorAll('[data-toggle]')) {
    const on = sound.settings[btn.dataset.toggle];
    btn.classList.toggle('off', !on);
    btn.textContent = `${btn.dataset.toggle === 'music' ? 'Musik' : 'Effekte'}: ${on ? 'an' : 'aus'}`;
  }
}
updateToggles();

function fillStats(title) {
  const mode = MODES[modeId];
  $('#goTitle').textContent = title;
  $('#goScore').textContent = game.score.toLocaleString('de-DE');
  $('#goWave').textContent = game.loop > 1 ? `${game.wave} (Loop ${game.loop})` : game.wave;
  $('#goMode').textContent = mode.label;
}

function endRun() {
  if (state === 'paused') sound.resume();
  state = 'over';
  setPlaying(false);
  const mode = MODES[modeId];
  fillStats('GAME OVER');
  show('gameover');
  if (mode.canContinue) {
    $('#continueWave').textContent = game.checkpointWave();
    showStep('continue');
  } else {
    askForName();
  }
}

function showVictory() {
  state = 'over';
  setPlaying(false);
  fillStats('VICTORY');
  $('#nextLoopNo').textContent = game.loop + 1;
  $('#nextLoopMult').textContent = (1 + game.loop * 0.5).toLocaleString('de-DE');
  show('gameover');
  showStep('victory');
}

async function askForName() {
  const ok = await scoreStore.qualifies(modeId, game.score);
  if (!ok) return showFinalList(null);
  const field = $('#nameInput');
  field.value = scoreStore.lastName();
  showStep('name');
}

$('#nameForm').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('#nameInput').value.toUpperCase().replace(/[^A-Z0-9ÄÖÜ]/g, '').slice(0, 3);
  if (!name) { $('#nameInput').focus(); return; }
  scoreStore.rememberName(name);
  $('#nameInput').blur();
  const { rank } = await scoreStore.submit(modeId, { name, score: game.score, wave: game.wave, loop: game.loop, won: game.loop > 1 || game.moonGone });
  showFinalList(rank);
});
$('#nameInput').addEventListener('input', e => {
  const v = e.target.value.toUpperCase().replace(/[^A-Z0-9ÄÖÜ]/g, '').slice(0, 3);
  if (v !== e.target.value) e.target.value = v;
});

async function showFinalList(rank) {
  const list = await scoreStore.top(modeId);
  fillList($('#goList'), list, rank);
  showStep('done');
}

// ---------- Bestenliste ----------

function fillList(ol, list, highlight = null) {
  ol.replaceChildren();
  if (!list.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Noch keine Einträge. Du kannst die Liste eröffnen!';
    ol.append(li);
    return;
  }
  list.forEach((e, i) => {
    const li = document.createElement('li');
    if (i === highlight) li.className = 'me';
    if (e.won) li.title = 'Hat den Mond besiegt';
    for (const [cls, txt] of [
      ['rank', `${i + 1}.`],
      ['name', e.won ? `${e.name} ☾` : e.name],
      ['score', e.score.toLocaleString('de-DE')],
      ['wave', `${e.loop > 1 ? `L${e.loop}·` : ''}W${e.wave}`],
    ]) {
      const span = document.createElement('span');
      span.className = cls;
      span.textContent = txt;
      li.append(span);
    }
    ol.append(li);
  });
}

async function renderScores(mode) {
  for (const tab of document.querySelectorAll('[data-tab]')) {
    tab.classList.toggle('active', tab.dataset.tab === mode);
    tab.setAttribute('aria-selected', tab.dataset.tab === mode);
  }
  fillList($('#scoreList'), await scoreStore.top(mode));
}

// ---------- Schleife ----------

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state === 'playing' && game) {
    acc += dt;
    while (acc >= STEP) {
      game.update(STEP, input);
      acc -= STEP;
    }
    if (game.over) endRun();
    else if (game.victory) showVictory();
  }
  updateSound();
  if (state !== 'paused') fx.update(dt);
  renderer.draw(state === 'paused' ? 0 : dt, game, fx, hiScore);
  requestAnimationFrame(frame);
}

// Musik passend zur Lage, Laser-Dauerton
function updateSound() {
  let track = null, level = 1;
  if (state === 'menu') { track = 'waves'; level = 0.45; }
  else if ((state === 'playing' || state === 'paused') && game) {
    if (game.phase === 'victory' || game.moonGone) track = null;
    else if (game.phase === 'over') { track = game.boss ? 'boss' : 'waves'; level = 0.25; }
    else track = game.boss && !game.boss.dead ? 'boss' : 'waves';
  }
  sound.playTrack(track, level);
  const p = game?.player;
  sound.setLaser(state === 'playing' && !!p && p.alive && p.laser > 0 && p.firing);
}

// Testzugang für die Entwicklung: index.html?debug
if (new URLSearchParams(location.search).has('debug')) {
  window.nm = { get game() { return game; }, fx, sound };
}

show('title');
requestAnimationFrame(frame);
