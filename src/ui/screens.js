import { W, H, COLOR } from "../game/config.js";
import { roundRect, drawCharacterPreview } from "../render/renderer.js";
import { drawTrailPreview } from "../render/cosmetics.js";
import { CHARACTERS, isUnlocked, unlockLabel } from "../game/characters.js";
import { ACHIEVEMENTS } from "../game/achievements.js";
import { COSMETICS, RARITY_META, SLOTS, STARTER_PACK } from "../game/cosmetics.js";
import { AD_REWARDS } from "../game/economy.js";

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

/** Buz Kristali simgesi (elmas şekli, küçük ekranlarda net okunur). */
export function drawCrystalIcon(c, x, y, r = 7) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.moveTo(0, -r);
  c.lineTo(r * 0.72, 0);
  c.lineTo(0, r);
  c.lineTo(-r * 0.72, 0);
  c.closePath();
  c.fillStyle = "#5fc8de";
  c.fill();

  // Üst sol parlak yüzey
  c.beginPath();
  c.moveTo(0, -r);
  c.lineTo(r * 0.72, 0);
  c.lineTo(0, -r * 0.1);
  c.lineTo(-r * 0.72, 0);
  c.closePath();
  c.fillStyle = "#cdf2fa";
  c.fill();

  c.strokeStyle = "rgba(255,255,255,.55)";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, -r);
  c.lineTo(r * 0.72, 0);
  c.lineTo(0, r);
  c.lineTo(-r * 0.72, 0);
  c.closePath();
  c.stroke();
  c.restore();
}

/** Menü, mağaza ve ölüm ekranlarında ortak kullanılan kristal bakiye rozeti. */
export function drawCrystalBadge(c, x, y, amount, align = "right") {
  const text = String(Math.max(0, Math.floor(amount || 0)));
  c.save();
  c.font = `700 16px ${FONT}`;
  const tw = c.measureText(text).width;
  const h = 28;
  const w = Math.max(70, tw + 34);
  const bx = align === "right" ? x - w : align === "center" ? x - w / 2 : x;

  c.fillStyle = "rgba(11,26,42,.82)";
  roundRect(c, bx, y, w, h, 14);
  c.fill();
  c.strokeStyle = "rgba(95,200,222,.50)";
  c.lineWidth = 1.4;
  c.stroke();

  drawCrystalIcon(c, bx + 15, y + h / 2, 7);

  c.fillStyle = COLOR.ice;
  c.textAlign = "right";
  c.textBaseline = "middle";
  c.fillText(text, bx + w - 11, y + h / 2 + 1);
  c.restore();
}

/* ================= MENÜ ================= */

export function drawMenu(c, { stats, isTouch, crystals = 0, dailyBanner = null, dailyTower = null, openQuests = 0 }) {
  const regions = [];
  veil(c, 0.8);

  // Sağ üstte Buz Kristali bakiyesi
  drawCrystalBadge(c, W - 22, 18, crystals, "right");

  // Yeni gün giriş ödülü bildirimi
  if (dailyBanner && dailyBanner.amount > 0) {
    const bw = 276;
    const bh = 28;
    const bx = W / 2 - bw / 2;
    const by = 54;
    c.fillStyle = "rgba(95,200,222,.14)";
    roundRect(c, bx, by, bw, bh, 14);
    c.fill();
    c.strokeStyle = "rgba(168,229,240,.45)";
    c.lineWidth = 1.2;
    c.stroke();

    drawCrystalIcon(c, bx + 18, by + bh / 2, 6);
    c.textAlign = "center";
    c.fillStyle = COLOR.goldHot;
    c.font = `700 13px ${FONT}`;
    const label = `GÜNLÜK GİRİŞ: +${dailyBanner.amount} KRİSTAL  ·  ${dailyBanner.streak}. GÜN`;
    c.fillText(label, W / 2 + 8, by + 18);
  }

  c.textAlign = "center";
  c.fillStyle = COLOR.ice;
  c.font = `34px ${DISPLAY}`;
  c.fillText("BUZ KULE", W / 2, 138);

  c.fillStyle = COLOR.gold;
  c.font = `600 14px ${FONT}`;
  c.fillText("NE KADAR HIZLI KOŞARSAN", W / 2, 162);
  c.fillText("O KADAR YÜKSEĞE ZIPLARSIN", W / 2, 180);

  const lines = isTouch
    ? ["◀ ▶ koş   ZIPLA (havada: atılım)", "aşağı kaydır → dalış   ·   fenerler çığı iter", "havada altın al → atılımın yenilenir!"]
    : ["← →  veya  A D   koş    ↓ / S  hızlı iniş", "BOŞLUK  zıpla (havada tekrar bas → atılım)", "havada altın al → atılım yenilenir", "fenerler çığı iter · rüzgâr sütunu yükseltir"];

  c.fillStyle = COLOR.dim;
  c.font = `600 13px ${FONT}`;
  lines.forEach((l, i) => c.fillText(l, W / 2, 214 + i * 19));

  if (stats.bestFloor > 0) {
    c.fillStyle = COLOR.text;
    c.font = `700 17px ${FONT}`;
    c.fillText("REKOR  " + stats.bestFloor + ". KAT", W / 2, 308);
    c.fillStyle = COLOR.dim;
    c.font = `600 12px ${FONT}`;
    c.fillText(stats.runs + " oyun  ·  " + stats.totalFloors + " toplam kat", W / 2, 326);
  }

  // günlük seri — geri dönme sebebi, o yüzden menüde görünür yerde
  if ((stats.streak ?? 0) >= 1 && (stats.runs > 0 || dailyBanner)) {
    c.fillStyle = COLOR.gold;
    c.font = `700 14px ${FONT}`;
    c.fillText(stats.streak + " GÜN SERİ", W / 2, 346);
  }

  const bw = 204;
  const by = 370;
  button(c, regions, { x: W / 2 - bw / 2, y: by, w: bw, h: 46, label: "OYNA", action: "play", accent: true });

  // Sabit tohumlu günlük yarış modu (herkes aynı kuleyi tırmanır)
  const dailyLabel =
    (dailyTower?.bestFloor || 0) > 0
      ? `GÜNÜN KULESİ · ${dailyTower.bestFloor}. KAT`
      : "GÜNÜN KULESİ";
  button(c, regions, { x: W / 2 - bw / 2, y: by + 54, w: bw, h: 36, label: dailyLabel, action: "play-daily", small: true });

  button(c, regions, { x: W / 2 - bw / 2, y: by + 98, w: 98, h: 38, label: "KARAKTER", action: "characters", small: true });
  button(c, regions, { x: W / 2 + 4, y: by + 98, w: 98, h: 38, label: "MAĞAZA", action: "shop", accent: true, small: true });
  button(c, regions, { x: W / 2 - bw / 2, y: by + 144, w: 64, h: 34, label: "AYAR", action: "settings", small: true });
  button(c, regions, { x: W / 2 - 32, y: by + 144, w: 64, h: 34, label: "SKOR", action: "scores", small: true });
  button(c, regions, {
    x: W / 2 + 38,
    y: by + 144,
    w: 64,
    h: 34,
    label: openQuests > 0 ? `ÖDÜL·${openQuests}` : "ÖDÜL",
    action: "achievements",
    accent: openQuests > 0,
    small: true,
  });

  c.globalAlpha = blink();
  c.fillStyle = COLOR.goldHot;
  c.font = `12px ${DISPLAY}`;
  c.textAlign = "center";
  c.fillText(isTouch ? "BAŞLAMAK İÇİN DOKUN" : "BAŞLAMAK İÇİN BOŞLUK", W / 2, H * 0.94);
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

export function drawDead(
  c,
  {
    world,
    stats,
    lastRun,
    isTouch,
    canRestart,
    shareState,
    unlocks,
    crystals = 0,
    runCrystals = null,
    earnedShown = 0,
    canContinue = false,
    canDouble = false,
    doubleAmount = 0,
    adFeedback = null,
  }
) {
  const regions = [];
  veil(c, 0.86);

  // Sağ üstte güncel Buz Kristali bakiyesi (sayarak artar)
  drawCrystalBadge(c, W - 22, 18, crystals, "right");

  c.textAlign = "center";
  c.fillStyle = COLOR.danger;
  c.font = `26px ${DISPLAY}`;
  c.fillText("DÜŞTÜN", W / 2, 92);

  if (world.mode === "daily" && world.dailyDate) {
    c.fillStyle = COLOR.goldHot;
    c.font = `700 12px ${FONT}`;
    c.fillText(`GÜNÜN KULESİ · ${world.dailyDate}`, W / 2, 110);
  }

  c.fillStyle = COLOR.dim;
  c.font = `600 12px ${FONT}`;
  c.fillText("ULAŞTIĞIN KAT", W / 2, 128);
  c.fillStyle = COLOR.text;
  c.font = `700 54px ${FONT}`;
  c.fillText(String(world.maxFloor), W / 2, 174);

  // üç sütunlu özet
  const row = 210;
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
    c.font = `700 23px ${FONT}`;
    c.fillText(val, cx, row + 24);
  });

  // Bu oyunda kazanılan Buz Kristali kutusu
  const boxW = 300;
  const boxH = 50;
  const boxX = W / 2 - boxW / 2;
  const boxY = 252;
  c.fillStyle = "rgba(95,200,222,.10)";
  roundRect(c, boxX, boxY, boxW, boxH, 11);
  c.fill();
  c.strokeStyle = "rgba(95,200,222,.35)";
  c.lineWidth = 1.2;
  c.stroke();

  const totalEarned = runCrystals?.total ?? 0;
  const shown = totalEarned > 0 ? earnedShown : 0;
  drawCrystalIcon(c, boxX + 24, boxY + 25, 9);

  c.textAlign = "left";
  c.fillStyle = totalEarned > 0 ? COLOR.goldHot : COLOR.dim;
  c.font = `700 19px ${FONT}`;
  const titleSuffix = runCrystals?.doubled ? " (2X)" : "";
  c.fillText("+" + shown + " BUZ KRİSTALİ" + titleSuffix, boxX + 42, boxY + 23);

  c.fillStyle = COLOR.ice;
  c.font = `600 12px ${FONT}`;
  const parts = [];
  if (runCrystals?.floor > 0) parts.push(`${runCrystals.floor} kat`);
  if (runCrystals?.pickup > 0) parts.push(`${runCrystals.pickup} altın/coin`);
  if (runCrystals?.combo > 0) parts.push(`${runCrystals.combo} combo`);
  const detail = parts.length
    ? parts.join("  +  ")
    : "Kat çıkarak, coin toplayarak ve combo ile kristal kazan";
  c.fillText(detail, boxX + 42, boxY + 41);

  c.textAlign = "center";
  if (world.mode === "daily" && lastRun?.newDailyRecord) {
    c.fillStyle = COLOR.gold;
    c.font = `14px ${DISPLAY}`;
    c.fillText("GÜNÜN REKORU!", W / 2, 328);
  } else if (lastRun?.newFloorRecord) {
    c.fillStyle = COLOR.gold;
    c.font = `14px ${DISPLAY}`;
    c.fillText("YENİ REKOR!", W / 2, 328);
  } else {
    c.fillStyle = COLOR.dim;
    c.font = `600 14px ${FONT}`;
    c.fillText("REKOR  " + Math.max(stats.bestFloor, world.maxFloor) + ". KAT", W / 2, 328);
  }

  // Bu oyunda açılanlar — ödülü hemen göstermek geri dönüşü besliyor
  if (unlocks?.length) {
    c.fillStyle = COLOR.ice;
    c.font = `600 12px ${FONT}`;
    const line = unlocks.slice(0, 2).join("  ·  ");
    c.fillText("AÇILDI:  " + line, W / 2, 349);
  }

  if (canRestart) {
    // İsteğe bağlı ödüllü reklam teklifleri: geri sayım veya baskı yok
    const offerY = 368;
    if (canContinue && canDouble) {
      button(c, regions, {
        x: W / 2 - 144,
        y: offerY,
        w: 140,
        h: 40,
        label: "DEVAM (REKLAM)",
        action: "ad-continue",
        small: true,
      });
      button(c, regions, {
        x: W / 2 + 4,
        y: offerY,
        w: 140,
        h: 40,
        label: `2X (+${doubleAmount})`,
        action: "ad-double",
        small: true,
      });
    } else if (canContinue) {
      button(c, regions, {
        x: W / 2 - 110,
        y: offerY,
        w: 220,
        h: 40,
        label: "DEVAM ET (REKLAM)",
        action: "ad-continue",
        small: true,
      });
    } else if (canDouble) {
      button(c, regions, {
        x: W / 2 - 110,
        y: offerY,
        w: 220,
        h: 40,
        label: `2X KRİSTAL (+${doubleAmount})`,
        action: "ad-double",
        small: true,
      });
    }

    // TEKRAR OYNA her zaman belirgin, sabit ve kolayca erişilebilir
    const bw = 220;
    const playY = 422;
    button(c, regions, { x: W / 2 - bw / 2, y: playY, w: bw, h: 46, label: "TEKRAR OYNA", action: "play", accent: true });
    button(c, regions, { x: W / 2 - bw / 2, y: playY + 54, w: 106, h: 38, label: "PAYLAŞ", action: "share", small: true });
    button(c, regions, { x: W / 2 + 4, y: playY + 54, w: 106, h: 38, label: "MENÜ", action: "menu", small: true });

    const feedback = adFeedback || shareState;
    if (feedback?.text) {
      c.textAlign = "center";
      c.fillStyle = feedback.ok ? COLOR.ice : COLOR.danger;
      c.font = `600 13px ${FONT}`;
      c.fillText(feedback.text, W / 2, playY + 112);
    }

    c.globalAlpha = blink();
    c.fillStyle = COLOR.goldHot;
    c.font = `11px ${DISPLAY}`;
    c.textAlign = "center";
    c.fillText(isTouch ? "TEKRAR İÇİN DOKUN" : "TEKRAR İÇİN BOŞLUK", W / 2, 658);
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

/* ================= ÖDÜLLER: GÜNLÜK GÖREVLER + BAŞARIMLAR ================= */

export function drawAchievements(c, { unlockedIds, stats, dailyQuests = [], tab = "quests", crystals = 0 }) {
  const regions = [];
  veil(c, 0.92);

  c.textAlign = "left";
  c.fillStyle = COLOR.ice;
  c.font = `20px ${DISPLAY}`;
  c.fillText("ÖDÜLLER", 24, 40);
  drawCrystalBadge(c, W - 22, 18, crystals, "right");

  // 2 sekme: GÜNLÜK GÖREVLER / BAŞARIMLAR
  button(c, regions, {
    x: 24,
    y: 54,
    w: 170,
    h: 32,
    label: "GÜNLÜK GÖREVLER",
    action: "rewards-tab:quests",
    accent: tab === "quests",
    small: true,
  });
  button(c, regions, {
    x: 206,
    y: 54,
    w: 170,
    h: 32,
    label: `BAŞARIM (${unlockedIds.length}/${ACHIEVEMENTS.length})`,
    action: "rewards-tab:achievements",
    accent: tab === "achievements",
    small: true,
  });

  if (tab === "quests") {
    c.textAlign = "center";
    c.fillStyle = COLOR.dim;
    c.font = `600 13px ${FONT}`;
    c.fillText("Her gün 3 yeni görev — tamamladığın an kristal hesabına geçer", W / 2, 112);

    const x = 24;
    const w = W - 48;
    let y = 132;
    const cardH = 114;

    for (const q of dailyQuests) {
      c.fillStyle = q.done ? "rgba(126,245,181,0.10)" : "rgba(255,255,255,0.045)";
      roundRect(c, x, y, w, cardH, 12);
      c.fill();
      c.strokeStyle = q.done ? "rgba(126,245,181,0.55)" : "rgba(168,229,240,0.18)";
      c.lineWidth = q.done ? 1.6 : 1;
      c.stroke();

      c.textAlign = "left";
      c.fillStyle = q.done ? "#7ef5b5" : COLOR.text;
      c.font = `700 17px ${FONT}`;
      c.fillText((q.done ? "✓ " : "") + q.name, x + 14, y + 28);

      // Sağ üstte kristal ödülü
      c.textAlign = "right";
      c.fillStyle = q.done ? "#7ef5b5" : COLOR.goldHot;
      c.font = `700 14px ${FONT}`;
      c.fillText(q.done ? "ALINDI" : `+${q.reward} KRİSTAL`, x + w - 14, y + 27);

      c.textAlign = "left";
      c.fillStyle = COLOR.dim;
      c.font = `600 13px ${FONT}`;
      c.fillText(q.desc, x + 14, y + 50);

      // İlerleme çubuğu
      const barX = x + 14;
      const barY = y + 72;
      const barW = w - 28;
      const barH = 10;
      const pct = Math.min(1, q.target > 0 ? q.value / q.target : 0);
      c.fillStyle = "rgba(255,255,255,0.10)";
      roundRect(c, barX, barY, barW, barH, 5);
      c.fill();
      if (pct > 0) {
        c.fillStyle = q.done ? "#7ef5b5" : COLOR.gold;
        roundRect(c, barX, barY, Math.max(10, barW * pct), barH, 5);
        c.fill();
      }

      c.textAlign = "right";
      c.fillStyle = COLOR.ice;
      c.font = `700 12px ${FONT}`;
      c.fillText(`${q.value} / ${q.target}`, x + w - 14, y + 99);

      y += cardH + 14;
    }

    button(c, regions, { x: W / 2 - 95, y: H - 58, w: 190, h: 42, label: "GERİ", action: "menu", accent: true });
    return regions;
  }

  // BAŞARIMLAR sekmesi
  const x = 26;
  const w = W - 52;
  let y = 102;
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

export function drawSettings(c, { settings, confirmWipe = false, notice = "", showRestore = false }) {
  const regions = [];
  veil(c, 0.9);

  c.textAlign = "center";
  c.fillStyle = COLOR.ice;
  c.font = `22px ${DISPLAY}`;
  c.fillText("AYARLAR", W / 2, H * 0.18);

  const x = 48;
  const w = W - 96;
  let y = H * 0.25;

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
    c.fillText(notice, W / 2, H * 0.56);
  }

  const baseY = H * 0.61;
  button(c, targetRegions, { x: W / 2 - 105, y: baseY, w: 210, h: 42, label: "GERİ", action: "menu", accent: true });
  let nextY = baseY + 52;

  // Satın alımları geri yükle: yalnızca gerçek para görünür (13+) oyuncularda gösterilir
  if (showRestore) {
    button(c, targetRegions, {
      x: W / 2 - 105,
      y: nextY,
      w: 210,
      h: 34,
      label: "SATIN ALIMLARI GERİ YÜKLE",
      action: "restore-purchases",
      small: true,
    });
    nextY += 42;
  }

  button(c, targetRegions, {
    x: W / 2 - 105,
    y: nextY,
    w: 210,
    h: 34,
    label: "İLERLEMEYİ SIFIRLA",
    action: "wipe-ask",
    small: true,
  });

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

/* ================= MAĞAZA ================= */

const SHOP_TABS = [
  { id: SLOTS.ACCESSORY, label: "AKSESUAR" },
  { id: SLOTS.TRAIL, label: "İZ" },
  { id: SLOTS.COSTUME, label: "KOSTÜM" },
];

/** Tek bir mağaza kartının önizleme kutusu (karakter + eşya veya iz). */
function drawItemPreview(c, x, y, w, h, item, character, rarity) {
  c.fillStyle = "rgba(4,12,22,.72)";
  roundRect(c, x, y, w, h, 9);
  c.fill();
  c.strokeStyle = rarity.color;
  c.globalAlpha = 0.45;
  c.lineWidth = 1.2;
  c.stroke();
  c.globalAlpha = 1;

  if (item.slot === SLOTS.TRAIL) {
    drawTrailPreview(c, x + w / 2, y + h / 2, item.id, performance.now(), 1.05);
  } else {
    drawCharacterPreview(
      c,
      x + w / 2,
      y + h / 2 + 5,
      character.look,
      1.32,
      false,
      { [item.slot]: item.id }
    );
  }
}

/** Nadirlik etiketi (SIRADAN / NADİR / EFSANEVİ / ÖZEL PAKET). */
function drawRarityTag(c, rightX, topY, rarity) {
  c.save();
  c.font = `700 10px ${FONT}`;
  const tw = c.measureText(rarity.label).width;
  const pw = tw + 12;
  const ph = 17;
  c.fillStyle = rarity.bg;
  roundRect(c, rightX - pw, topY, pw, ph, 5);
  c.fill();
  c.fillStyle = rarity.color;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(rarity.label, rightX - pw / 2, topY + ph / 2 + 0.5);
  c.restore();
}

export function drawShop(
  c,
  {
    crystals = 0,
    owned = [],
    equipped = {},
    adProgress = {},
    adInfo = null,
    tab = SLOTS.ACCESSORY,
    character,
    confirmBuy = null,
    notice = "",
    hideRealMoney = false,
  }
) {
  const regions = [];
  const targetRegions = confirmBuy ? [] : regions;
  veil(c, 0.92);

  // Üst başlık + bakiye rozeti
  c.textAlign = "left";
  c.fillStyle = COLOR.ice;
  c.font = `22px ${DISPLAY}`;
  c.fillText("MAĞAZA", 22, 40);
  drawCrystalBadge(c, W - 22, 18, crystals, "right");

  // Kategori sekmeleri (AKSESUAR / İZ / KOSTÜM)
  const tabW = 114;
  const tabGap = 9;
  const tabX0 = 20;
  const tabY = 54;
  SHOP_TABS.forEach((t, i) => {
    const active = t.id === tab;
    button(c, targetRegions, {
      x: tabX0 + i * (tabW + tabGap),
      y: tabY,
      w: tabW,
      h: 30,
      label: t.label,
      action: "shop-tab:" + t.id,
      accent: active,
      small: true,
    });
  });

  // Mağazada günlük +60 kristal ödüllü reklam çubuğu (günde en fazla 3)
  const barY = 92;
  const barH = 34;
  const usedShop = adInfo?.shopCrystalsToday ?? 0;
  const maxShop = adInfo?.shopCrystalLimit ?? 3;
  const usedDaily = adInfo?.totalToday ?? 0;
  const maxDaily = adInfo?.dailyLimit ?? 5;
  const canShopAd = usedShop < maxShop && usedDaily < maxDaily;

  c.fillStyle = "rgba(95,200,222,.10)";
  roundRect(c, 20, barY, W - 40, barH, 10);
  c.fill();
  c.strokeStyle = "rgba(95,200,222,.32)";
  c.lineWidth = 1.2;
  c.stroke();

  drawCrystalIcon(c, 36, barY + barH / 2, 6.5);
  c.textAlign = "left";
  c.fillStyle = COLOR.goldHot;
  c.font = `700 13px ${FONT}`;
  c.fillText(`+${AD_REWARDS.shopCrystals} KRİSTAL`, 49, barY + 15);
  c.fillStyle = COLOR.dim;
  c.font = `600 11px ${FONT}`;
  c.fillText(`Kristal: ${usedShop}/${maxShop}  ·  Günlük reklam: ${usedDaily}/${maxDaily}`, 49, barY + 28);

  button(c, targetRegions, {
    x: W - 128,
    y: barY + 4,
    w: 102,
    h: 26,
    label: canShopAd ? "REKLAM İZLE" : "LİMİT DOLDU",
    action: "shop-free-crystals",
    accent: canShopAd,
    small: true,
  });

  // Seçili sekmedeki eşyaları listele
  // Çocuk / bilinmeyen yaşta gerçek para ürünleri (Başlangıç Paketi sahip değilse) gizlenir
  const items = COSMETICS.filter((item) => {
    if (item.slot !== tab) return false;
    if (item.starterOnly && hideRealMoney && !owned.includes(item.id)) return false;
    return true;
  });

  const cardX = 20;
  const cardW = W - 40;
  const cardH = tab === SLOTS.ACCESSORY ? 105 : tab === SLOTS.TRAIL ? 122 : 162;
  const cardGap = tab === SLOTS.ACCESSORY ? 6 : tab === SLOTS.TRAIL ? 8 : 12;
  let y = 134;

  for (const item of items) {
    const isOwned = owned.includes(item.id);
    const isEquipped = equipped[item.slot] === item.id;
    const rarity = RARITY_META[item.rarity] || RARITY_META.common;

    // Kart arka planı
    c.fillStyle = isEquipped ? "rgba(255,179,71,.11)" : "rgba(255,255,255,.045)";
    roundRect(c, cardX, y, cardW, cardH, 12);
    c.fill();
    c.strokeStyle = isEquipped ? "rgba(255,179,71,.60)" : "rgba(168,229,240,.16)";
    c.lineWidth = isEquipped ? 1.8 : 1;
    c.stroke();

    // Sol önizleme kutusu
    const prevW = 74;
    const prevH = Math.min(cardH - 20, 96);
    drawItemPreview(c, cardX + 10, y + (cardH - prevH) / 2, prevW, prevH, item, character, rarity);

    // Sağ bilgi alanı
    const rx = cardX + 94;
    const rw = cardW - 104;

    c.textAlign = "left";
    c.fillStyle = isEquipped ? COLOR.goldHot : COLOR.text;
    c.font = `700 17px ${FONT}`;
    const title = item.starterOnly && !isOwned ? STARTER_PACK.name : item.name;
    c.fillText(title, rx, y + 24);

    drawRarityTag(c, cardX + cardW - 10, y + 10, rarity);

    // Açıklama
    c.fillStyle = COLOR.dim;
    c.font = `600 12px ${FONT}`;
    const descText = item.starterOnly && !isOwned ? STARTER_PACK.desc : item.desc;
    wrapText(c, descText, rx, y + 41, rw, 14, item.slot === SLOTS.COSTUME ? 2 : 1);

    // Durum / fiyat / düğmeler
    const btnY = y + cardH - 38;
    const btnH = 30;

    if (isOwned) {
      c.textAlign = "left";
      c.fillStyle = isEquipped ? COLOR.gold : COLOR.ice;
      c.font = `700 12px ${FONT}`;
      c.fillText(isEquipped ? "TAKILI" : "SAHİPSİN", rx, btnY - 7);

      if (isEquipped) {
        button(c, targetRegions, {
          x: rx,
          y: btnY,
          w: 112,
          h: btnH,
          label: "ÇIKAR",
          action: "shop-unequip:" + item.slot,
          small: true,
        });
      } else {
        button(c, targetRegions, {
          x: rx,
          y: btnY,
          w: 112,
          h: btnH,
          label: "TAK",
          action: "shop-equip:" + item.id,
          accent: true,
          small: true,
        });
      }
    } else if (item.starterOnly) {
      // Başlangıç Paketi (tek seferlik, gerçek para)
      c.textAlign = "left";
      c.fillStyle = COLOR.goldHot;
      c.font = `700 13px ${FONT}`;
      c.fillText("Tek seferlik  ·  " + STARTER_PACK.priceLabel, rx, btnY - 8);

      button(c, targetRegions, {
        x: rx,
        y: btnY,
        w: 168,
        h: btnH,
        label: "SATIN AL · " + STARTER_PACK.priceLabel,
        action: "shop-rm:" + STARTER_PACK.productId,
        accent: true,
        small: true,
      });
    } else {
      // Kristal + (reklam veya gerçek para)
      const missing = Math.max(0, item.crystals - crystals);
      const canAfford = missing === 0;

      // Fiyat ve yetersiz bakiye bilgisi
      drawCrystalIcon(c, rx + 6, btnY - 12, 5.5);
      c.textAlign = "left";
      c.fillStyle = COLOR.ice;
      c.font = `700 13px ${FONT}`;
      c.fillText(String(item.crystals), rx + 16, btnY - 8);

      if (!canAfford) {
        c.fillStyle = "#ff9a76";
        c.font = `600 12px ${FONT}`;
        c.fillText(`(${missing} kristal eksik)`, rx + 52, btnY - 8);
      } else {
        c.fillStyle = COLOR.goldHot;
        c.font = `600 12px ${FONT}`;
        c.fillText("Alınabilir", rx + 52, btnY - 8);
      }

      const halfW = Math.floor((rw - 8) / 2);
      const hasSecondBtn = item.ads > 0 || (item.realMoney && !hideRealMoney);

      button(c, targetRegions, {
        x: rx,
        y: btnY,
        w: hasSecondBtn ? halfW : 156,
        h: btnH,
        label: "SATIN AL",
        action: "shop-buy-ask:" + item.id,
        accent: canAfford,
        small: true,
      });

      if (item.ads > 0) {
        const done = Math.min(item.ads, adProgress[item.id] || 0);
        button(c, targetRegions, {
          x: rx + halfW + 8,
          y: btnY,
          w: halfW,
          h: btnH,
          label: `REKLAM ${done}/${item.ads}`,
          action: "shop-ad:" + item.id,
          small: true,
        });
      } else if (item.realMoney && !hideRealMoney) {
        button(c, targetRegions, {
          x: rx + halfW + 8,
          y: btnY,
          w: halfW,
          h: btnH,
          label: item.realMoney.priceLabel,
          action: "shop-rm:" + item.realMoney.productId,
          accent: true,
          small: true,
        });
      }
    }

    y += cardH + cardGap;
  }

  // Kısa durum / uyarı metni (eksik kristal, satın alındı vb.)
  if (notice && !confirmBuy) {
    c.textAlign = "center";
    c.fillStyle = COLOR.goldHot;
    c.font = `700 13px ${FONT}`;
    c.fillText(notice, W / 2, H - 72);
  }

  // Alt geri düğmesi
  button(c, targetRegions, {
    x: W / 2 - 95,
    y: H - 56,
    w: 190,
    h: 42,
    label: "GERİ",
    action: "menu",
    accent: true,
  });

  // Harcama öncesi onay penceresi
  if (confirmBuy) {
    veil(c, 0.74);
    const bx = 34;
    const bw = W - 68;
    const bh = 276;
    const by = H * 0.27;
    const rarity = RARITY_META[confirmBuy.rarity] || RARITY_META.common;

    c.fillStyle = "#0b1a2a";
    roundRect(c, bx, by, bw, bh, 14);
    c.fill();
    c.strokeStyle = "rgba(255,179,71,.55)";
    c.lineWidth = 2;
    c.stroke();

    c.textAlign = "center";
    c.fillStyle = COLOR.gold;
    c.font = `16px ${DISPLAY}`;
    c.fillText("SATIN ALMAYI ONAYLA", W / 2, by + 34);

    drawItemPreview(c, W / 2 - 40, by + 50, 80, 84, confirmBuy, character, rarity);

    c.fillStyle = COLOR.text;
    c.font = `700 18px ${FONT}`;
    c.fillText(confirmBuy.name, W / 2, by + 158);

    c.fillStyle = COLOR.ice;
    c.font = `600 14px ${FONT}`;
    c.fillText(`${confirmBuy.crystals} Buz Kristali harcanacak.`, W / 2, by + 182);

    const remain = Math.max(0, crystals - confirmBuy.crystals);
    c.fillStyle = COLOR.dim;
    c.font = `600 13px ${FONT}`;
    c.fillText(`Kalan bakiye: ${remain} kristal`, W / 2, by + 202);

    const halfBtn = (bw - 44) / 2;
    button(c, regions, {
      x: bx + 16,
      y: by + 218,
      w: halfBtn,
      h: 42,
      label: "VAZGEÇ",
      action: "shop-buy-cancel",
      small: true,
    });
    button(c, regions, {
      x: bx + 28 + halfBtn,
      y: by + 218,
      w: halfBtn,
      h: 42,
      label: "ONAYLA",
      action: "shop-buy-confirm",
      accent: true,
      small: true,
    });
  }

  return regions;
}

/* ================= YAŞ GRUBU (TARAFSIZ DOĞUM YILI) ================= */

/**
 * İlk açılışta doğum yılını tamamen tarafsızca sorar.
 * "13 yaşından büyük olmalısın" gibi hiçbir yönlendirme içermez.
 */
export function drawAgeGate(c, { inputYear = "", error = "" }) {
  const regions = [];
  veil(c, 0.94);

  c.textAlign = "center";
  c.fillStyle = COLOR.ice;
  c.font = `24px ${DISPLAY}`;
  c.fillText("HOŞ GELDİN", W / 2, 108);

  c.fillStyle = COLOR.text;
  c.font = `600 16px ${FONT}`;
  c.fillText("Doğum yılını seç veya yaz", W / 2, 142);

  // 4 haneli yıl kutusu
  const boxW = 228;
  const boxH = 54;
  const boxX = W / 2 - boxW / 2;
  const boxY = 166;
  c.fillStyle = "rgba(11,26,42,.92)";
  roundRect(c, boxX, boxY, boxW, boxH, 12);
  c.fill();
  c.strokeStyle = error ? COLOR.danger : "rgba(168,229,240,.45)";
  c.lineWidth = 1.6;
  c.stroke();

  // Rakamları aralıklı göster (boş haneler alt çizgi)
  const chars = inputYear.padEnd(4, "_").slice(0, 4).split("");
  c.font = `700 30px ${FONT}`;
  c.textBaseline = "middle";
  chars.forEach((ch, i) => {
    const cx = boxX + 38 + i * 50;
    c.fillStyle = ch === "_" ? "rgba(111,139,160,.45)" : COLOR.goldHot;
    c.fillText(ch, cx, boxY + boxH / 2 + 1);
  });
  c.textBaseline = "alphabetic";

  if (error) {
    c.fillStyle = COLOR.danger;
    c.font = `600 13px ${FONT}`;
    c.fillText(error, W / 2, 238);
  }

  // 3x4 dokunmatik rakam takımı
  const keys = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
    ["SİL", "0", "←"],
  ];
  const kw = 72;
  const kh = 44;
  const kgap = 10;
  const gridW = kw * 3 + kgap * 2;
  const gx0 = W / 2 - gridW / 2;
  const gy0 = 252;

  keys.forEach((row, r) => {
    row.forEach((label, col) => {
      const action =
        label === "SİL"
          ? "age-clear"
          : label === "←"
            ? "age-back"
            : "age-digit:" + label;
      button(c, regions, {
        x: gx0 + col * (kw + kgap),
        y: gy0 + r * (kh + kgap),
        w: kw,
        h: kh,
        label,
        action,
        small: label === "SİL",
      });
    });
  });

  // Onay ve tarafsız geçme düğmeleri
  const ready = inputYear.length === 4;
  button(c, regions, {
    x: gx0,
    y: 480,
    w: gridW,
    h: 44,
    label: "DEVAM",
    action: "age-confirm",
    accent: ready,
  });

  button(c, regions, {
    x: gx0,
    y: 534,
    w: gridW,
    h: 34,
    label: "BELİRTMEK İSTEMİYORUM",
    action: "age-skip",
    small: true,
  });

  // Gizlilik açıklaması (yönlendirme olmadan)
  c.textAlign = "center";
  c.fillStyle = COLOR.dim;
  c.font = `600 12px ${FONT}`;
  c.fillText("Doğum yılın kaydedilmez ve hiçbir yere gönderilmez.", W / 2, 604);

  return regions;
}
