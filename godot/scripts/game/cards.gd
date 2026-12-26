class_name RunCards
extends RefCounted
## Tırmanış başında seçilen kartlar: her biri bir şey verir, bir şey alır.
##
## mods, World.rules içindeki varsayılanların yerine geçer.

const BASE = {
	"drain": 1.0,  # fenerin sönme hızı
	"scroll": 1.0,  # karanlığın hızı
	"gain": 1.0,  # kristalin verdiği ışık
	"lamps": 1.0,  # kuledeki fenerlerin verdiği ışık
	"jump": 1.0,
	"crystals": 1,
	"burst": 0.5,  # ışık patlatmanın bedeli
	"pull": 0,  # kristalleri çekme mesafesi
	"shield": false,
}

const CARDS = [
	{ "id": "fitil", "name": "Uzun Fitil", "good": "Fenerin yavaş söner", "bad": "Kristaller az ışık verir", "color": "#ffc56a", "mods": { "drain": 0.62, "gain": 0.6 } },
	{ "id": "yay", "name": "Yay Bacak", "good": "Daha yükseğe zıplarsın", "bad": "Karanlık daha hızlı", "color": "#8fe08a", "mods": { "jump": 1.09, "scroll": 1.3 } },
	{ "id": "kivilcim", "name": "Kıvılcım", "good": "Işık patlatmak daha ucuz", "bad": "Fenerin çabuk söner", "color": "#ff9a5a", "mods": { "burst": 0.3, "drain": 1.2 } },
	{ "id": "miknatis", "name": "Işık Çeken", "good": "Kristaller sana gelir", "bad": "Kuledeki fenerler boş", "color": "#8fd0ff", "mods": { "pull": 74, "lamps": 0.0 } },
	{ "id": "nefes", "name": "Son Nefes", "good": "Kalkanla başlarsın", "bad": "Işık patlatmak pahalı", "color": "#e6f4ff", "mods": { "shield": true, "burst": 0.75 } },
	{ "id": "altin", "name": "Açgözlü", "good": "Kristaller iki kat", "bad": "Karanlık çok hızlı", "color": "#ffd700", "mods": { "crystals": 2, "scroll": 1.45 } },
]


static func get_card(id):
	return Util.find(CARDS, func(c): return c.id == id)


## Birbirinden farklı üç kart.
static func deal():
	var pool = CARDS.map(func(c): return c.id)
	pool.shuffle()
	return pool.slice(0, 3)
