/**
 * Oyunun bütün fiyat, ödül, yaş sınırı ve limit sabitleri tek dosyada.
 * Denge ayarı gerektiğinde yalnızca bu dosyaya dokunmak yeterlidir.
 */

// --- Buz Kristali ödülleri ---
export const CRYSTALS_PER_FLOOR = 1; // oyunda ulaşılan her kat 1 kristal verir

// Biten combo kademeleri: [minimum kat, kristal ödülü]
// Büyükten küçüğe sıralıdır; yalnızca ulaşılan en yüksek kademe ödenir.
export const COMBO_CRYSTAL_TIERS = [
  [40, 50],
  [30, 30],
  [20, 15],
  [10, 5],
];

// Günlük giriş ödülleri (seri gününe göre: 1..7. gün, sonraki günlerde son değer)
export const DAILY_REWARDS = [50, 60, 75, 90, 110, 130, 150];

// --- Yaş sınırı (Aşama 4) ---
export const CHILD_AGE_LIMIT = 13; // 13 yaş altı ve bilinmeyen yaş çocuk koruması alır

export const AGE_GROUPS = {
  UNKNOWN: "unknown", // yaş belirtilmedi (güvenli çocuk koruması)
  CHILD: "child",     // yaş sınırının altında
  ADULT: "adult",     // yaş sınırı ve üzeri
};

// --- Bloklarda toplanabilir coin ve altın ödülleri ---
export const PICKUP_REWARDS = {
  coin: 2, // parlak buz/gümüş coin (kristal karşılığı)
  gold: 5, // nadir altın sikke (kristal karşılığı)
};

export const PICKUP_CHANCE = {
  minFloor: 2,     // hangi kattan itibaren çıkabilir
  coin: 0.28,      // standart coin olasılığı
  gold: 0.10,      // nadir altın olasılığı
  goldEvery: 15,   // her 15. katta garanti altın
};

// --- Mağaza fiyatları (Aşama 3) ---
export const SHOP_PRICES = {
  common: { crystals: 500, ads: 2 },
  rare: { crystals: 1500, ads: 5 },
  legendary: { crystals: 4000, priceLabel: "89,99 TL", productId: "buz_sovalyesi" },
  starterPack: {
    priceLabel: "59,99 TL",
    bonusCrystals: 1500,
    productId: "baslangic_paketi",
  },
};

// --- Ödüllü reklam limitleri ve ödülleri (Aşama 5) ---
export const AD_LIMITS = {
  dailyChild: 5,           // çocuk veya yaşı bilinmeyen oyuncular için günlük toplam reklam
  dailyAdult: 12,          // 13+ oyuncular için günlük toplam reklam
  shopCrystalDaily: 3,     // mağazada kristal için günlük en fazla reklam
  continuePerRun: 1,       // oyun başına en fazla devam et reklamı
  doubleCrystalsPerRun: 1, // oyun başına en fazla 2x kristal reklamı
};

export const AD_REWARDS = {
  shopCrystals: 60, // mağazada reklam başına verilen kristal
};

// Devam edince ekranın sabit kalacağı süre (60Hz'de 120 kare = 2 saniye)
export const CONTINUE_PAUSE_FRAMES = 120;

// --- Günlük 3 mini görev havuzu (tüm ödüller tek merkezde) ---
export const DAILY_QUEST_POOL = [
  { id: "dive-3", name: "Buz Dalgıcı", desc: "3 kez Buz Dalışı yap", metric: "dives", target: 3, reward: 30 },
  { id: "spring-2", name: "Yaylı Sıçrayış", desc: "2 Yaylı Buz'dan fırlatıl", metric: "springs", target: 2, reward: 30 },
  { id: "coins-10", name: "Hazine Avı", desc: "10 coin veya altın topla", metric: "pickups", target: 10, reward: 40 },
  { id: "wall-8", name: "Duvar Ustası", desc: "8 kez duvardan sek", metric: "wallBounces", target: 8, reward: 30 },
  { id: "combo-10", name: "Buz Zinciri", desc: "Tek oyunda 10+ combo yap", metric: "combo10", target: 1, reward: 45 },
  { id: "floor-30", name: "Yüksek İrtifa", desc: "Tek oyunda 30. kata ulaş", metric: "floor30", target: 1, reward: 40 },
  { id: "daily-run", name: "Günün Meydan Okuması", desc: "1 kez Günün Kulesi oyna", metric: "dailyRuns", target: 1, reward: 35 },
  { id: "overdrive-2", name: "Kıvılcım Zinciri", desc: "2 kez Duvar Zinciri yap", metric: "wallChains", target: 2, reward: 40 },
  { id: "floors-60", name: "Tırmanış Maratonu", desc: "Toplam 60 kat tırman", metric: "totalFloors", target: 60, reward: 35 },
];

/** Verilen tarih için deterministik olarak 3 farklı günlük görev seçer. */
export function dailyQuestsForDate(dateStr) {
  let h = 2166136261 >>> 0;
  const s = "quests:" + String(dateStr || "today");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const pool = [...DAILY_QUEST_POOL];
  const chosen = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    const idx = h % pool.length;
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
}

/* ---------- saf hesaplama yardımcıları ---------- */

/** Ulaşılan kat sayısına göre kazanılan kristal. */
export function floorCrystals(floor) {
  const n = Math.floor(Number(floor) || 0);
  return Math.max(0, n) * CRYSTALS_PER_FLOOR;
}

/**
 * Biten bir combo için kristal ödülü.
 * Yalnızca en yüksek kademe ödenir (kademeler toplanmaz).
 */
export function comboCrystals(comboFloors) {
  const n = Math.floor(Number(comboFloors) || 0);
  for (const [minFloors, reward] of COMBO_CRYSTAL_TIERS) {
    if (n >= minFloors) return reward;
  }
  return 0;
}

/** Seri gününe göre günlük giriş ödülü (en az 1. gün, 7+ günde 150). */
export function dailyRewardForStreak(streak) {
  const day = Math.max(1, Math.floor(Number(streak) || 1));
  const idx = Math.min(day - 1, DAILY_REWARDS.length - 1);
  return DAILY_REWARDS[idx];
}

/** Bloktan toplanan coin veya altının kristal değeri. */
export function pickupCrystals(type) {
  return PICKUP_REWARDS[type] || 0;
}

/**
 * Doğum yılından yalnızca yaş grubunu çıkarır.
 * Doğum yılının kendisi hiçbir yerde kaydedilmez veya paylaşılmaz.
 */
export function classifyAgeGroup(birthYear, currentYear = new Date().getFullYear()) {
  const y = Math.floor(Number(birthYear));
  if (!Number.isFinite(y) || y < 1900 || y > currentYear) {
    return AGE_GROUPS.UNKNOWN;
  }
  const age = currentYear - y;
  return age < CHILD_AGE_LIMIT ? AGE_GROUPS.CHILD : AGE_GROUPS.ADULT;
}

/** 13 yaş altı ve yaşı bilinmeyen oyuncularda gerçek para teklifleri gizlenir. */
export function canShowRealMoney(ageGroup) {
  return ageGroup === AGE_GROUPS.ADULT;
}

// --- Tırmanıcı Rütbeleri (toplam kata göre prestij + tek seferlik kristal ödülü) ---
export const CLIMBER_RANKS = [
  { id: "cirak",  name: "Çırak",         minFloors: 0,    reward: 0,   color: "#9db8cc", bg: "rgba(157,184,204,0.16)" },
  { id: "kasif",  name: "Kaşif",         minFloors: 100,  reward: 75,  color: "#7ef2ff", bg: "rgba(126,242,255,0.18)" },
  { id: "avci",   name: "Buzul Avcısı",  minFloors: 350,  reward: 125, color: "#7ef5b5", bg: "rgba(126,245,181,0.18)" },
  { id: "usta",   name: "Zirve Ustası",  minFloors: 800,  reward: 200, color: "#ffd166", bg: "rgba(255,209,102,0.20)" },
  { id: "efsane", name: "Kule Efsanesi", minFloors: 1800, reward: 350, color: "#d4b3ff", bg: "rgba(212,179,255,0.22)" },
];

/** Toplam çıkılan kata göre oyuncunun mevcut rütbesini döndürür. */
export function rankForFloors(totalFloors) {
  const n = Math.max(0, Math.floor(Number(totalFloors) || 0));
  let cur = CLIMBER_RANKS[0];
  for (const r of CLIMBER_RANKS) {
    if (n >= r.minFloors) cur = r;
  }
  return cur;
}

/** Bir sonraki rütbeyi döndürür (en üst rütbede null). */
export function nextRankForFloors(totalFloors) {
  const n = Math.max(0, Math.floor(Number(totalFloors) || 0));
  for (const r of CLIMBER_RANKS) {
    if (n < r.minFloors) return r;
  }
  return null;
}

/** Yaş grubuna göre günlük en fazla ödüllü reklam hakkı. */
export function dailyAdLimitFor(ageGroup) {
  return ageGroup === AGE_GROUPS.ADULT ? AD_LIMITS.dailyAdult : AD_LIMITS.dailyChild;
}
