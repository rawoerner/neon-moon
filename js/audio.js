// Ton: alle Effekte werden live per Web Audio erzeugt (jede Wiederholung leicht
// anders), die Musik kommt aus audio/music.json. Solange dort keine Datei
// eingetragen ist, spielt ein im Code erzeugter Synthwave-Platzhalter.

const SETTINGS_KEY = 'neonmoon.audio';
const midi = m => 440 * Math.pow(2, (m - 69) / 12);
const vary = (amount = 0.06) => 1 + (Math.random() - 0.5) * 2 * amount;

function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY));
    return { music: s?.music !== false, sfx: s?.sfx !== false };
  } catch {
    return { music: true, sfx: true };
  }
}

export class Sound {
  constructor() {
    this.ctx = null;
    this.settings = loadSettings();
    this.last = {};
    this.paused = false;
    this.laser = null;
    this.wantTrack = null;
  }

  // Muss aus einer Nutzeraktion heraus aufgerufen werden (iPhone/Safari)
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = this.ctx = new AC();
      this.master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(ctx.destination);
      this.sfxBus = ctx.createGain();
      this.musicBus = ctx.createGain();
      this.sfxBus.connect(this.master);
      this.musicBus.connect(this.master);
      this.applySettings();
      const len = ctx.sampleRate;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.music = new Music(ctx, this.musicBus, this.noiseBuf);
      this.music.loadManifest();
      if (this.wantTrack) this.music.play(this.wantTrack.name, this.wantTrack.level);
    }
    if (this.ctx.state === 'suspended' && !this.paused) this.ctx.resume();
  }

  applySettings() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx ? 0.8 : 0, t, 0.03);
    this.musicBus.gain.setTargetAtTime(this.settings.music ? 0.5 : 0, t, 0.05);
  }

  toggle(kind) {
    this.settings[kind] = !this.settings[kind];
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* egal */ }
    this.applySettings();
    return this.settings[kind];
  }

  suspend() {
    this.paused = true;
    this.setLaser(false);
    this.ctx?.suspend();
  }

  resume() {
    this.paused = false;
    this.ctx?.resume();
  }

  // Musik: 'waves', 'boss' oder null
  playTrack(name, level = 1) {
    this.wantTrack = name ? { name, level } : null;
    if (!this.music) return;
    if (name) this.music.play(name, level);
    else this.music.stop();
  }

  // ---------- Bausteine ----------

  ok(name, gap = 0) {
    if (!this.ctx || !this.settings.sfx || this.paused) return false;
    const now = this.ctx.currentTime;
    if (gap && this.last[name] !== undefined && now - this.last[name] < gap) return false;
    this.last[name] = now;
    return true;
  }

  tone(type, f0, f1, dur, vol, { delay = 0, attack = 0.005, filter = null } = {}) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filter;
      node = node.connect(f);
    }
    node.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noise(dur, vol, type, f0, f1 = f0, { delay = 0, q = 1 } = {}) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  arp(notes, step, type, vol, dur = 0.12) {
    notes.forEach((f, i) => this.tone(type, f, f, dur, vol, { delay: i * step }));
  }

  // ---------- Effekte ----------

  shoot(triple) {
    if (!this.ok('shoot', 0.05)) return;
    const v = vary(0.05);
    this.tone('square', 1250 * v, 300 * v, 0.08, 0.05, { filter: 3500 });
    if (triple) this.tone('square', 1650 * v, 420 * v, 0.07, 0.025, { filter: 3500 });
  }

  enemyShoot() {
    if (!this.ok('enemyShoot', 0.07)) return;
    this.tone('sawtooth', 520 * vary(), 140, 0.14, 0.035, { filter: 1800 });
  }

  hit(type = 0) {
    if (!this.ok('hit', 0.03)) return;
    const base = [520, 440, 360, 300, 600, 220][type] ?? 400;
    const v = vary(0.08);
    this.noise(0.22, 0.32, 'bandpass', 1800 * v, 260, { q: 0.8 });
    this.tone('triangle', base * v, 55, 0.18, 0.22);
  }

  armor() {
    if (!this.ok('armor', 0.04)) return;
    const v = vary(0.04);
    this.tone('square', 1500 * v, 1300 * v, 0.06, 0.06, { filter: 4000 });
    this.tone('triangle', 2500 * v, 2100 * v, 0.1, 0.05);
  }

  bunker() {
    if (!this.ok('bunker', 0.05)) return;
    this.noise(0.06, 0.08, 'highpass', 2500 * vary(0.2));
  }

  dive() {
    if (!this.ok('dive', 0.3)) return;
    this.tone('sine', 1500 * vary(), 260, 0.7, 0.06);
  }

  playerDie() {
    if (!this.ok('playerDie')) return;
    this.noise(1.0, 0.55, 'lowpass', 3200, 140);
    this.tone('sawtooth', 320, 38, 0.9, 0.22, { filter: 1200 });
  }

  shieldPop() {
    if (!this.ok('shieldPop')) return;
    this.tone('sine', 700, 1900, 0.2, 0.18);
    this.noise(0.25, 0.15, 'highpass', 3000);
  }

  powerup() {
    if (!this.ok('powerup')) return;
    this.arp([660, 880, 1320, 1760].map(f => f * vary(0.01)), 0.055, 'square', 0.05);
  }

  extraLife() {
    if (!this.ok('extraLife')) return;
    this.arp([988, 1319, 1568, 1976], 0.08, 'triangle', 0.12, 0.2);
  }

  waveClear() {
    if (!this.ok('waveClear')) return;
    this.arp([523, 659, 784, 1047], 0.08, 'square', 0.045, 0.16);
    this.tone('sine', 1047, 1047, 0.6, 0.08, { delay: 0.32 });
  }

  bossWarning() {
    if (!this.ok('bossWarning')) return;
    for (let i = 0; i < 4; i++) {
      this.tone('sawtooth', 440, 440, 0.22, 0.07, { delay: i * 0.5, filter: 1600 });
      this.tone('sawtooth', 330, 330, 0.22, 0.07, { delay: i * 0.5 + 0.25, filter: 1600 });
    }
  }

  bossHit() {
    if (!this.ok('bossHit', 0.07)) return;
    this.tone('square', 220 * vary(0.1), 110, 0.06, 0.05, { filter: 1500 });
  }

  bossRage() {
    if (!this.ok('bossRage')) return;
    this.tone('sawtooth', 140, 50, 0.8, 0.25, { filter: 900 });
    this.noise(0.8, 0.3, 'lowpass', 1200, 100);
  }

  explosion(big) {
    if (!this.ok(big ? 'boom' : 'blast', big ? 0 : 0.08)) return;
    if (big) {
      this.noise(2.2, 0.8, 'lowpass', 4000, 60);
      this.tone('sine', 90, 28, 1.8, 0.55);
    } else {
      this.noise(0.4, 0.4, 'lowpass', 2600 * vary(0.2), 150);
      this.tone('triangle', 160 * vary(0.2), 40, 0.3, 0.2);
    }
  }

  beamWarn() {
    if (!this.ok('beamWarn', 0.2)) return;
    for (let i = 0; i < 3; i++) this.tone('triangle', 880, 880, 0.12, 0.06, { delay: i * 0.25 });
  }

  beam() {
    if (!this.ok('beam', 0.1)) return;
    this.noise(0.7, 0.35, 'bandpass', 900, 300, { q: 1.5 });
    this.tone('sawtooth', 95, 70, 0.7, 0.18, { filter: 800 });
  }

  victory() {
    if (!this.ok('victory')) return;
    this.arp([523, 659, 784, 1047, 1319, 1568], 0.11, 'square', 0.06, 0.18);
    for (const f of [523, 659, 784, 1047]) this.tone('sawtooth', f, f, 2.2, 0.05, { delay: 0.7, attack: 0.05, filter: 2500 });
  }

  click() {
    if (!this.ok('click', 0.05)) return;
    this.tone('square', 1800, 1200, 0.04, 0.04, { filter: 4000 });
  }

  // Laser: Dauerton, solange er feuert
  setLaser(on) {
    if (!this.ctx) return;
    if (on && !this.laser && this.settings.sfx && !this.paused) {
      const ctx = this.ctx, t = ctx.currentTime;
      const a = ctx.createOscillator(), b = ctx.createOscillator(), lfo = ctx.createOscillator();
      const f = ctx.createBiquadFilter(), g = ctx.createGain(), lg = ctx.createGain();
      a.type = 'sawtooth'; a.frequency.value = 110;
      b.type = 'square'; b.frequency.value = 221;
      lfo.frequency.value = 9;
      lg.gain.value = 500;
      f.type = 'lowpass'; f.frequency.value = 1400; f.Q.value = 6;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07, t + 0.05);
      lfo.connect(lg).connect(f.frequency);
      a.connect(f); b.connect(f);
      f.connect(g).connect(this.sfxBus);
      a.start(); b.start(); lfo.start();
      this.laser = { nodes: [a, b, lfo], g };
    } else if (!on && this.laser) {
      const { nodes, g } = this.laser;
      const t = this.ctx.currentTime;
      g.gain.setTargetAtTime(0.0001, t, 0.03);
      for (const n of nodes) n.stop(t + 0.15);
      this.laser = null;
    }
  }
}

// ---------- Musik ----------

// Platzhalter-Stücke: Akkorde je Takt (MIDI-Noten), Bass-Grundton, Tempo.
const PATTERNS = {
  waves: {
    bpm: 112,
    chords: [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]],
    bass: [45, 41, 48, 43],
    bassSteps: [0, 2, 3, 6, 8, 10, 11, 14],
    arp: [0, 1, 2, 3, 2, 1, 0, 1, 0, 1, 2, 3, 2, 3, 2, 1],
    hats: true,
  },
  boss: {
    bpm: 136,
    chords: [[62, 65, 69], [58, 62, 65], [55, 58, 62], [57, 61, 64]],
    bass: [38, 34, 43, 45],
    bassSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    arp: [0, 2, 1, 3, 0, 2, 1, 3, 0, 2, 1, 3, 3, 2, 1, 0],
    hats: true,
    tense: true,
  },
};

class SynthTrack {
  constructor(ctx, out, noiseBuf, pattern) {
    this.ctx = ctx;
    this.p = pattern;
    this.noiseBuf = noiseBuf;
    this.out = ctx.createGain();
    this.out.gain.value = 0.0001;
    this.out.connect(out);
    this.step = 0;
    this.next = ctx.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  schedule() {
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const stepDur = 60 / this.p.bpm / 4;
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.02;
    while (this.next < ctx.currentTime + 0.12) {
      this.playStep(this.step, this.next, stepDur);
      this.next += stepDur;
      this.step = (this.step + 1) % 64;
    }
  }

  playStep(step, t, sd) {
    const p = this.p;
    const bar = Math.floor(step / 16) % 4, s = step % 16;
    const chord = p.chords[bar];
    if (s % 4 === 0) this.kick(t);
    if (s === 4 || s === 12) this.snare(t);
    if (p.hats && s % 2 === 1) this.hat(t, s % 4 === 3 ? 0.05 : 0.03);
    if (p.bassSteps.includes(s)) {
      const oct = p.tense && s % 2 ? 12 : 0;
      this.synth('sawtooth', midi(p.bass[bar] + oct), t, sd * 1.6, 0.16, 520, 6);
    }
    const ai = p.arp[s];
    const note = ai === 3 ? chord[0] + 12 : chord[ai];
    this.synth('square', midi(note + 12), t, sd * 0.9, 0.035, 2600, 2);
    if (s === 0) for (const n of chord) this.pad(midi(n), t, sd * 16);
  }

  env(g, t, vol, dur, attack = 0.005) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  synth(type, f, t, dur, vol, cutoff, q) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    fl.type = 'lowpass';
    fl.Q.value = q;
    fl.frequency.setValueAtTime(cutoff * 2.2, t);
    fl.frequency.exponentialRampToValueAtTime(cutoff * 0.6, t + dur);
    this.env(g, t, vol, dur);
    o.connect(fl).connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  pad(f, t, dur) {
    const ctx = this.ctx;
    const fl = ctx.createBiquadFilter(), g = ctx.createGain();
    fl.type = 'lowpass';
    fl.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.025, t + 0.4);
    g.gain.setValueAtTime(0.025, t + dur - 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    fl.connect(g).connect(this.out);
    for (const d of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = d;
      o.connect(fl);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  kick(t) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    this.env(g, t, 0.55, 0.28);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + 0.3);
  }

  noiseHit(t, dur, vol, type, freq) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noiseBuf;
    f.type = type;
    f.frequency.value = freq;
    this.env(g, t, vol, dur, 0.002);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  snare(t) {
    this.noiseHit(t, 0.18, 0.22, 'bandpass', 1900);
    const ctx = this.ctx;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    this.env(g, t, 0.12, 0.1);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + 0.12);
  }

  hat(t, vol) {
    this.noiseHit(t, 0.04, vol, 'highpass', 7500);
  }

  fade(level, time = 0.8) {
    this.out.gain.setTargetAtTime(Math.max(0.0001, level), this.ctx.currentTime, time / 3);
  }

  stop() {
    this.fade(0.0001, 0.6);
    setTimeout(() => { clearInterval(this.timer); this.out.disconnect(); }, 900);
  }
}

// Musik aus Dateien (Loops des Users, für das Web aufbereitet)
class FileTrack {
  constructor(ctx, out, data, startAt) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0.0001;
    this.out.connect(out);
    this.src = ctx.createBufferSource();
    this.src.buffer = data.buffer;
    this.src.loop = true;
    this.src.loopStart = data.loopStart;
    this.src.loopEnd = data.loopEnd;
    this.src.connect(this.out);
    this.src.start(0, startAt);
  }

  fade(level, time = 0.8) {
    this.out.gain.setTargetAtTime(Math.max(0.0001, level), this.ctx.currentTime, time / 3);
  }

  stop() {
    this.fade(0.0001, 0.6);
    const t = this.ctx.currentTime;
    this.src.stop(t + 1);
    setTimeout(() => this.out.disconnect(), 1200);
  }
}

class Music {
  constructor(ctx, out, noiseBuf) {
    this.ctx = ctx;
    this.out = out;
    this.noiseBuf = noiseBuf;
    this.files = {};
    this.played = new Set(); // Intro nur beim ersten Mal
    this.current = null; // { name, level, track, fromFile }
  }

  async loadManifest() {
    try {
      const res = await fetch('audio/music.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const manifest = await res.json();
      for (const [name, def] of Object.entries(manifest)) if (def?.src) this.loadFile(name, def);
    } catch { /* kein Manifest: Platzhalter bleibt */ }
  }

  async loadFile(name, def) {
    try {
      const res = await fetch(`audio/${def.src}`);
      if (!res.ok) return;
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
      // Manche Browser lassen beim Dekodieren den AAC-Vorlauf (Stille) vorne stehen.
      // Die echte Länge steht im Manifest; ein kleiner Überschuss verschiebt alle Punkte.
      const want = def.duration || def.seconds || buffer.duration;
      const extra = buffer.duration - want;
      const shift = extra > 0.001 && extra < 0.2 ? Math.min(extra, 2112 / buffer.sampleRate) : 0;
      const loopStart = (def.loopStart ?? 0) + shift;
      const loopEnd = Math.min(buffer.duration, (def.loopEnd ?? want) + shift);
      const startAt = (def.startAt ?? def.loopStart ?? 0) + shift;
      this.files[name] = { buffer, loopStart, loopEnd, startAt };
      // läuft gerade der Platzhalter für dieses Stück, auf die Datei wechseln
      if (this.current?.name === name && !this.current.fromFile) {
        const level = this.current.level;
        this.current.track.stop();
        this.current = null;
        this.play(name, level);
      }
    } catch { /* Datei fehlt oder ist kaputt: Platzhalter bleibt */ }
  }

  play(name, level = 1) {
    if (this.current?.name === name) {
      if (this.current.level !== level) { this.current.level = level; this.current.track.fade(level); }
      return;
    }
    this.current?.track.stop();
    const file = this.files[name];
    const track = file
      ? new FileTrack(this.ctx, this.out, file, this.played.has(name) ? file.loopStart : file.startAt)
      : new SynthTrack(this.ctx, this.out, this.noiseBuf, PATTERNS[name]);
    if (file) this.played.add(name);
    track.fade(level, 1.2);
    this.current = { name, level, track, fromFile: !!file };
  }

  stop() {
    this.current?.track.stop();
    this.current = null;
  }
}
