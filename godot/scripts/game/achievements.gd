class_name Achievements
extends RefCounted

## Başarımlar ve günlük seri.
## 
## Tasarım kuralı: her başarım oyuncuya oyunu farklı oynamayı öğretmeli.
## "1000 kez zıpla" tipi salt sayaçlar değil; duvardan sekmeyi, combo
## zincirlemeyi, hız biriktirmeyi ödüllendiren hedefler.
static var ACHIEVEMENTS = [
	{
		"id": "ilk-tirmanis",
		"name": "İlk Tırmanış",
		"desc": "Bir oyunu tamamla",
		"check": func(s, _x): return s.runs >= 1,
	},
	{
		"id": "yukseliyor",
		"name": "Yükseliyor",
		"desc": "25. kata ulaş",
		"check": func(s, _x): return s.best_floor >= 25,
	},
	{
		"id": "bulutlarin-ustu",
		"name": "Bulutların Üstü",
		"desc": "50. kata ulaş",
		"check": func(s, _x): return s.best_floor >= 50,
	},
	{
		"id": "alaca-bolge",
		"name": "Alaca Bölge",
		"desc": "100. kata ulaşıp tema değiştir",
		"check": func(s, _x): return s.best_floor >= 100,
	},
	{
		"id": "stratosfer",
		"name": "Stratosfer",
		"desc": "200. kata ulaş",
		"check": func(s, _x): return s.best_floor >= 200,
	},
	{
		"id": "combo-baslangic",
		"name": "Zincir",
		"desc": "10 katlık combo yap",
		"check": func(s, _x): return s.best_combo >= 10,
	},
	{
		"id": "combo-usta",
		"name": "Wicked Sick",
		"desc": "30 katlık combo yap",
		"check": func(s, _x): return s.best_combo >= 30,
	},
	{
		"id": "godlike",
		"name": "Godlike",
		"desc": "40 katlık combo yap",
		"check": func(s, _x): return s.best_combo >= 40,
	},
	{
		"id": "duvar-adami",
		"name": "Duvar Adamı",
		"desc": "Tek oyunda 30 kez duvardan sek",
		"check": func(s, run): return (Util.nn(Util.g(run, "wall_bounces"), 0)) >= 30,
	},
	{
		"id": "tam-gaz",
		"name": "Tam Gaz",
		"desc": "Maksimum hızda zıpla",
		"check": func(s, run): return (Util.nn(Util.g(run, "max_jump_power"), 0)) >= 0.95,
	},
	{
		"id": "maratoncu",
		"name": "Maratoncu",
		"desc": "Toplam 1000 kat tırman",
		"check": func(s, _x): return s.total_floors >= 1000,
	},
	{
		"id": "sadik",
		"name": "Sadık",
		"desc": "7 gün üst üste oyna",
		"check": func(s, _x): return (Util.nn(Util.g(s, "best_streak"), 0)) >= 7,
	},
]


static func achievement_by_id(id):
	return Util.find(ACHIEVEMENTS, func(a): return a.id == id)


## Bir oyun bittikten sonra çağrılır.
## @returns yeni kazanılan başarımlar
static func evaluate(stats, unlocked_ids, run):
	var fresh = []
	for a in ACHIEVEMENTS:
		if (a.id in unlocked_ids):
			continue
		if a.check.call(stats, run):
			fresh.append(a)
	return fresh


# ---------- günlük seri ----------
## Yerel saate göre YYYY-MM-DD. UTC kullanmak gece yarısı kaymasına yol açar.
static func today():
	return Time.get_date_string_from_system()


static func days_between(a, b):
	var da = Time.get_unix_time_from_datetime_string(a + "T00:00:00")
	var db = Time.get_unix_time_from_datetime_string(b + "T00:00:00")
	return int(round((db - da) / 86400.0))


## Seriyi günceller.
## Bir veya daha fazla gün kaçırılırsa seri sıfırlanmaz,
## yalnızca bir basamak düşer (en az 1 olur).
## @returns {{streak:number, changed:boolean, dropped:boolean, broken:boolean}}
static func update_streak(stats, now = today()):
	var last = stats.last_play_date

	if not last:
		stats.streak = 1
		stats.last_play_date = now
		stats.best_streak = max(Util.nn(Util.g(stats, "best_streak"), 0), 1)
		return { "streak": 1, "changed": true, "dropped": false, "broken": false }

	var gap = days_between(last, now)
	if gap <= 0:
		var current = max(1, Util.nn(Util.g(stats, "streak"), 1))
		stats.streak = current
		return { "streak": current, "changed": false, "dropped": false, "broken": false }

	if gap == 1:
		stats.streak = max(1, (Util.nn(Util.g(stats, "streak"), 0)) + 1)
	else:
		# Gün kaçırılınca sıfırlama: bir basamak düşür, en az 1 olsun
		stats.streak = max(1, (Util.nn(Util.g(stats, "streak"), 1)) - 1)
	stats.last_play_date = now
	stats.best_streak = max(Util.nn(Util.g(stats, "best_streak"), 0), stats.streak)
	return { "streak": stats.streak, "changed": true, "dropped": gap > 1, "broken": gap > 1 }
