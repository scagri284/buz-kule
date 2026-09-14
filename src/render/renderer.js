import { W, H, WALL } from "../game/config.js";

/**
 * Çizim katmanı. Oyun durumunu okur, hiçbir şeyini değiştirmez.
 *
 * Mantıksal çözünürlük sabit (400x700); gerçek piksel boyutu cihaza göre
 * ölçekleniyor. Böylece fizik her ekranda birebir aynı davranıyor —
 * bir telefonda daha kolay, tablette daha zor olmuyor.
 */

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.scale = 1;
    this.resize();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.scale = this.canvas.width / W;
  }

  begin(shake) {
    const c = this.ctx;
    c.save();
    c.scale(this.scale, this.scale);
    if (shake > 0.2) {
      c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
  }

  end() {
    this.ctx.restore();
  }

  backdrop(theme, camY, intensity) {
    const c = this.ctx;
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, theme.sky[0]);
    g.addColorStop(0.55, theme.sky[1]);
    g.addColorStop(1, theme.sky[2]);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    // paralaks yıldız/kar alanı — kameradan yavaş kayar, derinlik verir
    c.fillStyle = `rgba(255,255,255,${0.08 + intensity * 0.1})`;
    const off = (camY * 0.25) % 60;
    for (let gy = -60; gy < H + 60; gy += 60) {
      for (let gx = 0; gx < W; gx += 60) {
        const jx = (gx * 37 + gy * 11) % 43;
        const jy = (gx * 17 + gy * 29) % 37;
        c.fillRect(gx + jx * 0.9, gy - off + jy * 0.8, 2, 2);
      }
    }
  }

  walls(theme, camY) {
    const c = this.ctx;
    c.fillStyle = theme.wall;
    c.fillRect(0, 0, WALL, H);
    c.fillRect(W - WALL, 0, WALL, H);

    // tuğla çizgileri dünya koordinatında kayar — hız hissini güçlendirir
    const brick = 26;
    const off = ((-camY % brick) + brick) % brick;
    c.strokeStyle = "rgba(255,255,255,.10)";
    c.lineWidth = 1;
    c.beginPath();
    for (let y = -brick + off; y < H + brick; y += brick) {
      c.moveTo(0, y + 0.5);
      c.lineTo(WALL, y + 0.5);
      c.moveTo(W - WALL, y + 0.5);
      c.lineTo(W, y + 0.5);
    }
    c.stroke();

    c.fillStyle = "rgba(255,255,255,.09)";
    c.fillRect(WALL - 2, 0, 2, H);
    c.fillRect(W - WALL, 0, 2, H);
  }

  floors(tower, theme, camY) {
    const c = this.ctx;
    for (const f of tower.floors) {
      const y = f.y - camY;
      if (y < -40 || y > H + 46) continue;

      if (f.ground) {
        c.fillStyle = theme.floor;
        c.fillRect(0, y, W, H - y + 60);
        c.fillStyle = theme.ice[1];
        c.fillRect(0, y, W, 5);
        c.fillStyle = "rgba(0,0,0,.42)";
        c.font = "600 13px 'Barlow Condensed', 'Arial Narrow', sans-serif";
        c.textAlign = "center";
        c.fillText("HIZLAN, SONRA ZIPLA", W / 2, y + 34);
        continue;
      }

      const h = 13;
      c.fillStyle = theme.floor;
      c.fillRect(f.x, y, f.w, h);

      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, theme.ice[0]);
      g.addColorStop(0.35, theme.ice[1]);
      g.addColorStop(1, theme.ice[2]);
      c.fillStyle = g;
      c.fillRect(f.x, y, f.w, 6);

      c.fillStyle = "rgba(0,0,0,.40)";
      c.fillRect(f.x, y + h - 3, f.w, 3);

      if (f.n % 50 === 0) {
        c.fillStyle = "rgba(255,179,71,.85)";
        c.fillRect(f.x, y - 2, f.w, 2);
        c.font = "700 11px 'Barlow Condensed', 'Arial Narrow', sans-serif";
        c.textAlign = "left";
        c.fillText(f.n + ". KAT", f.x + 2, y - 7);
      }
    }
  }

  speedLines(lines, camY) {
    const c = this.ctx;
    c.strokeStyle = "rgba(255,217,138,.55)";
    c.lineWidth = 2;
    for (const s of lines.items) {
      c.globalAlpha = s.life * 0.8;
      c.beginPath();
      c.moveTo(s.x, s.y - camY);
      c.lineTo(s.x + s.len * s.dir, s.y - camY);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  particles(particles, camY, alpha) {
    const c = this.ctx;
    particles.forEach((p) => {
      c.globalAlpha = Math.max(0, p.life);
      c.fillStyle = p.color;
      const x = p.px + (p.x - p.px) * alpha;
      const y = p.py + (p.y - p.py) * alpha;
      c.fillRect(x - p.r / 2, y - camY - p.r / 2, p.r, p.r);
    });
    c.globalAlpha = 1;
  }

  player(p, camY, alpha) {
    const c = this.ctx;
    const x = p.renderX(alpha);
    const y = p.renderY(alpha) - camY;
    const sq = p.squash;
    const bw = p.w / sq;
    const bh = p.h * sq;

    c.save();
    c.translate(x, y);

    c.fillStyle = "rgba(0,0,0,.35)";
    c.beginPath();
    c.ellipse(0, bh / 2 + 2, bw * 0.5, 3, 0, 0, Math.PI * 2);
    c.fill();

    c.scale(p.face, 1);

    const look = p.look || { body: "#e8543f", skin: "#f5c9a0", hat: "#2f6f8f", hatStyle: "cap" };

    const run = p.onGround ? Math.sin(p.runPhase) * 4 : -3;
    c.strokeStyle = "#2b4b63";
    c.lineWidth = 4;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-3, bh / 2 - 8);
    c.lineTo(-3 + run, bh / 2);
    c.moveTo(3, bh / 2 - 8);
    c.lineTo(3 - run, bh / 2);
    c.stroke();

    c.fillStyle = look.body;
    roundRect(c, -bw * 0.34, -bh * 0.1, bw * 0.68, bh * 0.52, 4);
    c.fill();

    c.fillStyle = look.skin;
    c.beginPath();
    c.arc(0, -bh * 0.32, bw * 0.5, 0, Math.PI * 2);
    c.fill();

    drawHat(c, look, bw, bh);

    c.fillStyle = "#12263a";
    c.beginPath();
    c.arc(bw * 0.18, -bh * 0.3, 2.1, 0, Math.PI * 2);
    c.fill();

    c.restore();
  }

  dangerBand() {
    const c = this.ctx;
    const g = c.createLinearGradient(0, H - 70, 0, H);
    g.addColorStop(0, "rgba(255,90,95,0)");
    g.addColorStop(1, "rgba(255,90,95,.30)");
    c.fillStyle = g;
    c.fillRect(0, H - 70, W, 70);
  }

  popups(popups) {
    const c = this.ctx;
    c.textAlign = "center";
    for (const u of popups.items) {
      c.save();
      c.globalAlpha = Math.max(0, Math.min(1, u.life * 1.6));
      if (u.big) {
        const s = 1 + (1 - u.life) * 0.25;
        c.translate(W / 2, H * 0.34 + u.y);
        c.scale(s, s);
        c.fillStyle = "rgba(0,0,0,.55)";
        c.font = "28px 'Bungee', Impact, sans-serif";
        c.fillText(u.text, 2, 3);
        c.fillStyle = u.color;
        c.fillText(u.text, 0, 0);
      } else {
        c.fillStyle = u.color;
        c.font = "700 22px 'Barlow Condensed', 'Arial Narrow', sans-serif";
        c.fillText(u.text, W / 2, H * 0.44 + u.y);
      }
      c.restore();
    }
  }
}

export function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** Karakteri ayıran tek görsel öge şapka — silüetten tanınabilmeli. */
function drawHat(c, look, bw, bh) {
  c.fillStyle = look.hat;
  if (look.hatStyle === "cap") {
    c.beginPath();
    c.arc(0, -bh * 0.36, bw * 0.51, Math.PI, 0);
    c.fill();
    c.fillRect(-bw * 0.1, -bh * 0.4, bw * 0.62, 4);
  } else if (look.hatStyle === "beanie") {
    c.beginPath();
    c.arc(0, -bh * 0.39, bw * 0.52, Math.PI, 0);
    c.fill();
    c.fillRect(-bw * 0.54, -bh * 0.41, bw * 1.08, 5);
  } else if (look.hatStyle === "crown") {
    const w = bw * 0.5;
    const top = -bh * 0.52;
    const base = -bh * 0.43;
    c.beginPath();
    c.moveTo(-w, base);
    c.lineTo(-w, top + 4);
    c.lineTo(-w * 0.45, base - 3);
    c.lineTo(0, top - 3);
    c.lineTo(w * 0.45, base - 3);
    c.lineTo(w, top + 4);
    c.lineTo(w, base);
    c.closePath();
    c.fill();
  }
  // "none": şapkasız — Bulut'un beyaz silüeti zaten ayırt edici
}

/** Karakter seçim ekranı için sabit duran önizleme. */
export function drawCharacterPreview(c, x, y, look, scale = 1.6, dim = false) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.globalAlpha = dim ? 0.28 : 1;

  const bw = 22;
  const bh = 30;

  c.fillStyle = "rgba(0,0,0,.3)";
  c.beginPath();
  c.ellipse(0, bh / 2 + 2, bw * 0.5, 3, 0, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = "#2b4b63";
  c.lineWidth = 4;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-3, bh / 2 - 8);
  c.lineTo(-4, bh / 2);
  c.moveTo(3, bh / 2 - 8);
  c.lineTo(4, bh / 2);
  c.stroke();

  c.fillStyle = look.body;
  roundRect(c, -bw * 0.34, -bh * 0.1, bw * 0.68, bh * 0.52, 4);
  c.fill();

  c.fillStyle = look.skin;
  c.beginPath();
  c.arc(0, -bh * 0.32, bw * 0.5, 0, Math.PI * 2);
  c.fill();

  drawHat(c, look, bw, bh);

  c.fillStyle = "#12263a";
  c.beginPath();
  c.arc(bw * 0.18, -bh * 0.3, 2.1, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = 1;
  c.restore();
}

/** Öğretici metni — oyunu durdurmadan, alt bantta. */
export function drawTutorial(c, text, progress, fade) {
  if (!text) return;
  c.save();
  c.globalAlpha = Math.min(fade, 1);

  const boxH = 54;
  const y = H - 150;
  c.fillStyle = "rgba(4,9,14,.82)";
  roundRect(c, 24, y, W - 48, boxH, 12);
  c.fill();
  c.strokeStyle = "rgba(255,179,71,.45)";
  c.lineWidth = 1.5;
  c.stroke();

  c.textAlign = "center";
  c.fillStyle = "#ffd98a";
  c.font = "600 15px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  c.fillText(text, W / 2, y + 26);

  // adım noktaları
  const dots = progress.total;
  const dw = 8;
  const totalW = dots * dw + (dots - 1) * 6;
  let dx = W / 2 - totalW / 2;
  for (let i = 0; i < dots; i++) {
    c.fillStyle = i < progress.current ? "#ffb347" : "rgba(255,255,255,.2)";
    c.beginPath();
    c.arc(dx + dw / 2, y + 40, 3, 0, Math.PI * 2);
    c.fill();
    dx += dw + 6;
  }

  c.restore();
}
