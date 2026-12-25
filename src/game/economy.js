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

/** Yaş grubuna göre günlük en fazla ödüllü reklam hakkı. */
export function dailyAdLimitFor(ageGroup) {
  return ageGroup === AGE_GROUPS.ADULT ? AD_LIMITS.dailyAdult : AD_LIMITS.dailyChild;
}
