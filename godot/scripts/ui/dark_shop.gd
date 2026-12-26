class_name DarkShop
extends RefCounted

## Mağaza: dokunulan ürün, almadan önce üstteki kahramanda denenir.
const W = Config.W
const H = Config.H
const D = preload("res://scripts/ui/dark_screens.gd")

const TABS = [["cloak", "Pelerin"], ["light", "Işık"], ["trail", "İz"]]
const DEFAULT_NAME = { "cloak": "Kendi rengin", "light": "Kor", "trail": "İz yok" }
const SIZE = 218.0  # kahraman resminin kenarı
const GLASS = Rect2(286, 113, 46, 65)  # duruş resminde fenerin yeri
const STAGE = Rect2(84, 294, 232, 43)


## picked: denenen ürünün kimliği, slotun parasız hâli için "" ve hiçbir şey seçilmediyse null.
static func draw(c, o):
	var regions = []
	var worn = o.equipped[o.tab]
	var picked = o.picked if o.picked != null else Util.nn(worn, "")
	var item = Cosmetics.get_cosmetic(picked)
	_stage(c, o, item)
	_top(c, regions, o)
	_tabs(c, regions, o.tab)

	var list = [null] + Cosmetics.cosmetics_by_slot(o.tab)
	for i in list.size():
		_tile(c, regions, o, list[i], 16 + (i % 3) * 124.0, 404 + floori(i / 3.0) * 104.0, picked)
	_action(c, regions, o, item, picked)
	return regions


# ---------- deneme sahnesi ----------
static func _stage(c, o, item):
	var scene = o.scene
	DarkScene._textures()
	var t = Util.now() / 1000.0
	scene.t = t
	if o.tab == "cloak":
		scene.cloak = item if item or o.picked != null else scene.cloak
	elif o.tab == "light":
		scene.lantern = item
	var trail = o.tab == "trail"
	var pose = DarkScene.AIR if trail else 0
	var k = SIZE / DarkScene.HERO
	var at = Vector2(188, 266 + sin(t * 2.2) * 5 if trail else 292)
	var breath = 1.0 if trail else 1.0 + sin(t * 2.2) * 0.008
	var lamp = at + DarkScene.LANTERN_AT[pose] * k

	scene.tower(c, 230)
	c.save()
	c.translate(STAGE.position.x, STAGE.position.y)
	c.scale(1.35, 1.35)
	DarkScene._ruin(c, "normal", 0, STAGE.size.x / 1.35)
	c.restore()
	if DarkScene.lighting:
		var floor_ = { "x": STAGE.position.x, "y": STAGE.position.y, "w": STAGE.size.x, "h": STAGE.size.y, "kind": "normal", "ground": false, "broken": false }
		scene.light(c, [floor_], 0, lamp, 1.6)
	c.fill_style = Color(0.01, 0.02, 0.03, 0.3 if trail else 0.5)
	c.begin_path()
	c.ellipse(184, 297, 42, 4.5, 0, 0, TAU)
	c.fill()
	if trail and item:
		for i in 18:  # kahramandan geriye süzülen, dağınık parçacıklar
			var u = fposmod(i * 0.618 + t * 0.35, 1.0)
			var px = at.x - 30 - u * 140 + sin(i * 7.3) * 12
			var py = at.y - 74 + u * u * 80 + sin(i * 12.9) * (10 + 24 * u)
			CosmeticArt.draw_trail_bit(c, item.id, px, py, 8.5 - u * 3.5 + sin(i * 5.1) * 1.5, sin(minf(u * 6.0, PI / 2.0)) * (0.95 - u * 0.8), i, t)
	c.save()
	c.translate(at.x, at.y)
	c.scale(k, k * breath)
	DarkScene._hero_frame(c, pose, scene.cloak_color(o.look))
	if scene.lantern and not trail:  # yakından bakınca camın tamamı ışığın rengindedir
		var u = DarkScene.HERO / DarkScene.FRAME
		var dst = Rect2(GLASS.position * u - Vector2(540, 951) / 1024.0 * DarkScene.HERO, GLASS.size * u)
		c.draw_tinted(DarkScene.ART.hero, dst, GLASS, _glass(Color(scene.lantern.color)))
	c.restore()
	scene.flame(c, lamp.x, lamp.y, k)
	DarkScene.glow(c, lamp.x, lamp.y, 74 + 3 * sin(t * 11), scene.amber(), 0.42)
	c.cached("sh_shade", 0, 0, func(g):
		g.fill_style = DarkScene.vgrad(g, 0, 80, [[0, "rgba(4,9,24,.75)"], [1, "rgba(4,9,24,0)"]])
		g.fill_rect(0, 0, W, 80)
		g.fill_style = DarkScene.vgrad(g, 316, 372, [[0, "rgba(5,10,26,0)"], [1, "rgba(5,10,26,.97)"]])
		g.fill_rect(0, 316, W, H - 316))


# ---------- üst ----------
static func _crystal(c, x, y, k, color = "#ffc56a"):
	DarkScene.poly(c, [x, y - 8 * k, x + 5 * k, y, x, y + 8 * k, x - 5 * k, y], color)


static func _top(c, regions, o):
	D.panel(c, 16, 16, 44, 44, 22, "rgba(8,16,36,.7)")
	c.stroke_style = "#cfe0f8"
	c.line_width = 2.6
	c.line_cap = "round"
	c.line_join = "round"
	c.begin_path()
	c.move_to(42, 30)
	c.line_to(33, 38)
	c.line_to(42, 46)
	c.stroke()
	regions.append({ "x": 10, "y": 10, "w": 56, "h": 56, "action": "menu" })
	D.text(c, "MAĞAZA", W / 2.0, 48, 28, "#ffe3b0", 700)

	var money = Util.s(int(o.crystals))
	c.font = DarkScene.font(700, 19)
	var w = c.measure_text(money).width + 44
	D.panel(c, W - 16 - w, 21, w, 34, 17, "rgba(8,16,36,.7)")
	_crystal(c, W - 32, 38, 1.1)
	D.text(c, money, W - 44, 44.5, 19, "#ffffff", 700, "right")

	# isteğe bağlı reklam: yalnızca kristal verir, günlük sınırı vardır
	var left = min(o.ad_info.shop_remaining, o.ad_info.remaining_today)
	D.panel(c, 268, 64, 116, 32, 16, "rgba(20,26,48,.82)")
	if left > 0:
		DarkScene.poly(c, [280, 74, 289, 80, 280, 86], D.GOLD)
		D.text(c, "Reklam +" + Util.s(Economy.AD_REWARDS.shop_crystals), 325, 85.5, 15.5, D.GOLD, 700)
		_crystal(c, 370, 80, 0.8)
		regions.append({ "x": 262, "y": 60, "w": 128, "h": 42, "action": "shop-free-crystals" })
	else:
		D.text(c, "Yarın yine +" + Util.s(Economy.AD_REWARDS.shop_crystals), 326, 85.5, 14.5, "#8fa3c8", 600)
	if o.notice:
		c.font = DarkScene.font(600, 16)
		var nw = c.measure_text(o.notice).width + 28
		D.panel(c, (W - nw) / 2.0, 306, nw, 30, 15, "rgba(8,14,32,.9)")
		D.text(c, o.notice, W / 2.0, 326.5, 16, D.GOLD, 600)


# ---------- ürünler ----------
static func _tabs(c, regions, tab):
	D.panel(c, 16, 352, 368, 42, 14, "rgba(60,92,150,.22)")
	for i in TABS.size():
		var x = 19 + i * 121.3
		var on = TABS[i][0] == tab
		if on:
			D.panel(c, x, 355, 119.3, 36, 11, "#ffc261")
		D.text(c, TABS[i][1], x + 59.6, 379, 18, "#331605" if on else D.SOFT, 700)
		regions.append({ "x": x, "y": 348, "w": 119.3, "h": 48, "action": "shop-tab:" + TABS[i][0] })


static func _tile(c, regions, o, item, x, y, picked):
	var id = item.id if item else ""
	var on = id == picked
	var state = ""
	if (Util.nn(o.equipped[o.tab], "")) == id:
		state = "Kullanımda"
	elif item == null or item.id in o.owned:
		state = "Sende var"
	c.cached(["sh_tile", o.tab, id, on, state, o.look.body], x, y, func(k):
		if on:
			D.panel(k, -2, -2, 124, 100, 16, "#ffc261")
		D.panel(k, 0, 0, 120, 96, 14, "#2a2f4c" if on else "#111d3c")
		_picture(k, o, item)
		D.text(k, item.name if item else DEFAULT_NAME[o.tab], 60, 73, 15.5, "#ffffff", 600)
		if state:
			D.text(k, state, 60, 89, 14, "#9ff0b4" if state == "Kullanımda" else "#b9c8e6", 700)
		else:
			var price = Util.s(item.crystals)
			k.font = DarkScene.font(700, 15)
			_crystal(k, 57 - k.measure_text(price).width / 2.0, 84, 0.8)
			D.text(k, price, 66, 89, 15, "#ffffff", 700))
	regions.append({ "x": x - 2, "y": y - 4, "w": 124, "h": 104, "action": "shop-pick:" + id })


static func _picture(k, o, item):
	match o.tab:
		"cloak":
			var color = item.color if item else DarkScene.character_color(o.look)
			var dst = Rect2(30, 3, 60, 55.7)
			var src = Rect2(132, 36, 112, 104)
			k.draw_tinted(DarkScene.ART.hero, dst, src, Color.WHITE)
			if color != null:
				k.draw_tinted(DarkScene.ART.cloak, dst, src, Cv.col(color).lightened(0.1))
		"light":
			var light = Color(item.color) if item else DarkScene.AMBER
			DarkScene.glow(k, 60, 34, 44, light, 0.6)
			k.draw_tinted(DarkScene.ART.hero, Rect2(44.4, 13, 31.2, 44.2), GLASS, _glass(light) if item else Color.WHITE)
			DarkScene.glow(k, 60, 37, 19, light, 1.0)
			DarkScene.glow(k, 60, 37, 9, light.lightened(0.6), 1.0)
		"trail":
			if item:
				for i in 6:
					var u = i / 5.0
					CosmeticArt.draw_trail_bit(k, item.id, 94 - u * 68, 33 + sin(u * 5) * 9, 8 - u * 3.5, 1 - u * 0.55, i, 0.0)
			else:
				k.stroke_style = "#6f83ad"
				k.line_width = 2.4
				k.begin_path()
				k.arc(60, 32, 14, 0, TAU)
				k.stroke()
				k.begin_path()
				k.move_to(50, 42)
				k.line_to(70, 22)
				k.stroke()


## Fener resminin renkli ışıktaki tonu.
static func _glass(color):
	return color.lerp(Color.WHITE, 0.25)


## Tek eylem düğmesi: al, kullan ya da ne kadar kristal eksik olduğunu göster.
static func _action(c, regions, o, item, picked):
	var used = Util.nn(o.equipped[o.tab], "") == picked
	var owned = item == null or item.id in o.owned
	if used:
		D.panel(c, 40, 618, 320, 58, 16, "#18264a")
		D.text(c, "KULLANIMDA", W / 2.0, 655, 23, "#9ff0b4", 700)
		return
	if not owned and item.crystals > o.balance:
		D.panel(c, 40, 618, 320, 58, 16, "#18264a")
		D.panel(c, 40, 618, maxf(32, 320.0 * o.balance / item.crystals), 58, 16, "#4b3a3a")
		D.text(c, Util.s(item.crystals - o.balance) + " kristal daha lazım", W / 2.0, 655, 23, "#ffe3b0", 700)
		return
	var label = "KULLAN" if owned else "AL  ·  " + Util.s(item.crystals)
	c.cached(["sh_go", label], 0, 618, func(k):
		D.gold_panel(k, 58)
		D.text(k, label, W / 2.0 - (0 if owned else 8), 38, 28, "#331605", 700)
		if not owned:
			k.font = DarkScene.font(700, 28)
			_crystal(k, W / 2.0 + k.measure_text(label).width / 2.0 + 5, 29, 1.4, "#6b3206"))
	regions.append({ "x": 40, "y": 612, "w": 320, "h": 70, "action": ("shop-use:" if owned else "shop-buy:") + picked })
