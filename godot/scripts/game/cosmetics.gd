class_name Cosmetics
extends RefCounted

## Mağaza kataloğu: pelerin rengi, fener ışığı ve iz.
##
## Önemli tasarım kuralı: güç satılmaz. Buradaki hiçbir eşya hız, zıplama
## veya sürtünme değerini değiştirmez; hepsi yalnızca görünümdür.
## Işık fenerinden çıkan pelerinler (LightLantern.CLOAKS) burada satılmaz.
const SLOTS = {
	"CLOAK": "cloak",
	"LIGHT": "light",
	"TRAIL": "trail",
}

const COMMON = Economy.SHOP_PRICES.common
const RARE = Economy.SHOP_PRICES.rare

const COSMETICS = [
	{ "id": "orman", "name": "Orman", "slot": "cloak", "color": "#4a8a3c", "crystals": COMMON },
	{ "id": "firtina", "name": "Fırtına", "slot": "cloak", "color": "#5b8fb4", "crystals": COMMON },
	{ "id": "kum", "name": "Kum", "slot": "cloak", "color": "#cfa266", "crystals": COMMON },
	{ "id": "sarap", "name": "Şarap", "slot": "cloak", "color": "#8c2350", "crystals": RARE },
	{ "id": "kuzgun", "name": "Kuzgun", "slot": "cloak", "color": "#343848", "crystals": RARE },

	{ "id": "ay-isigi", "name": "Ay Işığı", "slot": "light", "color": "#80b8ff", "crystals": COMMON },
	{ "id": "zumrut", "name": "Zümrüt", "slot": "light", "color": "#40ff80", "crystals": COMMON },
	{ "id": "gul", "name": "Gül", "slot": "light", "color": "#ff618c", "crystals": RARE },
	{ "id": "menekse", "name": "Menekşe", "slot": "light", "color": "#a366ff", "crystals": RARE },
	{ "id": "gun-isigi", "name": "Güneş", "slot": "light", "color": "#ffdb66", "crystals": RARE },

	{ "id": "kar-izi", "name": "Kar İzi", "slot": "trail", "crystals": COMMON },
	{ "id": "alev-izi", "name": "Alev İzi", "slot": "trail", "crystals": COMMON },
	{ "id": "yildiz-izi", "name": "Yıldız İzi", "slot": "trail", "crystals": RARE },
	{ "id": "ates-bocegi", "name": "Ateşböceği", "slot": "trail", "crystals": RARE },
	{ "id": "kuzgun-tuyu", "name": "Kuzgun Tüyü", "slot": "trail", "crystals": RARE },
]

## Yeni kahramanda görünmediği için kaldırılan eşyalar ve kristal iadeleri.
## Gerçek parayla alınmışsa iade edilmez, satın alma kaydı korunur.
const RETIRED = {
	"kirmizi-atki": 500,
	"kar-gozlugu": 500,
	"yesil-bere": 500,
	"penguen-sapkasi": 500,
	"buz-sovalyesi": 4000,
	"altin-kasif": 0,
}


static func get_cosmetic(id):
	return Util.find(COSMETICS, func(item): return item.id == id) if id else null


static func cosmetics_by_slot(slot):
	return COSMETICS.filter(func(item): return item.slot == slot)
