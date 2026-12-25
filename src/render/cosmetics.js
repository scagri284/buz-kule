/**
 * Tüm kozmetiklerin Canvas çizim kodları.
 *
 * Küçük telefon ekranlarında (390x844) ayırt edilebilir olmaları için
 * belirgin silüet ve yüksek kontrast kullanılır.
 * İzler (trail) düşük opaklıklı ve küçük çizilir; platformları kapatmaz.
 */

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** Karakterin varsayılan şapkası (şapka değiştiren bir aksesuar yoksa çizilir). */
function drawBaseHat(c, look, bw, bh) {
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
}

/** Kostüm arka katmanı (pelerin veya kâşif sırt çantası — gövdenin arkasında kalır). */
function drawCostumeBack(c, costumeId, bw, bh, phase, vy = 0) {
  if (costumeId === "buz-sovalyesi") {
    const wave = Math.sin(phase * 0.9) * 2.5;
    const airPull = Math.max(-7, Math.min(7, -vy * 0.38)); // yükselişte aşağı, dalışta yukarı savrulur
    c.fillStyle = "#184e77";
    c.beginPath();
    c.moveTo(-bw * 0.28, -bh * 0.08);
    c.lineTo(-bw * 0.72 - wave, bh * 0.36 + airPull);
    c.lineTo(-bw * 0.25, bh * 0.42 + airPull * 0.5);
    c.closePath();
    c.fill();
    c.strokeStyle = "#90e0ef";
    c.lineWidth = 1.2;
    c.stroke();
  } else if (costumeId === "altin-kasif") {
    // Kâşif sırt çantası
    c.fillStyle = "#8d4910";
    rr(c, -bw * 0.56, -bh * 0.06, bw * 0.3, bh * 0.38, 3);
    c.fill();
    c.fillStyle = "#ffd166";
    c.fillRect(-bw * 0.52, bh * 0.04, bw * 0.22, 3);
  }
}

/** Kostüm gövde katmanı (karakterin temel gövdesinin yerine çizilir). */
function drawCostumeBody(c, costumeId, look, bw, bh) {
  if (costumeId === "buz-sovalyesi") {
    // Parlak kristal zırh
    const g = c.createLinearGradient(-bw * 0.36, -bh * 0.1, bw * 0.36, bh * 0.42);
    g.addColorStop(0, "#d8f8ff");
    g.addColorStop(0.5, "#5fc8de");
    g.addColorStop(1, "#1e6091");
    c.fillStyle = g;
    rr(c, -bw * 0.38, -bh * 0.11, bw * 0.76, bh * 0.54, 4);
    c.fill();
    c.strokeStyle = "#ffffff";
    c.lineWidth = 1.1;
    c.stroke();

    // Göğüste buz elması amblemi
    c.fillStyle = "#0b2545";
    c.beginPath();
    c.moveTo(bw * 0.05, -bh * 0.01);
    c.lineTo(bw * 0.2, bh * 0.13);
    c.lineTo(bw * 0.05, bh * 0.27);
    c.lineTo(-bw * 0.1, bh * 0.13);
    c.closePath();
    c.fill();
    return;
  }

  if (costumeId === "altin-kasif") {
    // Altın kâşif ceketi ve deri kemer
    const g = c.createLinearGradient(-bw * 0.36, -bh * 0.1, bw * 0.36, bh * 0.42);
    g.addColorStop(0, "#fff0a6");
    g.addColorStop(0.5, "#ffb703");
    g.addColorStop(1, "#d97706");
    c.fillStyle = g;
    rr(c, -bw * 0.36, -bh * 0.1, bw * 0.72, bh * 0.53, 4);
    c.fill();

    // Deri kemer + altın toka
    c.fillStyle = "#6c340d";
    c.fillRect(-bw * 0.36, bh * 0.19, bw * 0.72, 4);
    c.fillStyle = "#fff3b0";
    c.fillRect(-bw * 0.04, bh * 0.18, bw * 0.22, 6);
    return;
  }

  // Standart karakter gövdesi
  c.fillStyle = look.body;
  rr(c, -bw * 0.34, -bh * 0.1, bw * 0.68, bh * 0.52, 4);
  c.fill();
}

/** Kostüme özel başlık (şapka değiştiren bir aksesuar takılı değilse görünür). */
function drawCostumeHeadgear(c, costumeId, bw, bh) {
  if (costumeId === "buz-sovalyesi") {
    // Buz şövalyesi miğferi ve sorguç
    c.fillStyle = "#90e0ef";
    c.beginPath();
    c.arc(0, -bh * 0.35, bw * 0.55, Math.PI, 0);
    c.fill();
    c.fillStyle = "#184e77";
    c.fillRect(-bw * 0.54, -bh * 0.39, bw * 1.08, 4.5);
    // Üstte parlak buz sorgucu
    c.fillStyle = "#e0fbfc";
    c.beginPath();
    c.moveTo(-bw * 0.1, -bh * 0.52);
    c.lineTo(bw * 0.08, -bh * 0.74);
    c.lineTo(bw * 0.24, -bh * 0.5);
    c.closePath();
    c.fill();
    return true;
  }

  if (costumeId === "altin-kasif") {
    // Altın kâşif şapkası
    c.fillStyle = "#ffb703";
    c.beginPath();
    c.arc(0, -bh * 0.37, bw * 0.53, Math.PI, 0);
    c.fill();
    c.fillStyle = "#8d4910";
    c.fillRect(-bw * 0.58, -bh * 0.4, bw * 1.16, 4);
    // Ön amblem
    c.fillStyle = "#fff8d6";
    c.beginPath();
    c.arc(bw * 0.12, -bh * 0.47, 2.6, 0, Math.PI * 2);
    c.fill();
    return true;
  }
  return false;
}

/** Şapka/aksesuar katmanı (bütün karakterlerde ve kostümlerde çalışır). */
function drawAccessory(c, accessoryId, bw, bh, phase, vy = 0) {
  if (accessoryId === "kirmizi-atki") {
    // Boyun sarımı + dikey hıza tepki veren dalgalanan atkı kuyruğu
    const wave = Math.sin(phase * 1.1) * 2.6;
    const airPull = Math.max(-8, Math.min(8, -vy * 0.42));
    c.fillStyle = "#e63946";
    rr(c, -bw * 0.46, -bh * 0.16, bw * 0.92, 6, 3);
    c.fill();
    c.fillStyle = "#ffb3b8";
    c.fillRect(-bw * 0.3, -bh * 0.16, bw * 0.18, 6);
    c.fillRect(bw * 0.08, -bh * 0.16, bw * 0.18, 6);

    // Arkadan sarkan atkı ucu
    c.fillStyle = "#d62828";
    c.beginPath();
    c.moveTo(-bw * 0.34, -bh * 0.12);
    c.lineTo(-bw * 0.9, -bh * 0.04 + wave + airPull);
    c.lineTo(-bw * 0.78, bh * 0.13 + wave + airPull);
    c.lineTo(-bw * 0.28, -bh * 0.02);
    c.closePath();
    c.fill();
    return;
  }

  if (accessoryId === "kar-gozlugu") {
    // Baş bandı + parlak turuncu kayak gözlüğü camı
    c.fillStyle = "#1d3557";
    c.fillRect(-bw * 0.52, -bh * 0.36, bw * 1.04, 4.5);

    c.fillStyle = "#ff9f1c";
    rr(c, -bw * 0.05, -bh * 0.41, bw * 0.62, 9, 3.5);
    c.fill();
    c.strokeStyle = "#ffffff";
    c.lineWidth = 1.2;
    c.stroke();

    // Cam parlaması
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(bw * 0.08, -bh * 0.39);
    c.lineTo(bw * 0.24, -bh * 0.33);
    c.stroke();
    return;
  }

  if (accessoryId === "yesil-bere") {
    // Ponponlu zümrüt yeşili bere
    c.fillStyle = "#2ec4b6";
    c.beginPath();
    c.arc(0, -bh * 0.38, bw * 0.54, Math.PI, 0);
    c.fill();
    // Katlanmış şerit
    c.fillStyle = "#118ab2";
    rr(c, -bw * 0.56, -bh * 0.43, bw * 1.12, 6, 3);
    c.fill();
    // Üstte beyaz-nane ponpon
    c.fillStyle = "#cbf3f0";
    c.beginPath();
    c.arc(0, -bh * 0.59, 4.4, 0, Math.PI * 2);
    c.fill();
    return;
  }

  if (accessoryId === "penguen-sapkasi") {
    // Siyah-beyaz penguen başlığı + turuncu gaga
    c.fillStyle = "#141b29";
    c.beginPath();
    c.arc(0, -bh * 0.39, bw * 0.56, Math.PI, 0);
    c.fill();
    c.fillRect(-bw * 0.55, -bh * 0.42, bw * 1.1, 5);

    // Beyaz penguen yüz lekesi
    c.fillStyle = "#f1f5f9";
    c.beginPath();
    c.arc(bw * 0.14, -bh * 0.48, bw * 0.22, 0, Math.PI * 2);
    c.fill();

    // Penguen gözü
    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(bw * 0.22, -bh * 0.49, 1.5, 0, Math.PI * 2);
    c.fill();

    // Belirgin turuncu gaga
    c.fillStyle = "#ff9f1c";
    c.beginPath();
    c.moveTo(bw * 0.46, -bh * 0.48);
    c.lineTo(bw * 0.78, -bh * 0.42);
    c.lineTo(bw * 0.46, -bh * 0.37);
    c.closePath();
    c.fill();
  }
}

/**
 * Karakteri takılı kostüm ve aksesuarlarla birlikte çizer.
 * Oyun içi renderer, mağaza önizlemesi ve paylaşım kartı aynı kodu kullanır.
 */
export function drawCharacterVisual(
  c,
  look,
  cosmetics = null,
  bw = 22,
  bh = 30,
  opts = {}
) {
  const {
    run = 0,
    phase = 0,
    showShadow = true,
    mood = "normal",
    overdrive = false,
    vy = 0,
    onGround = true,
    diving = false,
  } = opts;
  const costumeId = cosmetics?.costume || null;
  const accessoryId = cosmetics?.accessory || null;
  const replacesHat = accessoryId === "yesil-bere" || accessoryId === "penguen-sapkasi";

  // Duvar Zinciri (Overdrive) aktifken hafif altın-buz parıltısı
  if (overdrive) {
    c.fillStyle = "rgba(255,215,0,.22)";
    c.beginPath();
    c.ellipse(0, -bh * 0.05, bw * 0.85, bh * 0.68, 0, 0, Math.PI * 2);
    c.fill();
  }

  if (showShadow) {
    c.fillStyle = "rgba(0,0,0,.35)";
    c.beginPath();
    c.ellipse(0, bh / 2 + 2, bw * 0.5, 3, 0, 0, Math.PI * 2);
    c.fill();
  }

  // Arka katman (pelerin / sırt çantası — hıza göre dalgalanır)
  drawCostumeBack(c, costumeId, bw, bh, phase, vy);

  // Kol rengi (kostüme veya karaktere uyumlu)
  const armCol =
    costumeId === "buz-sovalyesi"
      ? "#5fc8de"
      : costumeId === "altin-kasif"
        ? "#e09f3e"
        : look.body;

  // Arka kol (koşuda ters salınır, zıplamada havaya kalkar, dalışta toplanır)
  const armY = diving ? bh * 0.14 : !onGround ? (vy < 0 ? -bh * 0.28 : -bh * 0.18) : bh * 0.16;
  const backArmX = diving ? -bw * 0.24 : !onGround ? -bw * 0.44 : -bw * 0.34 - run * 0.7;
  const frontArmX = diving ? bw * 0.24 : !onGround ? bw * 0.48 : bw * 0.34 + run * 0.7;

  c.strokeStyle = armCol;
  c.lineWidth = 3.2;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-bw * 0.18, bh * 0.02);
  c.lineTo(backArmX, armY);
  c.stroke();

  // Bacaklar (yerde koşu adımı, zıplamada toplu poz, dalışta birleşik)
  c.strokeStyle = costumeId === "buz-sovalyesi" ? "#3b82a6" : costumeId === "altin-kasif" ? "#7c4712" : "#2b4b63";
  c.lineWidth = 4;
  c.lineCap = "round";
  c.beginPath();
  if (diving) {
    c.moveTo(-2, bh / 2 - 8);
    c.lineTo(-1.5, bh / 2 + 1);
    c.moveTo(2, bh / 2 - 8);
    c.lineTo(1.5, bh / 2 + 1);
  } else if (!onGround) {
    const tuck = vy < 0 ? -2.5 : 1.5;
    c.moveTo(-3, bh / 2 - 8);
    c.lineTo(-6, bh / 2 + tuck);
    c.moveTo(3, bh / 2 - 8);
    c.lineTo(5, bh / 2 - 1);
  } else {
    c.moveTo(-3, bh / 2 - 8);
    c.lineTo(-3 + run, bh / 2);
    c.moveTo(3, bh / 2 - 8);
    c.lineTo(3 - run, bh / 2);
  }
  c.stroke();

  // Gövde (kostüm veya normal) + hafif 3D hacim gölgesi
  drawCostumeBody(c, costumeId, look, bw, bh);
  c.fillStyle = "rgba(0,0,0,0.18)";
  rr(c, -bw * 0.34, bh * 0.26, bw * 0.68, bh * 0.16, 3);
  c.fill();
  c.fillStyle = "rgba(255,255,255,0.14)";
  c.fillRect(-bw * 0.28, -bh * 0.08, bw * 0.24, bh * 0.32);

  // Ön kol + minik el
  c.strokeStyle = armCol;
  c.lineWidth = 3.2;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(bw * 0.16, bh * 0.02);
  c.lineTo(frontArmX, armY);
  c.stroke();
  c.fillStyle = look.skin;
  c.beginPath();
  c.arc(frontArmX, armY, 1.9, 0, Math.PI * 2);
  c.fill();

  // Kafa + üst parlama / alt gölge hacmi
  c.fillStyle = look.skin;
  c.beginPath();
  c.arc(0, -bh * 0.32, bw * 0.5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "rgba(0,0,0,0.14)";
  c.beginPath();
  c.arc(0, -bh * 0.32, bw * 0.5, 0.25, Math.PI - 0.15);
  c.fill();
  c.fillStyle = "rgba(255,255,255,0.22)";
  c.beginPath();
  c.arc(-bw * 0.18, -bh * 0.42, bw * 0.16, 0, Math.PI * 2);
  c.fill();

  // Şapka / başlık: bere veya penguen şapkası takılıysa varsayılan şapka yerine geçer
  if (!replacesHat) {
    const drewCostumeHat = drawCostumeHeadgear(c, costumeId, bw, bh);
    if (!drewCostumeHat) drawBaseHat(c, look, bw, bh);
  }

  // Canlı yüz ifadesi (hızlı, heyecanlı, düşüş, normal)
  const ex = bw * 0.18;
  const ey = -bh * 0.3;
  c.fillStyle = "#12263a";
  if (mood === "falling") {
    // Şaşkın göz + minik O ağız
    c.beginPath();
    c.arc(ex, ey, 2.7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.arc(ex + 0.6, ey - 0.7, 0.9, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#12263a";
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(ex + 0.5, ey + 5.2, 1.8, 0, Math.PI * 2);
    c.stroke();
  } else if (mood === "excited") {
    // Parlak heyecanlı göz + gülümseme
    c.beginPath();
    c.arc(ex, ey, 2.4, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.arc(ex + 0.7, ey - 0.7, 0.9, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#12263a";
    c.lineWidth = 1.3;
    c.beginPath();
    c.arc(ex, ey + 3.6, 2.6, 0.15, Math.PI - 0.15);
    c.stroke();
  } else {
    c.beginPath();
    c.arc(ex, ey, 2.1, 0, Math.PI * 2);
    c.fill();
    if (mood === "fast") {
      // Hızlı koşuda kararlı kaş çizgisi
      c.strokeStyle = "#12263a";
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(ex - 2.6, ey - 3.6);
      c.lineTo(ex + 2.6, ey - 2.4);
      c.stroke();
    }
  }

  // Aksesuar en üstte çizilir (atkı dikey hıza göre dalgalanır)
  if (accessoryId) drawAccessory(c, accessoryId, bw, bh, phase, vy);
}

/* ---------- İz çizimi (platformları kapatmayacak kadar hafif) ---------- */

function drawSnowflake(c, x, y, r) {
  c.strokeStyle = "#e0f7ff";
  c.lineWidth = 1.2;
  c.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3;
    c.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r);
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.stroke();
}

function drawFourPointStar(c, x, y, r, rot) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.36;
    if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  c.closePath();
  c.fill();
  c.restore();
}

/**
 * Oyun içindeki iz parçacıklarını çizer.
 * Katlardan ÖNCE çağrılır ki platformlar her zaman net görünsün.
 */
export function drawTrailParticles(c, trail, trailId, camY, alpha = 1) {
  if (!trailId || !trail) return;
  c.save();
  trail.forEach((p) => {
    const life = Math.max(0, Math.min(1, p.life));
    const x = p.px + (p.x - p.px) * alpha;
    const y = p.py + (p.y - p.py) * alpha - camY;
    const r = p.r * (0.55 + life * 0.45);

    if (trailId === "kar-izi") {
      c.globalAlpha = life * 0.55;
      drawSnowflake(c, x, y, r);
    } else if (trailId === "alev-izi") {
      c.globalAlpha = life * 0.52;
      c.fillStyle = life > 0.55 ? "#ffd166" : life > 0.25 ? "#ff7b29" : "#e63946";
      c.beginPath();
      c.moveTo(x, y - r * 1.2);
      c.lineTo(x + r * 0.75, y);
      c.lineTo(x, y + r * 0.9);
      c.lineTo(x - r * 0.75, y);
      c.closePath();
      c.fill();
    } else if (trailId === "yildiz-izi") {
      c.globalAlpha = life * 0.6;
      c.fillStyle = p.alt ? "#c4b5fd" : "#ffd700";
      drawFourPointStar(c, x, y, r * 1.25, p.rot + (1 - life) * 1.4);
    }
  });
  c.restore();
}

/** Mağaza kartı ve paylaşım kartı için hareketli iz önizlemesi. */
export function drawTrailPreview(c, x, y, trailId, timeMs = 0, scale = 1) {
  if (!trailId) return;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);

  const t = timeMs / 1000;
  for (let i = 0; i < 6; i++) {
    const k = (i / 6 + (t * 0.45) % 1) % 1;
    const px = -24 + k * 44;
    const py = 12 - Math.sin(k * Math.PI) * 20 + (i % 2 === 0 ? -4 : 5);
    const fade = Math.sin(k * Math.PI);
    const r = 3.2 + fade * 2.2;

    if (trailId === "kar-izi") {
      c.globalAlpha = 0.25 + fade * 0.65;
      drawSnowflake(c, px, py, r);
    } else if (trailId === "alev-izi") {
      c.globalAlpha = 0.25 + fade * 0.65;
      c.fillStyle = i % 2 === 0 ? "#ffd166" : "#ff6b35";
      c.beginPath();
      c.moveTo(px, py - r * 1.2);
      c.lineTo(px + r * 0.7, py);
      c.lineTo(px, py + r * 0.85);
      c.lineTo(px - r * 0.7, py);
      c.closePath();
      c.fill();
    } else if (trailId === "yildiz-izi") {
      c.globalAlpha = 0.25 + fade * 0.7;
      c.fillStyle = i % 2 === 0 ? "#ffd700" : "#c4b5fd";
      drawFourPointStar(c, px, py, r * 1.2, t * 2 + i);
    }
  }
  c.restore();
}
