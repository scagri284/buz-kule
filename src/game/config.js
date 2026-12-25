/**
 * Tüm ayarlanabilir sabitler tek yerde.
 * Oyun hissini değiştirmek için başka dosyaya dokunmaya gerek yok.
 */

// --- sahne ---
export const W = 400;          // mantıksal genişlik
export const H = 700;          // mantıksal yükseklik
export const GROUND_Y = 620;   // zemin katın üst yüzeyi
export const GAP = 62;         // katlar arası dikey mesafe
export const WALL = 16;        // kenar duvar kalınlığı

// --- fizik ---
// Oyunun çekirdek kuralı: zıplama gücü = JUMP_BASE + |vx| * JUMP_SPEED
export const GRAV = 0.62;
export const ACCEL = 0.62;
export const AIR_ACCEL_MULT = 0.68; // havada kontrolsüz savrulmayı önleyen yumuşak ivme
export const BRAKE_MULT = 1.45;     // yerde ters yöne frene basınca daha net tutuş
export const MAX_SPEED = 12.2;
export const FRIC_GND = 0.905; // buz hissi: yerde bile kayıyorsun
export const FRIC_AIR = 0.982; // havada momentum korunur
export const JUMP_BASE = 10.8;
export const JUMP_SPEED = 1.05;
export const JUMP_BUFFER_FRAMES = 6; // yere değmeden en fazla kaç kare önceki zıplama saklanır
export const COYOTE_FRAMES = 4;      // platform kenarından ayrıldıktan sonra kısa zıplama toleransı
export const DROP_SPEED = 17.5;      // havada hızlı iniş (Buz Dalışı) dikey hızı
export const DROP_BOOST_WINDOW = 10; // dalış inişinden sonra yaylanma bonusu penceresi (kare)
export const DROP_JUMP_BONUS = 1.12; // dalış sonrası hemen zıplayınca ek güç çarpanı
export const DASH_MIN_AIR_FRAMES = 6; // zıpladıktan en az kaç kare sonra havada atılım açılır
export const DASH_VX = 9.0;           // Buz Atılımı yatay hamle hızı
export const DASH_VY = 2.8;           // Buz Atılımı hafif süzülme desteği (yukarı çift zıplama yapmaz)
export const DASH_MAX_VY = 2.2;       // yalnızca yükselirken veya tepe noktasında (düşerken yasak)
export const STORM_PUSH_FRAMES = 150; // Sıcak Fener çığı kaç kare durdurur (2.5 sn @ 60Hz)
export const UPDRAFT_LIFT = 0.92;     // Dikey Rüzgâr Sütunu kaldırma ivmesi
export const UPDRAFT_MAX_VY = -8.0;   // Rüzgâr sütununda azami yukarı süzülme hızı
export const SHIELD_FROM_FLOOR = 25;  // Tek kullanımlık Buz Kalkanı kaçıncı kattan sonra çıkar
export const SHIELD_EVERY = 28;       // Kaç katta bir Buz Kalkanı çıkar
export const SHIELD_RESCUE_VY = -17.8; // Kalkan kurtarma fırlatma hızı
export const PORTAL_FROM_FLOOR = 45;  // Hız Kapısı / Portal çifti kaçıncı kattan sonra çıkar
export const PORTAL_EVERY = 24;       // Kaç katta bir portal çifti çıkar
export const PORTAL_COOLDOWN = 30;    // Portal geçişi sonrası tekrar tetiklenmeme süresi (kare)
export const FEVER_COMBO_FLOORS = 10; // Coşku (Fever) aurasının açıldığı combo eşiği
export const MAGNET_FROM_FLOOR = 20;  // Buz Mıknatısı kaçıncı kattan sonra çıkar
export const MAGNET_EVERY = 26;       // Kaç katta bir Buz Mıknatısı çıkar
export const MAGNET_DURATION_FRAMES = 480; // Mıknatıs süresi (8 sn @ 60Hz)
export const MAGNET_RADIUS = 165;     // Mıknatısın altın/coin çekim yarıçapı (px)
export const FALCON_STEP = 75;        // Kaç katta bir Buz Şahini altın yağmuru etkinliği çıkar
export const WALL_KEEP = 0.92; // duvardan sekerken korunan hız oranı
export const WALL_CHAIN_WINDOW = 90;   // üst üste duvar sekmesi zincir penceresi (kare)
export const WALL_OVERDRIVE_KEEP = 1.05; // 2+ duvar zincirinde hız artış çarpanı
export const MAX_FALL = 20;

// --- özel kat sabitleri ---
export const SPECIAL_FLOORS = {
  springFrom: 12,      // Yaylı Buz kaçıncı kattan sonra çıkar
  springChance: 0.13,
  springMult: 1.62,    // yaylı kat zıplatma çarpanı
  crackedFrom: 18,     // Çatlak Buz kaçıncı kattan sonra çıkar
  crackedChance: 0.17,
  crackFrames: 38,     // basıldıktan kaç kare sonra kırılır (~0.63 sn)
  movingFrom: 35,      // Kayar Kat kaçıncı kattan sonra çıkar
  movingChance: 0.14,
  movingSpeedMin: 1.05,
  movingSpeedMax: 1.65,
};

// --- ilerleme ---
export const SCROLL_START_FLOOR = 10; // bu kata kadar ekran kaymaz
export const SCROLL_BASE = 0.45;
export const SCROLL_PER_STAGE = 0.35; // her 50 katlık dilimde eklenen akıcı hız
export const SCROLL_MAX = 2.6;        // ekran kayma üst sınırı
export const STAGE_SIZE = 50;         // hızlanma kademe aralığı
export const COMBO_WINDOW = 105;      // combo'nun hayatta kalma süresi (kare)

// --- kat üretimi ---
export const FLOOR_H = 13;
export const FLOOR_MAX_W = 205;
export const FLOOR_MIN_W = 92;
export const FLOOR_MAX_DX = 210;      // ardışık iki kat arasındaki azami yatay merkez mesafesi
export const TIGHTEN_OVER = 480;      // kaç katta tam darlığa ulaşılır
export const TIGHTEN_MAX_W = 105;
export const TIGHTEN_MIN_W = 36;

// --- combo kademeleri: [eşik, ad, renk] ---
export const COMBO_TIERS = [
  [50, "INSANE!", "#ff7ad9"],
  [40, "GODLIKE!", "#ff8c5a"],
  [30, "WICKED SICK!", "#ffa03c"],
  [24, "SPLENDID!", "#ffb347"],
  [18, "FANTASTIC!", "#ffc46b"],
  [13, "EXTREME!", "#ffd98a"],
  [9, "AMAZING!", "#a8e5f0"],
  [5, "GREAT!", "#8fd9e8"],
  [2, "GOOD!", "#7fc9dc"],
];

// --- kule temaları: yükseldikçe ortam değişir ---
export const THEMES = [
  { from: 0,   name: "Buz",    sky: ["#071018", "#0b1a2a", "#102438"], floor: "#24506d", ice: ["#cdf2fa", "#a8e5f0", "#5fc8de"], wall: "#0d1f30" },
  { from: 100, name: "Alaca",  sky: ["#0a0d1e", "#151534", "#1f1c46"], floor: "#3a3670", ice: ["#e2dcff", "#b9aefc", "#7d6ae0"], wall: "#14122b" },
  { from: 200, name: "Kızıl",  sky: ["#150810", "#2a0f1c", "#3d1526"], floor: "#6d2a44", ice: ["#ffd8e6", "#ff9dc0", "#e0568f"], wall: "#220b14" },
  { from: 300, name: "Kavuk",  sky: ["#100a04", "#241505", "#3a2108"], floor: "#70481a", ice: ["#ffe9c4", "#ffc978", "#e09a2e"], wall: "#1c1006" },
  { from: 400, name: "Boşluk", sky: ["#000000", "#06060c", "#0c0c18"], floor: "#2a2a3a", ice: ["#ffffff", "#c8c8d8", "#8a8aa0"], wall: "#050508" },
];

export function themeFor(floor) {
  let t = THEMES[0];
  for (const th of THEMES) if (floor >= th.from) t = th;
  return t;
}

// --- 15 katta bir değişen platform taban malzemeleri (ilk taban Kaya, sonra Ahşap, Buz...) ---
export const FLOOR_STYLE_STEP = 15;

export const FLOOR_STYLES = [
  { id: "stone",    name: "Kaya",     body: "#3a4c5e", top: ["#d4e4f0", "#95aec2", "#5d7488"], accent: "#dcebf5" },
  { id: "wood",     name: "Ahşap",    body: "#5c3a21", top: ["#c99660", "#9e6939", "#724722"], accent: "#f0d3b0" },
  { id: "ice",      name: "Buz",      body: "#24506d", top: ["#cdf2fa", "#a8e5f0", "#5fc8de"], accent: "#a8e5f0" },
  { id: "crystal",  name: "Kristal",  body: "#3d2e6d", top: ["#eedfff", "#b9aefc", "#7d6ae0"], accent: "#d4c7ff" },
  { id: "steel",    name: "Çelik",    body: "#33414f", top: ["#c2d1de", "#8498ab", "#4d6073"], accent: "#9be0f0" },
  { id: "obsidian", name: "Obsidyen", body: "#1d1624", top: ["#4d3a54", "#312338", "#1a1320"], accent: "#ff7b47" },
  { id: "marble",   name: "Mermer",   body: "#7a8494", top: ["#ffffff", "#e6edf4", "#bcc8d6"], accent: "#ffd166" },
];

export function floorStyleFor(floorN) {
  const n = Math.max(0, Math.floor(Number(floorN) || 0));
  const idx = Math.floor(n / FLOOR_STYLE_STEP) % FLOOR_STYLES.length;
  return FLOOR_STYLES[idx];
}

// --- renk paleti (tema dışı sabit UI renkleri) ---
export const COLOR = {
  text: "#dbeef7",
  dim: "#6f8ba0",
  gold: "#ffb347",
  goldHot: "#ffd98a",
  danger: "#ff5a5f",
  ice: "#a8e5f0",
};
