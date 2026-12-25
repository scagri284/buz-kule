extends Node2D

## Ana sahne: ekran akışı, girdi, sabit adımlı döngü ve çizim sırası.
##
## Oyun kuralları scripts/game altında, çizim scripts/render ve scripts/ui altında.

signal modal_closed(result)

const STEP = 1.0 / 60.0
const PAUSE_RECT = Rect2(182, 11, 35, 35)

var cv = Cv.new()
var renderer = null
var acc = 0.0
var modal = null

var screen = "menu"  # age-gate | menu | game | settings | scores | characters | achievements | shop
var regions = []
var last_run = null
var died_at = 0
var share_state = null
var last_unlocks = []
var last_run_result = null
var confirm_wipe = false  # ayarlarda sıfırlama onayı açık mı
var settings_notice = ""  # ayarlar ekranında kısa bilgi metni
var daily_banner = null  # yeni gün açılışında gösterilen günlük ödül bilgisi
var last_run_crystals = null  # son oyunda kazanılan kristal dökümü
var shop_tab = Cosmetics.SLOTS.ACCESSORY  # mağazada aktif sekme
var rewards_tab = "quests"  # ödüller ekranında aktif sekme (quests | achievements)
var shop_confirm_item = null  # satın alma onayı bekleyen kozmetik
var shop_notice = ""  # mağaza ekranı durum mesajı
var age_input = ""  # yaş ekranında geçici girilen rakamlar (kaydedilmez!)
var age_error = ""  # geçersiz yıl uyarısı
var doubled_this_run = false  # bu oyunda 2x kristal reklamı izlendi mi (en fazla 1)
var dead_feedback = null  # ölüm ekranı reklam/durum mesajı
var busy_modal = false  # test reklamı veya test ödemesi açıkken çift tıklamayı engelle

# Bakiye ve kazanılan kristal için sayarak artma animasyonu
var crystal_anim = {
	"shown": Store.crystals(),
	"from": Store.crystals(),
	"target": Store.crystals(),
	"earned_shown": 0,
	"earned_target": 0,
	"elapsed": 0,
	"duration": 0,
	"last_sound_at": 0,
}


func start_crystal_count(target_balance, earned = 0, from_balance = crystal_anim.shown):
	var safe_target = max(0, int(floor(Util.either(target_balance, 0))))
	var safe_from = max(0, int(floor(Util.either(from_balance, 0))))
	if safe_target <= safe_from:
		crystal_anim.shown = safe_target
		crystal_anim.from = safe_target
		crystal_anim.target = safe_target
		crystal_anim.earned_shown = earned
		crystal_anim.earned_target = earned
		crystal_anim.duration = 0
		return
	crystal_anim.from = safe_from
	crystal_anim.shown = safe_from
	crystal_anim.target = safe_target
	crystal_anim.earned_shown = 0
	crystal_anim.earned_target = max(0, earned)
	crystal_anim.elapsed = 0
	crystal_anim.duration = min(1.1, max(0.35, (safe_target - safe_from) * 0.015))


func tick_crystal_anim():
	if crystal_anim.duration <= 0:
		return
	crystal_anim.elapsed += 1 / 60.0
	var t = min(1, crystal_anim.elapsed / float(crystal_anim.duration))
	var eased = 1 - pow(1 - t, 2)
	var next = int(round(crystal_anim.from + (crystal_anim.target - crystal_anim.from) * eased))
	crystal_anim.earned_shown = int(round(crystal_anim.earned_target * eased))

	if next > crystal_anim.shown:
		crystal_anim.shown = next
		var now = Util.now()
		# Kısa kristal çınlamasını çok sık çalmayacak şekilde aralıkla ver
		if now - crystal_anim.last_sound_at >= 65:
			Sfx.sfx_crystal(t)
			crystal_anim.last_sound_at = now

	if t >= 1:
		crystal_anim.shown = crystal_anim.target
		crystal_anim.earned_shown = crystal_anim.earned_target
		crystal_anim.duration = 0


# ---------- dünya ve olay bağlantıları ----------
## Bekleyen bir oyun sonucu varsa istatistik/kristale YALNIZCA BİR KEZ işler.
func ensure_run_finalized():
	if not Store.pending_run():
		return null
	var fin = Store.finalize_run()
	if fin.committed:
		last_run = fin.last_run
		if fin.unlocks.size():
			last_unlocks = fin.unlocks
	return fin

var world = World.new({
	"jump": _on_jump,
	"land": _on_land,
	"wall": _on_wall,
	"new_record": _on_new_record,
	"combo_tier": _on_combo_tier,
	"combo_end": _on_combo_end,
	"pickup": _on_pickup,
	"spring": _on_spring,
	"floor_break": _on_floor_break,
	"dive": _on_dive,
	"dash": _on_dash,
	"lantern": _on_lantern,
	"shield": _on_shield,
	"shield_save": _on_shield_save,
	"portal": _on_portal,
	"milestone": _on_milestone,
	"magnet": _on_magnet,
	"falcon": _on_falcon,
	"theme_change": _on_theme_change,
	"tutorial_done": _on_tutorial_done,
	"death": _on_death,
})


# ---------- eylemler ----------
func start_game(mode = "classic"):
	ensure_run_finalized()
	world.set_character(Characters.get_character(Store.character()))
	world.set_cosmetics(Store.equipped_cosmetics())
	# Öğretici yalnızca klasik moddaki ilk oyunda, bir kez
	var record_floor = Store.daily_tower_status().best_floor if mode == "daily" else Store.stats().best_floor
	Sfx.resume()
	world.start(mode == "classic" and (not Store.tutorial_done()), { "mode": mode, "record_floor": record_floor })
	screen = "game"
	last_run = null
	last_unlocks = []
	last_run_crystals = null
	last_run_result = null
	doubled_this_run = false
	dead_feedback = null
	daily_banner = null
	shop_confirm_item = null
	shop_notice = ""
	share_state = null
	start_crystal_count(Store.crystals(), 0, Store.crystals())
	resync()
	Platform.request_wake_lock()
	if Store.settings().music:
		Sfx.start_music(func(): return world.intensity)


func check_daily_login():
	var before = Store.crystals()
	var daily = Store.claim_daily_login()
	if daily.claimed and daily.amount > 0:
		daily_banner = daily
		start_crystal_count(Store.crystals(), daily.amount, before)


func to_menu():
	Sfx.resume()
	ensure_run_finalized()
	world.state = World.STATE.MENU
	screen = "menu"
	confirm_wipe = false
	settings_notice = ""
	shop_confirm_item = null
	shop_notice = ""
	dead_feedback = null
	world.set_cosmetics(Store.equipped_cosmetics())
	start_crystal_count(Store.crystals(), 0, Store.crystals())
	Sfx.stop_music()
	Platform.release_wake_lock()
	check_daily_login()


# ---------- ödüllü reklam ve test ödeme akışları (Aşama 5) ----------
func handle_ad_continue():
	if busy_modal or world.state != World.STATE.DEAD or world.continued:
		return
	var check = Store.can_watch_ad("continue")
	if not check.ok:
		dead_feedback = { "ok": false, "text": check.message }
		return

	busy_modal = true
	Sfx.suspend()
	var res = await Ads.show_rewarded_ad({
		"placement": "continue",
		"label": "Düştüğün yerden devam et",
		"reward_text": "Geniş güvenli kat",
	})
	Sfx.resume()
	busy_modal = false

	if not res.ok:
		dead_feedback = { "ok": false, "text": res.message }
		return

	# Reklam tamamlandı: geçici ölümü kaydetmeden iptal et ve aynı oyundan devam et
	Store.record_ad_watched("continue")
	Store.clear_pending_run()
	if world.continue_from_death():
		last_run = null
		last_unlocks = []
		last_run_crystals = null
		dead_feedback = null
		share_state = null
		start_crystal_count(Store.crystals(), 0, Store.crystals())
		resync()
		Platform.request_wake_lock()
		if Store.settings().music:
			Sfx.start_music(func(): return world.intensity)


func handle_ad_double_crystals():
	if busy_modal or doubled_this_run or (not last_run_result) or (Util.either(Util.g(last_run_result, "crystals"), 0)) <= 0:
		return
	var check = Store.can_watch_ad("double-crystals")
	if not check.ok:
		dead_feedback = { "ok": false, "text": check.message }
		return

	var bonus_amount = Util.g(last_run_result, "crystals")
	busy_modal = true
	Sfx.suspend()
	var res = await Ads.show_rewarded_ad({
		"placement": "double-crystals",
		"label": "Kristali 2x yap",
		"reward_text": "+" + Util.s(bonus_amount) + " Buz Kristali",
	})
	Sfx.resume()
	busy_modal = false

	if not res.ok:
		dead_feedback = { "ok": false, "text": res.message }
		return

	# Önce oyunun ana ödülünü kesinleştir, sonra tek seferlik 2x bonusunu ekle
	ensure_run_finalized()
	Store.record_ad_watched("double-crystals")
	var before = Store.crystals()
	var bonus = Store.add_crystals(bonus_amount, "double:" + Util.s(Util.g(last_run_result, "run_id")))
	doubled_this_run = true
	if last_run_crystals:
		last_run_crystals.total += bonus.added
		last_run_crystals.doubled = true
	start_crystal_count(bonus.balance, Util.nn(Util.g(last_run_crystals, "total"), bonus.added), before)
	Sfx.sfx_record()
	dead_feedback = { "ok": true, "text": "+" + Util.s(bonus.added) + " bonus kristal eklendi!" }


func handle_shop_cosmetic_ad(item_id):
	if busy_modal:
		return
	var item = Cosmetics.get_cosmetic(item_id)
	if (not item) or (not item.ads) or Store.has_cosmetic(item.id):
		return

	var check = Store.can_watch_ad("shop-cosmetic")
	if not check.ok:
		shop_notice = check.message
		return

	var cur = Store.ad_progress_for(item.id)
	busy_modal = true
	Sfx.suspend()
	var res = await Ads.show_rewarded_ad({
		"placement": "shop-cosmetic",
		"label": item.name,
		"reward_text": "İlerleme " + Util.s(cur + 1) + "/" + Util.s(item.ads),
	})
	Sfx.resume()
	busy_modal = false

	if not res.ok:
		shop_notice = res.message
		return

	Store.record_ad_watched("shop-cosmetic")
	var prog = Store.increment_cosmetic_ad_progress(item.id)
	if prog.unlocked:
		world.set_cosmetics(Store.equipped_cosmetics())
		Sfx.sfx_record()
		shop_notice = Util.s(item.name) + " açıldı ve takıldı!"
	else:
		Sfx.sfx_crystal(0.7)
		shop_notice = Util.s(item.name) + ": " + Util.s(prog.progress) + "/" + Util.s(prog.required) + " reklam"


func handle_shop_crystal_ad():
	if busy_modal:
		return
	var check = Store.can_watch_ad("shop-crystals")
	if not check.ok:
		shop_notice = check.message
		return

	busy_modal = true
	Sfx.suspend()
	var res = await Ads.show_rewarded_ad({
		"placement": "shop-crystals",
		"label": "Mağaza Kristal Ödülü",
		"reward_text": "+" + Util.s(Economy.AD_REWARDS.shop_crystals) + " Buz Kristali",
	})
	Sfx.resume()
	busy_modal = false

	if not res.ok:
		shop_notice = res.message
		return

	var st = Store.record_ad_watched("shop-crystals")
	var before = Store.crystals()
	var grant = Store.add_crystals(Economy.AD_REWARDS.shop_crystals)
	start_crystal_count(grant.balance, grant.added, before)
	shop_notice = "+" + Util.s(grant.added) + " kristal eklendi (" + Util.s(st.shop_crystals_today) + "/" + Util.s(st.shop_crystal_limit) + ")"


func handle_real_money_purchase(product_id):
	if busy_modal:
		return
	# 13 yaş altı veya yaşı bilinmeyen oyuncularda gerçek para teklifleri kapalıdır
	if not Economy.can_show_real_money(Store.age_group()):
		return

	var meta = null
	if product_id == Economy.SHOP_PRICES.legendary.product_id:
		if Store.has_cosmetic("buz-sovalyesi"):
			shop_notice = "Buz Şövalyesi zaten sende var."
			return
		meta = {
			"product_id": product_id,
			"name": "Buz Şövalyesi",
			"price_label": Economy.SHOP_PRICES.legendary.price_label,
			"desc": "Efsanevi kristal zırh kostümü",
		}
	elif product_id == Economy.SHOP_PRICES.starter_pack.product_id:
		if Store.has_product(product_id):
			shop_notice = "Başlangıç Paketi tek seferliktir."
			return
		meta = {
			"product_id": product_id,
			"name": Cosmetics.STARTER_PACK.name,
			"price_label": Cosmetics.STARTER_PACK.price_label,
			"desc": Cosmetics.STARTER_PACK.desc,
		}
	if not meta:
		return

	busy_modal = true
	Sfx.suspend()
	var res = await Purchases.purchase_product(meta)
	Sfx.resume()
	busy_modal = false

	if not res.ok:
		shop_notice = res.message
		return

	var before = Store.crystals()
	var grant = Store.grant_real_money_product(product_id)
	if grant.ok:
		world.set_cosmetics(Store.equipped_cosmetics())
		if grant.bonus_crystals > 0:
			start_crystal_count(Store.crystals(), grant.bonus_crystals, before)
		Sfx.sfx_record()
	shop_notice = grant.message


func handle_restore_purchases():
	if busy_modal or (not Economy.can_show_real_money(Store.age_group())):
		return
	busy_modal = true
	var res = await Purchases.restore_purchases()
	busy_modal = false
	if not res.ok:
		settings_notice = res.message
		return
	var restored = Store.restore_real_money_purchases(Util.either(Util.g(res, "products"), []))
	world.set_cosmetics(Store.equipped_cosmetics())
	settings_notice = Util.s(restored.restored_count) + " kalıcı kozmetik geri yüklendi." if restored.restored_count > 0 else res.message


func do_action(action):
	Sfx.sfx_ui()
	if action == "play":
		return start_game("daily" if screen == "game" and world.mode == "daily" else "classic")
	if action == "play-daily":
		return start_game("daily")
	if action == "menu":
		return to_menu()
	if action == "resume":
		if world.state == World.STATE.PAUSED:
			toggle_pause()
		return
	if action == "settings":
		screen = "settings"
		confirm_wipe = false
		settings_notice = ""
		return
	if action == "scores":
		screen = "scores"
		return
	if action == "characters":
		screen = "characters"
		return
	if action == "achievements":
		screen = "achievements"
		rewards_tab = "quests"
		return
	if action.begins_with("rewards-tab:"):
		rewards_tab = Util.slice(action, 12)
		return
	if action == "shop":
		screen = "shop"
		shop_confirm_item = null
		shop_notice = ""
		return
	if action.begins_with("shop-tab:"):
		shop_tab = Util.slice(action, 9)
		shop_confirm_item = null
		shop_notice = ""
		return
	if action.begins_with("shop-buy-ask:"):
		var item = Cosmetics.get_cosmetic(Util.slice(action, 13))
		if (not item) or Store.has_cosmetic(item.id):
			return
		var missing = max(0, Util.g(item, "crystals") - Store.crystals())
		if missing > 0:
			shop_notice = Util.s(missing) + " kristal eksik"
			return
		shop_confirm_item = item
		shop_notice = ""
		return
	if action == "shop-buy-cancel":
		shop_confirm_item = null
		return
	if action == "shop-buy-confirm":
		if not shop_confirm_item:
			return
		var res = Store.buy_cosmetic_with_crystals(shop_confirm_item.id)
		shop_confirm_item = null
		if res.ok:
			start_crystal_count(res.balance, 0, res.balance)
			world.set_cosmetics(Store.equipped_cosmetics())
			Sfx.sfx_record()
			shop_notice = Util.s(res.item.name) + " alındı ve takıldı"
		elif res.reason == "insufficient":
			shop_notice = Util.s(res.missing) + " kristal eksik"
		return
	if action.begins_with("shop-equip:"):
		var id = Util.slice(action, 11)
		if Store.equip_cosmetic(id):
			world.set_cosmetics(Store.equipped_cosmetics())
			var item = Cosmetics.get_cosmetic(id)
			shop_notice = Util.s(item.name) + " takıldı" if item else ""
		return
	if action.begins_with("shop-unequip:"):
		var slot = Util.slice(action, 13)
		Store.unequip_cosmetic(slot)
		world.set_cosmetics(Store.equipped_cosmetics())
		shop_notice = "Eşya çıkarıldı"
		return
	if action.begins_with("shop-ad:"):
		handle_shop_cosmetic_ad(Util.slice(action, 8))
		return
	if action == "shop-free-crystals":
		handle_shop_crystal_ad()
		return
	if action == "ad-continue":
		handle_ad_continue()
		return
	if action == "ad-double":
		handle_ad_double_crystals()
		return
	if action.begins_with("age-digit:"):
		if age_input.length() < 4:
			age_input += Util.slice(action, 10)
			age_error = ""
		return
	if action == "age-back":
		age_input = Util.slice(age_input, 0, -1)
		age_error = ""
		return
	if action == "age-clear":
		age_input = ""
		age_error = ""
		return
	if action == "age-confirm":
		var year = int(Util.num(age_input))
		var max_year = Util.current_year()
		if age_input.length() != 4 or (not is_finite(year)) or year < 1900 or year > max_year:
			age_error = "Geçerli bir yıl gir (1900 - " + Util.s(max_year) + ")"
			return
		# Doğum yılı yalnızca yaş grubuna çevrilir ve hemen bellekten temizlenir
		Store.submit_birth_year(year, max_year)
		age_input = ""
		age_error = ""
		to_menu()
		return
	if action == "age-skip":
		Store.skip_age_gate()
		age_input = ""
		age_error = ""
		to_menu()
		return
	if action.begins_with("shop-rm:"):
		handle_real_money_purchase(Util.slice(action, 8))
		return
	if action == "share":
		do_share()
		return
	if action.begins_with("pick:"):
		var id = Util.slice(action, 5)
		Store.set_character(id)
		world.set_character(Characters.get_character(id))
		return
	if action == "restore-purchases":
		handle_restore_purchases()
		return
	if action == "wipe-ask":
		confirm_wipe = true
		settings_notice = ""
		return
	if action == "wipe-cancel":
		confirm_wipe = false
		return
	if action == "wipe-confirm":
		Store.reset_all()
		confirm_wipe = false
		daily_banner = null
		start_crystal_count(Store.crystals(), 0, Store.crystals())
		world.set_character(Characters.get_character(Store.character()))
		world.set_cosmetics(Store.equipped_cosmetics())
		settings_notice = "İlerleme sıfırlandı (gerçek para alımları korundu)"
		Sfx.set_enabled("sound", Store.settings().sound)
		Sfx.set_enabled("music", Store.settings().music)
		Platform.set_haptics(Store.settings().haptics)
		return
	if action.begins_with("toggle:"):
		var key = Util.slice(action, 7)
		var next = not Store.settings()[key]
		Store.set_setting(key, next)
		if key == "sound" or key == "music":
			Sfx.set_enabled(key, next)
		if key == "haptics":
			Platform.set_haptics(next)
		if key == "music":
			if next and world.state == World.STATE.PLAY:
				Sfx.start_music(func(): return world.intensity)
			else:
				Sfx.stop_music()

# ---------- çizim ----------

func render(alpha):
	var c = renderer.ctx
	var effects = Store.settings()
	renderer.begin(world.shake if effects.shake else 0)

	renderer.backdrop(world.theme, world.cam_y, world.intensity)
	renderer.walls(world.theme, world.cam_y)
	# Dikey rüzgâr sütunu, rekor çizgisi ve kozmetik izi katlardan önce çizilir (platformları kapatmaz)
	renderer.updrafts(world.tower, world.cam_y)
	renderer.bursts(world.bursts, "confetti", world.cam_y)  # katların arkasında: basılacak yeri kapatmaz
	if screen == "game":
		renderer.record_line(world.record_floor, world.record_broken, world.cam_y, world.mode)
	renderer.trail(world.trail, world.cosmetics.trail, world.cam_y, alpha)
	renderer.floors(world.tower, world.theme, world.cam_y)
	renderer.bursts(world.bursts, "shatter", world.cam_y)
	renderer.bursts(world.bursts, "dust", world.cam_y)
	renderer.frost_nova(world.frost_nova, world.cam_y, not effects.flash)
	renderer.pickups(world.tower, world.cam_y)
	renderer.lanterns(world.tower, world.cam_y)
	renderer.shields(world.tower, world.cam_y)
	renderer.magnets(world.tower, world.cam_y)
	renderer.portals(world.tower, world.cam_y)
	renderer.falcon(world.falcon, world.cam_y)
	renderer.shockwaves(world.shockwaves, world.cam_y)
	renderer.speed_lines(world.speed_lines, world.cam_y)
	renderer.afterimages(world.afterimages, world.cam_y)
	renderer.particles(world.particles, world.cam_y, alpha)
	if world.state != World.STATE.DEAD:
		renderer.player(world.player, world.cam_y, alpha, world.cosmetics, {
			"tower": world.tower,
			"combo_active": world.combo.active,
			"has_shield": world.has_shield,
			"magnet_active": (Util.either(Util.g(world, "magnet_timer"), 0)) > 0,
			"fever": world.fever,
			"opening_quote": world.opening_quote if screen == "game" and world.state == World.STATE.PLAY else null,
		})
	renderer.danger_band(world.scroll_speed, world.storm_push_timer)
	renderer.fever_aura(screen == "game" and world.state == World.STATE.PLAY and world.fever, world.combo.color, not effects.flash)
	if effects.flash:
		renderer.screen_flash(world.flash)
	renderer.popups(world.popups)

	regions = []
	var st = Store.stats()

	if screen == "age-gate":
		regions = Screens.draw_age_gate(c, { "input_year": age_input, "error": age_error })
	elif screen == "settings":
		regions = Screens.draw_settings(c, {
			"settings": Store.settings(),
			"confirm_wipe": confirm_wipe,
			"notice": settings_notice,
			"show_restore": Economy.can_show_real_money(Store.age_group()),
		})
	elif screen == "scores":
		regions = Screens.draw_scores(c, { "scores": Store.scores(), "stats": st })
	elif screen == "characters":
		regions = Screens.draw_characters(c, { "stats": st, "selected_id": Store.character() })
	elif screen == "achievements":
		regions = Screens.draw_achievements(c, {
			"unlocked_ids": Store.achievements(),
			"stats": st,
			"daily_quests": Store.daily_quest_list(),
			"tab": rewards_tab,
			"crystals": crystal_anim.shown,
		})
	elif screen == "shop":
		regions = Screens.draw_shop(c, {
			"crystals": crystal_anim.shown,
			"owned": Store.owned_cosmetics(),
			"equipped": Store.equipped_cosmetics(),
			"ad_progress": Store.ad_progress_map(),
			"ad_info": Store.ad_status(),
			"tab": shop_tab,
			"character": Characters.get_character(Store.character()),
			"confirm_buy": shop_confirm_item,
			"notice": shop_notice,
			"hide_real_money": not Economy.can_show_real_money(Store.age_group()),
		})
	elif screen == "menu":
		var quests = Store.daily_quest_list()
		var open_quests = quests.filter(func(q): return not q.done).size()
		regions = Screens.draw_menu(c, {
			"stats": st,
			"is_touch": GameInput.is_touch,
			"crystals": crystal_anim.shown,
			"daily_banner": daily_banner,
			"daily_tower": Store.daily_tower_status(),
			"open_quests": open_quests,
			"character": Characters.get_character(Store.character()),
			"cosmetics": Store.equipped_cosmetics(),
		})
	elif world.state == World.STATE.PAUSED:
		regions = Screens.draw_pause(c, { "world": world })
	elif world.state == World.STATE.DEAD:
		# Ölüm anında ~0.35 sn ağır çekim sahne göründükten sonra ölüm ekranı yumuşakça belirir
		var dead_elapsed = Util.now() - died_at
		var dead_fade = max(0, min(1, (dead_elapsed - 220) / 260.0))
		var can_continue = (not world.continued) and (not doubled_this_run) and Store.can_watch_ad("continue").ok
		var can_double = (not doubled_this_run) and (Util.either(Util.g(last_run_result, "crystals"), 0)) > 0 and Store.can_watch_ad("double-crystals").ok
		if dead_fade > 0.02:
			c.save()
			c.global_alpha = dead_fade
			regions = Screens.draw_dead(c, {
				"world": world,
				"stats": st,
				"last_run": last_run,
				"is_touch": GameInput.is_touch,
				"can_restart": dead_elapsed > 600,
				"share_state": share_state,
				"unlocks": last_unlocks,
				"crystals": crystal_anim.shown,
				"run_crystals": last_run_crystals,
				"earned_shown": crystal_anim.earned_shown,
				"can_continue": can_continue,
				"can_double": can_double,
				"double_amount": Util.either(Util.g(last_run_result, "crystals"), 0),
				"ad_feedback": dead_feedback,
			})
			c.restore()
	else:
		Hud.draw_hud(c, world, st.best_floor, Util.g(world.tutorial, "hint"))
		Renderer.draw_tutorial(c, world.tutorial.text(GameInput.is_touch), world.tutorial.progress, world.tutorial.fade)

	renderer.end()
	var in_play = screen == "game" and world.state == World.STATE.PLAY
	draw_pad(c, in_play)
	if modal != null:
		regions = draw_modal(c)


# ---------- oyun olayları ----------
func _on_jump(power):
	Sfx.sfx_jump(power)
	Platform.haptic_jump()


func _on_land(power, material):
	Sfx.sfx_land(power, material)
	Platform.haptic_land()


func _on_wall(power, chain):
	Sfx.sfx_wall(power, chain)
	Platform.haptic_wall()


func _on_new_record():
	Sfx.sfx_record()
	Platform.haptic_combo(4)


func _on_combo_tier(tier):
	Sfx.sfx_combo(tier.index, Config.COMBO_TIERS.size())
	Platform.haptic_combo(tier.level)


func _on_combo_end(floors, crystal_reward):
	Sfx.sfx_combo_end(floors)
	if crystal_reward > 0:
		Sfx.sfx_crystal(0.8)


func _on_pickup(type):
	Sfx.sfx_coin(type == "gold")
	Platform.haptic_land()


func _on_spring():
	Sfx.sfx_spring()
	Platform.haptic_jump()


func _on_floor_break():
	Sfx.sfx_crack()
	Platform.haptic_wall()


func _on_dive():
	Sfx.sfx_dive()
	Platform.haptic_land()


func _on_dash():
	Sfx.sfx_dash()
	Platform.haptic_jump()


func _on_lantern():
	Sfx.sfx_lantern()
	Platform.haptic_combo(2)


func _on_shield():
	Sfx.sfx_shield()
	Platform.haptic_combo(1)


func _on_shield_save():
	Sfx.sfx_shield_save()
	Platform.haptic_combo(4)


func _on_portal():
	Sfx.sfx_portal()
	Platform.haptic_jump()


func _on_milestone():
	Sfx.sfx_milestone()
	Platform.haptic_combo(3)


func _on_magnet():
	Sfx.sfx_magnet()
	Platform.haptic_combo(1)


func _on_falcon():
	Sfx.sfx_falcon()
	Platform.haptic_combo(2)


func _on_theme_change():
	Sfx.sfx_record()


func _on_tutorial_done():
	Store.mark_tutorial_done()


func _on_death(result):
	Sfx.sfx_death()
	Platform.haptic_death()
	Sfx.stop_music()

	last_run_result = result
	doubled_this_run = false
	dead_feedback = null
	share_state = null

	var balance_before = Store.crystals()

	if not result.continued:
		# Devam hakkı henüz kullanılmadı: sonucu geçici olarak sakla.
		# Uygulama kapanırsa kaybolmaz; devam edilirse ayrı oyun sayılmaz.
		Store.set_pending_run(result)
		last_run = {
			"new_floor_record": result.floor > Store.stats().best_floor,
			"new_score_record": result.score > Store.stats().best_score,
		}
		# Olası yeni açılışları önizle (kesin kayıt finalize_run'da yapılır)
		var sim_stats = Store.stats().duplicate(true)
		sim_stats.runs += 1
		sim_stats.total_floors += result.floor
		sim_stats.best_floor = max(sim_stats.best_floor, result.floor)
		sim_stats.best_combo = max(sim_stats.best_combo, result.combo)
		var preview_chars = Characters.newly_unlocked(Store.stats(), sim_stats)
		var preview_ach = Achievements.evaluate(sim_stats, Store.achievements(), result)
		last_unlocks = preview_chars.map(func(c): return c.name) + preview_ach.map(func(a): return a.name)

		last_run_crystals = {
			"floor": Util.either(Util.g(result, "floor_crystals"), 0),
			"combo": Util.either(Util.g(result, "combo_crystals"), 0),
			"pickup": Util.either(Util.g(result, "pickup_crystals"), 0),
			"total": Util.either(Util.g(result, "crystals"), 0),
			"doubled": false,
		}
		start_crystal_count(balance_before + (Util.either(Util.g(result, "crystals"), 0)), Util.either(Util.g(result, "crystals"), 0), balance_before)
	else:
		var fin = Store.finalize_run(result)
		last_run = fin.last_run
		last_unlocks = fin.unlocks
		if last_unlocks.size():
			Sfx.sfx_record()
		last_run_crystals = {
			"floor": Util.either(Util.g(result, "floor_crystals"), 0),
			"combo": Util.either(Util.g(result, "combo_crystals"), 0),
			"pickup": Util.either(Util.g(result, "pickup_crystals"), 0),
			"total": Util.nn(Util.g(fin.grant, "added"), 0),
			"doubled": false,
		}
		start_crystal_count(Util.nn(Util.g(fin.grant, "balance"), Store.crystals()), Util.nn(Util.g(fin.grant, "added"), 0), balance_before)

	died_at = Util.now()
	Platform.release_wake_lock()


# ---------- dokunmatik düğmeler ----------
func draw_pad(c: Cv, in_play):
	if in_play and GameInput.is_touch:
		var p = world.player
		# Havadayken ZIPLA düğmesi yalnızca atılım gerçekten hazırken buz mavisi parlar
		var dash = not p.on_ground and p.dash_ready and p.jumped_this_air and p.vy <= Config.DASH_MAX_VY
		for b in GameInput.PAD:
			var on = GameInput.pad_down(b[2])
			var jump = b[2] == "jump"
			var r = b[1] * (0.92 if on else 1.0)
			var x = b[0].x
			var y = b[0].y
			var g = c.create_linear_gradient(0, y - r, 0, y + r)
			if jump and dash:
				g.add_color_stop(0, "rgba(90,225,250,.38)")
				g.add_color_stop(1, "rgba(18,86,118,.62)")
			elif jump:
				g.add_color_stop(0, "rgba(255,196,95,.54)" if on else "rgba(255,179,71,.30)")
				g.add_color_stop(1, "rgba(190,110,20,.58)" if on else "rgba(120,68,14,.56)")
			else:
				g.add_color_stop(0, "rgba(95,200,222,.48)" if on else "rgba(28,58,86,.68)")
				g.add_color_stop(1, "rgba(42,118,148,.52)" if on else "rgba(11,26,42,.74)")
			c.fill_style = "rgba(0,0,0,.28)"
			c.begin_path()
			c.arc(x, y + 5, r, 0, TAU)
			c.fill()
			c.fill_style = g
			c.begin_path()
			c.arc(x, y, r, 0, TAU)
			c.fill()
			c.stroke_style = "rgba(126,242,255,.88)" if jump and dash else ("rgba(255,196,95,.62)" if jump else "rgba(168,229,240,.38)")
			c.line_width = 1.5
			c.stroke()
			c.fill_style = "#d6fbff" if jump and dash else ("#ffe2a8" if jump else "#a8e5f0")
			if jump:
				c.font = "15px 'Bungee'"
				c.text_align = "center"
				c.text_baseline = "middle"
				c.fill_text("ATIL" if dash else "ZIPLA", x, y)
			else:
				var d = -1 if b[2] == "left" else 1
				c.begin_path()
				c.move_to(x + 10 * d, y)
				c.line_to(x - 7 * d, y - 10)
				c.line_to(x - 7 * d, y + 10)
				c.close_path()
				c.fill()
	if can_toggle_pause():
		var r = PAUSE_RECT
		var g = c.create_linear_gradient(0, r.position.y, 0, r.end.y)
		g.add_color_stop(0, "rgba(22,46,70,.76)")
		g.add_color_stop(1, "rgba(10,24,38,.82)")
		c.fill_style = g
		c.round_rect(r.position.x, r.position.y, r.size.x, r.size.y, 10)
		c.fill()
		c.stroke_style = "rgba(168,229,240,.28)"
		c.line_width = 1
		c.stroke()
		c.fill_style = "#a8e5f0"
		var m = r.get_center()
		c.fill_rect(m.x - 6, m.y - 6, 4, 12)
		c.fill_rect(m.x + 2, m.y - 6, 4, 12)


func can_toggle_pause():
	return screen == "game" and (world.state == World.STATE.PLAY or world.state == World.STATE.PAUSED)


func toggle_pause():
	if world.state == World.STATE.PLAY:
		world.pause()
		Sfx.suspend()
	elif world.state == World.STATE.PAUSED:
		world.unpause()
		Sfx.resume()
		resync()


# ---------- test reklamı ve test ödemesi penceresi (yalnızca geliştirme modu) ----------
func open_modal(kind, opts):
	modal = { "kind": kind, "opts": opts, "started": Util.now() }
	return await modal_closed


func close_modal(result):
	if modal != null:
		modal = null
		modal_closed.emit(result)


func modal_action(action):
	match action:
		"modal-close":
			close_modal({ "ok": false, "reason": "cancelled", "message": "Reklam yarıda kapatıldığı için ödül verilmedi." })
		"modal-error":
			close_modal({ "ok": false, "reason": "error", "message": "Reklam oynatılırken hata oluştu. Ödül verilmedi." })
		"modal-cancel":
			close_modal({ "ok": false, "reason": "cancelled", "message": "Ödeme iptal edildi." })
		"modal-confirm":
			close_modal({ "ok": true, "reason": "purchased", "product_id": modal.opts.product_id, "message": "Test ödemesi tamamlandı." })


func draw_modal(c: Cv):
	var o = modal.opts
	var out = []
	var cx = Config.W / 2.0
	c.fill_style = "rgba(4,9,14,0.95)"
	c.fill_rect(0, 0, Config.W, Config.H)
	c.fill_style = "#0b1a2a"
	c.round_rect(40, 245, 320, 210, 14)
	c.fill()
	c.stroke_style = "rgba(168,229,240,0.45)" if modal.kind == "ad" else "rgba(255,179,71,0.55)"
	c.line_width = 2
	c.stroke()
	c.text_align = "center"
	c.fill_style = "#ffb347"
	c.font = "18px 'Bungee'"
	if modal.kind == "ad":
		var left = Ads.TEST_AD_SECONDS - (Util.now() - modal.started) / 1000.0
		c.fill_text("TEST REKLAMI", cx, 284)
		c.fill_style = "#dbeef7"
		c.font = "600 16px 'Barlow Condensed'"
		c.fill_text(o.label + " · " + o.reward_text, cx, 314)
		c.fill_style = "#a8e5f0"
		c.font = "600 15px 'Barlow Condensed'"
		c.fill_text(str(max(0, ceili(left))) + " saniye kaldı…", cx, 342)
		c.fill_style = "rgba(255,255,255,0.14)"
		c.round_rect(60, 358, 280, 8, 4)
		c.fill()
		c.fill_style = "#ffb347"
		c.round_rect(60, 358, max(8.0, 280 * clampf(1.0 - left / Ads.TEST_AD_SECONDS, 0.0, 1.0)), 8, 4)
		c.fill()
		Screens.button(c, out, { "x": 58, "y": 392, "w": 176, "h": 40, "label": "KAPAT (ÖDÜL YOK)", "action": "modal-close", "danger": true, "small": true })
		Screens.button(c, out, { "x": 242, "y": 392, "w": 100, "h": 40, "label": "HATA TESTİ", "action": "modal-error", "small": true })
	else:
		c.fill_text("TEST ÖDEMESİ", cx, 280)
		c.fill_style = "#ffffff"
		c.font = "700 20px 'Barlow Condensed'"
		c.fill_text(o.name, cx, 308)
		c.fill_style = "#a8e5f0"
		c.font = "500 14px 'Barlow Condensed'"
		c.fill_text(o.desc, cx, 329)
		c.fill_style = "#ffd98a"
		c.font = "700 22px 'Barlow Condensed'"
		c.fill_text(o.price_label, cx, 357)
		c.fill_style = "#8aa4b8"
		c.font = "500 12px 'Barlow Condensed'"
		c.fill_text("Geliştirme testi ekranıdır. Gerçek ücret alınmaz.", cx, 377)
		Screens.button(c, out, { "x": 58, "y": 394, "w": 138, "h": 42, "label": "VAZGEÇ", "action": "modal-cancel", "small": true })
		Screens.button(c, out, { "x": 204, "y": 394, "w": 138, "h": 42, "label": "ONAYLA", "action": "modal-confirm", "accent": true, "small": true })
	return out


# ---------- paylaşım kartı ----------
func do_share():
	if not last_run_result:
		return
	ensure_run_finalized()
	share_state = { "ok": true, "text": "Kart hazırlanıyor…" }
	var res = await ShareCard.save_card(self, {
		"floor": last_run_result.floor,
		"score": last_run_result.score,
		"combo": last_run_result.combo,
		"jumps": last_run_result.jumps,
		"character": world.character,
		"theme": world.theme,
		"streak": Store.stats().streak,
		"cosmetics": Store.equipped_cosmetics(),
		"mode": world.mode,
		"daily_date": world.daily_date,
		"rank": Store.current_rank(),
	})
	if res.has("shared"):
		share_state = { "ok": true, "text": "Paylaş menüsü açıldı" }
	else:
		share_state = { "ok": res.ok, "text": "Kart kaydedildi: " + res.folder if res.ok else "Kart kaydedilemedi" }


# ---------- girdi ----------
func _input(e):
	var in_play = screen == "game" and world.state == World.STATE.PLAY and not busy_modal
	if e is InputEventScreenTouch or e is InputEventScreenDrag:
		GameInput.touch_event(make_input_local(e), in_play)
	elif e is InputEventMouseButton:
		if e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
			press_at(make_input_local(e).position)
	elif e is InputEventKey or e is InputEventJoypadButton or e is InputEventJoypadMotion:
		if screen == "age-gate" and e is InputEventKey and e.pressed:
			age_key(e)
			return  # aynı Enter basışı menüde oyunu başlatmasın
		GameInput.key_event(e, in_play)


## Yaş ekranında klavyeden doğrudan rakam yazılabilsin.
func age_key(e):
	var ch = char(e.unicode) if e.unicode else ""
	if ch >= "0" and ch <= "9" and ch.length() == 1 and not e.echo:
		do_action("age-digit:" + ch)
	elif e.keycode == KEY_BACKSPACE:
		do_action("age-back")
	elif (e.keycode == KEY_ENTER or e.keycode == KEY_KP_ENTER) and age_input.length() == 4 and not e.echo:
		do_action("age-confirm")


func press_at(p):
	if can_toggle_pause() and not busy_modal and PAUSE_RECT.grow(6).has_point(p):
		toggle_pause()
		return
	for reg in regions:
		if p.x >= reg.x and p.x <= reg.x + reg.w and p.y >= reg.y and p.y <= reg.y + reg.h:
			if modal != null:
				modal_action(reg.action)
			else:
				do_action(reg.action)
			return
	if busy_modal:
		return
	# butona denk gelmeyen dokunuş: menüde ve ölümde hızlı başlatma
	if screen == "menu":
		start_game("classic")
	elif screen == "game" and world.state == World.STATE.DEAD and Util.now() - died_at > 600:
		start_game(world.mode)


# ---------- döngü ----------
func resync():
	acc = 0.0


## Sabit 60 Hz güncelleme: oyun her ekran hızında aynı davranır.
func _process(delta):
	Sfx.tick_music(delta)
	if modal != null and modal.kind == "ad" and Util.now() - modal.started >= Ads.TEST_AD_SECONDS * 1000.0:
		close_modal({ "ok": true, "reason": "completed", "message": "Ödül kazanıldı." })
	acc = min(acc + delta, 0.25)
	var guard = 0
	while acc >= STEP and guard < 8:
		step()
		acc -= STEP
		guard += 1
	queue_redraw()


func step():
	GameInput.poll()
	tick_crystal_anim()
	var input = GameInput.input
	if busy_modal:
		GameInput.consume_edges()
		return
	if input.pause_edge and can_toggle_pause():
		toggle_pause()
	if screen == "menu" and input.any_edge:
		start_game("classic")
	elif screen == "game" and world.state == World.STATE.DEAD and input.any_edge and Util.now() - died_at > 600:
		start_game(world.mode)
	elif screen == "game":
		world.update()
	GameInput.consume_edges()


func _draw():
	cv.begin_frame(get_canvas_item(), get_viewport().get_final_transform().get_scale().x)
	render(clampf(acc / STEP, 0.0, 1.0))
	cv.end_frame()


# ---------- açılış ve kapanış ----------
func _ready():
	Store.load_save()
	GameInput.is_touch = DisplayServer.is_touchscreen_available()
	renderer = Renderer.new(cv)
	world.input = GameInput.input
	Ads.overlay = open_modal
	Sfx.setup(self)
	Sfx.set_enabled("sound", Store.settings().sound)
	Sfx.set_enabled("music", Store.settings().music)
	Platform.set_haptics(Store.settings().haptics)
	# Önceki oturum teklif ekranında kapandıysa bekleyen oyun sonucunu kurtar
	if Store.pending_run():
		Store.finalize_run()
	world.set_character(Characters.get_character(Store.character()))
	world.set_cosmetics(Store.equipped_cosmetics())
	crystal_anim.shown = Store.crystals()
	crystal_anim.target = Store.crystals()
	# İlk açılışta doğum yılı tarafsızca sorulur; menüye geçince günlük ödül işlenir
	if Store.needs_age_gate():
		screen = "age-gate"
	else:
		check_daily_login()


func _exit_tree():
	Sfx.shutdown()
	Ads.overlay = Callable()
	cv.free_items()


func _notification(what):
	match what:
		NOTIFICATION_APPLICATION_FOCUS_OUT:
			GameInput.release_all()
			if world.state == World.STATE.PLAY:
				toggle_pause()
		NOTIFICATION_APPLICATION_PAUSED:
			# Uygulama arkaya atıldı: oyunu durdur, bekleyen sonucu kaybetme
			if world.state == World.STATE.PLAY:
				world.pause()
			ensure_run_finalized()
			Sfx.suspend()
		NOTIFICATION_APPLICATION_RESUMED:
			if world.state != World.STATE.PAUSED:
				Sfx.resume()
			resync()
		NOTIFICATION_WM_CLOSE_REQUEST:
			ensure_run_finalized()
		NOTIFICATION_WM_GO_BACK_REQUEST:
			go_back()


## Android geri tuşu
func go_back():
	if modal != null:
		modal_action("modal-close" if modal.kind == "ad" else "modal-cancel")
	elif screen == "game" and world.state == World.STATE.PLAY:
		toggle_pause()
	elif screen == "menu" or screen == "age-gate":
		get_tree().quit()
	else:
		to_menu()
		Sfx.resume()
