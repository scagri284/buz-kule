class_name Cosmetics
extends RefCounted

## Mağaza kozmetik kataloğu.
## 
## Önemli tasarım kuralı: güç satılmaz. Buradaki hiçbir eşya hız, zıplama
## veya sürtünme değerini değiştirmez — hepsi yalnızca görünümdür ve 5
## karakterin tamamında çalışır.
## 
## Bütün fiyatlar ve reklam sayıları tek merkezden (economy.js) alınır.
const SLOTS = {
	"ACCESSORY": "accessory",  # şapka / aksesuar
	"TRAIL": "trail",  # hareket izi
	"COSTUME": "costume",  # kostüm
}

const RARITY_META = {
	"common": { "label": "SIRADAN", "color": "#7fc9dc", "bg": "rgba(127,201,220,.14)" },
	"rare": { "label": "NADİR", "color": "#b9aefc", "bg": "rgba(185,174,252,.16)" },
	"legendary": { "label": "EFSANEVİ", "color": "#ffb347", "bg": "rgba(255,179,71,.18)" },
	"starter": { "label": "ÖZEL PAKET", "color": "#ffd98a", "bg": "rgba(255,217,138,.18)" },
}

## 8 mağaza kozmetiği + Başlangıç Paketine özel Altın Kaşif kostümü
static var COSMETICS = [
	# --- 4 Sıradan (500 kristal veya 2 reklam) ---
	{
		"id": "kirmizi-atki",
		"name": "Kırmızı Atkı",
		"slot": SLOTS.ACCESSORY,
		"rarity": "common",
		"desc": "Koşarken rüzgârda savrulan parlak kırmızı atkı.",
		"crystals": Util.g(Economy.SHOP_PRICES.common, "crystals"),
		"ads": Economy.SHOP_PRICES.common.ads,
		"real_money": null,
	},
	{
		"id": "kar-gozlugu",
		"name": "Kar Gözlüğü",
		"slot": SLOTS.ACCESSORY,
		"rarity": "common",
		"desc": "Parlak turuncu camlı dağcı kar gözlüğü.",
		"crystals": Util.g(Economy.SHOP_PRICES.common, "crystals"),
		"ads": Economy.SHOP_PRICES.common.ads,
		"real_money": null,
	},
	{
		"id": "yesil-bere",
		"name": "Yeşil Bere",
		"slot": SLOTS.ACCESSORY,
		"rarity": "common",
		"desc": "Ponponlu zümrüt yeşili kış beresi.",
		"crystals": Util.g(Economy.SHOP_PRICES.common, "crystals"),
		"ads": Economy.SHOP_PRICES.common.ads,
		"real_money": null,
	},
	{
		"id": "penguen-sapkasi",
		"name": "Penguen Şapkası",
		"slot": SLOTS.ACCESSORY,
		"rarity": "common",
		"desc": "Gagalı ve sevimli penguen başlığı.",
		"crystals": Util.g(Economy.SHOP_PRICES.common, "crystals"),
		"ads": Economy.SHOP_PRICES.common.ads,
		"real_money": null,
	},
	# --- 3 Nadir (1500 kristal veya 5 reklam) ---
	{
		"id": "kar-izi",
		"name": "Kar İzi",
		"slot": SLOTS.TRAIL,
		"rarity": "rare",
		"desc": "Zıplarken arkanda hafif buz kristalleri süzülür.",
		"crystals": Util.g(Economy.SHOP_PRICES.rare, "crystals"),
		"ads": Economy.SHOP_PRICES.rare.ads,
		"real_money": null,
	},
	{
		"id": "alev-izi",
		"name": "Alev İzi",
		"slot": SLOTS.TRAIL,
		"rarity": "rare",
		"desc": "Hızlandıkça arkanda sıcak kıvılcımlar yükselir.",
		"crystals": Util.g(Economy.SHOP_PRICES.rare, "crystals"),
		"ads": Economy.SHOP_PRICES.rare.ads,
		"real_money": null,
	},
	{
		"id": "yildiz-izi",
		"name": "Yıldız İzi",
		"slot": SLOTS.TRAIL,
		"rarity": "rare",
		"desc": "Her sıçrayışta parlayan minik yıldızlar bırakır.",
		"crystals": Util.g(Economy.SHOP_PRICES.rare, "crystals"),
		"ads": Economy.SHOP_PRICES.rare.ads,
		"real_money": null,
	},
	# --- 1 Efsanevi (4000 kristal veya gerçek para) ---
	{
		"id": "buz-sovalyesi",
		"name": "Buz Şövalyesi",
		"slot": SLOTS.COSTUME,
		"rarity": "legendary",
		"desc": "Kristal zırh, pelerin ve şövalye miğferi.",
		"crystals": Util.g(Economy.SHOP_PRICES.legendary, "crystals"),
		"ads": 0,
		"real_money": {
			"product_id": Economy.SHOP_PRICES.legendary.product_id,
			"price_label": Economy.SHOP_PRICES.legendary.price_label,
		},
	},
	# --- Başlangıç Paketi özel kostümü (yalnızca paketten gelir) ---
	{
		"id": "altin-kasif",
		"name": "Altın Kaşif",
		"slot": SLOTS.COSTUME,
		"rarity": "starter",
		"desc": "Altın yelek, sırt çantası ve kâşif tacı.",
		"crystals": 0,
		"ads": 0,
		"starter_only": true,
		"real_money": {
			"product_id": Economy.SHOP_PRICES.starter_pack.product_id,
			"price_label": Economy.SHOP_PRICES.starter_pack.price_label,
			"bonus_crystals": Economy.SHOP_PRICES.starter_pack.bonus_crystals,
		},
	},
]

## Başlangıç Paketi tanımı (tek seferlik gerçek para teklifi).
static var STARTER_PACK = {
	"product_id": Economy.SHOP_PRICES.starter_pack.product_id,
	"name": "Başlangıç Paketi",
	"cosmetic_id": "altin-kasif",
	"bonus_crystals": Economy.SHOP_PRICES.starter_pack.bonus_crystals,
	"price_label": Economy.SHOP_PRICES.starter_pack.price_label,
	"desc": "Altın Kaşif kostümü + " + Util.s(Economy.SHOP_PRICES.starter_pack.bonus_crystals) + " Buz Kristali",
}


static func get_cosmetic(id):
	return Util.either(Util.find(COSMETICS, func(item): return item.id == id), null)


static func cosmetics_by_slot(slot):
	return COSMETICS.filter(func(item): return item.slot == slot)
