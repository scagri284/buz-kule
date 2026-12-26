class_name Screens
extends RefCounted

const FONT = "'Barlow Condensed', 'Arial Narrow', sans-serif"
const DISPLAY = "'Bungee', Impact, sans-serif"


## Ekranlar canvas'a çizilir ama tıklanabilir bölgeler döndürür.
## main.js bu bölgeleri mantıksal koordinatta test eder — böylece
## arayüz de oyunun geri kalanıyla aynı ölçekleme mantığında kalır,
## ayrı bir DOM katmanı hizalama derdi çıkarmaz.
## Derin arktik gradyan perde + üstten yumuşak buz ışığı.
static func veil(c: Cv, alpha = 0.86):
	c.cached(["veil", alpha], 0, 0, _veil.bind(alpha))


static func _veil(c: Cv, alpha):
	var g = c.create_linear_gradient(0, 0, 0, Config.H)
	g.add_color_stop(0, Cv.rgba(6, 16, 28, min(0.96, alpha)))
	g.add_color_stop(0.5, Cv.rgba(8, 20, 34, min(0.96, alpha * 0.96)))
	g.add_color_stop(1, Cv.rgba(3, 9, 17, min(0.98, alpha + 0.06)))
	c.fill_style = g
	c.fill_rect(0, 0, Config.W, Config.H)

	# Üst ortada yumuşak arktik spot parlaması
	var spot = c.create_radial_gradient(Config.W / 2.0, 110, 12, Config.W / 2.0, 110, 230)
	spot.add_color_stop(0, "rgba(110,210,242,0.12)")
	spot.add_color_stop(1, "rgba(0,0,0,0)")
	c.fill_style = spot
	c.fill_rect(0, 0, Config.W, 360)


## Buzlu cam kart bileşeni (gölge + üst parlama + kenar çizgisi).
static func glass_card(c: Cv, x, y, w, h, o = {}):
	c.cached(["card", w, h, o], x, y, _glass_card.bind(0, 0, w, h, o))


static func _glass_card(c: Cv, x, y, w, h, o):
	var radius = o.get("radius", 14)
	var highlight = o.get("highlight", false)
	var border = o.get("border", null)
	var fill_top = o.get("fill_top", null)
	var fill_bot = o.get("fill_bot", null)
	c.save()
	# Yumuşak kart düşüm gölgesi
	c.fill_style = "rgba(0,0,0,0.34)"
	Renderer.round_rect(c, x, y + 4, w, h, radius)
	c.fill()

	var g = c.create_linear_gradient(0, y, 0, y + h)
	if fill_top and fill_bot:
		g.add_color_stop(0, fill_top)
		g.add_color_stop(1, fill_bot)
	elif highlight:
		g.add_color_stop(0, "rgba(255,190,85,0.18)")
		g.add_color_stop(1, "rgba(28,36,48,0.74)")
	else:
		g.add_color_stop(0, "rgba(24,48,72,0.62)")
		g.add_color_stop(1, "rgba(9,20,34,0.78)")
	c.fill_style = g
	Renderer.round_rect(c, x, y, w, h, radius)
	c.fill()

	c.stroke_style = Util.either(border, "rgba(255,196,95,0.62)" if highlight else "rgba(168,229,240,0.20)")
	c.line_width = 1.6 if highlight else 1.1
	c.stroke()

	# Üst kenarda ince cam yansıması
	c.fill_style = "rgba(255,235,180,0.24)" if highlight else "rgba(255,255,255,0.11)"
	c.fill_rect(x + radius, y + 1, max(0, w - radius * 2), 1.2)
	c.restore()


## 3D hissiyatlı dokunmatik düğme.
## primary: parlak altın ana eylem düğmesi (OYNA / TEKRAR OYNA / DEVAM ET)
## accent: vurgulu buz/altın cam düğme
## danger: kırmızı tehlike/sıfırlama düğmesi
static func button(c: Cv, regions, o = {}):
	var look = o.duplicate()
	for k in ["x", "y", "action"]:
		look.erase(k)
	c.cached(look, o.x, o.y, _button.bind(look))
	regions.append({ "x": o.x, "y": o.y, "w": o.w, "h": o.h, "action": o.action })


static func _button(c: Cv, o):
	var x = 0
	var y = 0
	var w = o.get("w")
	var h = o.get("h")
	var label = o.get("label")
	var primary = o.get("primary", false)
	var accent = o.get("accent", false)
	var danger = o.get("danger", false)
	var small = o.get("small", false)
	var badge = o.get("badge", null)
	var r = 13 if h >= 44 else 10
	c.save()

	# Alt derinlik gölgesi
	c.fill_style = "rgba(120,56,0,0.52)" if primary else "rgba(0,0,0,0.36)"
	Renderer.round_rect(c, x, y + 3, w, h, r)
	c.fill()

	# Gövde gradyanı
	var g = c.create_linear_gradient(0, y, 0, y + h)
	if primary:
		g.add_color_stop(0, "#ffe08a")
		g.add_color_stop(0.45, "#ffb840")
		g.add_color_stop(1, "#e58a14")
	elif danger:
		g.add_color_stop(0, "rgba(255,105,110,0.32)")
		g.add_color_stop(1, "rgba(165,30,42,0.44)")
	elif accent:
		g.add_color_stop(0, "rgba(255,192,86,0.26)")
		g.add_color_stop(1, "rgba(130,76,18,0.28)")
	else:
		g.add_color_stop(0, "rgba(32,64,92,0.64)")
		g.add_color_stop(1, "rgba(14,30,48,0.80)")
	c.fill_style = g
	Renderer.round_rect(c, x, y, w, h, r)
	c.fill()

	# Üst iç parlama çizgisi
	c.fill_style = "rgba(255,255,255,0.45)" if primary else ("rgba(255,228,165,0.26)" if accent else "rgba(255,255,255,0.14)")
	c.fill_rect(x + r, y + 1.2, max(0, w - r * 2), 1.4)

	# Dış çerçeve
	c.stroke_style = "#fff0be" if primary else ("rgba(255,105,110,0.75)" if danger else ("rgba(255,196,95,0.65)" if accent else "rgba(168,229,240,0.32)"))
	c.line_width = 1.6 if primary else 1.3
	Renderer.round_rect(c, x, y, w, h, r)
	c.stroke()

	# Yazı
	var font_size = 15 if primary else (11 if small else 13)
	c.font = Util.s(font_size) + "px " + Util.s(DISPLAY)
	c.text_align = "center"
	c.text_baseline = "middle"
	if primary:
		c.fill_style = "rgba(255,245,215,0.5)"
		c.fill_text(label, x + w / 2.0, y + h / 2.0 + 2)
		c.fill_style = "#1b0e02"
		c.fill_text(label, x + w / 2.0, y + h / 2.0 + 0.5)
	else:
		c.fill_style = "rgba(0,0,0,0.45)"
		c.fill_text(label, x + w / 2.0, y + h / 2.0 + 2)
		c.fill_style = "#ff989c" if danger else (Config.COLOR.gold_hot if accent else "#dff6ff")
		c.fill_text(label, x + w / 2.0, y + h / 2.0 + 0.5)

	# İsteğe bağlı sağ üst bildirim rozeti (örn. açık görev sayısı)
	if badge:
		var bx = x + w - 8
		var by = y + 4
		c.fill_style = "#ff5a5f"
		c.begin_path()
		c.arc(bx, by, 8.5, 0, PI * 2)
		c.fill()
		c.stroke_style = "#081422"
		c.line_width = 1.5
		c.stroke()
		c.fill_style = "#ffffff"
		c.font = "700 10px " + Util.s(FONT)
		c.fill_text(Util.s(badge), bx, by + 0.5)

	c.restore()


## Modern açma/kapama anahtarı satırı.
static func toggle(c: Cv, regions, o = {}):
	var x = o.get("x")
	var y = o.get("y")
	var w = o.get("w")
	var label = o.get("label")
	var on = o.get("on")
	var action = o.get("action")
	var h = 42
	glass_card(c, x, y, w, h, { "radius": 11, "highlight": on })

	c.save()
	c.fill_style = "#f2fbff" if on else Config.COLOR.text
	c.font = "700 15px " + Util.s(FONT)
	c.text_align = "left"
	c.text_baseline = "middle"
	c.fill_text(label, x + 14, y + h / 2.0 + 0.5)

	var sw = 46
	var sh = 22
	var sx = x + w - sw - 12
	var sy = y + h / 2.0 - sh / 2.0
	c.fill_style = "#ffb347" if on else "rgba(255,255,255,0.14)"
	Renderer.round_rect(c, sx, sy, sw, sh, sh / 2.0)
	c.fill()
	c.stroke_style = "rgba(255,236,180,0.65)" if on else "rgba(255,255,255,0.14)"
	c.line_width = 1
	c.stroke()

	var kx = sx + sw - 11 if on else sx + 11
	c.fill_style = "rgba(0,0,0,0.28)"
	c.begin_path()
	c.arc(kx, sy + sh / 2.0 + 1, 7.5, 0, PI * 2)
	c.fill()
	c.fill_style = "#fffaf0" if on else "#98aebf"
	c.begin_path()
	c.arc(kx, sy + sh / 2.0, 7.5, 0, PI * 2)
	c.fill()
	c.restore()

	regions.append({ "x": x, "y": y, "w": w, "h": h, "action": action })


static func blink():
	return 0.45 + (sin(Util.now() / 320.0) + 1) / 2.0 * 0.55


## Buz Kristali simgesi (elmas şekli, küçük ekranlarda net okunur).
static func draw_crystal_icon(c: Cv, x, y, r = 7):
	c.cached(["crystal", r], x, y, _crystal_icon.bind(r))


static func _crystal_icon(c: Cv, r):
	c.save()

	# Hafif dış ışıltı
	c.fill_style = "rgba(126,242,255,0.22)"
	c.begin_path()
	c.arc(0, 0, r * 1.25, 0, PI * 2)
	c.fill()

	c.begin_path()
	c.move_to(0, -r)
	c.line_to(r * 0.72, 0)
	c.line_to(0, r)
	c.line_to(-r * 0.72, 0)
	c.close_path()
	c.fill_style = "#4ec1da"
	c.fill()

	# Üst sol parlak yüzey
	c.begin_path()
	c.move_to(0, -r)
	c.line_to(r * 0.72, 0)
	c.line_to(0, -r * 0.08)
	c.line_to(-r * 0.72, 0)
	c.close_path()
	c.fill_style = "#dcf8ff"
	c.fill()

	c.stroke_style = "rgba(255,255,255,0.68)"
	c.line_width = 1
	c.begin_path()
	c.move_to(0, -r)
	c.line_to(r * 0.72, 0)
	c.line_to(0, r)
	c.line_to(-r * 0.72, 0)
	c.close_path()
	c.stroke()
	c.restore()


## Menü, mağaza ve ölüm ekranlarında ortak kullanılan kristal bakiye rozeti.
static func draw_crystal_badge(c: Cv, x, y, amount, align = "right"):
	var text = Util.s(max(0, int(floor(Util.either(amount, 0)))))
	c.save()
	c.font = "700 16px " + Util.s(FONT)
	var tw = c.measure_text(text).width
	var h = 30
	var w = max(76, tw + 38)
	var bx = x - w if align == "right" else (x - w / 2.0 if align == "center" else x)

	var g = c.create_linear_gradient(0, y, 0, y + h)
	g.add_color_stop(0, "rgba(22,52,78,0.88)")
	g.add_color_stop(1, "rgba(9,22,36,0.92)")
	c.fill_style = g
	Renderer.round_rect(c, bx, y, w, h, 15)
	c.fill()
	c.stroke_style = "rgba(115,220,245,0.58)"
	c.line_width = 1.4
	c.stroke()

	c.fill_style = "rgba(255,255,255,0.16)"
	c.fill_rect(bx + 14, y + 1.2, w - 28, 1)

	draw_crystal_icon(c, bx + 16, y + h / 2.0, 7)

	c.fill_style = "#e6fbff"
	c.text_align = "right"
	c.text_baseline = "middle"
	c.fill_text(text, bx + w - 12, y + h / 2.0 + 0.5)
	c.restore()


## Ekran başlığı: üst ince vurgu çizgisi ve keskin tipografi.
static func draw_screen_header(c: Cv, title, y = 42, align = "center", x = Config.W / 2.0):
	c.save()
	c.text_align = align
	c.font = "22px " + Util.s(DISPLAY)
	c.fill_style = "rgba(0,0,0,0.45)"
	c.fill_text(title, x, y + 2)
	var g = c.create_linear_gradient(0, y - 20, 0, y + 4)
	g.add_color_stop(0, "#f2fdff")
	g.add_color_stop(1, "#8edef0")
	c.fill_style = g
	c.fill_text(title, x, y)
	c.restore()


# ================= DURAKLAT =================
static func draw_pause(c: Cv, o = {}):
	var world = o.get("world")
	var regions = []
	veil(c, 0.8)

	var cw = 304
	var ch = 314
	var cx = Config.W / 2.0 - cw / 2.0
	var cy = Config.H * 0.24
	glass_card(c, cx, cy, cw, ch, { "radius": 18 })

	draw_screen_header(c, "DURAKLATILDI", cy + 44)

	# 2 kompakt durum kutusu (KAT ve SKOR)
	var chip_w = 124
	var chip_y = cy + 64
	var chips = [
		["KAT", Util.s(world.max_floor)],
		["SKOR", Util.s(int(floor(world.score)))],
	]
	for i in chips.size():
		var lbl = chips[i][0]
		var val = chips[i][1]
		var px = cx + 22 + i * (chip_w + 12)
		c.fill_style = "rgba(4,12,22,0.56)"
		Renderer.round_rect(c, px, chip_y, chip_w, 50, 10)
		c.fill()
		c.stroke_style = "rgba(168,229,240,0.16)"
		c.line_width = 1
		c.stroke()
		c.text_align = "center"
		c.fill_style = Config.COLOR.dim
		c.font = "700 10px " + Util.s(FONT)
		c.fill_text(lbl, px + chip_w / 2.0, chip_y + 17)
		c.fill_style = "#f2fbff" if i == 0 else Config.COLOR.ice
		c.font = "700 22px " + Util.s(FONT)
		c.fill_text(val, px + chip_w / 2.0, chip_y + 40)

	var bw = 228
	var bx = Config.W / 2.0 - bw / 2.0
	button(c, regions, { "x": bx, "y": cy + 132, "w": bw, "h": 48, "label": "▶  DEVAM ET", "action": "resume", "primary": true })
	button(c, regions, { "x": bx, "y": cy + 190, "w": bw, "h": 42, "label": "YENİDEN BAŞLA", "action": "play" })
	button(c, regions, { "x": bx, "y": cy + 242, "w": bw, "h": 42, "label": "ANA MENÜ", "action": "menu" })

	return regions


# ================= ÖLÜM =================
static func draw_dead(c: Cv, o = {}):
	var world = o.get("world")
	var stats = o.get("stats")
	var last_run = o.get("last_run")
	var is_touch = o.get("is_touch")
	var can_restart = o.get("can_restart")
	var share_state = o.get("share_state")
	var unlocks = o.get("unlocks")
	var crystals = o.get("crystals", 0)
	var run_crystals = o.get("run_crystals", null)
	var earned_shown = o.get("earned_shown", 0)
	var can_continue = o.get("can_continue", false)
	var can_double = o.get("can_double", false)
	var double_amount = o.get("double_amount", 0)
	var ad_feedback = o.get("ad_feedback", null)
	var regions = []
	veil(c, 0.88)

	# Sağ üstte güncel Buz Kristali bakiyesi (sayarak artar)
	draw_crystal_badge(c, Config.W - 20, 18, crystals, "right")

	# Başlık
	c.save()
	c.text_align = "center"
	c.font = "28px " + Util.s(DISPLAY)
	c.fill_style = "rgba(0,0,0,0.55)"
	c.fill_text("DÜŞTÜN", Config.W / 2.0, 82)
	c.fill_style = "#ff6b70"
	c.fill_text("DÜŞTÜN", Config.W / 2.0, 80)
	c.restore()

	if world.mode == "daily" and world.daily_date:
		c.text_align = "center"
		c.fill_style = Config.COLOR.gold_hot
		c.font = "700 12px " + Util.s(FONT)
		c.fill_text("★ GÜNÜN KULESİ · " + Util.s(world.daily_date), Config.W / 2.0, 100)

	# Ana Özet Kartı (Büyük kat numarası + 3 alt metrik)
	var card_x = 24
	var card_y = 110
	var card_w = Config.W - 48
	var card_h = 142
	var is_new_record = (world.mode == "daily" and Util.g(last_run, "new_daily_record")) or Util.g(last_run, "new_floor_record")
	glass_card(c, card_x, card_y, card_w, card_h, { "radius": 16, "highlight": Util.truthy(is_new_record) })

	c.text_align = "center"
	c.fill_style = Config.COLOR.gold_hot if is_new_record else Config.COLOR.dim
	c.font = "700 11px " + Util.s(FONT)
	c.fill_text(("★ GÜNÜN REKORU!" if world.mode == "daily" else "★ YENİ REKOR!") if is_new_record else "ULAŞTIĞIN KAT", Config.W / 2.0, card_y + 20)

	c.fill_style = "#f4fcff"
	c.font = "700 50px " + Util.s(FONT)
	c.fill_text(Util.s(world.max_floor), Config.W / 2.0, card_y + 66)

	# Üç cam alt istatistik kutusu
	var cols = [
		["SKOR", Util.s(int(floor(world.score)))],
		["EN İYİ COMBO", Util.s(world.combo.best)],
		["REKOR", Util.s(max(stats.best_floor, world.max_floor)) + ". KAT"],
	]
	var sub_w = (card_w - 36) / 3.0
	for i in cols.size():
		var label = cols[i][0]
		var val = cols[i][1]
		var sx = card_x + 12 + i * (sub_w + 6)
		var sy = card_y + 80
		c.fill_style = "rgba(4,12,22,0.52)"
		Renderer.round_rect(c, sx, sy, sub_w, 50, 9)
		c.fill()
		c.stroke_style = "rgba(168,229,240,0.14)"
		c.line_width = 1
		c.stroke()

		c.fill_style = Config.COLOR.dim
		c.font = "700 10px " + Util.s(FONT)
		c.fill_text(label, sx + sub_w / 2.0, sy + 17)
		c.fill_style = Config.COLOR.gold_hot if i == 2 and is_new_record else Config.COLOR.ice
		c.font = "700 17px " + Util.s(FONT)
		c.fill_text(val, sx + sub_w / 2.0, sy + 39)

	# Bu oyunda kazanılan Buz Kristali kartı
	var box_x = 24
	var box_y = 264
	var box_w = Config.W - 48
	var box_h = 56
	var total_earned = Util.nn(Util.g(run_crystals, "total"), 0)
	glass_card(c, box_x, box_y, box_w, box_h, {
		"radius": 13,
		"border": "rgba(115,220,245,0.48)" if total_earned > 0 else "rgba(168,229,240,0.18)",
	})

	var shown = earned_shown if total_earned > 0 else 0
	draw_crystal_icon(c, box_x + 28, box_y + 28, 10)

	c.text_align = "left"
	c.fill_style = Config.COLOR.gold_hot if total_earned > 0 else Config.COLOR.dim
	c.font = "700 20px " + Util.s(FONT)
	var title_suffix = " (2X)" if Util.g(run_crystals, "doubled") else ""
	c.fill_text("+" + Util.s(shown) + " BUZ KRİSTALİ" + Util.s(title_suffix), box_x + 48, box_y + 25)

	c.fill_style = Config.COLOR.ice
	c.font = "600 12px " + Util.s(FONT)
	var parts = []
	if Util.g(run_crystals, "floor") > 0:
		parts.append(Util.s(run_crystals.floor) + " kat")
	if Util.g(run_crystals, "pickup") > 0:
		parts.append(Util.s(run_crystals.pickup) + " altın/coin")
	if Util.g(run_crystals, "combo") > 0:
		parts.append(Util.s(run_crystals.combo) + " combo")
	var detail = "  +  ".join(parts) if parts.size() else "Kat çıkarak, coin toplayarak ve combo ile kristal kazan"
	c.fill_text(detail, box_x + 48, box_y + 44)

	# Bu oyunda açılan karakter/başarım bildirimi veya motive edici akıllı özet satırı
	var ux = 24
	var uy = 330
	var uw = Config.W - 48
	if Util.size(unlocks):
		c.fill_style = "rgba(126,245,181,0.12)"
		Renderer.round_rect(c, ux, uy, uw, 26, 9)
		c.fill()
		c.stroke_style = "rgba(126,245,181,0.42)"
		c.line_width = 1
		c.stroke()
		c.text_align = "center"
		c.fill_style = "#8ef7bf"
		c.font = "700 12.5px " + Util.s(FONT)
		c.fill_text("★ AÇILDI:  " + Util.s("  ·  ".join(unlocks.slice(0, 2))), Config.W / 2.0, uy + 17)
	else:
		# Akıllı tek satırlık özet (rekora yakınlık, yüksek combo veya taktik ipucu)
		var best_prev = Util.either(Util.g(stats, "best_floor"), 0)
		var gap_to_best = best_prev - world.max_floor
		var smart_tip = ""
		if is_new_record:
			smart_tip = "Müthiş tırmanış — yeni kişisel rekorunu kırdın!"
		elif best_prev > 0 and gap_to_best > 0 and gap_to_best <= 12:
			smart_tip = "Rekoruna sadece " + Util.s(gap_to_best) + " kat kaldı — bir sonraki turda geçersin!"
		elif world.combo.best >= 10:
			smart_tip = "Harika akış! Bu turda " + Util.s(world.combo.best) + " katlık combo yaptın."
		elif world.max_floor >= 50:
			smart_tip = Util.s(world.max_floor) + ". kata çıktın — 50'lik Zirve Kemeri'ni geride bıraktın!"
		else:
			smart_tip = "İpucu: Önce yatay hızlanıp zıplarsan tek seferde 3-4 kat çıkarsın."
		c.fill_style = "rgba(168,229,240,0.08)"
		Renderer.round_rect(c, ux, uy, uw, 26, 9)
		c.fill()
		c.stroke_style = "rgba(168,229,240,0.22)"
		c.line_width = 1
		c.stroke()
		c.text_align = "center"
		c.fill_style = Config.COLOR.ice
		c.font = "600 12px " + Util.s(FONT)
		c.fill_text(smart_tip, Config.W / 2.0, uy + 17)

	if can_restart:
		# İsteğe bağlı ödüllü reklam teklifleri: geri sayım veya baskı yok
		var offer_y = 368
		var bw = 244
		var bx = Config.W / 2.0 - bw / 2.0

		if can_continue and can_double:
			var ow = 148
			button(c, regions, {
				"x": Config.W / 2.0 - ow - 5,
				"y": offer_y,
				"w": ow,
				"h": 40,
				"label": "DEVAM (REKLAM)",
				"action": "ad-continue",
				"small": true,
			})
			button(c, regions, {
				"x": Config.W / 2.0 + 5,
				"y": offer_y,
				"w": ow,
				"h": 40,
				"label": "2X (+" + Util.s(double_amount) + ")",
				"action": "ad-double",
				"small": true,
			})
		elif can_continue:
			button(c, regions, {
				"x": bx,
				"y": offer_y,
				"w": bw,
				"h": 40,
				"label": "DEVAM ET (REKLAM)",
				"action": "ad-continue",
				"small": true,
			})
		elif can_double:
			button(c, regions, {
				"x": bx,
				"y": offer_y,
				"w": bw,
				"h": 40,
				"label": "2X KRİSTAL (+" + Util.s(double_amount) + ")",
				"action": "ad-double",
				"small": true,
			})

		# TEKRAR OYNA her zaman belirgin, sabit ve kolayca erişilebilir
		var play_y = 422
		button(c, regions, {
			"x": bx,
			"y": play_y,
			"w": bw,
			"h": 50,
			"label": "▶  TEKRAR OYNA",
			"action": "play",
			"primary": true,
		})

		var half_w = (bw - 10) / 2.0
		button(c, regions, {
			"x": bx,
			"y": play_y + 58,
			"w": half_w,
			"h": 40,
			"label": "PAYLAŞ",
			"action": "share",
			"small": true,
		})
		button(c, regions, {
			"x": bx + half_w + 10,
			"y": play_y + 58,
			"w": half_w,
			"h": 40,
			"label": "MENÜ",
			"action": "menu",
			"small": true,
		})

		var feedback = Util.either(ad_feedback, share_state)
		if Util.g(feedback, "text"):
			c.text_align = "center"
			c.fill_style = Config.COLOR.ice if feedback.ok else Config.COLOR.danger
			c.font = "700 13px " + Util.s(FONT)
			c.fill_text(feedback.text, Config.W / 2.0, play_y + 120)

		c.global_alpha = blink()
		c.fill_style = Config.COLOR.gold_hot
		c.font = "11px " + Util.s(DISPLAY)
		c.text_align = "center"
		c.fill_text("TEKRAR İÇİN DOKUN" if is_touch else "TEKRAR İÇİN BOŞLUK", Config.W / 2.0, Config.H - 24)
		c.global_alpha = 1

	return regions


# ================= KARAKTER SEÇİMİ =================
## Karakterin hız ve zıplama hissini görselleştiren mini stat çubuğu.
static func draw_mini_bar(c: Cv, x, y, w, label, ratio, col):
	c.save()
	c.text_align = "left"
	c.fill_style = Config.COLOR.dim
	c.font = "700 9.5px " + Util.s(FONT)
	c.fill_text(label, x, y + 6)

	var bx = x + 36
	var bw = w - 36
	c.fill_style = "rgba(255,255,255,0.10)"
	Renderer.round_rect(c, bx, y, bw, 5.5, 3)
	c.fill()
	c.fill_style = col
	Renderer.round_rect(c, bx, y, max(8, bw * min(1, max(0.2, ratio))), 5.5, 3)
	c.fill()
	c.restore()


static func draw_characters(c: Cv, o = {}):
	var stats = o.get("stats")
	var selected_id = o.get("selected_id")
	var regions = []
	veil(c, 0.92)

	draw_screen_header(c, "KARAKTER", 54)
	c.text_align = "center"
	c.fill_style = Config.COLOR.dim
	c.font = "600 12.5px " + Util.s(FONT)
	c.fill_text("Her karakterin hız ve zıplama hissi farklı · Oynayarak açılır", Config.W / 2.0, 74)

	var row_h = 98
	var x = 22
	var w = Config.W - 44
	var y = 92

	for ch in Characters.CHARACTERS:
		var open = Characters.is_unlocked(ch, stats)
		var selected = ch.id == selected_id
		var card_h = row_h - 10

		glass_card(c, x, y, w, card_h, { "radius": 14, "highlight": selected })

		# Sol önizleme yuvası
		c.fill_style = "rgba(4,12,22,0.62)"
		Renderer.round_rect(c, x + 10, y + 10, 62, card_h - 20, 10)
		c.fill()
		Renderer.draw_character_preview(c, x + 41, y + card_h / 2.0 + 4, ch.look, 1.15, not open)

		var tx = x + 84
		c.text_align = "left"
		if open:
			c.fill_style = Config.COLOR.gold_hot if selected else "#f2fbff"
			c.font = "700 18px " + Util.s(FONT)
			c.fill_text(ch.name, tx, y + 24)

			# Etiket rozeti
			var tag_x = tx + c.measure_text(ch.name).width + 10
			c.font = "700 10px " + Util.s(FONT)
			var tw = c.measure_text(Util.upper(ch.tag)).width + 10
			c.fill_style = "rgba(255,179,71,0.22)" if selected else "rgba(168,229,240,0.14)"
			Renderer.round_rect(c, tag_x, y + 11, tw, 16, 5)
			c.fill()
			c.fill_style = Config.COLOR.gold_hot if selected else Config.COLOR.ice
			c.fill_text(Util.upper(ch.tag), tag_x + 5, y + 22.5)

			if selected:
				c.text_align = "right"
				c.fill_style = Config.COLOR.gold_hot
				c.font = "700 11px " + Util.s(FONT)
				c.fill_text("✓ SEÇİLİ", x + w - 12, y + 23)
				c.text_align = "left"

			c.fill_style = "rgba(182,206,222,0.82)"
			c.font = "600 11.5px " + Util.s(FONT)
			wrap_text(c, ch.desc, tx, y + 42, w - 98, 13, 2)

			# Hız ve Zıplama görsel stat çubukları
			var spd = ((Util.either(Util.g(ch.mods, "max_speed"), 1)) - 0.78) / 0.45
			var jmp = ((Util.either(Util.g(ch.mods, "jump"), 1)) - 0.8) / 0.42
			var half_bar = (w - 104) / 2.0
			draw_mini_bar(c, tx, y + card_h - 17, half_bar, "HIZ", spd, Config.COLOR.ice)
			draw_mini_bar(c, tx + half_bar + 10, y + card_h - 17, half_bar, "ZIPLA", jmp, Config.COLOR.gold)

			regions.append({ "x": x, "y": y, "w": w, "h": card_h, "action": "pick:" + Util.s(ch.id) })
		else:
			c.fill_style = "rgba(130,158,178,0.85)"
			c.font = "700 18px " + Util.s(FONT)
			c.fill_text("🔒 Kilitli", tx, y + 34)
			c.fill_style = Config.COLOR.gold
			c.font = "700 13px " + Util.s(FONT)
			c.fill_text(Characters.unlock_label(ch), tx, y + 56)

		y += row_h

	button(c, regions, { "x": Config.W / 2.0 - 100, "y": Config.H - 56, "w": 200, "h": 42, "label": "GERİ", "action": "menu", "accent": true })
	return regions


# ================= ÖDÜLLER: GÜNLÜK GÖREVLER + BAŞARIMLAR =================
static func draw_achievements(c: Cv, o = {}):
	var unlocked_ids = o.get("unlocked_ids")
	var stats = o.get("stats")
	var daily_quests = o.get("daily_quests", [])
	var tab = o.get("tab", "quests")
	var crystals = o.get("crystals", 0)
	var regions = []
	veil(c, 0.92)

	draw_screen_header(c, "ÖDÜLLER", 40, "left", 22)
	draw_crystal_badge(c, Config.W - 20, 18, crystals, "right")

	# Üç sekme: görevler, başarımlar ve en iyi skorlar
	var seg_x = 20
	var seg_y = 56
	var seg_w = Config.W - 40
	c.fill_style = "rgba(6,16,28,0.75)"
	Renderer.round_rect(c, seg_x, seg_y, seg_w, 36, 11)
	c.fill()
	c.stroke_style = "rgba(168,229,240,0.18)"
	c.line_width = 1
	c.stroke()

	var tab_w = (seg_w - 14) / 3.0
	button(c, regions, {
		"x": seg_x + 3,
		"y": seg_y + 3,
		"w": tab_w,
		"h": 30,
		"label": "GÖREVLER",
		"action": "rewards-tab:quests",
		"accent": tab == "quests",
		"small": true,
	})
	button(c, regions, {
		"x": seg_x + tab_w + 7,
		"y": seg_y + 3,
		"w": tab_w,
		"h": 30,
		"label": "BAŞARIM " + Util.s(unlocked_ids.size()) + "/" + Util.s(Achievements.ACHIEVEMENTS.size()),
		"action": "rewards-tab:achievements",
		"accent": tab == "achievements",
		"small": true,
	})
	button(c, regions, {
		"x": seg_x + tab_w * 2 + 11,
		"y": seg_y + 3,
		"w": tab_w,
		"h": 30,
		"label": "SKORLAR",
		"action": "scores",
		"small": true,
	})

	if tab == "quests":
		c.text_align = "center"
		c.fill_style = Config.COLOR.dim
		c.font = "600 12.5px " + Util.s(FONT)
		c.fill_text("Her gün 3 yeni görev — tamamladığın an kristal hesabına geçer", Config.W / 2.0, 112)

		var x = 22
		var w = Config.W - 44
		var y = 128
		var card_h = 118

		for q in daily_quests:
			glass_card(c, x, y, w, card_h, {
				"radius": 14,
				"border": "rgba(126,245,181,0.58)" if q.done else "rgba(168,229,240,0.20)",
				"fill_top": "rgba(42,115,82,0.34)" if q.done else null,
				"fill_bot": "rgba(10,34,26,0.72)" if q.done else null,
			})

			c.text_align = "left"
			c.fill_style = "#8ef7bf" if q.done else "#f2fbff"
			c.font = "700 18px " + Util.s(FONT)
			c.fill_text(("✓ " if q.done else "") + Util.s(q.name), x + 14, y + 29)

			# Sağ üstte ödül rozeti
			var reward_label = "ALINDI" if q.done else "+" + Util.s(q.reward) + " KRİSTAL"
			c.font = "700 12px " + Util.s(FONT)
			var rw = c.measure_text(reward_label).width + 16
			c.fill_style = "rgba(126,245,181,0.18)" if q.done else "rgba(255,179,71,0.18)"
			Renderer.round_rect(c, x + w - rw - 12, y + 12, rw, 22, 11)
			c.fill()
			c.text_align = "center"
			c.fill_style = "#8ef7bf" if q.done else Config.COLOR.gold_hot
			c.fill_text(reward_label, x + w - rw / 2.0 - 12, y + 27)

			c.text_align = "left"
			c.fill_style = "rgba(182,206,222,0.82)"
			c.font = "600 13px " + Util.s(FONT)
			c.fill_text(q.desc, x + 14, y + 52)

			# İlerleme çubuğu
			var bar_x = x + 14
			var bar_y = y + 74
			var bar_w = w - 28
			var bar_h = 11
			var pct = min(1, q.value / float(q.target) if q.target > 0 else 0)
			c.fill_style = "rgba(4,12,22,0.68)"
			Renderer.round_rect(c, bar_x, bar_y, bar_w, bar_h, 5.5)
			c.fill()
			if pct > 0:
				var pg = c.create_linear_gradient(bar_x, 0, bar_x + bar_w, 0)
				if q.done:
					pg.add_color_stop(0, "#5ce09e")
					pg.add_color_stop(1, "#a2ffd0")
				else:
					pg.add_color_stop(0, "#7ef2ff")
					pg.add_color_stop(1, Config.COLOR.gold)
				c.fill_style = pg
				Renderer.round_rect(c, bar_x, bar_y, max(11, bar_w * pct), bar_h, 5.5)
				c.fill()

			c.text_align = "right"
			c.fill_style = Config.COLOR.ice
			c.font = "700 12px " + Util.s(FONT)
			c.fill_text(Util.s(q.value) + " / " + Util.s(q.target), x + w - 14, y + 104)

			y += card_h + 14

		button(c, regions, { "x": Config.W / 2.0 - 100, "y": Config.H - 56, "w": 200, "h": 42, "label": "GERİ", "action": "menu", "accent": true })
		return regions

	# BAŞARIMLAR sekmesi
	var x = 22
	var w = Config.W - 44
	var y = 104
	var row_h = 40

	for a in Achievements.ACHIEVEMENTS:
		var got = (a.id in unlocked_ids)

		glass_card(c, x, y, w, row_h - 5, {
			"radius": 9,
			"highlight": got,
			"border": "rgba(255,196,95,0.48)" if got else "rgba(168,229,240,0.12)",
		})

		c.text_align = "left"
		c.fill_style = Config.COLOR.gold_hot if got else "rgba(130,158,178,0.8)"
		c.font = "700 14px " + Util.s(FONT)
		c.fill_text(("★ " if got else "☆ ") + Util.s(a.name), x + 12, y + 16.5)

		c.fill_style = "rgba(225,244,252,0.75)" if got else "rgba(111,139,160,0.62)"
		c.font = "600 11px " + Util.s(FONT)
		c.fill_text(a.desc, x + 12, y + 29.5)

		y += row_h

	c.text_align = "center"
	c.fill_style = Config.COLOR.dim
	c.font = "600 11.5px " + Util.s(FONT)
	c.fill_text("En uzun seri: " + Util.s(Util.nn(Util.g(stats, "best_streak"), 0)) + " gün  ·  " + Util.s(Util.nn(Util.g(stats, "total_wall_bounces"), 0)) + " duvar sekmesi", Config.W / 2.0, Config.H - 68)

	button(c, regions, { "x": Config.W / 2.0 - 100, "y": Config.H - 56, "w": 200, "h": 40, "label": "GERİ", "action": "menu", "accent": true })
	return regions


## Basit sözcük kaydırma — açıklama metinleri kutudan taşmasın.
static func wrap_text(c: Cv, text, x, y, max_w, line_h, max_lines):
	var words = text.split(" ")
	var line = ""
	var lines = 0
	for i in range(words.size()):
		var test = Util.s(line) + " " + Util.s(words[i]) if line else words[i]
		if c.measure_text(test).width > max_w and line:
			c.fill_text(line, x, y + lines * line_h)
			lines += 1
			if lines >= max_lines:
				return
			line = words[i]
		else:
			line = test
	if line and lines < max_lines:
		c.fill_text(line, x, y + lines * line_h)


# ================= AYARLAR =================
static func draw_settings(c: Cv, o = {}):
	var settings = o.get("settings")
	var confirm_wipe = o.get("confirm_wipe", false)
	var notice = o.get("notice", "")
	var show_restore = o.get("show_restore", false)
	var regions = []
	veil(c, 0.9)

	draw_screen_header(c, "AYARLAR", Config.H * 0.16)

	var x = 36
	var w = Config.W - 72
	var y = 132

	# Onay kutusu açıkken arka plandaki düğmeler tıklanamasın
	var target_regions = [] if confirm_wipe else regions

	toggle(c, target_regions, { "x": x, "y": y, "w": w, "label": "Ses efektleri", "on": settings.sound, "action": "toggle:sound" })
	y += 48
	toggle(c, target_regions, { "x": x, "y": y, "w": w, "label": "Müzik", "on": settings.music, "action": "toggle:music" })
	y += 48
	toggle(c, target_regions, { "x": x, "y": y, "w": w, "label": "Titreşim", "on": settings.haptics, "action": "toggle:haptics" })
	y += 48
	toggle(c, target_regions, { "x": x, "y": y, "w": w, "label": "Ekran sarsıntısı", "on": settings.shake, "action": "toggle:shake" })
	y += 48
	toggle(c, target_regions, { "x": x, "y": y, "w": w, "label": "Parlama efektleri", "on": settings.flash, "action": "toggle:flash" })

	if notice and (not confirm_wipe):
		c.text_align = "center"
		c.fill_style = Config.COLOR.gold_hot
		c.font = "700 13px " + Util.s(FONT)
		c.fill_text(notice, Config.W / 2.0, Config.H * 0.56)

	var base_y = Config.H * 0.60
	button(c, target_regions, { "x": Config.W / 2.0 - 110, "y": base_y, "w": 220, "h": 44, "label": "GERİ", "action": "menu", "primary": true })
	var next_y = base_y + 56

	# Satın alımları geri yükle: yalnızca gerçek para görünür (13+) oyuncularda gösterilir
	if show_restore:
		button(c, target_regions, {
			"x": Config.W / 2.0 - 110,
			"y": next_y,
			"w": 220,
			"h": 36,
			"label": "SATIN ALIMLARI GERİ YÜKLE",
			"action": "restore-purchases",
			"small": true,
		})
		next_y += 44

	button(c, target_regions, {
		"x": Config.W / 2.0 - 110,
		"y": next_y,
		"w": 220,
		"h": 36,
		"label": "İLERLEMEYİ SIFIRLA",
		"action": "wipe-ask",
		"danger": true,
		"small": true,
	})

	# Sıfırlama onay penceresi
	if confirm_wipe:
		veil(c, 0.78)
		var bx = 30
		var bw = Config.W - 60
		var bh = 216
		var by = Config.H * 0.33

		glass_card(c, bx, by, bw, bh, { "radius": 16, "border": "rgba(255,105,110,0.68)" })

		c.text_align = "center"
		c.fill_style = "#ff787c"
		c.font = "18px " + Util.s(DISPLAY)
		c.fill_text("EMİN MİSİN?", Config.W / 2.0, by + 40)

		c.fill_style = "#f2fbff"
		c.font = "600 14.5px " + Util.s(FONT)
		c.fill_text("Rekor, skorlar ve başarımlar silinir.", Config.W / 2.0, by + 78)
		c.fill_style = Config.COLOR.ice
		c.font = "600 13px " + Util.s(FONT)
		c.fill_text("Gerçek parayla alınanlar korunur.", Config.W / 2.0, by + 102)

		var half_btn = (bw - 44) / 2.0
		button(c, regions, { "x": bx + 16, "y": by + 144, "w": half_btn, "h": 44, "label": "VAZGEÇ", "action": "wipe-cancel", "small": true })
		button(c, regions, { "x": bx + 28 + half_btn, "y": by + 144, "w": half_btn, "h": 44, "label": "SIFIRLA", "action": "wipe-confirm", "danger": true, "small": true })

	return regions


# ================= SKORLAR =================
static func draw_scores(c: Cv, o = {}):
	var scores = o.get("scores")
	var stats = o.get("stats")
	var regions = []
	veil(c, 0.9)

	draw_screen_header(c, "EN İYİ 10", 66)

	var card_x = 24
	var card_y = 92
	var card_w = Config.W - 48
	var card_h = 382
	glass_card(c, card_x, card_y, card_w, card_h, { "radius": 16 })

	if not scores.size():
		c.text_align = "center"
		c.fill_style = Config.COLOR.dim
		c.font = "600 15px " + Util.s(FONT)
		c.fill_text("Henüz kayıt yok. İlk tırmanışını yap!", Config.W / 2.0, card_y + 180)
	else:
		var _t1 = scores.slice(0, 10)
		for i in _t1.size():
			var s = _t1[i]
			var ry = card_y + 14 + i * 35
			var rh = 30
			if i % 2 == 0:
				c.fill_style = "rgba(255,196,95,0.11)" if i == 0 else "rgba(255,255,255,0.035)"
				Renderer.round_rect(c, card_x + 10, ry, card_w - 20, rh, 7)
				c.fill()

			# Sıra madalyonu (#1 altın, #2 gümüş, #3 bronz)
			var rank_col = "#ffd166" if i == 0 else ("#d4e4f0" if i == 1 else ("#e09f6d" if i == 2 else Config.COLOR.dim))
			c.fill_style = "rgba(255,255,255,0.10)" if i < 3 else "transparent"
			Renderer.round_rect(c, card_x + 16, ry + 4, 28, 22, 6)
			c.fill()

			c.text_align = "center"
			c.fill_style = rank_col
			c.font = "700 13px " + Util.s(FONT)
			c.fill_text("#" + Util.s(i + 1), card_x + 30, ry + 19)

			c.text_align = "left"
			c.fill_style = Config.COLOR.gold_hot if i == 0 else "#e8f6fd"
			c.font = "700 15px " + Util.s(FONT)
			c.fill_text(Util.s(s.floor) + ". kat", card_x + 56, ry + 19.5)

			c.text_align = "right"
			c.fill_style = Config.COLOR.ice
			c.font = "700 15px " + Util.s(FONT)
			c.fill_text(Util.s(int(floor(s.score))), card_x + card_w - 18, ry + 19.5)

	# Alt genel toplam özet şeridi
	var sum_y = card_y + card_h + 14
	glass_card(c, card_x, sum_y, card_w, 44, { "radius": 12 })
	c.text_align = "center"
	c.fill_style = Config.COLOR.ice
	c.font = "700 13px " + Util.s(FONT)
	c.fill_text(Util.s(stats.runs) + " OYUN  ·  " + Util.s(stats.total_floors) + " KAT  ·  " + Util.s(stats.total_jumps) + " ZIPLAMA", Config.W / 2.0, sum_y + 26.5)

	# Tırmanıcı rütbesi ve bir sonrakine kalan yol
	var total = Util.either(Util.g(stats, "total_floors"), 0)
	var rank = Economy.rank_for_floors(total)
	var next_rank = Economy.next_rank_for_floors(total)
	var rank_y = sum_y + 54
	glass_card(c, card_x, rank_y, card_w, 66, { "radius": 12 })
	c.text_align = "left"
	c.fill_style = rank.color
	c.font = "700 16px " + Util.s(FONT)
	c.fill_text("★ " + Util.s(rank.name), card_x + 16, rank_y + 25)
	c.text_align = "right"
	c.fill_style = Config.COLOR.dim
	c.font = "600 13px " + Util.s(FONT)
	c.fill_text(Util.s(next_rank.name) + " için " + Util.s(next_rank.min_floors - total) + " kat  ·  +" + Util.s(next_rank.reward) + " kristal" if next_rank else "En üst rütbe", card_x + card_w - 16, rank_y + 25)
	var bar_w = card_w - 32
	c.fill_style = "rgba(4,12,22,0.62)"
	Renderer.round_rect(c, card_x + 16, rank_y + 40, bar_w, 8, 4)
	c.fill()
	var done = clampf((total - rank.min_floors) / float(max(1, next_rank.min_floors - rank.min_floors)), 0.04, 1.0) if next_rank else 1.0
	c.fill_style = rank.color
	Renderer.round_rect(c, card_x + 16, rank_y + 40, bar_w * done, 8, 4)
	c.fill()

	button(c, regions, { "x": Config.W / 2.0 - 100, "y": Config.H - 50, "w": 200, "h": 40, "label": "GERİ", "action": "achievements", "accent": true })
	return regions

# ================= YAŞ GRUBU (TARAFSIZ DOĞUM YILI) =================
## İlk açılışta doğum yılını tamamen tarafsızca sorar.
## "13 yaşından büyük olmalısın" gibi hiçbir yönlendirme içermez.
static func draw_age_gate(c: Cv, o = {}):
	var input_year = o.get("input_year", "")
	var error = o.get("error", "")
	var regions = []
	veil(c, 0.94)

	draw_screen_header(c, "HOŞ GELDİN", 94)

	c.text_align = "center"
	c.fill_style = Config.COLOR.text
	c.font = "600 16px " + Util.s(FONT)
	c.fill_text("Doğum yılını seç veya yaz", Config.W / 2.0, 126)

	# 4 haneli yıl kutusu
	var box_w = 246
	var box_h = 56
	var box_x = Config.W / 2.0 - box_w / 2.0
	var box_y = 148
	glass_card(c, box_x, box_y, box_w, box_h, {
		"radius": 14,
		"border": Config.COLOR.danger if error else "rgba(168,229,240,0.45)",
	})

	# Rakamları ayrı yuvalarda göster
	var chars = Util.slice(input_year.rpad(4, "_"), 0, 4).split("")
	c.font = "700 30px " + Util.s(FONT)
	c.text_baseline = "middle"
	for i in chars.size():
		var ch = chars[i]
		var sx = box_x + 18 + i * 54
		c.fill_style = "rgba(4,12,22,0.58)"
		Renderer.round_rect(c, sx, box_y + 8, 46, 40, 9)
		c.fill()
		c.fill_style = "rgba(111,139,160,0.42)" if ch == "_" else Config.COLOR.gold_hot
		c.fill_text(ch, sx + 23, box_y + 29)
	c.text_baseline = "alphabetic"

	if error:
		c.fill_style = Config.COLOR.danger
		c.font = "700 13px " + Util.s(FONT)
		c.fill_text(error, Config.W / 2.0, 224)

	# 3x4 dokunmatik rakam takımı
	var keys = [
		["1", "2", "3"],
		["4", "5", "6"],
		["7", "8", "9"],
		["SİL", "0", "←"],
	]
	var kw = 76
	var kh = 46
	var kgap = 10
	var grid_w = kw * 3 + kgap * 2
	var gx0 = Config.W / 2.0 - grid_w / 2.0
	var gy0 = 240

	for r in keys.size():
		var row = keys[r]
		for col in row.size():
			var label = row[col]
			var action = "age-clear" if label == "SİL" else ("age-back" if label == "←" else "age-digit:" + Util.s(label))
			button(c, regions, {
				"x": gx0 + col * (kw + kgap),
				"y": gy0 + r * (kh + kgap),
				"w": kw,
				"h": kh,
				"label": label,
				"action": action,
				"small": label == "SİL",
			})

	# Onay ve tarafsız geçme düğmeleri
	var ready = input_year.length() == 4
	button(c, regions, {
		"x": gx0,
		"y": 476,
		"w": grid_w,
		"h": 48,
		"label": "DEVAM",
		"action": "age-confirm",
		"primary": ready,
		"accent": not ready,
	})

	button(c, regions, {
		"x": gx0,
		"y": 534,
		"w": grid_w,
		"h": 36,
		"label": "BELİRTMEK İSTEMİYORUM",
		"action": "age-skip",
		"small": true,
	})

	# Gizlilik açıklaması (yönlendirme olmadan)
	c.text_align = "center"
	c.fill_style = Config.COLOR.dim
	c.font = "600 12px " + Util.s(FONT)
	c.fill_text("Doğum yılın kaydedilmez ve hiçbir yere gönderilmez.", Config.W / 2.0, 604)

	return regions
