import { W, H, COLOR } from "../game/config.js";
import { roundRect, drawCharacterPreview } from "../render/renderer.js";
import { drawTrailPreview } from "../render/cosmetics.js";
import { CHARACTERS, isUnlocked, unlockLabel } from "../game/characters.js";
import { ACHIEVEMENTS } from "../game/achievements.js";
import { COSMETICS, RARITY_META, SLOTS, STARTER_PACK } from "../game/cosmetics.js";
import { AD_REWARDS, rankForFloors, nextRankForFloors } from "../game/economy.js";

const FONT = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const DISPLAY = "'Bungee', Impact, sans-serif";

/**
 * Ekranlar canvas'a çizilir ama tıklanabilir bölgeler döndürür.
 * main.js bu bölgeleri mantıksal koordinatta test eder — böylece
 * arayüz de oyunun geri kalanıyla aynı ölçekleme mantığında kalır,
 * ayrı bir DOM katmanı hizalama derdi çıkarmaz.
 */

/** Derin arktik gradyan perde + üstten yumuşak buz ışığı. */
function veil(c, alpha = 0.86) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(6,16,28,${Math.min(0.96, alpha)})`);
  g.addColorStop(0.5, `rgba(8,20,34,${Math.min(0.96, alpha * 0.96)})`);
  g.addColorStop(1, `rgba(3,9,17,${Math.min(0.98, alpha + 0.06)})`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);

  // Üst ortada yumuşak arktik spot parlaması
  const spot = c.createRadialGradient(W / 2, 110, 12, W / 2, 110, 230);
  spot.addColorStop(0, "rgba(110,210,242,0.12)");
  spot.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = spot;
  c.fillRect(0, 0, W, 360);
}

/** Buzlu cam kart bileşeni (gölge + üst parlama + kenar çizgisi). */
function glassCard(c, x, y, w, h, { radius = 14, highlight = false, border = null, fillTop = null, fillBot = null } = {}) {
  c.save();
  // Yumuşak kart düşüm gölgesi
  c.fillStyle = "rgba(0,0,0,0.34)";
  roundRect(c, x, y + 4, w, h, radius);
  c.fill();

  const g = c.createLinearGradient(0, y, 0, y + h);
  if (fillTop && fillBot) {
    g.addColorStop(0, fillTop);
    g.addColorStop(1, fillBot);
  } else if (highlight) {
    g.addColorStop(0, "rgba(255,190,85,0.18)");
    g.addColorStop(1, "rgba(28,36,48,0.74)");
  } else {
    g.addColorStop(0, "rgba(24,48,72,0.62)");
    g.addColorStop(1, "rgba(9,20,34,0.78)");
  }
  c.fillStyle = g;
  roundRect(c, x, y, w, h, radius);
  c.fill();

  c.strokeStyle =
    border || (highlight ? "rgba(255,196,95,0.62)" : "rgba(168,229,240,0.20)");
  c.lineWidth = highlight ? 1.6 : 1.1;
  c.stroke();

  // Üst kenarda ince cam yansıması
  c.fillStyle = highlight ? "rgba(255,235,180,0.24)" : "rgba(255,255,255,0.11)";
  c.fillRect(x + radius, y + 1, Math.max(0, w - radius * 2), 1.2);
  c.restore();
}

/**
 * 3D hissiyatlı dokunmatik düğme.
 * primary: parlak altın ana eylem düğmesi (OYNA / TEKRAR OYNA / DEVAM ET)
 * accent: vurgulu buz/altın cam düğme
 * danger: kırmızı tehlike/sıfırlama düğmesi
 */
function button(
  c,
  regions,
  {
    x,
    y,
    w,
    h,
    label,
    action,
    primary = false,
    accent = false,
    danger = false,
    small = false,
    badge = null,
  }
) {
  const r = h >= 44 ? 13 : 10;
  c.save();

  // Alt derinlik gölgesi
  c.fillStyle = primary ? "rgba(120,56,0,0.52)" : "rgba(0,0,0,0.36)";
  roundRect(c, x, y + 3, w, h, r);
  c.fill();

  // Gövde gradyanı
  const g = c.createLinearGradient(0, y, 0, y + h);
  if (primary) {
    g.addColorStop(0, "#ffe08a");
    g.addColorStop(0.45, "#ffb840");
    g.addColorStop(1, "#e58a14");
  } else if (danger) {
    g.addColorStop(0, "rgba(255,105,110,0.32)");
    g.addColorStop(1, "rgba(165,30,42,0.44)");
  } else if (accent) {
    g.addColorStop(0, "rgba(255,192,86,0.26)");
    g.addColorStop(1, "rgba(130,76,18,0.28)");
  } else {
    g.addColorStop(0, "rgba(32,64,92,0.64)");
    g.addColorStop(1, "rgba(14,30,48,0.80)");
  }
  c.fillStyle = g;
  roundRect(c, x, y, w, h, r);
  c.fill();

  // Üst iç parlama çizgisi
  c.fillStyle = primary
    ? "rgba(255,255,255,0.45)"
    : accent
      ? "rgba(255,228,165,0.26)"
      : "rgba(255,255,255,0.14)";
  c.fillRect(x + r, y + 1.2, Math.max(0, w - r * 2), 1.4);

  // Dış çerçeve
  c.strokeStyle = primary
    ? "#fff0be"
    : danger
      ? "rgba(255,105,110,0.75)"
      : accent
        ? "rgba(255,196,95,0.65)"
        : "rgba(168,229,240,0.32)";
  c.lineWidth = primary ? 1.6 : 1.3;
  roundRect(c, x, y, w, h, r);
  c.stroke();

  // Yazı
  const fontSize = primary ? 15 : small ? 11 : 13;
  c.font = `${fontSize}px ${DISPLAY}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  if (primary) {
    c.fillStyle = "rgba(255,245,215,0.5)";
    c.fillText(label, x + w / 2, y + h / 2 + 2);
    c.fillStyle = "#1b0e02";
    c.fillText(label, x + w / 2, y + h / 2 + 0.5);
  } else {
    c.fillStyle = "rgba(0,0,0,0.45)";
    c.fillText(label, x + w / 2, y + h / 2 + 2);
    c.fillStyle = danger ? "#ff989c" : accent ? COLOR.goldHot : "#dff6ff";
    c.fillText(label, x + w / 2, y + h / 2 + 0.5);
  }

  // İsteğe bağlı sağ üst bildirim rozeti (örn. açık görev sayısı)
  if (badge) {
    const bx = x + w - 8;
    const by = y + 4;
    c.fillStyle = "#ff5a5f";
    c.beginPath();
    c.arc(bx, by, 8.5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#081422";
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = "#ffffff";
    c.font = `700 10px ${FONT}`;
    c.fillText(String(badge), bx, by + 0.5);
  }

  c.restore();
  regions.push({ x, y, w, h, action });
}

/** Modern açma/kapama anahtarı satırı. */
function toggle(c, regions, { x, y, w, label, on, action }) {
  const h = 42;
  glassCard(c, x, y, w, h, { radius: 11, highlight: on });

  c.save();
  c.fillStyle = on ? "#f2fbff" : COLOR.text;
  c.font = `700 15px ${FONT}`;
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.fillText(label, x + 14, y + h / 2 + 0.5);

  const sw = 46;
  const sh = 22;
  const sx = x + w - sw - 12;
  const sy = y + h / 2 - sh / 2;
  c.fillStyle = on ? "#ffb347" : "rgba(255,255,255,0.14)";
  roundRect(c, sx, sy, sw, sh, sh / 2);
  c.fill();
  c.strokeStyle = on ? "rgba(255,236,180,0.65)" : "rgba(255,255,255,0.14)";
  c.lineWidth = 1;
  c.stroke();

  const kx = on ? sx + sw - 11 : sx + 11;
  c.fillStyle = "rgba(0,0,0,0.28)";
  c.beginPath();
  c.arc(kx, sy + sh / 2 + 1, 7.5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = on ? "#fffaf0" : "#98aebf";
  c.beginPath();
  c.arc(kx, sy + sh / 2, 7.5, 0, Math.PI * 2);
  c.fill();
  c.restore();

  regions.push({ x, y, w, h, action });
}

function blink() {
  return 0.45 + ((Math.sin(performance.now() / 320) + 1) / 2) * 0.55;
}

/** Buz Kristali simgesi (elmas şekli, küçük ekranlarda net okunur). */
export function drawCrystalIcon(c, x, y, r = 7) {
  c.save();
  c.translate(x, y);

  // Hafif dış ışıltı
  c.fillStyle = "rgba(126,242,255,0.22)";
  c.beginPath();
  c.arc(0, 0, r * 1.25, 0, Math.PI * 2);
  c.fill();

  c.beginPath();
  c.moveTo(0, -r);
  c.lineTo(r * 0.72, 0);
  c.lineTo(0, r);
  c.lineTo(-r * 0.72, 0);
  c.closePath();
  c.fillStyle = "#4ec1da";
  c.fill();

  // Üst sol parlak yüzey
  c.beginPath();
  c.moveTo(0, -r);
  c.lineTo(r * 0.72, 0);
  c.lineTo(0, -r * 0.08);
  c.lineTo(-r * 0.72, 0);
  c.closePath();
  c.fillStyle = "#dcf8ff";
  c.fill();

  c.strokeStyle = "rgba(255,255,255,0.68)";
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
  const h = 30;
  const w = Math.max(76, tw + 38);
  const bx = align === "right" ? x - w : align === "center" ? x - w / 2 : x;

  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(22,52,78,0.88)");
  g.addColorStop(1, "rgba(9,22,36,0.92)");
  c.fillStyle = g;
  roundRect(c, bx, y, w, h, 15);
  c.fill();
  c.strokeStyle = "rgba(115,220,245,0.58)";
  c.lineWidth = 1.4;
  c.stroke();

  c.fillStyle = "rgba(255,255,255,0.16)";
  c.fillRect(bx + 14, y + 1.2, w - 28, 1);

  drawCrystalIcon(c, bx + 16, y + h / 2, 7);

  c.fillStyle = "#e6fbff";
  c.textAlign = "right";
  c.textBaseline = "middle";
  c.fillText(text, bx + w - 12, y + h / 2 + 0.5);
  c.restore();
}

/** Ekran başlığı: üst ince vurgu çizgisi ve keskin tipografi. */
function drawScreenHeader(c, title, y = 42, align = "center", x = W / 2) {
  c.save();
  c.textAlign = align;
  c.font = `22px ${DISPLAY}`;
  c.fillStyle = "rgba(0,0,0,0.45)";
  c.fillText(title, x, y + 2);
  const g = c.createLinearGradient(0, y - 20, 0, y + 4);
  g.addColorStop(0, "#f2fdff");
  g.addColorStop(1, "#8edef0");
  c.fillStyle = g;
  c.fillText(title, x, y);
  c.restore();
}

/* ================= MENÜ ================= */

export function drawMenu(
  c,
  {
    stats,
    isTouch,
    crystals = 0,
    dailyBanner = null,
    dailyTower = null,
    openQuests = 0,
    character = null,
    cosmetics = null,
  }
) {
  const regions = [];
  veil(c, 0.82);

  // Üst çubuk: solda günlük seri rozeti, sağda Buz Kristali bakiyesi
  const streak = stats.streak ?? 0;
  if (streak >= 1 && (stats.runs > 0 || dailyBanner)) {
    const label = `🔥 ${streak} GÜN SERİ`;
    c.save();
    c.font = `700 13px ${FONT}`;
    const sw = Math.max(88, c.measureText(label).width + 22);
    const sx = 20;
    const sy = 18;
    const g = c.createLinearGradient(0, sy, 0, sy + 30);
    g.addColorStop(0, "rgba(255,179,71,0.24)");
    g.addColorStop(1, "rgba(95,48,10,0.42)");
    c.fillStyle = g;
    roundRect(c, sx, sy, sw, 30, 15);
    c.fill();
    c.strokeStyle = "rgba(255,196,95,0.52)";
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = COLOR.goldHot;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(label, sx + sw / 2, sy + 15.5);
    c.restore();
  }
  drawCrystalBadge(c, W - 20, 18, crystals, "right");

  // Yeni gün giriş ödülü bildirimi
  if (dailyBanner && dailyBanner.amount > 0) {
    const bw = 286;
    const bh = 28;
    const bx = W / 2 - bw / 2;
    const by = 56;
    glassCard(c, bx, by, bw, bh, { radius: 14, highlight: true });
    drawCrystalIcon(c, bx + 18, by + bh / 2, 6);
    c.textAlign = "center";
    c.fillStyle = COLOR.goldHot;
    c.font = `700 13px ${FONT}`;
    c.fillText(
      `GÜNLÜK GİRİŞ: +${dailyBanner.amount} KRİSTAL  ·  ${dailyBanner.streak}. GÜN`,
      W / 2 + 8,
      by + 18.5
    );
  }

  // Hero Başlık: Katmanlı Buz Kule logosu
  const titleY = dailyBanner && dailyBanner.amount > 0 ? 132 : 126;
  c.save();
  c.textAlign = "center";
  c.font = `38px ${DISPLAY}`;
  c.fillStyle = "rgba(0,0,0,0.55)";
  c.fillText("BUZ KULE", W / 2, titleY + 4);
  const tg = c.createLinearGradient(0, titleY - 34, 0, titleY + 4);
  tg.addColorStop(0, "#ffffff");
  tg.addColorStop(0.55, "#b7f0fc");
  tg.addColorStop(1, "#5ec5df");
  c.fillStyle = tg;
  c.fillText("BUZ KULE", W / 2, titleY);

  // Alt slogan şeridi
  const tagText = "HIZLAN · ZIPLA · ZİRVEYE TIRMAN";
  c.font = `700 12px ${FONT}`;
  const tagW = c.measureText(tagText).width + 24;
  c.fillStyle = "rgba(255,179,71,0.14)";
  roundRect(c, W / 2 - tagW / 2, titleY + 12, tagW, 21, 10.5);
  c.fill();
  c.strokeStyle = "rgba(255,196,95,0.34)";
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = COLOR.goldHot;
  c.fillText(tagText, W / 2, titleY + 26.5);
  c.restore();

  // Canlı Karakter Vitrini + İstatistik + Tırmanıcı Rütbesi Kartı
  const heroX = 24;
  const heroY = titleY + 42;
  const heroW = W - 48;
  const heroH = 122;
  glassCard(c, heroX, heroY, heroW, heroH, { radius: 16 });

  // Sol: Işıklı kaide üzerinde seçili karakter ve takılı kozmetikler
  const pedX = heroX + 54;
  const pedY = heroY + 60;
  const glow = c.createRadialGradient(pedX, pedY, 4, pedX, pedY, 42);
  glow.addColorStop(0, "rgba(126,242,255,0.26)");
  glow.addColorStop(1, "rgba(126,242,255,0)");
  c.fillStyle = glow;
  c.beginPath();
  c.arc(pedX, pedY, 42, 0, Math.PI * 2);
  c.fill();

  // Buz kaidesi
  c.fillStyle = "rgba(168,229,240,0.22)";
  c.beginPath();
  c.ellipse(pedX, heroY + 84, 30, 6.5, 0, 0, Math.PI * 2);
  c.fill();

  const bob = Math.sin(performance.now() / 360) * 2.2;
  const activeChar = character || CHARACTERS[0];
  drawCharacterPreview(c, pedX, pedY + bob, activeChar.look, 1.44, false, cosmetics);

  // Sağ: Karakter adı + Tırmanıcı Rütbesi rozeti + 3 kompakt istatistik kutusu
  const infoX = heroX + 104;
  const rank = rankForFloors(stats.totalFloors || 0);
  const nextRank = nextRankForFloors(stats.totalFloors || 0);

  c.textAlign = "left";
  c.fillStyle = "#f2fbff";
  c.font = `700 18px ${FONT}`;
  c.fillText(activeChar.name, infoX, heroY + 26);

  // Sağ üstte parlak Tırmanıcı Rütbesi rozeti
  const rankLabel = `★ ${rank.name.toUpperCase()}`;
  c.font = `700 10px ${FONT}`;
  const rankW = c.measureText(rankLabel).width + 14;
  const rankX = heroX + heroW - rankW - 10;
  c.fillStyle = rank.bg;
  roundRect(c, rankX, heroY + 11, rankW, 18, 9);
  c.fill();
  c.strokeStyle = rank.color;
  c.globalAlpha = 0.55;
  c.lineWidth = 1;
  c.stroke();
  c.globalAlpha = 1;
  c.textAlign = "center";
  c.fillStyle = rank.color;
  c.fillText(rankLabel, rankX + rankW / 2, heroY + 23.5);

  // 3 mini istatistik hücresi
  const statItems = [
    ["REKOR", stats.bestFloor > 0 ? `${stats.bestFloor}. KAT` : "—"],
    ["OYUN", String(stats.runs || 0)],
    ["TOPLAM", `${stats.totalFloors || 0} KAT`],
  ];
  const cellW = 73;
  const cellGap = 6;
  statItems.forEach(([lbl, val], i) => {
    const cx = infoX + i * (cellW + cellGap);
    const cy = heroY + 37;
    c.fillStyle = "rgba(4,12,22,0.52)";
    roundRect(c, cx, cy, cellW, 50, 9);
    c.fill();
    c.strokeStyle = "rgba(168,229,240,0.14)";
    c.lineWidth = 1;
    c.stroke();

    c.textAlign = "center";
    c.fillStyle = COLOR.dim;
    c.font = `700 9.5px ${FONT}`;
    c.fillText(lbl, cx + cellW / 2, cy + 16);
    c.fillStyle = i === 0 && stats.bestFloor > 0 ? COLOR.goldHot : COLOR.ice;
    c.font = `700 14.5px ${FONT}`;
    c.fillText(val, cx + cellW / 2, cy + 36);
  });

  // Kartın altında sonraki rütbe ilerleme çubuğu
  const rBarX = infoX;
  const rBarY = heroY + 97;
  const rBarW = heroW - 114;
  c.fillStyle = "rgba(4,12,22,0.62)";
  roundRect(c, rBarX, rBarY, rBarW, 6, 3);
  c.fill();
  const rPct = nextRank
    ? Math.max(0.06, Math.min(1, ((stats.totalFloors || 0) - rank.minFloors) / Math.max(1, nextRank.minFloors - rank.minFloors)))
    : 1;
  c.fillStyle = rank.color;
  roundRect(c, rBarX, rBarY, rBarW * rPct, 6, 3);
  c.fill();

  c.textAlign = "left";
  c.fillStyle = COLOR.dim;
  c.font = `600 10px ${FONT}`;
  const progText = nextRank
    ? `Sonraki: ${nextRank.name} (${nextRank.minFloors - (stats.totalFloors || 0)} kat · +${nextRank.reward}◆)`
    : "En üst tırmanıcı rütbesine ulaştın!";
  c.fillText(progText, rBarX, heroY + 115);

  // Karakter vitrinine dokununca karakter seçimini aç
  regions.push({ x: heroX, y: heroY, w: 100, h: heroH, action: "characters" });

  // Kompakt tek satır kontrol ipucu
  const tipY = heroY + heroH + 18;
  c.textAlign = "center";
  c.fillStyle = "rgba(155,190,214,0.82)";
  c.font = `600 12.5px ${FONT}`;
  c.fillText(
    isTouch
      ? "◀ ▶ Koş  ·  ZIPLA (havada: Atılım)  ·  Aşağı kaydır: Dalış"
      : "← → / A D Koş  ·  BOŞLUK Zıpla & Atılım  ·  ↓ / S Dalış",
    W / 2,
    tipY
  );

  // Ana Eylem Düğmeleri
  const bw = 244;
  const bx = W / 2 - bw / 2;
  const by = tipY + 18;
  button(c, regions, {
    x: bx,
    y: by,
    w: bw,
    h: 50,
    label: "▶  OYNA",
    action: "play",
    primary: true,
  });

  // Sabit tohumlu günlük yarış modu
  const dailyLabel =
    (dailyTower?.bestFloor || 0) > 0
      ? `★ GÜNÜN KULESİ · ${dailyTower.bestFloor}. KAT`
      : "★ GÜNÜN KULESİ";
  button(c, regions, {
    x: bx,
    y: by + 58,
    w: bw,
    h: 38,
    label: dailyLabel,
    action: "play-daily",
    accent: true,
    small: true,
  });

  // İkinci sıra: KARAKTER + MAĞAZA
  const halfW = (bw - 10) / 2;
  button(c, regions, {
    x: bx,
    y: by + 104,
    w: halfW,
    h: 40,
    label: "KARAKTER",
    action: "characters",
    small: true,
  });
  button(c, regions, {
    x: bx + halfW + 10,
    y: by + 104,
    w: halfW,
    h: 40,
    label: "MAĞAZA",
    action: "shop",
    accent: true,
    small: true,
  });

  // Alt 3'lü yardımcı çubuk: AYAR / SKOR / ÖDÜL
  const thirdW = (bw - 16) / 3;
  button(c, regions, {
    x: bx,
    y: by + 152,
    w: thirdW,
    h: 36,
    label: "AYAR",
    action: "settings",
    small: true,
  });
  button(c, regions, {
    x: bx + thirdW + 8,
    y: by + 152,
    w: thirdW,
    h: 36,
    label: "SKOR",
    action: "scores",
    small: true,
  });
  button(c, regions, {
    x: bx + (thirdW + 8) * 2,
    y: by + 152,
    w: thirdW,
    h: 36,
    label: "ÖDÜL",
    action: "achievements",
    accent: openQuests > 0,
    small: true,
    badge: openQuests > 0 ? openQuests : null,
  });

  c.globalAlpha = blink();
  c.fillStyle = COLOR.goldHot;
  c.font = `11px ${DISPLAY}`;
  c.textAlign = "center";
  c.fillText(isTouch ? "BAŞLAMAK İÇİN DOKUN" : "BAŞLAMAK İÇİN BOŞLUK", W / 2, H - 24);
  c.globalAlpha = 1;

  return regions;
}

/* ================= DURAKLAT ================= */

export function drawPause(c, { world }) {
  const regions = [];
  veil(c, 0.8);

  const cw = 304;
  const ch = 314;
  const cx = W / 2 - cw / 2;
  const cy = H * 0.24;
  glassCard(c, cx, cy, cw, ch, { radius: 18 });

  drawScreenHeader(c, "DURAKLATILDI", cy + 44);

  // 2 kompakt durum kutusu (KAT ve SKOR)
  const chipW = 124;
  const chipY = cy + 64;
  const chips = [
    ["KAT", String(world.maxFloor)],
    ["SKOR", String(Math.floor(world.score))],
  ];
  chips.forEach(([lbl, val], i) => {
    const px = cx + 22 + i * (chipW + 12);
    c.fillStyle = "rgba(4,12,22,0.56)";
    roundRect(c, px, chipY, chipW, 50, 10);
    c.fill();
    c.strokeStyle = "rgba(168,229,240,0.16)";
    c.lineWidth = 1;
    c.stroke();
    c.textAlign = "center";
    c.fillStyle = COLOR.dim;
    c.font = `700 10px ${FONT}`;
    c.fillText(lbl, px + chipW / 2, chipY + 17);
    c.fillStyle = i === 0 ? "#f2fbff" : COLOR.ice;
    c.font = `700 22px ${FONT}`;
    c.fillText(val, px + chipW / 2, chipY + 40);
  });

  const bw = 228;
  const bx = W / 2 - bw / 2;
  button(c, regions, { x: bx, y: cy + 132, w: bw, h: 48, label: "▶  DEVAM ET", action: "resume", primary: true });
  button(c, regions, { x: bx, y: cy + 190, w: bw, h: 42, label: "YENİDEN BAŞLA", action: "play" });
  button(c, regions, { x: bx, y: cy + 242, w: bw, h: 42, label: "ANA MENÜ", action: "menu" });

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
  veil(c, 0.88);

  // Sağ üstte güncel Buz Kristali bakiyesi (sayarak artar)
  drawCrystalBadge(c, W - 20, 18, crystals, "right");

  // Başlık
  c.save();
  c.textAlign = "center";
  c.font = `28px ${DISPLAY}`;
  c.fillStyle = "rgba(0,0,0,0.55)";
  c.fillText("DÜŞTÜN", W / 2, 82);
  c.fillStyle = "#ff6b70";
  c.fillText("DÜŞTÜN", W / 2, 80);
  c.restore();

  if (world.mode === "daily" && world.dailyDate) {
    c.textAlign = "center";
    c.fillStyle = COLOR.goldHot;
    c.font = `700 12px ${FONT}`;
    c.fillText(`★ GÜNÜN KULESİ · ${world.dailyDate}`, W / 2, 100);
  }

  // Ana Özet Kartı (Büyük kat numarası + 3 alt metrik)
  const cardX = 24;
  const cardY = 110;
  const cardW = W - 48;
  const cardH = 142;
  const isNewRecord =
    (world.mode === "daily" && lastRun?.newDailyRecord) || lastRun?.newFloorRecord;
  glassCard(c, cardX, cardY, cardW, cardH, { radius: 16, highlight: Boolean(isNewRecord) });

  c.textAlign = "center";
  c.fillStyle = isNewRecord ? COLOR.goldHot : COLOR.dim;
  c.font = `700 11px ${FONT}`;
  c.fillText(
    isNewRecord
      ? world.mode === "daily"
        ? "★ GÜNÜN REKORU!"
        : "★ YENİ REKOR!"
      : "ULAŞTIĞIN KAT",
    W / 2,
    cardY + 20
  );

  c.fillStyle = "#f4fcff";
  c.font = `700 50px ${FONT}`;
  c.fillText(String(world.maxFloor), W / 2, cardY + 66);

  // Üç cam alt istatistik kutusu
  const cols = [
    ["SKOR", String(Math.floor(world.score))],
    ["EN İYİ COMBO", String(world.combo.best)],
    ["REKOR", `${Math.max(stats.bestFloor, world.maxFloor)}. KAT`],
  ];
  const subW = (cardW - 36) / 3;
  cols.forEach(([label, val], i) => {
    const sx = cardX + 12 + i * (subW + 6);
    const sy = cardY + 80;
    c.fillStyle = "rgba(4,12,22,0.52)";
    roundRect(c, sx, sy, subW, 50, 9);
    c.fill();
    c.strokeStyle = "rgba(168,229,240,0.14)";
    c.lineWidth = 1;
    c.stroke();

    c.fillStyle = COLOR.dim;
    c.font = `700 10px ${FONT}`;
    c.fillText(label, sx + subW / 2, sy + 17);
    c.fillStyle = i === 2 && isNewRecord ? COLOR.goldHot : COLOR.ice;
    c.font = `700 17px ${FONT}`;
    c.fillText(val, sx + subW / 2, sy + 39);
  });

  // Bu oyunda kazanılan Buz Kristali kartı
  const boxX = 24;
  const boxY = 264;
  const boxW = W - 48;
  const boxH = 56;
  const totalEarned = runCrystals?.total ?? 0;
  glassCard(c, boxX, boxY, boxW, boxH, {
    radius: 13,
    border: totalEarned > 0 ? "rgba(115,220,245,0.48)" : "rgba(168,229,240,0.18)",
  });

  const shown = totalEarned > 0 ? earnedShown : 0;
  drawCrystalIcon(c, boxX + 28, boxY + 28, 10);

  c.textAlign = "left";
  c.fillStyle = totalEarned > 0 ? COLOR.goldHot : COLOR.dim;
  c.font = `700 20px ${FONT}`;
  const titleSuffix = runCrystals?.doubled ? " (2X)" : "";
  c.fillText("+" + shown + " BUZ KRİSTALİ" + titleSuffix, boxX + 48, boxY + 25);

  c.fillStyle = COLOR.ice;
  c.font = `600 12px ${FONT}`;
  const parts = [];
  if (runCrystals?.floor > 0) parts.push(`${runCrystals.floor} kat`);
  if (runCrystals?.pickup > 0) parts.push(`${runCrystals.pickup} altın/coin`);
  if (runCrystals?.combo > 0) parts.push(`${runCrystals.combo} combo`);
  const detail = parts.length
    ? parts.join("  +  ")
    : "Kat çıkarak, coin toplayarak ve combo ile kristal kazan";
  c.fillText(detail, boxX + 48, boxY + 44);

  // Bu oyunda açılan karakter/başarım bildirimi veya motive edici akıllı özet satırı
  const ux = 24;
  const uy = 330;
  const uw = W - 48;
  if (unlocks?.length) {
    c.fillStyle = "rgba(126,245,181,0.12)";
    roundRect(c, ux, uy, uw, 26, 9);
    c.fill();
    c.strokeStyle = "rgba(126,245,181,0.42)";
    c.lineWidth = 1;
    c.stroke();
    c.textAlign = "center";
    c.fillStyle = "#8ef7bf";
    c.font = `700 12.5px ${FONT}`;
    c.fillText("★ AÇILDI:  " + unlocks.slice(0, 2).join("  ·  "), W / 2, uy + 17);
  } else {
    // Akıllı tek satırlık özet (rekora yakınlık, yüksek combo veya taktik ipucu)
    const bestPrev = stats.bestFloor || 0;
    const gapToBest = bestPrev - world.maxFloor;
    let smartTip = "";
    if (isNewRecord) {
      smartTip = "Müthiş tırmanış — yeni kişisel rekorunu kırdın!";
    } else if (bestPrev > 0 && gapToBest > 0 && gapToBest <= 12) {
      smartTip = `Rekoruna sadece ${gapToBest} kat kaldı — bir sonraki turda geçersin!`;
    } else if (world.combo.best >= 10) {
      smartTip = `Harika akış! Bu turda ${world.combo.best} katlık combo yaptın.`;
    } else if (world.maxFloor >= 50) {
      smartTip = `${world.maxFloor}. kata çıktın — 50'lik Zirve Kemeri'ni geride bıraktın!`;
    } else {
      smartTip = "İpucu: Önce yatay hızlanıp zıplarsan tek seferde 3-4 kat çıkarsın.";
    }
    c.fillStyle = "rgba(168,229,240,0.08)";
    roundRect(c, ux, uy, uw, 26, 9);
    c.fill();
    c.strokeStyle = "rgba(168,229,240,0.22)";
    c.lineWidth = 1;
    c.stroke();
    c.textAlign = "center";
    c.fillStyle = COLOR.ice;
    c.font = `600 12px ${FONT}`;
    c.fillText(smartTip, W / 2, uy + 17);
  }

  if (canRestart) {
    // İsteğe bağlı ödüllü reklam teklifleri: geri sayım veya baskı yok
    const offerY = 368;
    const bw = 244;
    const bx = W / 2 - bw / 2;

    if (canContinue && canDouble) {
      const ow = 148;
      button(c, regions, {
        x: W / 2 - ow - 5,
        y: offerY,
        w: ow,
        h: 40,
        label: "DEVAM (REKLAM)",
        action: "ad-continue",
        small: true,
      });
      button(c, regions, {
        x: W / 2 + 5,
        y: offerY,
        w: ow,
        h: 40,
        label: `2X (+${doubleAmount})`,
        action: "ad-double",
        small: true,
      });
    } else if (canContinue) {
      button(c, regions, {
        x: bx,
        y: offerY,
        w: bw,
        h: 40,
        label: "DEVAM ET (REKLAM)",
        action: "ad-continue",
        small: true,
      });
    } else if (canDouble) {
      button(c, regions, {
        x: bx,
        y: offerY,
        w: bw,
        h: 40,
        label: `2X KRİSTAL (+${doubleAmount})`,
        action: "ad-double",
        small: true,
      });
    }

    // TEKRAR OYNA her zaman belirgin, sabit ve kolayca erişilebilir
    const playY = 422;
    button(c, regions, {
      x: bx,
      y: playY,
      w: bw,
      h: 50,
      label: "▶  TEKRAR OYNA",
      action: "play",
      primary: true,
    });

    const halfW = (bw - 10) / 2;
    button(c, regions, {
      x: bx,
      y: playY + 58,
      w: halfW,
      h: 40,
      label: "PAYLAŞ",
      action: "share",
      small: true,
    });
    button(c, regions, {
      x: bx + halfW + 10,
      y: playY + 58,
      w: halfW,
      h: 40,
      label: "MENÜ",
      action: "menu",
      small: true,
    });

    const feedback = adFeedback || shareState;
    if (feedback?.text) {
      c.textAlign = "center";
      c.fillStyle = feedback.ok ? COLOR.ice : COLOR.danger;
      c.font = `700 13px ${FONT}`;
      c.fillText(feedback.text, W / 2, playY + 120);
    }

    c.globalAlpha = blink();
    c.fillStyle = COLOR.goldHot;
    c.font = `11px ${DISPLAY}`;
    c.textAlign = "center";
    c.fillText(isTouch ? "TEKRAR İÇİN DOKUN" : "TEKRAR İÇİN BOŞLUK", W / 2, H - 24);
    c.globalAlpha = 1;
  }

  return regions;
}

/* ================= KARAKTER SEÇİMİ ================= */

/** Karakterin hız ve zıplama hissini görselleştiren mini stat çubuğu. */
function drawMiniBar(c, x, y, w, label, ratio, col) {
  c.save();
  c.textAlign = "left";
  c.fillStyle = COLOR.dim;
  c.font = `700 9.5px ${FONT}`;
  c.fillText(label, x, y + 6);

  const bx = x + 36;
  const bw = w - 36;
  c.fillStyle = "rgba(255,255,255,0.10)";
  roundRect(c, bx, y, bw, 5.5, 3);
  c.fill();
  c.fillStyle = col;
  roundRect(c, bx, y, Math.max(8, bw * Math.min(1, Math.max(0.2, ratio))), 5.5, 3);
  c.fill();
  c.restore();
}

export function drawCharacters(c, { stats, selectedId }) {
  const regions = [];
  veil(c, 0.92);

  drawScreenHeader(c, "KARAKTER", 54);
  c.textAlign = "center";
  c.fillStyle = COLOR.dim;
  c.font = `600 12.5px ${FONT}`;
  c.fillText("Her karakterin hız ve zıplama hissi farklı · Oynayarak açılır", W / 2, 74);

  const rowH = 98;
  const x = 22;
  const w = W - 44;
  let y = 92;

  for (const ch of CHARACTERS) {
    const open = isUnlocked(ch, stats);
    const selected = ch.id === selectedId;
    const cardH = rowH - 10;

    glassCard(c, x, y, w, cardH, { radius: 14, highlight: selected });

    // Sol önizleme yuvası
    c.fillStyle = "rgba(4,12,22,0.62)";
    roundRect(c, x + 10, y + 10, 62, cardH - 20, 10);
    c.fill();
    drawCharacterPreview(c, x + 41, y + cardH / 2 + 4, ch.look, 1.15, !open);

    const tx = x + 84;
    c.textAlign = "left";
    if (open) {
      c.fillStyle = selected ? COLOR.goldHot : "#f2fbff";
      c.font = `700 18px ${FONT}`;
      c.fillText(ch.name, tx, y + 24);

      // Etiket rozeti
      const tagX = tx + c.measureText(ch.name).width + 10;
      c.font = `700 10px ${FONT}`;
      const tw = c.measureText(ch.tag.toUpperCase()).width + 10;
      c.fillStyle = selected ? "rgba(255,179,71,0.22)" : "rgba(168,229,240,0.14)";
      roundRect(c, tagX, y + 11, tw, 16, 5);
      c.fill();
      c.fillStyle = selected ? COLOR.goldHot : COLOR.ice;
      c.fillText(ch.tag.toUpperCase(), tagX + 5, y + 22.5);

      if (selected) {
        c.textAlign = "right";
        c.fillStyle = COLOR.goldHot;
        c.font = `700 11px ${FONT}`;
        c.fillText("✓ SEÇİLİ", x + w - 12, y + 23);
        c.textAlign = "left";
      }

      c.fillStyle = "rgba(182,206,222,0.82)";
      c.font = `600 11.5px ${FONT}`;
      wrapText(c, ch.desc, tx, y + 42, w - 98, 13, 2);

      // Hız ve Zıplama görsel stat çubukları
      const spd = ((ch.mods?.maxSpeed || 1) - 0.78) / 0.45;
      const jmp = ((ch.mods?.jump || 1) - 0.8) / 0.42;
      const halfBar = (w - 104) / 2;
      drawMiniBar(c, tx, y + cardH - 17, halfBar, "HIZ", spd, COLOR.ice);
      drawMiniBar(c, tx + halfBar + 10, y + cardH - 17, halfBar, "ZIPLA", jmp, COLOR.gold);

      regions.push({ x, y, w, h: cardH, action: "pick:" + ch.id });
    } else {
      c.fillStyle = "rgba(130,158,178,0.85)";
      c.font = `700 18px ${FONT}`;
      c.fillText("🔒 Kilitli", tx, y + 34);
      c.fillStyle = COLOR.gold;
      c.font = `700 13px ${FONT}`;
      c.fillText(unlockLabel(ch), tx, y + 56);
    }

    y += rowH;
  }

  button(c, regions, { x: W / 2 - 100, y: H - 56, w: 200, h: 42, label: "GERİ", action: "menu", accent: true });
  return regions;
}

/* ================= ÖDÜLLER: GÜNLÜK GÖREVLER + BAŞARIMLAR ================= */

export function drawAchievements(c, { unlockedIds, stats, dailyQuests = [], tab = "quests", crystals = 0 }) {
  const regions = [];
  veil(c, 0.92);

  drawScreenHeader(c, "ÖDÜLLER", 40, "left", 22);
  drawCrystalBadge(c, W - 20, 18, crystals, "right");

  // 2 sekme: GÜNLÜK GÖREVLER / BAŞARIMLAR
  const segX = 20;
  const segY = 56;
  const segW = W - 40;
  c.fillStyle = "rgba(6,16,28,0.75)";
  roundRect(c, segX, segY, segW, 36, 11);
  c.fill();
  c.strokeStyle = "rgba(168,229,240,0.18)";
  c.lineWidth = 1;
  c.stroke();

  const tabW = (segW - 10) / 2;
  button(c, regions, {
    x: segX + 3,
    y: segY + 3,
    w: tabW,
    h: 30,
    label: "GÜNLÜK GÖREVLER",
    action: "rewards-tab:quests",
    accent: tab === "quests",
    small: true,
  });
  button(c, regions, {
    x: segX + tabW + 7,
    y: segY + 3,
    w: tabW,
    h: 30,
    label: `BAŞARIM (${unlockedIds.length}/${ACHIEVEMENTS.length})`,
    action: "rewards-tab:achievements",
    accent: tab === "achievements",
    small: true,
  });

  if (tab === "quests") {
    c.textAlign = "center";
    c.fillStyle = COLOR.dim;
    c.font = `600 12.5px ${FONT}`;
    c.fillText("Her gün 3 yeni görev — tamamladığın an kristal hesabına geçer", W / 2, 112);

    const x = 22;
    const w = W - 44;
    let y = 128;
    const cardH = 118;

    for (const q of dailyQuests) {
      glassCard(c, x, y, w, cardH, {
        radius: 14,
        border: q.done ? "rgba(126,245,181,0.58)" : "rgba(168,229,240,0.20)",
        fillTop: q.done ? "rgba(42,115,82,0.34)" : undefined,
        fillBot: q.done ? "rgba(10,34,26,0.72)" : undefined,
      });

      c.textAlign = "left";
      c.fillStyle = q.done ? "#8ef7bf" : "#f2fbff";
      c.font = `700 18px ${FONT}`;
      c.fillText((q.done ? "✓ " : "") + q.name, x + 14, y + 29);

      // Sağ üstte ödül rozeti
      const rewardLabel = q.done ? "ALINDI" : `+${q.reward} KRİSTAL`;
      c.font = `700 12px ${FONT}`;
      const rw = c.measureText(rewardLabel).width + 16;
      c.fillStyle = q.done ? "rgba(126,245,181,0.18)" : "rgba(255,179,71,0.18)";
      roundRect(c, x + w - rw - 12, y + 12, rw, 22, 11);
      c.fill();
      c.textAlign = "center";
      c.fillStyle = q.done ? "#8ef7bf" : COLOR.goldHot;
      c.fillText(rewardLabel, x + w - rw / 2 - 12, y + 27);

      c.textAlign = "left";
      c.fillStyle = "rgba(182,206,222,0.82)";
      c.font = `600 13px ${FONT}`;
      c.fillText(q.desc, x + 14, y + 52);

      // İlerleme çubuğu
      const barX = x + 14;
      const barY = y + 74;
      const barW = w - 28;
      const barH = 11;
      const pct = Math.min(1, q.target > 0 ? q.value / q.target : 0);
      c.fillStyle = "rgba(4,12,22,0.68)";
      roundRect(c, barX, barY, barW, barH, 5.5);
      c.fill();
      if (pct > 0) {
        const pg = c.createLinearGradient(barX, 0, barX + barW, 0);
        if (q.done) {
          pg.addColorStop(0, "#5ce09e");
          pg.addColorStop(1, "#a2ffd0");
        } else {
          pg.addColorStop(0, "#7ef2ff");
          pg.addColorStop(1, COLOR.gold);
        }
        c.fillStyle = pg;
        roundRect(c, barX, barY, Math.max(11, barW * pct), barH, 5.5);
        c.fill();
      }

      c.textAlign = "right";
      c.fillStyle = COLOR.ice;
      c.font = `700 12px ${FONT}`;
      c.fillText(`${q.value} / ${q.target}`, x + w - 14, y + 104);

      y += cardH + 14;
    }

    button(c, regions, { x: W / 2 - 100, y: H - 56, w: 200, h: 42, label: "GERİ", action: "menu", accent: true });
    return regions;
  }

  // BAŞARIMLAR sekmesi
  const x = 22;
  const w = W - 44;
  let y = 104;
  const rowH = 40;

  for (const a of ACHIEVEMENTS) {
    const got = unlockedIds.includes(a.id);

    glassCard(c, x, y, w, rowH - 5, {
      radius: 9,
      highlight: got,
      border: got ? "rgba(255,196,95,0.48)" : "rgba(168,229,240,0.12)",
    });

    c.textAlign = "left";
    c.fillStyle = got ? COLOR.goldHot : "rgba(130,158,178,0.8)";
    c.font = `700 14px ${FONT}`;
    c.fillText((got ? "★ " : "☆ ") + a.name, x + 12, y + 16.5);

    c.fillStyle = got ? "rgba(225,244,252,0.75)" : "rgba(111,139,160,0.62)";
    c.font = `600 11px ${FONT}`;
    c.fillText(a.desc, x + 12, y + 29.5);

    y += rowH;
  }

  c.textAlign = "center";
  c.fillStyle = COLOR.dim;
  c.font = `600 11.5px ${FONT}`;
  c.fillText(
    `En uzun seri: ${stats.bestStreak ?? 0} gün  ·  ${stats.totalWallBounces ?? 0} duvar sekmesi`,
    W / 2,
    H - 68
  );

  button(c, regions, { x: W / 2 - 100, y: H - 56, w: 200, h: 40, label: "GERİ", action: "menu", accent: true });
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

  drawScreenHeader(c, "AYARLAR", H * 0.16);

  const x = 36;
  const w = W - 72;
  let y = H * 0.22;

  // Onay kutusu açıkken arka plandaki düğmeler tıklanamasın
  const targetRegions = confirmWipe ? [] : regions;

  toggle(c, targetRegions, { x, y, w, label: "Ses efektleri", on: settings.sound, action: "toggle:sound" });
  y += 52;
  toggle(c, targetRegions, { x, y, w, label: "Müzik", on: settings.music, action: "toggle:music" });
  y += 52;
  toggle(c, targetRegions, { x, y, w, label: "Titreşim", on: settings.haptics, action: "toggle:haptics" });

  if (notice && !confirmWipe) {
    c.textAlign = "center";
    c.fillStyle = COLOR.goldHot;
    c.font = `700 13px ${FONT}`;
    c.fillText(notice, W / 2, H * 0.56);
  }

  const baseY = H * 0.60;
  button(c, targetRegions, { x: W / 2 - 110, y: baseY, w: 220, h: 44, label: "GERİ", action: "menu", primary: true });
  let nextY = baseY + 56;

  // Satın alımları geri yükle: yalnızca gerçek para görünür (13+) oyuncularda gösterilir
  if (showRestore) {
    button(c, targetRegions, {
      x: W / 2 - 110,
      y: nextY,
      w: 220,
      h: 36,
      label: "SATIN ALIMLARI GERİ YÜKLE",
      action: "restore-purchases",
      small: true,
    });
    nextY += 44;
  }

  button(c, targetRegions, {
    x: W / 2 - 110,
    y: nextY,
    w: 220,
    h: 36,
    label: "İLERLEMEYİ SIFIRLA",
    action: "wipe-ask",
    danger: true,
    small: true,
  });

  // Sıfırlama onay penceresi
  if (confirmWipe) {
    veil(c, 0.78);
    const bx = 30;
    const bw = W - 60;
    const bh = 216;
    const by = H * 0.33;

    glassCard(c, bx, by, bw, bh, { radius: 16, border: "rgba(255,105,110,0.68)" });

    c.textAlign = "center";
    c.fillStyle = "#ff787c";
    c.font = `18px ${DISPLAY}`;
    c.fillText("EMİN MİSİN?", W / 2, by + 40);

    c.fillStyle = "#f2fbff";
    c.font = `600 14.5px ${FONT}`;
    c.fillText("Rekor, skorlar ve başarımlar silinir.", W / 2, by + 78);
    c.fillStyle = COLOR.ice;
    c.font = `600 13px ${FONT}`;
    c.fillText("Gerçek parayla alınanlar korunur.", W / 2, by + 102);

    const halfBtn = (bw - 44) / 2;
    button(c, regions, { x: bx + 16, y: by + 144, w: halfBtn, h: 44, label: "VAZGEÇ", action: "wipe-cancel", small: true });
    button(c, regions, { x: bx + 28 + halfBtn, y: by + 144, w: halfBtn, h: 44, label: "SIFIRLA", action: "wipe-confirm", danger: true, small: true });
  }

  return regions;
}

/* ================= SKORLAR ================= */

export function drawScores(c, { scores, stats }) {
  const regions = [];
  veil(c, 0.9);

  drawScreenHeader(c, "EN İYİ 10", 66);

  const cardX = 24;
  const cardY = 92;
  const cardW = W - 48;
  const cardH = 382;
  glassCard(c, cardX, cardY, cardW, cardH, { radius: 16 });

  if (!scores.length) {
    c.textAlign = "center";
    c.fillStyle = COLOR.dim;
    c.font = `600 15px ${FONT}`;
    c.fillText("Henüz kayıt yok. İlk tırmanışını yap!", W / 2, cardY + 180);
  } else {
    scores.slice(0, 10).forEach((s, i) => {
      const ry = cardY + 14 + i * 35;
      const rh = 30;
      if (i % 2 === 0) {
        c.fillStyle = i === 0 ? "rgba(255,196,95,0.11)" : "rgba(255,255,255,0.035)";
        roundRect(c, cardX + 10, ry, cardW - 20, rh, 7);
        c.fill();
      }

      // Sıra madalyonu (#1 altın, #2 gümüş, #3 bronz)
      const rankCol =
        i === 0 ? "#ffd166" : i === 1 ? "#d4e4f0" : i === 2 ? "#e09f6d" : COLOR.dim;
      c.fillStyle = i < 3 ? "rgba(255,255,255,0.10)" : "transparent";
      roundRect(c, cardX + 16, ry + 4, 28, 22, 6);
      c.fill();

      c.textAlign = "center";
      c.fillStyle = rankCol;
      c.font = `700 13px ${FONT}`;
      c.fillText(`#${i + 1}`, cardX + 30, ry + 19);

      c.textAlign = "left";
      c.fillStyle = i === 0 ? COLOR.goldHot : "#e8f6fd";
      c.font = `700 15px ${FONT}`;
      c.fillText(`${s.floor}. kat`, cardX + 56, ry + 19.5);

      c.textAlign = "right";
      c.fillStyle = COLOR.ice;
      c.font = `700 15px ${FONT}`;
      c.fillText(String(Math.floor(s.score)), cardX + cardW - 18, ry + 19.5);
    });
  }

  // Alt genel toplam özet şeridi
  const sumY = cardY + cardH + 14;
  glassCard(c, cardX, sumY, cardW, 44, { radius: 12 });
  c.textAlign = "center";
  c.fillStyle = COLOR.ice;
  c.font = `700 13px ${FONT}`;
  c.fillText(
    `${stats.runs} OYUN  ·  ${stats.totalFloors} KAT  ·  ${stats.totalJumps} ZIPLAMA`,
    W / 2,
    sumY + 26.5
  );

  button(c, regions, { x: W / 2 - 100, y: H - 58, w: 200, h: 42, label: "GERİ", action: "menu", accent: true });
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
  c.save();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(12,28,46,0.92)");
  g.addColorStop(1, "rgba(4,12,22,0.94)");
  c.fillStyle = g;
  roundRect(c, x, y, w, h, 10);
  c.fill();

  // Arka yumuşak nadirlik parlaması
  const rg = c.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, w * 0.56);
  rg.addColorStop(0, rarity.bg);
  rg.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = rg;
  c.fill();

  c.strokeStyle = rarity.color;
  c.globalAlpha = 0.52;
  c.lineWidth = 1.2;
  c.stroke();
  c.restore();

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
  const ph = 18;
  c.fillStyle = rarity.bg;
  roundRect(c, rightX - pw, topY, pw, ph, 6);
  c.fill();
  c.strokeStyle = rarity.color;
  c.globalAlpha = 0.45;
  c.lineWidth = 1;
  c.stroke();
  c.globalAlpha = 1;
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
  drawScreenHeader(c, "MAĞAZA", 40, "left", 20);
  drawCrystalBadge(c, W - 20, 18, crystals, "right");

  // Segmented kategori sekmeleri (AKSESUAR / İZ / KOSTÜM)
  const segX = 18;
  const segY = 54;
  const segW = W - 36;
  c.fillStyle = "rgba(5,14,24,0.78)";
  roundRect(c, segX, segY, segW, 34, 11);
  c.fill();
  c.strokeStyle = "rgba(168,229,240,0.18)";
  c.lineWidth = 1;
  c.stroke();

  const tabW = Math.floor((segW - 14) / 3);
  SHOP_TABS.forEach((t, i) => {
    const active = t.id === tab;
    button(c, targetRegions, {
      x: segX + 3 + i * (tabW + 4),
      y: segY + 2,
      w: tabW,
      h: 29,
      label: t.label,
      action: "shop-tab:" + t.id,
      accent: active,
      small: true,
    });
  });

  // Mağazada günlük +60 kristal ödüllü reklam çubuğu (günde en fazla 3)
  const barY = 94;
  const barH = 38;
  const usedShop = adInfo?.shopCrystalsToday ?? 0;
  const maxShop = adInfo?.shopCrystalLimit ?? 3;
  const usedDaily = adInfo?.totalToday ?? 0;
  const maxDaily = adInfo?.dailyLimit ?? 5;
  const canShopAd = usedShop < maxShop && usedDaily < maxDaily;

  glassCard(c, 18, barY, W - 36, barH, {
    radius: 11,
    border: canShopAd ? "rgba(115,220,245,0.42)" : "rgba(168,229,240,0.14)",
  });

  drawCrystalIcon(c, 35, barY + barH / 2, 7);
  c.textAlign = "left";
  c.fillStyle = COLOR.goldHot;
  c.font = `700 13.5px ${FONT}`;
  c.fillText(`+${AD_REWARDS.shopCrystals} KRİSTAL`, 49, barY + 16);
  c.fillStyle = COLOR.dim;
  c.font = `600 11px ${FONT}`;
  c.fillText(`Kristal: ${usedShop}/${maxShop}  ·  Günlük reklam: ${usedDaily}/${maxDaily}`, 49, barY + 30);

  button(c, targetRegions, {
    x: W - 126,
    y: barY + 5,
    w: 102,
    h: 28,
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

  const cardX = 18;
  const cardW = W - 36;
  const cardH = tab === SLOTS.ACCESSORY ? 105 : tab === SLOTS.TRAIL ? 122 : 162;
  const cardGap = tab === SLOTS.ACCESSORY ? 6 : tab === SLOTS.TRAIL ? 8 : 12;
  let y = 138;

  for (const item of items) {
    const isOwned = owned.includes(item.id);
    const isEquipped = equipped[item.slot] === item.id;
    const rarity = RARITY_META[item.rarity] || RARITY_META.common;

    glassCard(c, cardX, y, cardW, cardH, {
      radius: 13,
      highlight: isEquipped,
      border: isEquipped ? "rgba(255,196,95,0.68)" : "rgba(168,229,240,0.18)",
    });

    // Sol önizleme kutusu
    const prevW = 74;
    const prevH = Math.min(cardH - 18, 96);
    drawItemPreview(c, cardX + 10, y + (cardH - prevH) / 2, prevW, prevH, item, character, rarity);

    // Sağ bilgi alanı
    const rx = cardX + 94;
    const rw = cardW - 104;

    c.textAlign = "left";
    c.fillStyle = isEquipped ? COLOR.goldHot : "#f2fbff";
    c.font = `700 17px ${FONT}`;
    const title = item.starterOnly && !isOwned ? STARTER_PACK.name : item.name;
    c.fillText(title, rx, y + 24);

    drawRarityTag(c, cardX + cardW - 10, y + 10, rarity);

    // Açıklama
    c.fillStyle = "rgba(170,196,214,0.82)";
    c.font = `600 12px ${FONT}`;
    const descText = item.starterOnly && !isOwned ? STARTER_PACK.desc : item.desc;
    wrapText(c, descText, rx, y + 41, rw, 14, item.slot === SLOTS.COSTUME ? 2 : 1);

    // Durum / fiyat / düğmeler
    const btnY = y + cardH - 38;
    const btnH = 30;

    if (isOwned) {
      c.textAlign = "left";
      c.fillStyle = isEquipped ? COLOR.goldHot : COLOR.ice;
      c.font = `700 12px ${FONT}`;
      c.fillText(isEquipped ? "✓ TAKILI" : "SAHİPSİN", rx, btnY - 7);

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
        w: 172,
        h: btnH,
        label: "SATIN AL · " + STARTER_PACK.priceLabel,
        action: "shop-rm:" + STARTER_PACK.productId,
        primary: true,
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
        c.fillStyle = "#8ef7bf";
        c.font = `700 12px ${FONT}`;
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
    c.fillText(notice, W / 2, H - 70);
  }

  // Alt geri düğmesi
  button(c, targetRegions, {
    x: W / 2 - 100,
    y: H - 56,
    w: 200,
    h: 42,
    label: "GERİ",
    action: "menu",
    accent: true,
  });

  // Harcama öncesi onay penceresi
  if (confirmBuy) {
    veil(c, 0.78);
    const bx = 30;
    const bw = W - 60;
    const bh = 284;
    const by = H * 0.26;
    const rarity = RARITY_META[confirmBuy.rarity] || RARITY_META.common;

    glassCard(c, bx, by, bw, bh, { radius: 16, highlight: true });

    c.textAlign = "center";
    c.fillStyle = COLOR.goldHot;
    c.font = `16px ${DISPLAY}`;
    c.fillText("SATIN ALMAYI ONAYLA", W / 2, by + 36);

    drawItemPreview(c, W / 2 - 42, by + 52, 84, 86, confirmBuy, character, rarity);

    c.fillStyle = "#f2fbff";
    c.font = `700 19px ${FONT}`;
    c.fillText(confirmBuy.name, W / 2, by + 162);

    c.fillStyle = COLOR.ice;
    c.font = `700 14px ${FONT}`;
    c.fillText(`${confirmBuy.crystals} Buz Kristali harcanacak.`, W / 2, by + 186);

    const remain = Math.max(0, crystals - confirmBuy.crystals);
    c.fillStyle = COLOR.dim;
    c.font = `600 13px ${FONT}`;
    c.fillText(`Kalan bakiye: ${remain} kristal`, W / 2, by + 206);

    const halfBtn = (bw - 44) / 2;
    button(c, regions, {
      x: bx + 16,
      y: by + 224,
      w: halfBtn,
      h: 44,
      label: "VAZGEÇ",
      action: "shop-buy-cancel",
      small: true,
    });
    button(c, regions, {
      x: bx + 28 + halfBtn,
      y: by + 224,
      w: halfBtn,
      h: 44,
      label: "ONAYLA",
      action: "shop-buy-confirm",
      primary: true,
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

  drawScreenHeader(c, "HOŞ GELDİN", 94);

  c.textAlign = "center";
  c.fillStyle = COLOR.text;
  c.font = `600 16px ${FONT}`;
  c.fillText("Doğum yılını seç veya yaz", W / 2, 126);

  // 4 haneli yıl kutusu
  const boxW = 246;
  const boxH = 56;
  const boxX = W / 2 - boxW / 2;
  const boxY = 148;
  glassCard(c, boxX, boxY, boxW, boxH, {
    radius: 14,
    border: error ? COLOR.danger : "rgba(168,229,240,0.45)",
  });

  // Rakamları ayrı yuvalarda göster
  const chars = inputYear.padEnd(4, "_").slice(0, 4).split("");
  c.font = `700 30px ${FONT}`;
  c.textBaseline = "middle";
  chars.forEach((ch, i) => {
    const sx = boxX + 18 + i * 54;
    c.fillStyle = "rgba(4,12,22,0.58)";
    roundRect(c, sx, boxY + 8, 46, 40, 9);
    c.fill();
    c.fillStyle = ch === "_" ? "rgba(111,139,160,0.42)" : COLOR.goldHot;
    c.fillText(ch, sx + 23, boxY + 29);
  });
  c.textBaseline = "alphabetic";

  if (error) {
    c.fillStyle = COLOR.danger;
    c.font = `700 13px ${FONT}`;
    c.fillText(error, W / 2, 224);
  }

  // 3x4 dokunmatik rakam takımı
  const keys = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
    ["SİL", "0", "←"],
  ];
  const kw = 76;
  const kh = 46;
  const kgap = 10;
  const gridW = kw * 3 + kgap * 2;
  const gx0 = W / 2 - gridW / 2;
  const gy0 = 240;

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
    y: 476,
    w: gridW,
    h: 48,
    label: "DEVAM",
    action: "age-confirm",
    primary: ready,
    accent: !ready,
  });

  button(c, regions, {
    x: gx0,
    y: 534,
    w: gridW,
    h: 36,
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
