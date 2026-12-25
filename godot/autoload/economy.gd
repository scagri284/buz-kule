extends Node
## Tüm fiyat, Buz Kristali ödülü, yaş sınırı ve reklam limitleri (src/game/economy.js karşılığı).

const CRYSTALS_PER_FLOOR: int = 1
const COMBO_CRYSTAL_TIERS: Array = [
	[40, 50],
	[30, 30],
	[20, 15],
	[10, 5],
]
const DAILY_REWARDS: Array[int] = [50, 60, 75, 90, 110, 130, 150]

# --- Blok coin ve altın ödülleri ---
const PICKUP_REWARDS: Dictionary = {
	"coin": 2,
	"gold": 5,
}

# --- Yaş sınırı ---
const CHILD_AGE_LIMIT: int = 13
const AGE_UNKNOWN: String = "unknown"
const AGE_CHILD: String = "child"
const AGE_ADULT: String = "adult"

# --- Mağaza fiyatları (güç satılmaz, yalnızca görünüm) ---
const SHOP_PRICES: Dictionary = {
	"common": { "crystals": 500, "ads": 2 },
	"rare": { "crystals": 1500, "ads": 5 },
	"legendary": { "crystals": 4000, "product_id": "buz_sovalyesi" },
	"starter_pack": { "bonus_crystals": 1500, "product_id": "baslangic_paketi" },
}

# --- Ödüllü reklam limitleri ---
const AD_DAILY_CHILD: int = 5
const AD_DAILY_ADULT: int = 12
const AD_SHOP_CRYSTAL_DAILY: int = 3
const AD_SHOP_CRYSTAL_REWARD: int = 60
const CONTINUE_PAUSE_FRAMES: int = 120 # 60Hz'de 2 saniye

func floor_crystals(floor_n: int) -> int:
	return maxi(0, floor_n) * CRYSTALS_PER_FLOOR

## Biten bir combo için yalnızca en yüksek kademe ödenir.
func combo_crystals(combo_floors: int) -> int:
	for tier in COMBO_CRYSTAL_TIERS:
		if combo_floors >= int(tier[0]):
			return int(tier[1])
	return 0

func daily_reward_for_streak(streak: int) -> int:
	var idx := clampi(maxi(1, streak) - 1, 0, DAILY_REWARDS.size() - 1)
	return DAILY_REWARDS[idx]

## Doğum yılı yalnızca yaş grubuna çevrilir; kendisi hiçbir zaman saklanmaz.
func classify_age_group(birth_year: int, current_year: int) -> String:
	if birth_year < 1900 or birth_year > current_year:
		return AGE_UNKNOWN
	return AGE_CHILD if (current_year - birth_year) < CHILD_AGE_LIMIT else AGE_ADULT

func can_show_real_money(age_group: String) -> bool:
	return age_group == AGE_ADULT

func daily_ad_limit_for(age_group: String) -> int:
	return AD_DAILY_ADULT if age_group == AGE_ADULT else AD_DAILY_CHILD
