/**
 * Prosedürel doku (texture) üreteci.
 *
 * Hiç resim dosyası kullanmadan açılışta bir kez küçük ara canvas'lara
 * buz kristali, taş duvar ve hafif yüzey dokusu çizer. Her karede yeniden
 * üretilmediği için performansı etkilemez ve build boyutunu büyütmez.
 */

function makeCanvas(w, h) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return cv;
}

/** Duvarlar için yontulmuş soğuk taş/buz tuğla dokusu (16x52 döşemelik). */
function buildWallTile() {
  const cv = makeCanvas(16, 52);
  const c = cv.getContext("2d");

  // İki sıra hafif ton farklı tuğla dokusu
  c.fillStyle = "rgba(255,255,255,0.045)";
  c.fillRect(1, 1, 14, 24);
  c.fillStyle = "rgba(0,0,0,0.12)";
  c.fillRect(1, 27, 14, 24);

  // Üst ışık yansıması ve alt derz gölgesi
  c.fillStyle = "rgba(255,255,255,0.10)";
  c.fillRect(0, 0, 16, 1.5);
  c.fillRect(0, 26, 16, 1.5);

  c.fillStyle = "rgba(0,0,0,0.32)";
  c.fillRect(0, 24.5, 16, 2);
  c.fillRect(0, 50.5, 16, 2);

  // İnce buz/taş tanecikleri (deterministik)
  for (let i = 0; i < 18; i++) {
    const x = (i * 11 + 3) % 14;
    const y = (i * 17 + 5) % 50;
    c.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.16)";
    c.fillRect(x, y, 2, 1.5);
  }
  return cv;
}

/** Buz platformlarının üst yüzeyi için diyagonal kristal parlama dokusu (64x16). */
function buildIceTile() {
  const cv = makeCanvas(64, 16);
  const c = cv.getContext("2d");

  // Diyagonal buz fasetleri
  c.fillStyle = "rgba(255,255,255,0.18)";
  for (let x = -12; x < 72; x += 20) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + 9, 0);
    c.lineTo(x + 2, 16);
    c.lineTo(x - 7, 16);
    c.closePath();
    c.fill();
  }

  // İnce buz içi kabarcık/parıltı noktaları
  c.fillStyle = "rgba(255,255,255,0.28)";
  for (let i = 0; i < 14; i++) {
    const x = (i * 19 + 4) % 62;
    const y = (i * 7 + 2) % 11;
    c.fillRect(x, y, 1.5, 1.5);
  }

  // Hafif koyu derinlik çizgileri
  c.fillStyle = "rgba(0,20,38,0.14)";
  for (let i = 0; i < 8; i++) {
    const x = (i * 23 + 9) % 60;
    const y = 7 + (i % 6);
    c.fillRect(x, y, 5, 1.2);
  }
  return cv;
}

/** Kule arka planına hafif taş/buz derinliği veren mikro doku (64x64). */
function buildBackdropGrain() {
  const cv = makeCanvas(64, 64);
  const c = cv.getContext("2d");

  for (let i = 0; i < 42; i++) {
    const x = (i * 37 + 7) % 64;
    const y = (i * 53 + 11) % 64;
    const w = 1 + (i % 3);
    c.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.028)" : "rgba(0,0,0,0.06)";
    c.fillRect(x, y, w, 1.5);
  }
  // Çok hafif diyagonal buz çizgisi
  c.strokeStyle = "rgba(255,255,255,0.022)";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, 32);
  c.lineTo(32, 0);
  c.moveTo(32, 64);
  c.lineTo(64, 32);
  c.stroke();
  return cv;
}

/** Zemin katı için soğuk buz-taş blok dokusu (64x32). */
function buildGroundTile() {
  const cv = makeCanvas(64, 32);
  const c = cv.getContext("2d");

  c.strokeStyle = "rgba(0,0,0,0.18)";
  c.lineWidth = 1;
  c.strokeRect(0.5, 0.5, 31, 15);
  c.strokeRect(32.5, 0.5, 31, 15);
  c.strokeRect(-15.5, 16.5, 31, 15);
  c.strokeRect(16.5, 16.5, 31, 15);
  c.strokeRect(48.5, 16.5, 31, 15);

  c.fillStyle = "rgba(255,255,255,0.06)";
  c.fillRect(1, 1, 30, 2);
  c.fillRect(33, 1, 30, 2);
  c.fillRect(17, 17, 30, 2);
  return cv;
}

/** Kaya platformları için yontulmuş taş derz dokusu (48x16). */
function buildStoneTile() {
  const cv = makeCanvas(48, 16);
  const c = cv.getContext("2d");

  c.strokeStyle = "rgba(0,0,0,0.22)";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(16.5, 4);
  c.lineTo(16.5, 16);
  c.moveTo(36.5, 4);
  c.lineTo(36.5, 16);
  c.stroke();

  for (let i = 0; i < 14; i++) {
    const x = (i * 13 + 3) % 45;
    const y = 3 + ((i * 7) % 10);
    c.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.16)";
    c.fillRect(x, y, 2, 1.4);
  }
  return cv;
}

/** Ahşap platformları için yatay damar ve kalas birleşim dokusu (64x16). */
function buildWoodTile() {
  const cv = makeCanvas(64, 16);
  const c = cv.getContext("2d");

  c.fillStyle = "rgba(0,0,0,0.16)";
  c.fillRect(0, 5, 64, 1);
  c.fillRect(0, 9.5, 64, 1);
  c.fillStyle = "rgba(255,230,200,0.10)";
  c.fillRect(0, 6.5, 64, 1);

  // Kalas dikey ek yeri
  c.fillStyle = "rgba(0,0,0,0.24)";
  c.fillRect(31, 0, 1.5, 16);
  return cv;
}

/** Çelik platformlar için metalik çapraz şerit dokusu (32x16). */
function buildSteelTile() {
  const cv = makeCanvas(32, 16);
  const c = cv.getContext("2d");

  c.fillStyle = "rgba(255,255,255,0.11)";
  c.beginPath();
  c.moveTo(0, 16);
  c.lineTo(10, 0);
  c.lineTo(15, 0);
  c.lineTo(5, 16);
  c.closePath();
  c.fill();

  c.fillStyle = "rgba(0,0,0,0.18)";
  c.fillRect(0, 7, 32, 1.2);
  return cv;
}

/** Alttan yükselen buz tabakası / çığ dalgası için kristal buzul dokusu (64x64). */
function buildStormIceTile() {
  const cv = makeCanvas(64, 64);
  const c = cv.getContext("2d");

  // Diyagonal buzul kırıkları ve parlak kristal fasetler
  c.fillStyle = "rgba(255,255,255,0.14)";
  for (let x = -24; x < 88; x += 22) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + 11, 0);
    c.lineTo(x - 6, 64);
    c.lineTo(x - 16, 64);
    c.closePath();
    c.fill();
  }

  // Koyu buzul içi çatlak gölgeleri
  c.strokeStyle = "rgba(4,18,32,0.34)";
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(6, 8);
  c.lineTo(20, 22);
  c.lineTo(14, 44);
  c.moveTo(42, 4);
  c.lineTo(54, 24);
  c.lineTo(46, 52);
  c.stroke();

  // İnce kar/buz tanecikleri
  for (let i = 0; i < 24; i++) {
    const x = (i * 19 + 5) % 62;
    const y = (i * 29 + 7) % 62;
    c.fillStyle = i % 2 === 0 ? "rgba(235,252,255,0.28)" : "rgba(0,15,28,0.22)";
    c.fillRect(x, y, 2, 1.6);
  }
  return cv;
}

/** Verilen canvas bağlamı için dokuları bir kez üretip önbelleğe alır. */
export function createTextures(ctx) {
  const wallTile = buildWallTile();
  const iceTile = buildIceTile();
  const grainTile = buildBackdropGrain();
  const groundTile = buildGroundTile();
  const stoneTile = buildStoneTile();
  const woodTile = buildWoodTile();
  const steelTile = buildSteelTile();
  const stormIceTile = buildStormIceTile();

  return {
    wallTile,
    iceTile,
    wallPattern: ctx.createPattern(wallTile, "repeat"),
    icePattern: ctx.createPattern(iceTile, "repeat"),
    grainPattern: ctx.createPattern(grainTile, "repeat"),
    groundPattern: ctx.createPattern(groundTile, "repeat"),
    stonePattern: ctx.createPattern(stoneTile, "repeat"),
    woodPattern: ctx.createPattern(woodTile, "repeat"),
    steelPattern: ctx.createPattern(steelTile, "repeat"),
    stormIcePattern: ctx.createPattern(stormIceTile, "repeat"),
  };
}
