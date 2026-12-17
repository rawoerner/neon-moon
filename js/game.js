// Spiellogik: Formation, Gegnertypen, Schüsse, Deckungen, Power-ups, Bosse, Leben, Wellen.
import {
  W, H, PLAYER_Y, BUNKER_Y, DEATH_LINE, COLS, ROWS, CELL_W, CELL_H, MODES,
  ROW_TYPES, POINTS, MINION_POINTS, TYPE_COLORS, COLORS, EXTRA_LIFE_EVERY, MAX_LIVES,
  PLAYER_FIRE_COOLDOWN, PLAYER_SPEED, TOUCH_SENSITIVITY, BOSS_EVERY,
  T_PANZER, T_DIVER, T_ROCK, POWERUPS, DROP_CHANCE,
} from './config.js';
import { createBoss, Moon, FINAL_WAVE } from './bosses.js';

const ENEMY_HW = 15;   // halbe Trefferbreite eines Gegners
const ENEMY_HH = 12;
export const BUNKER_COLS = 12;
export const BUNKER_ROWS = 8;
export const BCELL = 6;
const BUNKER_W = BUNKER_COLS * BCELL;
const BUNKER_H = BUNKER_ROWS * BCELL;
const LASER_TICK = 0.09;

function bunkerShape(c, r) {
  if (r === 0 && (c < 2 || c > 9)) return 0;
  if (r === 1 && (c < 1 || c > 10)) return 0;
  if (r >= 6 && c >= 4 && c <= 7) return 0;
  if (r === 5 && c >= 5 && c <= 6) return 0;
  return 1;
}

export function isBossWave(n) {
  return n % BOSS_EVERY === 0 && n <= FINAL_WAVE;
}

// Welche Gegner sitzen in Welle n an Platz (Reihe r, Spalte c)?
// Panzer ab Welle 2 in Reihe 1 (später auch Reihe 2), Taucher ab Welle 3 in der oberen Reihe.
function enemyTypeAt(n, r, c) {
  if (r === 0 && n >= 3) {
    const every = n >= 12 ? 2 : n >= 7 ? 3 : 4;
    if ((c + n) % every === 0) return T_DIVER;
  }
  if ((r === 1 || (r === 2 && n >= 11)) && n >= 2) {
    const every = n >= 8 ? 2 : n >= 4 ? 3 : 4;
    if ((c + r + n) % every === 0) return T_PANZER;
  }
  return ROW_TYPES[r];
}

export class Game {
  constructor(modeId, fx, sound = null) {
    this.mode = MODES[modeId];
    this.fx = fx;
    this.sound = sound;
    this.loop = 1;
    this.moonGone = false;
    this.victory = false;
    this.score = 0;
    this.lives = this.mode.lives;
    this.nextLife = EXTRA_LIFE_EVERY;
    this.continues = 0;
    this.player = { x: W / 2, alive: true, invuln: 0, cooldown: 0, tilt: 0, triple: 0, laser: 0, laserTick: 0, shield: false, firing: false };
    this.pBullets = [];
    this.eBullets = [];
    this.powerups = [];
    this.blasts = [];
    this.boss = null;
    this.over = false;
    this.time = 0;
    this.startWave(1);
  }

  sfx(name, ...args) {
    this.sound?.[name]?.(...args);
  }

  // Schwierigkeitsstufe: in Loop 2 zählt jede Welle wie zehn Wellen weiter
  get lvl() { return this.wave + (this.loop - 1) * 10; }
  get mult() { return 1 + (this.loop - 1) * 0.5; }
  get bossHpMult() { return 1 + (this.loop - 1) * 0.3; }

  // Hintergrund: Mond normal, rot (ab Loop 2) oder weg (er kämpft selbst / ist besiegt)
  get skyVariant() {
    if (this.moonGone || this.boss instanceof Moon) return 'none';
    return this.loop > 1 ? 'blood' : 'normal';
  }

  shotSpeed(base) {
    return base * this.mode.shotSpeed * (1 + (this.loop - 1) * 0.12);
  }

  // ---------- Wellen ----------

  startWave(n) {
    this.wave = n;
    this.enemies = [];
    this.boss = null;
    const targetY = 150 + Math.min(this.lvl - 1, 6) * 12;
    this.form = { ox: (W - (COLS - 1) * CELL_W) / 2, oy: targetY - 340, targetY, dir: 1, drop: 0 };

    if (isBossWave(n)) {
      this.boss = createBoss(n, this);
      this.banner = { text: 'WARNING', sub: `BOSS: ${this.boss.name}`, t: 0, dur: 2.4, warn: true };
      this.phaseT = this.boss instanceof Moon ? 3.2 : 2.4;
      this.sfx('bossWarning');
    } else {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const type = enemyTypeAt(this.lvl, r, c);
          this.enemies.push({ col: c, row: r, type, hp: type === T_PANZER ? 2 : 1, alive: true, state: 'form', x: 0, y: 0, hit: 0 });
        }
      }
      const sub = n === 1 && this.loop > 1 ? `LOOP ${this.loop} · ×${this.mult.toLocaleString('de-DE')}`
        : this.continues && n === this.checkpointWave() ? 'CONTINUE' : '';
      this.banner = { text: `WAVE ${n}`, sub, t: 0, dur: 1.9 };
      this.phaseT = 1.7;
    }
    this.total = this.enemies.length;
    this.animT = 0;
    this.frame = 0;
    this.pBullets.length = 0;
    this.eBullets.length = 0;
    this.powerups.length = 0;
    this.buildBunkers();
    this.fireTimer = 1.4;
    this.diveTimer = 3;
    this.phase = 'intro';
    const p = this.player;
    if (!p.alive) { p.alive = true; p.x = W / 2; p.invuln = 2; }
    this.layout();
  }

  buildBunkers() {
    this.bunkers = [1, 2, 3, 4].map(i => {
      const cells = new Uint8Array(BUNKER_COLS * BUNKER_ROWS);
      for (let r = 0; r < BUNKER_ROWS; r++) {
        for (let c = 0; c < BUNKER_COLS; c++) cells[r * BUNKER_COLS + c] = bunkerShape(c, r);
      }
      return { x: Math.round((W * i) / 5 - BUNKER_W / 2), y: BUNKER_Y, cells, dirty: true, cache: null };
    });
  }

  // Weiterspielen: direkt beim Boss, wenn man dort verloren hat, sonst ab Abschnittsbeginn (1, 6, 11, 16)
  checkpointWave() {
    if (isBossWave(this.wave)) return this.wave;
    return Math.floor((this.wave - 1) / BOSS_EVERY) * BOSS_EVERY + 1;
  }

  // Nach dem Sieg über den Mond: alles von vorn, schneller und mit Punkte-Multiplikator
  startLoop() {
    this.loop++;
    this.moonGone = false;
    this.victory = false;
    if (this.lives < MAX_LIVES) this.lives++;
    this.player.alive = false;
    this.startWave(1);
  }

  continueGame() {
    this.continues++;
    this.lives = this.mode.lives;
    this.over = false;
    this.player.alive = false;
    this.startWave(this.checkpointWave());
  }

  layout() {
    for (const e of this.enemies) {
      if (e.state !== 'form') continue;
      e.x = this.form.ox + e.col * CELL_W;
      e.y = this.form.oy + e.row * CELL_H;
    }
  }

  // ---------- Hauptschleife ----------

  update(dt, input) {
    this.time += dt;
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    this.updatePlayer(dt, input);
    this.updateBullets(dt);
    this.updatePowerups(dt);
    this.updateBlasts(dt);
    for (const e of this.enemies) if (e.hit > 0) e.hit -= dt;

    const active = this.phase === 'play';
    if (this.boss && !this.boss.dead) this.boss.update(dt, active);

    switch (this.phase) {
      case 'intro':
        this.form.oy += (this.form.targetY - this.form.oy) * Math.min(1, dt * 3.4);
        this.layout();
        this.phaseT -= dt;
        if (this.phaseT <= 0) { this.form.oy = this.form.targetY; this.layout(); this.phase = 'play'; }
        break;
      case 'play':
        this.updateFormation(dt);
        this.updateDivers(dt, true);
        this.updateMinions(dt, true);
        this.updateEnemyFire(dt);
        break;
      case 'dying':
        this.updateFormation(dt);
        this.updateDivers(dt, false);
        this.updateMinions(dt, false);
        this.phaseT -= dt;
        if (this.phaseT <= 0) this.respawn();
        break;
      case 'cleared':
        this.phaseT -= dt;
        if (this.phaseT <= 0) this.startWave(this.wave + 1);
        break;
      case 'over':
        this.phaseT -= dt;
        if (this.phaseT <= 0) this.over = true;
        break;
      case 'victory':
        this.updateMinions(dt, false);
        this.phaseT -= dt;
        if (this.phaseT <= 0) this.victory = true;
        break;
    }
    this.collide();
  }

  updatePlayer(dt, input) {
    const p = this.player;
    const drag = input.takeDrag() * TOUCH_SENSITIVITY;
    p.firing = false;
    if (!p.alive || this.phase === 'over') return;
    const keyDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dx = drag + keyDir * PLAYER_SPEED * dt;
    p.x = Math.max(24, Math.min(W - 24, p.x + dx));
    const targetTilt = Math.max(-1, Math.min(1, dx / (PLAYER_SPEED * dt || 1)));
    p.tilt += (targetTilt - p.tilt) * Math.min(1, dt * 12);
    p.invuln = Math.max(0, p.invuln - dt);
    p.triple = Math.max(0, p.triple - dt);
    p.laser = Math.max(0, p.laser - dt);
    p.cooldown -= dt;
    p.laserTick -= dt;

    if (!input.fire) return;
    if (p.laser > 0) {
      p.firing = true;
      if (p.laserTick <= 0) { p.laserTick = LASER_TICK; this.laserStrike(p.x); }
      return;
    }
    if (p.cooldown <= 0) {
      const y = PLAYER_Y - 18;
      this.pBullets.push({ x: p.x, y, vx: 0, vy: -640 });
      this.sfx('shoot', p.triple > 0);
      if (p.triple > 0) {
        this.pBullets.push({ x: p.x - 6, y: y + 4, vx: -150, vy: -620 });
        this.pBullets.push({ x: p.x + 6, y: y + 4, vx: 150, vy: -620 });
      }
      p.cooldown = PLAYER_FIRE_COOLDOWN;
      this.fx.burst(p.x, PLAYER_Y - 20, COLORS.cyan, 4, 90, 0.15, 2);
    }
  }

  // Laser: trifft alles in der Spalte über dem Schiff, auch mehrere Gegner hintereinander
  laserStrike(x) {
    for (const e of this.enemies) {
      if (e.alive && Math.abs(e.x - x) < ENEMY_HW + 5 && e.y < PLAYER_Y - 10) this.damageEnemy(e, 1);
    }
    for (const b of this.eBullets) if (Math.abs(b.x - x) < 9) b.dead = true;
    // Bosse nimmt der Laser nur jeden dritten Takt mit, sonst wäre er stärker als ein ganzer Kampf
    this.laserCount = (this.laserCount || 0) + 1;
    if (this.boss && !this.boss.dead && this.laserCount % 3 === 0) {
      for (let y = PLAYER_Y - 24; y > 0; y -= 6) if (this.boss.hitAt(x, y)) break;
    }
    if (Math.random() < 0.5) this.fx.burst(x + (Math.random() - 0.5) * 8, Math.random() * PLAYER_Y, COLORS.yellow, 2, 80, 0.25, 2);
  }

  updateBullets(dt) {
    for (const b of this.pBullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
    for (const b of this.eBullets) { b.x += (b.vx || 0) * dt; b.y += b.vy * dt; b.t += dt; }
    this.pBullets = this.pBullets.filter(b => b.y > -20 && b.x > -20 && b.x < W + 20 && !b.dead);
    this.eBullets = this.eBullets.filter(b => b.y < H + 20 && b.y > -40 && b.x > -20 && b.x < W + 20 && !b.dead);
  }

  updateFormation(dt) {
    const alive = this.enemies.filter(e => e.alive && e.state === 'form');
    if (!alive.length) return;
    const f = this.form;
    const frac = 1 - this.enemies.filter(e => e.alive).length / this.total;
    const base = Math.min(80, 26 + (this.lvl - 1) * 5);
    const speed = base * (1 + 2.4 * Math.pow(frac, 1.6)) + (alive.length === 1 ? 70 : 0);
    f.ox += f.dir * speed * dt;

    let minX = Infinity, maxX = -Infinity;
    for (const e of alive) {
      const x = f.ox + e.col * CELL_W;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
    const margin = 24;
    if (f.dir > 0 && maxX > W - margin) { f.ox -= maxX - (W - margin); f.dir = -1; f.drop += 18; }
    else if (f.dir < 0 && minX < margin) { f.ox += margin - minX; f.dir = 1; f.drop += 18; }
    if (f.drop > 0) {
      const d = Math.min(f.drop, 90 * dt);
      f.oy += d;
      f.drop -= d;
    }

    this.animT += dt;
    if (this.animT > Math.max(0.12, 0.55 * (30 / speed))) { this.animT = 0; this.frame ^= 1; }
    this.layout();

    for (const e of alive) {
      if (e.y + ENEMY_HH >= DEATH_LINE) { this.invasion(); return; }
      if (e.y + ENEMY_HH > BUNKER_Y) this.carveBunkers(e.x - ENEMY_HW, e.y - ENEMY_HH, e.x + ENEMY_HW, e.y + ENEMY_HH);
    }
  }

  // Taucher lösen sich aus der Formation, stürzen in Schlangenlinien auf das Schiff
  // zu, schießen einmal und kehren von oben auf ihren Platz zurück.
  updateDivers(dt, canStart) {
    const p = this.player;
    if (canStart && !this.boss) {
      this.diveTimer -= dt;
      const diving = this.enemies.filter(e => e.alive && e.state !== 'form').length;
      if (this.diveTimer <= 0) {
        this.diveTimer = Math.max(1.2, 4.2 - this.lvl * 0.15) * (0.7 + Math.random() * 0.6) / this.mode.fireRate;
        const ready = this.enemies.filter(e => e.alive && e.type === T_DIVER && e.state === 'form');
        if (ready.length && diving < 1 + Math.floor(this.lvl / 6) && p.alive) {
          const e = ready[Math.floor(Math.random() * ready.length)];
          e.state = 'dive';
          e.t = 0;
          e.targetX = p.x;
          e.shot = false;
          this.fx.ring(e.x, e.y, TYPE_COLORS[T_DIVER], 26, 0.3);
          this.sfx('dive');
        }
      }
    }
    for (const e of this.enemies) {
      if (!e.alive || e.minion) continue;
      if (e.state === 'dive') {
        e.t += dt;
        e.y += (230 + this.lvl * 6) * this.mode.shotSpeed * dt;
        const goal = e.targetX + Math.sin(e.t * 4) * 55;
        e.x += (goal - e.x) * Math.min(1, dt * 1.8);
        if (!e.shot && e.y > 430) {
          e.shot = true;
          const a = Math.atan2(p.x - e.x, Math.max(60, PLAYER_Y - e.y));
          const s = this.shotSpeed(260);
          this.eBullets.push({ x: e.x, y: e.y + 12, vx: Math.sin(a) * s, vy: Math.cos(a) * s, t: 0 });
        }
        if (e.y + ENEMY_HH > BUNKER_Y) this.carveBunkers(e.x - ENEMY_HW, e.y - ENEMY_HH, e.x + ENEMY_HW, e.y + ENEMY_HH);
        if (e.y > H + 30) { e.state = 'return'; e.y = -30; }
      } else if (e.state === 'return') {
        const tx = this.form.ox + e.col * CELL_W, ty = this.form.oy + e.row * CELL_H;
        const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
        const step = 260 * dt;
        if (d <= step) { e.state = 'form'; e.x = tx; e.y = ty; }
        else { e.x += (dx / d) * step; e.y += (dy / d) * step; }
      }
    }
  }

  spawnMinion(x, y) {
    this.enemies.push({ type: 1, hp: 1, alive: true, state: 'minion', minion: true, x, y, baseX: x, t: Math.random() * 3, fireT: 1 + Math.random() * 2, hit: 0 });
    this.fx.ring(x, y, TYPE_COLORS[1], 24, 0.3);
  }

  // Gesteinsbrocken, die der Mond abwirft: zwei Treffer, fallen gerade herunter
  spawnRock(x, y) {
    this.enemies.push({
      type: T_ROCK, hp: 2, alive: true, state: 'minion', minion: true, rock: true,
      x, y, vx: (Math.random() - 0.5) * 50, vy: this.shotSpeed(95 + Math.random() * 50),
      rot: Math.random() * 6, spin: (Math.random() - 0.5) * 3, hit: 0,
    });
  }

  updateMinions(dt, canShoot) {
    const p = this.player;
    for (const e of this.enemies) {
      if (!e.alive || !e.minion) continue;
      if (e.rock) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.rot += e.spin * dt;
        if (e.y + ENEMY_HH > BUNKER_Y) this.carveBunkers(e.x - ENEMY_HW, e.y - ENEMY_HH, e.x + ENEMY_HW, e.y + ENEMY_HH);
        if (e.y > H + 20) e.alive = false;
        continue;
      }
      e.t += dt;
      e.y += 55 * dt;
      e.x = Math.max(20, Math.min(W - 20, e.baseX + Math.sin(e.t * 1.8) * 60));
      e.fireT -= dt;
      if (canShoot && e.fireT <= 0 && e.y < 600) {
        e.fireT = (2.4 + Math.random() * 1.5) / this.mode.fireRate;
        this.eBullets.push({ x: e.x, y: e.y + 12, vx: 0, vy: this.shotSpeed(220), t: 0 });
        this.sfx('enemyShoot');
      }
      if (e.y + ENEMY_HH > BUNKER_Y) this.carveBunkers(e.x - ENEMY_HW, e.y - ENEMY_HH, e.x + ENEMY_HW, e.y + ENEMY_HH);
      if (e.y > H + 20) e.alive = false;
    }
    if (this.enemies.length > 30) this.enemies = this.enemies.filter(e => e.alive || !e.minion);
  }

  updateEnemyFire(dt) {
    if (this.boss) return;
    this.fireTimer -= dt;
    if (this.fireTimer > 0) return;
    const interval = Math.max(0.38, 1.25 - (this.lvl - 1) * 0.07) / this.mode.fireRate;
    this.fireTimer = interval * (0.6 + Math.random() * 0.8);
    if (this.eBullets.length >= 3 + Math.floor(this.lvl / 3)) return;

    const bottoms = new Map();
    for (const e of this.enemies) {
      if (!e.alive || e.state !== 'form') continue;
      const cur = bottoms.get(e.col);
      if (!cur || e.row > cur.row) bottoms.set(e.col, e);
    }
    const list = [...bottoms.values()];
    if (!list.length) return;
    let s;
    if (Math.random() < 0.4 && this.player.alive) {
      s = list.reduce((a, b) => (Math.abs(b.x - this.player.x) < Math.abs(a.x - this.player.x) ? b : a));
    } else {
      s = list[Math.floor(Math.random() * list.length)];
    }
    const sp = Math.min(420, 230 + this.lvl * 8);
    this.eBullets.push({ x: s.x, y: s.y + 12, vx: 0, vy: this.shotSpeed(sp), t: 0 });
    this.sfx('enemyShoot');
  }

  // ---------- Power-ups ----------

  maybeDrop(x, y) {
    if (this.powerups.length >= 2) return;
    if (Math.random() >= DROP_CHANCE[this.mode.id]) return;
    this.dropPowerup(x, y);
  }

  dropPowerup(x, y) {
    const p = this.player;
    // Nicht ständig dasselbe: aktive Power-ups seltener anbieten
    const pool = [
      ['triple', p.triple > 3 ? 1 : 4],
      ['shield', p.shield ? 0.5 : 3],
      ['laser', p.laser > 0 ? 1 : 3],
    ];
    let r = Math.random() * pool.reduce((s, [, w]) => s + w, 0);
    let kind = pool[0][0];
    for (const [k, w] of pool) { if ((r -= w) <= 0) { kind = k; break; } }
    this.powerups.push({ x: Math.max(20, Math.min(W - 20, x)), y, kind, t: 0 });
  }

  updatePowerups(dt) {
    const p = this.player;
    for (const u of this.powerups) {
      u.t += dt;
      u.y += 105 * dt;
      if (p.alive && this.phase !== 'over' && Math.abs(u.x - p.x) < 26 && Math.abs(u.y - PLAYER_Y) < 24) {
        u.taken = true;
        this.applyPowerup(u.kind);
      }
    }
    this.powerups = this.powerups.filter(u => !u.taken && u.y < H + 20);
  }

  applyPowerup(kind) {
    const p = this.player;
    const def = POWERUPS[kind];
    if (kind === 'triple') p.triple = def.duration;
    if (kind === 'laser') p.laser = def.duration;
    if (kind === 'shield') p.shield = true;
    this.addScore(100);
    this.sfx('powerup');
    this.fx.text(p.x, PLAYER_Y - 44, def.label, def.color, 1.3);
    this.fx.ring(p.x, PLAYER_Y, def.color, 46, 0.4);
  }

  // ---------- Treffer ----------

  collide() {
    const p = this.player;
    for (const b of this.pBullets) {
      if (b.dead) continue;
      for (const eb of this.eBullets) {
        if (!eb.dead && Math.abs(eb.x - b.x) < 6 && Math.abs(eb.y - b.y) < 12) {
          b.dead = eb.dead = true;
          this.fx.burst(b.x, b.y, COLORS.white, 8, 120, 0.3, 2);
          break;
        }
      }
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.alive && Math.abs(b.x - e.x) < ENEMY_HW && Math.abs(b.y - e.y) < ENEMY_HH) {
          b.dead = true;
          this.damageEnemy(e, 1);
          break;
        }
      }
      if (b.dead) continue;
      if (this.boss && this.boss.hitAt(b.x, b.y)) {
        b.dead = true;
        this.fx.burst(b.x, b.y, COLORS.white, 3, 90, 0.2, 2);
        continue;
      }
      if (this.hitBunker(b.x, b.y) || this.hitBunker(b.x, b.y + 6)) b.dead = true;
    }

    const canHit = p.alive && p.invuln <= 0 && this.phase !== 'over';
    for (const b of this.eBullets) {
      if (b.dead) continue;
      if (this.hitBunker(b.x, b.y + 8) || this.hitBunker(b.x, b.y + 2)) { b.dead = true; continue; }
      if (canHit && Math.abs(b.x - p.x) < 15 && b.y + 8 > PLAYER_Y - 12 && b.y - 8 < PLAYER_Y + 10) {
        b.dead = true;
        this.playerHit();
        if (!p.alive) break;
      }
    }

    // Strahlen des Mondes
    if (this.boss instanceof Moon && p.alive && p.invuln <= 0 && this.phase !== 'over') {
      for (const b of this.boss.activeBeams()) {
        if (Math.abs(b.x - p.x) < 18) { this.playerHit(); break; }
      }
    }

    // Zusammenstoß mit herabstürzenden Gegnern
    if (p.alive && p.invuln <= 0 && this.phase !== 'over') {
      for (const e of this.enemies) {
        if (e.alive && e.state !== 'form' && Math.abs(e.x - p.x) < 24 && Math.abs(e.y - PLAYER_Y) < 20) {
          this.killEnemy(e);
          this.playerHit();
          break;
        }
      }
    }
  }

  damageEnemy(e, n) {
    e.hp -= n;
    if (e.hp > 0) {
      e.hit = 0.12;
      this.sfx('armor');
      this.fx.burst(e.x, e.y, COLORS.white, 6, 120, 0.25, 2);
      this.fx.burst(e.x, e.y, TYPE_COLORS[e.type], 6, 150, 0.35, 2);
      return;
    }
    this.killEnemy(e);
  }

  killEnemy(e) {
    if (!e.alive) return;
    e.alive = false;
    const color = TYPE_COLORS[e.type];
    let pts = e.rock ? POINTS[T_ROCK] : e.minion ? MINION_POINTS : POINTS[e.type];
    if (e.state === 'dive') pts *= 2;
    const got = this.addScore(pts);
    if (e.state === 'dive') this.fx.text(e.x, e.y - 18, String(got), color, 0.9);
    this.sfx('hit', e.type);
    this.fx.burst(e.x, e.y, color, 22, 230, 0.7, 3);
    this.fx.burst(e.x, e.y, COLORS.white, 6, 120, 0.3, 2);
    this.fx.ring(e.x, e.y, color);
    this.fx.shake(0.12);
    if (!e.minion || Math.random() < 0.5) this.maybeDrop(e.x, e.y);

    if (!this.boss && this.enemies.every(x => !x.alive) && ['play', 'intro', 'dying'].includes(this.phase)) {
      const bonus = this.addScore(100 * this.wave);
      this.eBullets.length = 0;
      this.phase = 'cleared';
      this.phaseT = 1.6;
      this.banner = { text: 'WAVE CLEAR', sub: `+${bonus}`, t: 0, dur: 1.5 };
      this.sfx('waveClear');
    }
  }

  bossDefeated(boss) {
    const final = boss instanceof Moon;
    const got = this.addScore(boss.points);
    this.eBullets.length = 0;
    for (const e of this.enemies) {
      if (e.alive) { e.alive = false; this.fx.burst(e.x, e.y, TYPE_COLORS[e.type], 12, 160, 0.5, 2); }
    }
    const n = final ? 30 : 14, spread = final ? 2.2 : 1.6;
    for (let i = 0; i < n; i++) {
      this.blasts.push({
        delay: i * (final ? 0.1 : 0.11),
        x: boss.x + (Math.random() - 0.5) * boss.hw * spread,
        y: boss.y + (Math.random() - 0.5) * boss.hh * spread,
        color: i % 3 ? boss.color : COLORS.white,
      });
    }
    const bigAt = final ? 3.2 : 1.6;
    this.blasts.push({ delay: bigAt, x: boss.x, y: boss.y, color: boss.color, big: true });
    if (!final) this.dropPowerup(boss.x, boss.y);
    if (['play', 'intro', 'dying'].includes(this.phase) || final) {
      // Wer gerade explodiert ist, ist beim Sieg wieder da
      if (final && !this.player.alive && this.lives > 0) { this.player.alive = true; this.player.invuln = 2; }
      this.phase = final ? 'victory' : 'cleared';
      this.phaseT = final ? 7 : 3.4;
    }
    if (final) {
      this.banner = { text: 'VICTORY', sub: `+${got}`, t: -bigAt - 0.3, dur: 3.2 };
    } else {
      this.banner = { text: 'BOSS DEFEATED', sub: `+${got}`, t: 0, dur: 2.6 };
    }
  }

  updateBlasts(dt) {
    if (!this.blasts.length) return;
    for (const b of this.blasts) {
      b.delay -= dt;
      if (b.delay > 0) continue;
      b.done = true;
      if (b.big) {
        this.fx.burst(b.x, b.y, b.color, 80, 420, 1.4, 4);
        this.fx.burst(b.x, b.y, COLORS.white, 30, 260, 0.8, 3);
        this.fx.ring(b.x, b.y, b.color, 200, 0.8);
        this.fx.shake(0.9);
        this.fx.flash = 1;
        if (this.boss) this.boss.gone = true;
        if (this.boss instanceof Moon) {
          this.moonGone = true;
          this.fx.burst(b.x, b.y, COLORS.cyan, 60, 520, 2, 3);
          this.sfx('victory');
        }
        this.sfx('explosion', true);
      } else {
        this.fx.burst(b.x, b.y, b.color, 18, 220, 0.6, 3);
        this.fx.ring(b.x, b.y, b.color, 40, 0.35);
        this.fx.shake(0.2);
        this.sfx('explosion', false);
      }
    }
    this.blasts = this.blasts.filter(b => !b.done);
  }

  // Gibt die tatsächlich gutgeschriebenen Punkte zurück (mit Loop-Multiplikator)
  addScore(n) {
    const got = Math.round(n * this.mult);
    this.score += got;
    while (this.score >= this.nextLife) {
      this.nextLife += EXTRA_LIFE_EVERY;
      if (this.lives < MAX_LIVES) {
        this.lives++;
        this.fx.text(this.player.x, PLAYER_Y - 70, '1UP', COLORS.teal, 1.4);
        this.sfx('extraLife');
      }
    }
    return got;
  }

  playerHit() {
    const p = this.player;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.2;
      this.fx.burst(p.x, PLAYER_Y, COLORS.teal, 26, 240, 0.6, 3);
      this.fx.ring(p.x, PLAYER_Y, COLORS.teal, 60, 0.45);
      this.fx.shake(0.3);
      this.sfx('shieldPop');
      return;
    }
    p.alive = false;
    p.triple = 0;
    p.laser = 0;
    this.lives--;
    this.fx.burst(p.x, PLAYER_Y, COLORS.cyan, 40, 320, 1.1, 4);
    this.fx.burst(p.x, PLAYER_Y, COLORS.white, 14, 200, 0.5, 3);
    this.fx.ring(p.x, PLAYER_Y, COLORS.cyan, 70, 0.5);
    this.fx.shake(0.7);
    this.fx.flash = 1;
    this.sfx('playerDie');
    if (this.lives <= 0) {
      this.phase = 'over';
      this.phaseT = 2.2;
      this.banner = { text: 'GAME OVER', sub: '', t: 0, dur: 2.2 };
    } else if (this.phase !== 'cleared' && this.phase !== 'victory') {
      this.phase = 'dying';
      this.phaseT = 1.5;
    }
  }

  respawn() {
    const p = this.player;
    p.alive = true;
    p.x = W / 2;
    p.invuln = 2.2;
    this.eBullets.length = 0;
    // Gegner, die gerade herabstürzen, kehren zurück
    for (const e of this.enemies) if (e.alive && e.state === 'dive') { e.state = 'return'; e.y = Math.min(e.y, -30); }
    this.phase = 'play';
  }

  invasion() {
    if (this.phase === 'over') return;
    const p = this.player;
    if (p.alive) {
      this.fx.burst(p.x, PLAYER_Y, COLORS.cyan, 40, 320, 1.1, 4);
      p.alive = false;
    }
    this.sfx('playerDie');
    this.lives = 0;
    this.fx.shake(1);
    this.fx.flash = 1;
    this.phase = 'over';
    this.phaseT = 2.4;
    this.banner = { text: 'INVASION', sub: 'GAME OVER', t: 0, dur: 2.4 };
  }

  // ---------- Deckungen ----------

  hitBunker(x, y) {
    for (const bk of this.bunkers) {
      if (x < bk.x || x >= bk.x + BUNKER_W || y < bk.y || y >= bk.y + BUNKER_H) continue;
      const cx = Math.floor((x - bk.x) / BCELL);
      const cy = Math.floor((y - bk.y) / BCELL);
      if (!bk.cells[cy * BUNKER_COLS + cx]) return false;
      this.erode(bk, cx, cy);
      return true;
    }
    return false;
  }

  erode(bk, cx, cy) {
    bk.cells[cy * BUNKER_COLS + cx] = 0;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= BUNKER_COLS || ny >= BUNKER_ROWS) continue;
        if (dx * dx + dy * dy <= 4 && Math.random() < 0.42) bk.cells[ny * BUNKER_COLS + nx] = 0;
      }
    }
    bk.dirty = true;
    this.fx.burst(bk.x + cx * BCELL + 3, bk.y + cy * BCELL + 3, COLORS.teal, 6, 110, 0.35, 2);
    this.sfx('bunker');
  }

  carveBunkers(x0, y0, x1, y1) {
    for (const bk of this.bunkers) {
      if (x1 < bk.x || x0 > bk.x + BUNKER_W || y1 < bk.y || y0 > bk.y + BUNKER_H) continue;
      const c0 = Math.max(0, Math.floor((x0 - bk.x) / BCELL));
      const c1 = Math.min(BUNKER_COLS - 1, Math.floor((x1 - bk.x) / BCELL));
      const r0 = Math.max(0, Math.floor((y0 - bk.y) / BCELL));
      const r1 = Math.min(BUNKER_ROWS - 1, Math.floor((y1 - bk.y) / BCELL));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          if (bk.cells[r * BUNKER_COLS + c]) { bk.cells[r * BUNKER_COLS + c] = 0; bk.dirty = true; }
        }
      }
    }
  }
}
