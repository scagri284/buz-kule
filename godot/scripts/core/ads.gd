class_name Ads
extends RefCounted
## Ödüllü reklam arayüzü (tek giriş noktası). Gerçek reklam ağı yalnızca bu dosyaya bağlanır.
##
## Güvenlik kuralı: sahte TEST REKLAMI yalnızca geliştirme modunda çalışır.
## Yayın derlemesinde asla bedava ödül vermez.

const TEST_AD_SECONDS = 3

static var dev_mode = OS.is_debug_build()
static var overlay = Callable()  # test penceresini açan işlev (ana sahne bağlar)


## Yayın derlemesinde daima false döner.
static func is_dev_mode():
	return dev_mode and OS.is_debug_build()


## { ok, reason, message } döndürür.
static func show_rewarded_ad(opts = {}):
	if not is_dev_mode() or not overlay.is_valid():
		return {
			"ok": false,
			"reason": "unavailable",
			"message": "Reklam servisi bu sürümde henüz bağlı değil.",
		}
	return await overlay.call("ad", opts)
