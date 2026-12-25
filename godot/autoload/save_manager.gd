extends Node
## Yerel kayıt yöneticisi (src/core/storage.js karşılığı — user://save.json).
## Bakiye asla eksiye düşmez, doğum yılı saklanmaz, gerçek para alımları sıfırlanmaz.

const SAVE_PATH: String = "user://save.json"

var data: Dictionary = {}

func _ready() -> void:
	load_save()

func _defaults() -> Dictionary:
	return {
		"settings": { "sound": true, "music": true, "haptics": true },
		"stats": {
			"runs": 0, "total_floors": 0, "best_floor": 0,
			"best_score": 0, "best_combo": 0, "streak": 0, "best_streak": 0,
			"last_play_date": "",
		},
		"character": "harun",
		"achievements": [],
		"economy": { "crystals": 0, "last_daily_date": "", "claimed_rewards": [] },
		"cosmetics": {
			"owned": [],
			"equipped": { "accessory": "", "trail": "", "costume": "" },
			"ad_progress": {},
		},
		"purchases": { "products": [], "cosmetics": [] },
		"age_group": Economy.AGE_UNKNOWN,
		"age_prompt_done": false,
	}

func load_save() -> void:
	data = _defaults()
	if not FileAccess.file_exists(SAVE_PATH):
		return
	var f := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if f == null:
		return
	var parsed = JSON.parse_string(f.get_as_text())
	if parsed is Dictionary:
		data.merge(parsed, true)
	data["economy"]["crystals"] = maxi(0, int(data["economy"].get("crystals", 0)))

func save() -> void:
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f == null:
		return
	f.store_string(JSON.stringify(data))

func crystals() -> int:
	return maxi(0, int(data["economy"]["crystals"]))

func add_crystals(amount: int, reward_key: String = "") -> bool:
	if amount <= 0:
		return false
	var claimed: Array = data["economy"]["claimed_rewards"]
	if reward_key != "" and claimed.has(reward_key):
		return false
	data["economy"]["crystals"] = crystals() + amount
	if reward_key != "":
		claimed.append(reward_key)
	save()
	return true

func spend_crystals(amount: int) -> bool:
	if amount <= 0 or crystals() < amount:
		return false
	data["economy"]["crystals"] = maxi(0, crystals() - amount)
	save()
	return true

## İlerlemeyi sıfırlarken gerçek parayla alınan kalıcı hakları ve yaş grubunu korur.
func reset_progress() -> void:
	var kept_purchases: Dictionary = data["purchases"].duplicate(true)
	var kept_age_group: String = data["age_group"]
	var kept_age_done: bool = data["age_prompt_done"]
	data = _defaults()
	data["purchases"] = kept_purchases
	data["cosmetics"]["owned"] = kept_purchases["cosmetics"].duplicate()
	data["age_group"] = kept_age_group
	data["age_prompt_done"] = kept_age_done
	save()
