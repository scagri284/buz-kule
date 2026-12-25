/**
 * Ödüllü reklam arayüzü (tek giriş noktası).
 *
 * Oyun kodu yalnızca bu dosyadaki fonksiyonları çağırır.
 * İleride gerçek reklam ağı (AdMob / Capacitor eklentisi) yalnızca
 * bu dosyanın içine bağlanır; oyunun geri kalanı değişmez.
 *
 * Güvenlik kuralı: Sahte TEST REKLAMI yalnızca geliştirme modunda çalışır.
 * Yayın derlemesinde (production build) asla bedava ödül vermez.
 */

const TEST_AD_SECONDS = 3; // sahte test reklamı süresi (saniye)
let customAdapter = null;  // birim testleri için isteğe bağlı adaptör

/** Geliştirme ortamında mıyız? Yayın derlemesinde daima false döner. */
export function isDevMode() {
  if (typeof import.meta !== "undefined" && import.meta.env) {
    if (import.meta.env.PROD) return false;
    if (import.meta.env.DEV) return true;
  }
  if (typeof location !== "undefined") {
    return (
      location.protocol === "http:" &&
      (location.hostname === "localhost" || location.hostname === "127.0.0.1")
    );
  }
  return false;
}

/** Birim testleri için özel reklam adaptörü tanımlar (null ile temizlenir). */
export function setAdAdapter(fn) {
  customAdapter = fn;
}

/**
 * Ödüllü reklam oynatır.
 * @param {{ placement: string, label?: string, rewardText?: string }} opts
 * @returns {Promise<{ ok: boolean, reason: string, message: string }>}
 */
export async function showRewardedAd(opts = {}) {
  if (customAdapter) {
    return customAdapter(opts);
  }

  // İnternet yoksa reklam yüklenmez ve ödül verilmez
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      ok: false,
      reason: "offline",
      message: "İnternet bağlantısı yok. Reklam yüklenemedi.",
    };
  }

  // Yayın derlemesinde sahte reklam asla çalışmaz (bedava ödül yok)
  if (!isDevMode() || typeof document === "undefined") {
    return {
      ok: false,
      reason: "unavailable",
      message: "Reklam servisi bu sürümde henüz bağlı değil.",
    };
  }

  return openTestAdOverlay(opts);
}

/** Geliştirme modu için 3 saniyelik TEST REKLAMI ekranı. */
function openTestAdOverlay({ label = "Ödüllü Reklam", rewardText = "" }) {
  return new Promise((resolve) => {
    const host = document.getElementById("cabinet") || document.body;
    const overlay = document.createElement("div");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Test Reklamı");
    overlay.style.cssText = [
      "position:absolute", "inset:0", "z-index:50",
      "display:flex", "flex-direction:column", "align-items:center", "justify-content:center",
      "padding:20px", "background:rgba(4,9,14,0.96)", "color:#dbeef7",
      "font-family:'Barlow Condensed','Arial Narrow',system-ui,sans-serif",
      "text-align:center", "gap:12px",
    ].join(";");

    const card = document.createElement("div");
    card.style.cssText = [
      "width:100%", "max-width:320px", "padding:20px 18px",
      "border-radius:14px", "background:#0b1a2a",
      "border:2px solid rgba(168,229,240,0.45)",
      "display:flex", "flex-direction:column", "align-items:center", "gap:12px",
    ].join(";");

    const badge = document.createElement("div");
    badge.textContent = "TEST REKLAMI";
    badge.style.cssText = [
      "font-family:'Bungee',Impact,sans-serif", "font-size:18px",
      "color:#ffb347", "letter-spacing:1px",
    ].join(";");

    const info = document.createElement("div");
    info.textContent = rewardText ? `${label} · ${rewardText}` : label;
    info.style.cssText = "font-size:16px;font-weight:600;color:#dbeef7;";

    const countdown = document.createElement("div");
    countdown.textContent = `${TEST_AD_SECONDS} saniye kaldı…`;
    countdown.style.cssText = "font-size:15px;color:#a8e5f0;font-weight:600;";

    const barWrap = document.createElement("div");
    barWrap.style.cssText = "width:100%;height:8px;border-radius:4px;background:rgba(255,255,255,0.14);overflow:hidden;";
    const bar = document.createElement("div");
    bar.style.cssText = "width:0%;height:100%;background:linear-gradient(90deg,#a8e5f0,#ffb347);transition:width 0.1s linear;";
    barWrap.appendChild(bar);

    const btnRow = document.createElement("div");
    btnRow.style.cssText = "display:flex;gap:8px;width:100%;margin-top:6px;";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "KAPAT (ÖDÜL YOK)";
    closeBtn.style.cssText = [
      "flex:1", "padding:10px 8px", "border-radius:9px",
      "border:1px solid rgba(255,90,95,0.55)", "background:rgba(255,90,95,0.16)",
      "color:#ff9a9e", "font-family:'Barlow Condensed',sans-serif",
      "font-size:14px", "font-weight:700", "cursor:pointer",
    ].join(";");

    const errBtn = document.createElement("button");
    errBtn.type = "button";
    errBtn.textContent = "HATA TESTİ";
    errBtn.style.cssText = [
      "padding:10px 10px", "border-radius:9px",
      "border:1px solid rgba(168,229,240,0.28)", "background:rgba(255,255,255,0.06)",
      "color:#9bb3c4", "font-family:'Barlow Condensed',sans-serif",
      "font-size:13px", "font-weight:600", "cursor:pointer",
    ].join(";");

    btnRow.append(closeBtn, errBtn);
    card.append(badge, info, countdown, barWrap, btnRow);
    overlay.appendChild(card);
    host.appendChild(overlay);

    let finished = false;
    const startedAt = performance.now();
    const totalMs = TEST_AD_SECONDS * 1000;

    const cleanup = (result) => {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      overlay.remove();
      resolve(result);
    };

    closeBtn.addEventListener("click", () => {
      cleanup({
        ok: false,
        reason: "cancelled",
        message: "Reklam yarıda kapatıldığı için ödül verilmedi.",
      });
    });

    errBtn.addEventListener("click", () => {
      cleanup({
        ok: false,
        reason: "error",
        message: "Reklam oynatılırken hata oluştu. Ödül verilmedi.",
      });
    });

    const timer = setInterval(() => {
      const elapsed = performance.now() - startedAt;
      const pct = Math.min(100, (elapsed / totalMs) * 100);
      bar.style.width = pct.toFixed(1) + "%";
      const remain = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));
      countdown.textContent = remain > 0 ? `${remain} saniye kaldı…` : "Tamamlandı";
      if (elapsed >= totalMs) {
        cleanup({ ok: true, reason: "completed", message: "Ödül kazanıldı." });
      }
    }, 80);
  });
}
