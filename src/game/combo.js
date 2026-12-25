import { COMBO_TIERS, COMBO_WINDOW } from "./config.js";

/**
 * Combo, oyunun ödül motoru.
 *
 * Kural: tek bir zıplamayla 2+ kat çıkarsan combo başlar veya büyür.
 * Tek kat çıkarsan biter. Süre penceresi dolarsa da biter.
 * Puan kat sayısının karesiyle büyüdüğü için risk almak gerçekten değer.
 */

export function tierIndexFor(floors) {
  for (let i = 0; i < COMBO_TIERS.length; i++) {
    if (floors >= COMBO_TIERS[i][0]) return i;
  }
  return -1;
}

export class Combo {
  constructor() {
    this.reset();
  }

  reset() {
    this.floors = 0;
    this.jumps = 0;
    this.timer = 0;
    this.lastTier = -1;
    this.best = 0;
  }

  /** Aktif combo'yu sıfırlar ama bu oyundaki en iyi combo rekorunu korur. */
  clearActive() {
    this.floors = 0;
    this.jumps = 0;
    this.timer = 0;
    this.lastTier = -1;
  }

  get active() {
    return this.floors >= 2;
  }

  get progress() {
    return this.timer / COMBO_WINDOW;
  }

  get tier() {
    return tierIndexFor(this.floors);
  }

  get color() {
    const t = this.tier;
    return t === -1 ? COMBO_TIERS[COMBO_TIERS.length - 1][2] : COMBO_TIERS[t][2];
  }

  /**
   * Bir inişte çağrılır.
   * @returns {null | {type:'tier', name, color, level} }
   */
  land(climbed) {
    if (climbed < 2) return { type: "break" };

    this.floors += climbed;
    this.jumps += 1;
    this.timer = COMBO_WINDOW;
    if (this.floors > this.best) this.best = this.floors;

    const t = this.tier;
    if (t !== -1 && t !== this.lastTier) {
      this.lastTier = t;
      return {
        type: "tier",
        name: COMBO_TIERS[t][1],
        color: COMBO_TIERS[t][2],
        index: t,
        level: COMBO_TIERS.length - t,
      };
    }
    return null;
  }

  tick() {
    if (this.floors > 0) {
      this.timer--;
      if (this.timer <= 0) return this.close();
    }
    return 0;
  }

  /** @returns kapanışta kazanılan bonus puan */
  close() {
    const bonus = this.floors >= 2 ? this.floors * this.floors * 0.9 : 0;
    const closed = this.floors;
    this.floors = 0;
    this.jumps = 0;
    this.timer = 0;
    this.lastTier = -1;
    this.closedFloors = closed;
    return bonus;
  }
}
