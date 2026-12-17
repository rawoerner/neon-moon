// Spiellogik: Formation, Schüsse, Deckungen, Leben, Wellen.
import {
  W, PLAYER_Y, BUNKER_Y, DEATH_LINE, COLS, ROWS, CELL_W, CELL_H, MODES,
  ROW_TYPES, POINTS, TYPE_COLORS, COLORS, EXTRA_LIFE_EVERY, MAX_LIVES,
  PLAYER_FIRE_COOLDOWN, PLAYER_SPEED, TOUCH_SENSITIVITY, BOSS_EVERY,
} from './config.js';

const ENEMY_HW = 15;   // halbe Trefferbreite eines Gegners
const ENEMY_HH = 12;
export const BUNKER_COLS = 12;
export const BUNKER_ROWS = 8;
export const BCELL = 6;
const BUNKER_W = BUNKER_COLS * BCELL;
const BUNKER_H = BUNKER_ROWS * BCELL;

function bunkerShape(c, r) {
  if (r === 0 && (c < 2 || c > 9)) return 0;
  if (r === 1 && (c < 1 || c > 10)) return 0;
  if (r >= 6 && c >= 4 && c <= 7) return 0;
  if (r === 5 && c >= 5 && c <= 6) return 0;
  return 1;
}

export class Game {
  constructor(modeId, fx) {
    this.mode = MODES[modeId];
    this.fx = fx;
    this.score = 0;
    this.lives = this.mode.lives;
    this.nextLife = EXTRA_LIFE_EVERY;
    this.continues = 0;
    this.player = { x: W / 2, alive: true, invuln: 0, cooldown: 0, tilt: 0 };
    this.pBullets = [];
    this.eBullets = [];
    this.over = false;
    this.time = 0;
    this.startWave(1);
  }

  // ---------- Wellen ----------

  startWave(n) {
    this.wave = n;
    const targetY = 150 + Math.min(n - 1, 6) * 12;
    this.enemies = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        this.enemies.push({ col: c, row: r, type: ROW_TYPES[r], alive: true, x: 0, y: 0 });
      }
    }
    this.total = this.enemies.length;
    this.form = { ox: (W - (COLS - 1) * CELL_W) / 2, oy: targetY - 340, targetY, dir: 1, drop: 0 };
    this.animT = 0;
    this.frame = 0;
    this.pBullets.length = 0;
    this.eBullets.length = 0;
    this.buildBunkers();
    this.fireTimer = 1.4;
    this.phase = 'intro';
    this.phaseT = 1.7;
    this.banner = { text: `WAVE ${n}`, sub: this.continues && n % BOSS_EVERY === 1 ? 'CONTINUE' : '', t: 0, dur: 1.9 };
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

  checkpointWave() {
    return Math.floor((this.wave - 1) / BOSS_EVERY) * BOSS_EVERY + 1;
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

    switch (this.phase) {
      case 'intro':
        this.form.oy += (this.form.targetY - this.form.oy) * Math.min(1, dt * 3.4);
        this.layout();
        this.phaseT -= dt;
        if (this.phaseT <= 0) { this.form.oy = this.form.targetY; this.layout(); this.phase = 'play'; }
        break;
      case 'play':
        this.updateFormation(dt);
        this.updateEnemyFire(dt);
        break;
      case 'dying':
        this.updateFormation(dt);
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
    }
    this.collide();
  }

  updatePlayer(dt, input) {
    const p = this.player;
    const drag = input.takeDrag() * TOUCH_SENSITIVITY;
    if (!p.alive || this.phase === 'over') return;
    const keyDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dx = drag + keyDir * PLAYER_SPEED * dt;
    p.x = Math.max(24, Math.min(W - 24, p.x + dx));
    const targetTilt = Math.max(-1, Math.min(1, dx / (PLAYER_SPEED * dt || 1)));
    p.tilt += (targetTilt - p.tilt) * Math.min(1, dt * 12);
    p.invuln = Math.max(0, p.invuln - dt);
    p.cooldown -= dt;
    if (input.fire && p.cooldown <= 0) {
      this.pBullets.push({ x: p.x, y: PLAYER_Y - 18, vy: -640 });
      p.cooldown = PLAYER_FIRE_COOLDOWN;
      this.fx.burst(p.x, PLAYER_Y - 20, COLORS.cyan, 4, 90, 0.15, 2);
    }
  }

  updateBullets(dt) {
    for (const b of this.pBullets) b.y += b.vy * dt;
    for (const b of this.eBullets) { b.y += b.vy * dt; b.t += dt; }
    this.pBullets = this.pBullets.filter(b => b.y > -20 && !b.dead);
    this.eBullets = this.eBullets.filter(b => b.y < 980 && !b.dead);
  }

  updateFormation(dt) {
    const alive = this.enemies.filter(e => e.alive);
    if (!alive.length) return;
    const f = this.form;
    const frac = 1 - alive.length / this.total;
    const base = Math.min(72, 26 + (this.wave - 1) * 5);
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

  updateEnemyFire(dt) {
    this.fireTimer -= dt;
    if (this.fireTimer > 0) return;
    const interval = Math.max(0.42, 1.25 - (this.wave - 1) * 0.07) / this.mode.fireRate;
    this.fireTimer = interval * (0.6 + Math.random() * 0.8);
    if (this.eBullets.length >= 3 + Math.floor(this.wave / 3)) return;

    const bottoms = new Map();
    for (const e of this.enemies) {
      if (!e.alive) continue;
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
    const sp = Math.min(420, 230 + this.wave * 8) * this.mode.shotSpeed;
    this.eBullets.push({ x: s.x, y: s.y + 12, vy: sp, t: 0 });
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
          this.killEnemy(e);
          break;
        }
      }
      if (!b.dead && (this.hitBunker(b.x, b.y) || this.hitBunker(b.x, b.y + 6))) b.dead = true;
    }

    for (const b of this.eBullets) {
      if (b.dead) continue;
      if (this.hitBunker(b.x, b.y + 8) || this.hitBunker(b.x, b.y + 2)) { b.dead = true; continue; }
      if (p.alive && p.invuln <= 0 && this.phase !== 'over' &&
          Math.abs(b.x - p.x) < 15 && b.y + 8 > PLAYER_Y - 12 && b.y - 8 < PLAYER_Y + 10) {
        b.dead = true;
        this.playerHit();
      }
    }
  }

  killEnemy(e) {
    e.alive = false;
    const color = TYPE_COLORS[e.type];
    this.addScore(POINTS[e.type]);
    this.fx.burst(e.x, e.y, color, 22, 230, 0.7, 3);
    this.fx.burst(e.x, e.y, COLORS.white, 6, 120, 0.3, 2);
    this.fx.ring(e.x, e.y, color);
    this.fx.shake(0.12);

    if (this.enemies.every(x => !x.alive) && ['play', 'intro', 'dying'].includes(this.phase)) {
      const bonus = 100 * this.wave;
      this.addScore(bonus);
      this.eBullets.length = 0;
      this.phase = 'cleared';
      this.phaseT = 1.6;
      this.banner = { text: 'WAVE CLEAR', sub: `+${bonus}`, t: 0, dur: 1.5 };
    }
  }

  addScore(n) {
    this.score += n;
    while (this.score >= this.nextLife) {
      this.nextLife += EXTRA_LIFE_EVERY;
      if (this.lives < MAX_LIVES) {
        this.lives++;
        this.fx.text(this.player.x, PLAYER_Y - 40, '1UP', COLORS.teal, 1.4);
      }
    }
  }

  playerHit() {
    const p = this.player;
    p.alive = false;
    this.lives--;
    this.fx.burst(p.x, PLAYER_Y, COLORS.cyan, 40, 320, 1.1, 4);
    this.fx.burst(p.x, PLAYER_Y, COLORS.white, 14, 200, 0.5, 3);
    this.fx.ring(p.x, PLAYER_Y, COLORS.cyan, 70, 0.5);
    this.fx.shake(0.7);
    this.fx.flash = 1;
    if (this.lives <= 0) {
      this.phase = 'over';
      this.phaseT = 2.2;
      this.banner = { text: 'GAME OVER', sub: '', t: 0, dur: 2.2 };
    } else {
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
    this.phase = 'play';
  }

  invasion() {
    if (this.phase === 'over') return;
    const p = this.player;
    if (p.alive) {
      this.fx.burst(p.x, PLAYER_Y, COLORS.cyan, 40, 320, 1.1, 4);
      p.alive = false;
    }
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
