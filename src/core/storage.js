/**
 * Kalıcı veri. localStorage her ortamda çalışmaz (gizli sekme, engellenmiş
 * site verisi), bu yüzden her okuma/yazma try/catch içinde ve bellek içi
 * bir yedeği var — depolama ölse bile oyun çalışmaya devam eder.
 */

const KEY = "buzkule.v1";

const DEFAULTS = {
  settings: {
    sound: true,
    music: true,
    haptics: true,
  },
  stats: {
    runs: 0,
    totalFloors: 0,
    totalJumps: 0,
    totalWallBounces: 0,
    bestFloor: 0,
    bestScore: 0,
    bestCombo: 0,
    deaths: 0,
    streak: 0,
    bestStreak: 0,
    lastPlayDate: null,
  },
  scores: [], // { floor, score, combo, at } — en iyi 10
  character: "harun",
  achievements: [], // kazanılan başarım id'leri
  tutorialDone: false,
  // Gerçek parayla satın alınan kalıcı haklar (ilerleme sıfırlanınca silinmez)
  purchases: {
    products: [],  // satın alınan ürün id'leri
    cosmetics: [], // gerçek parayla açılan kozmetik id'leri
  },
};

let cache = structuredClone(DEFAULTS);
let available = true;

function merge(base, patch) {
  const out = structuredClone(base);
  for (const k of Object.keys(patch || {})) {
    if (patch[k] && typeof patch[k] === "object" && !Array.isArray(patch[k])) {
      out[k] = merge(base[k] || {}, patch[k]);
    } else if (patch[k] !== undefined) {
      out[k] = patch[k];
    }
  }
  return out;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) cache = merge(DEFAULTS, JSON.parse(raw));
    // v0 sürümünden taşıma: eski tekil rekor anahtarı
    const legacy = localStorage.getItem("buzkule.best");
    if (legacy && !cache.stats.bestFloor) {
      cache.stats.bestFloor = parseInt(legacy, 10) || 0;
      save();
    }
  } catch (e) {
    available = false;
  }
  return cache;
}

export function save() {
  if (!available) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch (e) {
    available = false;
  }
}

export const data = () => cache;
export const settings = () => cache.settings;
export const stats = () => cache.stats;
export const scores = () => cache.scores;

export function setSetting(key, value) {
  cache.settings[key] = value;
  save();
}

export const character = () => cache.character;
export const achievements = () => cache.achievements;
export const purchases = () => cache.purchases;

/** Gerçek parayla alınan ürünü ve açtığı kozmetikleri kalıcı olarak kaydeder. */
export function recordRealMoneyPurchase(productId, cosmeticIds = []) {
  if (productId && !cache.purchases.products.includes(productId)) {
    cache.purchases.products.push(productId);
  }
  for (const id of cosmeticIds) {
    if (!cache.purchases.cosmetics.includes(id)) {
      cache.purchases.cosmetics.push(id);
    }
  }
  save();
}

export function setCharacter(id) {
  cache.character = id;
  save();
}

export function markTutorialDone() {
  cache.tutorialDone = true;
  save();
}
export const tutorialDone = () => cache.tutorialDone;

export function grantAchievements(ids) {
  for (const id of ids) if (!cache.achievements.includes(id)) cache.achievements.push(id);
  save();
}

/** Bir oyunun sonucunu kaydeder, yeni rekor olup olmadığını döndürür. */
export function recordRun({ floor, score, combo, jumps, wallBounces = 0 }) {
  const s = cache.stats;
  s.runs += 1;
  s.deaths += 1;
  s.totalFloors += floor;
  s.totalJumps += jumps;
  s.totalWallBounces += wallBounces;

  const newFloorRecord = floor > s.bestFloor;
  const newScoreRecord = score > s.bestScore;
  if (newFloorRecord) s.bestFloor = floor;
  if (newScoreRecord) s.bestScore = score;
  if (combo > s.bestCombo) s.bestCombo = combo;

  cache.scores.push({ floor, score, combo, at: Date.now() });
  cache.scores.sort((a, b) => b.score - a.score);
  cache.scores = cache.scores.slice(0, 10);

  save();
  return { newFloorRecord, newScoreRecord };
}

export function resetAll() {
  // Gerçek parayla alınanlar her zaman korunur, yalnızca oyun ilerlemesi sıfırlanır
  const preservedPurchases = structuredClone(cache.purchases);
  cache = structuredClone(DEFAULTS);
  cache.purchases = preservedPurchases;
  save();
}
