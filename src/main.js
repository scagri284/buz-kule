import { W, H, COMBO_TIERS } from "./game/config.js";
import { World, STATE } from "./game/world.js";
import { Renderer, drawTutorial } from "./render/renderer.js";
import { drawHUD } from "./render/hud.js";
import {
  drawMenu, drawPause, drawDead, drawSettings, drawScores,
  drawCharacters, drawAchievements, drawShop, drawAgeGate,
} from "./ui/screens.js";
import { getCharacter, newlyUnlocked } from "./game/characters.js";
import { getCosmetic, SLOTS, STARTER_PACK } from "./game/cosmetics.js";
import { canShowRealMoney, AD_REWARDS, SHOP_PRICES } from "./game/economy.js";
import { evaluate as evalAchievements } from "./game/achievements.js";
import { buildCard, shareCard } from "./core/share.js";
import { createLoop } from "./core/loop.js";
import { input, consumeEdges, initKeyboard, initTouch, pollGamepad, isTouch } from "./core/input.js";
import * as store from "./core/storage.js";
import * as audio from "./core/audio.js";
import * as platform from "./core/platform.js";
import * as ads from "./core/ads.js";
import * as purchases from "./core/purchases.js";

/* ---------- kurulum ---------- */

store.load();
const canvas = document.getElementById("game");
const renderer = new Renderer(canvas);
const pad = document.getElementById("pad");
const jumpBtn = document.getElementById("btn-jump");
const pauseBtn = document.getElementById("btn-pause");

if (isTouch) document.body.classList.add("touch");

let screen = "menu"; // age-gate | menu | game | settings | scores | characters | achievements | shop
let regions = [];
let lastRun = null;
let diedAt = 0;
let audioReady = false;
let shareState = null;
let lastUnlocks = [];
let lastRunResult = null;
let confirmWipe = false;    // ayarlarda sıfırlama onayı açık mı
let settingsNotice = "";    // ayarlar ekranında kısa bilgi metni
let dailyBanner = null;     // yeni gün açılışında gösterilen günlük ödül bilgisi
let lastRunCrystals = null; // son oyunda kazanılan kristal dökümü
let shopTab = SLOTS.ACCESSORY; // mağazada aktif sekme
let rewardsTab = "quests";     // ödüller ekranında aktif sekme (quests | achievements)
let shopConfirmItem = null;    // satın alma onayı bekleyen kozmetik
let shopNotice = "";           // mağaza ekranı durum mesajı
let ageInput = "";             // yaş ekranında geçici girilen rakamlar (kaydedilmez!)
let ageError = "";             // geçersiz yıl uyarısı
let doubledThisRun = false;    // bu oyunda 2x kristal reklamı izlendi mi (en fazla 1)
let deadFeedback = null;       // ölüm ekranı reklam/durum mesajı
let busyModal = false;         // test reklamı veya test ödemesi açıkken çift tıklamayı engelle

// Bakiye ve kazanılan kristal için sayarak artma animasyonu
const crystalAnim = {
  shown: store.crystals(),
  from: store.crystals(),
  target: store.crystals(),
  earnedShown: 0,
  earnedTarget: 0,
  elapsed: 0,
  duration: 0,
  lastSoundAt: 0,
};

function startCrystalCount(targetBalance, earned = 0, fromBalance = crystalAnim.shown) {
  const safeTarget = Math.max(0, Math.floor(targetBalance || 0));
  const safeFrom = Math.max(0, Math.floor(fromBalance || 0));
  if (safeTarget <= safeFrom) {
    crystalAnim.shown = safeTarget;
    crystalAnim.from = safeTarget;
    crystalAnim.target = safeTarget;
    crystalAnim.earnedShown = earned;
    crystalAnim.earnedTarget = earned;
    crystalAnim.duration = 0;
    return;
  }
  crystalAnim.from = safeFrom;
  crystalAnim.shown = safeFrom;
  crystalAnim.target = safeTarget;
  crystalAnim.earnedShown = 0;
  crystalAnim.earnedTarget = Math.max(0, earned);
  crystalAnim.elapsed = 0;
  crystalAnim.duration = Math.min(1.1, Math.max(0.35, (safeTarget - safeFrom) * 0.015));
}

function tickCrystalAnim() {
  if (crystalAnim.duration <= 0) return;
  crystalAnim.elapsed += 1 / 60;
  const t = Math.min(1, crystalAnim.elapsed / crystalAnim.duration);
  const eased = 1 - Math.pow(1 - t, 2);
  const next = Math.round(crystalAnim.from + (crystalAnim.target - crystalAnim.from) * eased);
  crystalAnim.earnedShown = Math.round(crystalAnim.earnedTarget * eased);

  if (next > crystalAnim.shown) {
    crystalAnim.shown = next;
    const now = performance.now();
    // Kısa kristal çınlamasını çok sık çalmayacak şekilde aralıkla ver
    if (now - crystalAnim.lastSoundAt >= 65) {
      audio.sfxCrystal(t);
      crystalAnim.lastSoundAt = now;
    }
  }

  if (t >= 1) {
    crystalAnim.shown = crystalAnim.target;
    crystalAnim.earnedShown = crystalAnim.earnedTarget;
    crystalAnim.duration = 0;
  }
}

function unlockAudio() {
  if (audioReady) return;
  audio.unlock();
  audio.setEnabled("sound", store.settings().sound);
  audio.setEnabled("music", store.settings().music);
  audioReady = true;
}

/* ---------- dünya ve olay bağlantıları ---------- */

/** Bekleyen bir oyun sonucu varsa istatistik/kristale YALNIZCA BİR KEZ işler. */
function ensureRunFinalized() {
  if (!store.pendingRun()) return null;
  const fin = store.finalizeRun();
  if (fin.committed) {
    lastRun = fin.lastRun;
    if (fin.unlocks.length) {
      lastUnlocks = fin.unlocks;
    }
  }
  return fin;
}

const world = new World({
  jump(power) {
    audio.sfxJump(power);
    platform.haptic.jump();
  },
  land(power, material) {
    audio.sfxLand(power, material);
    platform.haptic.land();
  },
  wall(power, chain) {
    audio.sfxWall(power, chain);
    platform.haptic.wall();
  },
  newRecord() {
    audio.sfxRecord();
    platform.haptic.combo(4);
  },
  comboTier(tier) {
    audio.sfxCombo(tier.index, COMBO_TIERS.length);
    platform.haptic.combo(tier.level);
  },
  comboEnd(floors, crystalReward) {
    audio.sfxComboEnd(floors);
    if (crystalReward > 0) audio.sfxCrystal(0.8);
  },
  pickup(type) {
    audio.sfxCoin(type === "gold");
    platform.haptic.land();
  },
  spring() {
    audio.sfxSpring();
    platform.haptic.jump();
  },
  floorBreak() {
    audio.sfxCrack();
    platform.haptic.wall();
  },
  dive() {
    audio.sfxDive();
    platform.haptic.land();
  },
  dash() {
    audio.sfxDash();
    platform.haptic.jump();
  },
  lantern() {
    audio.sfxLantern();
    platform.haptic.combo(2);
  },
  shield() {
    audio.sfxShield();
    platform.haptic.combo(1);
  },
  shieldSave() {
    audio.sfxShieldSave();
    platform.haptic.combo(4);
  },
  portal() {
    audio.sfxPortal();
    platform.haptic.jump();
  },
  milestone() {
    audio.sfxMilestone();
    platform.haptic.combo(3);
  },
  magnet() {
    audio.sfxMagnet();
    platform.haptic.combo(1);
  },
  falcon() {
    audio.sfxFalcon();
    platform.haptic.combo(2);
  },
  themeChange() {
    audio.sfxRecord();
  },
  tutorialDone() {
    store.markTutorialDone();
  },
  death(result) {
    audio.sfxDeath();
    platform.haptic.death();
    audio.stopMusic();

    lastRunResult = result;
    doubledThisRun = false;
    deadFeedback = null;
    shareState = null;

    const balanceBefore = store.crystals();

    if (!result.continued) {
      // Devam hakkı henüz kullanılmadı: sonucu geçici olarak sakla.
      // Uygulama kapanırsa kaybolmaz; devam edilirse ayrı oyun sayılmaz.
      store.setPendingRun(result);
      lastRun = {
        newFloorRecord: result.floor > store.stats().bestFloor,
        newScoreRecord: result.score > store.stats().bestScore,
      };
      // Olası yeni açılışları önizle (kesin kayıt finalizeRun'da yapılır)
      const simStats = structuredClone(store.stats());
      simStats.runs += 1;
      simStats.totalFloors += result.floor;
      simStats.bestFloor = Math.max(simStats.bestFloor, result.floor);
      simStats.bestCombo = Math.max(simStats.bestCombo, result.combo);
      const previewChars = newlyUnlocked(store.stats(), simStats);
      const previewAch = evalAchievements(simStats, store.achievements(), result);
      lastUnlocks = [...previewChars.map((c) => c.name), ...previewAch.map((a) => a.name)];

      lastRunCrystals = {
        floor: result.floorCrystals || 0,
        combo: result.comboCrystals || 0,
        pickup: result.pickupCrystals || 0,
        total: result.crystals || 0,
        doubled: false,
      };
      startCrystalCount(balanceBefore + (result.crystals || 0), result.crystals || 0, balanceBefore);
    } else {
      // Devam hakkı zaten kullanıldı: tek oyun sonucunu hemen kesinleştir
      const fin = store.finalizeRun(result);
      lastRun = fin.lastRun;
      lastUnlocks = fin.unlocks;
      if (lastUnlocks.length) audio.sfxRecord();
      lastRunCrystals = {
        floor: result.floorCrystals || 0,
        combo: result.comboCrystals || 0,
        pickup: result.pickupCrystals || 0,
        total: fin.grant?.added ?? 0,
        doubled: false,
      };
      startCrystalCount(fin.grant?.balance ?? store.crystals(), fin.grant?.added ?? 0, balanceBefore);
    }

    diedAt = performance.now();
    platform.releaseWakeLock();
  },
});
world.input = input;

/* ---------- eylemler ---------- */

function startGame(mode = "classic") {
  ensureRunFinalized();
  unlockAudio();
  world.setCharacter(getCharacter(store.character()));
  world.setCosmetics(store.equippedCosmetics());
  // Öğretici yalnızca klasik moddaki ilk oyunda, bir kez
  const recordFloor =
    mode === "daily" ? store.dailyTowerStatus().bestFloor : store.stats().bestFloor;
  world.start(mode === "classic" && !store.tutorialDone(), { mode, recordFloor });
  screen = "game";
  lastRun = null;
  lastUnlocks = [];
  lastRunCrystals = null;
  lastRunResult = null;
  doubledThisRun = false;
  deadFeedback = null;
  dailyBanner = null;
  shopConfirmItem = null;
  shopNotice = "";
  shareState = null;
  startCrystalCount(store.crystals(), 0, store.crystals());
  loop.resync();
  platform.requestWakeLock();
  if (store.settings().music) audio.startMusic(() => world.intensity);
}

async function doShare() {
  if (!lastRunResult) return;
  ensureRunFinalized();
  shareState = { ok: true, text: "Kart hazırlanıyor…" };
  try {
    const card = buildCard({
      floor: lastRunResult.floor,
      score: lastRunResult.score,
      combo: lastRunResult.combo,
      jumps: lastRunResult.jumps,
      character: world.character,
      theme: world.theme,
      streak: store.stats().streak ?? 0,
      cosmetics: store.equippedCosmetics(),
      mode: world.mode,
      dailyDate: world.dailyDate,
      rank: store.currentRank(),
    });
    const res = await shareCard(card, lastRunResult);
    const msg = {
      shared: { ok: true, text: "Paylaşıldı" },
      downloaded: { ok: true, text: "Kart indirildi" },
      opened: { ok: true, text: "Kart yeni sekmede açıldı" },
      cancelled: { ok: true, text: "" },
      failed: { ok: false, text: "Paylaşım bu cihazda desteklenmiyor" },
    };
    shareState = msg[res] || msg.failed;
  } catch (e) {
    shareState = { ok: false, text: "Kart oluşturulamadı" };
  }
}

function checkDailyLogin() {
  const before = store.crystals();
  const daily = store.claimDailyLogin();
  if (daily.claimed && daily.amount > 0) {
    dailyBanner = daily;
    startCrystalCount(store.crystals(), daily.amount, before);
  }
}

function toMenu() {
  ensureRunFinalized();
  world.state = STATE.MENU;
  screen = "menu";
  confirmWipe = false;
  settingsNotice = "";
  shopConfirmItem = null;
  shopNotice = "";
  deadFeedback = null;
  world.setCosmetics(store.equippedCosmetics());
  startCrystalCount(store.crystals(), 0, store.crystals());
  audio.stopMusic();
  platform.releaseWakeLock();
  checkDailyLogin();
}

/* ---------- ödüllü reklam ve test ödeme akışları (Aşama 5) ---------- */

async function handleAdContinue() {
  if (busyModal || world.state !== STATE.DEAD || world.continued) return;
  const check = store.canWatchAd("continue");
  if (!check.ok) {
    deadFeedback = { ok: false, text: check.message };
    return;
  }

  busyModal = true;
  audio.suspend();
  const res = await ads.showRewardedAd({
    placement: "continue",
    label: "Düştüğün yerden devam et",
    rewardText: "Geniş güvenli kat",
  });
  audio.resume();
  busyModal = false;

  if (!res.ok) {
    deadFeedback = { ok: false, text: res.message };
    return;
  }

  // Reklam tamamlandı: geçici ölümü kaydetmeden iptal et ve aynı oyundan devam et
  store.recordAdWatched("continue");
  store.clearPendingRun();
  if (world.continueFromDeath()) {
    lastRun = null;
    lastUnlocks = [];
    lastRunCrystals = null;
    deadFeedback = null;
    shareState = null;
    startCrystalCount(store.crystals(), 0, store.crystals());
    loop.resync();
    platform.requestWakeLock();
    if (store.settings().music) audio.startMusic(() => world.intensity);
  }
}

async function handleAdDoubleCrystals() {
  if (busyModal || doubledThisRun || !lastRunResult || (lastRunResult.crystals || 0) <= 0) return;
  const check = store.canWatchAd("double-crystals");
  if (!check.ok) {
    deadFeedback = { ok: false, text: check.message };
    return;
  }

  const bonusAmount = lastRunResult.crystals;
  busyModal = true;
  audio.suspend();
  const res = await ads.showRewardedAd({
    placement: "double-crystals",
    label: "Kristali 2x yap",
    rewardText: `+${bonusAmount} Buz Kristali`,
  });
  audio.resume();
  busyModal = false;

  if (!res.ok) {
    deadFeedback = { ok: false, text: res.message };
    return;
  }

  // Önce oyunun ana ödülünü kesinleştir, sonra tek seferlik 2x bonusunu ekle
  ensureRunFinalized();
  store.recordAdWatched("double-crystals");
  const before = store.crystals();
  const bonus = store.addCrystals(bonusAmount, "double:" + lastRunResult.runId);
  doubledThisRun = true;
  if (lastRunCrystals) {
    lastRunCrystals.total += bonus.added;
    lastRunCrystals.doubled = true;
  }
  startCrystalCount(bonus.balance, lastRunCrystals?.total ?? bonus.added, before);
  audio.sfxRecord();
  deadFeedback = { ok: true, text: `+${bonus.added} bonus kristal eklendi!` };
}

async function handleShopCosmeticAd(itemId) {
  if (busyModal) return;
  const item = getCosmetic(itemId);
  if (!item || !item.ads || store.hasCosmetic(item.id)) return;

  const check = store.canWatchAd("shop-cosmetic");
  if (!check.ok) {
    shopNotice = check.message;
    return;
  }

  const cur = store.adProgressFor(item.id);
  busyModal = true;
  audio.suspend();
  const res = await ads.showRewardedAd({
    placement: "shop-cosmetic",
    label: item.name,
    rewardText: `İlerleme ${cur + 1}/${item.ads}`,
  });
  audio.resume();
  busyModal = false;

  if (!res.ok) {
    shopNotice = res.message;
    return;
  }

  store.recordAdWatched("shop-cosmetic");
  const prog = store.incrementCosmeticAdProgress(item.id);
  if (prog.unlocked) {
    world.setCosmetics(store.equippedCosmetics());
    audio.sfxRecord();
    shopNotice = `${item.name} açıldı ve takıldı!`;
  } else {
    audio.sfxCrystal(0.7);
    shopNotice = `${item.name}: ${prog.progress}/${prog.required} reklam`;
  }
}

async function handleShopCrystalAd() {
  if (busyModal) return;
  const check = store.canWatchAd("shop-crystals");
  if (!check.ok) {
    shopNotice = check.message;
    return;
  }

  busyModal = true;
  audio.suspend();
  const res = await ads.showRewardedAd({
    placement: "shop-crystals",
    label: "Mağaza Kristal Ödülü",
    rewardText: `+${AD_REWARDS.shopCrystals} Buz Kristali`,
  });
  audio.resume();
  busyModal = false;

  if (!res.ok) {
    shopNotice = res.message;
    return;
  }

  const st = store.recordAdWatched("shop-crystals");
  const before = store.crystals();
  const grant = store.addCrystals(AD_REWARDS.shopCrystals);
  startCrystalCount(grant.balance, grant.added, before);
  shopNotice = `+${grant.added} kristal eklendi (${st.shopCrystalsToday}/${st.shopCrystalLimit})`;
}

async function handleRealMoneyPurchase(productId) {
  if (busyModal) return;
  // 13 yaş altı veya yaşı bilinmeyen oyuncularda gerçek para teklifleri kapalıdır
  if (!canShowRealMoney(store.ageGroup())) return;

  let meta = null;
  if (productId === SHOP_PRICES.legendary.productId) {
    if (store.hasCosmetic("buz-sovalyesi")) {
      shopNotice = "Buz Şövalyesi zaten sende var.";
      return;
    }
    meta = {
      productId,
      name: "Buz Şövalyesi",
      priceLabel: SHOP_PRICES.legendary.priceLabel,
      desc: "Efsanevi kristal zırh kostümü",
    };
  } else if (productId === SHOP_PRICES.starterPack.productId) {
    if (store.hasProduct(productId)) {
      shopNotice = "Başlangıç Paketi tek seferliktir.";
      return;
    }
    meta = {
      productId,
      name: STARTER_PACK.name,
      priceLabel: STARTER_PACK.priceLabel,
      desc: STARTER_PACK.desc,
    };
  }
  if (!meta) return;

  busyModal = true;
  audio.suspend();
  const res = await purchases.purchaseProduct(meta);
  audio.resume();
  busyModal = false;

  if (!res.ok) {
    shopNotice = res.message;
    return;
  }

  const before = store.crystals();
  const grant = store.grantRealMoneyProduct(productId);
  if (grant.ok) {
    world.setCosmetics(store.equippedCosmetics());
    if (grant.bonusCrystals > 0) {
      startCrystalCount(store.crystals(), grant.bonusCrystals, before);
    }
    audio.sfxRecord();
  }
  shopNotice = grant.message;
}

async function handleRestorePurchases() {
  if (busyModal || !canShowRealMoney(store.ageGroup())) return;
  busyModal = true;
  const res = await purchases.restorePurchases();
  busyModal = false;
  if (!res.ok) {
    settingsNotice = res.message;
    return;
  }
  const restored = store.restoreRealMoneyPurchases(res.products || []);
  world.setCosmetics(store.equippedCosmetics());
  settingsNotice =
    restored.restoredCount > 0
      ? `${restored.restoredCount} kalıcı kozmetik geri yüklendi.`
      : res.message;
}

function doAction(action) {
  audio.sfxUi();
  if (action === "play") return startGame(screen === "game" && world.mode === "daily" ? "daily" : "classic");
  if (action === "play-daily") return startGame("daily");
  if (action === "menu") return toMenu();
  if (action === "resume") {
    world.unpause();
    loop.resync();
    return;
  }
  if (action === "settings") {
    screen = "settings";
    confirmWipe = false;
    settingsNotice = "";
    return;
  }
  if (action === "scores") {
    screen = "scores";
    return;
  }
  if (action === "characters") {
    screen = "characters";
    return;
  }
  if (action === "achievements") {
    screen = "achievements";
    rewardsTab = "quests";
    return;
  }
  if (action.startsWith("rewards-tab:")) {
    rewardsTab = action.slice(12);
    return;
  }
  if (action === "shop") {
    screen = "shop";
    shopConfirmItem = null;
    shopNotice = "";
    return;
  }
  if (action.startsWith("shop-tab:")) {
    shopTab = action.slice(9);
    shopConfirmItem = null;
    shopNotice = "";
    return;
  }
  if (action.startsWith("shop-buy-ask:")) {
    const item = getCosmetic(action.slice(13));
    if (!item || store.hasCosmetic(item.id)) return;
    const missing = Math.max(0, item.crystals - store.crystals());
    if (missing > 0) {
      shopNotice = `${missing} kristal eksik`;
      return;
    }
    shopConfirmItem = item;
    shopNotice = "";
    return;
  }
  if (action === "shop-buy-cancel") {
    shopConfirmItem = null;
    return;
  }
  if (action === "shop-buy-confirm") {
    if (!shopConfirmItem) return;
    const res = store.buyCosmeticWithCrystals(shopConfirmItem.id);
    shopConfirmItem = null;
    if (res.ok) {
      startCrystalCount(res.balance, 0, res.balance);
      world.setCosmetics(store.equippedCosmetics());
      audio.sfxRecord();
      shopNotice = `${res.item.name} alındı ve takıldı`;
    } else if (res.reason === "insufficient") {
      shopNotice = `${res.missing} kristal eksik`;
    }
    return;
  }
  if (action.startsWith("shop-equip:")) {
    const id = action.slice(11);
    if (store.equipCosmetic(id)) {
      world.setCosmetics(store.equippedCosmetics());
      const item = getCosmetic(id);
      shopNotice = item ? `${item.name} takıldı` : "";
    }
    return;
  }
  if (action.startsWith("shop-unequip:")) {
    const slot = action.slice(13);
    store.unequipCosmetic(slot);
    world.setCosmetics(store.equippedCosmetics());
    shopNotice = "Eşya çıkarıldı";
    return;
  }
  if (action.startsWith("shop-ad:")) {
    handleShopCosmeticAd(action.slice(8));
    return;
  }
  if (action === "shop-free-crystals") {
    handleShopCrystalAd();
    return;
  }
  if (action === "ad-continue") {
    handleAdContinue();
    return;
  }
  if (action === "ad-double") {
    handleAdDoubleCrystals();
    return;
  }
  if (action.startsWith("age-digit:")) {
    if (ageInput.length < 4) {
      ageInput += action.slice(10);
      ageError = "";
    }
    return;
  }
  if (action === "age-back") {
    ageInput = ageInput.slice(0, -1);
    ageError = "";
    return;
  }
  if (action === "age-clear") {
    ageInput = "";
    ageError = "";
    return;
  }
  if (action === "age-confirm") {
    const year = parseInt(ageInput, 10);
    const maxYear = new Date().getFullYear();
    if (ageInput.length !== 4 || !Number.isFinite(year) || year < 1900 || year > maxYear) {
      ageError = `Geçerli bir yıl gir (1900 - ${maxYear})`;
      return;
    }
    // Doğum yılı yalnızca yaş grubuna çevrilir ve hemen bellekten temizlenir
    store.submitBirthYear(year, maxYear);
    ageInput = "";
    ageError = "";
    toMenu();
    return;
  }
  if (action === "age-skip") {
    store.skipAgeGate();
    ageInput = "";
    ageError = "";
    toMenu();
    return;
  }
  if (action.startsWith("shop-rm:")) {
    handleRealMoneyPurchase(action.slice(8));
    return;
  }
  if (action === "share") {
    doShare();
    return;
  }
  if (action.startsWith("pick:")) {
    const id = action.slice(5);
    store.setCharacter(id);
    world.setCharacter(getCharacter(id));
    return;
  }
  if (action === "restore-purchases") {
    handleRestorePurchases();
    return;
  }
  if (action === "wipe-ask") {
    confirmWipe = true;
    settingsNotice = "";
    return;
  }
  if (action === "wipe-cancel") {
    confirmWipe = false;
    return;
  }
  if (action === "wipe-confirm") {
    store.resetAll();
    confirmWipe = false;
    dailyBanner = null;
    startCrystalCount(store.crystals(), 0, store.crystals());
    world.setCharacter(getCharacter(store.character()));
    world.setCosmetics(store.equippedCosmetics());
    settingsNotice = "İlerleme sıfırlandı (gerçek para alımları korundu)";
    audio.setEnabled("sound", store.settings().sound);
    audio.setEnabled("music", store.settings().music);
    platform.setHaptics(store.settings().haptics);
    return;
  }
  if (action.startsWith("toggle:")) {
    const key = action.slice(7);
    const next = !store.settings()[key];
    store.setSetting(key, next);
    if (key === "sound" || key === "music") audio.setEnabled(key, next);
    if (key === "haptics") platform.setHaptics(next);
    if (key === "music") {
      if (next && world.state === STATE.PLAY) audio.startMusic(() => world.intensity);
      else audio.stopMusic();
    }
  }
}

/* ---------- işaretçi ---------- */

canvas.addEventListener("pointerdown", (e) => {
  if (busyModal) return;
  unlockAudio();
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W;
  const y = ((e.clientY - r.top) / r.height) * H;

  for (const reg of regions) {
    if (x >= reg.x && x <= reg.x + reg.w && y >= reg.y && y <= reg.y + reg.h) {
      doAction(reg.action);
      return;
    }
  }

  // butona denk gelmeyen dokunuş: menüde ve ölümde hızlı başlatma
  if (screen === "menu") startGame("classic");
  else if (world.state === STATE.DEAD && performance.now() - diedAt > 600) startGame(world.mode);
});

/* ---------- duraklatma butonu ---------- */

document.getElementById("btn-pause")?.addEventListener("click", () => {
  if (world.state === STATE.PLAY) {
    world.pause();
    audio.suspend();
  } else if (world.state === STATE.PAUSED) {
    world.unpause();
    audio.resume();
    loop.resync();
  }
});

/* ---------- girdi ---------- */

initKeyboard(unlockAudio);
initTouch(unlockAudio);

// Yaş grubu ekranında masaüstü klavyeden doğrudan rakam yazılabilsin
window.addEventListener("keydown", (e) => {
  if (screen !== "age-gate") return;
  if (e.key >= "0" && e.key <= "9") {
    doAction("age-digit:" + e.key);
  } else if (e.key === "Backspace") {
    e.preventDefault();
    doAction("age-back");
  } else if (e.key === "Enter" && ageInput.length === 4) {
    e.preventDefault();
    doAction("age-confirm");
  }
});

/* ---------- görünürlük: arkaya atılınca duraklat ---------- */

platform.onVisibilityChange(
  () => {
    if (world.state === STATE.PLAY) world.pause();
    // Teklif ekranında sekme veya uygulama kapanırsa oyun sonucu kaybolmasın
    if (world.state === STATE.DEAD && store.pendingRun()) {
      ensureRunFinalized();
    }
    audio.suspend();
    audio.stopMusic();
  },
  () => {
    audio.resume();
    loop.resync();
  }
);

window.addEventListener("beforeunload", () => {
  if (store.pendingRun()) ensureRunFinalized();
});

platform.setHaptics(store.settings().haptics);

/* ---------- döngü ---------- */

function update() {
  pollGamepad();
  tickCrystalAnim();
  if (busyModal) {
    consumeEdges();
    return;
  }

  if (input.pauseEdge) {
    if (world.state === STATE.PLAY) {
      world.pause();
      audio.suspend();
    } else if (world.state === STATE.PAUSED) {
      world.unpause();
      audio.resume();
    }
  }

  if (screen === "menu" && input.anyEdge) {
    startGame("classic");
  } else if (world.state === STATE.DEAD && input.anyEdge && performance.now() - diedAt > 600) {
    startGame(world.mode);
  } else if (screen === "game") {
    world.update();
  }

  consumeEdges();
}

function render(alpha) {
  const c = renderer.ctx;
  renderer.begin(world.shake);

  renderer.backdrop(world.theme, world.camY, world.intensity);
  renderer.walls(world.theme, world.camY);
  // Dikey rüzgâr sütunu, rekor çizgisi ve kozmetik izi katlardan önce çizilir (platformları kapatmaz)
  renderer.updrafts(world.tower, world.camY);
  if (screen === "game") {
    renderer.recordLine(world.recordFloor, world.recordBroken, world.camY, world.mode);
  }
  renderer.trail(world.trail, world.cosmetics.trail, world.camY, alpha);
  renderer.floors(world.tower, world.theme, world.camY);
  renderer.lanterns(world.tower, world.camY);
  renderer.shields(world.tower, world.camY);
  renderer.magnets(world.tower, world.camY);
  renderer.portals(world.tower, world.camY);
  renderer.falcon(world.falcon, world.camY);
  renderer.shockwaves(world.shockwaves, world.camY);
  renderer.speedLines(world.speedLines, world.camY);
  renderer.afterimages(world.afterimages, world.camY);
  renderer.particles(world.particles, world.camY, alpha);
  if (world.state !== STATE.DEAD) {
    renderer.player(world.player, world.camY, alpha, world.cosmetics, {
      tower: world.tower,
      comboActive: world.combo.active,
      hasShield: world.hasShield,
      magnetActive: (world.magnetTimer || 0) > 0,
      fever: world.fever,
      openingQuote: screen === "game" && world.state === STATE.PLAY ? world.openingQuote : null,
    });
  }
  renderer.dangerBand(world.scrollSpeed, world.stormPushTimer);
  renderer.feverAura(screen === "game" && world.state === STATE.PLAY && world.fever, world.combo.color);
  renderer.screenFlash(world.flash);
  renderer.popups(world.popups);

  regions = [];
  const st = store.stats();

  if (screen === "age-gate") {
    regions = drawAgeGate(c, { inputYear: ageInput, error: ageError });
  } else if (screen === "settings") {
    regions = drawSettings(c, {
      settings: store.settings(),
      confirmWipe,
      notice: settingsNotice,
      showRestore: canShowRealMoney(store.ageGroup()),
    });
  } else if (screen === "scores") {
    regions = drawScores(c, { scores: store.scores(), stats: st });
  } else if (screen === "characters") {
    regions = drawCharacters(c, { stats: st, selectedId: store.character() });
  } else if (screen === "achievements") {
    regions = drawAchievements(c, {
      unlockedIds: store.achievements(),
      stats: st,
      dailyQuests: store.dailyQuestList(),
      tab: rewardsTab,
      crystals: crystalAnim.shown,
    });
  } else if (screen === "shop") {
    regions = drawShop(c, {
      crystals: crystalAnim.shown,
      owned: store.ownedCosmetics(),
      equipped: store.equippedCosmetics(),
      adProgress: store.adProgressMap(),
      adInfo: store.adStatus(),
      tab: shopTab,
      character: getCharacter(store.character()),
      confirmBuy: shopConfirmItem,
      notice: shopNotice,
      hideRealMoney: !canShowRealMoney(store.ageGroup()),
    });
  } else if (screen === "menu") {
    const quests = store.dailyQuestList();
    const openQuests = quests.filter((q) => !q.done).length;
    regions = drawMenu(c, {
      stats: st,
      isTouch,
      crystals: crystalAnim.shown,
      dailyBanner,
      dailyTower: store.dailyTowerStatus(),
      openQuests,
      character: getCharacter(store.character()),
      cosmetics: store.equippedCosmetics(),
    });
  } else if (world.state === STATE.PAUSED) {
    regions = drawPause(c, { world });
  } else if (world.state === STATE.DEAD) {
    // Ölüm anında ~0.35 sn ağır çekim sahne göründükten sonra ölüm ekranı yumuşakça belirir
    const deadElapsed = performance.now() - diedAt;
    const deadFade = Math.max(0, Math.min(1, (deadElapsed - 220) / 260));
    const canContinue =
      !world.continued &&
      !doubledThisRun &&
      store.canWatchAd("continue").ok;
    const canDouble =
      !doubledThisRun &&
      (lastRunResult?.crystals || 0) > 0 &&
      store.canWatchAd("double-crystals").ok;
    if (deadFade > 0.02) {
      c.save();
      c.globalAlpha = deadFade;
      regions = drawDead(c, {
        world,
        stats: st,
        lastRun,
        isTouch,
        canRestart: deadElapsed > 600,
        shareState,
        unlocks: lastUnlocks,
        crystals: crystalAnim.shown,
        runCrystals: lastRunCrystals,
        earnedShown: crystalAnim.earnedShown,
        canContinue,
        canDouble,
        doubleAmount: lastRunResult?.crystals || 0,
        adFeedback: deadFeedback,
      });
      c.restore();
    }
  } else {
    drawHUD(c, world, st.bestFloor, world.tutorial.hint);
    drawTutorial(c, world.tutorial.text(isTouch), world.tutorial.progress, world.tutorial.fade);
  }

  renderer.end();
  const inPlay = screen === "game" && world.state === STATE.PLAY;
  pad.style.visibility = inPlay ? "visible" : "hidden";
  // Mobilde havadayken ZIPLA düğmesi yalnızca yatay atılım gerçekten aktifken buz mavisi parlar
  if (jumpBtn) {
    const dashGlow =
      inPlay &&
      !world.player.onGround &&
      world.player.dashReady &&
      world.player.jumpedThisAir &&
      world.player.vy <= 2.2;
    jumpBtn.classList.toggle("dash", dashGlow);
    jumpBtn.textContent = dashGlow ? "ATIL" : "ZIPLA";
  }
  // Duraklat düğmesi yalnızca oyun aktifken veya duraklatılmışken görünür
  if (pauseBtn) {
    const showPause = screen === "game" && (world.state === STATE.PLAY || world.state === STATE.PAUSED);
    pauseBtn.style.visibility = showPause ? "visible" : "hidden";
  }
}

const loop = createLoop({
  update,
  render,
  isPaused: () => false, // duraklatma durum makinesinde yönetiliyor
});

/* ---------- boyut ---------- */

let resizeTimer = 0;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => renderer.resize(), 80);
});
window.addEventListener("orientationchange", () => setTimeout(() => renderer.resize(), 200));

/* ---------- açılış ---------- */

function boot(saved) {
  if (saved?.bestFloor > store.stats().bestFloor) {
    store.stats().bestFloor = saved.bestFloor;
    store.save();
  }
  // Önceki oturum teklif ekranında kapandıysa bekleyen oyun sonucunu kurtar
  if (store.pendingRun()) {
    store.finalizeRun();
  }
  world.setCharacter(getCharacter(store.character()));
  world.setCosmetics(store.equippedCosmetics());
  crystalAnim.shown = store.crystals();
  crystalAnim.target = store.crystals();
  // İlk açılışta doğum yılı tarafsızca sorulur; menüye geçince günlük ödül işlenir
  if (store.needsAgeGate()) {
    screen = "age-gate";
  } else {
    checkDailyLogin();
  }
  renderer.resize();
  loop.start();
}

// Yayınlanan sayfa güncellenirken oyun durumunu koru
if (window.claude?.hot?.snapshot) {
  window.claude.hot.snapshot(() => ({ bestFloor: store.stats().bestFloor }));
}

const go = () => {
  if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
  else boot(window.claude?.hot?.data ?? {});
};

// Fontlar yüklenmeden çizersek ilk kare yanlış yazı tipiyle görünür
if (document.fonts?.ready) document.fonts.ready.then(go).catch(go);
else go();

/* ---------- çevrimdışı ---------- */

// Geliştirme sunucusunda (http://localhost) eski önbellek değişiklikleri gizlemesin;
// yayın ortamında çevrimdışı çalışma için service worker kaydolur.
const isLocalDev =
  (typeof import.meta !== "undefined" && import.meta.env?.DEV) ||
  (location.protocol === "http:" &&
    (location.hostname === "localhost" || location.hostname === "127.0.0.1"));

if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    if (isLocalDev) {
      navigator.serviceWorker.getRegistrations?.().then((regs) => {
        for (const r of regs) r.unregister();
      });
      caches?.keys?.().then((keys) => {
        for (const k of keys) caches.delete(k);
      });
    } else {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        /* dosya yoksa veya kapsam dışıysa oyun yine çalışır */
      });
    }
  });
}
