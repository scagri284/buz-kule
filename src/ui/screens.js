import { W, H, COLOR } from "../game/config.js";
import { roundRect, drawCharacterPreview } from "../render/renderer.js";
import { CHARACTERS, isUnlocked, unlockLabel } from "../game/characters.js";
import { ACHIEVEMENTS } from "../game/achievements.js";

const FONT = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const DISPLAY = "'Bungee', Impact, sans-serif";

/**
 * Ekranlar canvas'a çizilir ama tıklanabilir bölgeler döndürür.
 * main.js bu bölgeleri mantıksal koordinatta test eder — böylece
 * arayüz de oyunun geri kalanıyla aynı ölçekleme mantığında kalır,
 * ayrı bir DOM katmanı hizalama derdi çıkarmaz.
 */

function veil(c, alpha = 0.84) {
  c.fillStyle = `rgba(4,9,14,${alpha})`;
  c.fillRect(0, 0, W, H);
}

function button(c, regions, { x, y, w, h, label, action, accent = false, danger = false, small = false }) {
  c.fillStyle = danger
    ? "rgba(255,90,95,.20)"
    : accent
      ? "rgba(255,179,71,.16)"
      : "rgba(168,229,240,.10)";
  roundRect(c, x, y, w, h, 10);
  c.fill();
  c.strokeStyle = danger
    ? "rgba(255,90,95,.65)"
    : accent
      ? "rgba(255,179,71,.55)"
      : "rgba(168,229,240,.30)";
  c.lineWidth = 1.5;
  c.stroke();

  c.fillStyle = danger ? COLOR.danger : accent ? COLOR.gold : COLOR.ice;
  c.font = `${small ? 11 : 13}px ${DISPLAY}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(label, x + w / 2, y + h / 2 + 1);
  c.textBaseline = "alphabetic";

  regions.push({ x, y, w, h, action });
}

function toggle(c, regions, { x, y, w, label, on, action }) {
  const h = 34;
  c.fillStyle = "rgba(255,255,255,.05)";
  roundRect(c, x, y, w, h, 8);
  c.fill();

  c.fillStyle = COLOR.text;
  c.font = `600 15px ${FONT}`;
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.fillText(label, x + 12, y + h / 2);

  const sw = 42;
  const sx = x + w - sw - 12;
  const sy = y + h / 2 - 9;
  c.fillStyle = on ? "rgba(255,179,71,.85)" : "rgba(255,255,255,.14)";
  roundRect(c, sx, sy, sw, 18, 9);
  c.fill();
  c.fillStyle = on ? "#1a1208" : "#7d8c9c";
  c.beginPath();
  c.arc(on ? sx + sw - 9 : sx + 9, sy + 9, 6.5, 0, Math.PI * 2);
  c.fill();
  c.textBaseline = "alphabetic";

  regions.push({ x, y, w, h, action });
}

function blink() {
  return 0.45 + ((Math.sin(performance.now() / 320) + 1) / 2) * 0.55;
}

/* ================= MENÜ ================= */

export function drawMenu(c, { stats, isTouch }) {
  const regions = [];
  veil(c, 0.8);

  c.textAlign = "center";
  c.fillStyle = COLOR.ice;
  c.font = `34px ${DISPLAY}`;
  c.fillText("BUZ KULE", W / 2, H * 0.22);

  c.fillStyle = COLOR.gold;
  c.font = `600 14px ${FONT}`;
  c.fillText("NE KADAR HIZLI KOŞARSAN", W / 2, H * 0.22 + 26);
  c.fillText("O KADAR YÜKSEĞE ZIPLARSIN", W / 2, H * 0.22 + 44);

  const lines = isTouch
    ? ["◀ ▶ koş    ZIPLA butonu", "duvara çarp → hızını koruyarak sek", "2+ kat birden atla → COMBO"]
    : ["← →  veya  A D   koş", "BOŞLUK  zıpla    ESC  duraklat", "duvara çarp → hızını koruyarak sek", "2+ kat birden atla → COMBO"];

  c.fillStyle = COLOR.dim;
  c.font = `600 13px ${FONT}`;
  lines.forEach((l, i) => c.fillText(l, W / 2, H * 0.38 + i * 20));

  if (stats.bestFloor > 0) {
    c.fillStyle = COLOR.text;
    c.font = `700 18px ${FONT}`;
    c.fillText("REKOR  " + stats.bestFloor + ". KAT", W / 2, H * 0.53);
    c.fillStyle = COLOR.dim;
    c.font = `600 13px ${FONT}`;
    c.fillText(stats.runs + " oyun  ·  " + stats.totalFloors + " toplam kat", W / 2, H * 0.53 + 19);
  }

  // günlük seri — geri dönme sebebi, o yüzden menüde görünür yerde
  if ((stats.streak ?? 0) > 1) {
    c.fillStyle = COLOR.gold;
    c.font = `700 15px ${FONT}`;
    c.fillText("🔥 " + stats.streak + " GÜN ÜST ÜSTE", W / 2, H * 0.53 + 40);
  }

  const bw = 200;
  const by = H * 0.62;
  button(c, regions, { x: W / 2 - bw / 2, y: by, w: bw, h: 48, label: "OYNA", action: "play", accent: true });
  button(c, regions, { x: W / 2 - bw / 2, y: by + 56, w: bw, h: 38, label: "KARAKTER", action: "characters" });
  button(c, regions, { x: W / 2 - bw / 2, y: by + 102, w: 63, h: 34, label: "AYAR", action: "settings", small: true });
  button(c, regions, { x: W / 2 - 31, y: by + 102, w: 63, h: 34, label: "SKOR", action: "scores", small: true });
  button(c, regions, { x: W / 2 + 37, y: by + 102, w: 63, h: 34, label: "ÖDÜL", action: "achievements", small: true });

  c.globalAlpha = blink();
  c.fillStyle = COLOR.goldHot;
  c.font = `12px ${DISPLAY}`;
  c.textAlign = "center";
  c.fillText(isTouch ? "BAŞLAMAK İÇİN DOKUN" : "BAŞLAMAK İÇİN BOŞLUK", W / 2, H * 0.88);
  c.globalAlpha = 1;

  return regions;
}

/* ================= DURAKLAT ================= */

export function drawPause(c, { world }) {
  const regions = [];
  veil(c, 0.78);

  c.textAlign = "center";
  c.fillStyle = COLOR.ice;
  c.font = `26px ${DISPLAY}`;
  c.fillText("DURAKLATILDI", W / 2, H * 0.3);

  c.fillStyle = COLOR.dim;
  c.font = `600 15px ${FONT}`;
  c.fillText(world.maxFloor + ". kat  ·  " + Math.floor(world.score) + " puan", W / 2, H * 0.3 + 26);

  const bw = 190;
  button(c, regions, { x: W / 2 - bw / 2, y: H * 0.44, w: bw, h: 46, label: "DEVAM ET", action: "resume", accent: true });
  button(c, regions, { x: W / 2 - bw / 2, y: H * 0.44 + 56, w: bw, h: 40, label: "YENİDEN BAŞLA", action: "play" });
  button(c, regions, { x: W / 2 - bw / 2, y: H * 0.44 + 104, w: bw, h: 40, label: "ANA MENÜ", action: "menu" });

  return regions;
}

/* ================= ÖLÜM ================= */

export function drawDead(c, { world, stats, lastRun, isTouch, canRestart, shareState, unlocks }) {
  const regions = [];
  veil(c, 0.86);

  c.textAlign = "center";
  c.fillStyle = COLOR.danger;
  c.font = `28px ${DISPLAY}`;
  c.fillText("DÜŞTÜN", W / 2, H * 0.2);

  c.fillStyle = COLOR.dim;
  c.font = `600 12px ${FONT}`;
  c.fillText("ULAŞTIĞIN KAT", W / 2, H * 0.29);
  c.fillStyle = COLOR.text;
  c.font = `700 60px ${FONT}`;
  c.fillText(String(world.maxFloor), W / 2, H * 0.29 + 56);

  // üç sütunlu özet
  const row = H * 0.47;
  const cols = [
    ["SKOR", String(Math.floor(world.score))],
    ["EN İYİ COMBO", String(world.combo.best)],
    ["ZIPLAMA", String(world.player.jumpCount)],
  ];
  cols.forEach(([label, val], i) => {
    const cx = W / 2 + (i - 1) * 110;
    c.fillStyle = COLOR.dim;
    c.font = `600 11px ${FONT}`;
    c.fillText(label, cx, row);
    c.fillStyle = COLOR.ice;
    c.font = `700 24px ${FONT}`;
    c.fillText(val, cx, row + 26);
  });

  if (lastRun?.newFloorRecord) {
    c.fillStyle = COLOR.gold;
    c.font = `14px ${DISPLAY}`;
    c.fillText("YENİ REKOR!", W / 2, H * 0.58);
  } else {
    c.fillStyle = COLOR.dim;
    c.font = `600 14px ${FONT}`;
    c.fillText("REKOR  " + stats.bestFloor + ". KAT", W / 2, H * 0.58);
  }

  // Bu oyunda açılanlar — ödülü hemen göstermek geri dönüşü besliyor
  if (unlocks?.length) {
    c.fillStyle = COLOR.ice;
    c.font = `600 12px ${FONT}`;
    const line = unlocks.slice(0, 2).join("  ·  ");
    c.fillText("AÇILDI:  " + line, W / 2, H * 0.62);
  }

  if (canRestart) {
    const bw = 190;
    button(c, regions, { x: W / 2 - bw / 2, y: H * 0.66, w: bw, h: 46, label: "TEKRAR OYNA", action: "play", accent: true });
    // Paylaşım butonu tekrar-oynadan hemen sonra: oyuncu en heyecanlı anda burada
    button(c, regions, { x: W / 2 - bw / 2, y: H * 0.66 + 54, w: 92, h: 38, label: "PAYLAŞ", action: "share", small: true });
    button(c, regions, { x: W / 2 + 2, y: H * 0.66 + 54, w: 92, h: 38, label: "MENÜ", action: "menu", small: true });

    if (shareState) {
      c.textAlign = "center";
      c.fillStyle = shareState.ok ? COLOR.ice : COLOR.danger;
      c.font = `600 12px ${FONT}`;
      c.fillText(shareState.text, W / 2, H * 0.66 + 110);
    }

    c.globalAlpha = blink();
    c.fillStyle = COLOR.goldHot;
    c.font = `11px ${DISPLAY}`;
    c.textAlign = "center";
    c.fillText(isTouch ? "DOKUN" : "BOŞLUK", W / 2, H * 0.9);
    c.globalAlpha = 1;
  }

  return regions;
}

/* ================= KARAKTER SEÇİMİ ================= */

export function drawCharacters(c, { stats, selectedId }) {
  const regions = [];
  veil(c, 0.92);

  c.textAlign = "center";
  c.fillStyle = COLOR.ice;
  c.font = `22px ${DISPLAY}`;
  c.fillText("KARAKTER", W / 2, H * 0.11);

  const rowH = 82;
  const x = 30;
  const w = W - 60;
  let y = H * 0.16;

  for (const ch of CHARACTERS) {
    const open = isUnlocked(ch, stats);
    const selected = ch.id === selectedId;

    c.fillStyle = selected ? "rgba(255,179,71,.13)" : "rgba(255,255,255,.045)";
    roundRect(c, x, y, w, rowH - 10, 12);
    c.fill();
    c.strokeStyle = selected ? "rgba(255,179,71,.6)" : "rgba(168,229,240,.16)";
    c.lineWidth = selected ? 2 : 1;
    c.stroke();

    drawCharacterPreview(c, x + 42, y + 34, ch.look, 1.05, !open);

    c.textAlign = "left";
    if (open) {
      c.fillStyle = selected ? COLOR.goldHot : COLOR.text;
      c.font = `700 19px ${FONT}`;
      c.fillText(ch.name, x + 78, y + 24);

      c.fillStyle = selected ? COLOR.gold : COLOR.ice;
      c.font = `600 11px ${FONT}`;
      c.fillText(ch.tag.toUpperCase(), x + 78 + c.measureText(ch.name).width + 34, y + 23);

      c.fillStyle = COLOR.dim;
      c.font = `600 12px ${FONT}`;
      wrapText(c, ch.desc, x + 78, y + 42, w - 96, 14, 2);

      regions.push({ x, y, w, h: rowH - 10, action: "pick:" + ch.id });
    } else {
      c.fillStyle = "rgba(111,139,160,.7)";
      c.font = `700 19px ${FONT}`;
      c.fillText("🔒 Kilitli", x + 78, y + 28);
      c.fillStyle = COLOR.gold;
      c.font = `600 13px ${FONT}`;
      c.fillText(unlockLabel(ch), x + 78, y + 48);
    }

    y += rowH;
  }

  button(c, regions, { x: W / 2 - 95, y: H * 0.88, w: 190, h: 42, label: "GERİ", action: "menu", accent: true });
  return regions;
}

/* ================= BAŞARIMLAR ================= */

export function drawAchievements(c, { unlockedIds, stats }) {
  const regions = [];
  veil(c, 0.92);

  c.textAlign = "center";
  c.fillStyle = COLOR.ice;
  c.font = `20px ${DISPLAY}`;
  c.fillText("BAŞARIMLAR", W / 2, H * 0.09);

  c.fillStyle = COLOR.gold;
  c.font = `700 14px ${FONT}`;
  c.fillText(`${unlockedIds.length} / ${ACHIEVEMENTS.length}`, W / 2, H * 0.09 + 20);

  const x = 26;
  const w = W - 52;
  let y = H * 0.16;
  const rowH = 40;

  for (const a of ACHIEVEMENTS) {
    const got = unlockedIds.includes(a.id);

    c.fillStyle = got ? "rgba(255,179,71,.10)" : "rgba(255,255,255,.035)";
    roundRect(c, x, y, w, rowH - 6, 8);
    c.fill();

    c.textAlign = "left";
    c.fillStyle = got ? COLOR.goldHot : "rgba(111,139,160,.75)";
    c.font = `700 14px ${FONT}`;
    c.fillText((got ? "★ " : "☆ ") + a.name, x + 10, y + 17);

    c.fillStyle = got ? "rgba(219,238,247,.65)" : "rgba(111,139,160,.5)";
    c.font = `600 11px ${FONT}`;
    c.fillText(a.desc, x + 10, y + 30);

    y += rowH;
  }

  c.textAlign = "center";
  c.fillStyle = COLOR.dim;
  c.font = `600 11px ${FONT}`;
  c.fillText(
    `En uzun seri: ${stats.bestStreak ?? 0} gün  ·  ${stats.totalWallBounces ?? 0} duvar sekmesi`,
    W / 2,
    H * 0.88
  );

  button(c, regions, { x: W / 2 - 95, y: H * 0.91, w: 190, h: 38, label: "GERİ", action: "menu", accent: true });
  return regions;
}

/** Basit sözcük kaydırma — açıklama metinleri kutudan taşmasın. */
function wrapText(c, text, x, y, maxW, lineH, maxLines) {
  const words = text.split(" ");
  let line = "";
  let lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + " " + words[i] : words[i];
    if (c.measureText(test).width > maxW && line) {
      c.fillText(line, x, y + lines * lineH);
      lines++;
      if (lines >= maxLines) return;
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) c.fillText(line, x, y + lines * lineH);
}

/* ================= AYARLAR ================= */

export function drawSettings(c, { settings, confirmWipe = false, notice = "" }) {
  const regions = [];
  veil(c, 0.9);

  c.textAlign = "center";
  c.fillStyle = COLOR.ice;
  c.font = `22px ${DISPLAY}`;
  c.fillText("AYARLAR", W / 2, H * 0.2);

  const x = 48;
  const w = W - 96;
  let y = H * 0.28;

  // Onay kutusu açıkken arka plandaki düğmeler tıklanamasın
  const targetRegions = confirmWipe ? [] : regions;

  toggle(c, targetRegions, { x, y, w, label: "Ses efektleri", on: settings.sound, action: "toggle:sound" });
  y += 44;
  toggle(c, targetRegions, { x, y, w, label: "Müzik", on: settings.music, action: "toggle:music" });
  y += 44;
  toggle(c, targetRegions, { x, y, w, label: "Titreşim", on: settings.haptics, action: "toggle:haptics" });

  if (notice && !confirmWipe) {
    c.textAlign = "center";
    c.fillStyle = COLOR.goldHot;
    c.font = `600 13px ${FONT}`;
    c.fillText(notice, W / 2, H * 0.61);
  }

  button(c, targetRegions, { x: W / 2 - 95, y: H * 0.66, w: 190, h: 42, label: "GERİ", action: "menu", accent: true });
  button(c, targetRegions, { x: W / 2 - 95, y: H * 0.66 + 52, w: 190, h: 34, label: "İLERLEMEYİ SIFIRLA", action: "wipe-ask", small: true });

  // Sıfırlama onay penceresi
  if (confirmWipe) {
    veil(c, 0.72);
    const bx = 34;
    const bw = W - 68;
    const bh = 210;
    const by = H * 0.34;

    c.fillStyle = "#0b1a2a";
    roundRect(c, bx, by, bw, bh, 14);
    c.fill();
    c.strokeStyle = "rgba(255,90,95,.55)";
    c.lineWidth = 2;
    c.stroke();

    c.textAlign = "center";
    c.fillStyle = COLOR.danger;
    c.font = `17px ${DISPLAY}`;
    c.fillText("EMİN MİSİN?", W / 2, by + 38);

    c.fillStyle = COLOR.text;
    c.font = `600 14px ${FONT}`;
    c.fillText("Rekor, skorlar ve başarımlar silinir.", W / 2, by + 74);
    c.fillStyle = COLOR.ice;
    c.font = `600 13px ${FONT}`;
    c.fillText("Gerçek parayla alınanlar korunur.", W / 2, by + 98);

    button(c, regions, { x: bx + 16, y: by + 136, w: (bw - 44) / 2, h: 42, label: "VAZGEÇ", action: "wipe-cancel", small: true });
    button(c, regions, { x: bx + 28 + (bw - 44) / 2, y: by + 136, w: (bw - 44) / 2, h: 42, label: "SIFIRLA", action: "wipe-confirm", danger: true, small: true });
  }

  return regions;
}

/* ================= SKORLAR ================= */

export function drawScores(c, { scores, stats }) {
  const regions = [];
  veil(c, 0.9);

  c.textAlign = "center";
  c.fillStyle = COLOR.ice;
  c.font = `22px ${DISPLAY}`;
  c.fillText("EN İYİ 10", W / 2, H * 0.16);

  if (!scores.length) {
    c.fillStyle = COLOR.dim;
    c.font = `600 15px ${FONT}`;
    c.fillText("Henüz kayıt yok.", W / 2, H * 0.34);
  } else {
    const x0 = 52;
    const x1 = W - 52;
    scores.slice(0, 10).forEach((s, i) => {
      const y = H * 0.23 + i * 26;
      c.textAlign = "left";
      c.fillStyle = i === 0 ? COLOR.gold : COLOR.dim;
      c.font = `700 14px ${FONT}`;
      c.fillText(String(i + 1).padStart(2, "0"), x0, y);
      c.fillStyle = i === 0 ? COLOR.goldHot : COLOR.text;
      c.font = `600 15px ${FONT}`;
      c.fillText(s.floor + ". kat", x0 + 28, y);
      c.textAlign = "right";
      c.fillStyle = COLOR.ice;
      c.font = `700 15px ${FONT}`;
      c.fillText(String(Math.floor(s.score)), x1, y);
    });
  }

  c.textAlign = "center";
  c.fillStyle = COLOR.dim;
  c.font = `600 12px ${FONT}`;
  c.fillText(
    `${stats.runs} oyun  ·  ${stats.totalFloors} kat  ·  ${stats.totalJumps} zıplama`,
    W / 2,
    H * 0.76
  );

  button(c, regions, { x: W / 2 - 95, y: H * 0.81, w: 190, h: 42, label: "GERİ", action: "menu", accent: true });
  return regions;
}
