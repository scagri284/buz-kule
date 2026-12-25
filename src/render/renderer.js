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

    // 2) Yükseldikçe değişen gökyüzü paralaksı: önce karlı dağ zirveleri, sonra bulutlar, üstte yıldızlar
    const altProgress = Math.max(0, Math.min(1, (-camY) / 14000)); // ~0..225 kat arası yumuşak geçiş
    c.save();
    // Uzak karlı dağ silüetleri (alt katlarda pencerelerin arkasından seçilir)
    if (altProgress < 0.55) {
      const mAlpha = (1 - altProgress / 0.55) * 0.24;
      const mOff = (-camY * 0.04) % 260;
      c.fillStyle = `rgba(145,205,232,${mAlpha.toFixed(3)})`;
      c.beginPath();
      c.moveTo(WALL, H);
      c.lineTo(WALL, H - 155 + mOff * 0.4);
      c.lineTo(WALL + 72, H - 230 + mOff * 0.4);
      c.lineTo(WALL + 148, H - 172 + mOff * 0.4);
      c.lineTo(W / 2 + 34, H - 265 + mOff * 0.4);
      c.lineTo(W - WALL - 62, H - 188 + mOff * 0.4);
      c.lineTo(W - WALL, H - 220 + mOff * 0.4);
      c.lineTo(W - WALL, H);
      c.closePath();
      c.fill();
    }
    // Orta irtifada yumuşak süzülen bulut şeritleri
    if (altProgress > 0.12 && altProgress < 0.85) {
      const clAlpha = Math.sin(Math.min(1, (altProgress - 0.12) / 0.73) * Math.PI) * 0.14;
      c.fillStyle = `rgba(205,236,252,${clAlpha.toFixed(3)})`;
      for (let i = 0; i < 4; i++) {
        const cx = WALL + (((i * 115 + now * (8 + i * 2)) % (W - WALL * 2 + 120)) - 60);
        const cy = ((i * 170 - camY * 0.09) % (H + 140) + H + 140) % (H + 140) - 70;
        c.beginPath();
        c.ellipse(cx, cy, 62 + i * 10, 14 + (i % 2) * 5, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();

    // 3) Parallax kule mimarisi — yüksek kemerli pencereler, iç gölge ve sütunlar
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

    // Duvarlara aralıklarla gömülü titreyen kule meşaleleri ve küçük buz sarkıtları
    const now = performance.now() / 1000;
    const torchStep = 260;
    const firstIdx = Math.floor((camY - 80) / torchStep);
    const lastIdx = Math.ceil((camY + H + 80) / torchStep);
    c.save();
    for (let idx = firstIdx; idx <= lastIdx; idx++) {
      const sy = idx * torchStep - camY;
      const isLeft = ((idx % 2) + 2) % 2 === 0;
      const tx = isLeft ? WALL + 6 : W - WALL - 6;
      const flicker = 0.85 + Math.sin(now * 9 + idx * 2.1) * 0.15;

      // Duvar meşalesinin sıcak ışık halesi
      const tg = c.createRadialGradient(tx, sy - 6, 1, tx, sy - 6, 26 * flicker);
      tg.addColorStop(0, "rgba(255,190,85,0.28)");
      tg.addColorStop(0.55, "rgba(255,120,40,0.09)");
      tg.addColorStop(1, "rgba(255,100,20,0)");
      c.fillStyle = tg;
      c.beginPath();
      c.arc(tx, sy - 6, 26 * flicker, 0, Math.PI * 2);
      c.fill();

      // Demir meşale tutacağı
      c.strokeStyle = "#263646";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(isLeft ? WALL : W - WALL, sy + 2);
      c.lineTo(tx, sy - 2);
      c.stroke();

      // Titreyen küçük alev damlası
      c.fillStyle = "#ff9f1c";
      c.beginPath();
      c.ellipse(tx, sy - 6, 2.4 * flicker, 4.2 * flicker, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff3b0";
      c.beginPath();
      c.arc(tx, sy - 5, 1.4, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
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

      // Her 50. katta duvarlar arasına uzanan görkemli Zirve Kemeri + sallanan bayraklar
      if (f.n > 0 && f.n % 50 === 0) {
        const now = performance.now() / 1000;
        c.save();
        // Üst kemer kirişi
        const archY = fy - 48;
        c.strokeStyle = "rgba(255,209,102,0.42)";
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(WALL, fy);
        c.lineTo(WALL, archY + 14);
        c.quadraticCurveTo(W / 2, archY - 18, W - WALL, archY + 14);
        c.lineTo(W - WALL, fy);
        c.stroke();

        // İki küçük sallanan kule bayrağı
        const sway = Math.sin(now * 3.2 + f.n) * 3;
        for (const side of [-1, 1]) {
          const bx = side < 0 ? WALL + 24 : W - WALL - 24;
          const by = archY + 8;
          c.fillStyle = "rgba(255,179,71,0.78)";
          c.beginPath();
          c.moveTo(bx - 5, by);
          c.lineTo(bx + 5, by);
          c.lineTo(bx + sway, by + 18);
          c.closePath();
          c.fill();
        }

        // Altın eşik şeridi ve Zirve Kemeri yazısı
        c.fillStyle = "rgba(255,209,102,0.92)";
        c.fillRect(fx, fy - 2.5, f.w, 2.5);
        c.font = "700 11.5px 'Barlow Condensed', 'Arial Narrow', sans-serif";
        c.textAlign = "center";
        c.fillStyle = "#ffe599";
        c.fillText(
          `★ ${f.n}. KAT · ZİRVE KEMERİ (${floorStyleFor(f.n).name.toUpperCase()})`,
          W / 2,
          archY + 4
        );
        c.restore();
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

    // Buz Şahini'nin havaya bıraktığı altın yağmuru parçaları
    if (tower.bonusDrops) {
      for (const p of tower.bonusDrops) {
        if (p.collected) continue;
        const py = p.y - camY;
        if (py < -40 || py > H + 40) continue;
        drawPickup(c, p, camY);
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

    // Tek kullanımlık Buz Kalkanı aktifse oyuncunun etrafında ince, parlayan buz halkası
    if (opts.hasShield) {
      const t = performance.now() / 360;
      c.save();
      c.translate(x, y);
      c.strokeStyle = "rgba(126,242,255,0.78)";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, -1, 21 + Math.sin(t) * 1.4, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = "rgba(126,242,255,0.12)";
      c.fill();
      c.restore();
    }

    // Buz Mıknatısı aktifse karakterin etrafında ince, dalgalanan çekim halkası
    if (opts.magnetActive) {
      const t = performance.now() / 260;
      c.save();
      c.translate(x, y);
      c.strokeStyle = "rgba(212,179,255,0.62)";
      c.lineWidth = 1.6;
      c.setLineDash([5, 5]);
      c.beginPath();
      c.arc(0, 0, 26 + Math.sin(t) * 3, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }

    // Fever (10+ combo) aktifse karakterin etrafında dönen 3 canlı kıvılcım
    if (opts.fever) {
      const t = performance.now() / 220;
      c.save();
      c.translate(x, y);
      for (let i = 0; i < 3; i++) {
        const ang = t + (i * Math.PI * 2) / 3;
        const ox = Math.cos(ang) * 20;
        const oy = Math.sin(ang) * 14;
        c.fillStyle = i % 2 === 0 ? "#ffd966" : "#7ef2ff";
        c.beginPath();
        c.arc(ox, oy, 2.2, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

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

  /** Tek kullanımlık Buz Kalkanı kristalleri (25+ kat). */
  shields(tower, camY) {
    if (!tower?.shields?.length) return;
    const c = this.ctx;
    const now = performance.now() / 260;

    c.save();
    for (const s of tower.shields) {
      if (s.collected) continue;
      const bob = Math.sin(now + s.phase) * 3;
      const x = s.x;
      const y = s.y - camY + bob;
      if (y < -40 || y > H + 40) continue;

      // Turkuaz dış ışıltı
      const g = c.createRadialGradient(x, y, 2, x, y, 24);
      g.addColorStop(0, "rgba(126,242,255,0.45)");
      g.addColorStop(1, "rgba(126,242,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, 24, 0, Math.PI * 2);
      c.fill();

      // Kalkan silüeti
      c.fillStyle = "#5fc8de";
      c.beginPath();
      c.moveTo(x, y - 11);
      c.lineTo(x + 9, y - 6);
      c.lineTo(x + 8, y + 3);
      c.quadraticCurveTo(x, y + 12, x, y + 12);
      c.quadraticCurveTo(x, y + 12, x - 8, y + 3);
      c.lineTo(x - 9, y - 6);
      c.closePath();
      c.fill();
      c.strokeStyle = "#e6fcff";
      c.lineWidth = 1.6;
      c.stroke();

      // İç parlak haç/parıltı
      c.fillStyle = "#ffffff";
      c.fillRect(x - 1.2, y - 5, 2.4, 9);
      c.fillRect(x - 4, y - 1.5, 8, 2.2);
    }
    c.restore();
  }

  /** Hız Kapısı / Portal Çiftleri (45+ kat): bağlı iki dönen mor-turkuaz halka. */
  portals(tower, camY) {
    if (!tower?.portals?.length) return;
    const c = this.ctx;
    const now = performance.now() / 1000;

    c.save();
    for (const pair of tower.portals) {
      const ay = pair.a.y - camY;
      const by = pair.b.y - camY;
      if (Math.max(ay, by) < -50 || Math.min(ay, by) > H + 50) continue;

      // İki portal arasında çok ince bağlantı çizgisi (nereye çıkacağını hemen gösterir)
      c.strokeStyle = "rgba(199,146,255,0.20)";
      c.lineWidth = 1.4;
      c.setLineDash([5, 6]);
      c.beginPath();
      c.moveTo(pair.a.x, ay);
      c.lineTo(pair.b.x, by);
      c.stroke();
      c.setLineDash([]);

      for (const ring of [pair.a, pair.b]) {
        const rx = ring.x;
        const ry = ring.y - camY;
        const pulse = 0.9 + Math.sin(now * 5 + pair.phase) * 0.1;

        const g = c.createRadialGradient(rx, ry, 2, rx, ry, ring.r * 1.8);
        g.addColorStop(0, "rgba(126,242,255,0.45)");
        g.addColorStop(0.55, "rgba(199,146,255,0.32)");
        g.addColorStop(1, "rgba(199,146,255,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(rx, ry, ring.r * 1.8, 0, Math.PI * 2);
        c.fill();

        // Dönen dış halka
        c.save();
        c.translate(rx, ry);
        c.rotate(now * 3.2);
        c.strokeStyle = "#d4b3ff";
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(0, 0, ring.r * pulse, 0, Math.PI * 1.55);
        c.stroke();
        c.strokeStyle = "#7ef2ff";
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(0, 0, ring.r * 0.68, Math.PI * 0.4, Math.PI * 1.85);
        c.stroke();
        c.restore();
      }
    }
    c.restore();
  }

  /** 10+ kat combo'da ekranın yan kenarlarında parlayan Coşku (Fever) aurası. */
  feverAura(active, color = "#ffd98a") {
    if (!active) return;
    const c = this.ctx;
    const pulse = 0.55 + Math.sin(performance.now() / 160) * 0.3;
    c.save();
    const lg = c.createLinearGradient(WALL, 0, WALL + 36, 0);
    lg.addColorStop(0, color);
    lg.addColorStop(1, "rgba(0,0,0,0)");
    c.globalAlpha = 0.18 * pulse;
    c.fillStyle = lg;
    c.fillRect(WALL, 0, 36, H);

    const rg = c.createLinearGradient(W - WALL, 0, W - WALL - 36, 0);
    rg.addColorStop(0, color);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = rg;
    c.fillRect(W - WALL - 36, 0, 36, H);
    c.restore();
  }

  /** 20. kattan sonra çıkan, 8 sn altın çeken Buz Mıknatısı kristalleri. */
  magnets(tower, camY) {
    if (!tower?.magnets?.length) return;
    const c = this.ctx;
    const now = performance.now() / 240;

    c.save();
    for (const m of tower.magnets) {
      if (m.collected) continue;
      const bob = Math.sin(now + m.phase) * 3;
      const x = m.x;
      const y = m.y - camY + bob;
      if (y < -40 || y > H + 40) continue;

      const g = c.createRadialGradient(x, y, 2, x, y, 24);
      g.addColorStop(0, "rgba(212,179,255,0.48)");
      g.addColorStop(0.55, "rgba(255,209,102,0.18)");
      g.addColorStop(1, "rgba(212,179,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, 24, 0, Math.PI * 2);
      c.fill();

      // U şekilli buz-altın mıknatıs gövdesi
      c.strokeStyle = "#b98eff";
      c.lineWidth = 4.2;
      c.lineCap = "round";
      c.beginPath();
      c.arc(x, y - 1, 7.5, Math.PI, 0, true);
      c.stroke();

      // Üst altın mıknatıs kutupları
      c.fillStyle = "#ffd166";
      c.fillRect(x - 9.8, y - 8, 4.6, 5.5);
      c.fillRect(x + 5.2, y - 8, 4.6, 5.5);
      c.fillStyle = "#ffffff";
      c.fillRect(x - 9.2, y - 8, 3.2, 1.8);
      c.fillRect(x + 5.8, y - 8, 3.2, 1.8);
    }
    c.restore();
  }

  /** Her 75. katta üstten süzülüp altın yağmuru bırakan Buz Şahini. */
  falcon(falcon, camY) {
    if (!falcon) return;
    const c = this.ctx;
    const x = falcon.x;
    const y = falcon.y - camY;
    const flap = Math.sin(falcon.wing * 2.2) * 14;

    c.save();
    c.translate(x, y);
    c.scale(falcon.dir, 1);

    // Sıcak altın-buz ışık halesi
    const g = c.createRadialGradient(0, 0, 4, 0, 0, 38);
    g.addColorStop(0, "rgba(255,224,130,0.40)");
    g.addColorStop(0.6, "rgba(126,242,255,0.16)");
    g.addColorStop(1, "rgba(126,242,255,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 38, 0, Math.PI * 2);
    c.fill();

    // Arka kanat
    c.fillStyle = "#8fd9e8";
    c.beginPath();
    c.moveTo(-4, -2);
    c.quadraticCurveTo(-18, -16 - flap * 0.6, -28, -4 - flap * 0.5);
    c.lineTo(-10, 4);
    c.closePath();
    c.fill();

    // Gövde
    c.fillStyle = "#eaf9ff";
    c.beginPath();
    c.ellipse(0, 0, 15, 6.5, -0.08, 0, Math.PI * 2);
    c.fill();

    // Kuyruk tüyleri
    c.fillStyle = "#5fc8de";
    c.beginPath();
    c.moveTo(-12, 0);
    c.lineTo(-24, -4);
    c.lineTo(-22, 5);
    c.closePath();
    c.fill();

    // Ön büyük kanat (çırpma animasyonlu)
    c.fillStyle = "#cdf2fa";
    c.beginPath();
    c.moveTo(2, -1);
    c.quadraticCurveTo(-8, -22 + flap, -22, -10 + flap);
    c.lineTo(-6, 4);
    c.closePath();
    c.fill();
    c.strokeStyle = "#ffd166";
    c.lineWidth = 1.4;
    c.stroke();

    // Altın gaga ve göz
    c.fillStyle = "#ffb347";
    c.beginPath();
    c.moveTo(13, -2);
    c.lineTo(20, 0.5);
    c.lineTo(13, 3);
    c.closePath();
    c.fill();
    c.fillStyle = "#102438";
    c.beginPath();
    c.arc(10, -1.5, 1.5, 0, Math.PI * 2);
    c.fill();

    c.restore();
  }

  /**
   * Alttan yükselen yumuşak, belirgin buz sisi bulutları.
   * İlk 10 katta alçak ve sakin durur; ekran kaymaya başladığında hızla birlikte
   * kabaran, katmanlı ve doğal görünümlü soğuk sis kütlesine dönüşür.
   */
  dangerBand(scrollSpeed = 0, stormPushTimer = 0) {
    const c = this.ctx;
    const now = performance.now() / 1000;
    const active = scrollSpeed > 0.05;
    const pushed = stormPushTimer > 0;

    // Yoğunluk ve yükseklik: başta ince zemin sisi, 10+ katta belirgin yükselen sis
    const intensity = pushed ? 0.55 : active ? Math.min(1, 0.68 + scrollSpeed * 0.25) : 0.36;
    const bandH = pushed ? 48 : active ? Math.round(78 + intensity * 30) : 34;
    const topY = H - bandH;

    c.save();
    // Sis bulutları duvarların üstüne taşmasın, kule içinde temizce aksın
    c.beginPath();
    c.rect(WALL, topY - 40, W - WALL * 2, bandH + 40);
    c.clip();

    // 1) Derinlik kontrastı: sisin arkasında yumuşak koyu uçurum gölgesi
    const abyss = c.createLinearGradient(0, topY - 18, 0, H);
    if (pushed) {
      abyss.addColorStop(0, "rgba(0,0,0,0)");
      abyss.addColorStop(0.55, "rgba(38,18,6,0.36)");
      abyss.addColorStop(1, "rgba(65,30,10,0.68)");
    } else {
      abyss.addColorStop(0, "rgba(2,10,18,0)");
      abyss.addColorStop(0.5, `rgba(4,16,28,${(0.42 * intensity).toFixed(3)})`);
      abyss.addColorStop(1, `rgba(6,24,40,${(0.76 * intensity).toFixed(3)})`);
    }
    c.fillStyle = abyss;
    c.fillRect(WALL, topY - 18, W - WALL * 2, bandH + 18);

    // 2) Arka sis katmanı (geniş, yavaş süzülen soğuk mavi bulutlar)
    const span = W - WALL * 2 + 160;
    for (let i = 0; i < 6; i++) {
      const cx = WALL - 80 + (((i * 94 + now * 16) % span) + span) % span;
      const cy = H - bandH * 0.42 - (i % 2) * 10 + Math.sin(now * 1.1 + i * 1.3) * 4;
      const rx = 74 + (i % 3) * 20;
      const ry = 30 + (i % 2) * 10;

      c.save();
      c.translate(cx, cy);
      c.scale(1, ry / rx);
      // Gradyan (0, 0) merkezli olmalı ki translate(cx, cy) sonrası tam bulutun ortasında kalsın
      const backFog = c.createRadialGradient(0, 0, 4, 0, 0, rx);
      if (pushed) {
        backFog.addColorStop(0, "rgba(255,175,80,0.30)");
        backFog.addColorStop(0.55, "rgba(210,115,40,0.14)");
        backFog.addColorStop(1, "rgba(40,18,6,0)");
      } else {
        backFog.addColorStop(0, `rgba(110,208,240,${(0.36 * intensity).toFixed(3)})`);
        backFog.addColorStop(0.55, `rgba(56,146,188,${(0.18 * intensity).toFixed(3)})`);
        backFog.addColorStop(1, "rgba(6,24,40,0)");
      }
      c.fillStyle = backFog;
      c.beginPath();
      c.arc(0, 0, rx, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // 3) Ön parlak sis bulutları (daha açık buz beyazı-turkuaz, ters yönde akış)
    for (let i = 0; i < 7; i++) {
      const cx = WALL - 80 + (((i * 78 - now * 24 + 40) % span) + span) % span;
      const cy = H - 10 - (i % 3) * 10 + Math.cos(now * 1.6 + i) * 3;
      const rx = 62 + (i % 3) * 16;
      const ry = 24 + (i % 2) * 8;

      c.save();
      c.translate(cx, cy);
      c.scale(1, ry / rx);
      const frontFog = c.createRadialGradient(0, 0, 3, 0, 0, rx);
      if (pushed) {
        frontFog.addColorStop(0, "rgba(255,222,145,0.40)");
        frontFog.addColorStop(0.5, "rgba(255,165,70,0.18)");
        frontFog.addColorStop(1, "rgba(255,130,40,0)");
      } else {
        frontFog.addColorStop(0, `rgba(210,248,255,${(0.46 * intensity).toFixed(3)})`);
        frontFog.addColorStop(0.5, `rgba(130,220,245,${(0.22 * intensity).toFixed(3)})`);
        frontFog.addColorStop(1, "rgba(18,58,82,0)");
      }
      c.fillStyle = frontFog;
      c.beginPath();
      c.arc(0, 0, rx, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // 4) Alt kenarda net buzlu parlama (ve aktifken hafif nabız atan tehlike ışıltısı)
    const pulse = 0.78 + Math.sin(now * 4) * 0.22;
    const rim = c.createLinearGradient(0, H - 16, 0, H);
    if (pushed) {
      rim.addColorStop(0, "rgba(255,190,85,0)");
      rim.addColorStop(1, "rgba(255,215,130,0.52)");
    } else {
      rim.addColorStop(0, "rgba(175,242,255,0)");
      rim.addColorStop(0.55, `rgba(175,242,255,${(0.32 * intensity * pulse).toFixed(3)})`);
      rim.addColorStop(
        1,
        active
          ? `rgba(225,250,255,${(0.52 * intensity * pulse).toFixed(3)})`
          : "rgba(175,242,255,0.28)"
      );
    }
    c.fillStyle = rim;
    c.fillRect(WALL, H - 16, W - WALL * 2, 16);

    // 5) Sisten yukarı yükselen belirgin don/kar tanecikleri
    c.fillStyle = pushed ? "rgba(255,228,155,0.8)" : "rgba(232,252,255,0.75)";
    const count = active ? 14 : 6;
    const innerW = W - WALL * 2 - 20;
    for (let i = 0; i < count; i++) {
      const mx =
        WALL +
        10 +
        (((i * 41 + Math.sin(now * 1.4 + i) * 16) % innerW) + innerW) % innerW;
      const lift = (now * (20 + (i % 3) * 9) + i * 21) % (bandH * 0.92);
      const my = H - 4 - lift;
      const alpha = Math.max(0, 1 - lift / (bandH * 0.92));
      c.globalAlpha = alpha * 0.8;
      c.beginPath();
      c.arc(mx, my, 1.5 + (i % 2) * 0.7, 0, Math.PI * 2);
      c.fill();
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
        const s = 1 + (1 - u.life) * 0.22;
        c.translate(W / 2, H * 0.34 + u.y);
        c.scale(s, s);
        c.font = "28px 'Bungee', Impact, sans-serif";
        c.lineJoin = "round";
        c.lineWidth = 5;
        c.strokeStyle = "rgba(4,12,22,0.82)";
        c.strokeText(u.text, 0, 0);
        c.fillStyle = u.color;
        c.fillText(u.text, 0, 0);
      } else {
        c.font = "700 20px 'Barlow Condensed', 'Arial Narrow', sans-serif";
        c.lineJoin = "round";
        c.lineWidth = 4;
        c.strokeStyle = "rgba(4,12,22,0.85)";
        c.strokeText(u.text, W / 2, H * 0.44 + u.y);
        c.fillStyle = u.color;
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
