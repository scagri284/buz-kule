import { W, WALL, COMBO_WINDOW, DASH_MAX_VY, COLOR } from "../game/config.js";
import { roundRect } from "./renderer.js";

const FONT = "'Barlow Condensed', 'Arial Narrow', sans-serif";

/** Buzlu yarı saydam HUD kartı. */
function hudCard(c, x, y, w, h, stroke = "rgba(168,229,240,0.20)") {
  c.save();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(14,32,50,0.72)");
  g.addColorStop(1, "rgba(6,16,28,0.68)");
  c.fillStyle = g;
  roundRect(c, x, y, w, h, 10);
  c.fill();
  c.strokeStyle = stroke;
  c.lineWidth = 1;
  c.stroke();
  // Üst kenarda ince buzlu cam parıltısı
  c.fillStyle = "rgba(255,255,255,0.10)";
  c.fillRect(x + 8, y + 1, w - 16, 1);
  c.restore();
}

/**
 * HUD'un işi sadece bilgi göstermek değil, mekaniği öğretmek.
 * Hız çubuğu burada kritik: oyuncu "hızlandıkça yükseğe zıplıyorum"
 * bağlantısını kurmazsa oyunu anlamıyor. Çubuk o bağlantıyı görünür kılıyor.
 */
export function drawHUD(ctx, world, best, hint = null) {
  const c = ctx;
  const p = world.player;
  const pw = p.power;
  const maxSpeedGlow = pw > 0.92;
  const dashOn = p.dashReady && (p.onGround || (p.jumpedThisAir && p.vy <= DASH_MAX_VY));

  // --- SOL ÜST KART: KAT + HIZ ÇUBUĞU + ATILIM DURUMU ---
  const lx = WALL + 6;
  const ly = 10;
  const lw = 116;
  const lh = maxSpeedGlow ? 94 : 86;
  hudCard(
    c,
    lx,
    ly,
    lw,
    lh,
    maxSpeedGlow ? "rgba(255,196,95,0.48)" : "rgba(168,229,240,0.20)"
  );

  c.textAlign = "left";
  c.fillStyle = "rgba(168,229,240,0.68)";
  c.font = `700 10px ${FONT}`;
  c.fillText("KAT", lx + 10, ly + 15);
  c.fillStyle = "#f2fbff";
  c.font = `700 34px ${FONT}`;
  c.fillText(String(world.maxFloor), lx + 9, ly + 46);

  // Hız çubuğu
  const bx = lx + 10;
  const by = ly + 54;
  const bw = lw - 20;
  const bh = 6;

  if (hint === "speedbar") {
    const pulse = (Math.sin(performance.now() / 260) + 1) / 2;
    c.save();
    c.strokeStyle = `rgba(255,179,71,${0.4 + pulse * 0.55})`;
    c.lineWidth = 2;
    roundRect(c, bx - 5, by - 5, bw + 10, bh + 10, 7);
    c.stroke();
    c.restore();
  }

  c.fillStyle = "rgba(255,255,255,0.12)";
  roundRect(c, bx, by, bw, bh, 3);
  c.fill();
  const g = c.createLinearGradient(bx, 0, bx + bw, 0);
  g.addColorStop(0, "#7ef2ff");
  g.addColorStop(0.65, COLOR.ice);
  g.addColorStop(1, COLOR.gold);
  c.fillStyle = g;
  const fillW = Math.max(bw * pw, pw > 0 ? 4 : 0);
  if (fillW > 0) {
    roundRect(c, bx, by, fillW, bh, 3);
    c.fill();
  }
  if (maxSpeedGlow) {
    c.fillStyle = COLOR.goldHot;
    c.font = `700 9.5px ${FONT}`;
    c.fillText("★ MAKSİMUM HIZ", bx, by + 16);
  }

  // Buz Atılımı durum göstergesi (+ aktifse Buz Kalkanı rozeti)
  const dy = by + (maxSpeedGlow ? 27 : 18);
  c.save();
  if (dashOn) {
    c.fillStyle = "rgba(126,242,255,0.22)";
    c.beginPath();
    c.arc(bx + 4, dy, 6, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = dashOn ? "#7ef2ff" : "rgba(111,139,160,0.35)";
  c.beginPath();
  c.arc(bx + 4, dy, 3.2, 0, Math.PI * 2);
  c.fill();
  c.font = `700 10px ${FONT}`;
  c.fillText(dashOn ? "ATILIM HAZIR" : "ATILIM", bx + 12, dy + 3.5);
  c.restore();

  let badgeY = ly + lh + 6;
  if (world.hasShield) {
    c.save();
    c.fillStyle = "rgba(126,242,255,0.18)";
    roundRect(c, lx, badgeY, 92, 19, 9.5);
    c.fill();
    c.strokeStyle = "rgba(126,242,255,0.58)";
    c.lineWidth = 1;
    c.stroke();
    c.textAlign = "center";
    c.fillStyle = "#c8fbff";
    c.font = `700 10.5px ${FONT}`;
    c.fillText("🛡 KALKAN AKTİF", lx + 46, badgeY + 13);
    c.restore();
    badgeY += 23;
  }

  if ((world.magnetTimer || 0) > 0) {
    const sec = Math.ceil(world.magnetTimer / 60);
    c.save();
    c.fillStyle = "rgba(185,142,255,0.22)";
    roundRect(c, lx, badgeY, 98, 19, 9.5);
    c.fill();
    c.strokeStyle = "rgba(212,179,255,0.65)";
    c.lineWidth = 1;
    c.stroke();
    c.textAlign = "center";
    c.fillStyle = "#f2ddff";
    c.font = `700 10.5px ${FONT}`;
    c.fillText(`🧲 MIKNATIS · ${sec} SN`, lx + 49, badgeY + 13);
    c.restore();
  }

  // --- SAĞ ÜST KART: SKOR + REKOR + TOPLANAN ALTIN ---
  const hasGold = (world.pickupCrystals || 0) > 0;
  const rw = 108;
  const rx = W - WALL - 6 - rw;
  const ry = 10;
  const rh = hasGold ? 84 : 66;
  hudCard(c, rx, ry, rw, rh, hasGold ? "rgba(255,209,102,0.30)" : "rgba(168,229,240,0.20)");

  c.textAlign = "right";
  c.fillStyle = "rgba(168,229,240,0.68)";
  c.font = `700 10px ${FONT}`;
  c.fillText("SKOR", rx + rw - 10, ry + 15);
  c.fillStyle = COLOR.ice;
  c.font = `700 26px ${FONT}`;
  c.fillText(String(Math.floor(world.score)), rx + rw - 10, ry + 41);
  c.fillStyle = "rgba(155,186,208,0.82)";
  c.font = `600 11px ${FONT}`;
  c.fillText("REKOR " + best, rx + rw - 10, ry + 57);

  if (hasGold) {
    const chipW = rw - 16;
    const chipX = rx + 8;
    const chipY = ry + 63;
    c.fillStyle = "rgba(255,196,80,0.14)";
    roundRect(c, chipX, chipY, chipW, 15, 7);
    c.fill();
    c.textAlign = "center";
    c.fillStyle = COLOR.goldHot;
    c.font = `700 11px ${FONT}`;
    c.fillText("+" + world.pickupCrystals + " ALTIN", chipX + chipW / 2, chipY + 11.5);
  }

  // --- ÜST ORTA: BÖLGE ROZETİ (DURAKLAT DÜĞMESİNİN ALTINDA) ---
  const regionLabel =
    world.mode === "daily"
      ? `GÜNÜN · ${world.themeName.toUpperCase()}`
      : world.themeName.toUpperCase();
  c.font = `700 10.5px ${FONT}`;
  const rtw = c.measureText(regionLabel).width;
  const rpw = Math.max(54, rtw + 18);
  const rpx = W / 2 - rpw / 2;
  const rpy = 54;
  c.fillStyle = world.mode === "daily" ? "rgba(255,179,71,0.16)" : "rgba(10,24,40,0.68)";
  roundRect(c, rpx, rpy, rpw, 18, 9);
  c.fill();
  c.strokeStyle = world.mode === "daily" ? "rgba(255,209,102,0.45)" : "rgba(168,229,240,0.22)";
  c.lineWidth = 1;
  c.stroke();
  c.textAlign = "center";
  c.fillStyle = world.mode === "daily" ? COLOR.goldHot : COLOR.ice;
  c.fillText(regionLabel, W / 2, rpy + 12.5);

  // --- AKTİF COMBO ROZETİ ---
  let statusY = 82;
  if (world.combo.active) {
    const col = world.combo.color;
    const cw = 122;
    const cx = W / 2 - cw / 2;
    const cy = 78;
    hudCard(c, cx, cy, cw, 40, col);

    c.textAlign = "center";
    c.fillStyle = col;
    c.font = `700 22px ${FONT}`;
    c.fillText(world.combo.floors + " KAT", W / 2, cy + 23);

    const barX = cx + 10;
    const barW = cw - 20;
    c.fillStyle = "rgba(255,255,255,0.12)";
    roundRect(c, barX, cy + 29, barW, 4.5, 2.5);
    c.fill();
    c.fillStyle = col;
    roundRect(c, barX, cy + 29, Math.max(4, barW * (world.combo.timer / COMBO_WINDOW)), 4.5, 2.5);
    c.fill();
    statusY = 124;
  }

  // --- SÜRELİ DURUM ROZETİ (GÜVENLİ BAŞLANGIÇ / FENER SICAKLIĞI) ---
  if ((world.continueFreezeFrames || 0) > 0 || (world.stormPushTimer || 0) > 0) {
    const isFreeze = (world.continueFreezeFrames || 0) > 0;
    const sec = Math.ceil((isFreeze ? world.continueFreezeFrames : world.stormPushTimer) / 60);
    const text = isFreeze ? `GÜVENLİ BAŞLANGIÇ · ${sec} SN` : `🔥 FENER SICAKLIĞI · ${sec} SN`;
    c.font = `700 11.5px ${FONT}`;
    const sw = Math.max(132, c.measureText(text).width + 22);
    const sx = W / 2 - sw / 2;
    c.fillStyle = isFreeze ? "rgba(255,217,138,0.18)" : "rgba(255,159,28,0.20)";
    roundRect(c, sx, statusY, sw, 22, 11);
    c.fill();
    c.strokeStyle = isFreeze ? "rgba(255,217,138,0.52)" : "rgba(255,179,71,0.58)";
    c.lineWidth = 1;
    c.stroke();
    c.textAlign = "center";
    c.fillStyle = "#ffe5a8";
    c.fillText(text, W / 2, statusY + 14.5);
  }
}
