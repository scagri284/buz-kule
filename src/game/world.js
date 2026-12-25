import {
  W, WALL, H, GROUND_Y, MAX_SPEED,
  SCROLL_START_FLOOR, SCROLL_BASE, SCROLL_PER_STAGE, SCROLL_MAX, STAGE_SIZE,
  STORM_PUSH_FRAMES, SHIELD_RESCUE_VY, PORTAL_COOLDOWN, FEVER_COMBO_FLOORS,
  MAGNET_DURATION_FRAMES, MAGNET_RADIUS, FALCON_STEP,
  COMBO_TIERS, themeFor, floorStyleFor,
} from "./config.js";
import { Player } from "./player.js";
import { Tower, seedFromDate } from "./tower.js";
import { Combo } from "./combo.js";
import { Particles, Popups, SpeedLines, TrailParticles, Shockwaves, Afterimages } from "./particles.js";
import { Tutorial } from "./tutorial.js";
import { getCharacter, DEFAULT_CHARACTER } from "./characters.js";
import { today } from "./achievements.js";
import {
  floorCrystals,
  comboCrystals,
  pickupCrystals,
  CONTINUE_PAUSE_FRAMES,
} from "./economy.js";

let runSeq = 0; // her oyuna benzersiz kimlik üretir (aynı ödül iki kez verilmesin)

/**
 * Oyun durumunun sahibi. Girdi alır, fiziği ilerletir, olay yayar.
 * Çizimden ve sesten hiç haberi yok — bu ayrım sayesinde oyun mantığı
 * tarayıcı olmadan da test edilebilir.
 */

export const STATE = {
  MENU: "menu",
  PLAY: "play",
  PAUSED: "paused",
  DEAD: "dead",
};

export class World {
  constructor(handlers = {}) {
    this.player = new Player();
    this.tower = new Tower();
    this.combo = new Combo();
    this.particles = new Particles();
    this.popups = new Popups();
    this.speedLines = new SpeedLines();
    this.trail = new TrailParticles();
    this.shockwaves = new Shockwaves();
    this.afterimages = new Afterimages();
    this.on = handlers;
    this.state = STATE.MENU;
    this.character = getCharacter(DEFAULT_CHARACTER);
    this.cosmetics = { accessory: null, trail: null, costume: null };
    this.tutorial = new Tutorial(false);
    this.reset();
  }

  setCharacter(char) {
    this.character = char;
    this.player.setCharacter(char);
  }

  /** Takılı kozmetik kimliklerini günceller (fizik değerlerini etkilemez). */
  setCosmetics(cosmetics) {
    this.cosmetics = {
      accessory: cosmetics?.accessory || null,
      trail: cosmetics?.trail || null,
      costume: cosmetics?.costume || null,
    };
  }

  reset(opts = {}) {
    this.mode = opts.mode === "daily" ? "daily" : "classic";
    this.dailyDate = this.mode === "daily" ? opts.date || today() : null;
    const seed = this.mode === "daily" ? seedFromDate(this.dailyDate) : null;

    this.player.reset();
    this.player.setCharacter(this.character);
    this.tower.reset(seed);
    this.combo.reset();
    this.particles.clear();
    this.popups.clear();
    this.speedLines.clear();
    this.trail.clear();
    this.shockwaves.clear();
    this.afterimages.clear();
    this.flash = { color: "#a8e5f0", alpha: 0 };

    this.camY = GROUND_Y - H + 80;
    this.scrollSpeed = 0;
    this.shake = 0;
    this.maxFloor = 0;
    this.score = 0;
    this.frames = 0;
    this.theme = themeFor(0);
    this.themeName = this.theme.name;
    this.floorStyleId = floorStyleFor(0).id; // 15 katta bir değişen taban malzemesi
    this.tutorialBigJump = false;
    this.runId = `run-${++runSeq}-${Date.now()}`;
    this.comboCrystals = 0;  // bu oyunda biten combolardan biriken kristal
    this.pickupCrystals = 0; // bloklardan toplanan coin ve altın kristalleri
    this.coinsCollected = 0;
    this.goldsCollected = 0;
    this.continued = false;        // bu oyunda devam hakkı kullanıldı mı (en fazla 1)
    this.continueFreezeFrames = 0; // devam sonrası ekran kaymama süresi (kare)
    this.stormPushTimer = 0;       // Sıcak Fener fırtınayı geri itme süresi (kare)
    this.hasShield = false;        // tek kullanımlık Buz Kalkanı aktif mi (düşünce 1 kez kurtarır)
    this.magnetTimer = 0;          // Buz Mıknatısı kalan süresi (kare)
    this.portalCooldown = 0;       // portal geçişi sonrası kısa bekleme (kare)
    this.lastMilestone = 0;        // geçilen son 50'lik Zirve Kemeri katı
    this.lastFalconFloor = 0;      // Buz Şahini'nin son tetiklendiği 75'lik eşik
    this.falcon = null;            // aktif Buz Şahini geçiş nesnesi
    this.deathSlowTimer = 0;       // düşüş sonrası kısa ağır çekim görsel sayacı
    this.recordFloor = Math.max(0, Math.floor(Number(opts.recordFloor) || 0));
    this.recordBroken = false;     // canlı rekor çizgisi geçildi mi
    this.openingQuote = {
      text: this.character?.quote || "",
      timer: this.character?.quote ? 96 : 0, // ~1.6 sn karakter açılış repliği
    };
    // Günlük görevler için oyun içi sayaçlar
    this.questMetrics = {
      dives: 0,
      springs: 0,
      wallChains: 0,
      combo10: 0,
    };
  }

  start(withTutorial = false, opts = {}) {
    this.reset(opts);
    this.tutorial = new Tutorial(withTutorial);
    this.state = STATE.PLAY;
  }

  pause() {
    if (this.state === STATE.PLAY) this.state = STATE.PAUSED;
  }
  unpause() {
    if (this.state === STATE.PAUSED) this.state = STATE.PLAY;
  }

  /** Biten bir combo'nun puanını ve kristal ödülünü bir kez işler. */
  bankCombo(bonus, showScorePopup = false) {
    const closed = this.combo.closedFloors || 0;
    if (closed >= 10) this.questMetrics.combo10++;
    if (bonus > 0) this.score += bonus;
    const reward = comboCrystals(closed);
    if (reward > 0) {
      this.comboCrystals += reward;
      this.popups.add("+" + reward + " KRİSTAL", "#a8e5f0", false);
    } else if (showScorePopup && bonus > 0 && closed >= 5) {
      this.popups.add("+" + Math.round(bonus), COMBO_TIERS[COMBO_TIERS.length - 1][2], false);
    }
    if (closed > 0) this.on.comboEnd?.(closed, reward);
  }

  /**
   * Reklamla düştüğü yerden devam etme (oyun başına en fazla 1 kez).
   * Geniş ve güvenli bir katta başlar, aktif combo sıfırlanır, ekran 2 saniye kaymaz.
   */
  continueFromDeath() {
    if (this.state !== STATE.DEAD || this.continued) return false;

    this.continued = true;
    const safeFloor = this.tower.ensureSafeContinueFloor(Math.max(1, this.maxFloor));
    this.player.x = safeFloor.x + safeFloor.w / 2;
    this.player.y = safeFloor.y - this.player.h / 2;
    this.player.px = this.player.x;
    this.player.py = this.player.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.jumpBuffer = 0;
    this.player.squash = 1;
    this.player.lastFloor = safeFloor.n;
    this.player.jumpFrom = safeFloor.n;

    // Aktif combo sıfırlanır (oyundaki en iyi combo korunur)
    this.combo.clearActive();

    // Kamera güvenli katı ortalar ve 2 saniye (120 kare) otomatik kaymaz
    this.camY = this.player.y - H * 0.65;
    this.scrollSpeed = 0;
    this.continueFreezeFrames = CONTINUE_PAUSE_FRAMES;
    this.shake = 0;
    this.tower.recycle(this.camY);

    this.state = STATE.PLAY;
    return true;
  }

  die() {
    if (this.state !== STATE.PLAY) return;
    // Ölüm anında açık kalmış bir combo varsa kristal hakkı kaybolmasın
    if (this.combo.active) {
      const bonus = this.combo.close();
      this.bankCombo(bonus, false);
    }
    this.state = STATE.DEAD;
    this.deathSlowTimer = 22; // ~0.36 sn yumuşak ağır çekim ölüm efekti
    this.shake = 16;
    this.particles.burst(this.player.x, this.player.y, "#ff5a5f", 26);

    const floorEarned = floorCrystals(this.maxFloor);
    const comboEarned = this.comboCrystals;
    const pickupEarned = this.pickupCrystals;
    this.on.death?.({
      runId: this.runId,
      mode: this.mode,
      dailyDate: this.dailyDate,
      continued: this.continued,
      floor: this.maxFloor,
      score: Math.floor(this.score),
      combo: this.combo.best,
      jumps: this.player.jumpCount,
      wallBounces: this.player.wallBounces,
      maxJumpPower: this.player.maxJumpPower,
      floorCrystals: floorEarned,
      comboCrystals: comboEarned,
      pickupCrystals: pickupEarned,
      coinsCollected: this.coinsCollected,
      goldsCollected: this.goldsCollected,
      dives: this.questMetrics.dives,
      springs: this.questMetrics.springs,
      wallChains: this.questMetrics.wallChains,
      combo10: this.questMetrics.combo10,
      crystals: floorEarned + comboEarned + pickupEarned,
    });
  }

  /** Müzik yoğunluğu ve arka plan için 0..1 ilerleme. */
  get intensity() {
    return Math.min(this.maxFloor / 250, 1);
  }

  /** 10+ kat combo'da Coşku (Fever) aurası açılır. */
  get fever() {
    return this.combo.active && this.combo.floors >= FEVER_COMBO_FLOORS;
  }

  update() {
    if (this.state !== STATE.PLAY) {
      this.decay();
      return;
    }
    this.frames++;
    if (this.openingQuote.timer > 0) this.openingQuote.timer--;

    // Kayar katları ilerlet ve süresi dolan çatlak buzları kır
    const brokenFloors = this.tower.update();
    for (const bf of brokenFloors) {
      this.particles.burst(bf.x + bf.w / 2, bf.y + 6, "#cdf2fa", 14);
      this.on.floorBreak?.(bf);
    }

    const ev = {
      jumped: null,
      wallHit: null,
      wallChain: 0,
      landedOn: null,
      landPower: 0,
      dived: false,
      diveLanded: false,
      dropBoosted: false,
      dashed: false,
      springHit: null,
    };
    this.player.update(this.input, this.tower, ev);

    // --- olayları ses/titreşim katmanına ilet ---
    if (ev.dashed) {
      this.shake = Math.max(this.shake, 3.2);
      this.particles.burst(this.player.x, this.player.y, "#7ef2ff", 12);
      this.shockwaves.spawn(this.player.x, this.player.y, "#7ef2ff", { maxR: 30, lineW: 2.2 });
      this.afterimages.spawn(this.player, "#7ef2ff");
      this.on.dash?.();
    }
    if (ev.jumped !== null) {
      const pColor = ev.dropBoosted ? "#ffd98a" : this.theme.ice[1];
      this.particles.burst(this.player.x, this.player.y + this.player.h / 2, pColor, 4 + Math.round(ev.jumped * 8));
      if (ev.jumped > 0.65 || ev.dropBoosted) {
        this.shockwaves.spawn(this.player.x, this.player.y + this.player.h / 2, pColor, {
          maxR: ev.dropBoosted ? 36 : 26,
          scaleY: 0.36,
        });
      }
      if (ev.jumped > 0.55) this.tutorialBigJump = true;
      if (ev.dropBoosted) this.popups.add("DALIŞ ZIPLAMASI!", "#ffd98a", false);
      this.on.jump?.(ev.jumped);
    }
    if (ev.dived) {
      this.questMetrics.dives++;
      this.particles.burst(this.player.x, this.player.y, "#a8e5f0", 7);
      this.shockwaves.spawn(this.player.x, this.player.y, "#cdf2fa", { maxR: 22, lineW: 1.8 });
      this.on.dive?.();
    }
    if (ev.diveLanded) {
      this.shake = Math.max(this.shake, 3.8);
      this.particles.burst(this.player.x, this.player.y + this.player.h / 2, "#cdf2fa", 10);
      this.shockwaves.spawn(this.player.x, this.player.y + this.player.h / 2, "#cdf2fa", {
        maxR: 38,
        scaleY: 0.32,
        lineW: 2.6,
      });
    }
    if (ev.wallHit !== null) {
      const overdrive = (ev.wallChain || 0) >= 2;
      this.shake = Math.max(this.shake, ev.wallHit * (overdrive ? 5.8 : 4.2));
      this.particles.burst(
        this.player.x,
        this.player.y,
        overdrive ? "#ffd700" : this.theme.ice[2],
        overdrive ? 12 : 5
      );
      this.shockwaves.spawn(
        this.player.x,
        this.player.y,
        overdrive ? "#ffd700" : this.theme.ice[1],
        { maxR: overdrive ? 34 : 20, scaleY: 1.25 }
      );
      if (overdrive) {
        this.questMetrics.wallChains++;
        this.popups.add(`DUVAR ZİNCİRİ x${ev.wallChain}`, "#ffd98a", false);
      }
      this.on.wall?.(ev.wallHit, ev.wallChain || 1);
    }
    if (ev.landedOn) {
      this.handleLanding(ev.landedOn, ev.landPower);
    }
    if (ev.springHit) {
      this.questMetrics.springs++;
      this.shake = Math.max(this.shake, 4.5);
      this.particles.burst(this.player.x, ev.springHit.y, "#ffd966", 14);
      this.shockwaves.spawn(this.player.x, ev.springHit.y, "#ffd966", { maxR: 42, scaleY: 0.4, lineW: 2.6 });
      this.popups.add("YAYLI!", "#ffd966", false);
      this.on.spring?.();
    }

    // --- Buz Mıknatısı: 8 sn boyunca yakındaki tüm coin ve altınları oyuncuya çeker ---
    const magnet = this.tower.collectMagnet(
      this.player.x,
      this.player.y,
      this.player.w / 2,
      this.player.h / 2
    );
    if (magnet) {
      this.magnetTimer = MAGNET_DURATION_FRAMES;
      this.player.refreshDash();
      this.flash = { color: "#d4b3ff", alpha: 0.14 };
      this.particles.burst(magnet.x, magnet.y, "#ffd700", 14);
      this.shockwaves.spawn(magnet.x, magnet.y, "#d4b3ff", { maxR: 46, lineW: 2.4 });
      this.popups.add("BUZ MIKNATISI!", "#ffd98a", false);
      this.on.magnet?.();
    }
    if (this.magnetTimer > 0) {
      this.magnetTimer--;
      this.tower.pullPickups(this.player.x, this.player.y, MAGNET_RADIUS);
    }

    // --- Buz Şahini Etkinliği: üstten süzülerek havaya altın yağmuru bırakır ---
    if (this.falcon) {
      const fl = this.falcon;
      fl.x += fl.vx;
      fl.wing += 0.24;
      fl.y = this.camY + 135 + Math.sin(fl.wing * 0.45) * 14;
      fl.dropTimer--;
      if (fl.dropsLeft > 0 && fl.dropTimer <= 0 && fl.x > WALL + 36 && fl.x < W - WALL - 36) {
        this.tower.addBonusGold(fl.x, fl.y + 18);
        this.particles.burst(fl.x, fl.y + 10, "#ffd700", 6);
        fl.dropsLeft--;
        fl.dropTimer = 13;
      }
      if (fl.x < -50 || fl.x > W + 50) {
        this.falcon = null;
      }
    }

    // --- bloklardaki toplanabilir altın ve coinler ---
    const hit = this.tower.collectPickup(
      this.player.x,
      this.player.y,
      this.player.w / 2,
      this.player.h / 2
    );
    if (hit) {
      const reward = pickupCrystals(hit.type);
      this.pickupCrystals += reward;
      // Havadayken coin veya altın toplamak Buz Atılımı hakkını anında yeniler!
      const refreshed = !this.player.onGround && this.player.refreshDash();
      const isGold = hit.type === "gold";
      if (isGold) {
        this.goldsCollected++;
        this.particles.burst(hit.x, hit.y, "#ffd700", 11);
        this.shockwaves.spawn(hit.x, hit.y, "#ffd700", { maxR: 26, lineW: 2 });
        this.popups.add(refreshed ? `+${reward} ALTIN · ATILIM!` : "+" + reward + " ALTIN", "#ffd700", false);
      } else {
        this.coinsCollected++;
        this.particles.burst(hit.x, hit.y, "#a8e5f0", 7);
        this.shockwaves.spawn(hit.x, hit.y, "#a8e5f0", { maxR: 20, lineW: 1.6 });
        this.popups.add(refreshed ? `+${reward} · ATILIM!` : "+" + reward + " COİN", "#a8e5f0", false);
      }
      this.on.pickup?.(hit.type, reward);
    }

    // --- Sıcak Fenerler: dokununca çığı 2.5 saniye geri iter ve atılımı yeniler ---
    const lantern = this.tower.collectLantern(
      this.player.x,
      this.player.y,
      this.player.w / 2,
      this.player.h / 2
    );
    if (lantern) {
      this.stormPushTimer = STORM_PUSH_FRAMES;
      this.player.refreshDash();
      this.flash = { color: "#ff9f1c", alpha: 0.16 };
      this.particles.burst(lantern.x, lantern.y, "#ffb347", 16);
      this.shockwaves.spawn(lantern.x, lantern.y, "#ffb347", { maxR: 46, lineW: 2.6 });
      this.popups.add("FIRTINA İTİLDİ!", "#ffb347", false);
      this.on.lantern?.();
    }

    // --- Tek Kullanımlık Buz Kalkanı: düşüş anında 1 kez otomatik yukarı kurtarır ---
    const shield = this.tower.collectShield(
      this.player.x,
      this.player.y,
      this.player.w / 2,
      this.player.h / 2
    );
    if (shield) {
      const had = this.hasShield;
      this.hasShield = true;
      this.player.refreshDash();
      this.flash = { color: "#7ef2ff", alpha: 0.14 };
      this.particles.burst(shield.x, shield.y, "#7ef2ff", 16);
      this.shockwaves.spawn(shield.x, shield.y, "#7ef2ff", { maxR: 44, lineW: 2.4 });
      this.popups.add(had ? "KALKAN YENİLENDİ!" : "BUZ KALKANI!", "#7ef2ff", false);
      this.on.shield?.();
    }

    // --- Hız Kapısı (Portal Çifti): hızı koruyarak eş halkadan fırlatır ---
    if (this.portalCooldown > 0) this.portalCooldown--;
    if (this.portalCooldown === 0) {
      const portal = this.tower.hitPortal(
        this.player.x,
        this.player.y,
        this.player.w / 2,
        this.player.h / 2
      );
      if (portal) {
        this.particles.burst(portal.from.x, portal.from.y, "#c792ff", 14);
        this.shockwaves.spawn(portal.from.x, portal.from.y, "#c792ff", { maxR: 38, lineW: 2.4 });
        this.player.x = portal.to.x;
        this.player.y = portal.to.y;
        this.player.px = portal.to.x;
        this.player.py = portal.to.y;
        this.player.vy = Math.min(this.player.vy, -9.5);
        this.player.onGround = false;
        this.player.groundFloor = null;
        this.player.diving = false;
        this.player.jumpedThisAir = true;
        this.player.refreshDash();
        this.portalCooldown = PORTAL_COOLDOWN;
        this.shake = Math.max(this.shake, 4);
        this.flash = { color: "#c792ff", alpha: 0.15 };
        this.particles.burst(portal.to.x, portal.to.y, "#7ef2ff", 16);
        this.shockwaves.spawn(portal.to.x, portal.to.y, "#7ef2ff", { maxR: 44, lineW: 2.6 });
        this.popups.add("PORTAL GEÇİŞİ!", "#d4b3ff", false);
        this.on.portal?.();
      }
    }

    // --- combo süresi ---
    const expired = this.combo.tick();
    if (expired > 0) {
      this.bankCombo(expired, true);
    }

    // --- kamera: yalnızca yukarı, artı otomatik kaydırma ---
    const want = this.player.y - H * 0.62;
    if (want < this.camY) this.camY = want;

    if (this.continueFreezeFrames > 0) {
      // Devam sonrası 2 saniye boyunca ekran otomatik kaymaz
      this.continueFreezeFrames--;
      this.scrollSpeed = 0;
    } else if (this.stormPushTimer > 0) {
      // Sıcak Fener çığı geri itti: 2.5 saniye boyunca fırtına yükselmez
      this.stormPushTimer--;
      this.scrollSpeed *= 0.85;
    } else {
      // 10. kattan sonra sert basamak yerine yumuşak ve sürekli artan kayma hızı
      const floorsPast = Math.max(0, this.maxFloor - SCROLL_START_FLOOR);
      const target =
        this.maxFloor >= SCROLL_START_FLOOR
          ? Math.min(SCROLL_MAX, SCROLL_BASE + (floorsPast / STAGE_SIZE) * SCROLL_PER_STAGE)
          : 0;
      this.scrollSpeed += (target - this.scrollSpeed) * 0.02;
      this.camY -= this.scrollSpeed;
    }

    this.tower.recycle(this.camY);

    // --- hız çizgileri ---
    if (Math.abs(this.player.vx) > MAX_SPEED * 0.6 && Math.random() < 0.5) {
      this.speedLines.add(
        this.player.x - this.player.face * 16,
        this.player.y + (Math.random() - 0.5) * 26,
        -this.player.face
      );
    }

    // --- hareket hayalet izi (Buz Dalışı, Buz Atılımı, Yaylı fırlatma veya Duvar Zinciri) ---
    const highAction =
      this.player.diving ||
      (this.player.dashGlow || 0) > 0 ||
      this.player.vy < -15 ||
      ((this.player.wallChain || 0) >= 2 && (this.player.wallChainTimer || 0) > 0);
    if (highAction && this.frames % 3 === 0) {
      const ghostCol =
        (this.player.wallChain || 0) >= 2
          ? "#ffd98a"
          : (this.player.dashGlow || 0) > 0
            ? "#7ef2ff"
            : this.player.diving
              ? "#cdf2fa"
              : this.theme.ice[1];
      this.afterimages.spawn(this.player, ghostCol);
    }

    // --- kozmetik izi: hareket ederken oyuncunun arkasında hafif parçacık bırakır ---
    if (
      this.cosmetics.trail &&
      this.frames % 2 === 0 &&
      (Math.abs(this.player.vx) > 0.7 || Math.abs(this.player.vy) > 0.9)
    ) {
      this.trail.spawn(
        this.player.x - this.player.face * 6,
        this.player.y + 4,
        this.cosmetics.trail
      );
    }

    // --- öğretici ---
    if (this.tutorial.active) {
      const justFinished = this.tutorial.update(this, this.frames);
      if (justFinished) this.on.tutorialDone?.();
    }

    // --- düşerek ölüm (Buz Kalkanı varsa 1 kez otomatik yukarı fırlatıp kurtarır!) ---
    if (this.player.y - this.player.h / 2 > this.camY + H + 20) {
      if (this.hasShield) {
        this.hasShield = false;
        this.player.y = this.camY + H - 36;
        this.player.py = this.player.y;
        this.player.vy = SHIELD_RESCUE_VY;
        this.player.onGround = false;
        this.player.groundFloor = null;
        this.player.diving = false;
        this.player.jumpedThisAir = true;
        this.player.dashReady = true;
        this.player.spinAngle = 0.01;
        this.player.spinSpeed = (Math.PI * 2) / 18;
        this.stormPushTimer = Math.max(this.stormPushTimer, 45);
        this.shake = Math.max(this.shake, 7);
        this.flash = { color: "#7ef2ff", alpha: 0.28 };
        this.particles.burst(this.player.x, this.player.y, "#7ef2ff", 24);
        this.shockwaves.spawn(this.player.x, this.player.y, "#7ef2ff", { maxR: 60, lineW: 3 });
        this.popups.add("KALKAN KURTARDI!", "#7ef2ff", true);
        this.on.shieldSave?.();
      } else {
        this.die();
      }
    }

    this.decay();
  }

  handleLanding(floor, landPower) {
    const climbed = floor.n - this.player.jumpFrom;
    const result = this.combo.land(climbed);

    if (result && result.type === "tier") {
      this.popups.add(result.name, result.color, true);
      this.shake = Math.min(14, 4 + result.level);
      this.particles.burst(this.player.x, this.player.y + 14, result.color, Math.min(16, climbed * 2));
      this.on.comboTier?.(result);
    } else if (result && result.type === "break") {
      const bonus = this.combo.close();
      if (bonus > 0 || (this.combo.closedFloors || 0) > 0) {
        this.bankCombo(bonus, false);
      }
    }

    if (climbed >= 2) {
      this.score += climbed * (2 + this.combo.floors * 0.5);
    }

    if (floor.n > this.maxFloor) {
      this.score += floor.n - this.maxFloor;
      this.maxFloor = floor.n;

      // Canlı rekor çizgisi geçildiği an kutlama patlaması
      if (this.recordFloor > 0 && !this.recordBroken && this.maxFloor > this.recordFloor) {
        this.recordBroken = true;
        this.flash = { color: "#ffd700", alpha: 0.24 };
        this.particles.burst(this.player.x, this.player.y, "#ffd700", 16);
        this.particles.burst(this.player.x, this.player.y, "#a8e5f0", 10);
        this.shockwaves.spawn(this.player.x, this.player.y, "#ffd700", { maxR: 54, lineW: 2.8 });
        this.popups.add(
          this.mode === "daily" ? "GÜNÜN REKORU!" : "YENİ REKOR!",
          "#ffd700",
          true
        );
        this.on.newRecord?.(this.maxFloor);
      }

      const st = floorStyleFor(this.maxFloor);
      if (st.id !== this.floorStyleId) {
        this.floorStyleId = st.id;
        this.popups.add(st.name.toUpperCase() + " TABANI", st.accent, false);
      }

      // Her 50. katta Zirve Kemeri geçiş kutlaması
      const milestone = Math.floor(this.maxFloor / 50) * 50;
      if (milestone >= 50 && milestone > this.lastMilestone) {
        this.lastMilestone = milestone;
        this.flash = { color: "#ffd98a", alpha: 0.24 };
        this.particles.burst(this.player.x, this.player.y, "#ffd700", 18);
        this.particles.burst(this.player.x, this.player.y, "#a8e5f0", 14);
        this.shockwaves.spawn(this.player.x, this.player.y, "#ffd700", { maxR: 58, lineW: 2.8 });
        this.popups.add(`${milestone}. KAT ZİRVE KEMERİ!`, "#ffd98a", true);
        this.on.milestone?.(milestone);
      }

      // Her 75. katta Buz Şahini Altın Yağmuru etkinliği
      const falconMark = Math.floor(this.maxFloor / FALCON_STEP) * FALCON_STEP;
      if (falconMark >= FALCON_STEP && falconMark > this.lastFalconFloor) {
        this.lastFalconFloor = falconMark;
        const fromLeft = (falconMark / FALCON_STEP) % 2 === 1;
        this.falcon = {
          x: fromLeft ? -26 : W + 26,
          y: this.camY + 135,
          vx: fromLeft ? 4.3 : -4.3,
          dir: fromLeft ? 1 : -1,
          wing: 0,
          dropsLeft: 5,
          dropTimer: 10,
        };
        this.popups.add("BUZ ŞAHİNİ! ALTIN YAĞMURU!", "#ffd700", true);
        this.on.falcon?.(falconMark);
      }

      const th = themeFor(this.maxFloor);
      if (th.name !== this.themeName) {
        this.themeName = th.name;
        this.theme = th;
        this.flash = { color: th.ice[1], alpha: 0.22 };
        this.popups.add(th.name.toUpperCase() + " KATI", th.ice[1], true);
        this.on.themeChange?.(th);
      }
    }

    this.on.land?.(landPower, floorStyleFor(floor.n).id);
  }

  decay() {
    // Ölüm sonrası ilk ~0.36 sn parçacıklar yavaşlatılarak sinematik ağır çekim hissi verir
    if (this.deathSlowTimer > 0) {
      this.deathSlowTimer--;
      if (this.deathSlowTimer % 2 === 0) {
        this.particles.update();
        this.shockwaves.update();
      }
      this.popups.update();
      if (this.flash.alpha > 0.005) this.flash.alpha *= 0.92;
      else this.flash.alpha = 0;
      this.shake *= 0.9;
      return;
    }
    this.particles.update();
    this.popups.update();
    this.speedLines.update();
    this.trail.update();
    this.shockwaves.update();
    this.afterimages.update();
    if (this.flash.alpha > 0.005) this.flash.alpha *= 0.88;
    else this.flash.alpha = 0;
    this.shake *= 0.86;
  }
}
