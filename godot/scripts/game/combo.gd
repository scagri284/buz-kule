class_name Combo
extends RefCounted

## Combo, oyunun ödül motoru.
## 
## Kural: tek bir zıplamayla 2+ kat çıkarsan combo başlar veya büyür.
## Tek kat çıkarsan biter. Süre penceresi dolarsa da biter.
## Puan kat sayısının karesiyle büyüdüğü için risk almak gerçekten değer.
static func tier_index_for(floors):
	for i in range(Config.COMBO_TIERS.size()):
		if floors >= Config.COMBO_TIERS[i][0]:
			return i
	return -1


var floors
var jumps
var timer
var last_tier
var best
var closed_floors


func _init():
	reset()

func reset():
	floors = 0
	jumps = 0
	timer = 0
	last_tier = -1
	best = 0

## Aktif combo'yu sıfırlar ama bu oyundaki en iyi combo rekorunu korur.
func clear_active():
	floors = 0
	jumps = 0
	timer = 0
	last_tier = -1

var active:
	get:
		return floors >= 2

var progress:
	get:
		return timer / float(Config.COMBO_WINDOW)

var tier:
	get:
		return tier_index_for(floors)

var color:
	get:
		var t = tier
		return Config.COMBO_TIERS[Config.COMBO_TIERS.size() - 1][2] if t == -1 else Config.COMBO_TIERS[t][2]

## Bir inişte çağrılır.
## @returns {null | {type:'tier', name, color, level} }
func land(climbed):
	if climbed < 2:
		return { "type": "break" }

	floors += climbed
	jumps += 1
	timer = Config.COMBO_WINDOW
	if floors > best:
		best = floors

	var t = tier
	if t != -1 and t != last_tier:
		last_tier = t
		return {
			"type": "tier",
			"name": Config.COMBO_TIERS[t][1],
			"color": Config.COMBO_TIERS[t][2],
			"index": t,
			"level": Config.COMBO_TIERS.size() - t,
		}
	return null

func tick():
	if floors > 0:
		timer -= 1
		if timer <= 0:
			return close()
	return 0

## @returns kapanışta kazanılan bonus puan
func close():
	var bonus = floors * floors * 0.9 if floors >= 2 else 0
	var closed = floors
	floors = 0
	jumps = 0
	timer = 0
	last_tier = -1
	closed_floors = closed
	return bonus
