/**
 * Sabit zaman adımlı oyun döngüsü.
 *
 * Neden: fizik kare süresine bağlı olursa, 60Hz ekranda dengeli olan oyun
 * 120Hz ekranda iki kat hızlı, takılan bir cihazda ise yavaş çalışır.
 * Güncelleme sabit 60Hz'de birikmiş zamanı tüketir; çizim serbest kalır.
 *
 * Birikmiş zaman üst sınırı (MAX_CATCHUP) "ölüm sarmalını" önler: uzun bir
 * duraklamadan sonra yüzlerce güncellemeyi arka arkaya çalıştırmak yerine
 * o zamanı düşürür.
 */

export const STEP_MS = 1000 / 60;
const MAX_CATCHUP = 250; // ms

export function createLoop({ update, render, isPaused }) {
  let last = performance.now();
  let acc = 0;
  let running = false;
  let rafId = 0;

  function frame(now) {
    if (!running) return;
    rafId = requestAnimationFrame(frame);

    let delta = now - last;
    last = now;
    if (delta > MAX_CATCHUP) delta = MAX_CATCHUP;

    if (!isPaused?.()) {
      acc += delta;
      let guard = 0;
      while (acc >= STEP_MS && guard < 8) {
        update(STEP_MS);
        acc -= STEP_MS;
        guard++;
      }
    } else {
      acc = 0;
    }

    // alpha: iki güncelleme arasındaki konum — yumuşak çizim için
    render(acc / STEP_MS);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      acc = 0;
      rafId = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(rafId);
    },
    /** Duraklamadan dönerken zaman sıçramasını yut. */
    resync() {
      last = performance.now();
      acc = 0;
    },
  };
}
