import { W, H, WALL, FLOOR_STYLE_STEP, floorStyleFor } from "../game/config.js";
import { floorY } from "../game/tower.js";
import { drawCharacterVisual, drawTrailParticles } from "./cosmetics.js";
import { createTextures } from "./textures.js";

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
    this.textures = createTextures(this.ctx);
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

    // 2) Parallax kule mimarisi — yüksek kemerli pencereler, iç gölge ve sütunlar
    const archStep = 210;
    const archOff = ((-camY * 0.16) % archStep + archStep) % archStep;
    c.save();
    // Hafif taş/buz arka plan dokusu
    if (this.textures?.grainPattern) {
      c.save();
      c.translate(0, ((-camY * 0.12) % 64 + 64) % 64);
      c.fillStyle = this.textures.grainPattern;
      c.fillRect(0, -64, W, H + 128);
      c.restore();
    }

    // Kenar sütunları ve yan gölgeleri
    c.fillStyle = "rgba(255,255,255,0.03)";
    c.fillRect(WALL + 14, 0, 12, H);
    c.fillRect(W - WALL - 26, 0, 12, H);
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.fillRect(WALL + 26, 0, 5, H);
    c.fillRect(W - WALL - 31, 0, 5, H);

    for (let ay = -archStep + archOff; ay < H + archStep; ay += archStep) {
      // Ortada yüksek sivri kule penceresi + yumuşak iç gölge
      const pw = 92;
      const ph = 112;
      const px = W / 2 - pw / 2;
      c.beginPath();
      c.moveTo(px, ay + ph);
      c.lineTo(px, ay + 42);
      c.arc(W / 2, ay + 42, pw / 2, Math.PI, 0);
      c.lineTo(px + pw, ay + ph);
      c.closePath();
      const wg = c.createLinearGradient(0, ay, 0, ay + ph);
      wg.addColorStop(0, "rgba(0,0,0,0.22)");
      wg.addColorStop(0.65, "rgba(255,255,255,0.035)");
      wg.addColorStop(1, "rgba(255,255,255,0.06)");
      c.fillStyle = wg;
      c.fill();
      c.strokeStyle = "rgba(255,255,255,0.06)";
      c.lineWidth = 1.2;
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

    // Prosedürel taş/buz tuğla dokusu dünya koordinatında kayar
    if (this.textures?.wallPattern) {
      const tileH = 52;
      const off = ((-camY % tileH) + tileH) % tileH;
      c.save();
      c.translate(0, off - tileH);
      c.fillStyle = this.textures.wallPattern;
      c.fillRect(0, 0, WALL, H + tileH * 2);
      c.fillRect(W - WALL, 0, WALL, H + tileH * 2);
      c.restore();
    }

    // Duvarların iç kenar parlaması
    c.fillStyle = "rgba(255,255,255,.13)";
    c.fillRect(WALL - 2, 0, 2, H);
    c.fillRect(W - WALL, 0, 2, H);

    // Duvarların kule içine düşürdüğü yumuşak derinlik gölgesi (ambient occlusion)
    const leftSh = c.createLinearGradient(WALL, 0, WALL + 18, 0);
    leftSh.addColorStop(0, "rgba(0,0,0,0.42)");
    leftSh.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = leftSh;
    c.fillRect(WALL, 0, 18, H);

    const rightSh = c.createLinearGradient(W - WALL, 0, W - WALL - 18, 0);
    rightSh.addColorStop(0, "rgba(0,0,0,0.42)");
    rightSh.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = rightSh;
    c.fillRect(W - WALL - 18, 0, 18, H);
  }

  floors(tower, theme, camY) {
    const c = this.ctx;
    for (const f of tower.floors) {
      if (f.broken) continue;
      const y = f.y - camY;
      if (y < -40 || y > H + 46) continue;

      if (f.ground) {
        const gStyle = floorStyleFor(0);
        c.fillStyle = gStyle.body;
        c.fillRect(0, y, W, H - y + 60);
        // Zemin taş blok dokusu
        if (this.textures?.groundPattern) {
          c.save();
          c.translate(0, y);
          c.fillStyle = this.textures.groundPattern;
          c.fillRect(0, 0, W, H - y + 60);
          c.restore();
        }
        // Zemin üst ince kar/taş şeridi ve yumuşak alt gölge
        c.fillStyle = gStyle.top[0];
        c.fillRect(0, y, W, 2.5);
        c.fillStyle = gStyle.top[1];
        c.fillRect(0, y + 2.5, W, 3.5);
        const gSh = c.createLinearGradient(0, y + 6, 0, y + 24);
        gSh.addColorStop(0, "rgba(0,0,0,0.34)");
        gSh.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = gSh;
        c.fillRect(0, y + 6, W, 18);

        c.fillStyle = "rgba(219,238,247,.38)";
        c.font = "600 13px 'Barlow Condensed', 'Arial Narrow', sans-serif";
        c.textAlign = "center";
        c.fillText("HIZLAN, SONRA ZIPLA", W / 2, y + 36);
        continue;
      }

      const h = 13;
      const shakeX = f.kind === "cracked" && f.cracking ? (Math.random() - 0.5) * 4 : 0;
      const bounceY = (f.kind === "spring" ? (f.springBounce || 0) * 4 : 0) + (f.landDip || 0);
      const fx = f.x + shakeX;
      const fy = y + bounceY;

      // Platformun arka plana düşürdüğü yumuşak derinlik gölgesi
      c.fillStyle = "rgba(0,0,0,0.34)";
      roundRect(c, fx + 3, fy + 6, f.w, h + 2, 4);
      c.fill();
      c.fillStyle = "rgba(0,0,0,0.16)";
      roundRect(c, fx + 6, fy + 10, f.w - 2, h, 5);
      c.fill();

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
        // Çatlak Buz: açık kırılgan buz rengi + kristal doku + belirgin çatlak çizgileri
        const urgency = f.cracking ? 1 - f.crackTimer / 38 : 0;
        c.fillStyle = urgency > 0.5 ? "#5a3240" : "#2d5d7b";
        c.fillRect(fx, fy, f.w, h);
        c.fillStyle = urgency > 0.5 ? "#ffccd5" : "#e0f7ff";
        c.fillRect(fx, fy, f.w, 6);
        if (this.textures?.icePattern) {
          c.save();
          c.translate(fx, fy);
          c.fillStyle = this.textures.icePattern;
          c.fillRect(0, 0, f.w, h - 2);
          c.restore();
        }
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
        // Kayar Kat: mor-mavi metalik ray + kristal doku ve kenar yön işaretleri
        c.fillStyle = "#3c366b";
        c.fillRect(fx, fy, f.w, h);
        const mg = c.createLinearGradient(0, fy, 0, fy + 6);
        mg.addColorStop(0, "#e2dcff");
        mg.addColorStop(1, "#9b8afb");
        c.fillStyle = mg;
        c.fillRect(fx, fy, f.w, 6);
        if (this.textures?.icePattern) {
          c.save();
          c.translate(fx, fy);
          c.fillStyle = this.textures.icePattern;
          c.fillRect(0, 0, f.w, h - 2);
          c.restore();
        }
        c.fillStyle = "rgba(0,0,0,.40)";
        c.fillRect(fx, fy + h - 3, f.w, 3);

        // Yan ok noktaları
        c.fillStyle = "#ffffff";
        c.fillRect(fx + 4, fy + 2, 4, 2);
        c.fillRect(fx + f.w - 8, fy + 2, 4, 2);
      } else {
        // Her 15 katta bir değişen taban malzemesi (Kaya → Ahşap → Buz → Kristal → Çelik → Obsidyen → Mermer)
        const st = floorStyleFor(f.n);
        c.fillStyle = st.body;
        c.fillRect(fx, fy, f.w, h);

        const g = c.createLinearGradient(0, fy, 0, fy + h);
        g.addColorStop(0, st.top[0]);
        g.addColorStop(0.35, st.top[1]);
        g.addColorStop(1, st.top[2]);
        c.fillStyle = g;
        c.fillRect(fx, fy, f.w, 6);

        // Malzemeye özel prosedürel yüzey dokusu
        const pat =
          st.id === "stone" || st.id === "obsidian"
            ? this.textures?.stonePattern
            : st.id === "wood"
              ? this.textures?.woodPattern
              : st.id === "steel"
                ? this.textures?.steelPattern
                : this.textures?.icePattern;
        if (pat) {
          c.save();
          c.translate(fx, fy);
          c.fillStyle = pat;
          c.fillRect(0, 0, f.w, h - 2);
          c.restore();
        }

        // Üst kenarda ince ışık şeridi
        c.fillStyle = st.id === "obsidian" ? "rgba(255,130,80,0.30)" : "rgba(255,255,255,0.36)";
        c.fillRect(fx + 1, fy, f.w - 2, 1.4);

        c.fillStyle = "rgba(0,0,0,.40)";
        c.fillRect(fx, fy + h - 3, f.w, 3);

        // Malzemeye özgü küçük ayırt edici detaylar
        if (st.id === "wood") {
          // Kalas uçlarında küçük çivi başları
          c.fillStyle = "#2b1b10";
          c.fillRect(fx + 6, fy + 4, 2.2, 2.2);
          c.fillRect(fx + f.w - 8.2, fy + 4, 2.2, 2.2);
        } else if (st.id === "steel") {
          // Perçin noktaları
          c.fillStyle = "rgba(225,245,255,0.65)";
          for (let rx = fx + 8; rx < fx + f.w - 6; rx += 22) {
            c.fillRect(rx, fy + 7.5, 2, 2);
          }
        } else if (st.id === "obsidian") {
          // Alt kenarda parlayan kızıl kor şeridi
          c.fillStyle = "rgba(255,107,53,0.75)";
          c.fillRect(fx + 6, fy + h - 2.2, f.w - 12, 1.8);
        } else if (st.id === "marble") {
          // Altın şerit süsü
          c.fillStyle = "rgba(255,209,102,0.85)";
          c.fillRect(fx + 2, fy + 5.5, f.w - 4, 1.6);
        } else if (st.id === "ice" || st.id === "crystal") {
          // Alt kenarda ince buz/kristal sarkıtları
          c.fillStyle = st.top[2];
          c.globalAlpha = 0.58;
          const icicles = Math.min(4, Math.floor(f.w / 36));
          for (let i = 0; i < icicles; i++) {
            const ix = fx + 14 + ((f.n * 29 + i * 37) % Math.max(8, Math.floor(f.w - 28)));
            const il = 3 + ((f.n + i) % 4);
            c.beginPath();
            c.moveTo(ix - 2.5, fy + h);
            c.lineTo(ix, fy + h + il);
            c.lineTo(ix + 2.5, fy + h);
            c.closePath();
            c.fill();
          }
          c.globalAlpha = 1;
        }
      }

      if (f.safeContinue) {
        // Devam etme sonrası güvenli geniş kat parlaması
        c.fillStyle = "rgba(255,217,138,.9)";
        c.fillRect(fx, fy - 2, f.w, 2.5);
      }

      // Her 15. katta yeni taban eşiği etiketi (50. katta büyük eşik korunur)
      if (f.n % 50 === 0) {
        c.fillStyle = "rgba(255,179,71,.90)";
        c.fillRect(fx, fy - 2, f.w, 2);
        c.font = "700 11px 'Barlow Condensed', 'Arial Narrow', sans-serif";
        c.textAlign = "left";
        c.fillText(`${f.n}. KAT · ${floorStyleFor(f.n).name.toUpperCase()}`, fx + 2, fy - 7);
      } else if (f.n > 0 && f.n % FLOOR_STYLE_STEP === 0) {
        const st = floorStyleFor(f.n);
        c.fillStyle = st.accent;
        c.globalAlpha = 0.85;
        c.fillRect(fx, fy - 1.5, f.w, 1.5);
        c.font = "700 10px 'Barlow Condensed', 'Arial Narrow', sans-serif";
        c.textAlign = "left";
        c.fillText(`${f.n}. KAT · ${st.name.toUpperCase()}`, fx + 2, fy - 6);
        c.globalAlpha = 1;
      }

      // Blok üstündeki toplanabilir altın ve coin çizimi + zemin gölgesi
      if (f.pickup && !f.pickup.collected) {
        drawPickup(c, f.pickup, camY, fy);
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

  /** Genişleyen şok dalgası / halka efektleri. */
  shockwaves(shockwaves, camY) {
    if (!shockwaves) return;
    const c = this.ctx;
    c.save();
    shockwaves.forEach((s) => {
      c.globalAlpha = Math.max(0, s.life * 0.72);
      c.strokeStyle = s.color;
      c.lineWidth = s.lineW * (0.4 + s.life * 0.6);
      c.beginPath();
      c.ellipse(s.x, s.y - camY, s.r, s.r * s.scaleY, 0, 0, Math.PI * 2);
      c.stroke();
    });
    c.restore();
  }

  /** Yüksek aksiyon anlarında oyuncunun arkasında kalan hayalet silüetler. */
  afterimages(afterimages, camY) {
    if (!afterimages) return;
    const c = this.ctx;
    c.save();
    afterimages.forEach((g) => {
      const bw = 22 / g.squash;
      const bh = 30 * g.squash;
      c.save();
      c.translate(g.x, g.y - camY);
      c.scale(g.face, 1);
      if (g.spin) c.rotate(g.spin);
      c.globalAlpha = Math.max(0, g.life * 0.24);
      c.fillStyle = g.color;
      roundRect(c, -bw * 0.36, -bh * 0.1, bw * 0.72, bh * 0.52, 4);
      c.fill();
      c.beginPath();
      c.arc(0, -bh * 0.32, bw * 0.48, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });
    c.restore();
  }

  /** Rekor veya bölge geçişinde kısa, yumuşak ışık parlaması. */
  screenFlash(flash) {
    if (!flash || flash.alpha <= 0.005) return;
    const c = this.ctx;
    c.save();
    c.globalAlpha = flash.alpha;
    c.fillStyle = flash.color;
    c.fillRect(0, 0, W, H);
    c.restore();
  }

  /**
   * Oyuncunun altındaki en yakın kata gerçek zamanlı iniş gölgesi düşürür.
   * Hem 3D derinlik katar hem de havadayken tam nereye ineceğini görmeyi kolaylaştırır.
   */
  playerDropShadow(p, tower, camY, alpha) {
    if (!tower) return;
    const px = p.renderX(alpha);
    const py = p.renderY(alpha);
    const feetY = py + p.h / 2;

    let bestFloor = null;
    let bestDist = 260;
    for (const f of tower.floors) {
      if (f.broken) continue;
      if (px + p.w * 0.4 < f.x || px - p.w * 0.4 > f.x + f.w) continue;
      const dist = f.y - feetY;
      if (dist >= -4 && dist < bestDist) {
        bestDist = dist;
        bestFloor = f;
      }
    }
    if (!bestFloor) return;

    const c = this.ctx;
    const t = Math.max(0, 1 - bestDist / 260); // kata yaklaştıkça gölge koyulaşıp netleşir
    const rx = (5 + t * 8.5);
    const ry = (1.6 + t * 2.2);
    const sy = bestFloor.y + (bestFloor.landDip || 0) - camY + 1.5;

    c.save();
    c.fillStyle = `rgba(0,0,0,${(0.12 + t * 0.38).toFixed(3)})`;
    c.beginPath();
    c.ellipse(px, sy, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  player(p, camY, alpha, cosmetics = null, opts = {}) {
    const c = this.ctx;
    if (opts.tower) {
      this.playerDropShadow(p, opts.tower, camY, alpha);
    }
    const x = p.renderX(alpha);
    // Koşuda hafif dikey sekme + dururken sakin nefes alma animasyonu
    const isRunning = p.onGround && Math.abs(p.vx) > 0.35;
    const walkBob = isRunning ? -Math.abs(Math.sin(p.runPhase)) * 2.2 : 0;
    const breath = p.onGround && !isRunning ? Math.sin(performance.now() / 420) * 0.028 : 0;
    // Üzerinde durduğu platform inişte hafif esnediyse ayaklar platforma yapışık kalsın
    const floorDip = p.onGround && p.groundFloor ? p.groundFloor.landDip || 0 : 0;
    const y = p.renderY(alpha) - camY + walkBob + floorDip;
    const sq = p.squash + breath;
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
    // Havada takla varsa 360° dön; yoksa yatay hıza orantılı hafif öne eğilme
    if ((p.spinAngle || 0) > 0) {
      c.rotate(p.spinAngle);
    } else {
      const tilt = Math.min(0.2, Math.abs(p.vx) * 0.02);
      if (tilt > 0.01) c.rotate(tilt);
    }

    const look = p.look || { body: "#e8543f", skin: "#f5c9a0", hat: "#2f6f8f", hatStyle: "cap" };
    const run = p.onGround ? Math.sin(p.runPhase) * 4.5 : -3;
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
      vy: p.vy,
      onGround: p.onGround,
      diving: p.diving,
      showShadow: !opts.tower, // gerçek zamanlı zemin gölgesi çizildiyse ikiz gölge olmasın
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

  /** Dikey Rüzgâr Sütunları — katlardan önce çizilir ki platformları kapatmasın. */
  updrafts(tower, camY) {
    if (!tower?.updrafts?.length) return;
    const c = this.ctx;
    const now = performance.now() / 1000;

    c.save();
    for (const u of tower.updrafts) {
      const y = u.y - camY;
      if (y + u.h < -30 || y > H + 30) continue;

      // Yumuşak turkuaz dikey hava sütunu
      const g = c.createLinearGradient(0, y + u.h, 0, y);
      g.addColorStop(0, "rgba(126,242,255,0.02)");
      g.addColorStop(0.5, "rgba(126,242,255,0.11)");
      g.addColorStop(1, "rgba(126,242,255,0.01)");
      c.fillStyle = g;
      c.fillRect(u.x, y, u.w, u.h);

      // Sütun içinde yukarı akan rüzgâr çizgileri
      c.strokeStyle = "rgba(190,250,255,0.42)";
      c.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const lx = u.x + 12 + i * 14;
        const cycle = ((now * 95 + i * 48 + u.phase * 20) % u.h);
        const ly = y + u.h - cycle;
        const seg = Math.min(26, ly - y);
        if (seg > 4) {
          c.beginPath();
          c.moveTo(lx + Math.sin(now * 4 + i) * 2.5, ly);
          c.lineTo(lx - Math.sin(now * 4 + i) * 2.5, ly - seg);
          c.stroke();
        }
      }
    }
    c.restore();
  }

  /** Kule içinde fırtınayı geri iten sıcak turuncu Ateş Fenerleri. */
  lanterns(tower, camY) {
    if (!tower?.lanterns?.length) return;
    const c = this.ctx;
    const now = performance.now() / 240;

    c.save();
    for (const l of tower.lanterns) {
      if (l.collected) continue;
      const bob = Math.sin(now + l.phase) * 2.5;
      const x = l.x;
      const y = l.y - camY + bob;
      if (y < -40 || y > H + 40) continue;

      const pulse = 0.85 + Math.sin(now * 1.9 + l.phase) * 0.15;

      // Geniş sıcak ışık halesi (buz kulede uzaktan hemen seçilir)
      const glow = c.createRadialGradient(x, y, 2, x, y, 30 * pulse);
      glow.addColorStop(0, "rgba(255,195,85,0.46)");
      glow.addColorStop(0.55, "rgba(255,120,40,0.16)");
      glow.addColorStop(1, "rgba(255,100,30,0)");
      c.fillStyle = glow;
      c.beginPath();
      c.arc(x, y, 30 * pulse, 0, Math.PI * 2);
      c.fill();

      // Fener metal askı ve şapkası
      c.strokeStyle = "#2b3947";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y - 12, 3.5, Math.PI, 0);
      c.stroke();
      c.fillStyle = "#1d2a38";
      roundRect(c, x - 8, y - 10, 16, 4, 2);
      c.fill();
      roundRect(c, x - 7, y + 7, 14, 3.5, 2);
      c.fill();

      // Fener camı ve parlayan alev çekirdeği
      c.fillStyle = "#ff9f1c";
      roundRect(c, x - 6.5, y - 6, 13, 13, 3);
      c.fill();
      c.fillStyle = "#fff3b0";
      c.beginPath();
      c.ellipse(x, y + 0.5, 3.4 * pulse, 4.8 * pulse, 0, 0, Math.PI * 2);
      c.fill();

      // Dış çerçeve çubukları
      c.strokeStyle = "#1d2a38";
      c.lineWidth = 1.4;
      roundRect(c, x - 6.5, y - 6, 13, 13, 3);
      c.stroke();
    }
    c.restore();
  }

  /**
   * Alttan yükselen dokulu ve gölgeli Buz Tabakası / Çığ dalgası.
   * Sıcak Fener toplandığında aşağı çekilir ve kenarı sıcak kehribar parlar.
   */
  dangerBand(scrollSpeed = 0, stormPushTimer = 0) {
    const c = this.ctx;
    const now = performance.now() / 1000;
    const active = scrollSpeed > 0.05;
    const pushed = stormPushTimer > 0;

    // Fırtına yüksekliği: sakin/itilmişken alçak, aktifken yükselen buzul kütlesi
    const waveH = pushed ? 22 : active ? Math.min(64, 38 + scrollSpeed * 14) : 18;
    const topY = H - waveH;

    // Sivri buzul sırtı yolu oluşturucu
    const traceGlacier = (baseY, amp, freq, speed, phase) => {
      c.beginPath();
      c.moveTo(0, H);
      const step = 20;
      for (let x = 0; x <= W + step; x += step) {
        const jagged =
          Math.sin(x * freq + now * speed + phase) * amp +
          Math.cos(x * freq * 2.3 - now * speed * 0.7 + phase) * (amp * 0.42);
        c.lineTo(x, baseY + jagged);
      }
      c.lineTo(W, H);
      c.closePath();
    };

    c.save();

    // 1) Buzul kütlesinin kule üzerine düşürdüğü derin üst gölge (derinlik hissi)
    const castSh = c.createLinearGradient(0, topY - 34, 0, topY + 12);
    castSh.addColorStop(0, "rgba(0,0,0,0)");
    castSh.addColorStop(1, pushed ? "rgba(40,20,4,0.42)" : "rgba(2,10,20,0.58)");
    c.fillStyle = castSh;
    c.fillRect(0, topY - 34, W, 46);

    // 2) Arka gölgeli buzul sırtı (koyu buzul mavisi + kayan kristal doku)
    const backAmp = active && !pushed ? 7.5 : 3.2;
    traceGlacier(topY - 2, backAmp, 0.038, 1.8, 0.4);
    c.save();
    c.fillStyle = pushed ? "rgba(74,46,24,0.72)" : "rgba(16,52,78,0.82)";
    c.fill();
    c.clip();
    if (this.textures?.stormIcePattern) {
      c.translate((now * 16) % 64, topY);
      c.fillStyle = this.textures.stormIcePattern;
      c.fillRect(-64, -20, W + 128, waveH + 40);
    }
    c.restore();

    // 3) Ön ana buz tabakası (gradyan + prosedürel buzul dokusu + alt derinlik gölgesi)
    const frontAmp = active && !pushed ? 6.2 : 2.5;
    traceGlacier(topY + 6, frontAmp, 0.048, -2.4, 2.1);
    c.save();
    const fg = c.createLinearGradient(0, topY, 0, H);
    if (pushed) {
      fg.addColorStop(0, "rgba(255,190,95,0.78)");
      fg.addColorStop(0.45, "rgba(125,74,34,0.82)");
      fg.addColorStop(1, "rgba(26,16,10,0.94)");
    } else {
      fg.addColorStop(0, "rgba(182,238,252,0.88)");
      fg.addColorStop(0.38, "rgba(56,126,162,0.90)");
      fg.addColorStop(1, "rgba(10,30,48,0.96)");
    }
    c.fillStyle = fg;
    c.fill();

    // Ön tabakayı kırpıp içine kayan kristal buzul dokusu + iç gölge ekle
    c.clip();
    if (this.textures?.stormIcePattern) {
      c.save();
      c.translate(((-now * 22) % 64 + 64) % 64, topY);
      c.fillStyle = this.textures.stormIcePattern;
      c.fillRect(-64, -20, W + 128, waveH + 40);
      c.restore();
    }

    // Alt kenara doğru derin soğuk gölge (ve aktifken ince tehlike kızıllığı)
    const botSh = c.createLinearGradient(0, topY + 12, 0, H);
    botSh.addColorStop(0, "rgba(0,0,0,0)");
    botSh.addColorStop(0.65, "rgba(0,8,18,0.38)");
    botSh.addColorStop(1, active && !pushed ? "rgba(160,28,42,0.44)" : "rgba(0,6,14,0.55)");
    c.fillStyle = botSh;
    c.fillRect(0, topY, W, waveH + 12);
    c.restore();

    // 4) Buz tabakasının keskin üst ışık yansıması (specular rim)
    c.beginPath();
    const step = 20;
    for (let x = 0; x <= W + step; x += step) {
      const jagged =
        Math.sin(x * 0.048 - now * 2.4 + 2.1) * frontAmp +
        Math.cos(x * 0.048 * 2.3 + now * 1.68 + 2.1) * (frontAmp * 0.42);
      const y = topY + 6 + jagged;
      if (x === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.strokeStyle = pushed ? "rgba(255,232,165,0.85)" : "rgba(235,252,255,0.82)";
    c.lineWidth = 2;
    c.stroke();

    // 5) Aktif çığ üstünden savrulan minik don/kar kıvılcımları
    if (active && !pushed) {
      c.fillStyle = "rgba(230,250,255,0.55)";
      for (let i = 0; i < 10; i++) {
        const sx = ((i * 43 + now * (32 + (i % 3) * 14)) % (W - 20)) + 10;
        const sy = topY - 4 - Math.abs(Math.sin(now * 3.5 + i * 1.7)) * 14;
        c.fillRect(sx, sy, 2.2, 2.2);
      }
    }

    c.restore();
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

/** Blok üstündeki veya havadaki altın/coin'i gölge ve parlama ile çizer. */
function drawPickup(c, p, camY, floorScreenY = null) {
  const t = performance.now() / 280 + p.phase;
  const bob = Math.sin(t) * 2.4;
  const spin = 0.55 + Math.abs(Math.cos(t * 0.8)) * 0.45; // dönme hissi
  const x = p.x;
  const y = p.y - camY + bob;
  const isGold = p.type === "gold";
  const r = p.r;

  // Blok üstündeyse yüzeyde yumuşak temas gölgesi çiz
  if (floorScreenY !== null) {
    const scaleSh = 1 - (bob + 2.4) * 0.05;
    c.save();
    c.fillStyle = "rgba(0,0,0,0.34)";
    c.beginPath();
    c.ellipse(x, floorScreenY + 1.5, r * 0.72 * scaleSh, 2, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  c.save();
  c.translate(x, y);

  // Hafif parlama halkası
  c.fillStyle = isGold ? "rgba(255,215,0,.24)" : "rgba(168,229,240,.20)";
  c.beginPath();
  c.arc(0, 0, r + 3.8, 0, Math.PI * 2);
  c.fill();

  // Sikke alt gölge kenarı (3D kalınlık hissi)
  c.scale(spin, 1);
  c.fillStyle = isGold ? "#b87400" : "#2e6d85";
  c.beginPath();
  c.arc(1.2, 1.4, r, 0, Math.PI * 2);
  c.fill();

  // Sikke gövdesi
  c.fillStyle = isGold ? "#ffb703" : "#7fc9dc";
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();

  // İç halka
  c.fillStyle = isGold ? "#ffd966" : "#cdf2fa";
  c.beginPath();
  c.arc(0, 0, r * 0.66, 0, Math.PI * 2);
  c.fill();

  // Üst sol ışık parlaması
  c.fillStyle = "rgba(255,255,255,0.65)";
  c.beginPath();
  c.arc(-r * 0.28, -r * 0.28, r * 0.22, 0, Math.PI * 2);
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
