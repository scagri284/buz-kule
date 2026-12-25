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
    // Aynı anda birden fazla bildirim çıkarsa üst üste binmesin diye eskileri yukarı kaydır
    for (const u of this.items) {
      if (u.big === big && Math.abs(u.y) < (big ? 36 : 24)) {
        u.y -= big ? 32 : 22;
      }
    }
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

/**
 * Kozmetik hareket izleri için havuzlanmış parçacık dizisi.
 * Platformları kapatmaması için küçük, kısa ömürlü ve sınırlı sayıdadır.
 */
const MAX_TRAIL = 72;

export class TrailParticles {
  constructor() {
    this.pool = new Array(MAX_TRAIL);
    for (let i = 0; i < MAX_TRAIL; i++) {
      this.pool[i] = {
        x: 0, y: 0, px: 0, py: 0,
        vx: 0, vy: 0, life: 0, decay: 0.05,
        r: 3, rot: 0, alt: false, alive: false,
      };
    }
    this.cursor = 0;
  }

  clear() {
    for (const p of this.pool) p.alive = false;
  }

  spawn(x, y, trailId) {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_TRAIL;
    p.x = p.px = x + (Math.random() - 0.5) * 10;
    p.y = p.py = y + (Math.random() - 0.5) * 10;
    p.life = 1;
    p.rot = Math.random() * Math.PI;
    p.alt = this.cursor % 2 === 0;
    if (trailId === "kar-izi") {
      p.vx = (Math.random() - 0.5) * 0.6;
      p.vy = 0.55 + Math.random() * 0.5;
      p.r = 3.2 + Math.random() * 1.4;
      p.decay = 0.042;
    } else if (trailId === "alev-izi") {
      p.vx = (Math.random() - 0.5) * 0.8;
      p.vy = -0.8 - Math.random() * 0.7;
      p.r = 3.0 + Math.random() * 1.5;
      p.decay = 0.055;
    } else {
      // yildiz-izi
      p.vx = (Math.random() - 0.5) * 0.7;
      p.vy = (Math.random() - 0.5) * 0.5;
      p.r = 3.0 + Math.random() * 1.4;
      p.decay = 0.048;
    }
    p.alive = true;
  }

  update() {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.px = p.x;
      p.py = p.y;
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) p.alive = false;
    }
  }

  forEach(fn) {
    for (const p of this.pool) if (p.alive) fn(p);
  }
}

/**
 * Genişleyen şok dalgası / halka efektleri (iniş, yaylı fırlatma, coin, duvar sekmesi).
 * Sabit havuzda tutulur, çalışma anında yeni nesne ayırmaz.
 */
const MAX_RINGS = 24;

export class Shockwaves {
  constructor() {
    this.pool = new Array(MAX_RINGS);
    for (let i = 0; i < MAX_RINGS; i++) {
      this.pool[i] = {
        x: 0, y: 0, r: 0, maxR: 20, scaleY: 1,
        color: "#a8e5f0", lineW: 2, life: 0, decay: 0.06, alive: false,
      };
    }
    this.cursor = 0;
  }

  clear() {
    for (const s of this.pool) s.alive = false;
  }

  spawn(x, y, color, opts = {}) {
    const s = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_RINGS;
    s.x = x;
    s.y = y;
    s.r = opts.startR ?? 4;
    s.maxR = opts.maxR ?? 28;
    s.scaleY = opts.scaleY ?? 1;
    s.color = color;
    s.lineW = opts.lineW ?? 2.2;
    s.life = 1;
    s.decay = opts.decay ?? 0.065;
    s.alive = true;
  }

  update() {
    for (const s of this.pool) {
      if (!s.alive) continue;
      s.life -= s.decay;
      s.r += (s.maxR - s.r) * 0.24;
      if (s.life <= 0) s.alive = false;
    }
  }

  forEach(fn) {
    for (const s of this.pool) if (s.alive) fn(s);
  }
}

/**
 * Yüksek hız / Buz Dalışı / Yaylı fırlatma / Duvar Zinciri sırasında
 * oyuncunun arkasında süzülen yarı saydam hayalet izler (afterimage).
 */
const MAX_GHOSTS = 10;

export class Afterimages {
  constructor() {
    this.pool = new Array(MAX_GHOSTS);
    for (let i = 0; i < MAX_GHOSTS; i++) {
      this.pool[i] = {
        x: 0, y: 0, face: 1, squash: 1, spin: 0,
        color: "#a8e5f0", life: 0, alive: false,
      };
    }
    this.cursor = 0;
  }

  clear() {
    for (const g of this.pool) g.alive = false;
  }

  spawn(player, color = "#a8e5f0") {
    const g = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_GHOSTS;
    g.x = player.x;
    g.y = player.y;
    g.face = player.face;
    g.squash = player.squash;
    g.spin = player.spinAngle || 0;
    g.color = color;
    g.life = 1;
    g.alive = true;
  }

  update() {
    for (const g of this.pool) {
      if (!g.alive) continue;
      g.life -= 0.1;
      if (g.life <= 0) g.alive = false;
    }
  }

  forEach(fn) {
    for (const g of this.pool) if (g.alive) fn(g);
  }
}
