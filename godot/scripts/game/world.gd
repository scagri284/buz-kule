class_name World
extends RefCounted

static var run_seq = 0  # her oyuna benzersiz kimlik üretir (aynı ödül iki kez verilmesin)

## Oyun durumunun sahibi. Girdi alır, fiziği ilerletir, olay yayar.
## Çizimden ve sesten hiç haberi yok — bu ayrım sayesinde oyun mantığı
## tarayıcı olmadan da test edilebilir.
const STATE = {
	"MENU": "menu",
	"PLAY": "play",
	"PAUSED": "paused",
	"DEAD": "dead",
	"CHOOSE": "choose",  # tırmanıştan önce kart seçiliyor
}


var input
var player
var tower
var combo
var particles
var popups
var speed_lines
var trail
var shockwaves
var frost_nova
var bursts
var afterimages
var on
var state
var character
var cosmetics
var tutorial
var mode
var daily_date
var flash
var cam_y
var scroll_speed
var shake
var max_floor
var score
var frames
var theme
var theme_name
var light  # fenerin gücü, 0 sönük - 1 dolu
var light_warned
var rules  # seçilen kartın kuralları (RunCards.BASE üstüne)
var card  # seçilen kartın kimliği
var dealt  # seçilebilecek kartlar
var hunter  # karanlığın avcısı: { x, y, vx, vy, age, burn } veya null
var hunter_wait
var torch_last  # son yakılan meşalenin sırası
var torch_run  # üst üste yakılan meşale
var blaze  # kule kaç kare daha aydınlık
var escaping
var burst_glow  # patlatma parlaması, çizim için
var biome_card  # yeni biyomun adı ve kuralı kaç kare daha görünecek
var floor_style_id
var tutorial_big_jump
var run_id
var combo_crystals
var pickup_crystals
var coins_collected
var golds_collected
var continued
var continue_freeze_frames
var storm_push_timer
var has_shield
var magnet_timer
var portal_cooldown
var last_milestone
var last_falcon_floor
var falcon
var death_slow_timer
var record_floor
var record_broken
var opening_quote
var quest_metrics


func _init(handlers = {}):
	player = Player.new()
	tower = Tower.new()
	combo = Combo.new()
	particles = Fx.Particles.new()
	popups = Fx.Popups.new()
	speed_lines = Fx.SpeedLines.new()
	trail = Fx.TrailParticles.new()
	shockwaves = Fx.Shockwaves.new()
	frost_nova = Fx.FrostNova.new()
	bursts = Fx.Bursts.new()
	afterimages = Fx.Afterimages.new()
	on = handlers
	state = STATE.MENU
	character = Characters.get_character(Characters.DEFAULT_CHARACTER)
	cosmetics = { "trail": null }
	tutorial = Tutorial.new(false)
	reset()

func set_character(char_):
	character = char_
	player.set_character(char_)

## Takılı kozmetik kimliklerini günceller (fizik değerlerini etkilemez).
func set_cosmetics(cosmetics):
	self.cosmetics = {
		"trail": Util.either(Util.g(cosmetics, "trail"), null),
	}

func reset(opts = {}):
	mode = "daily" if Util.g(opts, "mode") == "daily" else "classic"
	daily_date = Util.either(Util.g(opts, "date"), Achievements.today()) if mode == "daily" else null
	var seed = Tower.seed_from_date(daily_date) if mode == "daily" else null

	player.reset()
	player.set_character(character)
	tower.reset(seed)
	combo.reset()
	particles.clear()
	popups.clear()
	speed_lines.clear()
	trail.clear()
	shockwaves.clear()
	frost_nova.clear()
	bursts.clear()
	afterimages.clear()
	flash = { "color": "#a8e5f0", "alpha": 0 }

	cam_y = Config.GROUND_Y - Config.H + 80
	scroll_speed = 0
	light = 1.0
	light_warned = false
	rules = RunCards.BASE.duplicate()
	card = null
	dealt = []
	hunter = null
	hunter_wait = 0
	torch_last = -9
	torch_run = 0
	blaze = 0
	escaping = false
	burst_glow = 0.0
	biome_card = 0
	shake = 0
	max_floor = 0
	score = 0
	frames = 0
	theme = Config.theme_for(0)
	theme_name = theme.name
	floor_style_id = Config.floor_style_for(0).id  # 15 katta bir değişen taban malzemesi
	tutorial_big_jump = false
	run_seq += 1
	run_id = "run-" + Util.s(run_seq) + "-" + Util.s(Util.now_ms())
	combo_crystals = 0  # bu oyunda biten combolardan biriken kristal
	pickup_crystals = 0  # bloklardan toplanan coin ve altın kristalleri
	coins_collected = 0
	golds_collected = 0
	continued = false  # bu oyunda devam hakkı kullanıldı mı (en fazla 1)
	continue_freeze_frames = 0  # devam sonrası ekran kaymama süresi (kare)
	storm_push_timer = 0  # Sıcak Fener fırtınayı geri itme süresi (kare)
	has_shield = false  # tek kullanımlık Buz Kalkanı aktif mi (düşünce 1 kez kurtarır)
	magnet_timer = 0  # Buz Mıknatısı kalan süresi (kare)
	portal_cooldown = 0  # portal geçişi sonrası kısa bekleme (kare)
	last_milestone = 0  # geçilen son 50'lik Zirve Kemeri katı
	last_falcon_floor = 0  # Buz Şahini'nin son tetiklendiği 75'lik eşik
	falcon = null  # aktif Buz Şahini geçiş nesnesi
	death_slow_timer = 0  # düşüş sonrası kısa ağır çekim görsel sayacı
	record_floor = max(0, int(floor(Util.num(Util.g(opts, "record_floor")))))
	record_broken = false  # canlı rekor çizgisi geçildi mi
	opening_quote = {
		"text": Util.either(Util.g(character, "quote"), ""),
		"timer": 96 if Util.g(character, "quote") else 0,  # ~1.6 sn karakter açılış repliği
	}
	# Günlük görevler için oyun içi sayaçlar
	quest_metrics = {
		"dives": 0,
		"springs": 0,
		"wall_chains": 0,
		"combo10": 0,
	}

func start(with_tutorial = false, opts = {}):
	reset(opts)
	tutorial = Tutorial.new(with_tutorial)
	dealt = Util.either(Util.g(opts, "cards"), [])
	state = STATE.CHOOSE if dealt.size() else STATE.PLAY


## Seçilen kartla tırmanışı başlatır.
func choose(id):
	if state != STATE.CHOOSE or not dealt.has(id):
		return false
	card = id
	rules = Util.merged([RunCards.BASE, RunCards.get_card(id).mods])
	player.mods = Util.merged([player.mods, { "jump": player.mods.jump * rules.jump }])
	has_shield = rules.shield
	state = STATE.PLAY
	return true

func pause():
	if state == STATE.PLAY:
		state = STATE.PAUSED

func unpause():
	if state == STATE.PAUSED:
		state = STATE.PLAY

## Biten bir combo'nun puanını ve kristal ödülünü bir kez işler.
func bank_combo(bonus, show_score_popup = false):
	var closed = Util.either(Util.g(combo, "closed_floors"), 0)
	if closed >= 10:
		quest_metrics.combo10 += 1
	if bonus > 0:
		score += bonus
	var reward = Economy.combo_crystals(closed)
	if reward > 0:
		combo_crystals += reward
		popups.add("+" + Util.s(reward) + " KRİSTAL", "#a8e5f0", false)
	elif show_score_popup and bonus > 0 and closed >= 5:
		popups.add("+" + Util.s(int(round(bonus))), Config.COMBO_TIERS[Config.COMBO_TIERS.size() - 1][2], false)
	if closed > 0:
		_fire("combo_end", [closed, reward])

## Reklamla düştüğü yerden devam etme (oyun başına en fazla 1 kez).
## Geniş ve güvenli bir katta başlar, aktif combo sıfırlanır, ekran 2 saniye kaymaz.
func continue_from_death():
	if state != STATE.DEAD or continued:
		return false

	continued = true
	var safe_floor = tower.ensure_safe_continue_floor(max(1, max_floor))
	player.x = safe_floor.x + safe_floor.w / 2.0
	player.y = safe_floor.y - player.h / 2.0
	player.px = player.x
	player.py = player.y
	player.vx = 0
	player.vy = 0
	player.on_ground = true
	player.jump_buffer = 0
	player.squash = 1
	player.last_floor = safe_floor.n
	player.jump_from = safe_floor.n

	# Aktif combo sıfırlanır (oyundaki en iyi combo korunur)
	combo.clear_active()

	# Kamera güvenli katı ortalar ve 2 saniye (120 kare) otomatik kaymaz
	cam_y = player.y - Config.H * 0.65
	scroll_speed = 0
	continue_freeze_frames = Economy.CONTINUE_PAUSE_FRAMES
	light = max(light, Config.LIGHT.continue)
	hunter = null
	hunter_wait = -Config.HUNTER.rest
	player.knocked = 0
	light_warned = false
	shake = 0
	tower.recycle(cam_y)

	state = STATE.PLAY
	return true

func die():
	if state != STATE.PLAY:
		return
	# Ölüm anında açık kalmış bir combo varsa kristal hakkı kaybolmasın
	if combo.active:
		var bonus = combo.close()
		bank_combo(bonus, false)
	state = STATE.DEAD
	death_slow_timer = 22  # ~0.36 sn yumuşak ağır çekim ölüm efekti
	shake = 16
	particles.burst(player.x, player.y, "#ff5a5f", 26)

	var floor_earned = Economy.floor_crystals(max_floor)
	var combo_earned = combo_crystals
	var pickup_earned = pickup_crystals
	_fire("death", [{
		"run_id": run_id,
		"mode": mode,
		"daily_date": daily_date,
		"continued": continued,
		"floor": max_floor,
		"score": int(floor(score)),
		"combo": combo.best,
		"jumps": player.jump_count,
		"wall_bounces": Util.g(player, "wall_bounces"),
		"max_jump_power": player.max_jump_power,
		"floor_crystals": floor_earned,
		"combo_crystals": combo_earned,
		"pickup_crystals": pickup_earned,
		"coins_collected": coins_collected,
		"golds_collected": golds_collected,
		"dives": quest_metrics.dives,
		"springs": quest_metrics.springs,
		"wall_chains": quest_metrics.wall_chains,
		"combo10": quest_metrics.combo10,
		"crystals": floor_earned + combo_earned + pickup_earned,
	}])

## Feneri besler. Dolu fener taşmaz.
func add_light(amount):
	light = clampf(light + amount, 0.0, 1.0)
	if light > 0.5:
		light_warned = false


## Fener her karede biraz söner; yalnızca devam beklemesinde durur.
func _burn_light():
	if blaze > 0:
		blaze -= 1
		light = 1.0
		return
	if max_floor < Config.LIGHT.drain_from or continue_freeze_frames > 0:
		return
	var k = clampf(max_floor / float(Config.LIGHT.hardest_floor), 0.0, 1.0)
	light = max(0.0, light - theme.drain * rules.drain / (60.0 * lerpf(Config.LIGHT.seconds, Config.LIGHT.seconds_min, k)))
	if light < Config.LIGHT.low and not light_warned:
		light_warned = true
		popups.add("FENERİN SÖNÜYOR!", "#ffb347", false)
		_fire("light_low", [])


## Işığın yarısı gider: karanlık durur, oyuncu yukarı fırlar, avcı yanar.
func burst():
	if light < rules.burst or max_floor < 1 and player.on_ground and player.last_floor == 0:
		return false
	light -= rules.burst
	player.vy = Config.BURST_VY
	player.on_ground = false
	player.ground_floor = null
	player.coyote = 0
	player.jump_buffer = 0
	player.diving = false
	player.knocked = 0
	player.jumped_this_air = true
	player.dash_ready = true
	player.air_frames = 0
	player.jump_from = player.last_floor
	player.spin_angle = 0.01
	player.spin_speed = TAU / 22.0
	storm_push_timer = max(storm_push_timer, Config.BURST_CALM)
	burst_glow = 1.0
	shake = max(shake, 7)
	flash = { "color": "#ffd9a0", "alpha": 0.3 }
	particles.burst(player.x, player.y, "#ffc27a", 24)
	shockwaves.spawn(player.x, player.y, "#ffd79a", { "max_r": 120, "line_w": 3.4 })
	shockwaves.spawn(player.x, player.y, "#ff9f4a", { "max_r": 70, "line_w": 2.4 })
	_burn_hunter()
	_fire("burst", [])
	return true


func _burn_hunter():
	if hunter == null or hunter.burn > 0:
		return
	hunter.burn = 1
	pickup_crystals += Config.HUNTER.reward
	particles.burst(hunter.x, hunter.y, "#ff8a4a", 20)
	popups.add("AVCI YANDI! +" + Util.s(Config.HUNTER.reward), "#ffb347", false)
	_fire("hunter_burn", [])


## Fener azalınca karanlıktan bir avcı çıkar ve oyuncuyu kovalar.
func _update_hunter():
	var h = Config.HUNTER
	if hunter == null:
		if light < h.below and max_floor >= h.from and blaze == 0 and continue_freeze_frames == 0:
			hunter_wait += 1
			if hunter_wait >= h.wait:
				hunter = { "x": Config.W - clampf(player.x, 60, Config.W - 60), "y": cam_y + Config.H + 30.0, "vx": 0.0, "vy": 0.0, "age": 0, "burn": 0 }
				hunter_wait = 0
				_fire("hunter", [])
		else:
			hunter_wait = min(hunter_wait + 1, 0)
		return
	hunter.age += 1
	if hunter.burn > 0:  # yanıyor: aşağı kaçar
		hunter.burn += 1
		hunter.vy += 0.35
		hunter.y += hunter.vy
		if hunter.burn > 45:
			hunter = null
			hunter_wait = -h.rest
		return
	if light >= h.burn:
		_burn_hunter()
		return
	var to = Vector2(player.x - hunter.x, player.y - hunter.y)
	var speed = min(h.speed_max, h.speed + max_floor * h.speed_per_floor)
	var want = to.normalized() * speed + Vector2(cos(hunter.age * 0.07) * 0.9, 0)
	hunter.vx += (want.x - hunter.vx) * 0.06
	hunter.vy += (want.y - hunter.vy) * 0.06
	hunter.x += hunter.vx
	hunter.y = min(hunter.y + hunter.vy, cam_y + Config.H + 40)
	if to.length() < h.reach:
		particles.burst(player.x, player.y, "#6a5a9a", 18)
		if has_shield:
			has_shield = false
			popups.add("KALKAN TUTTU!", "#7ef2ff", false)
			_fire("shield_save", [])
		else:
			player.vy = 9.0
			player.vx = signf(hunter.vx) * 5.0
			player.knocked = h.knock
			player.on_ground = false
			player.ground_floor = null
			player.diving = false
			if combo.active:
				bank_combo(combo.close(), false)
			shake = max(shake, 11)
			popups.add("AVCI YAKALADI!", "#ff6a5a", false)
			_fire("hunter_hit", [])
		hunter = null
		hunter_wait = -h.rest


func _light_torches():
	var f = tower.touch_torch(player.x, player.y)
	if f == null:
		return
	f.torch.lit = true
	torch_run = torch_run + 1 if f.torch.no == torch_last + 1 else 1
	torch_last = f.torch.no
	var x = f.x + f.torch.at
	particles.burst(x, f.y - 26, "#ffb347", 14)
	shockwaves.spawn(x, f.y - 26, "#ffb347", { "max_r": 34, "line_w": 2 })
	if torch_run >= Config.TORCH_SET:
		torch_run = 0
		blaze = Config.BLAZE_FRAMES
		light = 1.0
		light_warned = false
		_burn_hunter()
		flash = { "color": "#ffd79a", "alpha": 0.24 }
		popups.add("KULE AYDINLANDI!", "#ffd98a", true)
		_fire("blaze", [])
	else:
		_fire("torch", [torch_run])


## Biyomun son katları: karanlık hızlanır, kapıdan geçince biter.
func _track_escape():
	var was = escaping
	escaping = max_floor % Config.THEME_STEP >= Config.THEME_STEP - Config.ESCAPE_FLOORS
	if escaping and not was:
		popups.add("KAÇ!", "#ff6a5a", true)
		_fire("escape", [])


## Müzik yoğunluğu ve arka plan için 0..1 ilerleme.
var intensity:
	get:
		return 1.0 if escaping else min(max_floor / 250.0, 1)

## 10+ kat combo'da Coşku (Fever) aurası açılır.
var fever:
	get:
		return combo.active and combo.floors >= Config.FEVER_COMBO_FLOORS

func update():
	if state != STATE.PLAY:
		decay()
		return
	frames += 1
	if opening_quote.timer > 0:
		opening_quote.timer -= 1

	# Kayar katları ilerlet ve süresi dolan çatlak buzları kır
	var broken_floors = tower.update()
	for bf in broken_floors:
		particles.burst(bf.x + bf.w / 2.0, bf.y + 6, "#cdf2fa", 14)
		bursts.shatter(bf)
		_fire("floor_break", [bf])

	var ev = {
		"jumped": null,
		"wall_hit": null,
		"wall_chain": 0,
		"landed_on": null,
		"land_power": 0,
		"dived": false,
		"dive_landed": false,
		"drop_boosted": false,
		"dashed": false,
		"spring_hit": null,
	}
	# Yerdeyken aşağı, ya da dalarken bir daha aşağı: ışığı patlat
	var control = input
	if input.down_edge and (player.on_ground or player.diving) and burst():
		control = Util.merged([input, { "down_edge": false }])
	player.update(control, tower, ev)
	burst_glow *= 0.93

	# --- olayları ses/titreşim katmanına ilet ---
	if Util.g(ev, "dashed"):
		shake = max(shake, 3.2)
		particles.burst(player.x, player.y, "#7ef2ff", 12)
		shockwaves.spawn(player.x, player.y, "#7ef2ff", { "max_r": 30, "line_w": 2.2 })
		afterimages.spawn(player, "#7ef2ff")
		_fire("dash", [])
	if ev.jumped != null:
		var p_color = "#ffd98a" if Util.g(ev, "drop_boosted") else theme.ice[1]
		particles.burst(player.x, player.y + player.h / 2.0, p_color, 4 + int(round(ev.jumped * 8)))
		if ev.jumped > 0.65 or Util.g(ev, "drop_boosted"):
			shockwaves.spawn(player.x, player.y + player.h / 2.0, p_color, {
				"max_r": 36 if Util.g(ev, "drop_boosted") else 26,
				"scale_y": 0.36,
			})
		if ev.jumped > 0.55:
			tutorial_big_jump = true
		if Util.g(ev, "drop_boosted"):
			popups.add("DALIŞ ZIPLAMASI!", "#ffd98a", false)
		_fire("jump", [ev.jumped])
	if Util.g(ev, "dived"):
		quest_metrics.dives += 1
		particles.burst(player.x, player.y, "#a8e5f0", 7)
		shockwaves.spawn(player.x, player.y, "#cdf2fa", { "max_r": 22, "line_w": 1.8 })
		_fire("dive", [])
	if Util.g(ev, "dive_landed"):
		shake = max(shake, 3.8)
		if ev.landed_on:
			bursts.spawn("dust", player.x, ev.landed_on.y, ev.landed_on)
		particles.burst(player.x, player.y + player.h / 2.0, "#cdf2fa", 10)
		shockwaves.spawn(player.x, player.y + player.h / 2.0, "#cdf2fa", {
			"max_r": 38,
			"scale_y": 0.32,
			"line_w": 2.6,
		})
	if ev.wall_hit != null:
		var overdrive = (Util.either(Util.g(ev, "wall_chain"), 0)) >= 2
		shake = max(shake, ev.wall_hit * (5.8 if overdrive else 4.2))
		particles.burst(player.x, player.y, "#ffd700" if overdrive else theme.ice[2], 12 if overdrive else 5)
		shockwaves.spawn(player.x, player.y, "#ffd700" if overdrive else theme.ice[1], { "max_r": 34 if overdrive else 20, "scale_y": 1.25 })
		if overdrive:
			quest_metrics.wall_chains += 1
			popups.add("DUVAR ZİNCİRİ x" + Util.s(Util.g(ev, "wall_chain")), "#ffd98a", false)
		_fire("wall", [ev.wall_hit, Util.either(Util.g(ev, "wall_chain"), 1)])
	if ev.landed_on:
		handle_landing(ev.landed_on, ev.land_power)
	if Util.g(ev, "spring_hit"):
		quest_metrics.springs += 1
		shake = max(shake, 4.5)
		particles.burst(player.x, Util.g(ev, "spring_hit").y, "#ffd966", 14)
		shockwaves.spawn(player.x, Util.g(ev, "spring_hit").y, "#ffd966", { "max_r": 42, "scale_y": 0.4, "line_w": 2.6 })
		popups.add("YAYLI!", "#ffd966", false)
		_fire("spring", [])

	# --- Buz Mıknatısı: 8 sn boyunca yakındaki tüm coin ve altınları oyuncuya çeker ---
	var magnet = tower.collect_magnet(player.x, player.y, player.w / 2.0, player.h / 2.0)
	if magnet:
		magnet_timer = Config.MAGNET_DURATION_FRAMES
		player.refresh_dash()
		flash = { "color": "#d4b3ff", "alpha": 0.14 }
		particles.burst(magnet.x, magnet.y, "#ffd700", 14)
		shockwaves.spawn(magnet.x, magnet.y, "#d4b3ff", { "max_r": 46, "line_w": 2.4 })
		popups.add("BUZ MIKNATISI!", "#ffd98a", false)
		_fire("magnet", [])
	if rules.pull > 0:
		tower.pull_pickups(player.x, player.y, rules.pull)
	if magnet_timer > 0:
		magnet_timer -= 1
		tower.pull_pickups(player.x, player.y, Config.MAGNET_RADIUS)

	# --- Buz Şahini Etkinliği: üstten süzülerek havaya altın yağmuru bırakır ---
	if falcon:
		var fl = falcon
		fl.x += fl.vx
		fl.wing += 0.24
		fl.y = cam_y + 135 + sin(fl.wing * 0.45) * 14
		fl.drop_timer -= 1
		if fl.drops_left > 0 and fl.drop_timer <= 0 and fl.x > Config.WALL + 36 and fl.x < Config.W - Config.WALL - 36:
			tower.add_bonus_gold(fl.x, fl.y + 18)
			particles.burst(fl.x, fl.y + 10, "#ffd700", 6)
			fl.drops_left -= 1
			fl.drop_timer = 13
		if fl.x < -50 or fl.x > Config.W + 50:
			falcon = null

	# --- bloklardaki toplanabilir altın ve coinler ---
	var hit = tower.collect_pickup(player.x, player.y, player.w / 2.0, player.h / 2.0)
	if hit:
		var reward = Economy.pickup_crystals(hit.type) * rules.crystals
		pickup_crystals += reward
		add_light(Config.LIGHT[hit.type] * rules.gain)
		# Havadayken coin veya altın toplamak Buz Atılımı hakkını anında yeniler!
		var refreshed = (not player.on_ground) and player.refresh_dash()
		var is_gold = hit.type == "gold"
		if is_gold:
			golds_collected += 1
			particles.burst(hit.x, hit.y, "#ffd700", 11)
			shockwaves.spawn(hit.x, hit.y, "#ffd700", { "max_r": 26, "line_w": 2 })
			popups.add("+" + Util.s(reward) + " ALTIN" + (" · ATILIM!" if refreshed else ""), "#ffd700", false)
		else:
			coins_collected += 1
			particles.burst(hit.x, hit.y, "#a8e5f0", 7)
			shockwaves.spawn(hit.x, hit.y, "#a8e5f0", { "max_r": 20, "line_w": 1.6 })
			popups.add("+" + Util.s(reward) + " · ATILIM!" if refreshed else "+" + Util.s(reward) + " COİN", "#a8e5f0", false)
		_fire("pickup", [hit.type, reward])

	# --- Sıcak Fenerler: dokununca çığı 2.5 saniye geri iter ve atılımı yeniler ---
	var lantern = tower.collect_lantern(player.x, player.y, player.w / 2.0, player.h / 2.0)
	if lantern:
		storm_push_timer = Config.STORM_PUSH_FRAMES
		player.refresh_dash()
		flash = { "color": "#ff9f1c", "alpha": 0.16 }
		particles.burst(lantern.x, lantern.y, "#ffb347", 16)
		shockwaves.spawn(lantern.x, lantern.y, "#ffb347", { "max_r": 46, "line_w": 2.6 })
		add_light(Config.LIGHT.lantern * rules.lamps)
		popups.add("KARANLIK GERİLEDİ!", "#ffb347", false)
		_fire("lantern", [])

	# --- Tek Kullanımlık Buz Kalkanı: düşüş anında 1 kez otomatik yukarı kurtarır ---
	var shield = tower.collect_shield(player.x, player.y, player.w / 2.0, player.h / 2.0)
	if shield:
		var had = has_shield
		has_shield = true
		player.refresh_dash()
		flash = { "color": "#7ef2ff", "alpha": 0.14 }
		particles.burst(shield.x, shield.y, "#7ef2ff", 16)
		shockwaves.spawn(shield.x, shield.y, "#7ef2ff", { "max_r": 44, "line_w": 2.4 })
		popups.add("KALKAN YENİLENDİ!" if had else "BUZ KALKANI!", "#7ef2ff", false)
		_fire("shield", [])

	# --- Hız Kapısı (Portal Çifti): hızı koruyarak eş halkadan fırlatır ---
	if portal_cooldown > 0:
		portal_cooldown -= 1
	if portal_cooldown == 0:
		var portal = tower.hit_portal(player.x, player.y, player.w / 2.0, player.h / 2.0)
		if portal:
			particles.burst(portal.from.x, portal.from.y, "#c792ff", 14)
			shockwaves.spawn(portal.from.x, portal.from.y, "#c792ff", { "max_r": 38, "line_w": 2.4 })
			player.x = portal.to.x
			player.y = portal.to.y
			player.px = portal.to.x
			player.py = portal.to.y
			player.vy = min(player.vy, -9.5)
			player.on_ground = false
			player.ground_floor = null
			player.diving = false
			player.jumped_this_air = true
			player.refresh_dash()
			portal_cooldown = Config.PORTAL_COOLDOWN
			shake = max(shake, 4)
			flash = { "color": "#c792ff", "alpha": 0.15 }
			particles.burst(portal.to.x, portal.to.y, "#7ef2ff", 16)
			shockwaves.spawn(portal.to.x, portal.to.y, "#7ef2ff", { "max_r": 44, "line_w": 2.6 })
			popups.add("PORTAL GEÇİŞİ!", "#d4b3ff", false)
			_fire("portal", [])

	# --- combo süresi ---
	var expired = combo.tick()
	if expired > 0:
		bank_combo(expired, true)

	# --- kamera: yalnızca yukarı, artı otomatik kaydırma ---
	var want = player.y - Config.H * 0.62
	if want < cam_y:
		cam_y = want

	if continue_freeze_frames > 0:
		# Devam sonrası 2 saniye boyunca ekran otomatik kaymaz
		continue_freeze_frames -= 1
		scroll_speed = 0
	elif storm_push_timer > 0:
		# Sıcak Fener çığı geri itti: 2.5 saniye boyunca fırtına yükselmez
		storm_push_timer -= 1
		scroll_speed *= 0.85
	else:
		# 10. kattan sonra sert basamak yerine yumuşak ve sürekli artan kayma hızı
		var floors_past = max(0, max_floor - Config.SCROLL_START_FLOOR)
		var pace = theme.scroll * rules.scroll * lerpf(Config.LIGHT.scroll_dark, Config.LIGHT.scroll_bright, light)
		var target = pace * min(Config.SCROLL_MAX, Config.SCROLL_BASE + floors_past / float(Config.STAGE_SIZE) * Config.SCROLL_PER_STAGE) if max_floor >= Config.SCROLL_START_FLOOR else 0
		if escaping:
			target = max(Config.ESCAPE_MIN, target * Config.ESCAPE_SCROLL)
		scroll_speed += (target - scroll_speed) * 0.02
		cam_y -= scroll_speed

	_burn_light()
	_light_torches()
	_update_hunter()
	_track_escape()
	if biome_card > 0:
		biome_card -= 1
	tower.recycle(cam_y)

	# --- hız çizgileri ---
	if abs(player.vx) > Config.MAX_SPEED * 0.6 and randf() < 0.5:
		speed_lines.add(player.x - player.face * 16, player.y + (randf() - 0.5) * 26, -player.face)

	# --- hareket hayalet izi (Buz Dalışı, Buz Atılımı, Yaylı fırlatma veya Duvar Zinciri) ---
	var high_action = player.diving or (Util.either(Util.g(player, "dash_glow"), 0)) > 0 or player.vy < -15 or ((Util.either(Util.g(player, "wall_chain"), 0)) >= 2 and (Util.either(Util.g(player, "wall_chain_timer"), 0)) > 0)
	if high_action and frames % 3 == 0:
		var ghost_col = "#ffd98a" if (Util.either(Util.g(player, "wall_chain"), 0)) >= 2 else ("#7ef2ff" if (Util.either(Util.g(player, "dash_glow"), 0)) > 0 else ("#cdf2fa" if player.diving else theme.ice[1]))
		afterimages.spawn(player, ghost_col)

	# --- kozmetik izi: hareket ederken oyuncunun arkasında hafif parçacık bırakır ---
	if cosmetics.trail and frames % 2 == 0 and (abs(player.vx) > 0.7 or abs(player.vy) > 0.9):
		trail.spawn(player.x - player.face * 6, player.y + 4, cosmetics.trail)

	# --- öğretici ---
	if tutorial.active:
		var just_finished = tutorial.update(self, frames)
		if just_finished:
			_fire("tutorial_done", [])

	# --- düşerek ölüm (Buz Kalkanı varsa 1 kez otomatik yukarı fırlatıp kurtarır!) ---
	if player.y - player.h / 2.0 > cam_y + Config.H + 20:
		if has_shield:
			has_shield = false
			player.y = cam_y + Config.H - 36
			player.py = player.y
			player.vy = Config.SHIELD_RESCUE_VY
			player.on_ground = false
			player.ground_floor = null
			player.diving = false
			player.jumped_this_air = true
			player.dash_ready = true
			player.spin_angle = 0.01
			player.spin_speed = PI * 2 / 18.0
			storm_push_timer = max(storm_push_timer, 45)
			shake = max(shake, 7)
			flash = { "color": "#7ef2ff", "alpha": 0.28 }
			particles.burst(player.x, player.y, "#7ef2ff", 24)
			shockwaves.spawn(player.x, player.y, "#7ef2ff", { "max_r": 60, "line_w": 3 })
			popups.add("KALKAN KURTARDI!", "#7ef2ff", true)
			_fire("shield_save", [])
		else:
			die()

	decay()

func handle_landing(floor_, land_power):
	var climbed = floor_.n - player.jump_from
	var result = combo.land(climbed)

	if result and result.type == "tier":
		popups.add(result.name, result.color, true)
		shake = min(14, 4 + result.level)
		particles.burst(player.x, player.y + 14, result.color, min(16, climbed * 2))
		if combo.floors >= Config.NOVA_COMBO_FLOORS:
			frost_nova.spawn(player.x, floor_)
		_fire("combo_tier", [result])
	elif result and result.type == "break":
		var bonus = combo.close()
		if bonus > 0 or (Util.either(Util.g(combo, "closed_floors"), 0)) > 0:
			bank_combo(bonus, false)

	if climbed >= 2:
		score += climbed * (2 + combo.floors * 0.5)

	if floor_.n > max_floor:
		score += floor_.n - max_floor
		if theme.id == "kristal":
			floor_.glow = 1.0
			add_light(Config.CRYSTAL_FLOOR_LIGHT)
		max_floor = floor_.n

		# Canlı rekor çizgisi geçildiği an kutlama patlaması
		if record_floor > 0 and (not record_broken) and max_floor > record_floor:
			record_broken = true
			flash = { "color": "#ffd700", "alpha": 0.24 }
			particles.burst(player.x, player.y, "#ffd700", 16)
			particles.burst(player.x, player.y, "#a8e5f0", 10)
			shockwaves.spawn(player.x, player.y, "#ffd700", { "max_r": 54, "line_w": 2.8 })
			popups.add("GÜNÜN REKORU!" if mode == "daily" else "YENİ REKOR!", "#ffd700", true)
			bursts.spawn("confetti", 0, 0)
			_fire("new_record", [max_floor])

		var st = Config.floor_style_for(max_floor)
		if st.id != floor_style_id:
			floor_style_id = st.id
			popups.add(Util.upper(st.name) + " TABANI", st.accent, false)

		# Her 50. katta Zirve Kemeri geçiş kutlaması
		var milestone = int(floor(max_floor / 50.0)) * 50
		if milestone >= 50 and milestone > last_milestone:
			last_milestone = milestone
			pickup_crystals += Config.ESCAPE_REWARD
			storm_push_timer = max(storm_push_timer, Config.ESCAPE_CALM)
			popups.add("KURTULDUN! +" + Util.s(Config.ESCAPE_REWARD), "#ffd98a", false)
			flash = { "color": "#ffd98a", "alpha": 0.24 }
			particles.burst(player.x, player.y, "#ffd700", 18)
			particles.burst(player.x, player.y, "#a8e5f0", 14)
			shockwaves.spawn(player.x, player.y, "#ffd700", { "max_r": 58, "line_w": 2.8 })
			_fire("milestone", [milestone])

		# Her 75. katta Buz Şahini Altın Yağmuru etkinliği
		var falcon_mark = int(floor(max_floor / float(Config.FALCON_STEP))) * Config.FALCON_STEP
		if falcon_mark >= Config.FALCON_STEP and falcon_mark > last_falcon_floor:
			last_falcon_floor = falcon_mark
			var from_left = fmod(falcon_mark / float(Config.FALCON_STEP), 2) == 1
			falcon = {
				"x": -26 if from_left else Config.W + 26,
				"y": cam_y + 135,
				"vx": 4.3 if from_left else -4.3,
				"dir": 1 if from_left else -1,
				"wing": 0,
				"drops_left": 5,
				"drop_timer": 10,
			}
			popups.add("BUZ ŞAHİNİ! ALTIN YAĞMURU!", "#ffd700", true)
			_fire("falcon", [falcon_mark])

		var th = Config.theme_for(max_floor)
		if th.name != theme_name:
			theme_name = th.name
			theme = th
			flash = { "color": th.ice[1], "alpha": 0.22 }
			biome_card = 230
			_fire("theme_change", [th])

	_fire("land", [land_power, Config.floor_style_for(floor_.n).id])

func decay():
	# Ölüm sonrası ilk ~0.36 sn parçacıklar yavaşlatılarak sinematik ağır çekim hissi verir
	if death_slow_timer > 0:
		death_slow_timer -= 1
		if death_slow_timer % 2 == 0:
			particles.update()
			shockwaves.update()
			frost_nova.update()
			bursts.update()
		popups.update()
		if flash.alpha > 0.005:
			flash.alpha *= 0.92
		else:
			flash.alpha = 0
		shake *= 0.9
		return
	particles.update()
	popups.update()
	speed_lines.update()
	trail.update()
	shockwaves.update()
	frost_nova.update()
	bursts.update()
	afterimages.update()
	if flash.alpha > 0.005:
		flash.alpha *= 0.88
	else:
		flash.alpha = 0
	shake *= 0.86


## Olayı dinleyen varsa haber verir; dinleyicinin almadığı fazla değerler atılır.
func _fire(event, args):
	var cb = on.get(event)
	if cb != null:
		cb.callv(args.slice(0, cb.get_argument_count()))
