class_name Characters
extends RefCounted

## Karakterler.
## 
## Orijinalin en sevilen yanı karakter seçimiydi ama oradakiler tamamen
## kozmetikti. Burada her karakterin fiziği hafifçe farklı — aynı kule
## farklı oynanıyor, böylece kilit açmak gerçekten bir şey kazandırıyor.
## 
## Çarpanlar dar tutuldu (0.85–1.2). Daha geniş aralık dengeyi bozar:
## bir karakter açıkça en iyi olursa seçim anlamını kaybeder.
const CHARACTERS = [
	{
		"id": "harun",
		"name": "Harun",
		"tag": "Dengeli",
		"quote": "Hızlan, zirveye çık!",
		"desc": "Her şeyi ortalama yapar. Mekaniği öğrenmek için doğru başlangıç.",
		"unlock": null,
		"mods": { "accel": 1, "max_speed": 1, "jump": 1, "gnd_friction": 1, "air_friction": 1 },
		"look": { "body": "#e8543f", "skin": "#f5c9a0", "hat": "#2f6f8f", "hat_style": "cap" },
	},
	{
		"id": "zeynep",
		"name": "Zeynep",
		"tag": "Hızlı",
		"quote": "Rüzgâr gibi geçelim!",
		"desc": "Çabuk hızlanır, daha hızlı koşar. Ama zıplaması biraz zayıf.",
		"unlock": { "type": "floor", "value": 25 },
		"mods": { "accel": 1.18, "max_speed": 1.1, "jump": 0.92, "gnd_friction": 1, "air_friction": 1 },
		"look": { "body": "#7c5cff", "skin": "#e8b48c", "hat": "#ffb347", "hat_style": "beanie" },
	},
	{
		"id": "demir",
		"name": "Demir",
		"tag": "Ağır",
		"quote": "Sert bas, yüksek çık!",
		"desc": "Yavaş hızlanır ve çabuk durur, ama zıpladığında yüksek çıkar.",
		"unlock": { "type": "floor", "value": 50 },
		"mods": { "accel": 0.85, "max_speed": 0.95, "jump": 1.2, "gnd_friction": 0.97, "air_friction": 1 },
		"look": { "body": "#3d7a4e", "skin": "#c89068", "hat": "#2b2b30", "hat_style": "cap" },
	},
	{
		"id": "bulut",
		"name": "Bulut",
		"tag": "Kaygan",
		"quote": "Buz benim işim.",
		"desc": "Buz üstünde neredeyse hiç yavaşlamaz. Havada biraz yön verebilir.",
		"unlock": { "type": "combo", "value": 20 },
		"mods": { "accel": 1, "max_speed": 1.05, "jump": 1, "gnd_friction": 1.04, "air_friction": 1.008 },
		"look": { "body": "#e8e8f0", "skin": "#f0d0b4", "hat": "#5fc8de", "hat_style": "none" },
	},
	{
		"id": "kor",
		"name": "Kor",
		"tag": "Uçarı",
		"quote": "Durmak yok, uçuyoruz!",
		"desc": "En güçlü zıplama. Karşılığında kontrolü en zor karakter.",
		"unlock": { "type": "floor", "value": 100 },
		"mods": { "accel": 1.1, "max_speed": 1.12, "jump": 1.12, "gnd_friction": 1.02, "air_friction": 1.004 },
		"look": { "body": "#ff6b35", "skin": "#f5c9a0", "hat": "#ffd700", "hat_style": "crown" },
	},
]

const DEFAULT_CHARACTER = CHARACTERS[0].id


static func get_character(id):
	return Util.either(Util.find(CHARACTERS, func(c): return c.id == id), CHARACTERS[0])


## Kilit açık mı? İstatistiklere bakar.
static func is_unlocked(char_, stats):
	if not char_.unlock:
		return true
	var u = char_.unlock
	if u.type == "floor":
		return stats.best_floor >= u.value
	if u.type == "combo":
		return stats.best_combo >= u.value
	if u.type == "runs":
		return stats.runs >= u.value
	return false


static func unlock_label(char_):
	if not char_.unlock:
		return ""
	var u = char_.unlock
	if u.type == "floor":
		return Util.s(u.value) + ". kata ulaş"
	if u.type == "combo":
		return Util.s(u.value) + " katlık combo yap"
	if u.type == "runs":
		return Util.s(u.value) + " oyun oyna"
	return ""


## Bir oyundan sonra yeni açılanları döndürür.
static func newly_unlocked(stats_before, stats_after):
	return CHARACTERS.filter(func(c): return c.unlock and (not is_unlocked(c, stats_before)) and is_unlocked(c, stats_after))
