// Zwischenbosse in Welle 5, 10 und 15. Jeder Boss hat zwei Phasen:
// ab halber Energie wird er schneller und greift härter an.
import { W, PLAYER_Y, COLORS } from './config.js';

const TAU = Math.PI * 2;

class Boss {
  constructor(game, { name, hp, points, y, color, hw, hh }) {
    this.game = game;
    this.name = name;
    this.hp = this.maxHp = hp;
    this.points = points;
    this.color = color;
    this.hw = hw;
    this.hh = hh;
    this.x = W / 2;
    this.y = -140;
    this.targetY = y;
    this.t = 0;
    this.flash = 0;
    this.entering = true;
    this.dead = false;
    this.fireT = 1.6;
    this.attackNo = 0;
  }

  get enraged() { return this.hp <= this.maxHp / 2; }

  update(dt, canAttack) {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    if (this.entering) {
      this.y += (this.targetY - this.y) * Math.min(1, dt * 1.6);
      if (Math.abs(this.y - this.targetY) < 1.5) { this.entering = false; this.t = 0; }
      return;
    }
    this.move(dt);
    if (!canAttack) return;
    this.fireT -= dt;
    if (this.fireT <= 0) {
      this.attack();
      this.attackNo++;
    }
  }

  // Trifft ein Schuss an Punkt (x, y)? Gibt true zurück, wenn er abgefangen wurde.
  hitAt(x, y) {
    if (this.entering || this.dead) return false;
    if (!this.inside(x, y)) return false;
    this.damage(1);
    return true;
  }

  damage(n) {
    if (this.dead) return;
    const wasEnraged = this.enraged;
    this.hp -= n;
    this.flash = 0.07;
    if (!wasEnraged && this.enraged) {
      this.game.fx.shake(0.35);
      this.game.fx.ring(this.x, this.y, this.color, 120, 0.6);
    }
    if (this.hp <= 0) { this.dead = true; this.game.bossDefeated(this); }
  }

  shoot(x, y, angle, speed) {
    // Winkel 0 = senkrecht nach unten
    const s = this.game.shotSpeed(speed);
    this.game.eBullets.push({ x, y, vx: Math.sin(angle) * s, vy: Math.cos(angle) * s, t: 0 });
  }

  aim(x, y) {
    const p = this.game.player;
    return Math.atan2(p.x - x, Math.max(60, PLAYER_Y - y));
  }

  cooldown(sec) {
    this.fireT = sec / this.game.mode.fireRate;
  }
}

// ---------- Welle 5: PRISM ----------
// Großer Kristall, pendelt hin und her und feuert Fächer.
export class Prism extends Boss {
  constructor(game) {
    super(game, { name: 'PRISM', hp: 60, points: 5000, y: 210, color: COLORS.violet, hw: 62, hh: 44 });
  }

  inside(x, y) {
    return Math.abs(x - this.x) / this.hw + Math.abs(y - this.y) / this.hh < 1;
  }

  move() {
    const sp = this.enraged ? 0.95 : 0.6;
    this.x = W / 2 + Math.sin(this.t * sp) * 165;
    this.y = this.targetY + Math.sin(this.t * 1.3) * 14;
  }

  attack() {
    const n = this.enraged ? 5 : 3;
    const base = this.aim(this.x, this.y + 40) * 0.6;
    for (let i = 0; i < n; i++) this.shoot(this.x, this.y + 40, base + (i - (n - 1) / 2) * 0.22, 250);
    if (this.enraged && this.attackNo % 3 === 2) {
      for (let k = 0; k < 6; k++) this.shoot(this.x - 60 + k * 24, this.y + 20, 0, 190);
    }
    this.cooldown(this.enraged ? 1.0 : 1.45);
  }
}

// ---------- Welle 10: HYDRA ----------
// Riesenqualle, setzt kleine Quallen aus und schießt breite Fächer.
export class Hydra extends Boss {
  constructor(game) {
    super(game, { name: 'HYDRA', hp: 90, points: 8000, y: 190, color: COLORS.pink, hw: 72, hh: 44 });
  }

  inside(x, y) {
    const dx = (x - this.x) / this.hw, dy = (y - this.y) / this.hh;
    return dx * dx + dy * dy < 1;
  }

  move() {
    this.x = W / 2 + Math.sin(this.t * (this.enraged ? 0.7 : 0.45)) * 140;
    this.y = this.targetY + Math.sin(this.t * 0.9) * 18;
  }

  attack() {
    const g = this.game;
    if (this.attackNo % 2 === 0) {
      const n = this.enraged ? 9 : 7;
      for (let i = 0; i < n; i++) this.shoot(this.x, this.y + 30, -0.6 + (1.2 * i) / (n - 1), 170);
    } else {
      const max = this.enraged ? 6 : 4;
      const count = g.enemies.filter(e => e.alive && e.minion).length;
      for (let i = 0; i < 2 && count + i < max; i++) g.spawnMinion(this.x + (i ? 40 : -40), this.y + 40);
      if (this.enraged) {
        const a = this.aim(this.x, this.y + 30);
        for (const d of [-0.12, 0, 0.12]) this.shoot(this.x, this.y + 30, a + d, 260);
      }
    }
    this.cooldown(this.enraged ? 1.25 : 1.8);
  }
}

// ---------- Welle 15: HALO ----------
// Kern mit rotierendem Schutzring. Ringsegmente fangen Schüsse ab,
// verwundbar ist nur der Kern.
export const HALO_RING = 76;
export const HALO_SEGMENTS = 12;
export const HALO_CORE = 30;

export class Halo extends Boss {
  constructor(game) {
    super(game, { name: 'HALO', hp: 80, points: 12000, y: 235, color: COLORS.orange, hw: 90, hh: 90 });
    this.rot = 0;
    this.segments = Array.from({ length: HALO_SEGMENTS }, () => 3);
    this.regrowT = 4;
  }

  inside(x, y) {
    return Math.hypot(x - this.x, y - this.y) < HALO_CORE;
  }

  hitAt(x, y) {
    if (this.entering || this.dead) return false;
    const dx = x - this.x, dy = y - this.y;
    const d = Math.hypot(dx, dy);
    if (Math.abs(d - HALO_RING) < 11) {
      const a = (((Math.atan2(dy, dx) - this.rot) % TAU) + TAU) % TAU;
      const i = Math.floor(a / (TAU / HALO_SEGMENTS));
      if (this.segments[i] > 0) {
        this.segments[i]--;
        this.game.fx.burst(x, y, this.color, this.segments[i] ? 4 : 14, 140, 0.35, 2);
        return true;
      }
      return false;
    }
    if (d < HALO_CORE) { this.damage(1); return true; }
    return false;
  }

  move(dt) {
    this.rot += dt * (this.enraged ? 1.4 : 0.7);
    this.x = W / 2 + Math.sin(this.t * 0.5) * 120;
    this.y = this.targetY + Math.sin(this.t * 0.8) * 20;
    if (this.enraged) {
      this.regrowT -= dt;
      if (this.regrowT <= 0) {
        this.regrowT = 4;
        const i = this.segments.findIndex(s => s === 0);
        if (i >= 0) this.segments[i] = 2;
      }
    }
  }

  attack() {
    if (this.attackNo % 2 === 0) {
      const n = this.enraged ? 16 : 12;
      for (let i = 0; i < n; i++) {
        const a = this.rot + (i * TAU) / n;
        // nur Schüsse, die nach unten gehen (Winkel 0 = unten)
        if (Math.cos(a) > -0.2) this.shoot(this.x, this.y, a, 150);
      }
    } else {
      const a = this.aim(this.x, this.y);
      for (const d of [-0.15, 0, 0.15]) this.shoot(this.x, this.y + 20, a + d, 240);
    }
    this.cooldown(this.enraged ? 1.4 : 2.0);
  }
}

export function createBoss(wave, game) {
  if (wave === 5) return new Prism(game);
  if (wave === 10) return new Hydra(game);
  return new Halo(game);
}
