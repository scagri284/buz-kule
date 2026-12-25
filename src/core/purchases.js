/**
 * Uygulama içi satın alma (IAP) arayüzü (tek giriş noktası).
 *
 * Oyun kodu yalnızca bu dosyadaki fonksiyonları çağırır.
 * İleride Google Play Billing / Apple StoreKit yalnızca bu dosyaya bağlanır.
 *
 * Güvenlik kuralı: Sahte TEST ÖDEMESİ yalnızca geliştirme modunda çalışır.
 * Yayın derlemesinde (production build) asla bedava ürün açmaz.
 */

import { isDevMode } from "./ads.js";

let customAdapter = null;        // birim testleri için satın alma adaptörü
let customRestoreAdapter = null; // birim testleri için geri yükleme adaptörü

/** Birim testleri için özel ödeme adaptörü tanımlar (null ile temizlenir). */
export function setPurchaseAdapter(fn) {
  customAdapter = fn;
}

/** Birim testleri için özel geri yükleme adaptörü tanımlar (null ile temizlenir). */
export function setRestoreAdapter(fn) {
  customRestoreAdapter = fn;
}

/**
 * Daha önce gerçek parayla alınmış kalıcı ürünleri mağazadan geri yükler.
 * Google Play / App Store incelemesi için zorunlu arayüz.
 * Yayın derlemesinde gerçek mağaza SDK'sı bağlanana kadar bedava ürün açmaz.
 * @returns {Promise<{ ok: boolean, reason: string, products: string[], message: string }>}
 */
export async function restorePurchases() {
  if (customRestoreAdapter) {
    return customRestoreAdapter();
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      ok: false,
      reason: "offline",
      products: [],
      message: "İnternet bağlantısı yok. Geri yükleme yapılamadı.",
    };
  }

  if (!isDevMode() || typeof document === "undefined") {
    return {
      ok: false,
      reason: "unavailable",
      products: [],
      message: "Geri yükleme servisi bu sürümde henüz bağlı değil.",
    };
  }

  return {
    ok: true,
    reason: "restored",
    products: [],
    message: "Test modu: kayıtlı satın alımlar kontrol edildi.",
  };
}

/**
 * Tek seferlik ürün satın alma akışını başlatır.
 * @param {{ productId: string, name: string, priceLabel: string, desc?: string }} opts
 * @returns {Promise<{ ok: boolean, reason: string, productId?: string, message: string }>}
 */
export async function purchaseProduct(opts = {}) {
  if (customAdapter) {
    return customAdapter(opts);
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      ok: false,
      reason: "offline",
      message: "İnternet bağlantısı yok. Ödeme yapılamadı.",
    };
  }

  // Yayın derlemesinde sahte ödeme asla çalışmaz (bedava ürün verilmez)
  if (!isDevMode() || typeof document === "undefined") {
    return {
      ok: false,
      reason: "unavailable",
      message: "Ödeme servisi bu sürümde henüz bağlı değil.",
    };
  }

  return openTestPurchaseOverlay(opts);
}

/** Geliştirme modu için TEST ÖDEMESİ onay penceresi. */
function openTestPurchaseOverlay({ productId, name, priceLabel, desc = "" }) {
  return new Promise((resolve) => {
    const host = document.getElementById("cabinet") || document.body;
    const overlay = document.createElement("div");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Test Ödemesi");
    overlay.style.cssText = [
      "position:absolute", "inset:0", "z-index:50",
      "display:flex", "flex-direction:column", "align-items:center", "justify-content:center",
      "padding:20px", "background:rgba(4,9,14,0.95)", "color:#dbeef7",
      "font-family:'Barlow Condensed','Arial Narrow',system-ui,sans-serif",
      "text-align:center",
    ].join(";");

    const card = document.createElement("div");
    card.style.cssText = [
      "width:100%", "max-width:320px", "padding:20px 18px",
      "border-radius:14px", "background:#0b1a2a",
      "border:2px solid rgba(255,179,71,0.55)",
      "display:flex", "flex-direction:column", "align-items:center", "gap:10px",
    ].join(";");

    const badge = document.createElement("div");
    badge.textContent = "TEST ÖDEMESİ";
    badge.style.cssText = "font-family:'Bungee',Impact,sans-serif;font-size:18px;color:#ffb347;";

    const title = document.createElement("div");
    title.textContent = name || productId;
    title.style.cssText = "font-size:20px;font-weight:700;color:#ffffff;";

    const detail = document.createElement("div");
    detail.textContent = desc;
    detail.style.cssText = "font-size:14px;color:#a8e5f0;";

    const price = document.createElement("div");
    price.textContent = priceLabel || "";
    price.style.cssText = "font-size:22px;font-weight:700;color:#ffd98a;margin:2px 0;";

    const note = document.createElement("div");
    note.textContent = "Geliştirme testi ekranıdır. Gerçek ücret alınmaz.";
    note.style.cssText = "font-size:12px;color:#8aa4b8;";

    const btnRow = document.createElement("div");
    btnRow.style.cssText = "display:flex;gap:10px;width:100%;margin-top:8px;";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "VAZGEÇ";
    cancelBtn.style.cssText = [
      "flex:1", "padding:11px 8px", "border-radius:9px",
      "border:1px solid rgba(168,229,240,0.35)", "background:rgba(168,229,240,0.10)",
      "color:#a8e5f0", "font-family:'Bungee',Impact,sans-serif",
      "font-size:12px", "cursor:pointer",
    ].join(";");

    const confirmBtn = document.createElement("button");
    confirmBtn.type = "button";
    confirmBtn.textContent = "ONAYLA";
    confirmBtn.style.cssText = [
      "flex:1", "padding:11px 8px", "border-radius:9px",
      "border:1px solid rgba(255,179,71,0.65)", "background:rgba(255,179,71,0.22)",
      "color:#ffd98a", "font-family:'Bungee',Impact,sans-serif",
      "font-size:12px", "cursor:pointer",
    ].join(";");

    btnRow.append(cancelBtn, confirmBtn);
    card.append(badge, title, detail, price, note, btnRow);
    overlay.appendChild(card);
    host.appendChild(overlay);

    let done = false;
    const finish = (res) => {
      if (done) return;
      done = true;
      overlay.remove();
      resolve(res);
    };

    cancelBtn.addEventListener("click", () => {
      finish({ ok: false, reason: "cancelled", message: "Ödeme iptal edildi." });
    });

    confirmBtn.addEventListener("click", () => {
      finish({ ok: true, reason: "purchased", productId, message: "Test ödemesi tamamlandı." });
    });
  });
}
