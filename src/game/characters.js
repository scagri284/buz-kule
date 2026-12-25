/**
 * Karakterler.
 *
 * Orijinalin en sevilen yanı karakter seçimiydi ama oradakiler tamamen
 * kozmetikti. Burada her karakterin fiziği hafifçe farklı — aynı kule
 * farklı oynanıyor, böylece kilit açmak gerçekten bir şey kazandırıyor.
 *
 * Çarpanlar dar tutuldu (0.85–1.2). Daha geniş aralık dengeyi bozar:
 * bir karakter açıkça en iyi olursa seçim anlamını kaybeder.
 */

export const CHARACTERS = [
  {
    id: "harun",
    name: "Harun",
    tag: "Dengeli",
    quote: "Hızlan, zirveye çık!",
    desc: "Her şeyi ortalama yapar. Mekaniği öğrenmek için doğru başlangıç.",
    unlock: null,
    mods: { accel: 1, maxSpeed: 1, jump: 1, gndFriction: 1, airFriction: 1 },
    look: { body: "#e8543f", skin: "#f5c9a0", hat: "#2f6f8f", hatStyle: "cap" },
  },
  {
    id: "zeynep",
    name: "Zeynep",
    tag: "Hızlı",
    quote: "Rüzgâr gibi geçelim!",
    desc: "Çabuk hızlanır, daha hızlı koşar. Ama zıplaması biraz zayıf.",
    unlock: { type: "floor", value: 25 },
    mods: { accel: 1.18, maxSpeed: 1.1, jump: 0.92, gndFriction: 1, airFriction: 1 },
    look: { body: "#7c5cff", skin: "#e8b48c", hat: "#ffb347", hatStyle: "beanie" },
  },
  {
    id: "demir",
    name: "Demir",
    tag: "Ağır",
    quote: "Sert bas, yüksek çık!",
    desc: "Yavaş hızlanır ve çabuk durur, ama zıpladığında yüksek çıkar.",
    unlock: { type: "floor", value: 50 },
    mods: { accel: 0.85, maxSpeed: 0.95, jump: 1.2, gndFriction: 0.97, airFriction: 1 },
    look: { body: "#3d7a4e", skin: "#c89068", hat: "#2b2b30", hatStyle: "cap" },
  },
  {
    id: "bulut",
    name: "Bulut",
    tag: "Kaygan",
    quote: "Buz benim işim.",
    desc: "Buz üstünde neredeyse hiç yavaşlamaz. Havada biraz yön verebilir.",
    unlock: { type: "combo", value: 20 },
    mods: { accel: 1, maxSpeed: 1.05, jump: 1, gndFriction: 1.04, airFriction: 1.008 },
    look: { body: "#e8e8f0", skin: "#f0d0b4", hat: "#5fc8de", hatStyle: "none" },
  },
  {
    id: "kor",
    name: "Kor",
    tag: "Uçarı",
    quote: "Durmak yok, uçuyoruz!",
    desc: "En güçlü zıplama. Karşılığında kontrolü en zor karakter.",
    unlock: { type: "floor", value: 100 },
    mods: { accel: 1.1, maxSpeed: 1.12, jump: 1.12, gndFriction: 1.02, airFriction: 1.004 },
    look: { body: "#ff6b35", skin: "#f5c9a0", hat: "#ffd700", hatStyle: "crown" },
  },
];

export const DEFAULT_CHARACTER = CHARACTERS[0].id;

export function getCharacter(id) {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}

/** Kilit açık mı? İstatistiklere bakar. */
export function isUnlocked(char, stats) {
  if (!char.unlock) return true;
  const u = char.unlock;
  if (u.type === "floor") return stats.bestFloor >= u.value;
  if (u.type === "combo") return stats.bestCombo >= u.value;
  if (u.type === "runs") return stats.runs >= u.value;
  return false;
}

export function unlockLabel(char) {
  if (!char.unlock) return "";
  const u = char.unlock;
  if (u.type === "floor") return `${u.value}. kata ulaş`;
  if (u.type === "combo") return `${u.value} katlık combo yap`;
  if (u.type === "runs") return `${u.value} oyun oyna`;
  return "";
}

/** Bir oyundan sonra yeni açılanları döndürür. */
export function newlyUnlocked(statsBefore, statsAfter) {
  return CHARACTERS.filter(
    (c) => c.unlock && !isUnlocked(c, statsBefore) && isUnlocked(c, statsAfter)
  );
}
