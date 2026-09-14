/**
 * Havuzlanmış parçacık sistemi.
 * Her patlamada yeni nesne ayırmak, çöp toplayıcıyı tetikleyip
 * oyunun ortasında takılmaya yol açar. Bunun yerine sabit boyutlu bir
 * havuzdan ödünç alıp geri veriyoruz — çalışma sırasında sıfır ayırma.
 */

const MAX = 320;

export class Particles {
  constructor() {
    this.pool = new Array(MAX);
    for (let i = 0; i < MAX; i++) {
      this.pool[i] = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, life: 0, r: 0, color: "#fff", alive: false };
    }
    this.cursor = 0;
  }

  clear() {
    for (const p of this.pool) p.alive = false;
  }

  spawn(x, y, color, opts = {}) {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX;
    p.x = p.px = x;
    p.y = p.py = y;
    p.vx = opts.vx ?? (Math.random() - 0.5) * 7;
    p.vy = opts.vy ?? -Math.random() * 6 - 1;
    p.life = 1;
    p.decay = opts.decay ?? 0.028;
    p.gravity = opts.gravity ?? 0.34;
    p.r = opts.r ?? 1.6 + Math.random() * 2.6;
    p.color = color;
    p.alive = true;
  }

  burst(x, y, color, count, opts) {
    for (let i = 0; i < count; i++) this.spawn(x, y, color, opts);
  }

  update() {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.px = p.x;
      p.py = p.y;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.98;
      p.life -= p.decay;
      if (p.life <= 0) p.alive = false;
    }
  }

  forEach(fn) {
    for (const p of this.pool) if (p.alive) fn(p);
  }
}

/** Ekranda beliren yazılar (combo adı, puan). */
export class Popups {
  constructor() {
    this.items = [];
  }
  clear() {
    this.items.length = 0;
  }
  add(text, color, big = false) {
    this.items.push({ text, color, big, life: 1, y: 0 });
    if (this.items.length > 12) this.items.shift();
  }
  update() {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const u = this.items[i];
      u.life -= u.big ? 0.013 : 0.022;
      u.y -= u.big ? 0.7 : 1.1;
      if (u.life <= 0) this.items.splice(i, 1);
    }
  }
}

/** Yüksek hızda beliren hız çizgileri. */
export class SpeedLines {
  constructor() {
    this.items = [];
  }
  clear() {
    this.items.length = 0;
  }
  add(x, y, dir) {
    this.items.push({ x, y, len: 10 + Math.random() * 22, life: 1, dir });
    if (this.items.length > 40) this.items.shift();
  }
  update() {
    for (let i = this.items.length - 1; i >= 0; i--) {
      this.items[i].life -= 0.09;
      if (this.items[i].life <= 0) this.items.splice(i, 1);
    }
  }
}
