// Zeichnen im Neon-Synthwave-Stil. Leuchtende Figuren werden einmal pro
// Bildschirmgröße in kleine Bilder vorgerendert (Glow ist teuer), im
// laufenden Spiel werden nur noch diese Bilder kopiert.
import { W, H, HZ, PLAYER_Y, COLORS, TYPE_COLORS, POWERUPS, T_PANZER } from './config.js';
import { BUNKER_COLS, BUNKER_ROWS, BCELL } from './game.js';
import { HALO_RING, HALO_SEGMENTS, MOON_R, MOON_SKY, Moon } from './bosses.js';

const MOON_PALETTES = {
  normal: { glow: '#ff4fd8', stops: ['#fff3fb', '#ffb2ef', '#c46cff', '#6c35ff'], crater: 'rgba(110, 30, 160, 0.22)' },
  blood:  { glow: '#ff3050', stops: ['#ffeae2', '#ff9d8c', '#e0304e', '#7a0f3a'], crater: 'rgba(120, 10, 40, 0.25)' },
};

// Der große gestreifte Mond, einmal vorgerendert (Radius MOON_SKY.r)
function moonCanvas(rs, palette) {
  const mr = MOON_SKY.r, pad = 90;
  const size = (mr + pad) * 2;
  const c = makeCanvas(size * rs, size * rs);
  const m = c.getContext('2d');
  m.setTransform(rs, 0, 0, rs, (mr + pad) * rs, (mr + pad) * rs);
  m.shadowColor = palette.glow;
  m.shadowBlur = 70 * rs;
  const fill = m.createRadialGradient(-50, -70, 10, 0, 0, mr);
  palette.stops.forEach((col, i) => fill.addColorStop([0, 0.35, 0.75, 1][i], col));
  m.fillStyle = fill;
  m.beginPath(); m.arc(0, 0, mr, 0, TAU); m.fill();
  m.shadowBlur = 0;
  m.fillStyle = palette.crater;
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
  return { c, w: size, h: size };
}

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
  // 3: „Panzer“ – Schildträger, hält zwei Treffer aus
  (g, f) => drawPanzer(g, f),
  // 4: „Taucher“ – Pfeil, der sich auf das Schiff stürzt
  (g, f) => {
    const w = f ? 3 : 0;
    g.beginPath();
    g.moveTo(0, 12); g.lineTo(7, -2); g.lineTo(15, -8 + w); g.lineTo(5, -6);
    g.lineTo(0, -11); g.lineTo(-5, -6); g.lineTo(-15, -8 + w); g.lineTo(-7, -2);
    g.closePath();
    g.stroke();
    g.beginPath(); g.arc(0, -1, 2.6, 0, TAU); g.fill();
  },
];

function drawPanzer(g, f, cracked = false) {
  g.beginPath();
  g.moveTo(-12, -8); g.lineTo(12, -8); g.lineTo(14, 2); g.lineTo(0, 11); g.lineTo(-14, 2);
  g.closePath();
  g.stroke();
  g.beginPath(); g.moveTo(-6, -3); g.lineTo(6, -3); g.lineTo(0, 5); g.closePath(); g.stroke();
  const s = f ? 3 : 0;
  g.beginPath();
  g.moveTo(-12, -8); g.lineTo(-16, -13 + s);
  g.moveTo(12, -8); g.lineTo(16, -13 + s);
  g.stroke();
  if (cracked) {
    g.beginPath();
    g.moveTo(-4, -8); g.lineTo(0, -2); g.lineTo(-3, 3); g.lineTo(2, 10);
    g.stroke();
  }
}

const POWER_ICONS = {
  triple: g => {
    g.beginPath();
    g.moveTo(0, 6); g.lineTo(0, -7);
    g.moveTo(-2, 6); g.lineTo(-7, -5);
    g.moveTo(2, 6); g.lineTo(7, -5);
    g.stroke();
  },
  shield: g => {
    g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(0, -3); g.lineTo(3, 3); g.lineTo(-3, 3); g.closePath(); g.fill();
  },
  laser: g => {
    g.beginPath();
    g.moveTo(2, -9); g.lineTo(-3, 0); g.lineTo(2, 0); g.lineTo(-2, 9);
    g.stroke();
  },
};

function capsule(icon) {
  return g => {
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + Math.PI / 6;
      if (k) g.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); else g.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
    }
    g.closePath();
    g.stroke();
    icon(g);
  };
}

// ---------- Bosse ----------

function drawPrism(g) {
  g.beginPath();
  g.moveTo(0, -46); g.lineTo(64, 0); g.lineTo(0, 46); g.lineTo(-64, 0); g.closePath();
  g.stroke();
  g.beginPath();
  g.moveTo(0, -26); g.lineTo(34, 0); g.lineTo(0, 26); g.lineTo(-34, 0); g.closePath();
  g.stroke();
  g.beginPath();
  g.moveTo(0, -46); g.lineTo(0, -26); g.moveTo(64, 0); g.lineTo(34, 0);
  g.moveTo(0, 46); g.lineTo(0, 26); g.moveTo(-64, 0); g.lineTo(-34, 0);
  g.moveTo(-32, -23); g.lineTo(-17, -13); g.moveTo(32, -23); g.lineTo(17, -13);
  g.moveTo(-32, 23); g.lineTo(-17, 13); g.moveTo(32, 23); g.lineTo(17, 13);
  g.stroke();
  g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.stroke();
  g.beginPath(); g.arc(0, 0, 3.5, 0, TAU); g.fill();
}

function drawHydra(g, f) {
  g.beginPath();
  g.moveTo(-70, 8); g.bezierCurveTo(-70, -60, 70, -60, 70, 8);
  g.closePath();
  g.stroke();
  g.beginPath(); g.moveTo(-48, 4); g.bezierCurveTo(-46, -36, 46, -36, 48, 4); g.stroke();
  for (const x of [-22, 0, 22]) { g.beginPath(); g.arc(x, x ? -8 : -14, 4, 0, TAU); g.fill(); }
  g.beginPath();
  for (let i = 0; i < 7; i++) {
    const x0 = -70 + i * 20;
    g.moveTo(x0, 8); g.quadraticCurveTo(x0 + 10, 17, x0 + 20, 8);
  }
  g.stroke();
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const x = -50 + i * 20;
    const w = (i % 2 ? 1 : -1) * (f ? 7 : -7);
    g.moveTo(x, 15); g.bezierCurveTo(x + w, 27, x - w, 39, x + w * 0.5, 54);
  }
  g.stroke();
}

function drawHaloCore(g) {
  g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.stroke();
  g.beginPath();
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    const r = k % 2 ? 7 : 16;
    if (k) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.stroke();
  g.beginPath(); g.arc(0, 0, 3.5, 0, TAU); g.fill();
}

function drawHaloSegment(g) {
  const half = (Math.PI / HALO_SEGMENTS) * 0.78;
  g.beginPath();
  g.arc(0, HALO_RING, HALO_RING, -Math.PI / 2 - half, -Math.PI / 2 + half);
  g.stroke();
}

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
    this.panzerCracked = [0, 1].map(f => sprite(36, 28, rs, '#5f78c4', g => drawPanzer(g, f, true)));
    this.powerSprites = Object.fromEntries(Object.entries(POWERUPS).map(([k, d]) =>
      [k, sprite(30, 30, rs, d.color, capsule(POWER_ICONS[k]), { blur: 10, width: 2 })]));
    this.powerIcons = Object.fromEntries(Object.entries(POWERUPS).map(([k, d]) =>
      [k, sprite(20, 20, rs, d.color, POWER_ICONS[k], { blur: 5, width: 1.8 })]));
    this.shieldSprite = sprite(60, 60, rs, COLORS.teal, g => { g.beginPath(); g.arc(0, 0, 27, 0, TAU); g.stroke(); }, { blur: 10, width: 1.6 });
    this.bossSprites = {
      prism: [sprite(132, 96, rs, COLORS.violet, drawPrism, { blur: 16, width: 2.6 }),
              sprite(132, 96, rs, COLORS.magenta, drawPrism, { blur: 20, width: 2.6 })],
      hydra: [0, 1].map(f => sprite(150, 112, rs, COLORS.pink, g => drawHydra(g, f), { blur: 16, width: 2.6 })),
      hydraRage: [0, 1].map(f => sprite(150, 112, rs, COLORS.red, g => drawHydra(g, f), { blur: 20, width: 2.6 })),
      haloCore: [sprite(56, 56, rs, COLORS.orange, drawHaloCore, { blur: 16, width: 2.4 }),
                 sprite(56, 56, rs, COLORS.red, drawHaloCore, { blur: 20, width: 2.4 })],
      haloSeg: sprite(44, 16, rs, COLORS.orange, drawHaloSegment, { blur: 10, width: 4 }),
    };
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
    this.skies = {};
    this.moonSprites = { normal: moonCanvas(rs, MOON_PALETTES.normal), blood: moonCanvas(rs, MOON_PALETTES.blood) };
    this.satSprite = sprite(30, 24, rs, COLORS.pink, g => {
      g.beginPath(); g.arc(0, 0, 10, 0.5, TAU - 0.5); g.arc(5, 0, 7, TAU - 0.9, 0.9, true); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(-14, 0); g.lineTo(-10, 0); g.stroke();
    }, { blur: 10, width: 2 });
    this.rockSprites = [0, 1].map(dmg => sprite(32, 32, rs, dmg ? '#8d74c4' : TYPE_COLORS[5], g => {
      g.beginPath();
      const pts = [[0, -13], [9, -9], [13, 0], [8, 10], [-2, 13], [-11, 7], [-13, -3], [-7, -11]];
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.stroke();
      g.beginPath(); g.arc(-3, -2, 3, 0, TAU); g.arc(5, 4, 2, 0, TAU); g.stroke();
      if (dmg) { g.beginPath(); g.moveTo(-6, -11); g.lineTo(0, 0); g.lineTo(-4, 9); g.stroke(); }
    }, { blur: 8, width: 2 }));
    this.bunkerPad = 8;
  }

  getSky(variant) {
    return this.skies[variant] ??= this.buildSky(variant);
  }

  buildSky(variant) {
    const rs = this.rs;
    const c = makeCanvas(W * rs, H * rs);
    const g = c.getContext('2d');
    g.setTransform(rs, 0, 0, rs, 0, 0);

    const sky = g.createLinearGradient(0, 0, 0, HZ);
    sky.addColorStop(0, '#03010a');
    sky.addColorStop(0.55, variant === 'blood' ? '#1c0320' : '#10032a');
    sky.addColorStop(1, variant === 'blood' ? '#4a0a2e' : '#3a0a52');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, HZ);

    if (variant !== 'none') {
      const moon = this.moonSprites[variant];
      g.save();
      g.beginPath(); g.rect(0, 0, W, HZ); g.clip();
      g.globalAlpha = 0.8;
      g.drawImage(moon.c, MOON_SKY.x - moon.w / 2, MOON_SKY.y - moon.h / 2, moon.w, moon.h);
      g.restore();
    }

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
    const sky = this.getSky(game ? game.skyVariant : 'normal');
    const ctx = this.ctx;
    this.t += dt;
    ctx.setTransform(this.rs, 0, 0, this.rs, 0, 0);
    const [sx, sy] = fx.offset();

    ctx.save();
    ctx.translate(sx * 0.4, sy * 0.4);
    ctx.drawImage(sky, -20, -20, W + 40, H + 40);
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
      if (!e.alive) continue;
      if (e.rock) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.rot);
        this.blitFlash(this.rockSprites[e.hp < 2 ? 1 : 0], 0, 0, e.hit > 0 ? 1 : 0);
        ctx.restore();
        continue;
      }
      const f = e.minion ? Math.floor(e.t * 3) % 2 : game.frame;
      const s = e.type === T_PANZER && e.hp === 1 ? this.panzerCracked[f] : frames[e.type][f];
      this.blitFlash(s, e.x, e.y, e.hit > 0 ? 1 : 0);
    }

    if (game.boss && !game.boss.gone) this.drawBoss(game.boss);

    for (const u of game.powerups) {
      const pulse = 1 + Math.sin(u.t * 8) * 0.06;
      this.blit(this.powerSprites[u.kind], u.x, u.y, pulse);
    }

    for (const b of game.pBullets) this.blit(this.pBulletSprite, b.x, b.y);
    for (const b of game.eBullets) this.blit(this.eBulletSprites[Math.floor(b.t * 12) % 2], b.x, b.y);

    const p = game.player;
    if (p.alive && p.laser > 0 && p.firing) this.drawLaser(p.x);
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
    if (p.alive && p.shield) {
      ctx.save();
      ctx.globalAlpha = 0.55 + Math.sin(game.time * 6) * 0.25;
      this.blit(this.shieldSprite, p.x, PLAYER_Y - 2);
      ctx.restore();
    }
  }

  blitFlash(s, x, y, flash) {
    this.blit(s, x, y);
    if (flash > 0) {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, flash);
      this.blit(s, x, y);
      this.blit(s, x, y);
      ctx.restore();
    }
  }

  drawLaser(x) {
    const ctx = this.ctx;
    const top = 0, bottom = PLAYER_Y - 16;
    const k = 0.75 + Math.random() * 0.25;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
    g.addColorStop(0, 'rgba(255,243,92,0)');
    g.addColorStop(0.5, `rgba(255,243,92,${0.55 * k})`);
    g.addColorStop(1, 'rgba(255,243,92,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 14, top, 28, bottom - top);
    ctx.fillStyle = `rgba(255,255,235,${0.85 * k})`;
    ctx.fillRect(x - 1.6, top, 3.2, bottom - top);
    ctx.restore();
  }

  drawBoss(b) {
    const ctx = this.ctx;
    let x = b.x, y = b.y;
    ctx.save();
    if (b.dead) {
      // stirbt: zittern und flackern bis zur großen Explosion
      x += (Math.random() - 0.5) * 10;
      y += (Math.random() - 0.5) * 10;
      ctx.globalAlpha = 0.5 + Math.random() * 0.5;
    }
    const flash = b.flash > 0 ? 1 : 0;
    const rage = b.enraged ? 1 : 0;
    if (b instanceof Moon) {
      ctx.restore();
      this.drawMoonBoss(b, x, y, flash);
      return;
    }
    if (b.name === 'PRISM') {
      ctx.translate(x, y);
      ctx.rotate(Math.sin(b.t * 0.9) * 0.08);
      this.blitFlash(this.bossSprites.prism[rage], 0, 0, flash);
    } else if (b.name === 'HYDRA') {
      const f = Math.floor(b.t * 3) % 2;
      this.blitFlash((rage ? this.bossSprites.hydraRage : this.bossSprites.hydra)[f], x, y, flash);
    } else {
      const seg = this.bossSprites.haloSeg;
      for (let i = 0; i < HALO_SEGMENTS; i++) {
        const hp = b.segments[i];
        if (hp <= 0) continue;
        const a = b.rot + ((i + 0.5) * TAU) / HALO_SEGMENTS;
        ctx.save();
        ctx.translate(x + Math.cos(a) * HALO_RING, y + Math.sin(a) * HALO_RING);
        ctx.rotate(a + Math.PI / 2);
        ctx.globalAlpha *= 0.4 + 0.2 * hp;
        this.blit(seg, 0, 0);
        ctx.restore();
      }
      ctx.translate(x, y);
      ctx.rotate(-b.rot * 1.5);
      this.blitFlash(this.bossSprites.haloCore[rage], 0, 0, flash);
    }
    ctx.restore();
  }

  drawMoonBoss(b, x, y, flash) {
    const ctx = this.ctx;
    // Strahlen: erst rote Warnlinie, dann der eigentliche Strahl
    for (const beam of b.beams) {
      if (!beam.fired) {
        const on = Math.floor(beam.t * 10) % 2 === 0;
        ctx.save();
        ctx.strokeStyle = `rgba(255,71,102,${on ? 0.85 : 0.35})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.moveTo(beam.x, y + MOON_R); ctx.lineTo(beam.x, H); ctx.stroke();
        ctx.restore();
      } else {
        const k = 1 - (beam.t - Moon.BEAM_WARN) / Moon.BEAM_ON;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(beam.x - 22, 0, beam.x + 22, 0);
        g.addColorStop(0, 'rgba(255,92,200,0)');
        g.addColorStop(0.5, `rgba(255,92,200,${0.8 * k})`);
        g.addColorStop(1, 'rgba(255,92,200,0)');
        ctx.fillStyle = g;
        ctx.fillRect(beam.x - 22, y + MOON_R * 0.7, 44, H);
        ctx.fillStyle = `rgba(255,240,250,${0.95 * k})`;
        ctx.fillRect(beam.x - 3, y + MOON_R * 0.7, 6, H);
        ctx.restore();
      }
    }

    const moon = this.moonSprites[b.enraged ? 'blood' : 'normal'];
    const sc = (MOON_R / MOON_SKY.r) * b.scale;
    ctx.save();
    if (b.entering) { ctx.beginPath(); ctx.rect(-40, -40, W + 80, HZ + 40); ctx.clip(); }
    if (b.dead) { ctx.globalAlpha = 0.6 + Math.random() * 0.4; }
    ctx.drawImage(moon.c, x - (moon.w * sc) / 2, y - (moon.h * sc) / 2, moon.w * sc, moon.h * sc);
    if (flash) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35;
      ctx.drawImage(moon.c, x - (moon.w * sc) / 2, y - (moon.h * sc) / 2, moon.w * sc, moon.h * sc);
    }
    ctx.restore();

    // Augen öffnen sich nach dem Aufsteigen
    if (b.eyes > 0) {
      const r = MOON_R * b.scale;
      const blink = Math.sin(b.t * 0.9) > 0.97 ? 0.15 : 1;
      ctx.save();
      ctx.globalAlpha = b.eyes;
      ctx.lineCap = 'round';
      // dunkle Augen mit Leuchtrand, damit sie auf dem hellen Mond auffallen
      ctx.strokeStyle = b.enraged ? '#4a0012' : '#2a0640';
      ctx.shadowColor = b.enraged ? '#ff2040' : '#ff3df2';
      ctx.shadowBlur = 14 * this.rs;
      ctx.lineWidth = 8;
      for (const side of [-1, 1]) {
        const ex = x + side * r * 0.36, ey = y - r * 0.16;
        ctx.beginPath();
        ctx.moveTo(ex - side * r * 0.16, ey - r * 0.07 * blink);
        ctx.lineTo(ex + side * r * 0.12, ey + r * 0.05 * blink);
        ctx.stroke();
      }
      if (b.stage >= 2) {
        // glühender Riss
        ctx.strokeStyle = b.enraged ? '#ffe0e6' : '#fff3fb';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x - r * 0.1, y - r * 0.9);
        ctx.lineTo(x + r * 0.05, y - r * 0.55);
        ctx.lineTo(x - r * 0.08, y - r * 0.35);
        ctx.lineTo(x + r * 0.06, y - r * 0.05);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const s of b.sats) {
      if (s.hp > 0) this.blit(this.satSprite, s.x, s.y);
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

    const shown = Math.min(game.lives, 5);
    for (let i = 0; i < shown; i++) this.blit(this.lifeSprite, W - 76 - i * 24, 28, 0.5);
    if (game.lives > 5) this.text(`+${game.lives - 5}`, W - 66 - 5 * 24, 28, 12, COLORS.cyan, 'right', 4);
    this.text(`${game.loop > 1 ? `LOOP ${game.loop} · ` : ''}WAVE ${game.wave}`, W - 66, 52, 12, COLORS.orange, 'right', 6, 0.85);
    if (game.loop > 1) this.text(`×${game.mult.toLocaleString('de-DE')}`, 84, 24, 12, COLORS.yellow, 'left', 6, 0.9);

    const b = game.boss;
    if (b && !b.dead) {
      const ctx = this.ctx;
      const bw = 300, bx = (W - bw) / 2, by = 82;
      const shown = b.entering ? (b instanceof Moon ? 1 - Math.abs(b.y - b.targetY) / (MOON_SKY.y - b.targetY) : Math.min(1, (b.y + 140) / (b.targetY + 140))) : b.hp / b.maxHp;
      this.text(b.name, bx, by - 10, 12, b.enraged ? COLORS.red : b.color, 'left', 6, 0.9);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(bx, by, bw, 6);
      ctx.save();
      ctx.shadowColor = b.enraged ? COLORS.red : b.color;
      ctx.shadowBlur = 10 * this.rs;
      ctx.fillStyle = b.enraged ? COLORS.red : b.color;
      ctx.fillRect(bx, by, bw * Math.max(0, shown), 6);
      ctx.restore();
    }

    // aktive Power-ups unten links
    const p = game.player;
    let px = 20;
    for (const [kind, left, max] of [['triple', p.triple, POWERUPS.triple.duration], ['laser', p.laser, POWERUPS.laser.duration]]) {
      if (left <= 0) continue;
      this.blit(this.powerIcons[kind], px + 8, 938, 0.9);
      const ctx = this.ctx;
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(px + 22, 935, 60, 5);
      ctx.fillStyle = POWERUPS[kind].color;
      ctx.fillRect(px + 22, 935, 60 * (left / max), 5);
      px += 100;
    }
    if (p.shield) this.blit(this.powerIcons.shield, px + 8, 938, 0.9);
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
    const color = b.warn ? COLORS.red : COLORS.magenta;
    const blink = b.warn && Math.floor(b.t * 6) % 2 ? 0.45 : 1;
    const size = b.text.length > 10 ? 42 : 52;
    this.text(b.text, 0, 0, size, color, 'center', 22, alpha * blink);
    if (b.sub) this.text(b.sub, 0, 46, 22, COLORS.cyan, 'center', 10, alpha * (k > 0.1 ? 1 : 0));
    ctx.restore();
  }
}
