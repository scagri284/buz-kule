import {
  W, WALL, GROUND_Y, GAP, H,
  FLOOR_MAX_W, FLOOR_MIN_W, FLOOR_MAX_DX, TIGHTEN_OVER, TIGHTEN_MAX_W, TIGHTEN_MIN_W,
} from "./config.js";
import { PICKUP_CHANCE } from "./economy.js";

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

/** Katın üstünde duran toplanabilir altın veya coin üretir (isteğe bağlı). */
function makePickup(n, x, w, y) {
  if (n < PICKUP_CHANCE.minFloor) return null;

  let type = null;
  if (n % PICKUP_CHANCE.goldEvery === 0) {
    type = "gold";
  } else {
    const r = Math.random();
    if (r < PICKUP_CHANCE.gold) type = "gold";
    else if (r < PICKUP_CHANCE.gold + PICKUP_CHANCE.coin) type = "coin";
  }
  if (!type) return null;

  // Dar katlarda ortada, geniş katlarda güvenli kenar payıyla yerleştir
  const margin = Math.min(18, w * 0.3);
  const span = Math.max(0, w - margin * 2);
  const px = x + margin + Math.random() * span;
  const r = type === "gold" ? 9 : 7.5;
  return { type, x: px, y: y - r - 7, r, collected: false, phase: Math.random() * Math.PI * 2 };
}

function makeFloor(n, prevFloor = null) {
  const tight = Math.min(n / TIGHTEN_OVER, 1);
  // İlk 15 katta ısınma için biraz daha rahat platform genişliği
  const warmupBonus = n <= 15 ? (1 - (n - 1) / 15) * 24 : 0;
  const maxW = Math.min(W - WALL * 2 - 20, FLOOR_MAX_W - tight * TIGHTEN_MAX_W + warmupBonus);
  const minW = Math.min(maxW, FLOOR_MIN_W - tight * TIGHTEN_MIN_W + warmupBonus);
  const w = minW + Math.random() * (maxW - minW);

  // Ardışık katların ulaşılabilir yatay mesafede kalmasını sağla
  let minX = WALL;
  let maxX = W - WALL - w;
  if (prevFloor && !prevFloor.ground) {
    const prevCenter = prevFloor.x + prevFloor.w / 2;
    minX = Math.max(WALL, prevCenter - FLOOR_MAX_DX - w / 2);
    maxX = Math.min(W - WALL - w, prevCenter + FLOOR_MAX_DX - w / 2);
    if (minX > maxX) {
      minX = WALL;
      maxX = W - WALL - w;
    }
  }
  const x = minX + Math.random() * Math.max(0, maxX - minX);
  const y = floorY(n);
  return { n, x, w, y, ground: false, pickup: makePickup(n, x, w, y) };
}

export class Tower {
  constructor() {
    this.reset();
  }

  reset() {
    this.floors = [{ n: 0, x: 0, w: W, y: GROUND_Y, ground: true }];
    for (let i = 1; i <= 24; i++) {
      this.floors.push(makeFloor(i, this.floors[this.floors.length - 1]));
    }
  }

  /** Kameranın üstünde tampon kat bırak, altta kalanları at. */
  recycle(camY) {
    let top = this.floors[this.floors.length - 1];
    let guard = 0;
    while (top.y > camY - 300 && guard < 40) {
      this.floors.push(makeFloor(top.n + 1, top));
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
    const edgePad = 3; // kenara ayak ucuyla temas eden inişlerde küçük tolerans
    for (const f of this.floors) {
      if (
        prevBottom <= f.y + 3 &&
        bottom >= f.y &&
        px + halfW + edgePad > f.x &&
        px - halfW - edgePad < f.x + f.w
      ) {
        return f;
      }
    }
    return null;
  }

  /**
   * Devam etme durumunda oyuncunun güvenle doğacağı geniş bir kat hazırlar.
   */
  ensureSafeContinueFloor(targetN) {
    const n = Math.max(1, Math.floor(Number(targetN) || 1));
    const safeX = WALL + 16;
    const safeW = W - WALL * 2 - 32; // duvarlar arasında neredeyse tam genişlik
    let floor = this.floors.find((f) => f.n === n);
    if (floor) {
      floor.x = safeX;
      floor.w = safeW;
      floor.pickup = null;
      floor.safeContinue = true;
    } else {
      floor = {
        n,
        x: safeX,
        w: safeW,
        y: floorY(n),
        ground: false,
        pickup: null,
        safeContinue: true,
      };
      this.floors.push(floor);
      this.floors.sort((a, b) => a.n - b.n);
    }
    return floor;
  }

  /**
   * Oyuncunun değdiği toplanabilir coin veya altını alır.
   * Aynı ödül asla iki kez toplanamaz.
   */
  collectPickup(px, py, halfW, halfH) {
    for (const f of this.floors) {
      const p = f.pickup;
      if (!p || p.collected) continue;
      // Oyuncu kutusu ile dairesel coin arasında cömert ve doğal temas kontrolü
      const dx = Math.abs(px - p.x);
      const dy = Math.abs(py - p.y);
      if (dx <= halfW + p.r + 3 && dy <= halfH + p.r + 3) {
        p.collected = true;
        return { type: p.type, x: p.x, y: p.y, floorN: f.n };
      }
    }
    return null;
  }
}
