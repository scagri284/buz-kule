/**
 * Cihaz entegrasyonu. Hepsi isteğe bağlı API'ler — desteklenmediğinde
 * sessizce atlanır, hiçbir zaman hata fırlatmaz.
 *
 * Bunlar App Store 4.2 ("yeniden paketlenmiş web sitesi") açısından da
 * önemli: native davranış gösteren bir uygulama, sarmalanmış siteden
 * ayrıştığını bu tür entegrasyonlarla kanıtlar.
 */

let wakeLock = null;
let hapticsOn = true;

export function setHaptics(on) {
  hapticsOn = on;
}

/** ms veya desen. Titreşim yalnızca Android/Chrome'da var, iOS'ta sessiz geçer. */
export function vibrate(pattern) {
  if (!hapticsOn) return;
  try {
    navigator.vibrate?.(pattern);
  } catch (e) {
    /* desteklenmiyor */
  }
}

export const haptic = {
  jump: () => vibrate(8),
  land: () => vibrate(5),
  wall: () => vibrate(12),
  combo: (tierLevel) => vibrate([10, 20, 10 + tierLevel * 6]),
  death: () => vibrate([40, 60, 120]),
};

/** Oyun sırasında ekranın kararmasını engeller. */
export async function requestWakeLock() {
  try {
    if ("wakeLock" in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => {
        wakeLock = null;
      });
    }
  } catch (e) {
    /* kullanıcı reddetti veya desteklenmiyor */
  }
}

export function releaseWakeLock() {
  try {
    wakeLock?.release();
  } catch (e) {
    /* yok say */
  }
  wakeLock = null;
}

/**
 * Sekme arkaya atıldığında / telefon kilitlendiğinde oyunu duraklat.
 * Bunu yapmazsan kullanıcı geri döndüğünde ölmüş olur — mobilde
 * en çok şikayet edilen hata budur.
 */
export function onVisibilityChange(onHide, onShow) {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) onHide?.();
    else {
      onShow?.();
      if (wakeLock === null) requestWakeLock();
    }
  });
  window.addEventListener("pagehide", () => onHide?.());
}

/** Çentikli ekranlarda güvenli alan dolgusu (CSS env() değerleri). */
export function applySafeArea(el) {
  if (!el) return;
  el.style.paddingTop = "env(safe-area-inset-top, 0px)";
  el.style.paddingBottom = "env(safe-area-inset-bottom, 0px)";
}
