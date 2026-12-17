// Zeichnen im Neon-Synthwave-Stil. Leuchtende Figuren werden einmal pro
// Bildschirmgröße in kleine Bilder vorgerendert (Glow ist teuer), im
// laufenden Spiel werden nur noch diese Bilder kopiert.
import { W, H, HZ, PLAYER_Y, COLORS, TYPE_COLORS } from './config.js';
import { BUNKER_COLS, BUNKER_ROWS, BCELL } from './game.js';

const TAU = Math.PI * 2;
const FONT = '"Avenir Next", "Futura", "Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function mix(hex, other, t) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(other.slice(1), 16);
  const ch = (v, s) => (v >> s) & 255;
  const m = s => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t);
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

// Leuchtende Linienfigur: breiter farbiger Glow-Durchgang + heller Kern.
function sprite(w, h, rs, color, draw, { blur = 10, width = 2.2 } = {}) {
  const pad = blur + 4;
  const c = makeCanvas((w + pad * 2) * rs, (h + pad * 2) * rs);
  const g = c.getContext('2d');
  g.setTransform(rs, 0, 0, rs, (w / 2 + pad) * rs, (h / 2 + pad) * rs);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.shadowColor = color;
  g.shadowBlur = blur * rs;
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = width * 1.5;
  draw(g);
  draw(g);
  g.shadowBlur = 2 * rs;
  g.lineWidth = width * 0.75;
  g.strokeStyle = g.fillStyle = mix(color, '#ffffff', 0.6);
  draw(g);
  return { c, w: w + pad * 2, h: h + pad * 2 };
}

const ENEMY_SHAPES = [
  // 0: „Stachler“ – Raute mit Auge und Stacheln
  (g, f) => {
    g.beginPath();
    g.moveTo(0, -10); g.lineTo(11, 0); g.lineTo(0, 10); g.lineTo(-11, 0); g.closePath();
    g.stroke();
    g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill();
    const s = f ? 5 : 0;
    g.beginPath();
    g.moveTo(-11, 0); g.lineTo(-17, -7 + s);
    g.moveTo(11, 0); g.lineTo(17, -7 + s);
    g.moveTo(-5, 6); g.lineTo(-8, 12 - s * 0.6);
    g.moveTo(5, 6); g.lineTo(8, 12 - s * 0.6);
    g.stroke();
  },
  // 1: „Qualle“ – Kuppel mit Augen und Tentakeln
  (g, f) => {
    g.beginPath();
    g.moveTo(-12, 3); g.arc(0, 2, 12, Math.PI, 0); g.closePath();
    g.stroke();
    g.beginPath(); g.arc(-4.5, -2, 1.9, 0, TAU); g.fill();
    g.beginPath(); g.arc(4.5, -2, 1.9, 0, TAU); g.fill();
    const w = f ? 1 : -1;
    g.beginPath();
    [-9, -3, 3, 9].forEach((x, i) => {
      const d = (i % 2 ? 1 : -1) * w * 3;
      g.moveTo(x, 3);
      g.quadraticCurveTo(x + d, 8, x, 13);
    });
    g.stroke();
  },
  // 2: „Kristall“ – Sechseck mit Kern und Beinchen
  (g, f) => {
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const x = Math.cos(a) * 12, y = Math.sin(a) * 9;
      if (k) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
    g.stroke();
    g.beginPath(); g.moveTo(0, -4); g.lineTo(4, 3); g.lineTo(-4, 3); g.closePath(); g.fill();
    const s = f ? 3 : -1;
    g.beginPath();
    g.moveTo(-6, 8); g.lineTo(-10 + s, 13);
    g.moveTo(6, 8); g.lineTo(10 - s, 13);
    g.moveTo(-12, 0); g.lineTo(-16, -4 - s);
    g.moveTo(12, 0); g.lineTo(16, -4 - s);
    g.stroke();
  },
];

function drawShip(g) {
  g.beginPath();
  g.moveTo(0, -16); g.lineTo(7, -2); g.lineTo(18, 8); g.lineTo(6, 6);
  g.lineTo(0, 10); g.lineTo(-6, 6); g.lineTo(-18, 8); g.lineTo(-7, -2);
  g.closePath();
  g.stroke();
  g.beginPath(); g.moveTo(0, -8); g.lineTo(3, 0); g.lineTo(-3, 0); g.closePath(); g.fill();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.rs = 1;
    this.t = 0;
    this.stars = Array.from({ length: 140 }, () => ({
      x: Math.random() * W,
      y: Math.random() * (HZ - 20),
      s: 0.6 + Math.random() * 1.4,
      p: Math.random() * TAU,
      v: 2 + Math.random() * 6,
    }));
  }

  resize(cssScale, dpr) {
    this.rs = cssScale * dpr;
    this.canvas.width = Math.round(W * this.rs);
    this.canvas.height = Math.round(H * this.rs);
    this.buildCaches();
  }

  buildCaches() {
    const rs = this.rs;
    this.enemySprites = ENEMY_SHAPES.map((draw, i) =>
      [0, 1].map(f => sprite(36, 28, rs, TYPE_COLORS[i], g => draw(g, f))));
    this.shipSprite = sprite(40, 30, rs, COLORS.cyan, drawShip, { blur: 12 });
    this.lifeSprite = sprite(40, 30, rs, COLORS.cyan, drawShip, { blur: 6 });
    this.pBulletSprite = sprite(4, 18, rs, COLORS.cyan, g => {
      g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 8); g.stroke();
    }, { blur: 8, width: 2.4 });
    this.eBulletSprites = [1, -1].map(m => sprite(10, 18, rs, COLORS.red, g => {
      g.beginPath();
      g.moveTo(0, -8); g.lineTo(3 * m, -4); g.lineTo(-3 * m, 0); g.lineTo(3 * m, 4); g.lineTo(0, 8);
      g.stroke();
    }, { blur: 8, width: 2 }));
    this.sky = this.buildSky();
    this.bunkerPad = 8;
  }

  buildSky() {
    const rs = this.rs;
    const c = makeCanvas(W * rs, H * rs);
    const g = c.getContext('2d');
    g.setTransform(rs, 0, 0, rs, 0, 0);

    const sky = g.createLinearGradient(0, 0, 0, HZ);
    sky.addColorStop(0, '#03010a');
    sky.addColorStop(0.55, '#10032a');
    sky.addColorStop(1, '#3a0a52');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, HZ);

    // Mond auf eigenem Bild, damit die Streifen nur ihn ausschneiden
    const mx = W / 2, my = 500, mr = 172;
    const moonPad = 90;
    const mc = makeCanvas((mr * 2 + moonPad * 2) * rs, (mr * 2 + moonPad * 2) * rs);
    const m = mc.getContext('2d');
    m.setTransform(rs, 0, 0, rs, (mr + moonPad) * rs, (mr + moonPad) * rs);
    m.shadowColor = '#ff4fd8';
    m.shadowBlur = 70 * rs;
    const fill = m.createRadialGradient(-50, -70, 10, 0, 0, mr);
    fill.addColorStop(0, '#fff3fb');
    fill.addColorStop(0.35, '#ffb2ef');
    fill.addColorStop(0.75, '#c46cff');
    fill.addColorStop(1, '#6c35ff');
    m.fillStyle = fill;
    m.beginPath(); m.arc(0, 0, mr, 0, TAU); m.fill();
    m.shadowBlur = 0;
    // Krater
    m.fillStyle = 'rgba(110, 30, 160, 0.22)';
    for (const [x, y, r] of [[-60, -40, 26], [40, -85, 16], [70, -10, 22], [-20, 30, 12], [-95, 20, 10], [20, -30, 9]]) {
      m.beginPath(); m.arc(x, y, r, 0, TAU); m.fill();
    }
    // Synthwave-Streifen in der unteren Hälfte
    m.globalCompositeOperation = 'destination-out';
    let y = 30;
    for (let i = 0; y < mr; i++) {
      const h = 3 + i * 1.6;
      m.fillRect(-mr - 2, y, mr * 2 + 4, h);
      y += h + 14 - i * 1.2;
    }
    m.globalCompositeOperation = 'source-over';

    g.save();
    g.beginPath(); g.rect(0, 0, W, HZ); g.clip();
    g.globalAlpha = 0.8;
    g.drawImage(mc, mx - mr - moonPad, my - mr - moonPad, (mr + moonPad) * 2, (mr + moonPad) * 2);
    g.restore();

    // Boden
    const floor = g.createLinearGradient(0, HZ, 0, H);
    floor.addColorStop(0, '#1d0336');
    floor.addColorStop(1, '#040109');
    g.fillStyle = floor;
    g.fillRect(0, HZ, W, H - HZ);

    // Horizont-Leuchten
    const glow = g.createLinearGradient(0, HZ - 50, 0, HZ + 30);
    glow.addColorStop(0, 'rgba(255,61,242,0)');
    glow.addColorStop(0.65, 'rgba(255,61,242,0.28)');
    glow.addColorStop(1, 'rgba(255,61,242,0)');
    g.fillStyle = glow;
    g.fillRect(0, HZ - 50, W, 80);
    g.shadowColor = COLORS.magenta;
    g.shadowBlur = 14 * rs;
    g.strokeStyle = '#ff8ff6';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, HZ); g.lineTo(W, HZ); g.stroke();
    return c;
  }

  bunkerCache(bk) {
    if (!bk.dirty && bk.cache) return bk.cache;
    const rs = this.rs, pad = this.bunkerPad;
    const w = BUNKER_COLS * BCELL + pad * 2, h = BUNKER_ROWS * BCELL + pad * 2;
    const c = bk.cache?.c ?? makeCanvas(w * rs, h * rs);
    if (c.width !== Math.ceil(w * rs)) { c.width = Math.ceil(w * rs); c.height = Math.ceil(h * rs); }
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(rs, 0, 0, rs, pad * rs, pad * rs);
    g.shadowColor = COLORS.teal;
    g.shadowBlur = 8 * rs;
    g.fillStyle = 'rgba(43,255,181,0.85)';
    for (let r = 0; r < BUNKER_ROWS; r++) {
      for (let col = 0; col < BUNKER_COLS; col++) {
        if (bk.cells[r * BUNKER_COLS + col]) g.fillRect(col * BCELL + 0.5, r * BCELL + 0.5, BCELL - 1, BCELL - 1);
      }
    }
    bk.cache = { c, w, h };
    bk.dirty = false;
    return bk.cache;
  }

  blit(s, x, y, scale = 1) {
    this.ctx.drawImage(s.c, x - (s.w * scale) / 2, y - (s.h * scale) / 2, s.w * scale, s.h * scale);
  }

  text(str, x, y, size, color, align = 'left', blur = 10, alpha = 1) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.shadowColor = color;
    ctx.shadowBlur = blur * this.rs;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = mix(color.startsWith('#') ? color : '#ffffff', '#ffffff', 0.55);
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  // ---------- Bild zeichnen ----------

  draw(dt, game, fx, hiScore) {
    const ctx = this.ctx;
    this.t += dt;
    ctx.setTransform(this.rs, 0, 0, this.rs, 0, 0);
    const [sx, sy] = fx.offset();

    ctx.save();
    ctx.translate(sx * 0.4, sy * 0.4);
    ctx.drawImage(this.sky, -20, -20, W + 40, H + 40);
    this.drawStars(dt);
    this.drawGrid();
    ctx.restore();

    if (game) {
      ctx.save();
      ctx.translate(sx, sy);
      this.drawWorld(game);
      this.drawFx(fx);
      ctx.restore();
      if (fx.flash > 0) {
        ctx.fillStyle = `rgba(255,220,250,${fx.flash * 0.22})`;
        ctx.fillRect(0, 0, W, H);
      }
      this.drawHud(game, hiScore);
      this.drawBanner(game.banner);
    }
  }

  drawStars(dt) {
    const ctx = this.ctx;
    ctx.fillStyle = '#ffe9fb';
    for (const s of this.stars) {
      s.x -= s.v * dt;
      if (s.x < -2) s.x = W + 2;
      ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.t * 2 + s.p));
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
  }

  drawGrid() {
    const ctx = this.ctx;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, HZ + 1, W, H - HZ); ctx.clip();
    ctx.strokeStyle = 'rgba(255,61,242,0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = -12; i <= 12; i++) {
      ctx.moveTo(W / 2 + i * 14, HZ);
      ctx.lineTo(W / 2 + i * 120, H + 40);
    }
    ctx.stroke();
    const N = 12, off = (this.t * 0.35) % 1;
    for (let k = 0; k < N; k++) {
      const z = (k + off) / N;
      const y = HZ + (H - HZ) * z * z;
      ctx.globalAlpha = 0.15 + 0.85 * z;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();
  }

  drawWorld(game) {
    const ctx = this.ctx;
    for (const bk of game.bunkers) {
      const c = this.bunkerCache(bk);
      ctx.drawImage(c.c, bk.x - this.bunkerPad, bk.y - this.bunkerPad, c.w, c.h);
    }

    const frames = this.enemySprites;
    for (const e of game.enemies) {
      if (e.alive) this.blit(frames[e.type][game.frame], e.x, e.y);
    }

    for (const b of game.pBullets) this.blit(this.pBulletSprite, b.x, b.y);
    for (const b of game.eBullets) this.blit(this.eBulletSprites[Math.floor(b.t * 12) % 2], b.x, b.y);

    const p = game.player;
    if (p.alive && !(p.invuln > 0 && Math.floor(game.time * 14) % 2)) {
      // Triebwerk
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fl = 8 + Math.random() * 6;
      const grad = ctx.createLinearGradient(0, PLAYER_Y + 8, 0, PLAYER_Y + 10 + fl);
      grad.addColorStop(0, 'rgba(255,177,61,0.9)');
      grad.addColorStop(1, 'rgba(255,61,242,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(p.x - 4, PLAYER_Y + 8); ctx.lineTo(p.x + 4, PLAYER_Y + 8); ctx.lineTo(p.x, PLAYER_Y + 10 + fl);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(p.x, PLAYER_Y);
      ctx.rotate(p.tilt * 0.12);
      this.blit(this.shipSprite, 0, 0);
      ctx.restore();
    }
  }

  drawFx(fx) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of fx.parts) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.lineWidth = 2;
    for (const r of fx.rings) {
      const k = 1 - r.life / r.max;
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = r.color;
      ctx.beginPath(); ctx.arc(r.x, r.y, 4 + r.radius * k, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    for (const t of fx.texts) this.text(t.str, t.x, t.y, 20, t.color, 'center', 10, Math.min(1, t.life * 2));
  }

  drawHud(game, hiScore) {
    this.text('SCORE', 20, 24, 12, COLORS.cyan, 'left', 6, 0.75);
    this.text(String(game.score).padStart(6, '0'), 20, 46, 22, COLORS.cyan, 'left', 10);
    this.text('HI', W / 2, 24, 12, COLORS.magenta, 'center', 6, 0.75);
    this.text(String(Math.max(hiScore, game.score)).padStart(6, '0'), W / 2, 46, 22, COLORS.magenta, 'center', 10);

    const shown = Math.min(game.lives, 6);
    for (let i = 0; i < shown; i++) this.blit(this.lifeSprite, W - 76 - i * 24, 28, 0.5);
    if (game.lives > 6) this.text(`+${game.lives - 6}`, W - 76 - 6 * 24, 28, 12, COLORS.cyan, 'right', 4);
    this.text(`WAVE ${game.wave}`, W - 66, 52, 12, COLORS.orange, 'right', 6, 0.85);
  }

  drawBanner(b) {
    if (!b) return;
    const k = b.t / b.dur;
    const alpha = Math.min(1, b.t * 4, (b.dur - b.t) * 3);
    const scale = 1 + Math.max(0, 0.25 - b.t) * 1.6;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(W / 2, H * 0.47);
    ctx.scale(scale, scale);
    this.text(b.text, 0, 0, 52, COLORS.magenta, 'center', 22, alpha);
    if (b.sub) this.text(b.sub, 0, 46, 22, COLORS.cyan, 'center', 10, alpha * (k > 0.1 ? 1 : 0));
    ctx.restore();
  }
}
