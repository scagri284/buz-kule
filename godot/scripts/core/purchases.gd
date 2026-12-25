class_name Purchases
extends RefCounted
## Uygulama içi satın alma arayüzü (tek giriş noktası). Play Billing / StoreKit buraya bağlanır.
##
## Güvenlik kuralı: sahte TEST ÖDEMESİ yalnızca geliştirme modunda çalışır.
## Yayın derlemesinde asla bedava ürün açmaz.


## Daha önce gerçek parayla alınmış kalıcı ürünleri mağazadan geri yükler.
static func restore_purchases():
	if not Ads.is_dev_mode():
		return {
			"ok": false,
			"reason": "unavailable",
			"products": [],
			"message": "Geri yükleme servisi bu sürümde henüz bağlı değil.",
		}
	return {
		"ok": true,
		"reason": "restored",
		"products": [],
		"message": "Test modu: kayıtlı satın alımlar kontrol edildi.",
	}


## opts: { product_id, name, price_label, desc }
static func purchase_product(opts = {}):
	if not Ads.is_dev_mode() or not Ads.overlay.is_valid():
		return {
			"ok": false,
			"reason": "unavailable",
			"message": "Ödeme servisi bu sürümde henüz bağlı değil.",
		}
	return await Ads.overlay.call("purchase", opts)
