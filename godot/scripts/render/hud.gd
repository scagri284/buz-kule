class_name Hud
extends RefCounted

const FONT = "'Barlow Condensed', 'Arial Narrow', sans-serif"


## Buzlu yarı saydam HUD kartı.
static func hud_card(c: Cv, x, y, w, h, stroke = "rgba(168,229,240,0.20)"):
	c.cached(["hud", w, h, stroke], x, y, _hud_card.bind(0, 0, w, h, stroke))


static func _hud_card(c: Cv, x, y, w, h, stroke):
	c.save()
	var g = c.create_linear_gradient(0, y, 0, y + h)
	g.add_color_stop(0, "rgba(14,32,50,0.72)")
	g.add_color_stop(1, "rgba(6,16,28,0.68)")
	c.fill_style = g
	Renderer.round_rect(c, x, y, w, h, 10)
	c.fill()
	c.stroke_style = stroke
	c.line_width = 1
	c.stroke()
	# Üst kenarda ince buzlu cam parıltısı
	c.fill_style = "rgba(255,255,255,0.10)"
	c.fill_rect(x + 8, y + 1, w - 16, 1)
	c.restore()


## HUD'un işi sadece bilgi göstermek değil, mekaniği öğretmek.
## Hız çubuğu burada kritik: oyuncu "hızlandıkça yükseğe zıplıyorum"
## bağlantısını kurmazsa oyunu anlamıyor. Çubuk o bağlantıyı görünür kılıyor.
static func draw_hud(ctx, world, best, hint = null):
	var c = ctx
	var p = world.player
	var pw = p.power
	var max_speed_glow = pw > 0.92
	var dash_on = p.dash_ready and (p.on_ground or (p.jumped_this_air and p.vy <= Config.DASH_MAX_VY))

	# --- SOL ÜST KART: KAT + HIZ ÇUBUĞU + ATILIM DURUMU ---
	var lx = Config.WALL + 6
	var ly = 10
	var lw = 116
	var lh = 94 if max_speed_glow else 86
	hud_card(c, lx, ly, lw, lh, "rgba(255,196,95,0.48)" if max_speed_glow else "rgba(168,229,240,0.20)")

	c.text_align = "left"
	c.fill_style = "rgba(168,229,240,0.68)"
	c.font = "700 10px " + Util.s(FONT)
	c.fill_text("KAT", lx + 10, ly + 15)
	c.fill_style = "#f2fbff"
	c.font = "700 34px " + Util.s(FONT)
	c.fill_text(Util.s(world.max_floor), lx + 9, ly + 46)

	# Hız çubuğu
	var bx = lx + 10
	var by = ly + 54
	var bw = lw - 20
	var bh = 6

	if hint == "speedbar":
		var pulse = (sin(Util.now() / 260.0) + 1) / 2.0
		c.save()
		c.stroke_style = Cv.rgba(255, 179, 71, 0.4 + pulse * 0.55)
		c.line_width = 2
		Renderer.round_rect(c, bx - 5, by - 5, bw + 10, bh + 10, 7)
		c.stroke()
		c.restore()

	c.fill_style = "rgba(255,255,255,0.12)"
	Renderer.round_rect(c, bx, by, bw, bh, 3)
	c.fill()
	var g = c.create_linear_gradient(bx, 0, bx + bw, 0)
	g.add_color_stop(0, "#7ef2ff")
	g.add_color_stop(0.65, Config.COLOR.ice)
	g.add_color_stop(1, Config.COLOR.gold)
	c.fill_style = g
	var fill_w = max(bw * pw, 4 if pw > 0 else 0)
	if fill_w > 0:
		Renderer.round_rect(c, bx, by, fill_w, bh, 3)
		c.fill()
	if max_speed_glow:
		c.fill_style = Config.COLOR.gold_hot
		c.font = "700 9.5px " + Util.s(FONT)
		c.fill_text("★ MAKSİMUM HIZ", bx, by + 16)

	# Buz Atılımı durum göstergesi (+ aktifse Buz Kalkanı rozeti)
	var dy = by + (27 if max_speed_glow else 18)
	c.save()
	if dash_on:
		c.fill_style = "rgba(126,242,255,0.22)"
		c.begin_path()
		c.arc(bx + 4, dy, 6, 0, PI * 2)
		c.fill()
	c.fill_style = "#7ef2ff" if dash_on else "rgba(111,139,160,0.35)"
	c.begin_path()
	c.arc(bx + 4, dy, 3.2, 0, PI * 2)
	c.fill()
	c.font = "700 10px " + Util.s(FONT)
	c.fill_text("ATILIM HAZIR" if dash_on else "ATILIM", bx + 12, dy + 3.5)
	c.restore()

	var badge_y = ly + lh + 6
	if world.has_shield:
		c.save()
		c.fill_style = "rgba(126,242,255,0.18)"
		Renderer.round_rect(c, lx, badge_y, 92, 19, 9.5)
		c.fill()
		c.stroke_style = "rgba(126,242,255,0.58)"
		c.line_width = 1
		c.stroke()
		c.text_align = "center"
		c.fill_style = "#c8fbff"
		c.font = "700 10.5px " + Util.s(FONT)
		c.fill_text("🛡 KALKAN AKTİF", lx + 46, badge_y + 13)
		c.restore()
		badge_y += 23

	if (Util.either(Util.g(world, "magnet_timer"), 0)) > 0:
		var sec = int(ceil(world.magnet_timer / 60.0))
		c.save()
		c.fill_style = "rgba(185,142,255,0.22)"
		Renderer.round_rect(c, lx, badge_y, 98, 19, 9.5)
		c.fill()
		c.stroke_style = "rgba(212,179,255,0.65)"
		c.line_width = 1
		c.stroke()
		c.text_align = "center"
		c.fill_style = "#f2ddff"
		c.font = "700 10.5px " + Util.s(FONT)
		c.fill_text("🧲 MIKNATIS · " + Util.s(sec) + " SN", lx + 49, badge_y + 13)
		c.restore()

	# --- SAĞ ÜST KART: SKOR + REKOR + TOPLANAN ALTIN ---
	var has_gold = (Util.either(Util.g(world, "pickup_crystals"), 0)) > 0
	var rw = 108
	var rx = Config.W - Config.WALL - 6 - rw
	var ry = 10
	var rh = 84 if has_gold else 66
	hud_card(c, rx, ry, rw, rh, "rgba(255,209,102,0.30)" if has_gold else "rgba(168,229,240,0.20)")

	c.text_align = "right"
	c.fill_style = "rgba(168,229,240,0.68)"
	c.font = "700 10px " + Util.s(FONT)
	c.fill_text("SKOR", rx + rw - 10, ry + 15)
	c.fill_style = Config.COLOR.ice
	c.font = "700 26px " + Util.s(FONT)
	c.fill_text(Util.s(int(floor(world.score))), rx + rw - 10, ry + 41)
	c.fill_style = "rgba(155,186,208,0.82)"
	c.font = "600 11px " + Util.s(FONT)
	c.fill_text("REKOR " + Util.s(best), rx + rw - 10, ry + 57)

	if has_gold:
		var chip_w = rw - 16
		var chip_x = rx + 8
		var chip_y = ry + 63
		c.fill_style = "rgba(255,196,80,0.14)"
		Renderer.round_rect(c, chip_x, chip_y, chip_w, 15, 7)
		c.fill()
		c.text_align = "center"
		c.fill_style = Config.COLOR.gold_hot
		c.font = "700 11px " + Util.s(FONT)
		c.fill_text("+" + Util.s(world.pickup_crystals) + " ALTIN", chip_x + chip_w / 2.0, chip_y + 11.5)

	# --- ÜST ORTA: BÖLGE ROZETİ (DURAKLAT DÜĞMESİNİN ALTINDA) ---
	var region_label = "GÜNÜN · " + Util.upper(world.theme_name) if world.mode == "daily" else Util.upper(world.theme_name)
	c.font = "700 10.5px " + Util.s(FONT)
	var rtw = c.measure_text(region_label).width
	var rpw = max(54, rtw + 18)
	var rpx = Config.W / 2.0 - rpw / 2.0
	var rpy = 54
	c.fill_style = "rgba(255,179,71,0.16)" if world.mode == "daily" else "rgba(10,24,40,0.68)"
	Renderer.round_rect(c, rpx, rpy, rpw, 18, 9)
	c.fill()
	c.stroke_style = "rgba(255,209,102,0.45)" if world.mode == "daily" else "rgba(168,229,240,0.22)"
	c.line_width = 1
	c.stroke()
	c.text_align = "center"
	c.fill_style = Config.COLOR.gold_hot if world.mode == "daily" else Config.COLOR.ice
	c.fill_text(region_label, Config.W / 2.0, rpy + 12.5)

	# --- AKTİF COMBO ROZETİ ---
	var status_y = 82
	if world.combo.active:
		var col = world.combo.color
		var cw = 122
		var cx = Config.W / 2.0 - cw / 2.0
		var cy = 78
		hud_card(c, cx, cy, cw, 40, col)

		c.text_align = "center"
		c.fill_style = col
		c.font = "700 22px " + Util.s(FONT)
		c.fill_text(Util.s(world.combo.floors) + " KAT", Config.W / 2.0, cy + 23)

		var bar_x = cx + 10
		var bar_w = cw - 20
		c.fill_style = "rgba(255,255,255,0.12)"
		Renderer.round_rect(c, bar_x, cy + 29, bar_w, 4.5, 2.5)
		c.fill()
		c.fill_style = col
		Renderer.round_rect(c, bar_x, cy + 29, max(4, bar_w * (world.combo.timer / float(Config.COMBO_WINDOW))), 4.5, 2.5)
		c.fill()
		status_y = 124

	# --- SÜRELİ DURUM ROZETİ (GÜVENLİ BAŞLANGIÇ / FENER SICAKLIĞI) ---
	if (Util.either(Util.g(world, "continue_freeze_frames"), 0)) > 0 or (Util.either(Util.g(world, "storm_push_timer"), 0)) > 0:
		var is_freeze = (Util.either(Util.g(world, "continue_freeze_frames"), 0)) > 0
		var sec = int(ceil((world.continue_freeze_frames if is_freeze else world.storm_push_timer) / 60.0))
		var text = "GÜVENLİ BAŞLANGIÇ · " + Util.s(sec) + " SN" if is_freeze else "🔥 FENER SICAKLIĞI · " + Util.s(sec) + " SN"
		c.font = "700 11.5px " + Util.s(FONT)
		var sw = max(132, c.measure_text(text).width + 22)
		var sx = Config.W / 2.0 - sw / 2.0
		c.fill_style = "rgba(255,217,138,0.18)" if is_freeze else "rgba(255,159,28,0.20)"
		Renderer.round_rect(c, sx, status_y, sw, 22, 11)
		c.fill()
		c.stroke_style = "rgba(255,217,138,0.52)" if is_freeze else "rgba(255,179,71,0.58)"
		c.line_width = 1
		c.stroke()
		c.text_align = "center"
		c.fill_style = "#ffe5a8"
		c.fill_text(text, Config.W / 2.0, status_y + 14.5)
