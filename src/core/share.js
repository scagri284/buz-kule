import { drawCharacterVisual, drawTrailPreview } from "../render/cosmetics.js";

/**
 * Paylaşılabilir skor kartı.
 *
 * Organik büyümenin tek mekanizması bu: oyuncu story'ye atacak bir görsel
 * bulamazsa oyun yayılmaz. Kart 1080x1920 (story oranı) üretiliyor ve
 * ekran görüntüsünden farklı olarak okunaklı, markalı ve tek bakışta
 * anlaşılır — yani paylaşmaya değer.
 *
 * Paylaşım yolu üç kademeli:
 *   1. Web Share API (dosya ile) — mobilde doğrudan story/DM'e gider
 *   2. İndirme — masaüstünde dosya olarak kaydedilir
 *   3. Yeni sekmede aç — indirmenin engellendiği sandbox ortamları için
 */

const CARD_W = 1080;
const CARD_H = 1920;

function grad(ctx, colors, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, colors[0]);
  g.addColorStop(0.55, colors[1]);
  g.addColorStop(1, colors[2]);
  return g;
}

/** @returns {HTMLCanvasElement} */
export function buildCard({
  floor,
  score,
  combo,
  jumps,
  character,
  theme,
  streak,
  cosmetics = null,
  mode = "classic",
  dailyDate = null,
  rank = null,
}) {
  const cv = document.createElement("canvas");
  cv.width = CARD_W;
  cv.height = CARD_H;
  const c = cv.getContext("2d");

  // arka plan
  c.fillStyle = grad(c, theme.sky, CARD_H);
  c.fillRect(0, 0, CARD_W, CARD_H);

  // kule duvarları
  c.fillStyle = theme.wall;
  c.fillRect(0, 0, 70, CARD_H);
  c.fillRect(CARD_W - 70, 0, 70, CARD_H);

  // dekoratif katlar
  const rnd = mulberry(floor * 7919 + score);
  for (let i = 0; i < 9; i++) {
    const w = 260 + rnd() * 300;
    const x = 90 + rnd() * (CARD_W - 180 - w);
    const y = 300 + i * 175;
    const g = c.createLinearGradient(0, y, 0, y + 34);
    g.addColorStop(0, theme.ice[0]);
    g.addColorStop(0.4, theme.ice[1]);
    g.addColorStop(1, theme.ice[2]);
    c.globalAlpha = 0.16 + (i / 9) * 0.2;
    c.fillStyle = g;
    c.fillRect(x, y, w, 34);
  }
  c.globalAlpha = 1;

  // başlık
  c.textAlign = "center";
  c.fillStyle = theme.ice[1];
  c.font = "72px 'Bungee', Impact, sans-serif";
  c.fillText("BUZ KULE", CARD_W / 2, 200);

  // ana rakam
  c.fillStyle = "rgba(0,0,0,.45)";
  c.font = "700 340px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  c.fillText(String(floor), CARD_W / 2 + 6, 760 + 8);
  c.fillStyle = "#ffffff";
  c.fillText(String(floor), CARD_W / 2, 760);

  c.fillStyle = "#ffb347";
  c.font = "56px 'Bungee', Impact, sans-serif";
  c.fillText("KAT", CARD_W / 2, 860);

  // üç sütunlu özet
  const stats = [
    ["SKOR", String(score)],
    ["COMBO", String(combo)],
    ["ZIPLAMA", String(jumps)],
  ];
  stats.forEach(([label, val], i) => {
    const x = CARD_W / 2 + (i - 1) * 310;
    c.fillStyle = "rgba(255,255,255,.55)";
    c.font = "600 34px 'Barlow Condensed', 'Arial Narrow', sans-serif";
    c.fillText(label, x, 1030);
    c.fillStyle = theme.ice[0];
    c.font = "700 84px 'Barlow Condensed', 'Arial Narrow', sans-serif";
    c.fillText(val, x, 1120);
  });

  // karakter kartı
  const boxY = 1250;
  c.fillStyle = "rgba(255,255,255,.07)";
  roundRectPath(c, CARD_W / 2 - 330, boxY, 660, 210, 24);
  c.fill();
  c.strokeStyle = "rgba(255,255,255,.14)";
  c.lineWidth = 3;
  c.stroke();

  // Takılı iz varsa karakterin arkasında yumuşak bir önizleme çiz
  if (cosmetics?.trail) {
    drawTrailPreview(c, CARD_W / 2 - 250, boxY + 110, cosmetics.trail, 1200, 1.9);
  }
  drawBigCharacter(c, CARD_W / 2 - 230, boxY + 105, character.look, 2.6, cosmetics);

  c.textAlign = "left";
  c.fillStyle = "#ffffff";
  c.font = "700 64px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  c.fillText(character.name, CARD_W / 2 - 140, boxY + 95);
  c.fillStyle = rank?.color || theme.ice[2];
  c.font = "700 36px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  const subTag = rank ? `★ ${rank.name.toUpperCase()}  ·  ${character.tag.toUpperCase()}` : character.tag.toUpperCase();
  c.fillText(subTag, CARD_W / 2 - 140, boxY + 148);

  if (streak > 1) {
    c.textAlign = "right";
    c.fillStyle = "#ffb347";
    c.font = "700 44px 'Barlow Condensed', 'Arial Narrow', sans-serif";
    c.fillText(streak + " GÜN SERİ", CARD_W / 2 + 300, boxY + 120);
  }

  // bölge etiketi (Günün Kulesi ise tarihle belirt)
  c.textAlign = "center";
  c.fillStyle = mode === "daily" ? "#ffd98a" : "rgba(255,255,255,.4)";
  c.font = "600 40px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  const zoneLabel =
    mode === "daily" && dailyDate
      ? `GÜNÜN KULESİ · ${dailyDate}`
      : theme.name.toUpperCase() + " BÖLGESİ";
  c.fillText(zoneLabel, CARD_W / 2, 1560);

  // çağrı
  c.fillStyle = "rgba(255,255,255,.75)";
  c.font = "38px 'Bungee', Impact, sans-serif";
  c.fillText("GEÇEBİLİR MİSİN?", CARD_W / 2, 1720);

  return cv;
}

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawBigCharacter(c, x, y, look, scale, cosmetics = null) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  drawCharacterVisual(c, look, cosmetics, 22, 30, { run: 1.5, phase: 0.4 });
  c.restore();
}

/** Tohumlanmış rastgele — aynı skor her zaman aynı kartı üretir. */
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toBlob(canvas) {
  return new Promise((resolve) => {
    if (canvas.toBlob) canvas.toBlob(resolve, "image/png");
    else resolve(null);
  });
}

/**
 * Kartı paylaşır veya indirir.
 * @returns {Promise<'shared'|'downloaded'|'opened'|'failed'>}
 */
export async function shareCard(cardCanvas, { floor, score }) {
  const text = `Buz Kule'de ${floor}. kata çıktım, ${score} puan. Geçebilir misin?`;
  const blob = await toBlob(cardCanvas);
  if (!blob) return "failed";

  const file = new File([blob], "buz-kule.png", { type: "image/png" });

  // 1) Dosya paylaşımı — mobilde en iyi yol
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text, title: "Buz Kule" });
      return "shared";
    }
  } catch (e) {
    if (e?.name === "AbortError") return "cancelled";
  }

  // 2) İndirme
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = `buz-kule-${floor}kat.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return "downloaded";
  } catch (e) {
    /* indirme engelli olabilir */
  }

  // 3) Yeni sekmede aç
  try {
    window.open(url, "_blank");
    return "opened";
  } catch (e) {
    return "failed";
  }
}
