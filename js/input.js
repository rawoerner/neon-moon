// Tastatur (Mac/PC) und Wischen mit Auto-Feuer (Handy).
// Beim Wischen folgt das Schiff der Fingerbewegung relativ, damit der
// Finger das Schiff nicht verdeckt. Solange ein Finger liegt, wird gefeuert.

const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', 'KeyA', 'KeyD'];

export class Input {
  constructor(surface) {
    this.keys = new Set();
    this.dragDX = 0;
    this.pointerId = null;
    this.lastX = 0;
    this.scale = 1;       // CSS-Pixel pro logischer Einheit
    this.enabled = false;
    this.onKey = null;

    addEventListener('keydown', e => {
      if (e.target instanceof HTMLInputElement) return;
      if (this.enabled && GAME_KEYS.includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      this.onKey?.(e.code, e);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.release(); });

    surface.addEventListener('pointerdown', e => {
      if (!this.enabled || this.pointerId !== null) return;
      this.pointerId = e.pointerId;
      this.lastX = e.clientX;
      try { surface.setPointerCapture(e.pointerId); } catch { /* kein echter Zeiger */ }
      e.preventDefault();
    });
    surface.addEventListener('pointermove', e => {
      if (e.pointerId !== this.pointerId) return;
      this.dragDX += (e.clientX - this.lastX) / this.scale;
      this.lastX = e.clientX;
    });
    const up = e => { if (e.pointerId === this.pointerId) this.release(); };
    surface.addEventListener('pointerup', up);
    surface.addEventListener('pointercancel', up);
  }

  release() {
    this.pointerId = null;
    this.dragDX = 0;
  }

  get left() { return this.keys.has('ArrowLeft') || this.keys.has('KeyA'); }
  get right() { return this.keys.has('ArrowRight') || this.keys.has('KeyD'); }
  get fire() { return this.keys.has('Space') || this.keys.has('ArrowUp') || this.pointerId !== null; }

  takeDrag() {
    const d = this.dragDX;
    this.dragDX = 0;
    return d;
  }
}
