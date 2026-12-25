import { W, WALL, COMBO_WINDOW, DASH_MAX_VY, COLOR } from "../game/config.js";
import { roundRect } from "./renderer.js";

const FONT = "'Barlow Condensed', 'Arial Narrow', sans-serif";

/**
 * HUD'un işi sadece bilgi göstermek değil, mekaniği öğretmek.
 * Hız çubuğu burada kritik: oyuncu "hızlandıkça yükseğe zıplıyorum"
 * bağlantısını kurmazsa oyunu anlamıyor. Çubuk o bağlantıyı görünür kılıyor.
 */
export function drawHUD(ctx, world, best, hint = null) {
  const c = ctx;

  c.textAlign = "left";
  c.fillStyle = COLOR.dim;
  c.font = `600 12px ${FONT}`;
  c.fillText("KAT", WALL + 10, 28);
  c.fillStyle = COLOR.text;
  c.font = `700 40px ${FONT}`;
  c.fillText(String(world.maxFloor), WALL + 9, 62);

  c.textAlign = "right";
  c.fillStyle = COLOR.dim;
  c.font = `600 12px ${FONT}`;
  c.fillText("SKOR", W - WALL - 10, 28);
  c.fillStyle = COLOR.ice;
  c.font = `700 28px ${FONT}`;
  c.fillText(String(Math.floor(world.score)), W - WALL - 10, 56);
  c.fillStyle = "rgba(111,139,160,.85)";
  c.font = `600 12px ${FONT}`;
  c.fillText("REKOR " + best, W - WALL - 10, 74);

  // Bloklardan toplanan altın/coin kristal sayacı (sağ sütunda, çakışmasız)
  if ((world.pickupCrystals || 0) > 0) {
    c.fillStyle = COLOR.goldHot;
    c.font = `700 13px ${FONT}`;
    c.fillText("+" + world.pickupCrystals + " ALTIN", W - WALL - 10, 92);
  }

  // --- hız çubuğu: mekaniğin görünür hali ---
  const pw = world.player.power;
  const bx = WALL + 10;
  const by = 76;
  const bw = 96;
  const bh = 6;

  // Öğretici bu çubuğu işaret ediyorsa nabız gibi bir halka çiz
  if (hint === "speedbar") {
    const pulse = (Math.sin(performance.now() / 260) + 1) / 2;
    c.save();
    c.strokeStyle = `rgba(255,179,71,${0.35 + pulse * 0.5})`;
    c.lineWidth = 2;
    roundRect(c, bx - 6, by - 6, bw + 12, bh + 12, 8);
    c.stroke();
    c.restore();
  }

  c.fillStyle = "rgba(255,255,255,.14)";
  roundRect(c, bx, by, bw, bh, 3);
  c.fill();
  const g = c.createLinearGradient(bx, 0, bx + bw, 0);
  g.addColorStop(0, COLOR.ice);
  g.addColorStop(1, COLOR.gold);
  c.fillStyle = g;
  roundRect(c, bx, by, Math.max(bw * pw, pw > 0 ? 3 : 0), bh, 3);
  c.fill();
  if (pw > 0.92) {
    c.fillStyle = COLOR.goldHot;
    c.font = `700 10px ${FONT}`;
    c.textAlign = "left";
    c.fillText("MAKSİMUM", bx, by + 18);
  }

  // Havada yatay Buz Atılımı (Ice Dash) hazır göstergesi — hız çubuğunun hemen altında
  const p = world.player;
  const dashOn = p.dashReady && (p.onGround || (p.jumpedThisAir && p.vy <= DASH_MAX_VY));
  const dy = by + (pw > 0.92 ? 26 : 16);
  c.fillStyle = dashOn ? "#7ef2ff" : "rgba(111,139,160,0.35)";
  c.beginPath();
  c.arc(bx + 4, dy, 3.5, 0, Math.PI * 2);
  c.fill();
  c.textAlign = "left";
  c.font = `700 10px ${FONT}`;
  c.fillText(dashOn ? "ATILIM HAZIR" : "ATILIM", bx + 12, dy + 3.5);

  // --- tema adı: üst ortadaki duraklat düğmesinin altında rahat boşlukla kalır ---
  c.textAlign = "center";
  c.fillStyle = world.mode === "daily" ? COLOR.goldHot : "rgba(168,229,240,.65)";
  c.font = `600 11px ${FONT}`;
  const regionLabel =
    world.mode === "daily"
      ? `GÜNÜN KULESİ · ${world.themeName.toUpperCase()}`
      : world.themeName.toUpperCase();
  c.fillText(regionLabel, W / 2, 70);

  // --- aktif combo: bölge adının altında, düğmeyle çakışmadan gösterilir ---
  if (world.combo.active) {
    const col = world.combo.color;
    c.textAlign = "center";
    c.fillStyle = col;
    c.font = `700 28px ${FONT}`;
    c.fillText(world.combo.floors + " KAT", W / 2, 104);

    const cw = 116;
    const cx = W / 2 - cw / 2;
    c.fillStyle = "rgba(255,255,255,.12)";
    roundRect(c, cx, 111, cw, 4, 2);
    c.fill();
    c.fillStyle = col;
    roundRect(c, cx, 111, cw * (world.combo.timer / COMBO_WINDOW), 4, 2);
    c.fill();
  }

  // Devam edince 2 saniyelik ekran duraklatma veya Sıcak Fener fırtına itme bilgisi
  if ((world.continueFreezeFrames || 0) > 0) {
    const sec = Math.ceil(world.continueFreezeFrames / 60);
    c.textAlign = "center";
    c.fillStyle = COLOR.goldHot;
    c.font = `700 13px ${FONT}`;
    c.fillText(`GÜVENLİ BAŞLANGIÇ · ${sec} SN`, W / 2, 128);
  } else if ((world.stormPushTimer || 0) > 0) {
    const sec = Math.ceil(world.stormPushTimer / 60);
    c.textAlign = "center";
    c.fillStyle = "#ffb347";
    c.font = `700 12px ${FONT}`;
    c.fillText(`FENER SICAKLIĞI · ${sec} SN`, W / 2, 128);
  }
}
