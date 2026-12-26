class_name DarkScreens
extends RefCounted

## Yeni görünümdeki ekranlar: yenilgi, fener açılışı ve pelerinler.
## Hepsi tıklanabilir bölgelerin listesini döndürür.
const W = Config.W
const H = Config.H
const GOLD = "#ffd79a"
const SOFT = "#cfe0f8"
const OPEN_SECONDS = 1.1  # fener sallanır, sonra açılır


static func text(c, s, x, y, size, color, weight = 600, align = "center"):
	c.font = DarkScene.font(weight, size)
	c.text_align = align
	c.text_baseline = "alphabetic"
	c.fill_style = color
	c.fill_text(s, x, y)


static func panel(c, x, y, w, h, r, color):
	c.fill_style = color
	c.begin_path()
	c.round_rect(x, y, w, h, r)
	c.fill()


## Menü ve mağazadaki altın düğmenin zemini.
static func gold_panel(k, h):
	panel(k, 40, 5, 320, h, 16, "#5a2c10")
	panel(k, 40, 0, 320, h, 16, DarkScene.vgrad(k, 0, h, [[0, "#ffd27a"], [0.5, "#f4a63a"], [1, "#d97a22"]]))
	k.stroke_style = "rgba(255,240,205,.75)"
	k.line_width = 1.4
	k.begin_path()
	k.round_rect(43.5, 3.5, 313, h - 7, 13)
	k.stroke()


static func big_button(c, regions, y, label, action, hint = ""):
	var press = 2.0 * (0.5 + 0.5 * sin(Util.now() * 0.004))
	c.cached(["dk_big", label, hint], 0, y - press, func(k):
		panel(k, 40, 6, 320, 76, 26, "#8a4310")
		panel(k, 40, 0, 320, 76, 26, "#ffb02e")
		panel(k, 49, 5, 302, 28, 17, "rgba(255,255,255,.26)")
		text(k, label, W / 2.0, 43 if hint else 50, 34, "#3a1a06", 700)
		if hint:
			text(k, hint, W / 2.0, 63, 14, "#6b3a10", 700))
	regions.append({ "x": 40, "y": y - 4, "w": 320, "h": 90, "action": action })


static func small_button(c, regions, x, y, w, label, action):
	panel(c, x, y, w, 44, 15, "rgba(130,180,245,.20)")
	text(c, label, x + w / 2.0, y + 28, 17, "#ffffff", 600)
	regions.append({ "x": x, "y": y, "w": w, "h": 44, "action": action })


static func link(c, regions, x, y, label, action):
	text(c, label, x, y, 18, SOFT, 600)
	regions.append({ "x": x - 55, "y": y - 29, "w": 110, "h": 46, "action": action })


static func lamp(c, x, y, s, lit = 1.0):
	DarkScene.glow(c, x, y, 32 * s, DarkScene.AMBER, 0.9 * lit)
	c.cached(["dk_lamp", s, lit > 0.05], x, y, func(k):
		k.scale(s, s)
		k.stroke_style = "#0c1836"
		k.line_width = 2
		k.begin_path()
		k.arc(0, -13, 4, PI, 0)
		k.stroke()
		k.fill_style = "#ffc56a" if lit > 0.05 else "#5a6a92"
		k.fill_rect(-6, -7, 12, 14)
		DarkScene.poly(k, [-3, 5, 0, -5, 3, 5], "#fffbe8" if lit > 0.05 else "#7486b0")
		DarkScene.poly(k, [-9, -7, -5, -12, 5, -12, 9, -7], "#0c1836")
		k.fill_style = "#0c1836"
		k.fill_rect(-8, 7, 16, 3.4)
		k.fill_rect(-7, -7, 1.8, 14)
		k.fill_rect(5.2, -7, 1.8, 14))


static func crystals(c, amount):
	DarkScene.poly(c, [W - 28, 24, W - 23, 32, W - 28, 41, W - 33, 32], "#ffc56a")
	text(c, Util.s(amount), W - 40, 39, 19, "#ffffff", 700, "right")


# ---------- yenilgi ----------
## Tek büyük karar: tekrar. Her yenilgide neyin kazanıldığı görünür.
static func draw_dead(c, o):
	var regions = []
	var world = o.world
	var n = world.max_floor
	var best = Util.either(world.record_floor, 0)  # bu tırmanış başlamadan önceki rekor
	var record = n > best and n > 0
	var m = W / 2.0
	var age = o.age  # ekran açılalı geçen saniye
	c.fill_style = "rgba(5,12,32,.82)"
	c.fill_rect(0, 0, W, H)
	DarkScene.glow(c, m, 120, 210, Color(1, 0.62, 0.3), 0.42 if record else 0.24, 0.7)
	crystals(c, o.crystals)
	if world.mode == "daily":
		text(c, "GÜNÜN KULESİ", 24, 39, 16, GOLD, 700, "left")

	text(c, Util.s(n), m, 146, 104, "#ffffff", 700)
	var line = "REKORUN " + Util.s(best)
	if record:
		line = "YENİ REKOR!" if best > 0 else "İLK TIRMANIŞ!"
	elif best == n and n > 0:
		line = "REKORUNA EŞİT"
	elif best - n <= max(3, int(best * 0.2)) and n > 0:
		line = "REKORUNA " + Util.s(best - n) + " KAT KALMIŞTI"
	text(c, line, m, 184, 25, GOLD, 700)

	# Rekora ne kadar yaklaşıldığını ölçekli gösteren çizgi
	if best > 0:
		var top = float(max(best, n))
		var reach = 280.0 * n / top * (1 - pow(1 - clampf(age / 0.5, 0, 1), 3))
		var flag = 60 + 280.0 * best / top
		panel(c, 60, 208, 280, 4, 2, "rgba(255,255,255,.18)")
		if reach > 4:
			panel(c, 60, 208, reach, 4, 2, "#8fd8ff")
		c.fill_style = "#ffc24a"
		c.fill_rect(flag - 1, 194, 2, 22)
		DarkScene.poly(c, [flag, 194, flag + 13, 199, flag, 204], "#ffc24a")
		c.fill_style = "#ffffff"
		c.begin_path()
		c.arc(60 + reach, 210, 6.5, 0, TAU)
		c.fill()
	var facts = ["SKOR " + Util.s(int(floor(world.score)))]
	if world.combo.best > 1:
		facts.append("COMBO ×" + Util.s(world.combo.best))
	if o.earned > 0:
		facts.append("+" + Util.s(o.earned) + " KRİSTAL")
	text(c, "    ".join(facts), m, 247, 17, SOFT)
	if Util.size(o.unlocks):
		text(c, "AÇILDI: " + ", ".join(o.unlocks.slice(0, 2)), m, 272, 15, "#9dffc4", 700)

	_lantern_card(c, regions, o, age)
	if o.can_restart:
		big_button(c, regions, 412, "TEKRAR TIRMAN", "play")
		var offers = []
		if o.can_continue:
			offers.append(["DEVAM ET · REKLAM", "ad-continue"])
		if o.can_double:
			offers.append(["+" + Util.s(o.double_amount) + " KRİSTAL · REKLAM", "ad-double"])
		for i in offers.size():
			small_button(c, regions, 40 + i * 164 if offers.size() == 2 else 122, 516, 156, offers[i][0], offers[i][1])
		link(c, regions, 86, 602, "Menü", "menu")
		link(c, regions, m, 602, "Pelerinler", "cloaks")
		link(c, regions, W - 86, 602, "Paylaş", "share")
		var note = Util.either(o.feedback, o.share_state)
		if Util.g(note, "text"):
			text(c, note.text, m, 652, 15, "#9dffc4" if note.ok else "#ff9c9c", 700)
	return regions


static func _lantern_card(c, regions, o, age):
	var before = o.light.from
	var after = before + o.light.gain
	var ready = after >= LightLantern.COST
	var y = 292.0
	var k = clampf((age - 0.25) / 0.7, 0, 1)  # çubuk gözle görülür dolar
	var now = lerpf(before, after, 1 - pow(1 - k, 2))
	panel(c, 30, y, 340, 100, 20, "rgba(255,186,90,.24)" if ready else "rgba(120,170,235,.17)")
	var pulse = 0.5 + 0.5 * sin(Util.now() * 0.006) if ready else 0.0
	lamp(c, 72, y + 56, 2.1, clampf(now / LightLantern.COST, 0.12, 1) + pulse * 0.4)
	text(c, "Fenerin doldu!" if ready else "Işık fenerin doluyor", 112, y + 33, 21, "#ffffff", 700, "left")
	panel(c, 112, y + 46, 238, 11, 5.5, "rgba(255,255,255,.16)")
	var fill = 238.0 * minf(now / LightLantern.COST, 1)
	if fill > 11:
		panel(c, 112, y + 46, fill, 11, 5.5, "#ffb648")
		DarkScene.glow(c, 112 + fill, y + 51, 22, DarkScene.FLAME, 0.9)
	var left = LightLantern.COST - after
	var note = "+" + Util.s(o.light.gain) + " ışık. " + Util.s(left) + " ışık kaldı."
	if ready:
		note = "Dokun, içindekini gör"
	elif o.light.gain == 0:
		note = Util.s(LightLantern.MIN_FLOOR) + ". kattan sonra ışık toplarsın"
	text(c, note, 112, y + 81, 16, GOLD if ready else SOFT, 700 if ready else 600, "left")
	if ready and o.can_restart:
		regions.append({ "x": 30, "y": y, "w": 340, "h": 100, "action": "lantern-open" })


# ---------- fener açılışı ----------
static func draw_reward(c, o):
	var regions = []
	var m = W / 2.0
	var reward = o.reward
	var tier = LightLantern.TIERS[reward.tier]
	var age = o.age
	c.fill_style = "rgba(5,12,32,.90)"
	c.fill_rect(0, 0, W, H)
	if age < OPEN_SECONDS:
		var k = age / OPEN_SECONDS
		DarkScene.glow(c, m, 320, 90 + 190 * k * k, DarkScene.AMBER, 0.35 + 0.6 * k)
		lamp(c, m + sin(age * 46) * 5 * k, 320, 4.4)
		regions.append({ "x": 0, "y": 0, "w": W, "h": H, "action": "lantern-skip" })
		return regions
	var a = age - OPEN_SECONDS
	var pop = 1 + 0.35 * exp(-a * 7) * cos(a * 16)
	for i in 14:
		var q = i * TAU / 14 + age * 0.12
		var p = [m, 270, m + cos(q - 0.09) * 420, 270 + sin(q - 0.09) * 420, m + cos(q + 0.09) * 420, 270 + sin(q + 0.09) * 420]
		DarkScene.poly(c, p, Color(1, 0.8, 0.45, 0.07))
	var hue = Cv.col(tier.color)
	DarkScene.glow(c, m, 270, 230, hue.lerp(DarkScene.AMBER, 0.4), 0.7)
	for i in 26:  # fenerden saçılan kıvılcımlar
		var q = i * 2.4
		var d = (70 + fposmod(i * 0.618, 1.0) * 170) * (1 - exp(-a * 2.6))
		DarkScene.glow(c, m + cos(q) * d, 270 + sin(q) * d + a * a * 22, 9, DarkScene.FLAME, max(0, 1 - a * 0.6))
	text(c, "FENER AÇILDI", m, 96, 34, "#ffffff", 700)
	var cloak = LightLantern.get_cloak(reward.cloak)
	if cloak:
		o.scene.portrait(c, m, 350, 3.5 * pop, cloak)
	else:
		for v in [[-34, 18, 2.6], [34, 18, 2.6], [0, 0, 4.2]]:
			c.save()
			c.translate(m + v[0] * pop, 276 + v[1])
			c.scale(v[2] * pop, v[2] * pop)
			DarkScene.poly(c, [0, -14, 8, -2, 0, 14, -8, -2], "#ffd79a")
			DarkScene.poly(c, [0, -14, 8, -2, 0, 14], "#f0a24e")
			c.restore()
	panel(c, m - 58, 396, 116, 28, 14, tier.color)
	text(c, tier.label, m, 416, 17, "#ffffff", 700)
	text(c, cloak.name if cloak else "+" + Util.s(reward.crystals) + " kristal", m, 460, 34, GOLD, 700)
	if cloak:
		text(c, "Giydin. Pelerinlerden değiştirebilirsin.", m, 486, 16, SOFT)
	if a > 0.35:
		big_button(c, regions, 508, "TEKRAR TIRMAN", "play")
		link(c, regions, m - 70, 632, "Kapat", "lantern-close")
		link(c, regions, m + 70, 632, "Pelerinler", "cloaks")
	odds(c, 662)
	return regions


static func odds(c, y):
	var q = LightLantern.CHANCE
	text(c, "Sık %" + Util.s(q.common) + "  ·  Nadir %" + Util.s(q.rare) + "  ·  Çok nadir %" + Util.s(q.epic), W / 2.0, y, 15, SOFT)
	text(c, "En geç " + Util.s(LightLantern.PITY) + ". fenerde nadir ya da üstü", W / 2.0, y + 19, 14, "#a9bfe0")


# ---------- pelerinler ----------
static func draw_cloaks(c, o):
	var regions = []
	var owned = o.owned
	c.fill_style = "rgba(5,12,32,.90)"
	c.fill_rect(0, 0, W, H)
	text(c, "PELERİNLER", W / 2.0, 54, 32, "#ffffff", 700)
	text(c, Util.s(owned.size()) + " / " + Util.s(LightLantern.CLOAKS.size()) + " bulundu", W / 2.0, 77, 17, GOLD)
	var list = [{ "id": null, "name": "Kendi rengi", "color": o.own_color, "tier": null }] + LightLantern.CLOAKS
	for i in list.size():
		var k = list[i]
		var x = 26 + (i % 3) * 118
		var y = 94 + floori(i / 3.0) * 124
		var have = k.id == null or k.id in owned
		var worn = k.id == o.worn
		panel(c, x, y, 112, 116, 16, "rgba(255,186,90,.30)" if worn else "rgba(120,170,235,.17)")
		if have:
			o.scene.portrait(c, x + 56, y + 80, 1.45, k)
		else:
			o.scene.portrait(c, x + 56, y + 80, 1.45, null)
		text(c, "GİYİLİ" if worn else (k.name if have else LightLantern.TIERS[k.tier].label), x + 56, y + 105, 15, GOLD if worn else ("#ffffff" if have else "#9fb4d6"), 700 if worn else 600)
		if have and not worn:
			regions.append({ "x": x, "y": y, "w": 112, "h": 116, "action": "cloak:" + Util.s(Util.either(k.id, "")) })
	odds(c, 612)
	if o.from_menu:
		small_button(c, regions, 40, 643, 156, "KARAKTER", "characters")
		small_button(c, regions, 204, 643, 156, "GERİ", "cloaks-back")
	else:
		small_button(c, regions, 122, 643, 156, "GERİ", "cloaks-back")
	return regions


# ---------- başlangıç kartları ----------
## Tırmanıştan önce üç karttan biri seçilir. at: klavyeyle seçili olan.
static func draw_cards(c, o):
	var regions = []
	c.fill_style = "rgba(4,9,24,.80)"
	c.fill_rect(0, 0, W, H)
	text(c, "KARTINI SEÇ", W / 2.0, 118, 34, GOLD, 700)
	text(c, "Bu tırmanış boyunca geçerli", W / 2.0, 144, 16, SOFT)
	for i in o.cards.size():
		var card = RunCards.get_card(o.cards[i])
		var k = clampf(o.age * 5.0 - i * 0.45, 0.0, 1.0)
		k = 1.0 - pow(1.0 - k, 3.0)
		var y = 176 + i * 132 + (1.0 - k) * 40.0
		var on = i == o.at and not o.touch
		var tint = Color(card.color)
		c.save()
		c.global_alpha = k
		if on:
			DarkScene.glow(c, W / 2.0, y + 59, 230, tint, 0.35, 0.42)
		panel(c, 32, y, 336, 118, 18, "#12203f")
		c.stroke_style = tint if on else Color(tint, 0.35)
		c.line_width = 2.4 if on else 1.4
		c.begin_path()
		c.round_rect(32, y, 336, 118, 18)
		c.stroke()
		DarkScene.glow(c, 80, y + 59, 44, tint, 0.55)
		_card_icon(c, card.id, 80, y + 59, tint)
		text(c, card.name, 130, y + 38, 25, "#ffffff", 700, "left")
		text(c, "+", 131, y + 66, 19, "#9be08a", 700, "left")
		text(c, card.good, 146, y + 66, 17, "#e9f6e4", 600, "left")
		text(c, "−", 131, y + 92, 19, "#ff8a70", 700, "left")
		text(c, card.bad, 146, y + 92, 17, "#f0c4b8", 600, "left")
		c.restore()
		regions.append({ "x": 32, "y": 176 + i * 132, "w": 336, "h": 118, "action": "card:" + card.id })
	if not o.touch:
		text(c, "← →  ve  BOŞLUK  ya da tıkla", W / 2.0, 606, 15, SOFT)
	return regions


static func _card_icon(c, id, x, y, tint):
	c.save()
	c.translate(x, y)
	c.stroke_style = tint.lightened(0.35)
	c.fill_style = tint.lightened(0.35)
	c.line_width = 3
	match id:
		"fitil":
			lamp(c, 0, 0, 1.6)
		"yay":
			for i in 3:
				c.begin_path()
				c.move_to(-12, 14 - i * 12)
				c.line_to(0, 3 - i * 12)
				c.line_to(12, 14 - i * 12)
				c.stroke()
		"kivilcim":
			for i in 8:
				var d = Vector2.from_angle(i * TAU / 8)
				c.begin_path()
				c.move_to(d.x * 7, d.y * 7)
				c.line_to(d.x * (20 if i % 2 == 0 else 14), d.y * (20 if i % 2 == 0 else 14))
				c.stroke()
		"miknatis":
			for i in 4:
				var d = Vector2.from_angle(i * TAU / 4 + PI / 4)
				DarkScene.poly(c, [d.x * 20, d.y * 20 - 5, d.x * 20 + 3, d.y * 20, d.x * 20, d.y * 20 + 5, d.x * 20 - 3, d.y * 20], "#ffe0a0")
			c.begin_path()
			c.arc(0, 0, 8, 0, TAU)
			c.stroke()
		"nefes":
			DarkScene.poly(c, [0, -20, 16, -12, 14, 6, 0, 20, -14, 6, -16, -12], "#eaf5ee")
			DarkScene.poly(c, [0, -13, 10, -7, 9, 4, 0, 13, -9, 4, -10, -7], "#4f7473")
		"altin":
			for v in [[-9, 6], [9, 6], [0, -8]]:
				DarkScene.poly(c, [v[0], v[1] - 13, v[0] + 7, v[1], v[0], v[1] + 13, v[0] - 7, v[1]], "#ffd260")
				DarkScene.poly(c, [v[0], v[1] - 13, v[0] + 2, v[1] - 2, v[0] - 7, v[1]], "#fff3c8")
	c.restore()
