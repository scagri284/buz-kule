class_name Store
extends RefCounted

## Kalıcı veri. Tek dosyada (user://save.json) tutulur.
## Dosya yazılamazsa oyun bellekteki kopyayla çalışmaya devam eder.
const MAX_CLAIMED_KEYS = 200  # ödenmiş ödül anahtarı geçmiş sınırı

static var DEFAULTS = {
	"settings": {
		"sound": true,
		"music": true,
		"haptics": true,
		"shake": true,  # ekran sarsıntısı
		"flash": true,  # ekran parlamaları
	},
	"stats": {
		"runs": 0,
		"total_floors": 0,
		"total_jumps": 0,
		"total_wall_bounces": 0,
		"best_floor": 0,
		"best_score": 0,
		"best_combo": 0,
		"deaths": 0,
		"streak": 0,
		"best_streak": 0,
		"last_play_date": null,
	},
	"scores": [],  # { floor, score, combo, at } — en iyi 10
	"character": "harun",
	"achievements": [],  # kazanılan başarım id'leri
	"tutorial_done": false,
	# Gerçek parayla satın alınan kalıcı haklar (ilerleme sıfırlanınca silinmez)
	"purchases": {
		"products": [],  # satın alınan ürün id'leri
		"cosmetics": [],  # gerçek parayla açılan kozmetik id'leri
	},
	# Buz Kristali bakiyesi ve günlük ödül kaydı
	"economy": {
		"crystals": 0,  # mevcut bakiye (asla eksiye düşmez)
		"last_daily_date": null,  # günlük giriş ödülünün en son verildiği YYYY-MM-DD tarihi
		"claimed_rewards": [],  # aynı ödülün iki kez verilmesini önleyen anahtarlar
	},
	# Mağaza ve kozmetik envanteri (Aşama 3)
	"cosmetics": {
		"owned": [],  # sahip olunan kozmetik id'leri
		"equipped": {
			"cloak": null,
			"light": null,
			"trail": null,
		},
		"refund": 0,  # kaldırılan eşyalar için iade edilen, oyuncuya henüz söylenmemiş kristal
	},
	# Yalnızca yaş grubu saklanır; doğum yılı kesinlikle kaydedilmez
	"age_group": Economy.AGE_GROUPS.UNKNOWN,
	"age_prompt_done": false,
	# Günlük ödüllü reklam sayaçları (yerel tarihe göre her gün sıfırlanır)
	"ads": {
		"date": null,
		"total_today": 0,
		"shop_crystals_today": 0,
	},
	# Teklif ekranında bekleyen oyun sonucu (uygulama kapanırsa kaybolmasın)
	"pending_run": null,
	# Günün Kulesi (her gün sabit tohumlu günlük yarış kaydı)
	"daily_tower": {
		"date": null,
		"best_floor": 0,
		"best_score": 0,
		"attempts": 0,
	},
	# Günlük 3 mini görev ilerleme ve ödül kaydı
	"daily_quests": {
		"date": null,
		"progress": {},  # { [questId]: sayi }
		"claimed": [],  # bugün ödülü ödenmiş görev id'leri
	},
	# Işık feneri ve içinden çıkan pelerinler
	"lantern": {
		"light": LightLantern.START_LIGHT,
		"opened": 0,
		"dry": 0,  # üst üste nadir çıkmayan fener sayısı
		"cloaks": [],
		"worn": null,
	},
}

static var cache = DEFAULTS.duplicate(true)
static var available = true


static func merge(base, patch):
	var out = base.duplicate(true)
	for k in (Util.either(patch, {})).keys():
		if patch[k] and (Util.g(patch, k) is Dictionary) and (not (Util.g(patch, k) is Array)):
			out[k] = merge(Util.either(Util.g(base, k), {}), patch[k])
		elif patch[k] != null:
			out[k] = patch[k]
	return out


## Kayıttaki sayısal ve dizi alanlarını güvenli sınırlar içinde tutar.
static func normalize_cache():
	var c = int(floor(Util.num(Util.g(cache.economy, "crystals"))))
	cache.economy.crystals = max(0, c)
	if not (Util.g(cache.economy, "claimed_rewards") is Array):
		cache.economy.claimed_rewards = []
	if not (Util.g(cache.purchases, "products") is Array):
		cache.purchases = { "products": [], "cosmetics": [] }
	if not (Util.g(cache.purchases, "cosmetics") is Array):
		cache.purchases.cosmetics = []
	if (not cache.cosmetics) or not (Util.g(cache, "cosmetics") is Dictionary):
		cache.cosmetics = DEFAULTS.cosmetics.duplicate(true)
	if not (Util.g(cache.cosmetics, "owned") is Array):
		cache.cosmetics.owned = []
	if not (Util.g(cache.cosmetics, "equipped") is Dictionary):
		cache.cosmetics.equipped = {}
	# Gerçek parayla alınan kozmetikler her zaman sahip olunanlar listesinde bulunsun
	for cid in cache.purchases.cosmetics:
		if not (cid in cache.cosmetics.owned):
			cache.cosmetics.owned.append(cid)
	_refund_retired()
	# Yalnızca sahip olunan ve geçerli eşyalar takılı kalabilir
	var equipped = {}
	for slot in Cosmetics.SLOTS.values():
		var item = Cosmetics.get_cosmetic(Util.g(cache.cosmetics.equipped, slot))
		equipped[slot] = item.id if item and item.slot == slot and item.id in cache.cosmetics.owned else null
	cache.cosmetics.equipped = equipped
	# Yaş grubu geçersizse güvenli varsayılana (unknown) düş
	if not (cache.age_group in Economy.AGE_GROUPS.values()):
		cache.age_group = Economy.AGE_GROUPS.UNKNOWN
	cache.age_prompt_done = Util.truthy(cache.age_prompt_done)
	if (not cache.ads) or not (Util.g(cache, "ads") is Dictionary):
		cache.ads = { "date": null, "total_today": 0, "shop_crystals_today": 0 }
	cache.ads.total_today = max(0, int(floor(Util.num(Util.g(cache.ads, "total_today")))))
	cache.ads.shop_crystals_today = max(0, int(floor(Util.num(Util.g(cache.ads, "shop_crystals_today")))))
	if (not cache.daily_tower) or not (Util.g(cache, "daily_tower") is Dictionary):
		cache.daily_tower = { "date": null, "best_floor": 0, "best_score": 0, "attempts": 0 }
	if (not cache.daily_quests) or not (Util.g(cache, "daily_quests") is Dictionary):
		cache.daily_quests = { "date": null, "progress": {}, "claimed": [] }
	if (not cache.daily_quests.progress) or not (Util.g(cache.daily_quests, "progress") is Dictionary):
		cache.daily_quests.progress = {}
	if not (Util.g(cache.daily_quests, "claimed") is Array):
		cache.daily_quests.claimed = []
	if not (Util.g(cache, "lantern") is Dictionary):
		cache.lantern = DEFAULTS.lantern.duplicate(true)
	for key in ["light", "opened", "dry"]:
		cache.lantern[key] = max(0, int(floor(Util.num(Util.g(cache.lantern, key)))))
	if not (Util.g(cache.lantern, "cloaks") is Array):
		cache.lantern.cloaks = []
	if not (cache.lantern.worn in cache.lantern.cloaks):
		cache.lantern.worn = null
	if cache.lantern.worn:  # aynı anda tek pelerin giyilir
		cache.cosmetics.equipped.cloak = null


## Mağazadan kaldırılan eşyaların kristalini geri verir. Eşya listeden silindiği için
## aynı iade ikinci kez yapılmaz; gerçek parayla alınanlara dokunulmaz.
static func _refund_retired():
	var cos = cache.cosmetics
	var back = 0
	for id in Cosmetics.RETIRED:
		if id in cos.owned and not (id in cache.purchases.cosmetics):
			cos.owned.erase(id)
			back += Cosmetics.RETIRED[id]
	# yarım kalmış "reklamla aç" ilerlemesi de kristale döner
	var watched = Util.g(cos, "ad_progress")
	if watched is Dictionary:
		for id in watched:
			if (Cosmetics.RETIRED.has(id) or Cosmetics.get_cosmetic(id)) and Util.num(watched[id]) < (2 if Util.nn(Util.g(Cosmetics.RETIRED, id), 0) == 500 else 5):
				back += clampi(int(Util.num(watched[id])), 0, 5) * Economy.AD_REWARDS.shop_crystals
	cos.erase("ad_progress")
	cos.refund = max(0, int(Util.num(Util.g(cos, "refund")))) + back
	cache.economy.crystals += back


## İade edilen kristali bir kez bildirmek için döndürür ve sıfırlar.
static func take_refund_note():
	var n = cache.cosmetics.refund
	if n > 0:
		cache.cosmetics.refund = 0
		save()
	return n


static var path = "user://save.json"


## Kaydı diskten okur. Dosya yoksa veya bozuksa varsayılanlarla başlar.
static func load_save():
	available = true
	var raw = FileAccess.get_file_as_string(path) if path != "" and FileAccess.file_exists(path) else ""
	return load_text(raw)


static func load_text(raw):
	var parser = JSON.new()
	if raw != "" and parser.parse(raw) == OK and parser.data is Dictionary:
		cache = merge(DEFAULTS, _whole_numbers(parser.data))
	else:
		cache = DEFAULTS.duplicate(true)
	normalize_cache()
	return cache


## JSON bütün sayıları ondalıklı okur; tam sayıları yeniden tam sayı yapar.
static func _whole_numbers(v):
	if v is float and is_finite(v) and v == floor(v) and absf(v) < 9.0e15:
		return int(v)
	if v is Dictionary:
		for k in v:
			v[k] = _whole_numbers(v[k])
	elif v is Array:
		for i in v.size():
			v[i] = _whole_numbers(v[i])
	return v


## Önce yan dosyaya yazılır, sonra yer değiştirilir: yarıda kesilen kayıt eskisini bozmaz.
static func save():
	if not available or path == "":
		return
	var f = FileAccess.open(path + ".tmp", FileAccess.WRITE)
	if f == null:
		available = false
		return
	f.store_string(JSON.stringify(cache))
	f.close()
	if DirAccess.rename_absolute(path + ".tmp", path) != OK:
		push_warning("Kayıt dosyası yazılamadı: " + path)

static func data():
	return cache
static func settings():
	return cache.settings
static func stats():
	return cache.stats
static func scores():
	return cache.scores


static func set_setting(key, value):
	cache.settings[key] = value
	save()

static func character():
	return cache.character
static func achievements():
	return cache.achievements
static func purchases():
	return cache.purchases
static func economy():
	return cache.economy
static func crystals():
	return max(0, int(floor(Util.num(Util.g(cache.economy, "crystals")))))
static func age_group():
	return cache.age_group
static func needs_age_gate():
	return not cache.age_prompt_done


## Doğum yılını yalnızca yaş grubuna çevirip kaydeder.
## Doğum yılının kendisi bellekte veya depolamada saklanmaz.
static func submit_birth_year(birth_year, current_year = Util.current_year()):
	var group = Economy.classify_age_group(birth_year, current_year)
	cache.age_group = group
	cache.age_prompt_done = true
	save()
	return group


## Kullanıcı yılı belirtmek istemezse yaş grubu "unknown" olarak kaydedilir.
static func skip_age_gate():
	cache.age_group = Economy.AGE_GROUPS.UNKNOWN
	cache.age_prompt_done = true
	save()
	return cache.age_group


## Bir ödül anahtarı daha önce ödenmiş mi?
static func is_reward_claimed(reward_key):
	if not reward_key:
		return false
	return (reward_key in cache.economy.claimed_rewards)


## Bakiyeye Buz Kristali ekler.
## rewardKey verilirse aynı ödül ikinci kez kesinlikle ödenmez.
static func add_crystals(amount, reward_key = null):
	var n = int(floor(Util.num(amount)))
	if n <= 0:
		return { "granted": false, "added": 0, "balance": crystals() }
	if reward_key and (reward_key in cache.economy.claimed_rewards):
		return { "granted": false, "added": 0, "balance": crystals() }

	cache.economy.crystals = crystals() + n
	if reward_key:
		cache.economy.claimed_rewards.append(reward_key)
		if cache.economy.claimed_rewards.size() > MAX_CLAIMED_KEYS:
			cache.economy.claimed_rewards = cache.economy.claimed_rewards.slice(-MAX_CLAIMED_KEYS)
	save()
	return { "granted": true, "added": n, "balance": crystals() }


## Bakiyeden Buz Kristali harcar. Bakiye asla eksiye düşmez.
static func spend_crystals(amount):
	var cost = int(floor(Util.num(amount)))
	var current = crystals()
	if cost <= 0:
		return { "ok": false, "spent": 0, "missing": 0, "balance": current }
	if current < cost:
		return { "ok": false, "spent": 0, "missing": cost - current, "balance": current }
	cache.economy.crystals = max(0, current - cost)
	save()
	return { "ok": true, "spent": cost, "missing": 0, "balance": crystals() }


## Günlük giriş ödülünü yerel tarihe göre günde en fazla bir kez verir.
static func claim_daily_login(now = Achievements.today()):
	var last = cache.economy.last_daily_date
	if last == now or (last and now < last):
		return {
			"claimed": false,
			"amount": 0,
			"streak": max(1, Util.either(Util.g(cache.stats, "streak"), 1)),
			"dropped": false,
		}

	var streak_res = Achievements.update_streak(cache.stats, now)
	var amount = Economy.daily_reward_for_streak(streak_res.streak)
	var grant = add_crystals(amount, "daily:" + Util.s(now))
	cache.economy.last_daily_date = now
	save()

	return {
		"claimed": grant.granted,
		"amount": grant.added,
		"streak": streak_res.streak,
		"dropped": streak_res.dropped,
	}


## Gerçek parayla alınan ürünü ve açtığı kozmetikleri kalıcı olarak kaydeder.
static func record_real_money_purchase(product_id, cosmetic_ids = []):
	if product_id and (not (product_id in cache.purchases.products)):
		cache.purchases.products.append(product_id)
	for id in cosmetic_ids:
		if not (id in cache.purchases.cosmetics):
			cache.purchases.cosmetics.append(id)
		if not (id in cache.cosmetics.owned):
			cache.cosmetics.owned.append(id)
	save()

static func owned_cosmetics():
	return cache.cosmetics.owned
static func equipped_cosmetics():
	return cache.cosmetics.equipped


static func has_cosmetic(id):
	return (id in cache.cosmetics.owned)


static func has_product(product_id):
	return (product_id in cache.purchases.products)


## Bir kozmetiği Buz Kristali ile satın alır.
## Yetersiz bakiyede kaç kristal eksik olduğunu döndürür, bakiyeyi eksiye düşürmez.
static func buy_cosmetic_with_crystals(id):
	var item = Cosmetics.get_cosmetic(id)
	if not item:
		return { "ok": false, "reason": "invalid", "missing": 0, "balance": crystals() }
	if has_cosmetic(id):
		return { "ok": false, "reason": "owned", "missing": 0, "balance": crystals() }

	var paid = spend_crystals(Util.g(item, "crystals"))
	if not paid.ok:
		return { "ok": false, "reason": "insufficient", "missing": paid.missing, "balance": paid.balance }

	cache.cosmetics.owned.append(id)
	equip_cosmetic(id)  # alınan ürün hemen takılır
	return { "ok": true, "item": item, "spent": paid.spent, "balance": crystals() }


## Sahip olunan bir kozmetiği kendi slotuna takar.
static func equip_cosmetic(id):
	var item = Cosmetics.get_cosmetic(id)
	if (not item) or (not has_cosmetic(id)):
		return false
	cache.cosmetics.equipped[item.slot] = id
	if item.slot == Cosmetics.SLOTS.CLOAK:
		cache.lantern.worn = null
	save()
	return true


## Belirli bir slottaki kozmetiği çıkarır.
static func unequip_cosmetic(slot):
	if not slot in cache.cosmetics.equipped:
		return false
	cache.cosmetics.equipped[slot] = null
	if slot == Cosmetics.SLOTS.CLOAK:
		cache.lantern.worn = null
	save()
	return true


## Giyilen pelerin: fenerden çıkan veya mağazadan alınan. Yoksa null.
static func worn_cloak():
	return Util.either(LightLantern.get_cloak(cache.lantern.worn), Cosmetics.get_cosmetic(cache.cosmetics.equipped.cloak))


# ---------- günlük reklam limitleri (Aşama 5) ----------
static func sync_ad_date(now = Achievements.today()):
	if cache.ads.date != now:
		cache.ads.date = now
		cache.ads.total_today = 0
		cache.ads.shop_crystals_today = 0
		save()


## Bugünkü reklam kullanım ve kalan hak özetini döndürür.
static func ad_status(now = Achievements.today()):
	sync_ad_date(now)
	var daily_limit = Economy.daily_ad_limit_for(cache.age_group)
	var total_today = cache.ads.total_today
	var shop_crystals_today = cache.ads.shop_crystals_today
	return {
		"total_today": total_today,
		"daily_limit": daily_limit,
		"remaining_today": max(0, daily_limit - total_today),
		"shop_crystals_today": shop_crystals_today,
		"shop_crystal_limit": Economy.AD_LIMITS.shop_crystal_daily,
		"shop_remaining": max(0, Economy.AD_LIMITS.shop_crystal_daily - shop_crystals_today),
	}


## Verilen reklam yeri için günlük limit müsait mi?
static func can_watch_ad(placement, now = Achievements.today()):
	var st = ad_status(now)
	if st.total_today >= st.daily_limit:
		return {
			"ok": false,
			"reason": "daily-limit",
			"message": "Günlük reklam limitine ulaştın (" + Util.s(st.total_today) + "/" + Util.s(st.daily_limit) + ").",
			"status": st,
		}
	if placement == "shop-crystals" and st.shop_crystals_today >= st.shop_crystal_limit:
		return {
			"ok": false,
			"reason": "shop-limit",
			"message": "Günlük kristal reklam hakkın doldu (" + Util.s(st.shop_crystals_today) + "/" + Util.s(st.shop_crystal_limit) + ").",
			"status": st,
		}
	return { "ok": true, "reason": "ok", "message": "", "status": st }


## Başarıyla tamamlanan bir ödüllü reklamı günlük sayaca işler.
static func record_ad_watched(placement, now = Achievements.today()):
	sync_ad_date(now)
	cache.ads.total_today += 1
	if placement == "shop-crystals":
		cache.ads.shop_crystals_today += 1
	save()
	return ad_status(now)

# ---------- tek seferlik oyun sonucu kaydı (devam & kapanma güvenliği) ----------
static func pending_run():
	return cache.pending_run


## Teklif ekranında beklerken oyun sonucunu geçici olarak güvenceye alır.
static func set_pending_run(run_result):
	cache.pending_run = run_result.duplicate(true) if run_result else null
	save()


## Oyuncu devam etmeyi seçtiğinde geçici ölümü kaydetmeden temizler.
static func clear_pending_run():
	if not cache.pending_run:
		return
	cache.pending_run = null
	save()


## Bir oyun sonucunu istatistik, skor, kristal ve başarımlara YALNIZCA BİR KEZ işler.
## Teklif ekranında uygulama kapansa bile bir sonraki açılışta çağrılarak sonuç kurtarılır.
static func finalize_run(run_override = null):
	var run = Util.either(run_override, cache.pending_run)
	if not run:
		return { "committed": false, "last_run": null, "grant": null, "unlocks": [] }

	var reward_key = "run:" + Util.s(Util.either(Util.g(run, "run_id"), Util.s(run.floor) + "-" + Util.s(run.score) + "-" + Util.s(Util.now_ms())))
	# Aynı oyun zaten işlendiyse ikinci kez asla sayma
	if is_reward_claimed(reward_key):
		cache.pending_run = null
		save()
		return { "committed": false, "last_run": null, "grant": null, "unlocks": [] }

	var before = cache.stats.duplicate(true)
	var last_run = record_run(run)
	Achievements.update_streak(cache.stats)
	cache.lantern.light += LightLantern.light_for_run(run, before.best_floor)

	# Günün Kulesi modundaysa günlük rekoru da güncelle
	if Util.g(run, "mode") == "daily":
		var dt = daily_tower_status(Util.either(Util.g(run, "daily_date"), Achievements.today()))
		dt.attempts += 1
		var new_daily_record = run.floor > dt.best_floor
		if new_daily_record:
			dt.best_floor = run.floor
		if run.score > dt.best_score:
			dt.best_score = run.score
		last_run.new_daily_record = new_daily_record

	# Kristali tek seferlik anahtarla ekle (0 kristal olsa bile anahtarı işaretle)
	var grant = null
	if (Util.either(Util.g(run, "crystals"), 0)) > 0:
		grant = add_crystals(Util.g(run, "crystals"), reward_key)
	else:
		cache.economy.claimed_rewards.append(reward_key)
		if cache.economy.claimed_rewards.size() > MAX_CLAIMED_KEYS:
			cache.economy.claimed_rewards = cache.economy.claimed_rewards.slice(-MAX_CLAIMED_KEYS)
		grant = { "granted": true, "added": 0, "balance": crystals() }

	var chars = Characters.newly_unlocked(before, cache.stats)
	var fresh = Achievements.evaluate(cache.stats, cache.achievements, run)
	if fresh.size():
		grant_achievements(fresh.map(func(a): return a.id))

	# Günlük 3 mini görevi güncelle ve tamamlananların kristal ödülünü tekil olarak öde
	var quest_res = update_daily_quests_from_run(run, Util.either(Util.g(run, "daily_date"), Achievements.today()))
	if quest_res.quest_crystals > 0:
		grant = Util.merged([grant, { "balance": crystals(), "quest_crystals": quest_res.quest_crystals }])

	# Yeni Tırmanıcı Rütbesine çıkıldıysa tek seferlik prestij kristal ödülünü öde
	var new_ranks = []
	var rank_crystals = 0
	for r in Economy.CLIMBER_RANKS:
		if r.reward <= 0:
			continue
		if before.total_floors < r.min_floors and cache.stats.total_floors >= r.min_floors:
			var rg = add_crystals(r.reward, "rank:" + Util.s(r.id))
			if rg.granted:
				rank_crystals += rg.added
				new_ranks.append(r)
	if rank_crystals > 0:
		grant = Util.merged([grant, { "balance": crystals(), "rank_crystals": rank_crystals }])

	cache.pending_run = null
	save()

	return {
		"committed": true,
		"last_run": last_run,
		"grant": grant,
		"quest_crystals": quest_res.quest_crystals,
		"rank_crystals": rank_crystals,
		"new_ranks": new_ranks,
		"completed_quests": quest_res.completed,
		"unlocks": chars.map(func(c): return c.name) + fresh.map(func(a): return a.name) + new_ranks.map(func(r): return "Rütbe: " + Util.s(r.name) + " (+" + Util.s(r.reward) + "◆)") + quest_res.completed.map(func(q): return Util.s(q.name) + " (+" + Util.s(q.reward) + "◆)"),
		"run": run,
	}


static func lantern():
	return cache.lantern


## Dolu feneri açar ve içindekini verir. Fener dolmadıysa null döner.
static func open_lantern(rng = Util.rand):
	var l = cache.lantern
	if l.light < LightLantern.COST:
		return null
	var reward = LightLantern.roll(l.cloaks, l.dry, rng)
	l.light -= LightLantern.COST
	l.opened += 1
	l.dry = l.dry + 1 if reward.tier == "common" else 0
	if reward.cloak:
		l.cloaks.append(reward.cloak)
		wear_cloak(reward.cloak)
	add_crystals(reward.crystals)
	save()
	return reward


## id null ise karakterin kendi rengine döner.
static func wear_cloak(id):
	if id != null and not (id in cache.lantern.cloaks):
		return false
	cache.lantern.worn = id
	cache.cosmetics.equipped.cloak = null
	save()
	return true


## Oyuncunun mevcut Tırmanıcı Rütbesini döndürür.
static func current_rank():
	return Economy.rank_for_floors(cache.stats.total_floors)


## Gerçek para (veya geliştirme testi) ile alınan ürünü kalıcı olarak teslim eder.
static func grant_real_money_product(product_id):
	if product_id == Economy.SHOP_PRICES.legendary.product_id:
		if has_cosmetic("buz-sovalyesi"):
			return { "ok": false, "reason": "owned", "message": "Bu kostüme zaten sahipsin." }
		record_real_money_purchase(product_id, ["buz-sovalyesi"])
		return {
			"ok": true,
			"product_id": product_id,
			"bonus_crystals": 0,
			"message": "Buz Şövalyesi açıldı!",
		}

	if product_id == Economy.SHOP_PRICES.starter_pack.product_id:
		if has_product(product_id):
			return { "ok": false, "reason": "owned", "message": "Başlangıç Paketi tek seferliktir." }
		record_real_money_purchase(product_id, ["altin-kasif"])
		var bonus = add_crystals(Economy.SHOP_PRICES.starter_pack.bonus_crystals, "product:" + Util.s(product_id))
		save()
		return {
			"ok": true,
			"product_id": product_id,
			"bonus_crystals": bonus.added,
			"message": "Başlangıç Paketi açıldı! Altın Kaşif + " + Util.s(bonus.added) + " kristal",
		}

	return { "ok": false, "reason": "unknown", "message": "Bilinmeyen ürün." }


## Mağazadan geri yüklenen kalıcı ürünlerin kozmetik haklarını envantere işler.
## Bonus kristalleri ikinci kez vermez (idempotent).
static func restore_real_money_purchases(product_ids = []):
	var all = cache.purchases.products + product_ids
	var restored_cosmetics = []

	if all.has(Economy.SHOP_PRICES.legendary.product_id):
		record_real_money_purchase(Economy.SHOP_PRICES.legendary.product_id, ["buz-sovalyesi"])
		restored_cosmetics.append("buz-sovalyesi")
	if all.has(Economy.SHOP_PRICES.starter_pack.product_id):
		record_real_money_purchase(Economy.SHOP_PRICES.starter_pack.product_id, ["altin-kasif"])
		restored_cosmetics.append("altin-kasif")

	save()
	return {
		"restored_count": restored_cosmetics.size(),
		"cosmetics": restored_cosmetics,
	}


static func set_character(id):
	cache.character = id
	save()


static func mark_tutorial_done():
	cache.tutorial_done = true
	save()
static func tutorial_done():
	return cache.tutorial_done


static func grant_achievements(ids):
	for id in ids:
		if not (id in cache.achievements):
			cache.achievements.append(id)
	save()


## Bugünün sabit tohumlu kule rekorunu döndürür (yeni günde sıfırlanır).
static func daily_tower_status(now = Achievements.today()):
	if cache.daily_tower.date != now:
		cache.daily_tower = { "date": now, "best_floor": 0, "best_score": 0, "attempts": 0 }
		save()
	return cache.daily_tower


## Bugünün 3 mini görevini ilerleme ve tamamlanma durumuyla döndürür.
static func daily_quest_list(now = Achievements.today()):
	if cache.daily_quests.date != now:
		cache.daily_quests = { "date": now, "progress": {}, "claimed": [] }
		save()
	var _f1 = func(q):
		var value = min(q.target, max(0, int(floor(Util.either(Util.g(cache.daily_quests.progress, q.id), 0)))))
		var done = (q.id in cache.daily_quests.claimed)
		return Util.merged([q, { "value": value, "done": done }])
	return Economy.daily_quests_for_date(now).map(_f1)


## Biten bir oyunun metriklerini bugünün 3 görevine işler.
## Yeni tamamlanan her görevin kristal ödülünü tekil anahtarla yalnızca bir kez verir.
static func update_daily_quests_from_run(run, now = Achievements.today()):
	var list = daily_quest_list(now)
	var completed = []
	var quest_crystals = 0

	var inc_map = {
		"dives": Util.either(Util.g(run, "dives"), 0),
		"springs": Util.either(Util.g(run, "springs"), 0),
		"pickups": (Util.either(Util.g(run, "coins_collected"), 0)) + (Util.either(Util.g(run, "golds_collected"), 0)),
		"wall_bounces": Util.either(Util.g(run, "wall_bounces"), 0),
		"combo10": 1 if (Util.either(Util.g(run, "combo10"), 0)) > 0 or (Util.either(Util.g(run, "combo"), 0)) >= 10 else 0,
		"floor30": 1 if (Util.either(Util.g(run, "floor"), 0)) >= 30 else 0,
		"daily_runs": 1 if Util.g(run, "mode") == "daily" else 0,
		"wall_chains": Util.either(Util.g(run, "wall_chains"), 0),
		"total_floors": Util.either(Util.g(run, "floor"), 0),
	}

	for q in list:
		if q.done:
			continue
		var add = max(0, int(floor(Util.either(Util.g(inc_map, q.metric), 0))))
		if add <= 0:
			continue
		var next = min(q.target, q.value + add)
		cache.daily_quests.progress[q.id] = next
		if next >= q.target:
			var reward_key = "quest:" + Util.s(now) + ":" + Util.s(q.id)
			var grant = add_crystals(q.reward, reward_key)
			cache.daily_quests.claimed.append(q.id)
			if grant.granted:
				quest_crystals += grant.added
				completed.append(q)
	if completed.size() > 0 or inc_map.values().any(func(v): return v > 0):
		save()
	return { "completed": completed, "quest_crystals": quest_crystals }


## Bir oyunun sonucunu kaydeder, yeni rekor olup olmadığını döndürür.
static func record_run(o = {}):
	var floor_ = o.get("floor")
	var score = o.get("score")
	var combo = o.get("combo")
	var jumps = o.get("jumps")
	var wall_bounces = o.get("wall_bounces", 0)
	var s = cache.stats
	s.runs += 1
	s.deaths += 1
	s.total_floors += floor_
	s.total_jumps += jumps
	s.total_wall_bounces += wall_bounces

	var new_floor_record = floor_ > s.best_floor
	var new_score_record = score > s.best_score
	if new_floor_record:
		s.best_floor = floor_
	if new_score_record:
		s.best_score = score
	if combo > s.best_combo:
		s.best_combo = combo

	cache.scores.append({ "floor": floor_, "score": score, "combo": combo, "at": Util.now_ms() })
	cache.scores.sort_custom(func(a, b): return (b.score - a.score) < 0)
	cache.scores = cache.scores.slice(0, 10)

	save()
	return { "new_floor_record": new_floor_record, "new_score_record": new_score_record }


static func reset_all():
	# Gerçek parayla alınanlar ve yaş grubu korunur, yalnızca oyun ilerlemesi sıfırlanır
	var preserved_purchases = cache.purchases.duplicate(true)
	var preserved_age_group = cache.age_group
	var preserved_age_done = cache.age_prompt_done
	cache = DEFAULTS.duplicate(true)
	cache.purchases = preserved_purchases
	cache.age_group = preserved_age_group
	cache.age_prompt_done = preserved_age_done
	# Gerçek parayla alınan kozmetikler sıfırlamadan sonra da envanterde kalsın
	cache.cosmetics.owned = preserved_purchases.cosmetics.duplicate()
	save()
