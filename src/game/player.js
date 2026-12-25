import {
  W, WALL, GROUND_Y, GRAV, ACCEL, AIR_ACCEL_MULT, BRAKE_MULT,
  MAX_SPEED, FRIC_GND, FRIC_AIR,
  JUMP_BASE, JUMP_SPEED, JUMP_BUFFER_FRAMES, COYOTE_FRAMES,
  DROP_SPEED, DROP_BOOST_WINDOW, DROP_JUMP_BONUS, SPECIAL_FLOORS,
  DASH_MIN_AIR_FRAMES, DASH_VX, DASH_VY, DASH_MAX_VY, UPDRAFT_LIFT, UPDRAFT_MAX_VY,
  WALL_KEEP, WALL_CHAIN_WINDOW, WALL_OVERDRIVE_KEEP, MAX_FALL,
} from "./config.js";

/**
 * Oyuncu fiziği.
 *
 * Oyunun tek kuralı burada:  zıplama gücü = JUMP_BASE + |vx| * JUMP_SPEED
 * Yani yükseğe çıkmanın tek yolu önce yatayda hızlanmak. Duvardan sekmek
 * de bu yüzden var — dar bir alanda hız biriktirmenin yolu.
 */

const NEUTRAL = { accel: 1, maxSpeed: 1, jump: 1, gndFriction: 1, airFriction: 1 };

export class Player {
  constructor() {
    this.w = 22;
    this.h = 30;
    this.mods = NEUTRAL;
    this.look = null;
    this.reset();
  }

  /**
   * Karakterin fizik çarpanlarını uygular.
   * Sürtünme çarpanı doğrudan değil, 1'e olan uzaklık üzerinden ölçekleniyor:
   * 0.905 * 1.04 = 0.941 gibi bir değer "biraz daha kaygan" demek, ama
   * 1'i geçerse hızlanan bir cisim oluşur. Bu yüzden 0.995'te kırpılıyor.
   */
  setCharacter(char) {
    this.mods = { ...NEUTRAL, ...(char?.mods || {}) };
    this.look = char?.look || null;
    this.maxSpeed = MAX_SPEED * this.mods.maxSpeed;
    this.gndFriction = Math.min(FRIC_GND * this.mods.gndFriction, 0.985);
    this.airFriction = Math.min(FRIC_AIR * this.mods.airFriction, 0.995);

    // Yerdeki denge hızı: v = a·f / (1−f)
    // Sürtünme her karede hızı kırptığı için yerde ulaşılabilecek bir tavan
    // var ve bu tavan MAX_SPEED'in çok altında. `power` bu gerçek tavana
    // göre ölçülüyor — aksi halde hız çubuğu hiç dolmaz ve "tam hızda zıpla"
    // türü hedefler ulaşılamaz olur. Zıplama yüksekliği hâlâ ham hıza bağlı,
    // yani hızlı karakter yine daha yükseğe çıkıyor.
    const a = ACCEL * this.mods.accel;
    const terminal = (a * this.gndFriction) / (1 - this.gndFriction);
    this.groundTerminal = Math.max(0.001, Math.min(this.maxSpeed, terminal));
  }

  reset() {
    if (!this.maxSpeed) this.setCharacter(null);
    this.x = W / 2;
    this.y = GROUND_Y - this.h / 2;
    this.px = this.x;
    this.py = this.y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = true;
    this.face = 1;
    this.squash = 1;
    this.lastFloor = 0;
    this.jumpFrom = 0;
    this.runPhase = 0;
    this.jumpCount = 0;
    this.wallBounces = 0;
    this.wallChain = 0;       // üst üste zıt duvarlardan sekme zinciri (2+ = Overdrive)
    this.wallChainTimer = 0;  // zincirin geçerli kalma süresi (kare)
    this.lastWallSide = 0;    // son çarpılan duvar (-1 sol, +1 sağ); aynı duvarda zincir artmaz
    this.maxJumpPower = 0;
    this.jumpBuffer = 0; // yere inmeden önce basılan zıplama için kalan kare sayısı
    this.coyote = 0;     // kenardan ayrıldıktan sonra zıplama toleransı (kare)
    this.diving = false; // havada hızlı iniş (Buz Dalışı) aktif mi
    this.dropBoostTimer = 0; // dalış inişinden sonra yaylanma bonusu penceresi
    this.groundFloor = null; // üzerinde durulan kat (kayar kat taşıması için)
    this.spinAngle = 0;      // yüksek zıplama / yaylı fırlatmada 360° takla açısı (radyan)
    this.spinSpeed = 0;      // takla dönüş hızı
    this.airFrames = 0;      // havada geçirilen kare sayısı
    this.jumpedThisAir = false; // bu havalanma gerçek zıplamayla mı başladı (düşerek değil)
    this.dashReady = true;   // havada ZIPLA ile tek kullanımlık yatay Buz Atılımı hazır mı
    this.dashGlow = 0;       // atılım sonrası kısa parlama sayacı
    this.inWind = false;     // şu an dikey rüzgâr sütunu içinde mi
  }

  /** Havada coin, altın veya fener toplanınca Buz Atılımı hakkını yeniler. */
  refreshDash() {
    if (this.dashReady) return false;
    this.dashReady = true;
    this.dashGlow = 14;
    return true;
  }

  /** 0..1 — yerde ulaşılabilir azami hıza oranla. Gösterge ve efekt şiddeti. */
  get power() {
    return Math.min(Math.abs(this.vx) / this.groundTerminal, 1);
  }

  /**
   * @param {object} input
   * @param {object} events  tepki toplayıcı: {jumped, wallHit, landedOn}
   * @param {Tower} tower
   */
  update(input, tower, events) {
    this.px = this.x;
    this.py = this.y;

    // Kayar katın üstündeysek katın hareketini oyuncuya aktar
    if (this.onGround && this.groundFloor && !this.groundFloor.broken && this.groundFloor.mvx) {
      this.x += this.groundFloor.x - this.groundFloor.prevX;
    }

    // --- yatay ---
    let dir = 0;
    if (input.left) dir -= 1;
    if (input.right) dir += 1;

    // Havada daha kontrollü ivme; yerde ters yöne frene basılınca ekstra tutuş
    let accelMult = this.onGround ? 1 : AIR_ACCEL_MULT;
    if (this.onGround && dir !== 0 && this.vx !== 0 && Math.sign(dir) !== Math.sign(this.vx)) {
      accelMult = BRAKE_MULT;
    }
    this.vx += dir * ACCEL * this.mods.accel * accelMult;
    this.vx *= this.onGround ? this.gndFriction : this.airFriction;
    this.vx = Math.max(-this.maxSpeed, Math.min(this.maxSpeed, this.vx));
    if (Math.abs(this.vx) < 0.06) this.vx = 0;
    if (this.vx !== 0) this.face = this.vx > 0 ? 1 : -1;

    // --- zıplama toleransı: yere inmeden en fazla 6 kare önce basışı sakla ---
    if (input.jumpEdge) {
      this.jumpBuffer = JUMP_BUFFER_FRAMES;
    }

    // --- zıplama: hız yüksekliğe dönüşür (yerde veya kenar toleransındayken, tek basış = tek zıplama) ---
    if (this.jumpBuffer > 0 && (this.onGround || this.coyote > 0)) {
      const power = this.power;
      if (power > this.maxJumpPower) this.maxJumpPower = power;
      const dropBoost = this.dropBoostTimer > 0 ? DROP_JUMP_BONUS : 1;
      this.vy = -(JUMP_BASE + Math.abs(this.vx) * JUMP_SPEED) * this.mods.jump * dropBoost;
      this.onGround = false;
      this.groundFloor = null;
      this.diving = false;
      this.airFrames = 0;
      this.jumpedThisAir = true;
      this.coyote = 0;     // zıplama yapılınca kenar hakkı hemen biter (çift zıplama yok)
      this.jumpFrom = this.lastFloor;
      this.squash = 0.72;
      this.jumpCount++;
      this.jumpBuffer = 0; // kullanıldığı anda temizle ki ikinci kez zıplamasın
      // Yüksek hızda veya dalış bonuslu zıplamada şık 360° havada takla başlat
      if (power > 0.72 || dropBoost > 1) {
        this.spinAngle = 0.01;
        this.spinSpeed = (Math.PI * 2) / 22;
      } else {
        this.spinAngle = 0;
        this.spinSpeed = 0;
      }
      if (dropBoost > 1) {
        this.dropBoostTimer = 0;
        events.dropBoosted = true;
      }
      events.jumped = power;
    } else if (
      // Havada aynı ZIPLA tuşuna ikinci basış = yatay Buz Atılımı (ekstra tuş yok!)
      // Yalnızca gerçek bir zıplamanın yükseliş/tepe anında çalışır; bloktan düşünce
      // veya aşağı düşerken asla yukarı çıkarmaz.
      input.jumpEdge &&
      !this.onGround &&
      this.coyote === 0 &&
      this.jumpedThisAir &&
      this.dashReady &&
      this.airFrames >= DASH_MIN_AIR_FRAMES &&
      this.vy <= DASH_MAX_VY
    ) {
      const dashDir = dir !== 0 ? dir : this.face;
      this.face = dashDir;
      this.vx = dashDir * Math.min(this.maxSpeed, Math.max(Math.abs(this.vx) * 1.15, DASH_VX));
      this.vy = Math.min(this.vy, -DASH_VY);
      this.diving = false;
      this.dashReady = false;
      this.dashGlow = 18;
      this.jumpBuffer = 0;
      this.squash = 0.72;
      this.spinAngle = 0.01;
      this.spinSpeed = (Math.PI * 2) / 18;
      events.dashed = true;
    }

    // --- Buz Dalışı: havada aşağı basınca dikey hızla nokta inişi yap ---
    if (!this.onGround && input.downEdge && !this.diving) {
      this.diving = true;
      this.spinAngle = 0;
      this.spinSpeed = 0;
      this.vy = Math.max(this.vy, DROP_SPEED);
      this.vx *= 0.45; // savrulmayı kesip alttaki kata nişan al
      this.squash = 0.68;
      events.dived = true;
    }

    // --- Dikey Rüzgâr Sütunu: içine girince yumuşakça yukarı süzül (0 ek tuş) ---
    this.inWind = false;
    if (!this.diving && tower.inUpdraft(this.x, this.y)) {
      this.inWind = true;
      this.vy = Math.max(UPDRAFT_MAX_VY, this.vy - UPDRAFT_LIFT);
      if (this.onGround && this.vy < -1.2) {
        this.onGround = false;
        this.groundFloor = null;
      }
    }

    // --- dikey ---
    this.vy += GRAV;
    if (this.vy > MAX_FALL) this.vy = MAX_FALL;

    const prevBottom = this.y + this.h / 2;
    this.x += this.vx;
    this.y += this.vy;

    // --- duvardan sekme: yalnızca ZIT duvarlar arasında zincirlenirse (2+) Overdrive açılır ---
    const half = this.w / 2;
    const hitLeft = this.x - half < WALL;
    const hitRight = this.x + half > W - WALL;
    if (hitLeft || hitRight) {
      const side = hitLeft ? -1 : 1;
      const pushingIntoWall = (side === -1 && input.left) || (side === 1 && input.right);
      const speedIntoWall = side === -1 ? -this.vx : this.vx;
      this.x = hitLeft ? WALL + half : W - WALL - half;

      // Aynı duvara yaslanıp basılı tutuluyorsa titremek/çarpan kasmak yerine temizce dur
      const sameWallGrind = this.lastWallSide === side && pushingIntoWall;
      if (speedIntoWall > 2.0 && !sameWallGrind) {
        const oppositeChain =
          this.wallChainTimer > 0 && this.lastWallSide === -side && speedIntoWall >= 3.0;
        this.wallChain = oppositeChain ? this.wallChain + 1 : 1;
        this.wallChainTimer = WALL_CHAIN_WINDOW;
        this.lastWallSide = side;
        const keep = this.wallChain >= 2 ? WALL_OVERDRIVE_KEEP : WALL_KEEP;
        this.vx = -side * Math.min(this.maxSpeed, speedIntoWall * keep);
        this.wallBounces++;
        events.wallHit = this.power;
        events.wallChain = this.wallChain;
      } else {
        this.vx = 0;
        if (sameWallGrind) {
          this.wallChain = 0;
          this.wallChainTimer = 0;
        }
      }
    }

    if (this.wallChainTimer > 0) {
      this.wallChainTimer--;
      if (this.wallChainTimer === 0) {
        this.wallChain = 0;
        this.lastWallSide = 0;
      }
    }
    // Yerde durulunca duvar zinciri ve yön hafızası temizlenir
    if (this.onGround && Math.abs(this.vx) < 0.35 && !hitLeft && !hitRight) {
      this.wallChain = 0;
      this.wallChainTimer = 0;
      this.lastWallSide = 0;
    }

    // --- kat çarpışması (yalnızca düşerken) ---
    const wasOnGround = this.onGround;
    this.onGround = false;
    this.groundFloor = null;
    if (this.vy >= 0) {
      const f = tower.collide(this.x, this.y, prevBottom, half, this.h / 2);
      if (f) {
        const impactVy = this.vy; // iniş hızını sıfırlamadan önce sakla
        const wasDiving = this.diving;
        this.diving = false;
        this.y = f.y - this.h / 2;

        if (f.n !== this.lastFloor || f.n === 0) {
          events.landedOn = f;
          events.landPower = Math.min(Math.abs(impactVy) / 12 + 0.2, 1);
        }
        this.lastFloor = f.n;

        // Çatlak buza basılınca kırılma geri sayımı başlar
        if (f.kind === "cracked" && !f.cracking) {
          f.cracking = true;
        }

        // Yaylı buz: yatay hızı koruyarak otomatik yüksek fırlatır
        if (f.kind === "spring") {
          const diveBonus = wasDiving ? 1.1 : 1;
          this.vy =
            -(JUMP_BASE * SPECIAL_FLOORS.springMult + Math.abs(this.vx) * JUMP_SPEED * 0.85) *
            this.mods.jump *
            diveBonus;
          this.onGround = false;
          this.groundFloor = null;
          this.coyote = 0;
          this.jumpBuffer = 0;
          this.jumpedThisAir = true;
          this.dashReady = true;
          this.airFrames = 0;
          this.jumpFrom = f.n;
          this.squash = 0.64;
          this.spinAngle = 0.01;
          this.spinSpeed = (Math.PI * 2) / 20; // yaylı fırlatmada canlı takla
          f.springBounce = 1;
          events.springHit = f;
        } else {
          this.vy = 0;
          this.onGround = true;
          this.groundFloor = f;
          this.coyote = COYOTE_FRAMES;
          this.jumpedThisAir = false;
          this.dashReady = true;
          this.airFrames = 0;
          this.spinAngle = 0;
          this.spinSpeed = 0;
          // Esneme ve kat çökmesi yalnızca havadan iniş anında tetiklenir (yerde dururken değil)
          if (!wasOnGround) {
            this.squash = wasDiving ? 1.48 : 1.35;
            f.landDip = Math.min(4.5, 1.4 + Math.abs(impactVy) * 0.22);
            if (wasDiving) {
              // Dalış sonrası hemen zıplanırsa yaylanma bonusu verir
              this.dropBoostTimer = DROP_BOOST_WINDOW;
              events.diveLanded = true;
            }
          }
        }
      }
    }

    if (this.dropBoostTimer > 0) {
      this.dropBoostTimer--;
    }

    // Kenardan yürüyerek/kayarak düşüldüyse coyote sayacını bir azalt
    if (!this.onGround) {
      if (wasOnGround && this.vy >= 0 && this.coyote === 0) {
        this.coyote = COYOTE_FRAMES;
      } else if (this.coyote > 0) {
        this.coyote--;
      }
    }

    if (!this.onGround) {
      this.airFrames++;
    } else {
      this.airFrames = 0;
    }
    if (this.dashGlow > 0) this.dashGlow--;

    // Havada kalınan her karede zıplama toleransını bir azalt
    if (!input.jumpEdge && !this.onGround && this.jumpBuffer > 0) {
      this.jumpBuffer--;
    }

    // --- görsel yumuşatma ---
    this.squash += (1 - this.squash) * 0.22;
    if (this.spinSpeed > 0 && !this.onGround) {
      this.spinAngle += this.spinSpeed;
      if (this.spinAngle >= Math.PI * 2) {
        this.spinAngle = 0;
        this.spinSpeed = 0;
      }
    }
    if (this.onGround && (input.left || input.right)) {
      this.runPhase += Math.abs(this.vx) * 0.11;
    }
  }

  /** Çizim için iki güncelleme arasını yumuşat. */
  renderX(alpha) {
    return this.px + (this.x - this.px) * alpha;
  }
  renderY(alpha) {
    return this.py + (this.y - this.py) * alpha;
  }
}
