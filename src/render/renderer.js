import { W, H, WALL } from "../game/config.js";
import { floorY } from "../game/tower.js";
import { drawCharacterVisual, drawTrailParticles } from "./cosmetics.js";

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

    const now = performance.now() / 1000;

    // 1) Alaca bölgesinde dalgalanan Kuzey Işıkları (Aurora)
    if (theme.name === "Alaca") {
      c.save();
      for (let b = 0; b < 2; b++) {
        c.beginPath();
        const baseY = 120 + b * 95;
        c.moveTo(WALL, baseY);
        for (let x = WALL; x <= W - WALL; x += 28) {
          const y = baseY + Math.sin(x * 0.018 + now * (0.7 + b * 0.3) + b) * 24;
          c.lineTo(x, y);
        }
        c.lineTo(W - WALL, baseY + 80);
        c.lineTo(WALL, baseY + 80);
        c.closePath();
        const ag = c.createLinearGradient(0, baseY - 24, 0, baseY + 80);
        ag.addColorStop(0, b === 0 ? "rgba(125,249,212,0.09)" : "rgba(185,174,252,0.08)");
        ag.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = ag;
        c.fill();
      }
      c.restore();
    }

    // 2) Parallax kule mimarisi — yüksek kemerli pencereler ve sütunlar (düşük kontrast)
    const archStep = 210;
    const archOff = ((-camY * 0.16) % archStep + archStep) % archStep;
    c.save();
    c.fillStyle = "rgba(255,255,255,0.025)";
    c.strokeStyle = "rgba(255,255,255,0.05)";
    c.lineWidth = 1;
    // Kenar sütun gölgeleri
    c.fillRect(WALL + 14, 0, 12, H);
    c.fillRect(W - WALL - 26, 0, 12, H);
    for (let ay = -archStep + archOff; ay < H + archStep; ay += archStep) {
      // Ortada yüksek sivri kule penceresi
      const pw = 92;
      const ph = 112;
      const px = W / 2 - pw / 2;
      c.beginPath();
      c.moveTo(px, ay + ph);
      c.lineTo(px, ay + 42);
      c.arc(W / 2, ay + 42, pw / 2, Math.PI, 0);
      c.lineTo(px + pw, ay + ph);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.restore();

    // 3) Paralaks yıldız alanı
    c.fillStyle = `rgba(255,255,255,${0.08 + intensity * 0.1})`;
    const off = (camY * 0.25) % 60;
    for (let gy = -60; gy < H + 60; gy += 60) {
      for (let gx = 0; gx < W; gx += 60) {
        const jx = (gx * 37 + gy * 11) % 43;
        const jy = (gx * 17 + gy * 29) % 37;
        c.fillRect(gx + jx * 0.9, gy - off + jy * 0.8, 2, 2);
      }
    }

    // 4) Bölgeye özgü yumuşak atmosfer parçacıkları (kar / kor / toz)
    c.save();
    const isRed = theme.name === "Kızıl";
    const isGold = theme.name === "Kavuk";
    c.fillStyle = isRed
      ? "rgba(255,155,95,0.28)"
      : isGold
        ? "rgba(255,215,120,0.22)"
        : "rgba(215,245,255,0.22)";
    for (let i = 0; i < 18; i++) {
      const seed = i * 97 + 13;
      const speedY = isRed ? -24 : 20; // Kızıl bölgede korlar yukarı süzülür
      const x = WALL + ((seed * 31 + Math.sin(now * 0.8 + i) * 18) % (W - WALL * 2));
      const rawY = (seed * 53 + now * speedY - camY * 0.35) % (H + 40);
      const y = ((rawY + H + 40) % (H + 40)) - 20;
      const r = 1.3 + (i % 3) * 0.6;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  /** Kule içinde oyuncunun rekor katını gösteren canlı altın eşik çizgisi. */
  recordLine(recordFloor, broken, camY, mode = "classic") {
    if (!recordFloor || recordFloor <= 0) return;
    const y = floorY(recordFloor) - camY;
    if (y < -28 || y > H + 28) return;

    const c = this.ctx;
    c.save();
    const col = broken ? "#7ef5b5" : "#ffd166";

    // Hafif altın şerit parlaklığı
    c.fillStyle = broken ? "rgba(126,245,181,0.08)" : "rgba(255,209,102,0.09)";
    c.fillRect(WALL, y - 6, W - WALL * 2, 12);

    // Kesikli rekor çizgisi
    c.strokeStyle = col;
    c.globalAlpha = 0.78;
    c.lineWidth = 1.5;
    c.setLineDash([7, 5]);
    c.beginPath();
    c.moveTo(WALL + 2, y);
    c.lineTo(W - WALL - 2, y);
    c.stroke();
    c.setLineDash([]);

    // Sağ üstte net etiket
    c.globalAlpha = 0.95;
    c.font = "700 11px 'Barlow Condensed', 'Arial Narrow', sans-serif";
    c.textAlign = "right";
    const text = broken
      ? "✓ REKOR GEÇİLDİ!"
      : mode === "daily"
        ? `★ GÜNÜN REKORU · ${recordFloor}. KAT`
        : `★ REKOR · ${recordFloor}. KAT`;
    c.fillStyle = col;
    c.fillText(text, W - WALL - 6, y - 6);
    c.restore();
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
      if (f.broken) continue;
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
      const shakeX = f.kind === "cracked" && f.cracking ? (Math.random() - 0.5) * 4 : 0;
      const bounceY = f.kind === "spring" ? (f.springBounce || 0) * 4 : 0;
      const fx = f.x + shakeX;
      const fy = y + bounceY;

      if (f.kind === "spring") {
        // Yaylı Buz: parlak altın-turkuaz şerit ve yukarı oklar
        c.fillStyle = "#1b4965";
        c.fillRect(fx, fy, f.w, h);
        const sg = c.createLinearGradient(0, fy, 0, fy + 7);
        sg.addColorStop(0, "#fff3b0");
        sg.addColorStop(0.5, "#ffd166");
        sg.addColorStop(1, "#ff9f1c");
        c.fillStyle = sg;
        c.fillRect(fx, fy, f.w, 7);
        c.fillStyle = "rgba(0,0,0,.35)";
        c.fillRect(fx, fy + h - 3, f.w, 3);

        // Yukarı fırlatma işaretleri
        c.fillStyle = "#102438";
        const count = Math.max(2, Math.floor(f.w / 34));
        for (let i = 0; i < count; i++) {
          const ax = fx + ((i + 0.5) * f.w) / count;
          c.beginPath();
          c.moveTo(ax, fy + 1.5);
          c.lineTo(ax + 4, fy + 6);
          c.lineTo(ax - 4, fy + 6);
          c.closePath();
          c.fill();
        }
      } else if (f.kind === "cracked") {
        // Çatlak Buz: açık kırılgan buz rengi + belirgin çatlak çizgileri
        const urgency = f.cracking ? 1 - f.crackTimer / 38 : 0;
        c.fillStyle = urgency > 0.5 ? "#5a3240" : "#2d5d7b";
        c.fillRect(fx, fy, f.w, h);
        c.fillStyle = urgency > 0.5 ? "#ffccd5" : "#e0f7ff";
        c.fillRect(fx, fy, f.w, 6);
        c.fillStyle = "rgba(0,0,0,.35)";
        c.fillRect(fx, fy + h - 3, f.w, 3);

        // Zikzak çatlak çizgileri
        c.strokeStyle = urgency > 0.5 ? "#ff5a5f" : "#0b2545";
        c.lineWidth = 1.4;
        c.beginPath();
        const segs = Math.max(2, Math.floor(f.w / 32));
        for (let i = 1; i <= segs; i++) {
          const cx = fx + (i * f.w) / (segs + 1);
          c.moveTo(cx - 4, fy);
          c.lineTo(cx + 2, fy + 5);
          c.lineTo(cx - 2, fy + h - 1);
        }
        c.stroke();
      } else if (f.kind === "moving") {
        // Kayar Kat: mor-mavi metalik ray ve kenar yön işaretleri
        c.fillStyle = "#3c366b";
        c.fillRect(fx, fy, f.w, h);
        const mg = c.createLinearGradient(0, fy, 0, fy + 6);
        mg.addColorStop(0, "#e2dcff");
        mg.addColorStop(1, "#9b8afb");
        c.fillStyle = mg;
        c.fillRect(fx, fy, f.w, 6);
        c.fillStyle = "rgba(0,0,0,.40)";
        c.fillRect(fx, fy + h - 3, f.w, 3);

        // Yan ok noktaları
        c.fillStyle = "#ffffff";
        c.fillRect(fx + 4, fy + 2, 4, 2);
        c.fillRect(fx + f.w - 8, fy + 2, 4, 2);
      } else {
        // Standart buz katı
        c.fillStyle = theme.floor;
        c.fillRect(fx, fy, f.w, h);

        const g = c.createLinearGradient(0, fy, 0, fy + h);
        g.addColorStop(0, theme.ice[0]);
        g.addColorStop(0.35, theme.ice[1]);
        g.addColorStop(1, theme.ice[2]);
        c.fillStyle = g;
        c.fillRect(fx, fy, f.w, 6);

        c.fillStyle = "rgba(0,0,0,.40)";
        c.fillRect(fx, fy + h - 3, f.w, 3);
      }

      if (f.safeContinue) {
        // Devam etme sonrası güvenli geniş kat parlaması
        c.fillStyle = "rgba(255,217,138,.9)";
        c.fillRect(fx, fy - 2, f.w, 2.5);
      }

      if (f.n % 50 === 0) {
        c.fillStyle = "rgba(255,179,71,.85)";
        c.fillRect(fx, fy - 2, f.w, 2);
        c.font = "700 11px 'Barlow Condensed', 'Arial Narrow', sans-serif";
        c.textAlign = "left";
        c.fillText(f.n + ". KAT", fx + 2, fy - 7);
      }

      // Blok üstündeki toplanabilir altın ve coin çizimi
      if (f.pickup && !f.pickup.collected) {
        drawPickup(c, f.pickup, camY);
      }
    }

    // Havada kavisli 3'lü altın/coin yayları
    if (tower.arcs) {
      for (const arc of tower.arcs) {
        const ay = arc.y - camY;
        if (ay < -60 || ay > H + 60) continue;
        const anyLeft = arc.items.some((p) => !p.collected);
        if (!anyLeft) continue;

        // Kavis rehber çizgisi (çok hafif altın nokta çizgi)
        c.save();
        c.strokeStyle = "rgba(255,215,0,0.18)";
        c.lineWidth = 1.2;
        c.setLineDash([4, 5]);
        c.beginPath();
        c.moveTo(arc.items[0].x, arc.items[0].y - camY);
        c.quadraticCurveTo(
          arc.items[1].x,
          arc.items[1].y - camY - 12,
          arc.items[2].x,
          arc.items[2].y - camY
        );
        c.stroke();
        c.restore();

        for (const p of arc.items) {
          if (!p.collected) drawPickup(c, p, camY);
        }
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

  /** Kozmetik izini katlardan önce çizer; böylece platformlar asla kapanmaz. */
  trail(trail, trailId, camY, alpha) {
    drawTrailParticles(this.ctx, trail, trailId, camY, alpha);
  }

  player(p, camY, alpha, cosmetics = null, opts = {}) {
    const c = this.ctx;
    const x = p.renderX(alpha);
    const y = p.renderY(alpha) - camY;
    const sq = p.squash;
    const bw = p.w / sq;
    const bh = p.h * sq;

    c.save();
    c.translate(x, y);

    // Buz Dalışı sırasında yukarı doğru keskin düşüş çizgileri
    if (p.diving) {
      c.strokeStyle = "rgba(205,242,250,.72)";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-7, -bh * 0.55);
      c.lineTo(-7, -bh * 1.25);
      c.moveTo(0, -bh * 0.65);
      c.lineTo(0, -bh * 1.45);
      c.moveTo(7, -bh * 0.55);
      c.lineTo(7, -bh * 1.25);
      c.stroke();
    }

    c.scale(p.face, 1);
    // Koşarken yatay hıza orantılı hafif öne eğilme
    const tilt = Math.min(0.2, Math.abs(p.vx) * 0.02);
    if (tilt > 0.01) c.rotate(tilt);

    const look = p.look || { body: "#e8543f", skin: "#f5c9a0", hat: "#2f6f8f", hatStyle: "cap" };
    const run = p.onGround ? Math.sin(p.runPhase) * 4 : -3;
    const mood =
      opts.mood ||
      (p.vy > 11 && !p.diving
        ? "falling"
        : p.vy < -13 || opts.comboActive
          ? "excited"
          : p.power > 0.6
            ? "fast"
            : "normal");
    const overdrive = (p.wallChain || 0) >= 2 && (p.wallChainTimer || 0) > 0;

    drawCharacterVisual(c, look, cosmetics, bw, bh, {
      run,
      phase: p.runPhase,
      mood,
      overdrive,
    });

    c.restore();

    // Oyun başında karakterin kısa açılış repliği balonu
    const quote = opts.openingQuote;
    if (quote && quote.text && quote.timer > 0) {
      const fade = Math.min(1, quote.timer / 24);
      c.save();
      c.globalAlpha = fade;
      c.font = "700 12px 'Barlow Condensed', 'Arial Narrow', sans-serif";
      const tw = c.measureText(quote.text).width;
      const pw = tw + 18;
      const ph = 22;
      const bx = Math.max(WALL + 6, Math.min(W - WALL - pw - 6, x - pw / 2));
      const by = y - bh - 26;
      c.fillStyle = "rgba(11,26,42,0.88)";
      roundRect(c, bx, by, pw, ph, 9);
      c.fill();
      c.strokeStyle = "rgba(168,229,240,0.45)";
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = "#ffd98a";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(quote.text, bx + pw / 2, by + ph / 2 + 0.5);
      c.restore();
    }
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

/** Blok üstündeki toplanabilir altın veya coin'i hafif salınımla çizer. */
function drawPickup(c, p, camY) {
  const t = performance.now() / 280 + p.phase;
  const bob = Math.sin(t) * 2.4;
  const spin = 0.55 + Math.abs(Math.cos(t * 0.8)) * 0.45; // dönme hissi
  const x = p.x;
  const y = p.y - camY + bob;
  const isGold = p.type === "gold";
  const r = p.r;

  c.save();
  c.translate(x, y);

  // Hafif parlama halkası
  c.fillStyle = isGold ? "rgba(255,215,0,.22)" : "rgba(168,229,240,.18)";
  c.beginPath();
  c.arc(0, 0, r + 3.5, 0, Math.PI * 2);
  c.fill();

  // Sikke gövdesi
  c.scale(spin, 1);
  c.fillStyle = isGold ? "#ffb703" : "#7fc9dc";
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();

  // İç halka
  c.fillStyle = isGold ? "#ffd966" : "#cdf2fa";
  c.beginPath();
  c.arc(0, 0, r * 0.66, 0, Math.PI * 2);
  c.fill();

  // Altında belirgin yıldız/parıltı izi, coin'de dikey parlama
  c.fillStyle = isGold ? "#9c5700" : "#1d5b73";
  if (isGold) {
    c.fillRect(-1.4, -r * 0.42, 2.8, r * 0.84);
    c.fillRect(-r * 0.34, -1.2, r * 0.68, 2.4);
  } else {
    c.fillRect(-1.2, -r * 0.36, 2.4, r * 0.72);
  }

  c.strokeStyle = isGold ? "#fff6c2" : "#ffffff";
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.stroke();

  c.restore();
}

/** Karakter ve mağaza önizlemesi için sabit duran çizim. */
export function drawCharacterPreview(c, x, y, look, scale = 1.6, dim = false, cosmetics = null) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.globalAlpha = dim ? 0.28 : 1;

  drawCharacterVisual(c, look, cosmetics, 22, 30, { run: 1.5, phase: performance.now() / 220 });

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
