import { test } from "node:test";
import assert from "node:assert/strict";

import { Player } from "../src/game/player.js";
import { Tower, floorY, seedFromDate } from "../src/game/tower.js";
import { Combo } from "../src/game/combo.js";
import { World, STATE } from "../src/game/world.js";
import { getCharacter, isUnlocked, CHARACTERS } from "../src/game/characters.js";
import { updateStreak, evaluate } from "../src/game/achievements.js";
import {
  GAP, MAX_SPEED, W, WALL, GROUND_Y, JUMP_BUFFER_FRAMES, COYOTE_FRAMES,
  FLOOR_MAX_DX, JUMP_BASE, DROP_SPEED, SPECIAL_FLOORS, floorStyleFor,
} from "../src/game/config.js";
import {
  floorCrystals,
  comboCrystals,
  dailyRewardForStreak,
  pickupCrystals,
  classifyAgeGroup,
  canShowRealMoney,
  dailyAdLimitFor,
  AGE_GROUPS,
  SHOP_PRICES,
  CONTINUE_PAUSE_FRAMES,
  rankForFloors,
  nextRankForFloors,
} from "../src/game/economy.js";
import { COSMETICS, SLOTS, getCosmetic } from "../src/game/cosmetics.js";
import * as store from "../src/core/storage.js";
import * as ads from "../src/core/ads.js";
import * as purchases from "../src/core/purchases.js";

/**
 * Oyun mantığı tarayıcıdan bağımsız olduğu için doğrudan node ile
 * çalıştırılabiliyor. Bu ayrımın asıl kazancı burada görülüyor:
 * fiziği doğrulamak için canvas, DOM veya kullanıcı gerekmiyor.
 */

const noInput = { left: false, right: false, jump: false, jumpEdge: false };
const ev = () => ({ jumped: null, wallHit: null, landedOn: null, landPower: 0 });

function runFrames(player, tower, input, n) {
  for (let i = 0; i < n; i++) player.update(input, tower, ev());
}

/**
 * Oyuncuyu azami hıza sürer.
 *
 * Tek yönde basılı tutmak işe yaramaz: oyuncu duvara çarpıp geri döner ve
 * kendi girdisiyle çakışıp yavaşlar. Usta oyuncu duvarda yön değiştirir —
 * hız biriktirmenin gerçek yolu bu. Test de aynısını yapıyor.
 *
 * @returns {number} yerde ulaşılan en yüksek `power`
 */
function driveToTopSpeed(player, tower, frames = 400) {
  let dir = 1;
  let best = 0;
  for (let i = 0; i < frames; i++) {
    const e = ev();
    player.update({ ...noInput, right: dir > 0, left: dir < 0 }, tower, e);
    if (e.wallHit !== null) dir = -dir; // sekmeyle birlikte yönü çevir
    if (player.onGround) best = Math.max(best, player.power);
  }
  return best;
}

/** Azami hızdan zıplayıp elde edilen dikey hızı döndürür. */
function jumpAtTopSpeed(player, tower, frames = 400) {
  let dir = 1;
  for (let i = 0; i < frames; i++) {
    const e = ev();
    player.update({ ...noInput, right: dir > 0, left: dir < 0 }, tower, e);
    if (e.wallHit !== null) dir = -dir;
  }
  // hizalanana kadar bekle, sonra zıpla
  for (let i = 0; i < 60; i++) {
    const e = ev();
    const input = { ...noInput, right: dir > 0, left: dir < 0 };
    if (player.onGround && player.power > 0.95) {
      input.jumpEdge = true;
      player.update(input, tower, e);
      return Math.abs(player.vy);
    }
    player.update(input, tower, e);
    if (e.wallHit !== null) dir = -dir;
  }
  return Math.abs(player.vy);
}

/* ---------- çekirdek mekanik ---------- */

test("yatay hız zıplama yüksekliğine dönüşür", () => {
  const tower = new Tower();

  const slow = new Player();
  slow.setCharacter(null);
  const e1 = ev();
  slow.update({ ...noInput, jumpEdge: true }, tower, e1);
  const slowJump = Math.abs(slow.vy);

  const fast = new Player();
  fast.setCharacter(null);
  const fastJump = jumpAtTopSpeed(fast, tower);

  assert.ok(
    fastJump > slowJump * 1.4,
    `hızlı zıplama çok daha güçlü olmalı: ${fastJump.toFixed(2)} vs ${slowJump.toFixed(2)}`
  );
});

test("hız üst sınırı aşılmaz", () => {
  const tower = new Tower();
  const p = new Player();
  p.setCharacter(null);
  runFrames(p, tower, { ...noInput, right: true }, 600);
  assert.ok(Math.abs(p.vx) <= MAX_SPEED + 0.001, `vx=${p.vx}`);
});

test("duvardan sekme yön değiştirir ve hızı korur", () => {
  const tower = new Tower();
  const p = new Player();
  p.setCharacter(null);

  // sağ duvara kadar hızlan
  let bounced = false;
  let speedBefore = 0;
  for (let i = 0; i < 300; i++) {
    const before = p.vx;
    const e = ev();
    p.update({ ...noInput, right: true }, tower, e);
    if (e.wallHit !== null) {
      bounced = true;
      speedBefore = Math.abs(before);
      assert.ok(p.vx < 0, "sekme sonrası yön tersine dönmeli");
      assert.ok(
        Math.abs(p.vx) > speedBefore * 0.85,
        `hızın çoğu korunmalı: ${Math.abs(p.vx).toFixed(2)} / ${speedBefore.toFixed(2)}`
      );
      break;
    }
  }
  assert.ok(bounced, "duvara çarpmalıydı");
  assert.ok(p.wallBounces > 0, "sekme sayacı artmalı");
});

test("REGRESYON: her karakter yerde hız çubuğunu doldurabilir", () => {
  // Bu test şu hatayı yakalamak için var: `power` MAX_SPEED'e oranlanınca
  // yerdeki denge hızı tavanın çok altında kalıyor, çubuk hiç dolmuyor ve
  // "tam hızda zıpla" hedefleri ulaşılamaz oluyordu.
  const tower = new Tower();
  for (const ch of CHARACTERS) {
    const p = new Player();
    p.setCharacter(ch);
    const best = driveToTopSpeed(p, tower);

    assert.ok(
      best > 0.97,
      `${ch.id}: yerde ulaşılan en yüksek power ${best.toFixed(3)} — çubuk dolmuyor`
    );
  }
});

test("zıplama gücü yine ham hıza bağlı — hızlı karakter yükseğe çıkar", () => {
  const tower = new Tower();
  const heights = {};

  for (const id of ["harun", "zeynep", "demir"]) {
    const p = new Player();
    p.setCharacter(getCharacter(id));
    heights[id] = jumpAtTopSpeed(p, tower);
  }

  for (const [id, v] of Object.entries(heights)) {
    assert.ok(v > 10, `${id} zıplaması çok zayıf: ${v.toFixed(2)}`);
    assert.ok(v < 30, `${id} zıplaması aşırı: ${v.toFixed(2)}`);
  }
  // Demir'in zıplama çarpanı yavaşlığını telafi etmeli
  assert.ok(
    heights.demir > heights.harun * 0.85,
    `Demir dengesiz kalmış: ${heights.demir.toFixed(2)} vs ${heights.harun.toFixed(2)}`
  );
});

test("oyuncu duvarların dışına çıkamaz", () => {
  const tower = new Tower();
  const p = new Player();
  p.setCharacter(null);
  for (let i = 0; i < 400; i++) {
    p.update({ ...noInput, right: i % 40 < 20, left: i % 40 >= 20 }, tower, ev());
    assert.ok(p.x - p.w / 2 >= WALL - 0.01, `sol duvarı geçti: ${p.x}`);
    assert.ok(p.x + p.w / 2 <= W - WALL + 0.01, `sağ duvarı geçti: ${p.x}`);
  }
});

/* ---------- combo ---------- */

test("combo 2+ katta başlar, tek katta biter", () => {
  const c = new Combo();
  assert.equal(c.active, false);

  const r1 = c.land(3);
  assert.equal(c.floors, 3);
  assert.equal(c.active, true);
  assert.equal(r1?.type, "tier", "3 kat GOOD kademesini açmalı");

  c.land(4);
  assert.equal(c.floors, 7);

  const r2 = c.land(1);
  assert.equal(r2.type, "break");
});

test("combo bonusu kat sayısının karesiyle büyür", () => {
  const a = new Combo();
  a.land(5);
  const smallBonus = a.close();

  const b = new Combo();
  b.land(10);
  const bigBonus = b.close();

  assert.ok(bigBonus > smallBonus * 3, `${bigBonus} vs ${smallBonus}`);
});

test("combo süresi dolunca kapanır", () => {
  const c = new Combo();
  c.land(4);
  let bonus = 0;
  for (let i = 0; i < 200 && bonus === 0; i++) bonus = c.tick();
  assert.ok(bonus > 0, "pencere dolunca bonus verilmeli");
  assert.equal(c.floors, 0);
});

/* ---------- kule ---------- */

test("kule sonsuz üretir ama bellek sabit kalır", () => {
  const tower = new Tower();
  const start = tower.floors.length;

  let camY = 0;
  for (let i = 0; i < 500; i++) {
    camY -= GAP;
    tower.recycle(camY);
  }

  assert.ok(tower.floors.length < start * 3, `kat dizisi şişti: ${tower.floors.length}`);
  assert.ok(tower.floors.length > 5, "yeterli kat tutulmalı");
  const top = tower.floors[tower.floors.length - 1];
  assert.ok(top.n > 400, `yeni katlar üretilmeli, en üst: ${top.n}`);
});

test("katlar duvarların içinde kalır", () => {
  const tower = new Tower();
  let camY = 0;
  for (let i = 0; i < 300; i++) {
    camY -= GAP;
    tower.recycle(camY);
  }
  for (const f of tower.floors) {
    if (f.ground) continue;
    assert.ok(f.x >= WALL - 0.01, `kat sola taştı: ${f.x}`);
    assert.ok(f.x + f.w <= W - WALL + 0.01, `kat sağa taştı: ${f.x + f.w}`);
  }
});

/* ---------- karakterler ---------- */

test("karakter çarpanları fiziğe yansır", () => {
  const tower = new Tower();

  const fast = new Player();
  fast.setCharacter(getCharacter("zeynep"));
  const base = new Player();
  base.setCharacter(getCharacter("harun"));

  runFrames(fast, tower, { ...noInput, right: true }, 12);
  runFrames(base, tower, { ...noInput, right: true }, 12);

  assert.ok(fast.vx > base.vx, `Zeynep daha çabuk hızlanmalı: ${fast.vx} vs ${base.vx}`);
  assert.ok(fast.maxSpeed > base.maxSpeed, "Zeynep'in üst hızı daha yüksek");

  const heavy = new Player();
  heavy.setCharacter(getCharacter("demir"));
  assert.ok(heavy.mods.jump > base.mods.jump, "Demir daha yüksek zıplamalı");
});

test("sürtünme çarpanı 1'i geçemez", () => {
  for (const ch of CHARACTERS) {
    const p = new Player();
    p.setCharacter(ch);
    assert.ok(p.gndFriction < 1, `${ch.id} yer sürtünmesi: ${p.gndFriction}`);
    assert.ok(p.airFriction < 1, `${ch.id} hava sürtünmesi: ${p.airFriction}`);
  }
});

test("kilitler istatistiğe göre açılır", () => {
  const empty = { bestFloor: 0, bestCombo: 0, runs: 0 };
  const good = { bestFloor: 120, bestCombo: 25, runs: 40 };

  assert.equal(isUnlocked(getCharacter("harun"), empty), true, "başlangıç karakteri açık");
  assert.equal(isUnlocked(getCharacter("zeynep"), empty), false);
  assert.equal(isUnlocked(getCharacter("zeynep"), good), true);
  assert.equal(isUnlocked(getCharacter("kor"), good), true);
});

/* ---------- seri ---------- */

test("günlük seri ardışık günlerde artar, gün kaçırılırsa bir basamak düşer (en az 1)", () => {
  const s = { streak: 0, bestStreak: 0, lastPlayDate: null };

  updateStreak(s, "2026-05-01");
  assert.equal(s.streak, 1, "ilk giriş seriyi 1 yapar");

  const again = updateStreak(s, "2026-05-01");
  assert.equal(again.changed, false, "aynı gün tekrar seriyi artırmaz");
  assert.equal(s.streak, 1);

  updateStreak(s, "2026-05-02");
  updateStreak(s, "2026-05-03");
  updateStreak(s, "2026-05-04");
  assert.equal(s.streak, 4, "ardışık günler seriyi artırır");

  // 1 gün kaçırıldı (Mayıs 5 atlandı) → 4'ten 3'e düşmeli, 1'e sıfırlanmamalı
  const drop1 = updateStreak(s, "2026-05-06");
  assert.equal(s.streak, 3, "gün kaçırılınca seri yalnızca bir basamak düşmeli");
  assert.equal(drop1.dropped, true);
  assert.equal(s.bestStreak, 4, "en iyi seri korunmalı");

  // Çok gün kaçırıldı → yine yalnızca bir basamak düşer (3 → 2 → 1 → 1)
  updateStreak(s, "2026-06-01");
  assert.equal(s.streak, 2);
  updateStreak(s, "2026-07-01");
  assert.equal(s.streak, 1);
  updateStreak(s, "2026-08-01");
  assert.equal(s.streak, 1, "seri en az 1 olur");
});

/* ---------- başarımlar ---------- */

test("başarımlar yalnızca bir kez verilir", () => {
  const stats = { runs: 1, bestFloor: 30, bestCombo: 0, totalFloors: 30, bestStreak: 0 };
  const first = evaluate(stats, [], {});
  assert.ok(first.some((a) => a.id === "ilk-tirmanis"));
  assert.ok(first.some((a) => a.id === "yukseliyor"));

  const ids = first.map((a) => a.id);
  const second = evaluate(stats, ids, {});
  assert.equal(second.length, 0, "aynı başarım tekrar verilmemeli");
});

test("oyun içi başarımlar run verisine bakar", () => {
  const stats = { runs: 5, bestFloor: 10, bestCombo: 0, totalFloors: 40, bestStreak: 0 };
  const got = evaluate(stats, [], { wallBounces: 35, maxJumpPower: 1 });
  assert.ok(got.some((a) => a.id === "duvar-adami"));
  assert.ok(got.some((a) => a.id === "tam-gaz"));
});

/* ---------- dünya bütünleşmesi ---------- */

test("dünya bir oyunu baştan sona sürdürebilir", () => {
  let died = null;
  const world = new World({ death: (r) => (died = r) });
  world.input = { ...noInput };
  world.setCharacter(getCharacter("harun"));
  world.start(false);

  assert.equal(world.state, STATE.PLAY);

  // sağa koş, düzenli zıpla
  for (let i = 0; i < 2000 && world.state === STATE.PLAY; i++) {
    world.input.right = i % 60 < 30;
    world.input.left = i % 60 >= 30;
    world.input.jumpEdge = world.player.onGround && world.player.power > 0.7;
    world.update();
  }

  assert.ok(world.maxFloor > 0, `tırmanmalıydı, kat: ${world.maxFloor}`);
  assert.ok(world.score > 0, "puan kazanmalıydı");
  assert.ok(Number.isFinite(world.camY), "kamera sayısal kalmalı");
});

test("ekranın altına düşünce ölür ve sonuç raporlanır", () => {
  let died = null;
  const world = new World({ death: (r) => (died = r) });
  world.input = { ...noInput };
  world.start(false);

  // hiç zıplamadan bekle: ekran kayması yok, ölmemeli
  for (let i = 0; i < 300; i++) world.update();
  assert.equal(world.state, STATE.PLAY, "8. kattan önce ekran kaymaz");

  // zorla aşağı at
  world.player.y = world.camY + 5000;
  world.update();

  assert.equal(world.state, STATE.DEAD);
  assert.ok(died, "ölüm olayı yayılmalı");
  assert.equal(typeof died.floor, "number");
  assert.equal(typeof died.wallBounces, "number");
  assert.equal(typeof died.maxJumpPower, "number");
});

test("duraklatma fiziği dondurur", () => {
  const world = new World({});
  world.input = { ...noInput, right: true };
  world.start(false);

  for (let i = 0; i < 30; i++) world.update();
  world.pause();

  const x = world.player.x;
  const cam = world.camY;
  for (let i = 0; i < 60; i++) world.update();

  assert.equal(world.player.x, x, "duraklatılmışken hareket etmemeli");
  assert.equal(world.camY, cam, "kamera da donmalı");

  world.unpause();
  assert.equal(world.state, STATE.PLAY);
});

/* ---------- Aşama 1: oyun hissi ve denge ---------- */

test("zıplama toleransı: 6 kare önce basılan zıplama inince çalışır, 7 kare önce basılan çalışmaz", () => {
  const tower = new Tower();

  // 6 kare havada kalıp 6. kare sonunda yere değen düşüş kurulumu
  const makeFallingPlayer = () => {
    const p = new Player();
    p.setCharacter(null);
    p.onGround = false;
    p.vy = 2;
    return p;
  };

  // Tam olarak N kare sonra zemine inecek başlangıç y'si hesapla
  const yForFrames = (n) => {
    let vy = 2;
    let dy = 0;
    for (let i = 0; i < n; i++) {
      vy += 0.62;
      dy += vy;
    }
    return GROUND_Y - 15 - dy + 1; // n. karede zemini 1px geçip inmiş olur
  };

  // 6 kare önce basış (0. karede basılır, 6. karede iner, 7. karede zıplar)
  const pOk = makeFallingPlayer();
  pOk.y = yForFrames(JUMP_BUFFER_FRAMES + 1);
  let jumpedOk = false;
  for (let i = 0; i < JUMP_BUFFER_FRAMES + 3; i++) {
    const e = ev();
    pOk.update({ ...noInput, jumpEdge: i === 0 }, tower, e);
    if (e.jumped !== null) jumpedOk = true;
  }
  assert.equal(jumpedOk, true, "6 kare önceki zıplama inince çalışmalı");

  // 7 kare önce basış (süre dolmuş olmalı)
  const pLate = makeFallingPlayer();
  pLate.y = yForFrames(JUMP_BUFFER_FRAMES + 2);
  let jumpedLate = false;
  for (let i = 0; i < JUMP_BUFFER_FRAMES + 4; i++) {
    const e = ev();
    pLate.update({ ...noInput, jumpEdge: i === 0 }, tower, e);
    if (e.jumped !== null) jumpedLate = true;
  }
  assert.equal(jumpedLate, false, "7 kare önceki zıplama süresi dolduğu için çalışmamalı");
});

test("tek basış tek zıplama yapar", () => {
  const tower = new Tower();
  const p = new Player();
  p.setCharacter(null);

  // İlk karede zıpla, sonraki 80 kare boyunca tuş basılı kalsın ama yeni basış olmasın
  let jumps = 0;
  for (let i = 0; i < 80; i++) {
    const e = ev();
    p.update({ ...noInput, jump: true, jumpEdge: i === 0 }, tower, e);
    if (e.jumped !== null) jumps++;
  }
  assert.equal(jumps, 1, "tek basış yalnızca tek zıplama tetiklemeli");
});

test("landPower iniş hızına göre değişir", () => {
  const tower = new Tower();

  // Yavaş düşüş (1 karede zemine hafifçe iner)
  const soft = new Player();
  soft.setCharacter(null);
  soft.onGround = false;
  soft.y = GROUND_Y - soft.h / 2 - 1;
  soft.vy = 1;
  const eSoft = ev();
  soft.update(noInput, tower, eSoft);

  // Hızlı düşüş
  const hard = new Player();
  hard.setCharacter(null);
  hard.onGround = false;
  hard.y = GROUND_Y - hard.h / 2 - 8;
  hard.vy = 11;
  const eHard = ev();
  hard.update(noInput, tower, eHard);

  assert.ok(eSoft.landedOn && eHard.landedOn, "ikisi de zemine inmeli");
  assert.ok(eHard.landPower > eSoft.landPower + 0.4, `hızlı iniş daha güçlü olmalı: ${eHard.landPower} vs ${eSoft.landPower}`);
  assert.ok(eHard.landPower > 0.9, `yüksek düşüşte landPower yüksek olmalı: ${eHard.landPower}`);
});

test("Kor'un denge çarpanları güncel", () => {
  const kor = getCharacter("kor");
  assert.deepEqual(kor.mods, {
    accel: 1.1,
    maxSpeed: 1.12,
    jump: 1.12,
    gndFriction: 1.02,
    airFriction: 1.004,
  });
});

test("ilerlemeyi sıfırlama gerçek parayla alınanları silmez", () => {
  store.resetAll();
  store.recordRun({ floor: 42, score: 1200, combo: 8, jumps: 20, wallBounces: 5 });
  store.recordRealMoneyPurchase("baslangic-paketi", ["altin-kasif"]);

  store.resetAll();

  assert.equal(store.stats().bestFloor, 0, "rekor sıfırlanmalı");
  assert.equal(store.scores().length, 0, "skorlar sıfırlanmalı");
  assert.deepEqual(store.purchases().products, ["baslangic-paketi"], "gerçek parayla alınan ürün korunmalı");
  assert.deepEqual(store.purchases().cosmetics, ["altin-kasif"], "gerçek parayla açılan kozmetik korunmalı");
});

/* ---------- Aşama 2: Buz Kristali ekonomisi ---------- */

test("kat ve combo kristal hesapları yalnızca en yüksek kademeyi öder", () => {
  assert.equal(floorCrystals(0), 0);
  assert.equal(floorCrystals(27), 27);
  assert.equal(floorCrystals(-5), 0);

  assert.equal(comboCrystals(9), 0);
  assert.equal(comboCrystals(10), 5);
  assert.equal(comboCrystals(19), 5);
  assert.equal(comboCrystals(20), 15);
  assert.equal(comboCrystals(29), 15);
  assert.equal(comboCrystals(30), 30);
  assert.equal(comboCrystals(39), 30);
  assert.equal(comboCrystals(40), 50);
  assert.equal(comboCrystals(75), 50);
});

test("günlük giriş ödülleri seri gününe göre artar, 7. günden sonra 150 kalır", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7, 8, 20].map(dailyRewardForStreak),
    [50, 60, 75, 90, 110, 130, 150, 150, 150]
  );
});

test("kristal bakiyesi eksiye düşmez ve aynı ödül iki kez verilmez", () => {
  store.resetAll();
  assert.equal(store.crystals(), 0);

  const first = store.addCrystals(100, "run:test-1");
  assert.equal(first.granted, true);
  assert.equal(store.crystals(), 100);

  const dup = store.addCrystals(100, "run:test-1");
  assert.equal(dup.granted, false, "aynı anahtarlı ödül tekrar verilmemeli");
  assert.equal(store.crystals(), 100);

  const over = store.spendCrystals(150);
  assert.equal(over.ok, false);
  assert.equal(over.missing, 50);
  assert.equal(store.crystals(), 100, "yetersiz bakiyede bakiye değişmemeli ve eksiye düşmemeli");

  const ok = store.spendCrystals(40);
  assert.equal(ok.ok, true);
  assert.equal(store.crystals(), 60);
});

test("günlük giriş ödülü aynı gün iki kez verilmez ve seri düşüşünü uygular", () => {
  store.resetAll();

  const d1 = store.claimDailyLogin("2026-06-01");
  assert.equal(d1.claimed, true);
  assert.equal(d1.streak, 1);
  assert.equal(d1.amount, 50);

  const d1Again = store.claimDailyLogin("2026-06-01");
  assert.equal(d1Again.claimed, false);
  assert.equal(store.crystals(), 50);

  const d2 = store.claimDailyLogin("2026-06-02");
  assert.equal(d2.claimed, true);
  assert.equal(d2.streak, 2);
  assert.equal(d2.amount, 60);

  const d3 = store.claimDailyLogin("2026-06-03");
  assert.equal(d3.streak, 3);
  assert.equal(d3.amount, 75);

  // 2 gün kaçırıldı: seri 3 → 2'ye düşer ve 2. gün ödülü (60) verilir
  const d6 = store.claimDailyLogin("2026-06-06");
  assert.equal(d6.claimed, true);
  assert.equal(d6.streak, 2);
  assert.equal(d6.amount, 60);
  assert.equal(store.crystals(), 50 + 60 + 75 + 60);
});

test("dünya ölümde kat ve biten combo kristallerini raporlar", () => {
  let deathResult = null;
  const world = new World({ death: (r) => (deathResult = r) });
  world.input = { ...noInput };
  world.start(false);

  world.maxFloor = 18;
  world.combo.land(12); // 12 katlık combo → bitince +5 kristal
  world.player.y = world.camY + 5000;
  world.update();

  assert.ok(deathResult);
  assert.equal(deathResult.floorCrystals, 18);
  assert.equal(deathResult.comboCrystals, 5);
  assert.equal(deathResult.crystals, 23);
});

/* ---------- Aşama 3: Mağaza ve 8 kozmetik ---------- */

test("mağazada 8 kozmetik + Altın Kaşif paketi doğru fiyatlarla tanımlı", () => {
  const common = COSMETICS.filter((c) => c.rarity === "common");
  const rare = COSMETICS.filter((c) => c.rarity === "rare");
  const legendary = COSMETICS.filter((c) => c.rarity === "legendary");
  const starter = COSMETICS.filter((c) => c.starterOnly);

  assert.equal(common.length, 4);
  assert.equal(rare.length, 3);
  assert.equal(legendary.length, 1);
  assert.equal(starter.length, 1);

  for (const c of common) {
    assert.equal(c.crystals, SHOP_PRICES.common.crystals);
    assert.equal(c.ads, SHOP_PRICES.common.ads);
  }
  for (const r of rare) {
    assert.equal(r.crystals, SHOP_PRICES.rare.crystals);
    assert.equal(r.ads, SHOP_PRICES.rare.ads);
  }
  assert.equal(legendary[0].crystals, SHOP_PRICES.legendary.crystals);
  assert.equal(starter[0].id, "altin-kasif");
});

test("kristal ile satın alma, yetersiz bakiye ve tekrar alım koruması", () => {
  store.resetAll();
  store.addCrystals(300, "test:seed-1");

  // 500 kristallik eşya için 200 eksik dönmeli, bakiye değişmemeli
  const fail = store.buyCosmeticWithCrystals("kirmizi-atki");
  assert.equal(fail.ok, false);
  assert.equal(fail.reason, "insufficient");
  assert.equal(fail.missing, 200);
  assert.equal(store.crystals(), 300);
  assert.equal(store.hasCosmetic("kirmizi-atki"), false);

  // 200 daha ekle → satın alım başarılı olur ve otomatik takılır
  store.addCrystals(200, "test:seed-2");
  const ok = store.buyCosmeticWithCrystals("kirmizi-atki");
  assert.equal(ok.ok, true);
  assert.equal(store.crystals(), 0);
  assert.equal(store.hasCosmetic("kirmizi-atki"), true);
  assert.equal(store.equippedCosmetics().accessory, "kirmizi-atki");

  // Aynı eşyayı ikinci kez almaya çalışınca reddedilmeli
  store.addCrystals(500, "test:seed-3");
  const dup = store.buyCosmeticWithCrystals("kirmizi-atki");
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, "owned");
  assert.equal(store.crystals(), 500);
});

test("her türden bir eşya aynı anda takılır ve fizik değişmez", () => {
  store.resetAll();
  store.addCrystals(6000, "test:rich");

  store.buyCosmeticWithCrystals("penguen-sapkasi");
  store.buyCosmeticWithCrystals("yildiz-izi");
  store.buyCosmeticWithCrystals("buz-sovalyesi");

  assert.deepEqual(store.equippedCosmetics(), {
    accessory: "penguen-sapkasi",
    trail: "yildiz-izi",
    costume: "buz-sovalyesi",
  });

  store.unequipCosmetic(SLOTS.TRAIL);
  assert.equal(store.equippedCosmetics().trail, null);
  assert.equal(store.equipCosmetic("yildiz-izi"), true);
  assert.equal(store.equippedCosmetics().trail, "yildiz-izi");

  // Kozmetik takmak oyuncunun fiziğini değiştirmez
  const w1 = new World({});
  w1.input = { ...noInput, right: true };
  w1.setCharacter(getCharacter("harun"));
  w1.setCosmetics({ accessory: null, trail: null, costume: null });
  w1.start(false);

  const w2 = new World({});
  w2.input = { ...noInput, right: true };
  w2.setCharacter(getCharacter("harun"));
  w2.setCosmetics(store.equippedCosmetics());
  w2.start(false);

  for (let i = 0; i < 20; i++) {
    w1.update();
    w2.update();
  }
  assert.equal(w1.player.x, w2.player.x, "kozmetik yatay hareketi değiştirmemeli");
  assert.equal(w1.player.vx, w2.player.vx, "kozmetik hızı değiştirmemeli");

  // İz parçacığı yalnızca iz takılıyken üretilir
  let trailCount = 0;
  w2.trail.forEach(() => trailCount++);
  assert.ok(trailCount > 0, "iz takılıyken hareket izi parçacığı üretilmeli");
});

test("reklam ilerlemesi hedefe ulaşınca kozmetiği açar", () => {
  store.resetAll();
  const s1 = store.incrementCosmeticAdProgress("kar-gozlugu");
  assert.equal(s1.progress, 1);
  assert.equal(s1.required, 2);
  assert.equal(s1.unlocked, false);
  assert.equal(store.hasCosmetic("kar-gozlugu"), false);

  const s2 = store.incrementCosmeticAdProgress("kar-gozlugu");
  assert.equal(s2.progress, 2);
  assert.equal(s2.unlocked, true);
  assert.equal(store.hasCosmetic("kar-gozlugu"), true);
});

test("sıfırlama sonrası gerçek parayla alınan kostüm envanterde kalır", () => {
  store.resetAll();
  store.recordRealMoneyPurchase("baslangic_paketi", ["altin-kasif"]);
  assert.equal(store.hasCosmetic("altin-kasif"), true);

  store.resetAll();
  assert.equal(store.hasCosmetic("altin-kasif"), true, "gerçek parayla alınan kostüm silinmemeli");
  assert.equal(getCosmetic("altin-kasif")?.slot, SLOTS.COSTUME);
});

/* ---------- Aşama 4: Yaş grubu ve blok coin/altınları ---------- */

test("yaş grubu sınıflandırması ve gerçek para görünürlük kuralı", () => {
  assert.equal(classifyAgeGroup(2016, 2026), AGE_GROUPS.CHILD);
  assert.equal(classifyAgeGroup(2014, 2026), AGE_GROUPS.CHILD);
  assert.equal(classifyAgeGroup(2013, 2026), AGE_GROUPS.ADULT);
  assert.equal(classifyAgeGroup(1995, 2026), AGE_GROUPS.ADULT);
  assert.equal(classifyAgeGroup(null, 2026), AGE_GROUPS.UNKNOWN);
  assert.equal(classifyAgeGroup(2099, 2026), AGE_GROUPS.UNKNOWN);

  assert.equal(canShowRealMoney(AGE_GROUPS.CHILD), false);
  assert.equal(canShowRealMoney(AGE_GROUPS.UNKNOWN), false);
  assert.equal(canShowRealMoney(AGE_GROUPS.ADULT), true);

  assert.equal(dailyAdLimitFor(AGE_GROUPS.CHILD), 5);
  assert.equal(dailyAdLimitFor(AGE_GROUPS.UNKNOWN), 5);
  assert.equal(dailyAdLimitFor(AGE_GROUPS.ADULT), 12);
});

test("yalnızca yaş grubu saklanır, doğum yılı kayıtta bulunmaz", () => {
  const group = store.submitBirthYear(2016, 2026);
  assert.equal(group, AGE_GROUPS.CHILD);
  assert.equal(store.ageGroup(), AGE_GROUPS.CHILD);
  assert.equal(store.needsAgeGate(), false);

  const serialized = JSON.stringify(store.data());
  assert.equal(serialized.includes("2016"), false, "doğum yılı kayıtta saklanmamalı");

  store.skipAgeGate();
  assert.equal(store.ageGroup(), AGE_GROUPS.UNKNOWN);
  assert.equal(canShowRealMoney(store.ageGroup()), false);
});

test("bloklardaki altın ve coinler bir kez toplanır ve kristale eklenir", () => {
  let deathResult = null;
  const world = new World({ death: (r) => (deathResult = r) });
  world.input = { ...noInput };
  world.start(false);

  // Test için 1. kata belirgin bir altın, 2. kata bir coin yerleştir
  const f1 = world.tower.floors[1];
  const f2 = world.tower.floors[2];
  f1.pickup = { type: "gold", x: f1.x + f1.w / 2, y: f1.y - 16, r: 9, collected: false, phase: 0 };
  f2.pickup = { type: "coin", x: f2.x + f2.w / 2, y: f2.y - 15, r: 7.5, collected: false, phase: 0 };

  // Oyuncuyu altının üstüne getir (iki kez güncellense bile yalnızca 1 kez toplanmalı)
  world.player.x = f1.pickup.x;
  world.player.y = f1.pickup.y;
  world.update();
  world.update();
  assert.equal(world.goldsCollected, 1);
  assert.equal(world.pickupCrystals, pickupCrystals("gold"));

  // Oyuncuyu coin'in üstüne getir
  world.player.x = f2.pickup.x;
  world.player.y = f2.pickup.y;
  world.update();
  assert.equal(world.coinsCollected, 1);
  assert.equal(world.pickupCrystals, pickupCrystals("gold") + pickupCrystals("coin"));

  // Ölünce kat + toplanan altın/coin toplam kristale yansımalı
  world.maxFloor = 10;
  world.player.y = world.camY + 5000;
  world.update();
  assert.equal(deathResult.pickupCrystals, 7);
  assert.equal(deathResult.crystals, 17);
});

/* ---------- Aşama 5: Ödüllü reklam limitleri, devam etme ve eski kayıt taşıma ---------- */

test("günlük reklam limitleri yaş grubuna ve mağaza limitine uyar", () => {
  store.resetAll();
  // Çocuk yaş grubu: günlük en fazla 5 reklam, mağaza +60 kristal günde en fazla 3
  store.submitBirthYear(2016, 2026);
  const d = "2026-07-01";

  for (let i = 0; i < 3; i++) {
    assert.equal(store.canWatchAd("shop-crystals", d).ok, true);
    store.recordAdWatched("shop-crystals", d);
  }
  // 4. mağaza kristal reklamı engellenmeli (3/3 doldu)
  assert.equal(store.canWatchAd("shop-crystals", d).ok, false);
  // Ama genel günlük limit (5) için 2 hak daha var
  assert.equal(store.canWatchAd("continue", d).ok, true);
  store.recordAdWatched("continue", d);
  store.recordAdWatched("shop-cosmetic", d);
  // 5/5 doldu → artık hiçbir reklam izlenemez
  assert.equal(store.canWatchAd("continue", d).ok, false);

  // Yeni gün gelince sayaçlar sıfırlanır
  assert.equal(store.canWatchAd("shop-crystals", "2026-07-02").ok, true);

  // Yetişkin yaş grubunda günlük limit 12
  store.submitBirthYear(1995, 2026);
  assert.equal(store.adStatus("2026-07-02").dailyLimit, 12);
});

test("devam edince geniş güvenli katta başlar, combo sıfırlanır ve ekran 2 saniye kaymaz", () => {
  let deathInfo = null;
  const world = new World({ death: (r) => (deathInfo = r) });
  world.input = { ...noInput };
  world.start(false);

  world.maxFloor = 25;
  world.combo.land(10); // aktif combo 10, en iyi 10
  world.player.y = world.camY + 5000;
  world.update();
  assert.equal(world.state, STATE.DEAD);
  assert.equal(deathInfo.continued, false);

  // 1. devam başarılı
  const ok = world.continueFromDeath();
  assert.equal(ok, true);
  assert.equal(world.state, STATE.PLAY);
  assert.equal(world.combo.floors, 0, "aktif combo sıfırlanmalı");
  assert.equal(world.combo.best, 10, "oyunun en iyi combo değeri korunmalı");
  assert.equal(world.continueFreezeFrames, CONTINUE_PAUSE_FRAMES, "2 saniye (120 kare) kaymama süresi");

  // Geniş güvenli kat kontrolü
  const safe = world.tower.floors.find((f) => f.n === 25);
  assert.ok(safe && safe.w >= W - WALL * 2 - 35, "devam katı geniş olmalı");

  // 2 saniye boyunca kamera otomatik aşağı kaymamalı
  const camStart = world.camY;
  for (let i = 0; i < CONTINUE_PAUSE_FRAMES; i++) world.update();
  assert.equal(world.camY, camStart, "2 saniye boyunca ekran kaymamalı");

  // Tekrar ölünce 2. kez devam edilemez
  world.player.y = world.camY + 5000;
  world.update();
  assert.equal(world.state, STATE.DEAD);
  assert.equal(world.continueFromDeath(), false, "oyun başına en fazla 1 kez devam edilir");
});

test("devam edilince ilk ölüm ayrı oyun sayılmaz; kapanmada bekleyen sonuç kaybolmaz", () => {
  store.resetAll();

  // Senaryo A: ilk ölümde devam edildi → finalde tek oyun sayılmalı
  const firstDeath = { runId: "r-single", floor: 15, score: 400, combo: 4, jumps: 20, crystals: 15 };
  store.setPendingRun(firstDeath);
  store.clearPendingRun(); // oyuncu devam etti

  const finalDeath = { runId: "r-single", floor: 32, score: 1100, combo: 8, jumps: 45, crystals: 32 };
  const fin1 = store.finalizeRun(finalDeath);
  const expectedAfter1 = 32 + (fin1.questCrystals || 0);
  assert.equal(fin1.committed, true);
  assert.equal(store.stats().runs, 1, "devam edilen oyun tek oyun sayılmalı");
  assert.equal(store.stats().bestFloor, 32);
  assert.equal(store.crystals(), expectedAfter1);

  // Aynı run tekrar finalize edilirse ikinci kez işlenmemeli
  const dup = store.finalizeRun(finalDeath);
  assert.equal(dup.committed, false);
  assert.equal(store.stats().runs, 1);
  assert.equal(store.crystals(), expectedAfter1);

  // Senaryo B: teklif ekranında uygulama kapandı → pendingRun kurtarılır
  const crashRun = { runId: "r-crash", floor: 20, score: 700, combo: 5, jumps: 30, crystals: 20 };
  store.setPendingRun(crashRun);
  assert.ok(store.pendingRun(), "bekleyen sonuç kayıtlı olmalı");
  const recovered = store.finalizeRun();
  assert.equal(recovered.committed, true);
  assert.equal(store.stats().runs, 2);
  assert.equal(store.crystals(), expectedAfter1 + 20 + (recovered.questCrystals || 0));
  assert.equal(store.pendingRun(), null);
});

test("sahte reklam ve ödeme geliştirme modu dışında bedava ödül vermez", async () => {
  // Node ortamında location/import.meta.env.DEV yok → isDevMode() false olmalı
  assert.equal(ads.isDevMode(), false);

  const adRes = await ads.showRewardedAd({ placement: "continue" });
  assert.equal(adRes.ok, false, "yayın ortamında sahte reklam ödül vermemeli");

  const buyRes = await purchases.purchaseProduct({ productId: "baslangic_paketi" });
  assert.equal(buyRes.ok, false, "yayın ortamında sahte ödeme ürün açmamalı");
});

test("Başlangıç Paketi tek seferliktir: Altın Kaşif + 1500 kristal verir ve sıfırlamada korunur", () => {
  // Önceki testlerden kalan kalıcı gerçek para kaydını bu test için temizle
  store.purchases().products.length = 0;
  store.purchases().cosmetics.length = 0;
  store.resetAll();
  const first = store.grantRealMoneyProduct(SHOP_PRICES.starterPack.productId);
  assert.equal(first.ok, true);
  assert.equal(first.bonusCrystals, 1500);
  assert.equal(store.hasCosmetic("altin-kasif"), true);
  assert.equal(store.crystals(), 1500);

  // İkinci kez verilemez (tek seferlik)
  const second = store.grantRealMoneyProduct(SHOP_PRICES.starterPack.productId);
  assert.equal(second.ok, false);
  assert.equal(store.crystals(), 1500);

  // Sıfırlama sonrası Altın Kaşif korunur
  store.resetAll();
  assert.equal(store.hasCosmetic("altin-kasif"), true);
});

test("eski buzkule.v1 kaydı taşınırken rekor, karakter ve başarımlar kaybolmaz", () => {
  // Tarayıcı dışındaki testte sahte localStorage ile eski v0.4 kaydını simüle et
  const legacySave = {
    settings: { sound: false, music: true, haptics: false },
    stats: { runs: 14, totalFloors: 420, bestFloor: 65, bestScore: 3400, bestCombo: 18, streak: 3, bestStreak: 5, lastPlayDate: "2026-05-10" },
    scores: [{ floor: 65, score: 3400, combo: 18, at: 1700000000000 }],
    character: "demir",
    achievements: ["ilk-tirmanis", "yukseliyor", "bulutlarin-ustu"],
    tutorialDone: true,
  };

  const mem = new Map([["buzkule.v1", JSON.stringify(legacySave)]]);
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };

  try {
    store.load();
    assert.equal(store.stats().bestFloor, 65, "eski rekor korunmalı");
    assert.equal(store.stats().runs, 14);
    assert.equal(store.character(), "demir", "seçili karakter korunmalı");
    assert.deepEqual(store.achievements(), ["ilk-tirmanis", "yukseliyor", "bulutlarin-ustu"], "başarımlar korunmalı");
    assert.equal(store.tutorialDone(), true);
    assert.equal(store.crystals(), 0, "yeni ekonomi alanı güvenle 0 başlar");
    assert.equal(store.ageGroup(), AGE_GROUPS.UNKNOWN, "yaş bilinmiyorsa güvenli varsayılan");
    assert.equal(canShowRealMoney(store.ageGroup()), false);
  } finally {
    globalThis.localStorage = prevLS;
  }
});

test("satın alımları geri yükleme üretimde bedava ürün açmaz, kalıcı hakları tekil korur", async () => {
  const res = await purchases.restorePurchases();
  assert.equal(res.ok, false, "geliştirme modu dışında geri yükleme bedava başarı dönmemeli");

  store.purchases().products.length = 0;
  store.purchases().cosmetics.length = 0;
  store.resetAll();

  const restored = store.restoreRealMoneyPurchases([
    SHOP_PRICES.legendary.productId,
    SHOP_PRICES.starterPack.productId,
  ]);
  assert.equal(restored.restoredCount, 2);
  assert.equal(store.hasCosmetic("buz-sovalyesi"), true);
  assert.equal(store.hasCosmetic("altin-kasif"), true);
  assert.equal(store.crystals(), 0, "geri yükleme bedava bonus kristal çoğaltmamalı");
});

/* ---------- Oynanış hissi: coyote time, fren desteği ve adil kat mesafesi ---------- */

test("kenar toleransı (coyote time): platformdan ayrıldıktan 4 kare sonra zıplayabilir, havada çift zıplayamaz", () => {
  const tower = new Tower();
  // Dar bir platformun hemen sağ kenarına oyuncuyu koy
  const f1 = tower.floors[1];
  f1.x = 120;
  f1.w = 80;

  const p = new Player();
  p.setCharacter(null);
  p.x = f1.x + f1.w + 4; // tam sağ kenar ucunda
  p.y = f1.y - p.h / 2;
  p.vx = 5;
  p.onGround = true;
  p.coyote = COYOTE_FRAMES;

  // Kenardan sağa kayıp 3 kare boşlukta düşsün, sonra 4. karede zıplasın
  for (let i = 0; i < 3; i++) {
    p.update({ ...noInput, right: true }, tower, ev());
  }
  assert.equal(p.onGround, false, "kenardan ayrılmış olmalı");

  const eJump = ev();
  p.update({ ...noInput, right: true, jumpEdge: true }, tower, eJump);
  assert.ok(eJump.jumped !== null, "coyote süresi içinde zıplayabilmeli");

  // Hemen sonraki karede tekrar basılsa bile havada çift zıplama olmamalı
  const eDouble = ev();
  p.update({ ...noInput, jumpEdge: true }, tower, eDouble);
  assert.equal(eDouble.jumped, null, "havada çift zıplama yapılamamalı");
});

test("ardışık katlar makul yatay mesafede üretilir", () => {
  const tower = new Tower();
  let camY = 0;
  for (let i = 0; i < 120; i++) {
    camY -= GAP;
    tower.recycle(camY);
  }
  for (let i = 2; i < tower.floors.length; i++) {
    const prev = tower.floors[i - 1];
    const cur = tower.floors[i];
    if (prev.ground) continue;
    const dx = Math.abs((cur.x + cur.w / 2) - (prev.x + prev.w / 2));
    assert.ok(dx <= FLOOR_MAX_DX + 1, `ardışık katlar çok uzak: ${dx.toFixed(1)}px`);
  }
});

/* ---------- Buz Kule özgün mekanikler: özel katlar, Buz Dalışı, Günün Kulesi ---------- */

test("özel katlar: yaylı buz fırlatır, çatlak buz süre dolunca kırılır, kayar kat oyuncuyu taşır", () => {
  const tower = new Tower();

  // 1) Yaylı buz testi
  const fSpring = tower.floors[1];
  fSpring.kind = "spring";
  const p = new Player();
  p.setCharacter(null);
  p.onGround = false;
  p.x = fSpring.x + fSpring.w / 2;
  p.y = fSpring.y - p.h / 2 - 2;
  p.vy = 4;
  const eSpring = ev();
  p.update(noInput, tower, eSpring);
  assert.ok(eSpring.springHit, "yaylı kat fırlatma olayı yaymalı");
  assert.ok(Math.abs(p.vy) > JUMP_BASE * 1.5, `yaylı fırlatma güçlü olmalı: ${p.vy}`);

  // 2) Çatlak buz testi
  const fCrack = tower.floors[2];
  fCrack.kind = "cracked";
  fCrack.cracking = false;
  fCrack.broken = false;
  fCrack.crackTimer = SPECIAL_FLOORS.crackFrames;
  p.onGround = false;
  p.x = fCrack.x + fCrack.w / 2;
  p.y = fCrack.y - p.h / 2 - 2;
  p.vy = 4;
  p.update(noInput, tower, ev());
  assert.equal(fCrack.cracking, true, "basılınca çatlamaya başlamalı");
  for (let i = 0; i < SPECIAL_FLOORS.crackFrames; i++) tower.update();
  assert.equal(fCrack.broken, true, "süre dolunca kırılmalı");
  assert.equal(tower.collide(fCrack.x + fCrack.w / 2, fCrack.y - 10, fCrack.y - 2, 11, 15), null, "kırılan kat artık tutmamalı");

  // 3) Kayar kat testi
  const fMove = tower.floors[3];
  fMove.kind = "moving";
  fMove.x = 120;
  fMove.prevX = 120;
  fMove.w = 100;
  fMove.mvx = 1.5;
  p.x = 170;
  p.y = fMove.y - p.h / 2;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  p.groundFloor = fMove;
  tower.update();
  p.update(noInput, tower, ev());
  assert.ok(p.x > 171, `kayar kat oyuncuyu taşımalı: ${p.x}`);
});

test("Buz Dalışı havada hızlı indirir ve iniş sonrası hemen zıplayınca bonus verir", () => {
  const tower = new Tower();
  const p = new Player();
  p.setCharacter(null);
  p.onGround = false;
  p.x = W / 2;
  p.y = GROUND_Y - 120;
  p.vx = 6;
  p.vy = -2;

  // Havada aşağı bas → Buz Dalışı başlar
  const eDive = ev();
  p.update({ ...noInput, downEdge: true }, tower, eDive);
  assert.equal(eDive.dived, true);
  assert.equal(p.diving, true);
  assert.ok(p.vy >= DROP_SPEED, `dalış hızı yüksek olmalı: ${p.vy}`);
  assert.ok(p.vx < 4, "dalış savrulmayı azaltmalı");

  // Zemine inene kadar ilerlet
  for (let i = 0; i < 20 && !p.onGround; i++) {
    p.update(noInput, tower, ev());
  }
  assert.equal(p.onGround, true);
  assert.ok(p.dropBoostTimer > 0, "dalış inişi yaylanma bonusu penceresi açmalı");

  // Hemen zıpla → normal duruş zıplamasından (10.8 - 0.62 = 10.18) belirgin biçimde güçlü olmalı
  const eBoost = ev();
  p.vx = 0;
  p.update({ ...noInput, jumpEdge: true }, tower, eBoost);
  assert.equal(eBoost.dropBoosted, true);
  assert.ok(Math.abs(p.vy) > (JUMP_BASE - 0.62) * 1.1, `dalış zıplaması bonuslu olmalı: ${Math.abs(p.vy)}`);
});

test("Günün Kulesi aynı tarihte birebir aynı kuleyi üretir ve günlük rekoru saklar", () => {
  const t1 = new Tower();
  const t2 = new Tower();
  const t3 = new Tower();

  t1.reset(seedFromDate("2026-12-25"));
  t2.reset(seedFromDate("2026-12-25"));
  t3.reset(seedFromDate("2026-12-26"));

  for (let i = 1; i < 24; i++) {
    assert.equal(t1.floors[i].x, t2.floors[i].x, "aynı tarihte kat konumları birebir aynı olmalı");
    assert.equal(t1.floors[i].w, t2.floors[i].w);
    assert.equal(t1.floors[i].kind, t2.floors[i].kind);
  }
  assert.notEqual(t1.floors[3].x, t3.floors[3].x, "farklı tarih farklı kule üretmeli");

  store.resetAll();
  const fin = store.finalizeRun({
    runId: "daily-test-1",
    mode: "daily",
    dailyDate: "2026-12-25",
    floor: 28,
    score: 950,
    combo: 6,
    jumps: 30,
    crystals: 28,
  });
  assert.equal(fin.committed, true);
  assert.equal(fin.lastRun.newDailyRecord, true);
  assert.equal(store.dailyTowerStatus("2026-12-25").bestFloor, 28);
});

/* ---------- 6 görsel ve oynanış özelliği testleri ---------- */

test("canlı rekor çizgisi geçilince yalnızca bir kez newRecord olayı yayılır", () => {
  let hits = 0;
  const world = new World({ newRecord: () => hits++ });
  world.input = { ...noInput };
  world.start(false, { mode: "classic", recordFloor: 3 });

  // 4. kata inişi simüle et
  world.handleLanding({ n: 4 }, 0.5);
  assert.equal(world.recordBroken, true);
  assert.equal(hits, 1);

  // 5. kata çıkınca tekrar kutlama tetiklenmemeli
  world.handleLanding({ n: 5 }, 0.5);
  assert.equal(hits, 1);
});

test("tüm karakterlerin açılış repliği tanımlı ve oyun içinde zamanla kaybolur", () => {
  for (const ch of CHARACTERS) {
    assert.ok(ch.quote && ch.quote.length > 3, `${ch.id} açılış repliği olmalı`);
  }
  const world = new World({});
  world.input = { ...noInput };
  world.setCharacter(getCharacter("bulut"));
  world.start(false);
  assert.equal(world.openingQuote.text, getCharacter("bulut").quote);
  const startTimer = world.openingQuote.timer;
  assert.ok(startTimer > 60);
  world.update();
  assert.equal(world.openingQuote.timer, startTimer - 1);
});

test("Duvar Kıvılcım Zinciri: 2. sekmede hız düşmek yerine artar (Overdrive)", () => {
  const tower = new Tower();
  const p = new Player();
  p.setCharacter(null);

  // 1. sekme: sağ duvara çarp
  p.x = W - WALL - p.w / 2 - 1;
  p.vx = 5;
  const e1 = ev();
  p.update(noInput, tower, e1);
  assert.equal(e1.wallChain, 1);

  // Pencere içinde sol duvara 2. sekme → Overdrive (hız > giriş hızı)
  p.x = WALL + p.w / 2 + 1;
  p.vx = -5;
  const speedBefore = Math.abs(p.vx);
  const e2 = ev();
  p.update(noInput, tower, e2);
  assert.equal(e2.wallChain, 2);
  assert.ok(Math.abs(p.vx) > speedBefore * 0.95, `Overdrive hızı korumalı/artırmalı: ${p.vx}`);
});

test("aynı duvara yaslanıp basılı tutunca veya durunca duvar zinciri yükselmez", () => {
  const tower = new Tower();
  const p = new Player();
  p.setCharacter(null);

  // Sağ duvara kadar basılı tut ve duvara yaslı kal (180 kare)
  let maxChain = 0;
  for (let i = 0; i < 180; i++) {
    const e = ev();
    p.update({ ...noInput, right: true }, tower, e);
    if ((e.wallChain || 0) > maxChain) maxChain = e.wallChain;
  }
  assert.ok(maxChain <= 1, `aynı duvara basılı tutunca zincir 2+ olmamalı: ${maxChain}`);
  assert.equal(p.wallChain, 0, "duvara yaslı durunca zincir sıfırlanmalı");

  // Sol duvara hızlıca iki kez üst üste çarp (sağa gitmeden) → zincir yine artmamalı
  p.reset();
  p.setCharacter(null);
  p.x = WALL + p.w / 2 + 1;
  p.vx = -5;
  const eA = ev();
  p.update(noInput, tower, eA);
  assert.equal(eA.wallChain, 1);

  p.x = WALL + p.w / 2 + 1;
  p.vx = -5;
  const eB = ev();
  p.update(noInput, tower, eB);
  assert.equal(eB.wallChain, 1, "aynı duvara tekrar çarpınca zincir 2 olmamalı");
});

test("havada 3'lü altın kavisleri oluşur ve her parça yalnızca bir kez toplanır", () => {
  const tower = new Tower();
  tower.reset(seedFromDate("2026-12-25"));
  assert.ok(tower.arcs.length >= 2, "ilk 24 katta en az 2 havada kavis olmalı");
  const arc = tower.arcs[0];
  assert.equal(arc.items.length, 3);
  assert.equal(arc.items[1].type, "gold", "kavisin tepesi altın olmalı");

  const mid = arc.items[1];
  const hit1 = tower.collectPickup(mid.x, mid.y, 11, 15);
  assert.ok(hit1 && hit1.type === "gold" && hit1.aerial === true);
  const hit2 = tower.collectPickup(mid.x, mid.y, 11, 15);
  assert.equal(hit2, null, "aynı kavis altını iki kez toplanmamalı");
});

test("günlük 3 mini görev ilerler, tamamlanınca kristali yalnızca bir kez öder", () => {
  store.resetAll();
  const date = "2026-12-25";
  const qList = store.dailyQuestList(date);
  assert.equal(qList.length, 3, "günde 3 görev olmalı");

  // Tüm metrikleri karşılayan bir oyun sonucuyla 3 görevi birden tamamla
  const expectedReward = qList.reduce((sum, q) => sum + q.reward, 0);
  const res1 = store.updateDailyQuestsFromRun(
    {
      dives: 10,
      springs: 10,
      coinsCollected: 15,
      goldsCollected: 5,
      wallBounces: 20,
      combo10: 2,
      combo: 15,
      floor: 65,
      mode: "daily",
      wallChains: 5,
    },
    date
  );
  assert.equal(res1.completed.length, 3);
  assert.equal(res1.questCrystals, expectedReward);
  assert.equal(store.crystals(), expectedReward);

  // Aynı gün tekrar çağrılırsa ikinci kez ödül vermemeli
  const res2 = store.updateDailyQuestsFromRun({ dives: 10, floor: 80, mode: "daily" }, date);
  assert.equal(res2.completed.length, 0);
  assert.equal(res2.questCrystals, 0);
  assert.equal(store.crystals(), expectedReward);
});

test("animasyon durumları: yüksek zıplamada takla, inişte kat esnemesi ve şok dalgası çalışır", () => {
  const world = new World({});
  world.input = { ...noInput };
  world.start(false);

  // Yüksek hızla zıplayınca takla (spin) başlamalı ve şok dalgası üretilmeli
  world.player.vx = world.player.groundTerminal;
  world.input.jumpEdge = true;
  world.update();
  assert.ok(world.player.spinAngle > 0, "yüksek hızda zıplamada 360° takla başlamalı");

  let ringCount = 0;
  world.shockwaves.forEach(() => ringCount++);
  assert.ok(ringCount > 0, "yüksek zıplamada şok dalgası halkası oluşmalı");

  // Kat inişinde landDip esnemesi tetiklenip zamanla sıfırlanmalı
  const f1 = world.tower.floors[1];
  f1.kind = "normal";
  world.player.onGround = false;
  world.player.x = f1.x + f1.w / 2;
  world.player.y = f1.y - world.player.h / 2 - 2;
  world.player.vy = 6;
  world.input.jumpEdge = false;
  world.update();
  assert.ok(f1.landDip > 1, `inişte platform hafif esnemeli: ${f1.landDip}`);
  for (let i = 0; i < 30; i++) world.tower.update();
  assert.equal(f1.landDip, 0, "platform esnemesi yumuşakça sıfırlanmalı");
});

test("her 15 katta bir platform tabanı değişir ve ilk taban buz değildir (Kaya ile başlar)", () => {
  assert.equal(floorStyleFor(0).id, "stone", "0-14 arası Kaya ile başlamalı");
  assert.equal(floorStyleFor(14).id, "stone");
  assert.equal(floorStyleFor(15).id, "wood", "15-29 arası Ahşap olmalı");
  assert.equal(floorStyleFor(30).id, "ice", "30-44 arası Buz olmalı");
  assert.equal(floorStyleFor(45).id, "crystal");
  assert.equal(floorStyleFor(60).id, "steel");
  assert.equal(floorStyleFor(75).id, "obsidian");
  assert.equal(floorStyleFor(90).id, "marble");
  assert.equal(floorStyleFor(105).id, "stone", "105. katta döngü temizce başa dönmeli");
});

/* ---------- Mobil odaklı özgün mekanikler: Buz Atılımı, Fener, Rüzgâr Sütunu ---------- */

test("havada ZIPLA ile Buz Atılımı yapılır ve havada altın alınca yenilenir", () => {
  const world = new World({});
  world.input = { ...noInput };
  world.start(false);

  // Zıpla ve en az 6 kare havada yüksel (boşlukta)
  world.input.jumpEdge = true;
  world.input.right = true;
  world.update();
  world.input.jumpEdge = false;
  for (let i = 0; i < 8; i++) world.update();

  assert.equal(world.player.onGround, false);
  assert.equal(world.player.dashReady, true);

  // Havada tekrar ZIPLA → yatay Buz Atılımı tetiklenir ve hak harcanır
  world.input.jumpEdge = true;
  world.update();
  world.input.jumpEdge = false;
  assert.equal(world.player.dashReady, false, "atılım tek kullanımlık olmalı");
  assert.ok(Math.abs(world.player.vx) >= 7.5, `atılım yatay hız kazandırmalı: ${world.player.vx}`);

  // Havada bir altına dokun → atılım hakkı anında yenilenir
  const f = world.tower.floors[2];
  f.pickup = { type: "gold", x: world.player.x, y: world.player.y, r: 10, collected: false, phase: 0 };
  world.update();
  assert.equal(world.player.dashReady, true, "havada altın toplamak atılımı yenilemeli");
});

test("bloktan yürüyerek düşünce veya aşağı inerken havada yukarı çıkılamaz", () => {
  const tower = new Tower();
  const f1 = tower.floors[1];
  f1.x = 120;
  f1.w = 80;
  f1.kind = "normal";

  // 1) Bloktan yürüyerek düş (zıplamadan) → coyote bittikten sonra ZIPLA yukarı çıkarmamalı
  const p = new Player();
  p.setCharacter(null);
  p.x = f1.x + f1.w + 14; // bloğun tamamen dışında
  p.y = f1.y - p.h / 2;
  p.onGround = true;
  p.groundFloor = f1;
  p.vy = 0;
  for (let i = 0; i < 8; i++) p.update(noInput, tower, ev());
  assert.equal(p.onGround, false);
  assert.ok(p.vy > 2, "aşağı düşüyor olmalı");

  const eFall = ev();
  p.update({ ...noInput, jumpEdge: true }, tower, eFall);
  assert.equal(eFall.jumped, null, "bloktan düşünce zıplanamamalı");
  assert.equal(eFall.dashed, undefined, "bloktan düşünce atılım da yapılmamalı");
  assert.ok(p.vy > 2, `düşerken yukarı çıkılamamalı: vy=${p.vy}`);

  // 2) Zıplayıp tepeyi geçtikten sonra aşağı düşerken de ZIPLA yukarı çıkarmamalı
  p.reset();
  p.setCharacter(null);
  p.onGround = false;
  p.jumpedThisAir = true;
  p.dashReady = true;
  p.airFrames = 14;
  p.coyote = 0;
  p.y = GROUND_Y - 180;
  p.vy = 5; // hızlıca aşağı düşüyor
  const eDrop = ev();
  p.update({ ...noInput, jumpEdge: true }, tower, eDrop);
  assert.equal(eDrop.dashed, undefined, "aşağı düşerken atılım ile yukarı çıkılamamalı");
  assert.ok(p.vy > 5, `düşüş hızı kesilip yukarı çıkmamalı: vy=${p.vy}`);
});

test("Sıcak Fener çığı durdurur ve Dikey Rüzgâr Sütunu oyuncuyu yukarı taşır", () => {
  const world = new World({});
  world.input = { ...noInput };
  world.start(false);

  // 1) Sıcak Fener testi
  world.maxFloor = 20;
  world.scrollSpeed = 0.8;
  world.tower.lanterns.push({ n: 14, x: world.player.x, y: world.player.y, r: 12, collected: false, phase: 0 });
  world.update();
  assert.ok(world.stormPushTimer > 100, "fener çığı durdurmalı");
  const camBefore = world.camY;
  world.update();
  assert.equal(world.camY, camBefore, "fener süresince ekran yukarı kaymamalı");

  // 2) Dikey Rüzgâr Sütunu testi
  world.player.onGround = false;
  world.player.vy = 2;
  world.tower.updrafts.push({
    n: 22,
    x: world.player.x - 30,
    y: world.player.y - 100,
    w: 66,
    h: 180,
    bottomY: world.player.y + 80,
    phase: 0,
  });
  for (let i = 0; i < 8; i++) world.update();
  assert.ok(world.player.vy < 0, `rüzgâr sütunu oyuncuyu yukarı kaldırmalı: ${world.player.vy}`);
});

test("bloğun yan kenarından çıkınca havada asılı kalmaz ve yerde dururken kat sürekli çökmez", () => {
  const tower = new Tower();
  const f1 = tower.floors[1];
  f1.x = 120;
  f1.w = 80;
  f1.landDip = 0;

  // Gövde bloğun 9px dışında (boşlukta) → çarpışma olmamalı, düşmeli
  const hitOutside = tower.collide(f1.x + f1.w + 9, f1.y - 15, f1.y - 1, 11, 15);
  assert.equal(hitOutside, null, "bloğun yan boşluğunda havada tutmamalı");

  // Yerde sabit dururken landDip tekrar tekrar sıfırdan tetiklenmemeli
  const p = new Player();
  p.setCharacter(null);
  p.x = f1.x + f1.w / 2;
  p.y = f1.y - p.h / 2;
  p.onGround = true;
  p.groundFloor = f1;
  p.vy = 0;
  for (let i = 0; i < 10; i++) {
    p.update(noInput, tower, ev());
  }
  assert.equal(f1.landDip, 0, "yerde dururken platform aşağı çökmüş kalmamalı");
});

/* ---------- Yeni tasarım fikirleri: Kalkan, Portal, Zirve Kemeri, Fever ---------- */

test("Buz Kalkanı tek seferliğine düşüşten otomatik kurtarır, ikinci düşüşte ölüm çalışır", () => {
  let saved = 0;
  let died = 0;
  const world = new World({
    shieldSave: () => saved++,
    death: () => died++,
  });
  world.input = { ...noInput };
  world.start(false);

  // Kalkan yerleştir ve toplat
  world.tower.shields.push({ n: 25, x: world.player.x, y: world.player.y, r: 12, collected: false, phase: 0 });
  world.update();
  assert.equal(world.hasShield, true, "kalkan toplanınca aktif olmalı");

  // 1. düşüş → kalkan devreye girip oyuncuyu yukarı fırlatmalı, ölmemeli
  world.player.y = world.camY + 900;
  world.update();
  assert.equal(saved, 1, "kalkan kurtarma olayı tetiklenmeli");
  assert.equal(died, 0, "kalkan varken ölmemeli");
  assert.equal(world.state, STATE.PLAY);
  assert.equal(world.hasShield, false, "kalkan tek kullanımlık olmalı");
  assert.ok(world.player.vy < -14, `kalkan oyuncuyu güçlüce yukarı fırlatmalı: ${world.player.vy}`);

  // 2. düşüş (kalkansız) → normal ölüm ve kısa ağır çekim sayacı
  world.player.y = world.camY + 900;
  world.update();
  assert.equal(died, 1);
  assert.equal(world.state, STATE.DEAD);
  assert.ok(world.deathSlowTimer > 0, "ölümde kısa ağır çekim sayacı başlamalı");
});

test("Hız Kapısı (Portal) oyuncuyu eş halkaya hızını koruyarak ışınlar ve bekleme süresi koyar", () => {
  let hits = 0;
  const world = new World({ portal: () => hits++ });
  world.input = { ...noInput };
  world.start(false);

  const pair = {
    n: 45,
    y: world.player.y,
    a: { x: world.player.x, y: world.player.y, r: 15 },
    b: { x: 320, y: world.player.y - 62, r: 15 },
    phase: 0,
  };
  world.tower.portals.push(pair);
  world.player.vx = 6;
  world.update();

  assert.equal(hits, 1, "portal geçişi tetiklenmeli");
  assert.equal(world.player.x, 320, "oyuncu çıkış halkasına taşınmalı");
  assert.ok(world.player.vx > 4.5, `yatay hız korunmalı: ${world.player.vx}`);
  assert.ok(world.player.vy < -8, `çıkışta yukarı ivme olmalı: ${world.player.vy}`);
  assert.ok(world.portalCooldown > 10, "hemen geri ışınlanmamak için bekleme süresi olmalı");

  // Bekleme süresi dolmadan ikinci geçiş olmamalı
  world.update();
  assert.equal(hits, 1);
});

test("50. kat Zirve Kemeri kutlaması bir kez tetiklenir ve 10+ combo'da Fever aurası açılır", () => {
  let milestones = [];
  const world = new World({ milestone: (m) => milestones.push(m) });
  world.input = { ...noInput };
  world.start(false);

  // Fever başlangıçta kapalı, 10+ combo'da açık olmalı
  assert.equal(world.fever, false);
  world.combo.land(10);
  assert.equal(world.fever, true, "10+ kat combo'da Fever aktif olmalı");

  // 50. kata çıkınca Zirve Kemeri olayı yalnızca 1 kez yayınlanmalı
  world.handleLanding({ n: 50 }, 0.5);
  world.handleLanding({ n: 51 }, 0.5);
  assert.deepEqual(milestones, [50]);
});

test("Buz Mıknatısı yakındaki coin ve altınları oyuncuya çekip toplar", () => {
  let magnetHits = 0;
  const world = new World({ magnet: () => magnetHits++ });
  world.input = { ...noInput };
  world.start(false);

  // Oyuncunun üstüne mıknatıs, 80px sağına bir altın yerleştir
  world.tower.magnets.push({ n: 20, x: world.player.x, y: world.player.y, r: 11.5, collected: false, phase: 0 });
  world.tower.addBonusGold(world.player.x + 80, world.player.y);

  for (let i = 0; i < 20; i++) world.update();
  assert.equal(magnetHits, 1, "mıknatıs toplanmalı");
  assert.ok(world.magnetTimer > 400, "mıknatıs 8 saniye (~480 kare) aktif kalmalı");
  assert.equal(world.goldsCollected, 1, "mıknatıs 80px uzaktaki altını çekip toplamalı");
});

test("Buz Şahini 75. katta doğar, geçerken altın yağmuru bırakır", () => {
  let falconEvents = [];
  const world = new World({ falcon: (n) => falconEvents.push(n) });
  world.input = { ...noInput };
  world.start(false);

  world.handleLanding({ n: 75 }, 0.5);
  assert.deepEqual(falconEvents, [75]);
  assert.ok(world.falcon, "75. katta Buz Şahini doğmalı");

  // Şahin kuleyi boydan boya geçerken altın bırakmalı
  for (let i = 0; i < 120 && world.falcon; i++) world.update();
  assert.ok(world.tower.bonusDrops.length >= 3, `şahin altın yağmuru bırakmalı: ${world.tower.bonusDrops.length}`);
  assert.equal(world.falcon, null, "ekrandan çıkınca şahin temizlenmeli");
});

test("Tırmanıcı Rütbesi toplam kata göre yükselir ve rütbe ödülü yalnızca bir kez ödenir", () => {
  assert.equal(rankForFloors(0).id, "cirak");
  assert.equal(rankForFloors(99).id, "cirak");
  assert.equal(nextRankForFloors(99).id, "kasif");
  assert.equal(rankForFloors(100).id, "kasif");
  assert.equal(rankForFloors(350).id, "avci");
  assert.equal(rankForFloors(800).id, "usta");
  assert.equal(rankForFloors(1800).id, "efsane");
  assert.equal(nextRankForFloors(1800), null);

  store.resetAll();
  const fin1 = store.finalizeRun({
    runId: "rank-test-1",
    floor: 105,
    score: 1200,
    combo: 5,
    jumps: 100,
    crystals: 105,
  });
  assert.equal(fin1.rankCrystals, 75, "Kaşif rütbesi (+75 kristal) ödenmeli");
  assert.equal(store.currentRank().id, "kasif");

  // İkinci turda aynı rütbe tekrar ödenmemeli
  const fin2 = store.finalizeRun({
    runId: "rank-test-2",
    floor: 10,
    score: 100,
    combo: 2,
    jumps: 10,
    crystals: 10,
  });
  assert.equal(fin2.rankCrystals, 0, "aynı rütbe ödülü ikinci kez verilmemeli");
});
