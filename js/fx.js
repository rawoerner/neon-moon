// Partikel, Schockwellen-Ringe, Bildschirmwackeln, Blitz und schwebende Texte.

export class FX {
  constructor() {
    this.parts = [];
    this.rings = [];
    this.texts = [];
    this.trauma = 0;
    this.flash = 0;
  }

  burst(x, y, color, n = 18, speed = 200, life = 0.6, size = 3) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.25 + Math.random() * 0.75);
      const l = life * (0.5 + Math.random() * 0.5);
      this.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: l, max: l, color, size: size * (0.6 + Math.random() * 0.7),
      });
    }
  }

  ring(x, y, color, radius = 34, life = 0.35) {
    this.rings.push({ x, y, radius, life, max: life, color });
  }

  text(x, y, str, color, life = 1) {
    this.texts.push({ x, y, str, color, life, max: life });
  }

  shake(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(dt) {
    const drag = Math.pow(0.08, dt);
    for (const p of this.parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
      p.life -= dt;
    }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter(r => r.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= 30 * dt; }
    this.texts = this.texts.filter(t => t.life > 0);
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    this.flash = Math.max(0, this.flash - dt * 3);
  }

  offset() {
    const s = this.trauma * this.trauma * 14;
    return [(Math.random() * 2 - 1) * s, (Math.random() * 2 - 1) * s];
  }

  clear() {
    this.parts.length = 0;
    this.rings.length = 0;
    this.texts.length = 0;
    this.trauma = 0;
    this.flash = 0;
  }
}
