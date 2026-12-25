import {
  W, WALL, GROUND_Y, GAP, H,
  FLOOR_MAX_W, FLOOR_MIN_W, FLOOR_MAX_DX, TIGHTEN_OVER, TIGHTEN_MAX_W, TIGHTEN_MIN_W,
  SPECIAL_FLOORS, SHIELD_FROM_FLOOR, SHIELD_EVERY, PORTAL_FROM_FLOOR, PORTAL_EVERY,
  MAGNET_FROM_FLOOR, MAGNET_EVERY,
} from "./config.js";
import { PICKUP_CHANCE } from "./economy.js";

/**
 * Kuleyi üreten ve geri dönüştüren yapı.
 *
 * Katlar sonsuz: kamera yükseldikçe üstte yenileri doğar, altta kalanlar
 * diziden çıkar. Böylece bellek sabit kalır, 10.000. katta da 10. kattaki
 * kadar nesne tutulur.
 *
 * Günün Kulesi modunda tarihten üretilen sabit tohum (PRNG) kullanılarak
 * herkesin birebir aynı kat ve altın dizilimini oynaması sağlanır.
 */

/** Tarih dizesinden ("2026-12-25") deterministik 32-bit tohum üretir. */
export function seedFromDate(dateStr) {
  let h = 2166136261 >>> 0;
  const s = String(dateStr || "daily");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

/** Deterministik rastgele sayı üreteci (mulberry32). */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function floorY(n) {
  return GROUND_Y - n * GAP;
}

/** Katın üstünde duran toplanabilir altın veya coin üretir (isteğe bağlı). */
function makePickup(n, x, w, y, rng) {
  if (n < PICKUP_CHANCE.minFloor) return null;

  let type = null;
  if (n % PICKUP_CHANCE.goldEvery === 0) {
    type = "gold";
  } else {
    const r = rng();
    if (r < PICKUP_CHANCE.gold) type = "gold";
    else if (r < PICKUP_CHANCE.gold + PICKUP_CHANCE.coin) type = "coin";
  }
  if (!type) return null;

  // Dar katlarda ortada, geniş katlarda güvenli kenar payıyla yerleştir
  const margin = Math.min(18, w * 0.3);
  const span = Math.max(0, w - margin * 2);
  const px = x + margin + rng() * span;
  const r = type === "gold" ? 9 : 7.5;
  return { type, x: px, y: y - r - 7, r, collected: false, phase: rng() * Math.PI * 2 };
}

/** Katın özel tipini belirler: normal, spring (yaylı), cracked (çatlak), moving (kayar). */
function pickFloorKind(n, prevFloor, rng) {
  if (n === 0 || n % 50 === 0 || n < SPECIAL_FLOORS.springFrom) return "normal";
  const r = rng();
  let acc = 0;

  if (n >= SPECIAL_FLOORS.springFrom) {
    acc += SPECIAL_FLOORS.springChance;
    if (r < acc && prevFloor?.kind !== "spring") return "spring";
  }
  if (n >= SPECIAL_FLOORS.crackedFrom) {
    acc += SPECIAL_FLOORS.crackedChance;
    // Üst üste iki çatlak buz çıkmasın ki oyuncu sıkışmasın
    if (r < acc && prevFloor?.kind !== "cracked") return "cracked";
  }
  if (n >= SPECIAL_FLOORS.movingFrom) {
    acc += SPECIAL_FLOORS.movingChance;
    if (r < acc) return "moving";
  }
  return "normal";
}

function makeFloor(n, prevFloor = null, rng = Math.random) {
  const tight = Math.min(n / TIGHTEN_OVER, 1);
  // İlk 15 katta ısınma için biraz daha rahat platform genişliği
  const warmupBonus = n <= 15 ? (1 - (n - 1) / 15) * 24 : 0;
  const maxW = Math.min(W - WALL * 2 - 20, FLOOR_MAX_W - tight * TIGHTEN_MAX_W + warmupBonus);
  const minW = Math.min(maxW, FLOOR_MIN_W - tight * TIGHTEN_MIN_W + warmupBonus);
  // Her 50. kat "Zirve Kemeri" olarak daha geniş ve görkemli üretilir
  const w = n > 0 && n % 50 === 0 ? Math.max(168, minW + rng() * (maxW - minW)) : minW + rng() * (maxW - minW);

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
  const x = minX + rng() * Math.max(0, maxX - minX);
  const y = floorY(n);
  const kind = pickFloorKind(n, prevFloor, rng);

  // Kayar katlar için yumuşak yatay hız
  let mvx = 0;
  if (kind === "moving") {
    const spd =
      SPECIAL_FLOORS.movingSpeedMin +
      rng() * (SPECIAL_FLOORS.movingSpeedMax - SPECIAL_FLOORS.movingSpeedMin);
    mvx = rng() < 0.5 ? spd : -spd;
  }

  return {
    n,
    x,
    prevX: x,
    w,
    y,
    ground: false,
    kind,
    mvx,
    cracking: false,
    crackTimer: SPECIAL_FLOORS.crackFrames,
    broken: false,
    springBounce: 0,
    landDip: 0, // inişte hafif esneme animasyonu
    pickup: makePickup(n, x, w, y, rng),
  };
}

/** İki kat arasında havada kavis şeklinde dizili 3'lü altın/coin yayını üretir. */
function makeAerialArc(n, rng) {
  if (n < 6 || n % 7 !== 0) return null;
  const cx = WALL + 72 + rng() * (W - WALL * 2 - 144);
  const baseY = floorY(n) - GAP * 0.55;
  const dir = rng() < 0.5 ? 1 : -1;
  const span = 52;
  const peak = 26;
  const items = [
    { type: "coin", x: cx - span * dir, y: baseY, r: 7.5, collected: false, phase: rng() * 6 },
    { type: "gold", x: cx, y: baseY - peak, r: 9, collected: false, phase: rng() * 6 },
    { type: "coin", x: cx + span * dir, y: baseY, r: 7.5, collected: false, phase: rng() * 6 },
  ];
  return { n, y: baseY, items };
}

/** Kulede fırtınayı geri iten Sıcak Fener üretir (14. kattan sonra her 12 katta bir). */
function makeLantern(n, rng) {
  if (n < 14 || (n - 14) % 12 !== 0) return null;
  const x = WALL + 52 + rng() * (W - WALL * 2 - 104);
  const y = floorY(n) - 34;
  return { n, x, y, r: 12, collected: false, phase: rng() * Math.PI * 2 };
}

/** Kulenin kenarında yukarı süzülme sağlayan Dikey Rüzgâr Sütunu üretir (22. kattan sonra). */
function makeUpdraft(n, rng) {
  if (n < 22 || (n - 22) % 16 !== 0) return null;
  const w = 66;
  const h = GAP * 3.4;
  const onLeft = rng() < 0.5;
  const x = onLeft ? WALL + 10 : W - WALL - 10 - w;
  const bottomY = floorY(n);
  return { n, x, y: bottomY - h, w, h, bottomY, phase: rng() * Math.PI * 2 };
}

/** 20. kattan sonra nadir çıkan, 8 sn boyunca yakındaki altınları çeken Buz Mıknatısı. */
function makeMagnet(n, rng) {
  if (n < MAGNET_FROM_FLOOR || (n - MAGNET_FROM_FLOOR) % MAGNET_EVERY !== 0) return null;
  const x = WALL + 56 + rng() * (W - WALL * 2 - 112);
  const y = floorY(n) - 34;
  return { n, x, y, r: 11.5, collected: false, phase: rng() * Math.PI * 2 };
}

/** 25. kattan sonra nadir çıkan, 1 kez düşüşten kurtaran Buz Kalkanı kristali üretir. */
function makeShield(n, rng) {
  if (n < SHIELD_FROM_FLOOR || (n - SHIELD_FROM_FLOOR) % SHIELD_EVERY !== 0) return null;
  const x = WALL + 58 + rng() * (W - WALL * 2 - 116);
  const y = floorY(n) - 36;
  return { n, x, y, r: 12, collected: false, phase: rng() * Math.PI * 2 };
}

/** 45. kattan sonra çıkan bağlı Hız Kapısı / Portal çifti üretir. */
function makePortalPair(n, rng) {
  if (n < PORTAL_FROM_FLOOR || (n - PORTAL_FROM_FLOOR) % PORTAL_EVERY !== 0) return null;
  const leftFirst = rng() < 0.5;
  const ax = leftFirst ? WALL + 44 : W - WALL - 44;
  const bx = leftFirst ? W - WALL - 44 : WALL + 44;
  const ay = floorY(n) - 34;
  const by = floorY(n + 1) - 34;
  return {
    n,
    y: ay,
    a: { x: ax, y: ay, r: 15 },
    b: { x: bx, y: by, r: 15 },
    phase: rng() * Math.PI * 2,
  };
}

export class Tower {
  constructor() {
    this.rng = Math.random;
    this.seed = null;
    this.reset();
  }

  reset(seed = null) {
    this.seed = seed;
    this.rng = seed !== null ? mulberry32(seed) : Math.random;
    this.arcs = [];
    this.lanterns = [];
    this.updrafts = [];
    this.shields = [];
    this.portals = [];
    this.magnets = [];
    this.bonusDrops = []; // Buz Şahini'nin havaya bıraktığı tekil altınlar
    this.floors = [
      {
        n: 0, x: 0, prevX: 0, w: W, y: GROUND_Y,
        ground: true, kind: "normal", mvx: 0,
        cracking: false, crackTimer: 0, broken: false, springBounce: 0, landDip: 0, pickup: null,
      },
    ];
    for (let i = 1; i <= 24; i++) {
      this.floors.push(makeFloor(i, this.floors[this.floors.length - 1], this.rng));
      const arc = makeAerialArc(i, this.rng);
      if (arc) this.arcs.push(arc);
      const lan = makeLantern(i, this.rng);
      if (lan) this.lanterns.push(lan);
      const up = makeUpdraft(i, this.rng);
      if (up) this.updrafts.push(up);
      const sh = makeShield(i, this.rng);
      if (sh) this.shields.push(sh);
      const pt = makePortalPair(i, this.rng);
      if (pt) this.portals.push(pt);
      const mg = makeMagnet(i, this.rng);
      if (mg) this.magnets.push(mg);
    }
  }

  /** Kameranın üstünde tampon kat bırak, altta kalanları at. */
  recycle(camY) {
    let top = this.floors[this.floors.length - 1];
    let guard = 0;
    while (top.y > camY - 300 && guard < 40) {
      const nextN = top.n + 1;
      this.floors.push(makeFloor(nextN, top, this.rng));
      const arc = makeAerialArc(nextN, this.rng);
      if (arc) this.arcs.push(arc);
      const lan = makeLantern(nextN, this.rng);
      if (lan) this.lanterns.push(lan);
      const up = makeUpdraft(nextN, this.rng);
      if (up) this.updrafts.push(up);
      const sh = makeShield(nextN, this.rng);
      if (sh) this.shields.push(sh);
      const pt = makePortalPair(nextN, this.rng);
      if (pt) this.portals.push(pt);
      const mg = makeMagnet(nextN, this.rng);
      if (mg) this.magnets.push(mg);
      top = this.floors[this.floors.length - 1];
      guard++;
    }
    while (this.floors.length > 2 && this.floors[0].y > camY + H + 240) {
      this.floors.shift();
    }
    while (this.arcs.length > 0 && this.arcs[0].y > camY + H + 240) {
      this.arcs.shift();
    }
    while (this.lanterns.length > 0 && this.lanterns[0].y > camY + H + 240) {
      this.lanterns.shift();
    }
    while (this.updrafts.length > 0 && this.updrafts[0].y > camY + H + 240) {
      this.updrafts.shift();
    }
    while (this.shields.length > 0 && this.shields[0].y > camY + H + 240) {
      this.shields.shift();
    }
    while (this.portals.length > 0 && this.portals[0].y > camY + H + 240) {
      this.portals.shift();
    }
    while (this.magnets.length > 0 && this.magnets[0].y > camY + H + 240) {
      this.magnets.shift();
    }
    while (this.bonusDrops.length > 0 && this.bonusDrops[0].y > camY + H + 240) {
      this.bonusDrops.shift();
    }
  }

  /**
   * Her 60Hz karede kayar katları hareket ettirir ve çatlak buzların süresini işler.
   * @returns {Array} bu karede kırılan çatlak katların listesi
   */
  update() {
    const justBroken = [];
    for (const f of this.floors) {
      f.prevX = f.x;
      if (f.springBounce > 0.01) f.springBounce *= 0.82;
      else f.springBounce = 0;
      if (f.landDip > 0.05) f.landDip *= 0.76;
      else f.landDip = 0;

      if (f.kind === "moving" && f.mvx !== 0) {
        f.x += f.mvx;
        const leftBound = WALL + 6;
        const rightBound = W - WALL - 6 - f.w;
        if (f.x <= leftBound) {
          f.x = leftBound;
          f.mvx = Math.abs(f.mvx);
        } else if (f.x >= rightBound) {
          f.x = rightBound;
          f.mvx = -Math.abs(f.mvx);
        }
        // Üstündeki toplanmamış coin/altın da katla birlikte kayar
        if (f.pickup && !f.pickup.collected) {
          f.pickup.x += f.x - f.prevX;
        }
      }

      if (f.kind === "cracked" && f.cracking && !f.broken) {
        f.crackTimer--;
        if (f.crackTimer <= 0) {
          f.broken = true;
          justBroken.push(f);
        }
      }
    }
    return justBroken;
  }

  /**
   * Yalnızca düşerken ve yalnızca üst yüzeyden çarpışma.
   * Yatay genişlik karakterin gerçek gövde/ayak genişliğine (7.5px) göre
   * tutulur ki bloğun dışında boşlukta havada durma hissi olmasın.
   */
  collide(px, py, prevBottom, halfW, halfH) {
    const bottom = py + halfH;
    const footHalf = Math.min(halfW, 7.5);
    for (const f of this.floors) {
      if (f.broken) continue;
      if (
        prevBottom <= f.y + 3 &&
        bottom >= f.y &&
        px + footHalf > f.x &&
        px - footHalf < f.x + f.w
      ) {
        return f;
      }
    }
    return null;
  }

  /**
   * Devam etme durumunda oyuncunun güvenle doğacağı geniş ve sağlam bir kat hazırlar.
   */
  ensureSafeContinueFloor(targetN) {
    const n = Math.max(1, Math.floor(Number(targetN) || 1));
    const safeX = WALL + 16;
    const safeW = W - WALL * 2 - 32; // duvarlar arasında neredeyse tam genişlik
    let floor = this.floors.find((f) => f.n === n);
    if (floor) {
      floor.x = safeX;
      floor.prevX = safeX;
      floor.w = safeW;
      floor.kind = "normal";
      floor.mvx = 0;
      floor.cracking = false;
      floor.broken = false;
      floor.pickup = null;
      floor.safeContinue = true;
    } else {
      floor = {
        n,
        x: safeX,
        prevX: safeX,
        w: safeW,
        y: floorY(n),
        ground: false,
        kind: "normal",
        mvx: 0,
        cracking: false,
        crackTimer: 0,
        broken: false,
        springBounce: 0,
        pickup: null,
        safeContinue: true,
      };
      this.floors.push(floor);
      this.floors.sort((a, b) => a.n - b.n);
    }
    return floor;
  }

  /**
   * Oyuncunun tam altındaki en yakın kata olan dikey mesafeyi döndürür.
   * İnmek üzereyken zıplama toleransını Buz Atılımı'ndan ayırmak için kullanılır.
   */
  distanceBelow(px, feetY, halfW) {
    let best = Infinity;
    const footHalf = Math.min(halfW, 7.5);
    for (const f of this.floors) {
      if (f.broken) continue;
      if (px + footHalf > f.x && px - footHalf < f.x + f.w) {
        const d = f.y - feetY;
        if (d >= -2 && d < best) best = d;
      }
    }
    return best;
  }

  /** Oyuncunun değdiği Sıcak Fener'i yalnızca bir kez toplar. */
  collectLantern(px, py, halfW, halfH) {
    for (const l of this.lanterns) {
      if (l.collected) continue;
      const dx = Math.abs(px - l.x);
      const dy = Math.abs(py - l.y);
      if (dx <= halfW + l.r + 5 && dy <= halfH + l.r + 5) {
        l.collected = true;
        return l;
      }
    }
    return null;
  }

  /** Oyuncu şu an bir Dikey Rüzgâr Sütunu içinde mi? */
  inUpdraft(px, py) {
    for (const u of this.updrafts) {
      if (px >= u.x && px <= u.x + u.w && py >= u.y && py <= u.bottomY) {
        return u;
      }
    }
    return null;
  }

  /** Oyuncunun değdiği tek kullanımlık Buz Kalkanı'nı yalnızca bir kez toplar. */
  collectShield(px, py, halfW, halfH) {
    for (const s of this.shields) {
      if (s.collected) continue;
      if (Math.abs(px - s.x) <= halfW + s.r + 5 && Math.abs(py - s.y) <= halfH + s.r + 5) {
        s.collected = true;
        return s;
      }
    }
    return null;
  }

  /** Oyuncu bir Hız Kapısı (Portal) halkasına değdiyse giriş ve çıkış noktalarını döndürür. */
  hitPortal(px, py, halfW, halfH) {
    for (const p of this.portals) {
      if (Math.abs(px - p.a.x) <= halfW + p.a.r && Math.abs(py - p.a.y) <= halfH + p.a.r) {
        return { pair: p, from: p.a, to: p.b };
      }
      if (Math.abs(px - p.b.x) <= halfW + p.b.r && Math.abs(py - p.b.y) <= halfH + p.b.r) {
        return { pair: p, from: p.b, to: p.a };
      }
    }
    return null;
  }

  /** Buz Şahini'nin bıraktığı tekil bonus altını havaya ekler. */
  addBonusGold(x, y) {
    this.bonusDrops.push({
      type: "gold",
      x,
      y,
      r: 9,
      collected: false,
      phase: this.rng() * Math.PI * 2,
    });
  }

  /** Oyuncunun değdiği Buz Mıknatısı'nı yalnızca bir kez toplar. */
  collectMagnet(px, py, halfW, halfH) {
    for (const m of this.magnets) {
      if (m.collected) continue;
      if (Math.abs(px - m.x) <= halfW + m.r + 5 && Math.abs(py - m.y) <= halfH + m.r + 5) {
        m.collected = true;
        return m;
      }
    }
    return null;
  }

  /** Mıknatıs aktifken yarıçap içindeki tüm coin ve altınları oyuncuya doğru çeker. */
  pullPickups(px, py, radius) {
    const pull = (p) => {
      if (!p || p.collected) return;
      const dx = px - p.x;
      const dy = py - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist <= radius) {
        const spd = 4.2 + (1 - dist / radius) * 6.5;
        p.x += (dx / dist) * Math.min(spd, dist);
        p.y += (dy / dist) * Math.min(spd, dist);
      }
    };
    for (const f of this.floors) pull(f.pickup);
    for (const arc of this.arcs) for (const p of arc.items) pull(p);
    for (const p of this.bonusDrops) pull(p);
  }

  /**
   * Oyuncunun değdiği blok, havadaki 3'lü kavis veya Şahin bonus ödülünü alır.
   * Aynı ödül asla iki kez toplanamaz.
   */
  collectPickup(px, py, halfW, halfH) {
    for (const f of this.floors) {
      const p = f.pickup;
      if (!p || p.collected) continue;
      const dx = Math.abs(px - p.x);
      const dy = Math.abs(py - p.y);
      if (dx <= halfW + p.r + 3 && dy <= halfH + p.r + 3) {
        p.collected = true;
        return { type: p.type, x: p.x, y: p.y, floorN: f.n, aerial: false };
      }
    }
    for (const arc of this.arcs) {
      for (const p of arc.items) {
        if (p.collected) continue;
        const dx = Math.abs(px - p.x);
        const dy = Math.abs(py - p.y);
        if (dx <= halfW + p.r + 5 && dy <= halfH + p.r + 5) {
          p.collected = true;
          return { type: p.type, x: p.x, y: p.y, floorN: arc.n, aerial: true };
        }
      }
    }
    for (const p of this.bonusDrops) {
      if (p.collected) continue;
      const dx = Math.abs(px - p.x);
      const dy = Math.abs(py - p.y);
      if (dx <= halfW + p.r + 5 && dy <= halfH + p.r + 5) {
        p.collected = true;
        return { type: p.type, x: p.x, y: p.y, floorN: 0, aerial: true };
      }
    }
    return null;
  }
}
