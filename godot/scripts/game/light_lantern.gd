class_name LightLantern
extends RefCounted

## Işık feneri: her tırmanış onu biraz doldurur, dolunca sürpriz çıkar.
##
## Kurallar bilerek adildir: fener yalnızca oynayarak dolar, parayla veya reklamla
## alınamaz; ışık yenilince silinmez; oranlar ekranda yazar; sahip olunan pelerin
## tekrar çıkmaz. Pelerinler yalnızca görünümdür, fiziği değiştirmez.
const COST = 100  # bir feneri dolduran ışık
const START_LIGHT = 40  # yeni oyuncunun feneri biraz dolu başlar
const MIN_FLOOR = 3  # bunun altında biten tırmanış ışık vermez
const BASE_LIGHT = 20
const FLOOR_LIGHT_MAX = 40  # kat başına 1 ışık, en fazla bu kadar
const RECORD_LIGHT = 15

const CHANCE = { "common": 70, "rare": 25, "epic": 5 }  # yüzde
const PITY = 8  # en geç bu kadarıncı fenerde nadir veya üstü çıkar
const COMMON_CRYSTALS = [40, 60, 80, 120]
const FULL_SET_CRYSTALS = { "rare": 200, "epic": 600 }  # o kademede yeni pelerin kalmadıysa

const TIERS = {
	"common": { "label": "SIK", "color": "#4f9fd0" },
	"rare": { "label": "NADİR", "color": "#7b5cff" },
	"epic": { "label": "ÇOK NADİR", "color": "#e0820f" },
}

## edge: ışığa bakan kenar, dots: kumaştaki parıltılar
const CLOAKS = [
	{ "id": "kor", "name": "Közden Pelerin", "tier": "rare", "color": "#b3202a", "edge": "#ffb13d" },
	{ "id": "nane", "name": "Nane Yaprağı", "tier": "rare", "color": "#2fb58d", "edge": "#e4ffd0" },
	{ "id": "gece", "name": "Gece Mavisi", "tier": "rare", "color": "#3552d6", "edge": "#9fe4ff" },
	{ "id": "mor", "name": "Mor Sis", "tier": "rare", "color": "#8a45d8", "edge": "#ffb6f2" },
	{ "id": "gunes", "name": "Güneş Sarısı", "tier": "rare", "color": "#f0a818", "edge": "#fff6c2" },
	{ "id": "seker", "name": "Şeker Pembesi", "tier": "rare", "color": "#ee5c94", "edge": "#ffe3ec" },
	{ "id": "kar", "name": "Kar Tüyü", "tier": "rare", "color": "#c9dbea", "edge": "#ffffff" },
	{ "id": "mercan", "name": "Mercan", "tier": "rare", "color": "#ff7350", "edge": "#fff0c8" },
	{ "id": "yildiz", "name": "Yıldız Tozu", "tier": "epic", "color": "#2b2470", "edge": "#b99bff", "dots": "#fff3c4" },
	{ "id": "safak", "name": "Şafak", "tier": "epic", "color": "#e8457a", "edge": "#ffd257", "dots": "#ffe9a8" },
	{ "id": "aurora", "name": "Kutup Işığı", "tier": "epic", "color": "#146f86", "edge": "#8dffb9", "dots": "#c8ffe6" },
]


static func get_cloak(id):
	return Util.find(CLOAKS, func(k): return k.id == id) if id else null


## Bir tırmanışın feneri ne kadar doldurduğu.
static func light_for_run(run, previous_best):
	var n = max(0, int(floor(Util.num(Util.g(run, "floor")))))
	if n < MIN_FLOOR:
		return 0
	return BASE_LIGHT + min(n, FLOOR_LIGHT_MAX) + (RECORD_LIGHT if n > previous_best else 0)


## Bir fenerin içindekini belirler. dry: üst üste nadir çıkmayan fener sayısı.
static func roll(owned, dry, rng = Util.rand):
	var r = rng.call() * 100.0
	var tier = "common"
	if r < CHANCE.epic:
		tier = "epic"
	elif r < CHANCE.epic + CHANCE.rare or dry >= PITY - 1:
		tier = "rare"
	if tier == "common":
		return { "tier": tier, "cloak": null, "crystals": COMMON_CRYSTALS[mini(int(rng.call() * COMMON_CRYSTALS.size()), COMMON_CRYSTALS.size() - 1)] }
	var pool = CLOAKS.filter(func(k): return k.tier == tier and not (k.id in owned))
	if pool.is_empty():
		return { "tier": tier, "cloak": null, "crystals": FULL_SET_CRYSTALS[tier] }
	return { "tier": tier, "cloak": pool[mini(int(rng.call() * pool.size()), pool.size() - 1)].id, "crystals": 0 }
