/**
 * Bağlama duyarlı öğretici.
 *
 * Sorun: oyuncu "hızlandıkça yükseğe zıplıyorum" bağlantısını kendi
 * kurmak zorundaydı. Kuramayan oyuncu tek kat zıplayıp sıkılıyor.
 *
 * Çözüm olarak ayrı bir öğretici bölüm değil, ilk oyunun içine gömülü
 * adımlar seçildi: oyuncu oynarken öğreniyor, hiçbir şey durmuyor.
 * Her adım oyuncunun o davranışı GERÇEKLEŞTİRMESİYLE geçiliyor —
 * okuyup geçilen metin öğretmez, yapılan hareket öğretir.
 */

const STEPS = [
  {
    id: "run",
    text: (touch) => (touch ? "◀ ▶ ile koşmayı dene" : "← → ile koşmayı dene"),
    done: (w) => Math.abs(w.player.vx) > 2.5,
  },
  {
    id: "speed",
    text: () => "Sol üstteki hız çubuğuna bak — doldukça yükseğe zıplarsın",
    done: (w) => w.player.power > 0.55,
    hint: "speedbar",
  },
  {
    id: "jump",
    text: (touch) => (touch ? "Şimdi hızlıyken ZIPLA" : "Şimdi hızlıyken BOŞLUK'a bas"),
    done: (w) => w.tutorialBigJump,
  },
  {
    id: "combo",
    text: () => "Tek zıplamada 2+ kat çıkarsan COMBO başlar",
    done: (w) => w.combo.floors >= 2,
  },
];

export class Tutorial {
  constructor(active) {
    this.active = active;
    this.index = 0;
    this.shownAt = 0;
    this.fade = 0;
    this.completed = !active;
  }

  get step() {
    return this.active && this.index < STEPS.length ? STEPS[this.index] : null;
  }

  /** Şu an vurgulanması gereken arayüz parçası ("speedbar" gibi). */
  get hint() {
    return this.step?.hint ?? null;
  }

  update(world, frames) {
    if (!this.active || this.completed) return false;

    const step = this.step;
    if (!step) {
      this.completed = true;
      this.active = false;
      return true; // yeni tamamlandı
    }

    // Metin belirirken yumuşak geçiş
    this.fade = Math.min(this.fade + 0.05, 1);

    if (step.done(world)) {
      this.index++;
      this.fade = 0;
      this.shownAt = frames;
    }
    return false;
  }

  text(isTouch) {
    const step = this.step;
    return step ? step.text(isTouch) : null;
  }

  /** Kaçıncı adımdayız (göstergede kullanılıyor). */
  get progress() {
    return { current: Math.min(this.index + 1, STEPS.length), total: STEPS.length };
  }

  skip() {
    this.active = false;
    this.completed = true;
  }
}
