import {
  dailyRewardForStreak,
  dailyQuestsForDate,
  AGE_GROUPS,
  classifyAgeGroup,
  dailyAdLimitFor,
  AD_LIMITS,
  SHOP_PRICES,
  CLIMBER_RANKS,
  rankForFloors,
} from "../game/economy.js";
import { today, updateStreak, evaluate as evalAchievements } from "../game/achievements.js";
import { getCosmetic, SLOTS } from "../game/cosmetics.js";
import { newlyUnlocked } from "../game/characters.js";

/**
 * Kalıcı veri. localStorage her ortamda çalışmaz (gizli sekme, engellenmiş
 * site verisi), bu yüzden her okuma/yazma try/catch içinde ve bellek içi
 * bir yedeği var — depolama ölse bile oyun çalışmaya devam eder.
 */

const KEY = "buzkule.v1";
const MAX_CLAIMED_KEYS = 200; // ödenmiş ödül anahtarı geçmiş sınırı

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
  // Buz Kristali bakiyesi ve günlük ödül kaydı
  economy: {
    crystals: 0,         // mevcut bakiye (asla eksiye düşmez)
    lastDailyDate: null, // günlük giriş ödülünün en son verildiği YYYY-MM-DD tarihi
    claimedRewards: [],  // aynı ödülün iki kez verilmesini önleyen anahtarlar
  },
  // Mağaza ve kozmetik envanteri (Aşama 3)
  cosmetics: {
    owned: [], // sahip olunan kozmetik id'leri
    equipped: {
      accessory: null,
      trail: null,
      costume: null,
    },
    adProgress: {}, // { [itemId]: izlenenReklamSayisi }
  },
  // Yalnızca yaş grubu saklanır; doğum yılı kesinlikle kaydedilmez
  ageGroup: AGE_GROUPS.UNKNOWN,
  agePromptDone: false,
  // Günlük ödüllü reklam sayaçları (yerel tarihe göre her gün sıfırlanır)
  ads: {
    date: null,
    totalToday: 0,
    shopCrystalsToday: 0,
  },
  // Teklif ekranında bekleyen oyun sonucu (uygulama kapanırsa kaybolmasın)
  pendingRun: null,
  // Günün Kulesi (her gün sabit tohumlu günlük yarış kaydı)
  dailyTower: {
    date: null,
    bestFloor: 0,
    bestScore: 0,
    attempts: 0,
  },
  // Günlük 3 mini görev ilerleme ve ödül kaydı
  dailyQuests: {
    date: null,
    progress: {}, // { [questId]: sayi }
    claimed: [],  // bugün ödülü ödenmiş görev id'leri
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

/** Kayıttaki sayısal ve dizi alanlarını güvenli sınırlar içinde tutar. */
function normalizeCache() {
  const c = Math.floor(Number(cache.economy?.crystals) || 0);
  cache.economy.crystals = Math.max(0, c);
  if (!Array.isArray(cache.economy.claimedRewards)) {
    cache.economy.claimedRewards = [];
  }
  if (!Array.isArray(cache.purchases?.products)) {
    cache.purchases = { products: [], cosmetics: [] };
  }
  if (!Array.isArray(cache.purchases?.cosmetics)) {
    cache.purchases.cosmetics = [];
  }
  if (!cache.cosmetics || typeof cache.cosmetics !== "object") {
    cache.cosmetics = structuredClone(DEFAULTS.cosmetics);
  }
  if (!Array.isArray(cache.cosmetics.owned)) cache.cosmetics.owned = [];
  if (!cache.cosmetics.equipped || typeof cache.cosmetics.equipped !== "object") {
    cache.cosmetics.equipped = { accessory: null, trail: null, costume: null };
  }
  if (!cache.cosmetics.adProgress || typeof cache.cosmetics.adProgress !== "object") {
    cache.cosmetics.adProgress = {};
  }
  // Gerçek parayla alınan kozmetikler her zaman sahip olunanlar listesinde bulunsun
  for (const cid of cache.purchases.cosmetics) {
    if (!cache.cosmetics.owned.includes(cid)) cache.cosmetics.owned.push(cid);
  }
  // Yalnızca sahip olunan ve geçerli eşyalar takılı kalabilir
  for (const slot of Object.values(SLOTS)) {
    const id = cache.cosmetics.equipped[slot];
    if (id && (!cache.cosmetics.owned.includes(id) || !getCosmetic(id))) {
      cache.cosmetics.equipped[slot] = null;
    }
  }
  // Yaş grubu geçersizse güvenli varsayılana (unknown) düş
  if (!Object.values(AGE_GROUPS).includes(cache.ageGroup)) {
    cache.ageGroup = AGE_GROUPS.UNKNOWN;
  }
  cache.agePromptDone = Boolean(cache.agePromptDone);
  if (!cache.ads || typeof cache.ads !== "object") {
    cache.ads = { date: null, totalToday: 0, shopCrystalsToday: 0 };
  }
  cache.ads.totalToday = Math.max(0, Math.floor(Number(cache.ads.totalToday) || 0));
  cache.ads.shopCrystalsToday = Math.max(0, Math.floor(Number(cache.ads.shopCrystalsToday) || 0));
  if (!cache.dailyTower || typeof cache.dailyTower !== "object") {
    cache.dailyTower = { date: null, bestFloor: 0, bestScore: 0, attempts: 0 };
  }
  if (!cache.dailyQuests || typeof cache.dailyQuests !== "object") {
    cache.dailyQuests = { date: null, progress: {}, claimed: [] };
  }
  if (!cache.dailyQuests.progress || typeof cache.dailyQuests.progress !== "object") {
    cache.dailyQuests.progress = {};
  }
  if (!Array.isArray(cache.dailyQuests.claimed)) {
    cache.dailyQuests.claimed = [];
  }
}

export function load() {
  available = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) cache = merge(DEFAULTS, JSON.parse(raw));
    else cache = structuredClone(DEFAULTS);
    // v0 sürümünden taşıma: eski tekil rekor anahtarı
    const legacy = localStorage.getItem("buzkule.best");
    if (legacy && !cache.stats.bestFloor) {
      cache.stats.bestFloor = parseInt(legacy, 10) || 0;
      save();
    }
  } catch (e) {
    available = false;
  }
  normalizeCache();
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
export const economy = () => cache.economy;
export const crystals = () => Math.max(0, Math.floor(Number(cache.economy.crystals) || 0));
export const ageGroup = () => cache.ageGroup;
export const needsAgeGate = () => !cache.agePromptDone;

/**
 * Doğum yılını yalnızca yaş grubuna çevirip kaydeder.
 * Doğum yılının kendisi bellekte veya depolamada saklanmaz.
 */
export function submitBirthYear(birthYear, currentYear = new Date().getFullYear()) {
  const group = classifyAgeGroup(birthYear, currentYear);
  cache.ageGroup = group;
  cache.agePromptDone = true;
  save();
  return group;
}

/** Kullanıcı yılı belirtmek istemezse yaş grubu "unknown" olarak kaydedilir. */
export function skipAgeGate() {
  cache.ageGroup = AGE_GROUPS.UNKNOWN;
  cache.agePromptDone = true;
  save();
  return cache.ageGroup;
}

/** Bir ödül anahtarı daha önce ödenmiş mi? */
export function isRewardClaimed(rewardKey) {
  if (!rewardKey) return false;
  return cache.economy.claimedRewards.includes(rewardKey);
}

/**
 * Bakiyeye Buz Kristali ekler.
 * rewardKey verilirse aynı ödül ikinci kez kesinlikle ödenmez.
 */
export function addCrystals(amount, rewardKey = null) {
  const n = Math.floor(Number(amount) || 0);
  if (n <= 0) {
    return { granted: false, added: 0, balance: crystals() };
  }
  if (rewardKey && cache.economy.claimedRewards.includes(rewardKey)) {
    return { granted: false, added: 0, balance: crystals() };
  }

  cache.economy.crystals = crystals() + n;
  if (rewardKey) {
    cache.economy.claimedRewards.push(rewardKey);
    if (cache.economy.claimedRewards.length > MAX_CLAIMED_KEYS) {
      cache.economy.claimedRewards = cache.economy.claimedRewards.slice(-MAX_CLAIMED_KEYS);
    }
  }
  save();
  return { granted: true, added: n, balance: crystals() };
}

/**
 * Bakiyeden Buz Kristali harcar. Bakiye asla eksiye düşmez.
 */
export function spendCrystals(amount) {
  const cost = Math.floor(Number(amount) || 0);
  const current = crystals();
  if (cost <= 0) {
    return { ok: false, spent: 0, missing: 0, balance: current };
  }
  if (current < cost) {
    return { ok: false, spent: 0, missing: cost - current, balance: current };
  }
  cache.economy.crystals = Math.max(0, current - cost);
  save();
  return { ok: true, spent: cost, missing: 0, balance: crystals() };
}

/**
 * Günlük giriş ödülünü yerel tarihe göre günde en fazla bir kez verir.
 */
export function claimDailyLogin(now = today()) {
  const last = cache.economy.lastDailyDate;
  if (last === now || (last && now < last)) {
    return {
      claimed: false,
      amount: 0,
      streak: Math.max(1, cache.stats.streak || 1),
      dropped: false,
    };
  }

  const streakRes = updateStreak(cache.stats, now);
  const amount = dailyRewardForStreak(streakRes.streak);
  const grant = addCrystals(amount, "daily:" + now);
  cache.economy.lastDailyDate = now;
  save();

  return {
    claimed: grant.granted,
    amount: grant.added,
    streak: streakRes.streak,
    dropped: streakRes.dropped,
  };
}

/** Gerçek parayla alınan ürünü ve açtığı kozmetikleri kalıcı olarak kaydeder. */
export function recordRealMoneyPurchase(productId, cosmeticIds = []) {
  if (productId && !cache.purchases.products.includes(productId)) {
    cache.purchases.products.push(productId);
  }
  for (const id of cosmeticIds) {
    if (!cache.purchases.cosmetics.includes(id)) {
      cache.purchases.cosmetics.push(id);
    }
    if (!cache.cosmetics.owned.includes(id)) {
      cache.cosmetics.owned.push(id);
    }
  }
  save();
}

export const ownedCosmetics = () => cache.cosmetics.owned;
export const equippedCosmetics = () => cache.cosmetics.equipped;
export const adProgressMap = () => cache.cosmetics.adProgress;

export function hasCosmetic(id) {
  return cache.cosmetics.owned.includes(id);
}

export function hasProduct(productId) {
  return cache.purchases.products.includes(productId);
}

export function adProgressFor(id) {
  return Math.max(0, Math.floor(Number(cache.cosmetics.adProgress[id]) || 0));
}

/**
 * Bir kozmetiği Buz Kristali ile satın alır.
 * Yetersiz bakiyede kaç kristal eksik olduğunu döndürür, bakiyeyi eksiye düşürmez.
 */
export function buyCosmeticWithCrystals(id) {
  const item = getCosmetic(id);
  if (!item) return { ok: false, reason: "invalid", missing: 0, balance: crystals() };
  if (hasCosmetic(id)) return { ok: false, reason: "owned", missing: 0, balance: crystals() };
  if (!item.crystals || item.crystals <= 0) {
    return { ok: false, reason: "not-for-crystals", missing: 0, balance: crystals() };
  }

  const paid = spendCrystals(item.crystals);
  if (!paid.ok) {
    return { ok: false, reason: "insufficient", missing: paid.missing, balance: paid.balance };
  }

  cache.cosmetics.owned.push(id);
  // Alınan kozmetik hemen o slota takılır (oyuncu isterse ÇIKAR diyebilir)
  cache.cosmetics.equipped[item.slot] = id;
  save();
  return { ok: true, item, spent: paid.spent, balance: crystals() };
}

/**
 * Reklamla eşya açma ilerlemesini 1 artırır; hedef dolunca eşyayı açar.
 */
export function incrementCosmeticAdProgress(id) {
  const item = getCosmetic(id);
  if (!item || !item.ads || hasCosmetic(id)) {
    return { ok: false, progress: adProgressFor(id), required: item?.ads || 0, unlocked: false };
  }
  const next = Math.min(item.ads, adProgressFor(id) + 1);
  cache.cosmetics.adProgress[id] = next;
  let unlocked = false;
  if (next >= item.ads) {
    cache.cosmetics.owned.push(id);
    cache.cosmetics.equipped[item.slot] = id;
    unlocked = true;
  }
  save();
  return { ok: true, progress: next, required: item.ads, unlocked };
}

/** Sahip olunan bir kozmetiği kendi slotuna takar. */
export function equipCosmetic(id) {
  const item = getCosmetic(id);
  if (!item || !hasCosmetic(id)) return false;
  cache.cosmetics.equipped[item.slot] = id;
  save();
  return true;
}

/** Belirli bir slottaki kozmetiği çıkarır. */
export function unequipCosmetic(slot) {
  if (!(slot in cache.cosmetics.equipped)) return false;
  cache.cosmetics.equipped[slot] = null;
  save();
  return true;
}

/* ---------- günlük reklam limitleri (Aşama 5) ---------- */

function syncAdDate(now = today()) {
  if (cache.ads.date !== now) {
    cache.ads.date = now;
    cache.ads.totalToday = 0;
    cache.ads.shopCrystalsToday = 0;
    save();
  }
}

/** Bugünkü reklam kullanım ve kalan hak özetini döndürür. */
export function adStatus(now = today()) {
  syncAdDate(now);
  const dailyLimit = dailyAdLimitFor(cache.ageGroup);
  const totalToday = cache.ads.totalToday;
  const shopCrystalsToday = cache.ads.shopCrystalsToday;
  return {
    totalToday,
    dailyLimit,
    remainingToday: Math.max(0, dailyLimit - totalToday),
    shopCrystalsToday,
    shopCrystalLimit: AD_LIMITS.shopCrystalDaily,
    shopRemaining: Math.max(0, AD_LIMITS.shopCrystalDaily - shopCrystalsToday),
  };
}

/** Verilen reklam yeri için günlük limit müsait mi? */
export function canWatchAd(placement, now = today()) {
  const st = adStatus(now);
  if (st.totalToday >= st.dailyLimit) {
    return {
      ok: false,
      reason: "daily-limit",
      message: `Günlük reklam limitine ulaştın (${st.totalToday}/${st.dailyLimit}).`,
      status: st,
    };
  }
  if (placement === "shop-crystals" && st.shopCrystalsToday >= st.shopCrystalLimit) {
    return {
      ok: false,
      reason: "shop-limit",
      message: `Günlük kristal reklam hakkın doldu (${st.shopCrystalsToday}/${st.shopCrystalLimit}).`,
      status: st,
    };
  }
  return { ok: true, reason: "ok", message: "", status: st };
}

/** Başarıyla tamamlanan bir ödüllü reklamı günlük sayaca işler. */
export function recordAdWatched(placement, now = today()) {
  syncAdDate(now);
  cache.ads.totalToday += 1;
  if (placement === "shop-crystals") {
    cache.ads.shopCrystalsToday += 1;
  }
  save();
  return adStatus(now);
}

/* ---------- tek seferlik oyun sonucu kaydı (devam & kapanma güvenliği) ---------- */

export const pendingRun = () => cache.pendingRun;

/** Teklif ekranında beklerken oyun sonucunu geçici olarak güvenceye alır. */
export function setPendingRun(runResult) {
  cache.pendingRun = runResult ? structuredClone(runResult) : null;
  save();
}

/** Oyuncu devam etmeyi seçtiğinde geçici ölümü kaydetmeden temizler. */
export function clearPendingRun() {
  if (!cache.pendingRun) return;
  cache.pendingRun = null;
  save();
}

/**
 * Bir oyun sonucunu istatistik, skor, kristal ve başarımlara YALNIZCA BİR KEZ işler.
 * Teklif ekranında uygulama kapansa bile bir sonraki açılışta çağrılarak sonuç kurtarılır.
 */
export function finalizeRun(runOverride = null) {
  const run = runOverride || cache.pendingRun;
  if (!run) return { committed: false, lastRun: null, grant: null, unlocks: [] };

  const rewardKey = "run:" + (run.runId || `${run.floor}-${run.score}-${Date.now()}`);
  // Aynı oyun zaten işlendiyse ikinci kez asla sayma
  if (isRewardClaimed(rewardKey)) {
    cache.pendingRun = null;
    save();
    return { committed: false, lastRun: null, grant: null, unlocks: [] };
  }

  const before = structuredClone(cache.stats);
  const lastRun = recordRun(run);
  updateStreak(cache.stats);

  // Günün Kulesi modundaysa günlük rekoru da güncelle
  if (run.mode === "daily") {
    const dt = dailyTowerStatus(run.dailyDate || today());
    dt.attempts += 1;
    const newDailyRecord = run.floor > dt.bestFloor;
    if (newDailyRecord) dt.bestFloor = run.floor;
    if (run.score > dt.bestScore) dt.bestScore = run.score;
    lastRun.newDailyRecord = newDailyRecord;
  }

  // Kristali tek seferlik anahtarla ekle (0 kristal olsa bile anahtarı işaretle)
  let grant;
  if ((run.crystals || 0) > 0) {
    grant = addCrystals(run.crystals, rewardKey);
  } else {
    cache.economy.claimedRewards.push(rewardKey);
    if (cache.economy.claimedRewards.length > MAX_CLAIMED_KEYS) {
      cache.economy.claimedRewards = cache.economy.claimedRewards.slice(-MAX_CLAIMED_KEYS);
    }
    grant = { granted: true, added: 0, balance: crystals() };
  }

  const chars = newlyUnlocked(before, cache.stats);
  const fresh = evalAchievements(cache.stats, cache.achievements, run);
  if (fresh.length) grantAchievements(fresh.map((a) => a.id));

  // Günlük 3 mini görevi güncelle ve tamamlananların kristal ödülünü tekil olarak öde
  const questRes = updateDailyQuestsFromRun(run, run.dailyDate || today());
  if (questRes.questCrystals > 0) {
    grant = { ...grant, balance: crystals(), questCrystals: questRes.questCrystals };
  }

  // Yeni Tırmanıcı Rütbesine çıkıldıysa tek seferlik prestij kristal ödülünü öde
  const newRanks = [];
  let rankCrystals = 0;
  for (const r of CLIMBER_RANKS) {
    if (r.reward <= 0) continue;
    if (before.totalFloors < r.minFloors && cache.stats.totalFloors >= r.minFloors) {
      const rg = addCrystals(r.reward, "rank:" + r.id);
      if (rg.granted) {
        rankCrystals += rg.added;
        newRanks.push(r);
      }
    }
  }
  if (rankCrystals > 0) {
    grant = { ...grant, balance: crystals(), rankCrystals };
  }

  cache.pendingRun = null;
  save();

  return {
    committed: true,
    lastRun,
    grant,
    questCrystals: questRes.questCrystals,
    rankCrystals,
    newRanks,
    completedQuests: questRes.completed,
    unlocks: [
      ...chars.map((c) => c.name),
      ...fresh.map((a) => a.name),
      ...newRanks.map((r) => `Rütbe: ${r.name} (+${r.reward}◆)`),
      ...questRes.completed.map((q) => `${q.name} (+${q.reward}◆)`),
    ],
    run,
  };
}

/** Oyuncunun mevcut Tırmanıcı Rütbesini döndürür. */
export function currentRank() {
  return rankForFloors(cache.stats.totalFloors);
}

/**
 * Gerçek para (veya geliştirme testi) ile alınan ürünü kalıcı olarak teslim eder.
 */
export function grantRealMoneyProduct(productId) {
  if (productId === SHOP_PRICES.legendary.productId) {
    if (hasCosmetic("buz-sovalyesi")) {
      return { ok: false, reason: "owned", message: "Bu kostüme zaten sahipsin." };
    }
    recordRealMoneyPurchase(productId, ["buz-sovalyesi"]);
    cache.cosmetics.equipped.costume = "buz-sovalyesi";
    save();
    return {
      ok: true,
      productId,
      bonusCrystals: 0,
      message: "Buz Şövalyesi açıldı ve takıldı!",
    };
  }

  if (productId === SHOP_PRICES.starterPack.productId) {
    if (hasProduct(productId)) {
      return { ok: false, reason: "owned", message: "Başlangıç Paketi tek seferliktir." };
    }
    recordRealMoneyPurchase(productId, ["altin-kasif"]);
    cache.cosmetics.equipped.costume = "altin-kasif";
    const bonus = addCrystals(
      SHOP_PRICES.starterPack.bonusCrystals,
      "product:" + productId
    );
    save();
    return {
      ok: true,
      productId,
      bonusCrystals: bonus.added,
      message: `Başlangıç Paketi açıldı! Altın Kaşif + ${bonus.added} kristal`,
    };
  }

  return { ok: false, reason: "unknown", message: "Bilinmeyen ürün." };
}

/**
 * Mağazadan geri yüklenen kalıcı ürünlerin kozmetik haklarını envantere işler.
 * Bonus kristalleri ikinci kez vermez (idempotent).
 */
export function restoreRealMoneyPurchases(productIds = []) {
  const all = new Set([...cache.purchases.products, ...productIds]);
  const restoredCosmetics = [];

  if (all.has(SHOP_PRICES.legendary.productId)) {
    recordRealMoneyPurchase(SHOP_PRICES.legendary.productId, ["buz-sovalyesi"]);
    restoredCosmetics.push("buz-sovalyesi");
  }
  if (all.has(SHOP_PRICES.starterPack.productId)) {
    recordRealMoneyPurchase(SHOP_PRICES.starterPack.productId, ["altin-kasif"]);
    restoredCosmetics.push("altin-kasif");
  }

  save();
  return {
    restoredCount: restoredCosmetics.length,
    cosmetics: restoredCosmetics,
  };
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

/** Bugünün sabit tohumlu kule rekorunu döndürür (yeni günde sıfırlanır). */
export function dailyTowerStatus(now = today()) {
  if (cache.dailyTower.date !== now) {
    cache.dailyTower = { date: now, bestFloor: 0, bestScore: 0, attempts: 0 };
    save();
  }
  return cache.dailyTower;
}

/** Bugünün 3 mini görevini ilerleme ve tamamlanma durumuyla döndürür. */
export function dailyQuestList(now = today()) {
  if (cache.dailyQuests.date !== now) {
    cache.dailyQuests = { date: now, progress: {}, claimed: [] };
    save();
  }
  return dailyQuestsForDate(now).map((q) => {
    const value = Math.min(q.target, Math.max(0, Math.floor(cache.dailyQuests.progress[q.id] || 0)));
    const done = cache.dailyQuests.claimed.includes(q.id);
    return { ...q, value, done };
  });
}

/**
 * Biten bir oyunun metriklerini bugünün 3 görevine işler.
 * Yeni tamamlanan her görevin kristal ödülünü tekil anahtarla yalnızca bir kez verir.
 */
export function updateDailyQuestsFromRun(run, now = today()) {
  const list = dailyQuestList(now);
  const completed = [];
  let questCrystals = 0;

  const incMap = {
    dives: run.dives || 0,
    springs: run.springs || 0,
    pickups: (run.coinsCollected || 0) + (run.goldsCollected || 0),
    wallBounces: run.wallBounces || 0,
    combo10: (run.combo10 || 0) > 0 || (run.combo || 0) >= 10 ? 1 : 0,
    floor30: (run.floor || 0) >= 30 ? 1 : 0,
    dailyRuns: run.mode === "daily" ? 1 : 0,
    wallChains: run.wallChains || 0,
    totalFloors: run.floor || 0,
  };

  for (const q of list) {
    if (q.done) continue;
    const add = Math.max(0, Math.floor(incMap[q.metric] || 0));
    if (add <= 0) continue;
    const next = Math.min(q.target, q.value + add);
    cache.dailyQuests.progress[q.id] = next;
    if (next >= q.target) {
      const rewardKey = `quest:${now}:${q.id}`;
      const grant = addCrystals(q.reward, rewardKey);
      cache.dailyQuests.claimed.push(q.id);
      if (grant.granted) {
        questCrystals += grant.added;
        completed.push(q);
      }
    }
  }
  if (completed.length > 0 || Object.values(incMap).some((v) => v > 0)) {
    save();
  }
  return { completed, questCrystals };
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
  // Gerçek parayla alınanlar ve yaş grubu korunur, yalnızca oyun ilerlemesi sıfırlanır
  const preservedPurchases = structuredClone(cache.purchases);
  const preservedAgeGroup = cache.ageGroup;
  const preservedAgeDone = cache.agePromptDone;
  cache = structuredClone(DEFAULTS);
  cache.purchases = preservedPurchases;
  cache.ageGroup = preservedAgeGroup;
  cache.agePromptDone = preservedAgeDone;
  // Gerçek parayla alınan kozmetikler sıfırlamadan sonra da envanterde kalsın
  cache.cosmetics.owned = [...preservedPurchases.cosmetics];
  save();
}
