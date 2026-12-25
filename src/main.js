import { W, H, COMBO_TIERS } from "./game/config.js";
import { World, STATE } from "./game/world.js";
import { Renderer, drawTutorial } from "./render/renderer.js";
import { drawHUD } from "./render/hud.js";
import {
  drawMenu, drawPause, drawDead, drawSettings, drawScores,
  drawCharacters, drawAchievements,
} from "./ui/screens.js";
import { getCharacter, newlyUnlocked } from "./game/characters.js";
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

let screen = "menu"; // menu | game | settings | scores | characters | achievements
let regions = [];
let lastRun = null;
let diedAt = 0;
let audioReady = false;
let shareState = null;
let lastUnlocks = [];
let lastRunResult = null;
let confirmWipe = false;    // ayarlarda sıfırlama onayı açık mı
let settingsNotice = "";    // ayarlar ekranında kısa bilgi metni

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
  comboEnd(floors) {
    audio.sfxComboEnd(floors);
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
    lastRun = store.recordRun(result);
    lastRunResult = result;

    // Seri, istatistikler kaydedildikten sonra güncellenir
    updateStreak(store.stats());
    store.save();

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
  // Öğretici yalnızca ilk oyunda, bir kez
  world.start(!store.tutorialDone());
  screen = "game";
  lastRun = null;
  lastUnlocks = [];
  shareState = null;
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

function toMenu() {
  world.state = STATE.MENU;
  screen = "menu";
  audio.stopMusic();
  platform.releaseWakeLock();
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
  renderer.floors(world.tower, world.theme, world.camY);
  renderer.speedLines(world.speedLines, world.camY);
  renderer.particles(world.particles, world.camY, alpha);
  if (world.state !== STATE.DEAD) renderer.player(world.player, world.camY, alpha);
  renderer.dangerBand();
  renderer.popups(world.popups);

  regions = [];
  const st = store.stats();

  if (screen === "settings") {
    regions = drawSettings(c, { settings: store.settings(), confirmWipe, notice: settingsNotice });
  } else if (screen === "scores") {
    regions = drawScores(c, { scores: store.scores(), stats: st });
  } else if (screen === "characters") {
    regions = drawCharacters(c, { stats: st, selectedId: store.character() });
  } else if (screen === "achievements") {
    regions = drawAchievements(c, { unlockedIds: store.achievements(), stats: st });
  } else if (screen === "menu") {
    regions = drawMenu(c, { stats: st, isTouch });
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
