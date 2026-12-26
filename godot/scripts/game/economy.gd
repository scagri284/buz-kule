class_name Economy
extends RefCounted

## Oyunun bütün fiyat, ödül, yaş sınırı ve limit sabitleri tek dosyada.
## Denge ayarı gerektiğinde yalnızca bu dosyaya dokunmak yeterlidir.
# --- Buz Kristali ödülleri ---
const CRYSTALS_PER_FLOOR = 1  # oyunda ulaşılan her kat 1 kristal verir

# Biten combo kademeleri: [minimum kat, kristal ödülü]
# Büyükten küçüğe sıralıdır; yalnızca ulaşılan en yüksek kademe ödenir.
const COMBO_CRYSTAL_TIERS = [
	[40, 50],
	[30, 30],
	[20, 15],
	[10, 5],
]

# Günlük giriş ödülleri (seri gününe göre: 1..7. gün, sonraki günlerde son değer)
const DAILY_REWARDS = [50, 60, 75, 90, 110, 130, 150]

# --- Yaş sınırı (Aşama 4) ---
const CHILD_AGE_LIMIT = 13  # 13 yaş altı ve bilinmeyen yaş çocuk koruması alır

const AGE_GROUPS = {
	"UNKNOWN": "unknown",  # yaş belirtilmedi (güvenli çocuk koruması)
	"CHILD": "child",  # yaş sınırının altında
	"ADULT": "adult",  # yaş sınırı ve üzeri
}

# --- Bloklarda toplanabilir coin ve altın ödülleri ---
const PICKUP_REWARDS = {
	"coin": 2,  # parlak buz/gümüş coin (kristal karşılığı)
	"gold": 5,  # nadir altın sikke (kristal karşılığı)
}

const PICKUP_CHANCE = {
	"min_floor": 2,  # hangi kattan itibaren çıkabilir
	"coin": 0.28,  # standart coin olasılığı
	"gold": 0.10,  # nadir altın olasılığı
	"gold_every": 15,  # her 15. katta garanti altın
}

# --- Mağaza fiyatları (Aşama 3) ---
const SHOP_PRICES = {
	"common": 500,
	"rare": 1500,
	# gerçek parayla alınmış eski ürünler: şimdilik satılmaz, hakları korunur
	"legendary": { "price_label": "89,99 TL", "product_id": "buz_sovalyesi" },
	"starter_pack": {
		"price_label": "59,99 TL",
		"bonus_crystals": 1500,
		"product_id": "baslangic_paketi",
	},
}

# --- Ödüllü reklam limitleri ve ödülleri (Aşama 5) ---
const AD_LIMITS = {
	"daily_child": 5,  # çocuk veya yaşı bilinmeyen oyuncular için günlük toplam reklam
	"daily_adult": 12,  # 13+ oyuncular için günlük toplam reklam
	"shop_crystal_daily": 3,  # mağazada kristal için günlük en fazla reklam
	"continue_per_run": 1,  # oyun başına en fazla devam et reklamı
	"double_crystals_per_run": 1,  # oyun başına en fazla 2x kristal reklamı
}

const AD_REWARDS = {
	"shop_crystals": 60,  # mağazada reklam başına verilen kristal
}

# Devam edince ekranın sabit kalacağı süre (60Hz'de 120 kare = 2 saniye)
const CONTINUE_PAUSE_FRAMES = 120

# --- Günlük 3 mini görev havuzu (tüm ödüller tek merkezde) ---
const DAILY_QUEST_POOL = [
	{ "id": "dive-3", "name": "Buz Dalgıcı", "desc": "3 kez Buz Dalışı yap", "metric": "dives", "target": 3, "reward": 30 },
	{ "id": "spring-2", "name": "Yaylı Sıçrayış", "desc": "2 Yaylı Buz'dan fırlatıl", "metric": "springs", "target": 2, "reward": 30 },
	{ "id": "coins-10", "name": "Hazine Avı", "desc": "10 coin veya altın topla", "metric": "pickups", "target": 10, "reward": 40 },
	{ "id": "wall-8", "name": "Duvar Ustası", "desc": "8 kez duvardan sek", "metric": "wall_bounces", "target": 8, "reward": 30 },
	{ "id": "combo-10", "name": "Buz Zinciri", "desc": "Tek oyunda 10+ combo yap", "metric": "combo10", "target": 1, "reward": 45 },
	{ "id": "floor-30", "name": "Yüksek İrtifa", "desc": "Tek oyunda 30. kata ulaş", "metric": "floor30", "target": 1, "reward": 40 },
	{ "id": "daily-run", "name": "Günün Meydan Okuması", "desc": "1 kez Günün Kulesi oyna", "metric": "daily_runs", "target": 1, "reward": 35 },
	{ "id": "overdrive-2", "name": "Kıvılcım Zinciri", "desc": "2 kez Duvar Zinciri yap", "metric": "wall_chains", "target": 2, "reward": 40 },
	{ "id": "floors-60", "name": "Tırmanış Maratonu", "desc": "Toplam 60 kat tırman", "metric": "total_floors", "target": 60, "reward": 35 },
]


## Verilen tarih için deterministik olarak 3 farklı günlük görev seçer.
static func daily_quests_for_date(date_str):
	var h = (2166136261) & 0xFFFFFFFF
	var s = "quests:" + Util.s(Util.either(date_str, "today"))
	for i in range(s.length()):
		h ^= s.unicode_at(i)
		h = (Util.imul(h, 16777619)) & 0xFFFFFFFF
	var pool = DAILY_QUEST_POOL.duplicate()
	var chosen = []
	for i in range(3):
		if not (pool.size() > 0):
			break
		h = (Util.imul(h ^ (h >> 15), 2246822519)) & 0xFFFFFFFF
		var idx = h % pool.size()
		chosen.append(pool.pop_at(idx))
	return chosen


# ---------- saf hesaplama yardımcıları ----------
## Ulaşılan kat sayısına göre kazanılan kristal.
static func floor_crystals(floor_):
	var n = int(floor(Util.num(floor_)))
	return max(0, n) * CRYSTALS_PER_FLOOR


## Biten bir combo için kristal ödülü.
## Yalnızca en yüksek kademe ödenir (kademeler toplanmaz).
static func combo_crystals(combo_floors):
	var n = int(floor(Util.num(combo_floors)))
	for _e1 in COMBO_CRYSTAL_TIERS:
		var min_floors = _e1[0]
		var reward = _e1[1]
		if n >= min_floors:
			return reward
	return 0


## Seri gününe göre günlük giriş ödülü (en az 1. gün, 7+ günde 150).
static func daily_reward_for_streak(streak):
	var day = max(1, int(floor(Util.either(Util.num(streak), 1))))
	var idx = min(day - 1, DAILY_REWARDS.size() - 1)
	return DAILY_REWARDS[idx]


## Bloktan toplanan coin veya altının kristal değeri.
static func pickup_crystals(type):
	return Util.either(Util.g(PICKUP_REWARDS, type), 0)


## Doğum yılından yalnızca yaş grubunu çıkarır.
## Doğum yılının kendisi hiçbir yerde kaydedilmez veya paylaşılmaz.
static func classify_age_group(birth_year, current_year = Util.current_year()):
	var y = int(floor(Util.num(birth_year)))
	if (not is_finite(y)) or y < 1900 or y > current_year:
		return AGE_GROUPS.UNKNOWN
	var age = current_year - y
	return AGE_GROUPS.CHILD if age < CHILD_AGE_LIMIT else AGE_GROUPS.ADULT


## 13 yaş altı ve yaşı bilinmeyen oyuncularda gerçek para teklifleri gizlenir.
static func can_show_real_money(age_group):
	return age_group == AGE_GROUPS.ADULT

# --- Tırmanıcı Rütbeleri (toplam kata göre prestij + tek seferlik kristal ödülü) ---
const CLIMBER_RANKS = [
	{ "id": "cirak", "name": "Çırak", "min_floors": 0, "reward": 0, "color": "#9db8cc", "bg": "rgba(157,184,204,0.16)" },
	{ "id": "kasif", "name": "Kaşif", "min_floors": 100, "reward": 75, "color": "#7ef2ff", "bg": "rgba(126,242,255,0.18)" },
	{ "id": "avci", "name": "Buzul Avcısı", "min_floors": 350, "reward": 125, "color": "#7ef5b5", "bg": "rgba(126,245,181,0.18)" },
	{ "id": "usta", "name": "Zirve Ustası", "min_floors": 800, "reward": 200, "color": "#ffd166", "bg": "rgba(255,209,102,0.20)" },
	{ "id": "efsane", "name": "Kule Efsanesi", "min_floors": 1800, "reward": 350, "color": "#d4b3ff", "bg": "rgba(212,179,255,0.22)" },
]


## Toplam çıkılan kata göre oyuncunun mevcut rütbesini döndürür.
static func rank_for_floors(total_floors):
	var n = max(0, int(floor(Util.num(total_floors))))
	var cur = CLIMBER_RANKS[0]
	for r in CLIMBER_RANKS:
		if n >= r.min_floors:
			cur = r
	return cur


## Bir sonraki rütbeyi döndürür (en üst rütbede null).
static func next_rank_for_floors(total_floors):
	var n = max(0, int(floor(Util.num(total_floors))))
	for r in CLIMBER_RANKS:
		if n < r.min_floors:
			return r
	return null


## Yaş grubuna göre günlük en fazla ödüllü reklam hakkı.
static func daily_ad_limit_for(age_group):
	return AD_LIMITS.daily_adult if age_group == AGE_GROUPS.ADULT else AD_LIMITS.daily_child
