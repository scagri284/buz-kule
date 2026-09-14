import {
  W, WALL, GROUND_Y, GAP, H,
  FLOOR_MAX_W, FLOOR_MIN_W, TIGHTEN_OVER, TIGHTEN_MAX_W, TIGHTEN_MIN_W,
} from "./config.js";

/**
 * Kuleyi üreten ve geri dönüştüren yapı.
 *
 * Katlar sonsuz: kamera yükseldikçe üstte yenileri doğar, altta kalanlar
 * diziden çıkar. Böylece bellek sabit kalır, 10.000. katta da 10. kattaki
 * kadar nesne tutulur.
 *
 * Genişlik yükseldikçe daralır ama alt sınır korunur — oyun zorlaşır,
 * imkânsızlaşmaz.
 */

export function floorY(n) {
  return GROUND_Y - n * GAP;
}

function makeFloor(n) {
  const tight = Math.min(n / TIGHTEN_OVER, 1);
  const maxW = FLOOR_MAX_W - tight * TIGHTEN_MAX_W;
  const minW = FLOOR_MIN_W - tight * TIGHTEN_MIN_W;
  const w = minW + Math.random() * (maxW - minW);
  const x = WALL + Math.random() * (W - WALL * 2 - w);
  return { n, x, w, y: floorY(n), ground: false };
}

export class Tower {
  constructor() {
    this.reset();
  }

  reset() {
    this.floors = [{ n: 0, x: 0, w: W, y: GROUND_Y, ground: true }];
    for (let i = 1; i <= 24; i++) this.floors.push(makeFloor(i));
  }

  /** Kameranın üstünde tampon kat bırak, altta kalanları at. */
  recycle(camY) {
    let top = this.floors[this.floors.length - 1];
    let guard = 0;
    while (top.y > camY - 300 && guard < 40) {
      this.floors.push(makeFloor(top.n + 1));
      top = this.floors[this.floors.length - 1];
      guard++;
    }
    while (this.floors.length > 2 && this.floors[0].y > camY + H + 240) {
      this.floors.shift();
    }
  }

  /**
   * Yalnızca düşerken ve yalnızca üst yüzeyden çarpışma.
   * prevBottom kontrolü "tünelleme"yi engeller: yüksek hızda bir kare
   * içinde katın içinden geçip altına düşmeyi.
   */
  collide(px, py, prevBottom, halfW, halfH) {
    const bottom = py + halfH;
    for (const f of this.floors) {
      if (prevBottom <= f.y + 2 && bottom >= f.y && px + halfW > f.x && px - halfW < f.x + f.w) {
        return f;
      }
    }
    return null;
  }
}
