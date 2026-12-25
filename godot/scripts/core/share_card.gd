class_name ShareCard
extends RefCounted

## Paylaşılabilir skor kartı (1080x1920, story oranı).
## Ekran görüntüsünden farklı olarak okunaklı, markalı ve tek bakışta anlaşılır.
const CARD_W = 1080
const CARD_H = 1920


static func grad(ctx, colors, h):
	var g = ctx.create_linear_gradient(0, 0, 0, h)
	g.add_color_stop(0, colors[0])
	g.add_color_stop(0.55, colors[1])
	g.add_color_stop(1, colors[2])
	return g


## @returns {HTMLCanvasElement}
static func draw_card(c: Cv, o = {}):
	var floor_ = o.get("floor")
	var score = o.get("score")
	var combo = o.get("combo")
	var jumps = o.get("jumps")
	var character = o.get("character")
	var theme = o.get("theme")
	var streak = o.get("streak")
	var cosmetics = o.get("cosmetics", null)
	var mode = o.get("mode", "classic")
	var daily_date = o.get("daily_date", null)
	var rank = o.get("rank", null)

	# arka plan
	c.fill_style = grad(c, theme.sky, CARD_H)
	c.fill_rect(0, 0, CARD_W, CARD_H)

	# kule duvarları
	c.fill_style = theme.wall
	c.fill_rect(0, 0, 70, CARD_H)
	c.fill_rect(CARD_W - 70, 0, 70, CARD_H)

	# dekoratif katlar
	var rnd = Tower.mulberry32(floor_ * 7919 + score)
	for i in range(9):
		var w = 260 + rnd.call() * 300
		var x = 90 + rnd.call() * (CARD_W - 180 - w)
		var y = 300 + i * 175
		var g = c.create_linear_gradient(0, y, 0, y + 34)
		g.add_color_stop(0, theme.ice[0])
		g.add_color_stop(0.4, theme.ice[1])
		g.add_color_stop(1, theme.ice[2])
		c.global_alpha = 0.16 + i / 9.0 * 0.2
		c.fill_style = g
		c.fill_rect(x, y, w, 34)
	c.global_alpha = 1

	# başlık
	c.text_align = "center"
	c.fill_style = theme.ice[1]
	c.font = "72px 'Bungee', Impact, sans-serif"
	c.fill_text("BUZ KULE", CARD_W / 2.0, 200)

	# ana rakam
	c.fill_style = "rgba(0,0,0,.45)"
	c.font = "700 340px 'Barlow Condensed', 'Arial Narrow', sans-serif"
	c.fill_text(Util.s(floor_), CARD_W / 2.0 + 6, 760 + 8)
	c.fill_style = "#ffffff"
	c.fill_text(Util.s(floor_), CARD_W / 2.0, 760)

	c.fill_style = "#ffb347"
	c.font = "56px 'Bungee', Impact, sans-serif"
	c.fill_text("KAT", CARD_W / 2.0, 860)

	# üç sütunlu özet
	var stats = [
		["SKOR", Util.s(score)],
		["COMBO", Util.s(combo)],
		["ZIPLAMA", Util.s(jumps)],
	]
	for i in stats.size():
		var label = stats[i][0]
		var val = stats[i][1]
		var x = CARD_W / 2.0 + (i - 1) * 310
		c.fill_style = "rgba(255,255,255,.55)"
		c.font = "600 34px 'Barlow Condensed', 'Arial Narrow', sans-serif"
		c.fill_text(label, x, 1030)
		c.fill_style = theme.ice[0]
		c.font = "700 84px 'Barlow Condensed', 'Arial Narrow', sans-serif"
		c.fill_text(val, x, 1120)

	# karakter kartı
	var box_y = 1250
	c.fill_style = "rgba(255,255,255,.07)"
	round_rect_path(c, CARD_W / 2.0 - 330, box_y, 660, 210, 24)
	c.fill()
	c.stroke_style = "rgba(255,255,255,.14)"
	c.line_width = 3
	c.stroke()

	# Takılı iz varsa karakterin arkasında yumuşak bir önizleme çiz
	if Util.g(cosmetics, "trail"):
		CosmeticArt.draw_trail_preview(c, CARD_W / 2.0 - 250, box_y + 110, cosmetics.trail, 1200, 1.9)
	draw_big_character(c, CARD_W / 2.0 - 230, box_y + 105, character.look, 2.6, cosmetics)

	c.text_align = "left"
	c.fill_style = "#ffffff"
	c.font = "700 64px 'Barlow Condensed', 'Arial Narrow', sans-serif"
	c.fill_text(character.name, CARD_W / 2.0 - 140, box_y + 95)
	c.fill_style = Util.either(Util.g(rank, "color"), theme.ice[2])
	c.font = "700 36px 'Barlow Condensed', 'Arial Narrow', sans-serif"
	var sub_tag = "★ " + Util.upper(rank.name) + "  ·  " + Util.upper(character.tag) if rank else Util.upper(character.tag)
	c.fill_text(sub_tag, CARD_W / 2.0 - 140, box_y + 148)

	if streak > 1:
		c.text_align = "right"
		c.fill_style = "#ffb347"
		c.font = "700 44px 'Barlow Condensed', 'Arial Narrow', sans-serif"
		c.fill_text(Util.s(streak) + " GÜN SERİ", CARD_W / 2.0 + 300, box_y + 120)

	# bölge etiketi (Günün Kulesi ise tarihle belirt)
	c.text_align = "center"
	c.fill_style = "#ffd98a" if mode == "daily" else "rgba(255,255,255,.4)"
	c.font = "600 40px 'Barlow Condensed', 'Arial Narrow', sans-serif"
	var zone_label = "GÜNÜN KULESİ · " + Util.s(daily_date) if mode == "daily" and daily_date else Util.upper(theme.name) + " BÖLGESİ"
	c.fill_text(zone_label, CARD_W / 2.0, 1560)

	# çağrı
	c.fill_style = "rgba(255,255,255,.75)"
	c.font = "38px 'Bungee', Impact, sans-serif"
	c.fill_text("GEÇEBİLİR MİSİN?", CARD_W / 2.0, 1720)



static func round_rect_path(c: Cv, x, y, w, h, r):
	c.round_rect(x, y, w, h, r)


static func draw_big_character(c: Cv, x, y, look, scale, cosmetics = null):
	c.save()
	c.translate(x, y)
	c.scale(scale, scale)
	CosmeticArt.draw_character_visual(c, look, cosmetics, 22, 30, { "run": 1.5, "phase": 0.4 })
	c.restore()


class Page extends Node2D:
	var cv = Cv.new()
	var data

	func _draw():
		cv.begin_frame(get_canvas_item(), 1.0)
		ShareCard.draw_card(cv, data)


static func share_text(data):
	return "Buz Kule'de %d. kata çıktım, %d puan. Geçebilir misin?" % [data.floor, data.score]


## Kartı görünmeyen bir yüzeye çizer. Android'de paylaş menüsünü açar,
## açılamazsa ve diğer cihazlarda Resimler klasörüne PNG olarak kaydeder.
static func save_card(host, data, dir = ""):
	var view = SubViewport.new()
	view.size = Vector2i(CARD_W, CARD_H)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	var page = Page.new()
	page.data = data
	view.add_child(page)
	host.add_child(view)
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	var img = view.get_texture().get_image()
	page.cv.free_items()
	view.queue_free()
	if img == null:
		return { "ok": false }
	if dir == "" and Platform.share_image(img.save_png_to_buffer(), "buz-kule-%dkat.png" % data.floor, share_text(data)):
		return { "ok": true, "shared": true }
	for folder in [dir, OS.get_system_dir(OS.SYSTEM_DIR_PICTURES), OS.get_user_data_dir()]:
		if folder != "" and img.save_png(folder.path_join("buz-kule-%dkat.png" % data.floor)) == OK:
			return { "ok": true, "folder": folder.get_file() }
	return { "ok": false }
