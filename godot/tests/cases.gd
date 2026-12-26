extends RefCounted
## Oyun kuralları testleri. Çalıştırma: godot --headless --path godot -s tests/run.gd

static var checks = 0
static var failures = []


static func ok(cond, message = ""):
	checks += 1
	if not cond:
		failures.append(str(message) if message else "koşul sağlanmadı")


static func type_name(v):
	return "number" if v is int or v is float else type_string(typeof(v))


static func same(a, b):
	if (a is int or a is float) and (b is int or b is float):
		return a == b
	if typeof(a) != typeof(b):
		return false
	if a is Array:
		return a.size() == b.size() and range(a.size()).all(func(i): return same(a[i], b[i]))
	if a is Dictionary:
		return a.size() == b.size() and a.keys().all(func(k): return b.has(k) and same(a[k], b[k]))
	return a == b


static func equal(a, b, message = ""):
	ok(same(a, b), "%s (beklenen %s, gelen %s)" % [message, b, a])


static func not_equal(a, b, message = ""):
	ok(not same(a, b), message)


## Oyun mantığı tarayıcıdan bağımsız olduğu için doğrudan node ile
## çalıştırılabiliyor. Bu ayrımın asıl kazancı burada görülüyor:
## fiziği doğrulamak için canvas, DOM veya kullanıcı gerekmiyor.
const no_input = { "left": false, "right": false, "jump": false, "jump_edge": false, "down_edge": false }
static func ev():
	return { "jumped": null, "wall_hit": null, "landed_on": null, "land_power": 0 }


static func run_frames(player, tower, input, n):
	for i in range(n):
		player.update(input, tower, ev())


## Oyuncuyu azami hıza sürer.
## 
## Tek yönde basılı tutmak işe yaramaz: oyuncu duvara çarpıp geri döner ve
## kendi girdisiyle çakışıp yavaşlar. Usta oyuncu duvarda yön değiştirir —
## hız biriktirmenin gerçek yolu bu. Test de aynısını yapıyor.
## 
## @returns {number} yerde ulaşılan en yüksek `power`
static func drive_to_top_speed(player, tower, frames = 400):
	var dir = 1
	var best = 0
	for i in range(frames):
		var e = ev()
		player.update(Util.merged([no_input, { "right": dir > 0, "left": dir < 0 }]), tower, e)
		if e.wall_hit != null:
			dir = -dir  # sekmeyle birlikte yönü çevir
		if player.on_ground:
			best = max(best, player.power)
	return best


## Azami hızdan zıplayıp elde edilen dikey hızı döndürür.
static func jump_at_top_speed(player, tower, frames = 400):
	var dir = 1
	for i in range(frames):
		var e = ev()
		player.update(Util.merged([no_input, { "right": dir > 0, "left": dir < 0 }]), tower, e)
		if e.wall_hit != null:
			dir = -dir
	# hizalanana kadar bekle, sonra zıpla
	for i in range(60):
		var e = ev()
		var input = Util.merged([no_input, { "right": dir > 0, "left": dir < 0 }])
		if player.on_ground and player.power > 0.95:
			input.jump_edge = true
			player.update(input, tower, e)
			return abs(player.vy)
		player.update(input, tower, e)
		if e.wall_hit != null:
			dir = -dir
	return abs(player.vy)

# ---------- çekirdek mekanik ----------


# yatay hız zıplama yüksekliğine dönüşür
static func t01():
	var tower = Tower.new()

	var slow = Player.new()
	slow.set_character(null)
	var e1 = ev()
	slow.update(Util.merged([no_input, { "jump_edge": true }]), tower, e1)
	var slow_jump = abs(slow.vy)

	var fast = Player.new()
	fast.set_character(null)
	var fast_jump = jump_at_top_speed(fast, tower)

	ok(fast_jump > slow_jump * 1.4, "hızlı zıplama çok daha güçlü olmalı: " + Util.fixed(fast_jump, 2) + " vs " + Util.fixed(slow_jump, 2))


# hız üst sınırı aşılmaz
static func t02():
	var tower = Tower.new()
	var p = Player.new()
	p.set_character(null)
	run_frames(p, tower, Util.merged([no_input, { "right": true }]), 600)
	ok(abs(p.vx) <= Config.MAX_SPEED + 0.001, "vx=" + Util.s(p.vx))


# duvardan sekme yön değiştirir ve hızı korur
static func t03():
	var tower = Tower.new()
	var p = Player.new()
	p.set_character(null)

	# sağ duvara kadar hızlan
	var bounced = false
	var speed_before = 0
	for i in range(300):
		var before = p.vx
		var e = ev()
		p.update(Util.merged([no_input, { "right": true }]), tower, e)
		if e.wall_hit != null:
			bounced = true
			speed_before = abs(before)
			ok(p.vx < 0, "sekme sonrası yön tersine dönmeli")
			ok(abs(p.vx) > speed_before * 0.85, "hızın çoğu korunmalı: " + Util.fixed(abs(p.vx), 2) + " / " + Util.fixed(speed_before, 2))
			break
	ok(bounced, "duvara çarpmalıydı")
	ok(Util.g(p, "wall_bounces") > 0, "sekme sayacı artmalı")


# REGRESYON: her karakter yerde hız çubuğunu doldurabilir
static func t04():
	# Bu test şu hatayı yakalamak için var: `power` MAX_SPEED'e oranlanınca
	# yerdeki denge hızı tavanın çok altında kalıyor, çubuk hiç dolmuyor ve
	# "tam hızda zıpla" hedefleri ulaşılamaz oluyordu.
	var tower = Tower.new()
	for ch in Characters.CHARACTERS:
		var p = Player.new()
		p.set_character(ch)
		var best = drive_to_top_speed(p, tower)

		ok(best > 0.97, Util.s(ch.id) + ": yerde ulaşılan en yüksek power " + Util.fixed(best, 3) + " — çubuk dolmuyor")


# zıplama gücü yine ham hıza bağlı — hızlı karakter yükseğe çıkar
static func t05():
	var tower = Tower.new()
	var heights = {}

	for id in ["harun", "zeynep", "demir"]:
		var p = Player.new()
		p.set_character(Characters.get_character(id))
		heights[id] = jump_at_top_speed(p, tower)

	for id in heights:
		var v = heights[id]
		ok(v > 10, Util.s(id) + " zıplaması çok zayıf: " + Util.fixed(v, 2))
		ok(v < 30, Util.s(id) + " zıplaması aşırı: " + Util.fixed(v, 2))
	# Demir'in zıplama çarpanı yavaşlığını telafi etmeli
	ok(heights.demir > heights.harun * 0.85, "Demir dengesiz kalmış: " + Util.fixed(heights.demir, 2) + " vs " + Util.fixed(heights.harun, 2))


# oyuncu duvarların dışına çıkamaz
static func t06():
	var tower = Tower.new()
	var p = Player.new()
	p.set_character(null)
	for i in range(400):
		p.update(Util.merged([no_input, { "right": i % 40 < 20, "left": i % 40 >= 20 }]), tower, ev())
		ok(p.x - p.w / 2.0 >= Config.WALL - 0.01, "sol duvarı geçti: " + Util.s(p.x))
		ok(p.x + p.w / 2.0 <= Config.W - Config.WALL + 0.01, "sağ duvarı geçti: " + Util.s(p.x))

# ---------- combo ----------


# combo 2+ katta başlar, tek katta biter
static func t07():
	var c = Combo.new()
	equal(Util.g(c, "active"), false)

	var r1 = c.land(3)
	equal(Util.g(c, "floors"), 3)
	equal(Util.g(c, "active"), true)
	equal(Util.g(r1, "type"), "tier", "3 kat GOOD kademesini açmalı")

	c.land(4)
	equal(Util.g(c, "floors"), 7)

	var r2 = c.land(1)
	equal(Util.g(r2, "type"), "break")


# combo bonusu kat sayısının karesiyle büyür
static func t08():
	var a = Combo.new()
	a.land(5)
	var small_bonus = a.close()

	var b = Combo.new()
	b.land(10)
	var big_bonus = b.close()

	ok(big_bonus > small_bonus * 3, Util.s(big_bonus) + " vs " + Util.s(small_bonus))


# combo süresi dolunca kapanır
static func t09():
	var c = Combo.new()
	c.land(4)
	var bonus = 0
	for i in range(200):
		if not (bonus == 0):
			break
		bonus = c.tick()
	ok(bonus > 0, "pencere dolunca bonus verilmeli")
	equal(Util.g(c, "floors"), 0)

# ---------- kule ----------


# kule sonsuz üretir ama bellek sabit kalır
static func t10():
	var tower = Tower.new()
	var start = tower.floors.size()

	var cam_y = 0
	for i in range(500):
		cam_y -= Config.GAP
		tower.recycle(cam_y)

	ok(tower.floors.size() < start * 3, "kat dizisi şişti: " + Util.s(tower.floors.size()))
	ok(tower.floors.size() > 5, "yeterli kat tutulmalı")
	var top = tower.floors[tower.floors.size() - 1]
	ok(top.n > 400, "yeni katlar üretilmeli, en üst: " + Util.s(top.n))


# katlar duvarların içinde kalır
static func t11():
	var tower = Tower.new()
	var cam_y = 0
	for i in range(300):
		cam_y -= Config.GAP
		tower.recycle(cam_y)
	for f in tower.floors:
		if f.ground:
			continue
		ok(f.x >= Config.WALL - 0.01, "kat sola taştı: " + Util.s(f.x))
		ok(f.x + f.w <= Config.W - Config.WALL + 0.01, "kat sağa taştı: " + Util.s(f.x + f.w))

# ---------- karakterler ----------


# karakter çarpanları fiziğe yansır
static func t12():
	var tower = Tower.new()

	var fast = Player.new()
	fast.set_character(Characters.get_character("zeynep"))
	var base = Player.new()
	base.set_character(Characters.get_character("harun"))

	run_frames(fast, tower, Util.merged([no_input, { "right": true }]), 12)
	run_frames(base, tower, Util.merged([no_input, { "right": true }]), 12)

	ok(fast.vx > base.vx, "Zeynep daha çabuk hızlanmalı: " + Util.s(fast.vx) + " vs " + Util.s(base.vx))
	ok(fast.max_speed > base.max_speed, "Zeynep'in üst hızı daha yüksek")

	var heavy = Player.new()
	heavy.set_character(Characters.get_character("demir"))
	ok(heavy.mods.jump > base.mods.jump, "Demir daha yüksek zıplamalı")


# sürtünme çarpanı 1'i geçemez
static func t13():
	for ch in Characters.CHARACTERS:
		var p = Player.new()
		p.set_character(ch)
		ok(p.gnd_friction < 1, Util.s(ch.id) + " yer sürtünmesi: " + Util.s(p.gnd_friction))
		ok(p.air_friction < 1, Util.s(ch.id) + " hava sürtünmesi: " + Util.s(p.air_friction))


# kilitler istatistiğe göre açılır
static func t14():
	var empty = { "best_floor": 0, "best_combo": 0, "runs": 0 }
	var good = { "best_floor": 120, "best_combo": 25, "runs": 40 }

	equal(Characters.is_unlocked(Characters.get_character("harun"), empty), true, "başlangıç karakteri açık")
	equal(Characters.is_unlocked(Characters.get_character("zeynep"), empty), false)
	equal(Characters.is_unlocked(Characters.get_character("zeynep"), good), true)
	equal(Characters.is_unlocked(Characters.get_character("kor"), good), true)

# ---------- seri ----------


# günlük seri ardışık günlerde artar, gün kaçırılırsa bir basamak düşer (en az 1)
static func t15():
	var s = { "streak": 0, "best_streak": 0, "last_play_date": null }

	Achievements.update_streak(s, "2026-05-01")
	equal(Util.g(s, "streak"), 1, "ilk giriş seriyi 1 yapar")

	var again = Achievements.update_streak(s, "2026-05-01")
	equal(Util.g(again, "changed"), false, "aynı gün tekrar seriyi artırmaz")
	equal(Util.g(s, "streak"), 1)

	Achievements.update_streak(s, "2026-05-02")
	Achievements.update_streak(s, "2026-05-03")
	Achievements.update_streak(s, "2026-05-04")
	equal(Util.g(s, "streak"), 4, "ardışık günler seriyi artırır")

	# 1 gün kaçırıldı (Mayıs 5 atlandı) → 4'ten 3'e düşmeli, 1'e sıfırlanmamalı
	var drop1 = Achievements.update_streak(s, "2026-05-06")
	equal(Util.g(s, "streak"), 3, "gün kaçırılınca seri yalnızca bir basamak düşmeli")
	equal(Util.g(drop1, "dropped"), true)
	equal(Util.g(s, "best_streak"), 4, "en iyi seri korunmalı")

	# Çok gün kaçırıldı → yine yalnızca bir basamak düşer (3 → 2 → 1 → 1)
	Achievements.update_streak(s, "2026-06-01")
	equal(Util.g(s, "streak"), 2)
	Achievements.update_streak(s, "2026-07-01")
	equal(Util.g(s, "streak"), 1)
	Achievements.update_streak(s, "2026-08-01")
	equal(Util.g(s, "streak"), 1, "seri en az 1 olur")

# ---------- başarımlar ----------


# başarımlar yalnızca bir kez verilir
static func t16():
	var stats = { "runs": 1, "best_floor": 30, "best_combo": 0, "total_floors": 30, "best_streak": 0 }
	var first = Achievements.evaluate(stats, [], {})
	ok(first.any(func(a): return a.id == "ilk-tirmanis"))
	ok(first.any(func(a): return a.id == "yukseliyor"))

	var ids = first.map(func(a): return a.id)
	var second = Achievements.evaluate(stats, ids, {})
	equal(Util.size(second), 0, "aynı başarım tekrar verilmemeli")


# oyun içi başarımlar run verisine bakar
static func t17():
	var stats = { "runs": 5, "best_floor": 10, "best_combo": 0, "total_floors": 40, "best_streak": 0 }
	var got = Achievements.evaluate(stats, [], { "wall_bounces": 35, "max_jump_power": 1 })
	ok(got.any(func(a): return a.id == "duvar-adami"))
	ok(got.any(func(a): return a.id == "tam-gaz"))

# ---------- dünya bütünleşmesi ----------


# dünya bir oyunu baştan sona sürdürebilir
static func t18():
	var died = [null]
	var world = World.new({ "death": func(r): died[0] = r })
	world.input = Util.merged([no_input])
	world.set_character(Characters.get_character("harun"))
	world.start(false)

	equal(Util.g(world, "state"), World.STATE.PLAY)

	# sağa koş, düzenli zıpla
	for i in range(2000):
		if not (world.state == World.STATE.PLAY):
			break
		world.input.right = i % 60 < 30
		world.input.left = i % 60 >= 30
		world.input.jump_edge = world.player.on_ground and world.player.power > 0.7
		world.update()

	ok(world.max_floor > 0, "tırmanmalıydı, kat: " + Util.s(world.max_floor))
	ok(world.score > 0, "puan kazanmalıydı")
	ok(is_finite(world.cam_y), "kamera sayısal kalmalı")


# ekranın altına düşünce ölür ve sonuç raporlanır
static func t19():
	var died = [null]
	var world = World.new({ "death": func(r): died[0] = r })
	world.input = Util.merged([no_input])
	world.start(false)

	# hiç zıplamadan bekle: ekran kayması yok, ölmemeli
	for i in range(300):
		world.update()
	equal(Util.g(world, "state"), World.STATE.PLAY, "8. kattan önce ekran kaymaz")

	# zorla aşağı at
	world.player.y = world.cam_y + 5000
	world.update()

	equal(Util.g(world, "state"), World.STATE.DEAD)
	ok(died[0], "ölüm olayı yayılmalı")
	equal(type_name(Util.g(died[0], "floor")), "number")
	equal(type_name(Util.g(died[0], "wall_bounces")), "number")
	equal(type_name(Util.g(died[0], "max_jump_power")), "number")


# duraklatma fiziği dondurur
static func t20():
	var world = World.new({})
	world.input = Util.merged([no_input, { "right": true }])
	world.start(false)

	for i in range(30):
		world.update()
	world.pause()

	var x = world.player.x
	var cam = world.cam_y
	for i in range(60):
		world.update()

	equal(Util.g(world.player, "x"), x, "duraklatılmışken hareket etmemeli")
	equal(Util.g(world, "cam_y"), cam, "kamera da donmalı")

	world.unpause()
	equal(Util.g(world, "state"), World.STATE.PLAY)

# ---------- Aşama 1: oyun hissi ve denge ----------


# zıplama toleransı: 6 kare önce basılan zıplama inince çalışır, 7 kare önce basılan çalışmaz
static func t21():
	var tower = Tower.new()

	# 6 kare havada kalıp 6. kare sonunda yere değen düşüş kurulumu
	var make_falling_player = func():
		var p = Player.new()
		p.set_character(null)
		p.on_ground = false
		p.vy = 2
		return p

	# Tam olarak N kare sonra zemine inecek başlangıç y'si hesapla
	var y_for_frames = func(n):
		var vy = 2
		var dy = 0
		for i in range(n):
			vy += 0.62
			dy += vy
		return Config.GROUND_Y - 15 - dy + 1  # n. karede zemini 1px geçip inmiş olur

	# 6 kare önce basış (0. karede basılır, 6. karede iner, 7. karede zıplar)
	var p_ok = make_falling_player.call()
	p_ok.y = y_for_frames.call(Config.JUMP_BUFFER_FRAMES + 1)
	var jumped_ok = false
	for i in range(Config.JUMP_BUFFER_FRAMES + 3):
		var e = ev()
		p_ok.update(Util.merged([no_input, { "jump_edge": i == 0 }]), tower, e)
		if e.jumped != null:
			jumped_ok = true
	equal(jumped_ok, true, "6 kare önceki zıplama inince çalışmalı")

	# 7 kare önce basış (süre dolmuş olmalı)
	var p_late = make_falling_player.call()
	p_late.y = y_for_frames.call(Config.JUMP_BUFFER_FRAMES + 2)
	var jumped_late = false
	for i in range(Config.JUMP_BUFFER_FRAMES + 4):
		var e = ev()
		p_late.update(Util.merged([no_input, { "jump_edge": i == 0 }]), tower, e)
		if e.jumped != null:
			jumped_late = true
	equal(jumped_late, false, "7 kare önceki zıplama süresi dolduğu için çalışmamalı")


# tek basış tek zıplama yapar
static func t22():
	var tower = Tower.new()
	var p = Player.new()
	p.set_character(null)

	# İlk karede zıpla, sonraki 80 kare boyunca tuş basılı kalsın ama yeni basış olmasın
	var jumps = 0
	for i in range(80):
		var e = ev()
		p.update(Util.merged([no_input, { "jump": true, "jump_edge": i == 0 }]), tower, e)
		if e.jumped != null:
			jumps += 1
	equal(jumps, 1, "tek basış yalnızca tek zıplama tetiklemeli")


# landPower iniş hızına göre değişir
static func t23():
	var tower = Tower.new()

	# Yavaş düşüş (1 karede zemine hafifçe iner)
	var soft = Player.new()
	soft.set_character(null)
	soft.on_ground = false
	soft.y = Config.GROUND_Y - soft.h / 2.0 - 1
	soft.vy = 1
	var e_soft = ev()
	soft.update(no_input, tower, e_soft)

	# Hızlı düşüş
	var hard = Player.new()
	hard.set_character(null)
	hard.on_ground = false
	hard.y = Config.GROUND_Y - hard.h / 2.0 - 8
	hard.vy = 11
	var e_hard = ev()
	hard.update(no_input, tower, e_hard)

	ok(e_soft.landed_on and e_hard.landed_on, "ikisi de zemine inmeli")
	ok(e_hard.land_power > e_soft.land_power + 0.4, "hızlı iniş daha güçlü olmalı: " + Util.s(e_hard.land_power) + " vs " + Util.s(e_soft.land_power))
	ok(e_hard.land_power > 0.9, "yüksek düşüşte landPower yüksek olmalı: " + Util.s(e_hard.land_power))


# Kor'un denge çarpanları güncel
static func t24():
	var kor = Characters.get_character("kor")
	equal(Util.g(kor, "mods"), {
		"accel": 1.1,
		"max_speed": 1.12,
		"jump": 1.12,
		"gnd_friction": 1.02,
		"air_friction": 1.004,
	})


# ilerlemeyi sıfırlama gerçek parayla alınanları silmez
static func t25():
	Store.reset_all()
	Store.record_run({ "floor": 42, "score": 1200, "combo": 8, "jumps": 20, "wall_bounces": 5 })
	Store.record_real_money_purchase("baslangic-paketi", ["altin-kasif"])

	Store.reset_all()

	equal(Util.g(Store.stats(), "best_floor"), 0, "rekor sıfırlanmalı")
	equal(Util.size(Store.scores()), 0, "skorlar sıfırlanmalı")
	equal(Util.g(Store.purchases(), "products"), ["baslangic-paketi"], "gerçek parayla alınan ürün korunmalı")
	equal(Util.g(Store.purchases(), "cosmetics"), ["altin-kasif"], "gerçek parayla açılan kozmetik korunmalı")

# ---------- Aşama 2: Buz Kristali ekonomisi ----------


# kat ve combo kristal hesapları yalnızca en yüksek kademeyi öder
static func t26():
	equal(Economy.floor_crystals(0), 0)
	equal(Economy.floor_crystals(27), 27)
	equal(Economy.floor_crystals(-5), 0)

	equal(Economy.combo_crystals(9), 0)
	equal(Economy.combo_crystals(10), 5)
	equal(Economy.combo_crystals(19), 5)
	equal(Economy.combo_crystals(20), 15)
	equal(Economy.combo_crystals(29), 15)
	equal(Economy.combo_crystals(30), 30)
	equal(Economy.combo_crystals(39), 30)
	equal(Economy.combo_crystals(40), 50)
	equal(Economy.combo_crystals(75), 50)


# günlük giriş ödülleri seri gününe göre artar, 7. günden sonra 150 kalır
static func t27():
	equal([1, 2, 3, 4, 5, 6, 7, 8, 20].map(Economy.daily_reward_for_streak), [50, 60, 75, 90, 110, 130, 150, 150, 150])


# kristal bakiyesi eksiye düşmez ve aynı ödül iki kez verilmez
static func t28():
	Store.reset_all()
	equal(Store.crystals(), 0)

	var first = Store.add_crystals(100, "run:test-1")
	equal(Util.g(first, "granted"), true)
	equal(Store.crystals(), 100)

	var dup = Store.add_crystals(100, "run:test-1")
	equal(Util.g(dup, "granted"), false, "aynı anahtarlı ödül tekrar verilmemeli")
	equal(Store.crystals(), 100)

	var over = Store.spend_crystals(150)
	equal(Util.g(over, "ok"), false)
	equal(Util.g(over, "missing"), 50)
	equal(Store.crystals(), 100, "yetersiz bakiyede bakiye değişmemeli ve eksiye düşmemeli")

	var ok = Store.spend_crystals(40)
	equal(Util.g(ok, "ok"), true)
	equal(Store.crystals(), 60)


# günlük giriş ödülü aynı gün iki kez verilmez ve seri düşüşünü uygular
static func t29():
	Store.reset_all()

	var d1 = Store.claim_daily_login("2026-06-01")
	equal(Util.g(d1, "claimed"), true)
	equal(Util.g(d1, "streak"), 1)
	equal(Util.g(d1, "amount"), 50)

	var d1_again = Store.claim_daily_login("2026-06-01")
	equal(Util.g(d1_again, "claimed"), false)
	equal(Store.crystals(), 50)

	var d2 = Store.claim_daily_login("2026-06-02")
	equal(Util.g(d2, "claimed"), true)
	equal(Util.g(d2, "streak"), 2)
	equal(Util.g(d2, "amount"), 60)

	var d3 = Store.claim_daily_login("2026-06-03")
	equal(Util.g(d3, "streak"), 3)
	equal(Util.g(d3, "amount"), 75)

	# 2 gün kaçırıldı: seri 3 → 2'ye düşer ve 2. gün ödülü (60) verilir
	var d6 = Store.claim_daily_login("2026-06-06")
	equal(Util.g(d6, "claimed"), true)
	equal(Util.g(d6, "streak"), 2)
	equal(Util.g(d6, "amount"), 60)
	equal(Store.crystals(), 50 + 60 + 75 + 60)


# dünya ölümde kat ve biten combo kristallerini raporlar
static func t30():
	var death_result = [null]
	var world = World.new({ "death": func(r): death_result[0] = r })
	world.input = Util.merged([no_input])
	world.start(false)

	world.max_floor = 18
	world.combo.land(12)  # 12 katlık combo → bitince +5 kristal
	world.player.y = world.cam_y + 5000
	world.update()

	ok(death_result[0])
	equal(Util.g(death_result[0], "floor_crystals"), 18)
	equal(Util.g(death_result[0], "combo_crystals"), 5)
	equal(Util.g(death_result[0], "crystals"), 23)

# ---------- Mağaza: pelerin, fener ışığı ve iz ----------


# mağazada her sekmede beş ürün, iki fiyat ve yalnızca görünüm vardır
static func t31():
	var ids = {}
	for slot in Cosmetics.SLOTS.values():
		var list = Cosmetics.cosmetics_by_slot(slot)
		equal(list.size(), 5, slot)
		for item in list:
			ok(item.crystals in [500, 1500], item.id)
			ok(not ids.has(item.id), "kimlik tekil olmalı: " + item.id)
			ids[item.id] = true
			ok(slot == "trail" or Color.html_is_valid(item.color), item.id)
			ok(not Cosmetics.RETIRED.has(item.id), item.id)
			for key in item:
				ok(key in ["id", "name", "slot", "color", "crystals"], "ürün güç vermemeli: " + key)
	# fenerden çıkan pelerinler satılmaz
	for c in LightLantern.CLOAKS:
		ok(not ids.has(c.id), c.id)


# kristal ile satın alma, yetersiz bakiye ve tekrar alım koruması
static func t32():
	Store.reset_all()
	Store.add_crystals(300, "test:seed-1")

	# 500 kristallik eşya için 200 eksik dönmeli, bakiye değişmemeli
	var fail = Store.buy_cosmetic_with_crystals("firtina")
	equal(Util.g(fail, "ok"), false)
	equal(Util.g(fail, "reason"), "insufficient")
	equal(Util.g(fail, "missing"), 200)
	equal(Store.crystals(), 300)
	equal(Store.has_cosmetic("firtina"), false)

	# 200 daha ekle → satın alım başarılı olur ve otomatik takılır
	Store.add_crystals(200, "test:seed-2")
	var ok = Store.buy_cosmetic_with_crystals("firtina")
	equal(Util.g(ok, "ok"), true)
	equal(Store.crystals(), 0)
	equal(Store.has_cosmetic("firtina"), true)
	equal(Util.g(Store.equipped_cosmetics(), "cloak"), "firtina")

	# Aynı eşyayı ikinci kez almaya çalışınca reddedilmeli
	Store.add_crystals(500, "test:seed-3")
	var dup = Store.buy_cosmetic_with_crystals("firtina")
	equal(Util.g(dup, "ok"), false)
	equal(Util.g(dup, "reason"), "owned")
	equal(Store.crystals(), 500)


# her türden bir eşya aynı anda takılır ve fizik değişmez
static func t33():
	Store.reset_all()
	Store.add_crystals(6000, "test:rich")

	Store.buy_cosmetic_with_crystals("kuzgun")
	Store.buy_cosmetic_with_crystals("yildiz-izi")
	Store.buy_cosmetic_with_crystals("menekse")

	equal(Store.equipped_cosmetics(), {
		"cloak": "kuzgun",
		"light": "menekse",
		"trail": "yildiz-izi",
	})

	Store.unequip_cosmetic(Cosmetics.SLOTS.TRAIL)
	equal(Util.g(Store.equipped_cosmetics(), "trail"), null)
	equal(Store.equip_cosmetic("yildiz-izi"), true)
	equal(Util.g(Store.equipped_cosmetics(), "trail"), "yildiz-izi")

	# Kozmetik takmak oyuncunun fiziğini değiştirmez
	var w1 = World.new({})
	w1.input = Util.merged([no_input, { "right": true }])
	w1.set_character(Characters.get_character("harun"))
	w1.set_cosmetics({ "cloak": null, "light": null, "trail": null })
	w1.start(false)

	var w2 = World.new({})
	w2.input = Util.merged([no_input, { "right": true }])
	w2.set_character(Characters.get_character("harun"))
	w2.set_cosmetics(Store.equipped_cosmetics())
	w2.start(false)

	for i in range(20):
		w1.update()
		w2.update()
	equal(Util.g(w1.player, "x"), w2.player.x, "kozmetik yatay hareketi değiştirmemeli")
	equal(Util.g(w1.player, "vx"), w2.player.vx, "kozmetik hızı değiştirmemeli")

	# İz parçacığı yalnızca iz takılıyken üretilir
	var trail_count = [0]
	for p in w2.trail.pool:
		if not p.alive:
			continue
		trail_count[0] += 1
	ok(trail_count[0] > 0, "iz takılıyken hareket izi parçacığı üretilmeli")


# kaldırılan eşyaların kristali bir kez iade edilir, gerçek parayla alınan korunur
static func t34():
	var old_path = Store.path
	Store.path = ""
	Store.load_text('{"economy":{"crystals":120},"purchases":{"products":["baslangic_paketi"],"cosmetics":["altin-kasif"]},"cosmetics":{"owned":["kirmizi-atki","buz-sovalyesi","alev-izi","altin-kasif"],"equipped":{"accessory":"kirmizi-atki","trail":"alev-izi","costume":"altin-kasif"},"ad_progress":{"kar-gozlugu":1,"yildiz-izi":3,"kirmizi-atki":2}}}')
	# 500 atkı + 4000 şövalye + yarım kalan 4 reklam × 60
	equal(Store.crystals(), 120 + 4500 + 240)
	equal(Store.has_cosmetic("kirmizi-atki"), false)
	equal(Store.has_cosmetic("alev-izi"), true, "satışta kalan iz oyuncuda kalmalı")
	equal(Store.has_cosmetic("altin-kasif"), true, "gerçek parayla alınan hak silinmemeli")
	equal(Store.equipped_cosmetics(), { "cloak": null, "light": null, "trail": "alev-izi" })

	Store.load_text(JSON.stringify(Store.data()))
	equal(Store.crystals(), 4860, "iade ikinci açılışta tekrarlanmamalı")
	equal(Store.take_refund_note(), 4740)
	equal(Store.take_refund_note(), 0, "iade bir kez bildirilmeli")

	# gerçek parayla alınmış şövalye kristale çevrilmez
	Store.load_text('{"purchases":{"products":["buz_sovalyesi"],"cosmetics":["buz-sovalyesi"]},"cosmetics":{"owned":["buz-sovalyesi"],"equipped":{"costume":"buz-sovalyesi"}}}')
	equal(Store.crystals(), 0)
	equal(Store.has_cosmetic("buz-sovalyesi"), true)
	Store.load_text("")
	Store.path = old_path


# aynı anda tek pelerin giyilir: mağazadan alınan ile fenerden çıkan birbirinin yerine geçer
static func t76():
	Store.reset_all()
	Store.add_crystals(500, "test:pelerin")
	Store.lantern().cloaks.append("nane")
	equal(Store.worn_cloak(), null)
	Store.wear_cloak("nane")
	equal(Store.worn_cloak().id, "nane")
	Store.buy_cosmetic_with_crystals("orman")
	equal(Store.worn_cloak().id, "orman")
	equal(Store.lantern().worn, null)
	Store.wear_cloak("nane")
	equal(Store.worn_cloak().id, "nane")
	equal(Store.equipped_cosmetics().cloak, null)
	Store.unequip_cosmetic("cloak")
	equal(Store.worn_cloak(), null)
	equal(Store.equip_cosmetic("kuzgun"), false, "alınmayan pelerin giyilemez")
	Store.reset_all()


# sıfırlama sonrası gerçek parayla alınan kostüm envanterde kalır
static func t35():
	Store.reset_all()
	Store.record_real_money_purchase("baslangic_paketi", ["altin-kasif"])
	equal(Store.has_cosmetic("altin-kasif"), true)

	Store.reset_all()
	equal(Store.has_cosmetic("altin-kasif"), true, "gerçek parayla alınan kostüm silinmemeli")

# ---------- Aşama 4: Yaş grubu ve blok coin/altınları ----------


# yaş grubu sınıflandırması ve gerçek para görünürlük kuralı
static func t36():
	equal(Economy.classify_age_group(2016, 2026), Economy.AGE_GROUPS.CHILD)
	equal(Economy.classify_age_group(2014, 2026), Economy.AGE_GROUPS.CHILD)
	equal(Economy.classify_age_group(2013, 2026), Economy.AGE_GROUPS.ADULT)
	equal(Economy.classify_age_group(1995, 2026), Economy.AGE_GROUPS.ADULT)
	equal(Economy.classify_age_group(null, 2026), Economy.AGE_GROUPS.UNKNOWN)
	equal(Economy.classify_age_group(2099, 2026), Economy.AGE_GROUPS.UNKNOWN)

	equal(Economy.can_show_real_money(Economy.AGE_GROUPS.CHILD), false)
	equal(Economy.can_show_real_money(Economy.AGE_GROUPS.UNKNOWN), false)
	equal(Economy.can_show_real_money(Economy.AGE_GROUPS.ADULT), true)

	equal(Economy.daily_ad_limit_for(Economy.AGE_GROUPS.CHILD), 5)
	equal(Economy.daily_ad_limit_for(Economy.AGE_GROUPS.UNKNOWN), 5)
	equal(Economy.daily_ad_limit_for(Economy.AGE_GROUPS.ADULT), 12)


# yalnızca yaş grubu saklanır, doğum yılı kayıtta bulunmaz
static func t37():
	var group = Store.submit_birth_year(2016, 2026)
	equal(group, Economy.AGE_GROUPS.CHILD)
	equal(Store.age_group(), Economy.AGE_GROUPS.CHILD)
	equal(Store.needs_age_gate(), false)

	var serialized = JSON.stringify(Store.data())
	equal(("2016" in serialized), false, "doğum yılı kayıtta saklanmamalı")

	Store.skip_age_gate()
	equal(Store.age_group(), Economy.AGE_GROUPS.UNKNOWN)
	equal(Economy.can_show_real_money(Store.age_group()), false)


# bloklardaki altın ve coinler bir kez toplanır ve kristale eklenir
static func t38():
	var death_result = [null]
	var world = World.new({ "death": func(r): death_result[0] = r })
	world.input = Util.merged([no_input])
	world.start(false)

	# Test için 1. kata belirgin bir altın, 2. kata bir coin yerleştir
	var f1 = world.tower.floors[1]
	var f2 = world.tower.floors[2]
	f1.pickup = { "type": "gold", "x": f1.x + f1.w / 2.0, "y": f1.y - 16, "r": 9, "collected": false, "phase": 0 }
	f2.pickup = { "type": "coin", "x": f2.x + f2.w / 2.0, "y": f2.y - 15, "r": 7.5, "collected": false, "phase": 0 }

	# Oyuncuyu altının üstüne getir (iki kez güncellense bile yalnızca 1 kez toplanmalı)
	world.player.x = f1.pickup.x
	world.player.y = f1.pickup.y
	world.update()
	world.update()
	equal(Util.g(world, "golds_collected"), 1)
	equal(Util.g(world, "pickup_crystals"), Economy.pickup_crystals("gold"))

	# Oyuncuyu coin'in üstüne getir
	world.player.x = f2.pickup.x
	world.player.y = f2.pickup.y
	world.update()
	equal(Util.g(world, "coins_collected"), 1)
	equal(Util.g(world, "pickup_crystals"), Economy.pickup_crystals("gold") + Economy.pickup_crystals("coin"))

	# Ölünce kat + toplanan altın/coin toplam kristale yansımalı
	world.max_floor = 10
	world.player.y = world.cam_y + 5000
	world.update()
	equal(Util.g(death_result[0], "pickup_crystals"), 7)
	equal(Util.g(death_result[0], "crystals"), 17)

# ---------- Aşama 5: Ödüllü reklam limitleri, devam etme ve eski kayıt taşıma ----------


# günlük reklam limitleri yaş grubuna ve mağaza limitine uyar
static func t39():
	Store.reset_all()
	# Çocuk yaş grubu: günlük en fazla 5 reklam, mağaza +60 kristal günde en fazla 3
	Store.submit_birth_year(2016, 2026)
	var d = "2026-07-01"

	for i in range(3):
		equal(Util.g(Store.can_watch_ad("shop-crystals", d), "ok"), true)
		Store.record_ad_watched("shop-crystals", d)
	# 4. mağaza kristal reklamı engellenmeli (3/3 doldu)
	equal(Util.g(Store.can_watch_ad("shop-crystals", d), "ok"), false)
	# Ama genel günlük limit (5) için 2 hak daha var
	equal(Util.g(Store.can_watch_ad("continue", d), "ok"), true)
	Store.record_ad_watched("continue", d)
	Store.record_ad_watched("continue", d)
	# 5/5 doldu → artık hiçbir reklam izlenemez
	equal(Util.g(Store.can_watch_ad("continue", d), "ok"), false)

	# Yeni gün gelince sayaçlar sıfırlanır
	equal(Util.g(Store.can_watch_ad("shop-crystals", "2026-07-02"), "ok"), true)

	# Yetişkin yaş grubunda günlük limit 12
	Store.submit_birth_year(1995, 2026)
	equal(Util.g(Store.ad_status("2026-07-02"), "daily_limit"), 12)


# devam edince geniş güvenli katta başlar, combo sıfırlanır ve ekran 2 saniye kaymaz
static func t40():
	var death_info = [null]
	var world = World.new({ "death": func(r): death_info[0] = r })
	world.input = Util.merged([no_input])
	world.start(false)

	world.max_floor = 25
	world.combo.land(10)  # aktif combo 10, en iyi 10
	world.player.y = world.cam_y + 5000
	world.update()
	equal(Util.g(world, "state"), World.STATE.DEAD)
	equal(Util.g(death_info[0], "continued"), false)

	# 1. devam başarılı
	var ok = world.continue_from_death()
	equal(ok, true)
	equal(Util.g(world, "state"), World.STATE.PLAY)
	equal(Util.g(world.combo, "floors"), 0, "aktif combo sıfırlanmalı")
	equal(Util.g(world.combo, "best"), 10, "oyunun en iyi combo değeri korunmalı")
	equal(Util.g(world, "continue_freeze_frames"), Economy.CONTINUE_PAUSE_FRAMES, "2 saniye (120 kare) kaymama süresi")

	# Geniş güvenli kat kontrolü
	var safe = Util.find(world.tower.floors, func(f): return f.n == 25)
	ok(safe and safe.w >= Config.W - Config.WALL * 2 - 35, "devam katı geniş olmalı")

	# 2 saniye boyunca kamera otomatik aşağı kaymamalı
	var cam_start = world.cam_y
	for i in range(Economy.CONTINUE_PAUSE_FRAMES):
		world.update()
	equal(Util.g(world, "cam_y"), cam_start, "2 saniye boyunca ekran kaymamalı")

	# Tekrar ölünce 2. kez devam edilemez
	world.player.y = world.cam_y + 5000
	world.update()
	equal(Util.g(world, "state"), World.STATE.DEAD)
	equal(world.continue_from_death(), false, "oyun başına en fazla 1 kez devam edilir")


# devam edilince ilk ölüm ayrı oyun sayılmaz; kapanmada bekleyen sonuç kaybolmaz
static func t41():
	Store.reset_all()

	# Senaryo A: ilk ölümde devam edildi → finalde tek oyun sayılmalı
	var first_death = { "run_id": "r-single", "floor": 15, "score": 400, "combo": 4, "jumps": 20, "crystals": 15 }
	Store.set_pending_run(first_death)
	Store.clear_pending_run()  # oyuncu devam etti

	var final_death = { "run_id": "r-single", "floor": 32, "score": 1100, "combo": 8, "jumps": 45, "crystals": 32 }
	var fin1 = Store.finalize_run(final_death)
	var expected_after1 = 32 + (Util.either(Util.g(fin1, "quest_crystals"), 0))
	equal(Util.g(fin1, "committed"), true)
	equal(Util.g(Store.stats(), "runs"), 1, "devam edilen oyun tek oyun sayılmalı")
	equal(Util.g(Store.stats(), "best_floor"), 32)
	equal(Store.crystals(), expected_after1)

	# Aynı run tekrar finalize edilirse ikinci kez işlenmemeli
	var dup = Store.finalize_run(final_death)
	equal(Util.g(dup, "committed"), false)
	equal(Util.g(Store.stats(), "runs"), 1)
	equal(Store.crystals(), expected_after1)

	# Senaryo B: teklif ekranında uygulama kapandı → pendingRun kurtarılır
	var crash_run = { "run_id": "r-crash", "floor": 20, "score": 700, "combo": 5, "jumps": 30, "crystals": 20 }
	Store.set_pending_run(crash_run)
	ok(Store.pending_run(), "bekleyen sonuç kayıtlı olmalı")
	var recovered = Store.finalize_run()
	equal(Util.g(recovered, "committed"), true)
	equal(Util.g(Store.stats(), "runs"), 2)
	equal(Store.crystals(), expected_after1 + 20 + (Util.either(Util.g(recovered, "quest_crystals"), 0)))
	equal(Store.pending_run(), null)


# sahte reklam ve ödeme geliştirme modu dışında bedava ödül vermez
static func t42():
	# Node ortamında location/import.meta.env.DEV yok → isDevMode() false olmalı
	equal(Ads.is_dev_mode(), false)

	var ad_res = await Ads.show_rewarded_ad({ "placement": "continue" })
	equal(Util.g(ad_res, "ok"), false, "yayın ortamında sahte reklam ödül vermemeli")

	var buy_res = await Purchases.purchase_product({ "product_id": "baslangic_paketi" })
	equal(Util.g(buy_res, "ok"), false, "yayın ortamında sahte ödeme ürün açmamalı")


# Başlangıç Paketi tek seferliktir: Altın Kaşif + 1500 kristal verir ve sıfırlamada korunur
static func t43():
	# Önceki testlerden kalan kalıcı gerçek para kaydını bu test için temizle
	Store.purchases().products.clear()
	Store.purchases().cosmetics.clear()
	Store.reset_all()
	var first = Store.grant_real_money_product(Economy.SHOP_PRICES.starter_pack.product_id)
	equal(Util.g(first, "ok"), true)
	equal(Util.g(first, "bonus_crystals"), 1500)
	equal(Store.has_cosmetic("altin-kasif"), true)
	equal(Store.crystals(), 1500)

	# İkinci kez verilemez (tek seferlik)
	var second = Store.grant_real_money_product(Economy.SHOP_PRICES.starter_pack.product_id)
	equal(Util.g(second, "ok"), false)
	equal(Store.crystals(), 1500)

	# Sıfırlama sonrası Altın Kaşif korunur
	Store.reset_all()
	equal(Store.has_cosmetic("altin-kasif"), true)


# eski buzkule.v1 kaydı taşınırken rekor, karakter ve başarımlar kaybolmaz
static func t44():
	# Tarayıcı dışındaki testte sahte localStorage ile eski v0.4 kaydını simüle et
	var legacy_save = {
		"settings": { "sound": false, "music": true, "haptics": false },
		"stats": { "runs": 14, "total_floors": 420, "best_floor": 65, "best_score": 3400, "best_combo": 18, "streak": 3, "best_streak": 5, "last_play_date": "2026-05-10" },
		"scores": [{ "floor": 65, "score": 3400, "combo": 18, "at": 1700000000000 }],
		"character": "demir",
		"achievements": ["ilk-tirmanis", "yukseliyor", "bulutlarin-ustu"],
		"tutorial_done": true,
	}

	var old_path = Store.path
	Store.path = ""
	Store.load_text(JSON.stringify(legacy_save))
	equal(Store.stats().best_floor, 65, "eski rekor korunmalı")
	equal(Store.stats().runs, 14)
	equal(Store.character(), "demir", "seçili karakter korunmalı")
	equal(Store.achievements(), ["ilk-tirmanis", "yukseliyor", "bulutlarin-ustu"], "başarımlar korunmalı")
	equal(Store.tutorial_done(), true)
	equal(Store.crystals(), 0, "yeni ekonomi alanı güvenle 0 başlar")
	equal(Store.age_group(), Economy.AGE_GROUPS.UNKNOWN, "yaş bilinmiyorsa güvenli varsayılan")
	equal(Economy.can_show_real_money(Store.age_group()), false)
	Store.path = old_path


# satın alımları geri yükleme üretimde bedava ürün açmaz, kalıcı hakları tekil korur
static func t45():
	var res = await Purchases.restore_purchases()
	equal(Util.g(res, "ok"), false, "geliştirme modu dışında geri yükleme bedava başarı dönmemeli")

	Store.purchases().products.clear()
	Store.purchases().cosmetics.clear()
	Store.reset_all()

	var restored = Store.restore_real_money_purchases([Economy.SHOP_PRICES.legendary.product_id, Economy.SHOP_PRICES.starter_pack.product_id])
	equal(Util.g(restored, "restored_count"), 2)
	equal(Store.has_cosmetic("buz-sovalyesi"), true)
	equal(Store.has_cosmetic("altin-kasif"), true)
	equal(Store.crystals(), 0, "geri yükleme bedava bonus kristal çoğaltmamalı")

# ---------- Oynanış hissi: coyote time, fren desteği ve adil kat mesafesi ----------


# kenar toleransı (coyote time): platformdan ayrıldıktan 4 kare sonra zıplayabilir, havada çift zıplayamaz
static func t46():
	var tower = Tower.new()
	# Dar bir platformun hemen sağ kenarına oyuncuyu koy
	var f1 = tower.floors[1]
	f1.x = 120
	f1.w = 80

	var p = Player.new()
	p.set_character(null)
	p.x = f1.x + f1.w + 4  # tam sağ kenar ucunda
	p.y = f1.y - p.h / 2.0
	p.vx = 5
	p.on_ground = true
	p.coyote = Config.COYOTE_FRAMES

	# Kenardan sağa kayıp 3 kare boşlukta düşsün, sonra 4. karede zıplasın
	for i in range(3):
		p.update(Util.merged([no_input, { "right": true }]), tower, ev())
	equal(Util.g(p, "on_ground"), false, "kenardan ayrılmış olmalı")

	var e_jump = ev()
	p.update(Util.merged([no_input, { "right": true, "jump_edge": true }]), tower, e_jump)
	ok(e_jump.jumped != null, "coyote süresi içinde zıplayabilmeli")

	# Hemen sonraki karede tekrar basılsa bile havada çift zıplama olmamalı
	var e_double = ev()
	p.update(Util.merged([no_input, { "jump_edge": true }]), tower, e_double)
	equal(Util.g(e_double, "jumped"), null, "havada çift zıplama yapılamamalı")


# ardışık katlar makul yatay mesafede üretilir
static func t47():
	var tower = Tower.new()
	var cam_y = 0
	for i in range(120):
		cam_y -= Config.GAP
		tower.recycle(cam_y)
	var main_path = tower.floors
	for i in range(2, main_path.size()):
		var prev = main_path[i - 1]
		var cur = main_path[i]
		if prev.ground:
			continue
		var dx = abs(cur.x + cur.w / 2.0 - (prev.x + prev.w / 2.0))
		ok(dx <= Config.FLOOR_MAX_DX + 1, "ardışık katlar çok uzak: " + Util.fixed(dx, 1) + "px")

# ---------- Buz Kule özgün mekanikler: özel katlar, Buz Dalışı, Günün Kulesi ----------


# özel katlar: yaylı buz fırlatır, çatlak buz süre dolunca kırılır, kayar kat oyuncuyu taşır
static func t48():
	var tower = Tower.new()

	# 1) Yaylı buz testi
	var f_spring = tower.floors[1]
	f_spring.kind = "spring"
	var p = Player.new()
	p.set_character(null)
	p.on_ground = false
	p.x = f_spring.x + f_spring.w / 2.0
	p.y = f_spring.y - p.h / 2.0 - 2
	p.vy = 4
	var e_spring = ev()
	p.update(no_input, tower, e_spring)
	ok(Util.g(e_spring, "spring_hit"), "yaylı kat fırlatma olayı yaymalı")
	ok(abs(p.vy) > Config.JUMP_BASE * 1.5, "yaylı fırlatma güçlü olmalı: " + Util.s(p.vy))

	# 2) Çatlak buz testi
	var f_crack = tower.floors[2]
	f_crack.kind = "cracked"
	f_crack.cracking = false
	f_crack.broken = false
	f_crack.crack_timer = Config.SPECIAL_FLOORS.crack_frames
	p.on_ground = false
	p.x = f_crack.x + f_crack.w / 2.0
	p.y = f_crack.y - p.h / 2.0 - 2
	p.vy = 4
	p.update(no_input, tower, ev())
	equal(Util.g(f_crack, "cracking"), true, "basılınca çatlamaya başlamalı")
	for i in range(Config.SPECIAL_FLOORS.crack_frames):
		tower.update()
	equal(Util.g(f_crack, "broken"), true, "süre dolunca kırılmalı")
	equal(tower.collide(f_crack.x + f_crack.w / 2.0, f_crack.y - 10, f_crack.y - 2, 11, 15), null, "kırılan kat artık tutmamalı")

	# 3) Kayar kat testi
	var f_move = tower.floors[3]
	f_move.kind = "moving"
	f_move.x = 120
	f_move.prev_x = 120
	f_move.w = 100
	f_move.mvx = 1.5
	p.x = 170
	p.y = f_move.y - p.h / 2.0
	p.vx = 0
	p.vy = 0
	p.on_ground = true
	p.ground_floor = f_move
	tower.update()
	p.update(no_input, tower, ev())
	ok(p.x > 171, "kayar kat oyuncuyu taşımalı: " + Util.s(p.x))


# Buz Dalışı havada hızlı indirir ve iniş sonrası hemen zıplayınca bonus verir
static func t49():
	var tower = Tower.new()
	var p = Player.new()
	p.set_character(null)
	p.on_ground = false
	p.x = Config.W / 2.0
	p.y = Config.GROUND_Y - 120
	p.vx = 6
	p.vy = -2

	# Havada aşağı bas → Buz Dalışı başlar
	var e_dive = ev()
	p.update(Util.merged([no_input, { "down_edge": true }]), tower, e_dive)
	equal(Util.g(e_dive, "dived"), true)
	equal(Util.g(p, "diving"), true)
	ok(p.vy >= Config.DROP_SPEED, "dalış hızı yüksek olmalı: " + Util.s(p.vy))
	ok(p.vx < 4, "dalış savrulmayı azaltmalı")

	# Zemine inene kadar ilerlet
	for i in range(20):
		if not (not p.on_ground):
			break
		p.update(no_input, tower, ev())
	equal(Util.g(p, "on_ground"), true)
	ok(p.drop_boost_timer > 0, "dalış inişi yaylanma bonusu penceresi açmalı")

	# Hemen zıpla → normal duruş zıplamasından (10.8 - 0.62 = 10.18) belirgin biçimde güçlü olmalı
	var e_boost = ev()
	p.vx = 0
	p.update(Util.merged([no_input, { "jump_edge": true }]), tower, e_boost)
	equal(Util.g(e_boost, "drop_boosted"), true)
	ok(abs(p.vy) > (Config.JUMP_BASE - 0.62) * 1.1, "dalış zıplaması bonuslu olmalı: " + Util.s(abs(p.vy)))


# Günün Kulesi aynı tarihte birebir aynı kuleyi üretir ve günlük rekoru saklar
static func t50():
	var t1 = Tower.new()
	var t2 = Tower.new()
	var t3 = Tower.new()

	t1.reset(Tower.seed_from_date("2026-12-25"))
	t2.reset(Tower.seed_from_date("2026-12-25"))
	t3.reset(Tower.seed_from_date("2026-12-26"))

	for i in range(1, 24):
		equal(Util.g(t1.floors[i], "x"), t2.floors[i].x, "aynı tarihte kat konumları birebir aynı olmalı")
		equal(Util.g(t1.floors[i], "w"), t2.floors[i].w)
		equal(Util.g(t1.floors[i], "kind"), t2.floors[i].kind)
	not_equal(Util.g(t1.floors[3], "x"), t3.floors[3].x, "farklı tarih farklı kule üretmeli")

	Store.reset_all()
	var fin = Store.finalize_run({
		"run_id": "daily-test-1",
		"mode": "daily",
		"daily_date": "2026-12-25",
		"floor": 28,
		"score": 950,
		"combo": 6,
		"jumps": 30,
		"crystals": 28,
	})
	equal(Util.g(fin, "committed"), true)
	equal(Util.g(fin.last_run, "new_daily_record"), true)
	equal(Util.g(Store.daily_tower_status("2026-12-25"), "best_floor"), 28)

# ---------- 6 görsel ve oynanış özelliği testleri ----------


# canlı rekor çizgisi geçilince yalnızca bir kez newRecord olayı yayılır
static func t51():
	var hits = [0]
	var world = World.new({ "new_record": func(): hits[0] += 1 })
	world.input = Util.merged([no_input])
	world.start(false, { "mode": "classic", "record_floor": 3 })

	# 4. kata inişi simüle et
	world.handle_landing({ "n": 4, "x": 100, "y": 0, "w": 120 }, 0.5)
	equal(Util.g(world, "record_broken"), true)
	equal(hits[0], 1)

	# 5. kata çıkınca tekrar kutlama tetiklenmemeli
	world.handle_landing({ "n": 5, "x": 100, "y": 0, "w": 120 }, 0.5)
	equal(hits[0], 1)


# tüm karakterlerin açılış repliği tanımlı ve oyun içinde zamanla kaybolur
static func t52():
	for ch in Characters.CHARACTERS:
		ok(ch.quote and ch.quote.length() > 3, Util.s(ch.id) + " açılış repliği olmalı")
	var world = World.new({})
	world.input = Util.merged([no_input])
	world.set_character(Characters.get_character("bulut"))
	world.start(false)
	equal(Util.g(world.opening_quote, "text"), Characters.get_character("bulut").quote)
	var start_timer = world.opening_quote.timer
	ok(start_timer > 60)
	world.update()
	equal(Util.g(world.opening_quote, "timer"), start_timer - 1)


# Duvar Kıvılcım Zinciri: 2. sekmede hız düşmek yerine artar (Overdrive)
static func t53():
	var tower = Tower.new()
	var p = Player.new()
	p.set_character(null)

	# 1. sekme: sağ duvara çarp
	p.x = Config.W - Config.WALL - p.w / 2.0 - 1
	p.vx = 5
	var e1 = ev()
	p.update(no_input, tower, e1)
	equal(Util.g(e1, "wall_chain"), 1)

	# Pencere içinde sol duvara 2. sekme → Overdrive (hız > giriş hızı)
	p.x = Config.WALL + p.w / 2.0 + 1
	p.vx = -5
	var speed_before = abs(p.vx)
	var e2 = ev()
	p.update(no_input, tower, e2)
	equal(Util.g(e2, "wall_chain"), 2)
	ok(abs(p.vx) > speed_before * 0.95, "Overdrive hızı korumalı/artırmalı: " + Util.s(p.vx))


# aynı duvara yaslanıp basılı tutunca veya durunca duvar zinciri yükselmez
static func t54():
	var tower = Tower.new()
	var p = Player.new()
	p.set_character(null)

	# Sağ duvara kadar basılı tut ve duvara yaslı kal (180 kare)
	var max_chain = 0
	for i in range(180):
		var e = ev()
		p.update(Util.merged([no_input, { "right": true }]), tower, e)
		if (Util.either(Util.g(e, "wall_chain"), 0)) > max_chain:
			max_chain = Util.g(e, "wall_chain")
	ok(max_chain <= 1, "aynı duvara basılı tutunca zincir 2+ olmamalı: " + Util.s(max_chain))
	equal(Util.g(p, "wall_chain"), 0, "duvara yaslı durunca zincir sıfırlanmalı")

	# Sol duvara hızlıca iki kez üst üste çarp (sağa gitmeden) → zincir yine artmamalı
	p.reset()
	p.set_character(null)
	p.x = Config.WALL + p.w / 2.0 + 1
	p.vx = -5
	var e_a = ev()
	p.update(no_input, tower, e_a)
	equal(Util.g(e_a, "wall_chain"), 1)

	p.x = Config.WALL + p.w / 2.0 + 1
	p.vx = -5
	var e_b = ev()
	p.update(no_input, tower, e_b)
	equal(Util.g(e_b, "wall_chain"), 1, "aynı duvara tekrar çarpınca zincir 2 olmamalı")


# havada 3'lü altın kavisleri oluşur ve her parça yalnızca bir kez toplanır
static func t55():
	var tower = Tower.new()
	tower.reset(Tower.seed_from_date("2026-12-25"))
	ok(tower.arcs.size() >= 2, "ilk 24 katta en az 2 havada kavis olmalı")
	var arc = tower.arcs[0]
	equal(Util.size(arc.items), 3)
	equal(Util.g(arc.items[1], "type"), "gold", "kavisin tepesi altın olmalı")

	var mid = arc.items[1]
	var hit1 = tower.collect_pickup(mid.x, mid.y, 11, 15)
	ok(hit1 and hit1.type == "gold" and hit1.aerial == true)
	var hit2 = tower.collect_pickup(mid.x, mid.y, 11, 15)
	equal(hit2, null, "aynı kavis altını iki kez toplanmamalı")


# günlük 3 mini görev ilerler, tamamlanınca kristali yalnızca bir kez öder
static func t56():
	Store.reset_all()
	var date = "2026-12-25"
	var q_list = Store.daily_quest_list(date)
	equal(Util.size(q_list), 3, "günde 3 görev olmalı")

	# Tüm metrikleri karşılayan bir oyun sonucuyla 3 görevi birden tamamla
	var expected_reward = q_list.reduce(func(sum, q): return sum + q.reward, 0)
	var res1 = Store.update_daily_quests_from_run({
		"dives": 10,
		"springs": 10,
		"coins_collected": 15,
		"golds_collected": 5,
		"wall_bounces": 20,
		"combo10": 2,
		"combo": 15,
		"floor": 65,
		"mode": "daily",
		"wall_chains": 5,
	}, date)
	equal(Util.size(res1.completed), 3)
	equal(Util.g(res1, "quest_crystals"), expected_reward)
	equal(Store.crystals(), expected_reward)

	# Aynı gün tekrar çağrılırsa ikinci kez ödül vermemeli
	var res2 = Store.update_daily_quests_from_run({ "dives": 10, "floor": 80, "mode": "daily" }, date)
	equal(Util.size(res2.completed), 0)
	equal(Util.g(res2, "quest_crystals"), 0)
	equal(Store.crystals(), expected_reward)


# animasyon durumları: yüksek zıplamada takla, inişte kat esnemesi ve şok dalgası çalışır
static func t57():
	var world = World.new({})
	world.input = Util.merged([no_input])
	world.start(false)

	# Yüksek hızla zıplayınca takla (spin) başlamalı ve şok dalgası üretilmeli
	world.player.vx = world.player.ground_terminal
	world.input.jump_edge = true
	world.update()
	ok(world.player.spin_angle > 0, "yüksek hızda zıplamada 360° takla başlamalı")

	var ring_count = [0]
	for p in world.shockwaves.pool:
		if not p.alive:
			continue
		ring_count[0] += 1
	ok(ring_count[0] > 0, "yüksek zıplamada şok dalgası halkası oluşmalı")

	# Kat inişinde landDip esnemesi tetiklenip zamanla sıfırlanmalı
	var f1 = world.tower.floors[1]
	f1.kind = "normal"
	world.player.on_ground = false
	world.player.x = f1.x + f1.w / 2.0
	world.player.y = f1.y - world.player.h / 2.0 - 2
	world.player.vy = 6
	world.input.jump_edge = false
	world.update()
	ok(f1.land_dip > 1, "inişte platform hafif esnemeli: " + Util.s(f1.land_dip))
	for i in range(30):
		world.tower.update()
	equal(Util.g(f1, "land_dip"), 0, "platform esnemesi yumuşakça sıfırlanmalı")


# her 15 katta bir platform tabanı değişir ve ilk taban buz değildir (Kaya ile başlar)
static func t58():
	equal(Util.g(Config.floor_style_for(0), "id"), "stone", "0-14 arası Kaya ile başlamalı")
	equal(Util.g(Config.floor_style_for(14), "id"), "stone")
	equal(Util.g(Config.floor_style_for(15), "id"), "wood", "15-29 arası Ahşap olmalı")
	equal(Util.g(Config.floor_style_for(30), "id"), "ice", "30-44 arası Buz olmalı")
	equal(Util.g(Config.floor_style_for(45), "id"), "crystal")
	equal(Util.g(Config.floor_style_for(60), "id"), "steel")
	equal(Util.g(Config.floor_style_for(75), "id"), "obsidian")
	equal(Util.g(Config.floor_style_for(90), "id"), "marble")
	equal(Util.g(Config.floor_style_for(105), "id"), "stone", "105. katta döngü temizce başa dönmeli")

# ---------- Mobil odaklı özgün mekanikler: Buz Atılımı, Fener, Rüzgâr Sütunu ----------


# havada ZIPLA ile Buz Atılımı yapılır ve havada altın alınca yenilenir
static func t59():
	var world = World.new({})
	world.input = Util.merged([no_input])
	world.start(false)

	# Zıpla ve en az 6 kare havada yüksel (boşlukta)
	world.input.jump_edge = true
	world.input.right = true
	world.update()
	world.input.jump_edge = false
	for i in range(8):
		world.update()

	equal(Util.g(world.player, "on_ground"), false)
	equal(Util.g(world.player, "dash_ready"), true)

	# Havada tekrar ZIPLA → yatay Buz Atılımı tetiklenir ve hak harcanır
	world.input.jump_edge = true
	world.update()
	world.input.jump_edge = false
	equal(Util.g(world.player, "dash_ready"), false, "atılım tek kullanımlık olmalı")
	ok(abs(world.player.vx) >= 7.5, "atılım yatay hız kazandırmalı: " + Util.s(world.player.vx))

	# Havada bir altına dokun → atılım hakkı anında yenilenir
	var f = world.tower.floors[2]
	f.pickup = { "type": "gold", "x": world.player.x, "y": world.player.y, "r": 10, "collected": false, "phase": 0 }
	world.update()
	equal(Util.g(world.player, "dash_ready"), true, "havada altın toplamak atılımı yenilemeli")


# bloktan yürüyerek düşünce veya aşağı inerken havada yukarı çıkılamaz
static func t60():
	var tower = Tower.new()
	var f1 = tower.floors[1]
	f1.x = 120
	f1.w = 80
	f1.kind = "normal"

	# 1) Bloktan yürüyerek düş (zıplamadan) → coyote bittikten sonra ZIPLA yukarı çıkarmamalı
	var p = Player.new()
	p.set_character(null)
	p.x = f1.x + f1.w + 14  # bloğun tamamen dışında
	p.y = f1.y - p.h / 2.0
	p.on_ground = true
	p.ground_floor = f1
	p.vy = 0
	for i in range(8):
		p.update(no_input, tower, ev())
	equal(Util.g(p, "on_ground"), false)
	ok(p.vy > 2, "aşağı düşüyor olmalı")

	var e_fall = ev()
	p.update(Util.merged([no_input, { "jump_edge": true }]), tower, e_fall)
	equal(Util.g(e_fall, "jumped"), null, "bloktan düşünce zıplanamamalı")
	equal(Util.g(e_fall, "dashed"), null, "bloktan düşünce atılım da yapılmamalı")
	ok(p.vy > 2, "düşerken yukarı çıkılamamalı: vy=" + Util.s(p.vy))

	# 2) Zıplayıp tepeyi geçtikten sonra aşağı düşerken de ZIPLA yukarı çıkarmamalı
	p.reset()
	p.set_character(null)
	p.on_ground = false
	p.jumped_this_air = true
	p.dash_ready = true
	p.air_frames = 14
	p.coyote = 0
	p.y = Config.GROUND_Y - 180
	p.vy = 5  # hızlıca aşağı düşüyor
	var e_drop = ev()
	p.update(Util.merged([no_input, { "jump_edge": true }]), tower, e_drop)
	equal(Util.g(e_drop, "dashed"), null, "aşağı düşerken atılım ile yukarı çıkılamamalı")
	ok(p.vy > 5, "düşüş hızı kesilip yukarı çıkmamalı: vy=" + Util.s(p.vy))


# Sıcak Fener çığı durdurur ve Dikey Rüzgâr Sütunu oyuncuyu yukarı taşır
static func t61():
	var world = World.new({})
	world.input = Util.merged([no_input])
	world.start(false)

	# 1) Sıcak Fener testi
	world.max_floor = 20
	world.scroll_speed = 0.8
	world.tower.lanterns.append({ "n": 14, "x": world.player.x, "y": world.player.y, "r": 12, "collected": false, "phase": 0 })
	world.update()
	ok(world.storm_push_timer > 100, "fener çığı durdurmalı")
	var cam_before = world.cam_y
	world.update()
	equal(Util.g(world, "cam_y"), cam_before, "fener süresince ekran yukarı kaymamalı")

	# 2) Dikey Rüzgâr Sütunu testi
	world.player.on_ground = false
	world.player.vy = 2
	world.tower.updrafts.append({
		"n": 22,
		"x": world.player.x - 30,
		"y": world.player.y - 100,
		"w": 66,
		"h": 180,
		"bottom_y": world.player.y + 80,
		"phase": 0,
	})
	for i in range(8):
		world.update()
	ok(world.player.vy < 0, "rüzgâr sütunu oyuncuyu yukarı kaldırmalı: " + Util.s(world.player.vy))


# bloğun yan kenarından çıkınca havada asılı kalmaz ve yerde dururken kat sürekli çökmez
static func t62():
	var tower = Tower.new()
	var f1 = tower.floors[1]
	f1.x = 120
	f1.w = 80
	f1.land_dip = 0

	# Gövde bloğun 9px dışında (boşlukta) → çarpışma olmamalı, düşmeli
	var hit_outside = tower.collide(f1.x + f1.w + 9, f1.y - 15, f1.y - 1, 11, 15)
	equal(hit_outside, null, "bloğun yan boşluğunda havada tutmamalı")

	# Yerde sabit dururken landDip tekrar tekrar sıfırdan tetiklenmemeli
	var p = Player.new()
	p.set_character(null)
	p.x = f1.x + f1.w / 2.0
	p.y = f1.y - p.h / 2.0
	p.on_ground = true
	p.ground_floor = f1
	p.vy = 0
	for i in range(10):
		p.update(no_input, tower, ev())
	equal(Util.g(f1, "land_dip"), 0, "yerde dururken platform aşağı çökmüş kalmamalı")

# ---------- Yeni tasarım fikirleri: Kalkan, Portal, Zirve Kemeri, Fever ----------


# Buz Kalkanı tek seferliğine düşüşten otomatik kurtarır, ikinci düşüşte ölüm çalışır
static func t63():
	var saved = [0]
	var died = [0]
	var world = World.new({
		"shield_save": func(): saved[0] += 1,
		"death": func(): died[0] += 1,
	})
	world.input = Util.merged([no_input])
	world.start(false)

	# Kalkan yerleştir ve toplat
	world.tower.shields.append({ "n": 25, "x": world.player.x, "y": world.player.y, "r": 12, "collected": false, "phase": 0 })
	world.update()
	equal(Util.g(world, "has_shield"), true, "kalkan toplanınca aktif olmalı")

	# 1. düşüş → kalkan devreye girip oyuncuyu yukarı fırlatmalı, ölmemeli
	world.player.y = world.cam_y + 900
	world.update()
	equal(saved[0], 1, "kalkan kurtarma olayı tetiklenmeli")
	equal(died[0], 0, "kalkan varken ölmemeli")
	equal(Util.g(world, "state"), World.STATE.PLAY)
	equal(Util.g(world, "has_shield"), false, "kalkan tek kullanımlık olmalı")
	ok(world.player.vy < -14, "kalkan oyuncuyu güçlüce yukarı fırlatmalı: " + Util.s(world.player.vy))

	# 2. düşüş (kalkansız) → normal ölüm ve kısa ağır çekim sayacı
	world.player.y = world.cam_y + 900
	world.update()
	equal(died[0], 1)
	equal(Util.g(world, "state"), World.STATE.DEAD)
	ok(world.death_slow_timer > 0, "ölümde kısa ağır çekim sayacı başlamalı")


# Hız Kapısı (Portal) oyuncuyu eş halkaya hızını koruyarak ışınlar ve bekleme süresi koyar
static func t64():
	var hits = [0]
	var world = World.new({ "portal": func(): hits[0] += 1 })
	world.input = Util.merged([no_input])
	world.start(false)

	var pair = {
		"n": 45,
		"y": world.player.y,
		"a": { "x": world.player.x, "y": world.player.y, "r": 15 },
		"b": { "x": 320, "y": world.player.y - 62, "r": 15 },
		"phase": 0,
	}
	world.tower.portals.append(pair)
	world.player.vx = 6
	world.update()

	equal(hits[0], 1, "portal geçişi tetiklenmeli")
	equal(Util.g(world.player, "x"), 320, "oyuncu çıkış halkasına taşınmalı")
	ok(world.player.vx > 4.5, "yatay hız korunmalı: " + Util.s(world.player.vx))
	ok(world.player.vy < -8, "çıkışta yukarı ivme olmalı: " + Util.s(world.player.vy))
	ok(world.portal_cooldown > 10, "hemen geri ışınlanmamak için bekleme süresi olmalı")

	# Bekleme süresi dolmadan ikinci geçiş olmamalı
	world.update()
	equal(hits[0], 1)


# 50. kat Zirve Kemeri kutlaması bir kez tetiklenir ve 10+ combo'da Fever aurası açılır
static func t65():
	var milestones = []
	var world = World.new({ "milestone": func(m): milestones.append(m) })
	world.input = Util.merged([no_input])
	world.start(false)

	# Fever başlangıçta kapalı, 10+ combo'da açık olmalı
	equal(Util.g(world, "fever"), false)
	world.combo.land(10)
	equal(Util.g(world, "fever"), true, "10+ kat combo'da Fever aktif olmalı")

	# 50. kata çıkınca Zirve Kemeri olayı yalnızca 1 kez yayınlanmalı
	world.handle_landing({ "n": 50, "x": 100, "y": 0, "w": 120 }, 0.5)
	world.handle_landing({ "n": 51, "x": 100, "y": 0, "w": 120 }, 0.5)
	equal(milestones, [50])


# Buz Mıknatısı yakındaki coin ve altınları oyuncuya çekip toplar
static func t66():
	var magnet_hits = [0]
	var world = World.new({ "magnet": func(): magnet_hits[0] += 1 })
	world.input = Util.merged([no_input])
	world.start(false)

	# Kule rastgele kurulur: kendi altınları sayıma karışmasın
	for f in world.tower.floors:
		f.pickup = null
	world.tower.arcs = []
	# Oyuncunun üstüne mıknatıs, 80px sağına bir altın yerleştir
	world.tower.magnets.append({ "n": 20, "x": world.player.x, "y": world.player.y, "r": 11.5, "collected": false, "phase": 0 })
	world.tower.add_bonus_gold(world.player.x + 80, world.player.y)

	for i in range(20):
		world.update()
	equal(magnet_hits[0], 1, "mıknatıs toplanmalı")
	ok(world.magnet_timer > 400, "mıknatıs 8 saniye (~480 kare) aktif kalmalı")
	equal(Util.g(world, "golds_collected"), 1, "mıknatıs 80px uzaktaki altını çekip toplamalı")


# Buz Şahini 75. katta doğar, geçerken altın yağmuru bırakır
static func t67():
	var falcon_events = []
	var world = World.new({ "falcon": func(n): falcon_events.append(n) })
	world.input = Util.merged([no_input])
	world.start(false)

	world.handle_landing({ "n": 75, "x": 100, "y": 0, "w": 120 }, 0.5)
	equal(falcon_events, [75])
	ok(world.falcon, "75. katta Buz Şahini doğmalı")

	# Şahin kuleyi boydan boya geçerken altın bırakmalı
	for i in range(120):
		if not (world.falcon):
			break
		world.update()
	ok(world.tower.bonus_drops.size() >= 3, "şahin altın yağmuru bırakmalı: " + Util.s(world.tower.bonus_drops.size()))
	equal(Util.g(world, "falcon"), null, "ekrandan çıkınca şahin temizlenmeli")


# Tırmanıcı Rütbesi toplam kata göre yükselir ve rütbe ödülü yalnızca bir kez ödenir
static func t68():
	equal(Util.g(Economy.rank_for_floors(0), "id"), "cirak")
	equal(Util.g(Economy.rank_for_floors(99), "id"), "cirak")
	equal(Util.g(Economy.next_rank_for_floors(99), "id"), "kasif")
	equal(Util.g(Economy.rank_for_floors(100), "id"), "kasif")
	equal(Util.g(Economy.rank_for_floors(350), "id"), "avci")
	equal(Util.g(Economy.rank_for_floors(800), "id"), "usta")
	equal(Util.g(Economy.rank_for_floors(1800), "id"), "efsane")
	equal(Economy.next_rank_for_floors(1800), null)

	Store.reset_all()
	var fin1 = Store.finalize_run({
		"run_id": "rank-test-1",
		"floor": 105,
		"score": 1200,
		"combo": 5,
		"jumps": 100,
		"crystals": 105,
	})
	equal(Util.g(fin1, "rank_crystals"), 75, "Kaşif rütbesi (+75 kristal) ödenmeli")
	equal(Util.g(Store.current_rank(), "id"), "kasif")

	# İkinci turda aynı rütbe tekrar ödenmemeli
	var fin2 = Store.finalize_run({
		"run_id": "rank-test-2",
		"floor": 10,
		"score": 100,
		"combo": 2,
		"jumps": 10,
		"crystals": 10,
	})
	equal(Util.g(fin2, "rank_crystals"), 0, "aynı rütbe ödülü ikinci kez verilmemeli")


# sarsıntı ve parlama ayarı olmayan eski kayıt, ikisi de açık olarak yüklenir ve kapatılabilir
static func t69():
	var old_path = Store.path
	Store.path = ""
	Store.load_text(JSON.stringify({ "settings": { "sound": false, "music": true, "haptics": true } }))
	equal(Store.settings().sound, false, "eski ayar korunmalı")
	equal(Store.settings().shake, true)
	equal(Store.settings().flash, true)
	Store.set_setting("shake", false)
	equal(Store.settings().shake, false)
	Store.load_text("")
	Store.path = old_path


# buz patlaması yalnız yüksek combo kademesinde çıkar, süresi dolunca kaybolur
static func t70():
	var w = World.new()
	w.start(false, { "mode": "daily", "date": "2026-12-25" })
	var fl = w.tower.floors[1]
	w.player.jump_from = fl.n - 9
	w.handle_landing(fl, 0.5)
	equal(w.frost_nova.floor_ == null, true, "9 katlık combo patlatmamalı")
	w.player.jump_from = fl.n - 4
	w.handle_landing(fl, 0.5)
	equal(w.frost_nova.floor_ == fl, true, "13 katlık combo patlatmalı")
	for i in Fx.FrostNova.FRAMES * Fx.FrostNova.TICKS:
		w.frost_nova.update()
	equal(w.frost_nova.floor_ == null, true, "süre dolunca bitmeli")
	w.frost_nova.spawn(100, fl)
	fl.broken = true
	w.frost_nova.update()
	equal(w.frost_nova.floor_ == null, true, "kat kırılınca kaybolmalı")


# kırılan kat parçalanır, dalış inişi toz çıkarır, rekor bir kez konfeti patlatır; hepsi kendiliğinden biter
static func t71():
	var count = func(w, kind): return w.bursts.items.filter(func(b): return b.kind == kind).size()
	var w = World.new()
	w.start(false, { "mode": "daily", "date": "2026-12-25", "record_floor": 3 })
	w.input = Util.merged([no_input])
	var fl = w.tower.floors[1]
	fl.kind = "cracked"
	fl.cracking = true
	fl.crack_timer = 1
	fl.w = 120.0
	w.update()
	equal(fl.broken, true)
	equal(count.call(w, "shatter"), 3, "120 birimlik kat 3 parça olmalı")

	w.handle_landing({ "n": 4, "x": 100, "y": 0, "w": 120 }, 0.5)
	w.handle_landing({ "n": 5, "x": 100, "y": 0, "w": 120 }, 0.5)
	equal(count.call(w, "confetti"), 1, "rekor konfetisi bir kez çıkmalı")

	var on = { "x": 50.0, "y": 0.0, "w": 100.0, "broken": false }
	w.bursts.spawn("dust", 80, 0, on)
	on.broken = true
	w.bursts.update()
	equal(count.call(w, "dust"), 0, "toz kırılan katla kaybolmalı")
	for i in 120:
		w.bursts.update()
	equal(w.bursts.items.size(), 0, "efektler bitince silinmeli")


# dalıştan iniş toz çıkarır, sıradan iniş çıkarmaz
static func t72():
	for dive in [false, true]:
		var w = World.new()
		w.start(false, { "mode": "daily", "date": "2026-12-25" })
		w.input = Util.merged([no_input])
		w.player.y -= 120
		w.player.py = w.player.y
		w.player.vy = 6.0
		w.player.on_ground = false
		w.player.ground_floor = null
		w.player.diving = dive
		var seen = false
		for i in 60:
			w.update()
			seen = seen or w.bursts.items.any(func(b): return b.kind == "dust")
		equal(w.player.on_ground, true)
		equal(seen, dive)


## Verilen sayıları sırayla döndüren sahte zar
static func dice(values):
	var i = [0]
	return func():
		i[0] += 1
		return values[(i[0] - 1) % values.size()]


static func lantern_run(id, floor_):
	return { "run_id": id, "floor": floor_, "score": 1, "combo": 0, "jumps": 0, "wall_bounces": 0, "crystals": 0, "mode": "classic" }


static func t73():
	Store.load_text("")
	equal(Store.lantern().light, LightLantern.START_LIGHT)
	equal(LightLantern.light_for_run({ "floor": 2 }, 0), 0, "hemen düşen tırmanış ışık vermez")
	equal(LightLantern.light_for_run({ "floor": 10 }, 50), 30)
	equal(LightLantern.light_for_run({ "floor": 500 }, 900), 60, "üst sınır")
	equal(LightLantern.light_for_run({ "floor": 11 }, 10), 46, "rekor ek ışık verir")
	Store.finalize_run(lantern_run("a", 12))
	var after = Store.lantern().light
	equal(after, LightLantern.START_LIGHT + 47)
	Store.finalize_run(lantern_run("a", 12))
	equal(Store.lantern().light, after, "aynı tırmanış iki kez sayılmaz")
	equal(Store.open_lantern(), null, "dolmayan fener açılmaz")
	Store.finalize_run(lantern_run("b", 5))
	equal(Store.lantern().light, after + 25)
	ok(Store.open_lantern(dice([0.99, 0.0])) != null)
	equal(Store.lantern().light, after + 25 - LightLantern.COST, "artan ışık kalır")


static func t74():
	Store.load_text("")
	var before = Store.crystals()
	for i in LightLantern.PITY - 1:
		Store.lantern().light = LightLantern.COST
		var r = Store.open_lantern(dice([0.99, 0.0]))
		equal(r.tier, "common")
		equal(r.crystals, 40)
	equal(Store.crystals(), before + 40 * (LightLantern.PITY - 1))
	Store.lantern().light = LightLantern.COST
	var lucky = Store.open_lantern(dice([0.99, 0.0]))
	equal(lucky.tier, "rare", "en geç 8. fenerde nadir")
	equal(Store.lantern().worn, lucky.cloak)
	equal(Store.lantern().dry, 0)
	# Aynı pelerin tekrar çıkmaz; kademe bitince kristale döner
	for i in 11:
		Store.lantern().light = LightLantern.COST
		Store.open_lantern(dice([0.10, 0.0]))
	var rares = LightLantern.CLOAKS.filter(func(k): return k.tier == "rare").size()
	equal(Store.lantern().cloaks.size(), rares)
	Store.lantern().light = LightLantern.COST
	equal(Store.open_lantern(dice([0.10, 0.0])).crystals, LightLantern.FULL_SET_CRYSTALS.rare)


static func t75():
	Store.load_text('{"stats":{"best_floor":40},"lantern":{"light":-5,"cloaks":["kor"],"worn":"yok"}}')
	equal(Store.lantern().light, 0)
	equal(Store.lantern().worn, null, "sahip olunmayan pelerin giyili kalmaz")
	equal(Store.wear_cloak("nane"), false)
	equal(Store.wear_cloak("kor"), true)
	Store.load_text('{"stats":{"best_floor":40}}')
	equal(Store.stats().best_floor, 40)
	equal(Store.lantern().cloaks, [], "fenersiz eski kayıt sorunsuz açılır")
	equal(LightLantern.CHANCE.common + LightLantern.CHANCE.rare + LightLantern.CHANCE.epic, 100)
	var count = { "common": 0, "rare": 0, "epic": 0 }
	for i in 20000:
		count[LightLantern.roll([], 0).tier] += 1
	for tier in count:
		ok(abs(count[tier] / 200.0 - LightLantern.CHANCE[tier]) < 2.0, "ekranda yazan oran gerçek: " + tier)


static func all():
	return [
		["yatay hız zıplama yüksekliğine dönüşür", t01],
		["hız üst sınırı aşılmaz", t02],
		["duvardan sekme yön değiştirir ve hızı korur", t03],
		["REGRESYON: her karakter yerde hız çubuğunu doldurabilir", t04],
		["zıplama gücü yine ham hıza bağlı — hızlı karakter yükseğe çıkar", t05],
		["oyuncu duvarların dışına çıkamaz", t06],
		["combo 2+ katta başlar, tek katta biter", t07],
		["combo bonusu kat sayısının karesiyle büyür", t08],
		["combo süresi dolunca kapanır", t09],
		["kule sonsuz üretir ama bellek sabit kalır", t10],
		["katlar duvarların içinde kalır", t11],
		["karakter çarpanları fiziğe yansır", t12],
		["sürtünme çarpanı 1'i geçemez", t13],
		["kilitler istatistiğe göre açılır", t14],
		["günlük seri ardışık günlerde artar, gün kaçırılırsa bir basamak düşer (en az 1)", t15],
		["başarımlar yalnızca bir kez verilir", t16],
		["oyun içi başarımlar run verisine bakar", t17],
		["dünya bir oyunu baştan sona sürdürebilir", t18],
		["ekranın altına düşünce ölür ve sonuç raporlanır", t19],
		["duraklatma fiziği dondurur", t20],
		["zıplama toleransı: 6 kare önce basılan zıplama inince çalışır, 7 kare önce basılan çalışmaz", t21],
		["tek basış tek zıplama yapar", t22],
		["landPower iniş hızına göre değişir", t23],
		["Kor'un denge çarpanları güncel", t24],
		["ilerlemeyi sıfırlama gerçek parayla alınanları silmez", t25],
		["kat ve combo kristal hesapları yalnızca en yüksek kademeyi öder", t26],
		["günlük giriş ödülleri seri gününe göre artar, 7. günden sonra 150 kalır", t27],
		["kristal bakiyesi eksiye düşmez ve aynı ödül iki kez verilmez", t28],
		["günlük giriş ödülü aynı gün iki kez verilmez ve seri düşüşünü uygular", t29],
		["dünya ölümde kat ve biten combo kristallerini raporlar", t30],
		["mağazada her sekmede beş ürün, iki fiyat ve yalnızca görünüm vardır", t31],
		["kristal ile satın alma, yetersiz bakiye ve tekrar alım koruması", t32],
		["her türden bir eşya aynı anda takılır ve fizik değişmez", t33],
		["kaldırılan eşyaların kristali bir kez iade edilir, gerçek parayla alınan korunur", t34],
		["aynı anda tek pelerin giyilir: mağaza ve fener pelerini birbirinin yerine geçer", t76],
		["sıfırlama sonrası gerçek parayla alınan kostüm envanterde kalır", t35],
		["yaş grubu sınıflandırması ve gerçek para görünürlük kuralı", t36],
		["yalnızca yaş grubu saklanır, doğum yılı kayıtta bulunmaz", t37],
		["bloklardaki altın ve coinler bir kez toplanır ve kristale eklenir", t38],
		["günlük reklam limitleri yaş grubuna ve mağaza limitine uyar", t39],
		["devam edince geniş güvenli katta başlar, combo sıfırlanır ve ekran 2 saniye kaymaz", t40],
		["devam edilince ilk ölüm ayrı oyun sayılmaz; kapanmada bekleyen sonuç kaybolmaz", t41],
		["sahte reklam ve ödeme geliştirme modu dışında bedava ödül vermez", t42],
		["Başlangıç Paketi tek seferliktir: Altın Kaşif + 1500 kristal verir ve sıfırlamada korunur", t43],
		["eski buzkule.v1 kaydı taşınırken rekor, karakter ve başarımlar kaybolmaz", t44],
		["satın alımları geri yükleme üretimde bedava ürün açmaz, kalıcı hakları tekil korur", t45],
		["kenar toleransı (coyote time): platformdan ayrıldıktan 4 kare sonra zıplayabilir, havada çift zıplayamaz", t46],
		["ardışık katlar makul yatay mesafede üretilir", t47],
		["özel katlar: yaylı buz fırlatır, çatlak buz süre dolunca kırılır, kayar kat oyuncuyu taşır", t48],
		["Buz Dalışı havada hızlı indirir ve iniş sonrası hemen zıplayınca bonus verir", t49],
		["Günün Kulesi aynı tarihte birebir aynı kuleyi üretir ve günlük rekoru saklar", t50],
		["canlı rekor çizgisi geçilince yalnızca bir kez newRecord olayı yayılır", t51],
		["tüm karakterlerin açılış repliği tanımlı ve oyun içinde zamanla kaybolur", t52],
		["Duvar Kıvılcım Zinciri: 2. sekmede hız düşmek yerine artar (Overdrive)", t53],
		["aynı duvara yaslanıp basılı tutunca veya durunca duvar zinciri yükselmez", t54],
		["havada 3'lü altın kavisleri oluşur ve her parça yalnızca bir kez toplanır", t55],
		["günlük 3 mini görev ilerler, tamamlanınca kristali yalnızca bir kez öder", t56],
		["animasyon durumları: yüksek zıplamada takla, inişte kat esnemesi ve şok dalgası çalışır", t57],
		["her 15 katta bir platform tabanı değişir ve ilk taban buz değildir (Kaya ile başlar)", t58],
		["havada ZIPLA ile Buz Atılımı yapılır ve havada altın alınca yenilenir", t59],
		["bloktan yürüyerek düşünce veya aşağı inerken havada yukarı çıkılamaz", t60],
		["Sıcak Fener çığı durdurur ve Dikey Rüzgâr Sütunu oyuncuyu yukarı taşır", t61],
		["bloğun yan kenarından çıkınca havada asılı kalmaz ve yerde dururken kat sürekli çökmez", t62],
		["Buz Kalkanı tek seferliğine düşüşten otomatik kurtarır, ikinci düşüşte ölüm çalışır", t63],
		["Hız Kapısı (Portal) oyuncuyu eş halkaya hızını koruyarak ışınlar ve bekleme süresi koyar", t64],
		["50. kat Zirve Kemeri kutlaması bir kez tetiklenir ve 10+ combo'da Fever aurası açılır", t65],
		["Buz Mıknatısı yakındaki coin ve altınları oyuncuya çekip toplar", t66],
		["Buz Şahini 75. katta doğar, geçerken altın yağmuru bırakır", t67],
		["Tırmanıcı Rütbesi toplam kata göre yükselir ve rütbe ödülü yalnızca bir kez ödenir", t68],
		["sarsıntı ve parlama ayarı olmayan eski kayıt, ikisi de açık olarak yüklenir ve kapatılabilir", t69],
		["buz patlaması yalnız yüksek combo kademesinde çıkar, süresi dolunca kaybolur", t70],
		["kırılan kat parçalanır, rekor bir kez konfeti patlatır, efektler kendiliğinden biter", t71],
		["dalıştan iniş toz çıkarır, sıradan iniş çıkarmaz", t72],
		["ışık feneri oynadıkça dolar, tırmanış bir kez sayılır, artan ışık silinmez", t73],
		["fener en geç 8. açılışta nadir verir, sahip olunan pelerin tekrar çıkmaz", t74],
		["fener kaydı eski ve bozuk kayıtlarda güvenli, yazan oranlar gerçek", t75],
		["fener 10. kata kadar sönmez, sonra söner, kristalle dolar ve hep 0-1 arasında kalır", t96],
		["biyom 50 katta bir değişir, her biyomun kat kuralı üretime yansır", t99],
		["ışık patlatma yerde ve dalışta çalışır, bedelini alır, ışık yetmezse çalışmaz", t81],
		["avcı fener azalınca gelir, yakalarsa düşürür, ışık dolunca yanar", t82],
		["üst üste üç meşale kuleyi aydınlatır, atlanan meşale seriyi bozar", t83],
		["biyom sonunda kaçış başlar, kapıda bir kez ödül verir", t84],
		["üç farklı kart dağıtılır, seçilince kuralları işler, seçilmeden oyun ilerlemez", t85],
	]


static func t96():
	var w = World.new({}); w.start(false)
	for i in 300:
		w._burn_light()
	equal(w.light, 1.0, "ilk katlarda ışık azaldı")
	w.max_floor = 30
	for i in 120:
		w._burn_light()
	ok(w.light < 0.9 and w.light > 0.5, "ışık beklenen hızda azalmadı: " + str(w.light))
	for i in 3000:
		w._burn_light()
	equal(w.light, 0.0)
	w.add_light(0.3)
	ok(abs(w.light - 0.3) < 0.001)
	w.add_light(5)
	equal(w.light, 1.0)
	w.theme = Config.THEMES[5]
	for i in 300:
		w._burn_light()
	equal(w.light, 1.0, "Şafak'ta fener sönmemeli")


static func t99():
	for i in 14:
		equal(Config.theme_for(i * 50).id, Config.THEMES[i % 6].id)
		equal(Config.theme_for(i * 50 + 49).id, Config.THEMES[i % 6].id)
	var rng = Tower.mulberry32(5)
	var vines = 0; var hot = 0
	var f = null
	for n in range(1, 300):
		f = Tower.make_floor(n, f, rng)
		var b = Config.theme_for(f.n).id
		equal(f.slick, b == "buz" and f.kind != "spring")
		equal(f.hot, b == "kor" and f.kind == "cracked")
		if b == "orman" and f.kind == "spring": vines += 1
		if f.hot: hot += 1
	ok(vines >= 4 and hot >= 6, "sarmaşık %d kızgın %d" % [vines, hot])


static func _playing(floor_n = 30):
	var w = World.new({}); w.start(false)
	w.input = Util.merged([no_input, {}])
	w.max_floor = floor_n
	w.theme = Config.theme_for(floor_n); w.theme_name = w.theme.name
	w.last_milestone = int(floor_n / 50) * 50
	return w


static func t81():
	var w = _playing()
	w.input.down_edge = true
	w.light = 0.49
	w.update()
	ok(w.player.on_ground, "ışık yetmeden fırladı")
	w.light = 1.0
	w.update()
	ok(w.player.vy < -17 and not w.player.on_ground, "yerden fırlamalı: " + str(w.player.vy))
	ok(w.light < 0.51 and w.light > 0.4, "bedel: " + str(w.light))
	w.input.down_edge = false
	for i in 5: w.update()
	w.light = 1.0
	w.input.down_edge = true
	w.update()
	ok(w.player.diving and w.player.vy > 0 and w.light > 0.9, "havada ilk aşağı dalış olmalı")
	w.update()
	ok(w.player.vy < -17 and not w.player.diving, "dalarken ikinci aşağı patlatmalı")


static func t82():
	var w = _playing()
	w.light = 0.0
	for i in 60:
		w._update_hunter()
	ok(w.hunter != null, "avcı gelmedi")
	var d0 = Vector2(w.hunter.x - w.player.x, w.hunter.y - w.player.y).length()
	w.combo.land(3)
	for i in 600:
		w._update_hunter()
		if w.hunter == null: break
	ok(w.hunter == null and w.player.vy == 9.0 and w.player.knocked > 0 and not w.combo.active, "yakalayınca düşürmeli")
	for i in 100: w._update_hunter()
	ok(w.hunter == null, "dinlenmeden geri geldi")
	for i in 400:
		w.player.y = w.cam_y - 5000
		w._update_hunter()
	ok(w.hunter != null)
	var c = w.pickup_crystals
	w.light = 0.6
	for i in 60: w._update_hunter()
	ok(w.hunter == null and w.pickup_crystals == c + Config.HUNTER.reward, "ışıkta yanmalı, ödül bir kez")


static func t83():
	for skip in [false, true]:
		var w = _playing()
		w.light = 0.3
		for no in ([0, 1, 2] if not skip else [0, 1, 3]):
			var f = w.tower.floors[1]
			f.torch = { "at": 20, "no": no, "lit": false }
			w.player.x = f.x + 20; w.player.y = f.y - 15
			w._light_torches()
			ok(f.torch.lit)
			w._light_torches()
		equal(w.blaze > 0, not skip)
		if not skip:
			for i in Config.BLAZE_FRAMES: w._burn_light()
			equal(w.light, 1.0); equal(w.blaze, 0)


static func t84():
	var w = _playing(43)
	w._track_escape(); ok(not w.escaping)
	w.max_floor = 44; w._track_escape(); ok(w.escaping)
	equal(w.intensity, 1.0)
	var f = { "n": 50, "x": 0, "w": 100, "y": 0 }
	w.handle_landing(f, 0.5)
	w._track_escape()
	ok(not w.escaping and w.storm_push_timer >= Config.ESCAPE_CALM)
	equal(w.pickup_crystals, Config.ESCAPE_REWARD)
	w.handle_landing(f, 0.5)
	equal(w.pickup_crystals, Config.ESCAPE_REWARD)


static func t85():
	for i in 30:
		var d = RunCards.deal()
		equal(d.size(), 3)
		ok(d[0] != d[1] and d[1] != d[2] and d[0] != d[2])
	for card in RunCards.CARDS:
		for k in card.mods: ok(RunCards.BASE.has(k), k)
		var w = World.new({}); w.input = Util.merged([no_input, {}])
		w.start(false, { "cards": [card.id] })
		equal(w.state, World.STATE.CHOOSE)
		w.update(); equal(w.frames, 0)
		ok(not w.choose("yok") and w.choose(card.id))
		equal(w.state, World.STATE.PLAY)
		equal(w.has_shield, card.id == "nefes")
		equal(w.player.mods.jump > 1.0, card.id == "yay")
		w.start(false)
		equal(w.state, World.STATE.PLAY); equal(w.rules, RunCards.BASE); equal(w.player.mods.jump, 1)
