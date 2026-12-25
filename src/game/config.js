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
export const MAX_SPEED = 12.2;
export const FRIC_GND = 0.905; // buz hissi: yerde bile kayıyorsun
export const FRIC_AIR = 0.982; // havada neredeyse kontrol yok
export const JUMP_BASE = 10.4;
export const JUMP_SPEED = 0.8;
export const JUMP_BUFFER_FRAMES = 6; // yere değmeden en fazla kaç kare önceki zıplama saklanır
export const WALL_KEEP = 0.92; // duvardan sekerken korunan hız oranı
export const MAX_FALL = 20;

// --- ilerleme ---
export const SCROLL_START_FLOOR = 8;  // bu kata kadar ekran kaymaz
export const SCROLL_BASE = 0.55;
export const SCROLL_PER_STAGE = 0.4;
export const STAGE_SIZE = 50;         // kaç katta bir hızlanma kademesi
export const COMBO_WINDOW = 105;      // combo'nun hayatta kalma süresi (kare)

// --- kat üretimi ---
export const FLOOR_H = 13;
export const FLOOR_MAX_W = 190;
export const FLOOR_MIN_W = 74;
export const TIGHTEN_OVER = 420;      // kaç katta tam darlığa ulaşılır
export const TIGHTEN_MAX_W = 95;
export const TIGHTEN_MIN_W = 26;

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

// --- renk paleti (tema dışı sabit UI renkleri) ---
export const COLOR = {
  text: "#dbeef7",
  dim: "#6f8ba0",
  gold: "#ffb347",
  goldHot: "#ffd98a",
  danger: "#ff5a5f",
  ice: "#a8e5f0",
};
