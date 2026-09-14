import {
  H, GROUND_Y, MAX_SPEED,
  SCROLL_START_FLOOR, SCROLL_BASE, SCROLL_PER_STAGE, STAGE_SIZE,
  COMBO_TIERS, themeFor,
} from "./config.js";
import { Player } from "./player.js";
import { Tower } from "./tower.js";
import { Combo } from "./combo.js";
import { Particles, Popups, SpeedLines } from "./particles.js";
import { Tutorial } from "./tutorial.js";
import { getCharacter, DEFAULT_CHARACTER } from "./characters.js";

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
    this.on = handlers;
    this.state = STATE.MENU;
    this.character = getCharacter(DEFAULT_CHARACTER);
    this.tutorial = new Tutorial(false);
    this.reset();
  }

  setCharacter(char) {
    this.character = char;
    this.player.setCharacter(char);
  }

  reset() {
    this.player.reset();
    this.player.setCharacter(this.character);
    this.tower.reset();
    this.combo.reset();
    this.particles.clear();
    this.popups.clear();
    this.speedLines.clear();

    this.camY = GROUND_Y - H + 80;
    this.scrollSpeed = 0;
    this.shake = 0;
    this.maxFloor = 0;
    this.score = 0;
    this.frames = 0;
    this.theme = themeFor(0);
    this.themeName = this.theme.name;
    this.tutorialBigJump = false;
  }

  start(withTutorial = false) {
    this.reset();
    this.tutorial = new Tutorial(withTutorial);
    this.state = STATE.PLAY;
  }

  pause() {
    if (this.state === STATE.PLAY) this.state = STATE.PAUSED;
  }
  unpause() {
    if (this.state === STATE.PAUSED) this.state = STATE.PLAY;
  }

  die() {
    if (this.state !== STATE.PLAY) return;
    this.state = STATE.DEAD;
    this.shake = 16;
    this.particles.burst(this.player.x, this.player.y, "#ff5a5f", 26);
    this.on.death?.({
      floor: this.maxFloor,
      score: Math.floor(this.score),
      combo: this.combo.best,
      jumps: this.player.jumpCount,
      wallBounces: this.player.wallBounces,
      maxJumpPower: this.player.maxJumpPower,
    });
  }

  /** Müzik yoğunluğu ve arka plan için 0..1 ilerleme. */
  get intensity() {
    return Math.min(this.maxFloor / 250, 1);
  }

  update() {
    if (this.state !== STATE.PLAY) {
      this.decay();
      return;
    }
    this.frames++;

    const ev = { jumped: null, wallHit: null, landedOn: null, landPower: 0 };
    this.player.update(this.input, this.tower, ev);

    // --- olayları ses/titreşim katmanına ilet ---
    if (ev.jumped !== null) {
      this.particles.burst(this.player.x, this.player.y + this.player.h / 2, this.theme.ice[1], 4 + Math.round(ev.jumped * 8));
      if (ev.jumped > 0.55) this.tutorialBigJump = true;
      this.on.jump?.(ev.jumped);
    }
    if (ev.wallHit !== null) {
      this.shake = Math.max(this.shake, ev.wallHit * 4.2);
      this.particles.burst(this.player.x, this.player.y, this.theme.ice[2], 5);
      this.on.wall?.(ev.wallHit);
    }
    if (ev.landedOn) {
      this.handleLanding(ev.landedOn, ev.landPower);
    }

    // --- combo süresi ---
    const expired = this.combo.tick();
    if (expired > 0) {
      this.score += expired;
      this.on.comboEnd?.(this.combo.closedFloors);
      if (this.combo.closedFloors >= 5) {
        this.popups.add("+" + Math.round(expired), COMBO_TIERS[COMBO_TIERS.length - 1][2], false);
      }
    }

    // --- kamera: yalnızca yukarı, artı otomatik kaydırma ---
    const want = this.player.y - H * 0.62;
    if (want < this.camY) this.camY = want;

    const stage = Math.floor(this.maxFloor / STAGE_SIZE);
    const target = this.maxFloor >= SCROLL_START_FLOOR ? SCROLL_BASE + stage * SCROLL_PER_STAGE : 0;
    this.scrollSpeed += (target - this.scrollSpeed) * 0.02;
    this.camY -= this.scrollSpeed;

    this.tower.recycle(this.camY);

    // --- hız çizgileri ---
    if (Math.abs(this.player.vx) > MAX_SPEED * 0.6 && Math.random() < 0.5) {
      this.speedLines.add(
        this.player.x - this.player.face * 16,
        this.player.y + (Math.random() - 0.5) * 26,
        -this.player.face
      );
    }

    // --- öğretici ---
    if (this.tutorial.active) {
      const justFinished = this.tutorial.update(this, this.frames);
      if (justFinished) this.on.tutorialDone?.();
    }

    // --- düşerek ölüm ---
    if (this.player.y - this.player.h / 2 > this.camY + H + 20) this.die();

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
      if (bonus > 0) {
        this.score += bonus;
        this.on.comboEnd?.(this.combo.closedFloors);
      }
    }

    if (climbed >= 2) {
      this.score += climbed * (2 + this.combo.floors * 0.5);
    }

    if (floor.n > this.maxFloor) {
      this.score += floor.n - this.maxFloor;
      this.maxFloor = floor.n;

      const th = themeFor(this.maxFloor);
      if (th.name !== this.themeName) {
        this.themeName = th.name;
        this.theme = th;
        this.popups.add(th.name.toUpperCase() + " KATI", th.ice[1], true);
        this.on.themeChange?.(th);
      }
    }

    this.on.land?.(landPower);
  }

  decay() {
    this.particles.update();
    this.popups.update();
    this.speedLines.update();
    this.shake *= 0.86;
  }
}
