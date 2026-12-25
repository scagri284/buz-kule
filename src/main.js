import { W, H, COMBO_TIERS } from "./game/config.js";
import { World, STATE } from "./game/world.js";
import { Renderer, drawTutorial } from "./render/renderer.js";
import { drawHUD } from "./render/hud.js";
import {
  drawMenu, drawPause, drawDead, drawSettings, drawScores,
  drawCharacters, drawAchievements, drawShop, drawAgeGate,
} from "./ui/screens.js";
import { getCharacter, newlyUnlocked } from "./game/characters.js";
import { getCosmetic, SLOTS } from "./game/cosmetics.js";
import { canShowRealMoney } from "./game/economy.js";
import { evaluate as evalAchievements, updateStreak } from "./game/achievements.js";
import { buildCard, shareCard } from "./core/share.js";
import { createLoop } from "./core/loop.js";
import { input, consumeEdges, initKeyboard, initTouch, pollGamepad, isTouch } from "./core/input.js";
import * as store from "./core/storage.js";
import * as audio from "./core/audio.js";
import * as platform from "./core/platform.js";

/* ---------- kurulum ---------- */

store.load();
const canvas = document.getElementById("game");
const renderer = new Renderer(canvas);
const pad = document.getElementById("pad");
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
let shopConfirmItem = null;    // satın alma onayı bekleyen kozmetik
let shopNotice = "";           // mağaza ekranı durum mesajı
let ageInput = "";             // yaş ekranında geçici girilen rakamlar (kaydedilmez!)
let ageError = "";             // geçersiz yıl uyarısı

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

const world = new World({
  jump(power) {
    audio.sfxJump(power);
    platform.haptic.jump();
  },
  land(power) {
    audio.sfxLand(power);
    platform.haptic.land();
  },
  wall(power) {
    audio.sfxWall(power);
    platform.haptic.wall();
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

    const before = structuredClone(store.stats());
    const balanceBefore = store.crystals();
    lastRun = store.recordRun(result);
    lastRunResult = result;

    // Seri, istatistikler kaydedildikten sonra güncellenir
    updateStreak(store.stats());
    store.save();

    // Oyun kristali aynı runId için en fazla bir kez eklenir
    const grant = store.addCrystals(result.crystals || 0, "run:" + result.runId);
    lastRunCrystals = {
      floor: result.floorCrystals || 0,
      combo: result.comboCrystals || 0,
      pickup: result.pickupCrystals || 0,
      total: grant.added,
    };
    startCrystalCount(grant.balance, grant.added, balanceBefore);

    // Yeni açılanlar: karakterler + başarımlar
    const chars = newlyUnlocked(before, store.stats());
    const fresh = evalAchievements(store.stats(), store.achievements(), result);
    if (fresh.length) store.grantAchievements(fresh.map((a) => a.id));

    lastUnlocks = [...chars.map((c) => c.name), ...fresh.map((a) => a.name)];
    if (lastUnlocks.length) audio.sfxRecord();

    shareState = null;
    diedAt = performance.now();
    platform.releaseWakeLock();
  },
});
world.input = input;

/* ---------- eylemler ---------- */

function startGame() {
  unlockAudio();
  world.setCharacter(getCharacter(store.character()));
  world.setCosmetics(store.equippedCosmetics());
  // Öğretici yalnızca ilk oyunda, bir kez
  world.start(!store.tutorialDone());
  screen = "game";
  lastRun = null;
  lastUnlocks = [];
  lastRunCrystals = null;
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
  world.state = STATE.MENU;
  screen = "menu";
  confirmWipe = false;
  settingsNotice = "";
  shopConfirmItem = null;
  shopNotice = "";
  world.setCosmetics(store.equippedCosmetics());
  audio.stopMusic();
  platform.releaseWakeLock();
  checkDailyLogin();
}

function doAction(action) {
  audio.sfxUi();
  if (action === "play") return startGame();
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
    // Reklam servisi Aşama 5'te bağlanacak — burada bedava ilerleme verilmez
    shopNotice = "Ödüllü reklam akışı Aşama 5'te bağlanacak";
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
    // 13 yaş altı veya yaşı bilinmeyen oyuncularda gerçek para teklifleri kapalıdır
    if (!canShowRealMoney(store.ageGroup())) return;
    // Ödeme servisi Aşama 5'te bağlanacak — burada bedava ödül verilmez
    shopNotice = "Test ödeme akışı Aşama 5'te bağlanacak";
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
  if (screen === "menu") startGame();
  else if (world.state === STATE.DEAD && performance.now() - diedAt > 600) startGame();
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
    audio.suspend();
    audio.stopMusic();
  },
  () => {
    audio.resume();
    loop.resync();
  }
);

platform.setHaptics(store.settings().haptics);

/* ---------- döngü ---------- */

function update() {
  pollGamepad();
  tickCrystalAnim();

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
    startGame();
  } else if (world.state === STATE.DEAD && input.anyEdge && performance.now() - diedAt > 600) {
    startGame();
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
  // Kozmetik izi katlardan önce çizilir ki platformları görmeyi zorlaştırmasın
  renderer.trail(world.trail, world.cosmetics.trail, world.camY, alpha);
  renderer.floors(world.tower, world.theme, world.camY);
  renderer.speedLines(world.speedLines, world.camY);
  renderer.particles(world.particles, world.camY, alpha);
  if (world.state !== STATE.DEAD) renderer.player(world.player, world.camY, alpha, world.cosmetics);
  renderer.dangerBand();
  renderer.popups(world.popups);

  regions = [];
  const st = store.stats();

  if (screen === "age-gate") {
    regions = drawAgeGate(c, { inputYear: ageInput, error: ageError });
  } else if (screen === "settings") {
    regions = drawSettings(c, { settings: store.settings(), confirmWipe, notice: settingsNotice });
  } else if (screen === "scores") {
    regions = drawScores(c, { scores: store.scores(), stats: st });
  } else if (screen === "characters") {
    regions = drawCharacters(c, { stats: st, selectedId: store.character() });
  } else if (screen === "achievements") {
    regions = drawAchievements(c, { unlockedIds: store.achievements(), stats: st });
  } else if (screen === "shop") {
    regions = drawShop(c, {
      crystals: crystalAnim.shown,
      owned: store.ownedCosmetics(),
      equipped: store.equippedCosmetics(),
      adProgress: store.adProgressMap(),
      tab: shopTab,
      character: getCharacter(store.character()),
      confirmBuy: shopConfirmItem,
      notice: shopNotice,
      hideRealMoney: !canShowRealMoney(store.ageGroup()),
    });
  } else if (screen === "menu") {
    regions = drawMenu(c, {
      stats: st,
      isTouch,
      crystals: crystalAnim.shown,
      dailyBanner,
    });
  } else if (world.state === STATE.PAUSED) {
    regions = drawPause(c, { world });
  } else if (world.state === STATE.DEAD) {
    regions = drawDead(c, {
      world,
      stats: st,
      lastRun,
      isTouch,
      canRestart: performance.now() - diedAt > 600,
      shareState,
      unlocks: lastUnlocks,
      crystals: crystalAnim.shown,
      runCrystals: lastRunCrystals,
      earnedShown: crystalAnim.earnedShown,
    });
  } else {
    drawHUD(c, world, st.bestFloor, world.tutorial.hint);
    drawTutorial(c, world.tutorial.text(isTouch), world.tutorial.progress, world.tutorial.fade);
  }

  renderer.end();
  const inPlay = screen === "game" && world.state === STATE.PLAY;
  pad.style.visibility = inPlay ? "visible" : "hidden";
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
