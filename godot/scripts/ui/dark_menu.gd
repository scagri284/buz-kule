class_name DarkMenu
extends RefCounted

## Ana menü: kahraman kulede durmadan yukarı zıplar, altında tek büyük Oyna düğmesi.
## Işık ve platformlar oyun sahnesiyle aynı koddan çizilir.
const W = Config.W
const H = Config.H
const D = preload("res://scripts/ui/dark_screens.gd")

const STEP = 118.0  # katlar arası
const HOP = 1.3  # bir katın süresi, saniye
const RUN = 0.34  # bunun koşarak geçen payı
const RISE = 40.0  # zıplamanın iki kat arasındaki fazladan yüksekliği
const SIZE = 126.0  # kahraman resminin kenarı
const BASE = 432.0
const FLOORS = [  # orta nokta, genişlik, tür
	[146, 176, "normal"], [272, 150, "moving"], [122, 150, "normal"],
	[278, 142, "spring"], [140, 170, "normal"], [264, 156, "normal"],
]
const PLAY_Y = 530.0
const CARDS = [["tower", "Günün Kulesi", "play-daily"], ["cloak", "Pelerinler", "cloaks"], ["bag", "Mağaza", "shop"], ["cup", "Ödüller", "achievements"]]

var lamp = null
var last_t := 0.0


func draw(c, o):
	var regions = []
	_climb(c, o.scene, o.look)
	_top(c, regions, o)
	c.cached("dm_title", 0, 0, _title)
	_play(c, regions, o.stats)
	_cards(c, regions, o)
	return regions


# ---------- tırmanış ----------
func _climb(c, scene, look):
	DarkScene._textures()
	var t = Util.now() / 1000.0
	var dt = clampf(t - last_t, 0.0, 0.05)
	last_t = t
	scene.t = t
	var s = fposmod(t / HOP, 6000.0)
	var n = floori(s)
	var u = s - n
	var cam = -STEP * s - BASE

	scene.tower(c, cam * 0.3)
	var floors = []
	for i in range(n - 1, n + 5):
		var q = FLOORS[posmod(i, FLOORS.size())]
		floors.append({ "x": q[0] - q[1] / 2.0, "y": -STEP * i, "w": q[1], "kind": q[2], "ground": false, "broken": false })
	for f in floors:
		c.cached(["dm_slab", f.kind, f.w], f.x, f.y - cam, DarkScene._slab.bind(f, false))

	# koş, zıpla, bir üst kata in
	var from = FLOORS[n % FLOORS.size()][0]
	var to = FLOORS[(n + 1) % FLOORS.size()][0]
	var face = signf(to - from)
	var edge = from + face * 24.0
	var at = Vector2(lerpf(from, edge, u / RUN), 0)
	var pose = DarkScene.RUN[int(u / RUN * 5.0) % 8]
	var lean = 0.0
	if u > RUN:
		var v = (u - RUN) / (1.0 - RUN)
		at = Vector2(lerpf(edge, to, v), -STEP * v - 4.0 * RISE * v * (1.0 - v))
		pose = DarkScene.AIR
		lean = lerpf(-0.12, 0.14, v)
	at.y += -STEP * n - cam
	var k = SIZE / DarkScene.HERO
	var goal = at + (DarkScene.LANTERN_AT[pose] * k).rotated(lean) * Vector2(face, 1)
	lamp = goal if lamp == null or lamp.distance_to(goal) > 160.0 else lamp.lerp(goal, 1.0 - exp(-dt * 16.0))

	if DarkScene.lighting:
		scene.light(c, floors, cam, lamp, 1.3)
	if u <= RUN:
		c.fill_style = Color(0.01, 0.02, 0.03, 0.45)
		c.begin_path()
		c.ellipse(at.x, at.y + 1, 24, 3, 0, 0, TAU)
		c.fill()
	c.save()
	c.translate(at.x, at.y)
	c.scale(k * face, k)
	c.rotate(lean)
	DarkScene._hero_frame(c, pose, scene.cloak_color(look))
	c.restore()
	scene.flame(c, lamp.x, lamp.y, k)
	DarkScene.glow(c, lamp.x, lamp.y, 44 + 2 * sin(t * 11) + 1.5 * sin(t * 17.3), scene.amber(), 0.4)

	c.cached("dm_shade", 0, 0, func(g):
		g.fill_style = DarkScene.vgrad(g, 0, 262, [[0, "rgba(4,9,24,.62)"], [0.7, "rgba(4,9,24,.60)"], [1, "rgba(4,9,24,0)"]])
		g.fill_rect(0, 0, W, 262)
		g.fill_style = DarkScene.vgrad(g, 470, H, [[0, "rgba(4,8,20,0)"], [0.32, "rgba(4,8,20,.86)"], [1, "rgba(3,6,15,.98)"]])
		g.fill_rect(0, 470, W, H - 470))
	for e in [[62, 512, 1.0, 0.85, 0.0], [336, 519, 1.3, 0.9, 2.1], [204, 510, 0.7, 0.5, 4.0]]:  # karanlıktan bakanlar
		if fposmod(t + e[4], 4.6) < 0.14:
			continue
		var look_x = clampf((lamp.x - e[0]) * 0.012, -2, 2)
		for side in [-1, 1]:
			c.fill_style = Color(0.9, 0.97, 0.93, e[3])
			c.begin_path()
			c.ellipse(e[0] + look_x + side * 5.5 * e[2], e[1], 3.6 * e[2], 1.7 * e[2], side * 0.25, 0, TAU)
			c.fill()


# ---------- yazılar ve düğmeler ----------
static func _spaced(c, s, y, size, color, gap, weight):
	c.font = DarkScene.font(weight, size)
	c.text_align = "left"
	c.text_baseline = "alphabetic"
	c.fill_style = color
	var w = -gap
	for ch in s:
		w += c.measure_text(ch).width + gap
	var x = (W - w) / 2.0
	for ch in s:
		c.fill_text(ch, x, y)
		x += c.measure_text(ch).width + gap


## Adın alt ucu karanlığa batar.
static func _title(c):
	_spaced(c, "ABOVE THE", 120, 25, "#ffe3b0", 9, 600)
	_spaced(c, "DARK", 186, 86, DarkScene.vgrad(c, 124, 189, [[0, "#fff1cf"], [0.42, "#ffc465"], [0.74, "#b8602a"], [1, "#3a2230"]]), 10, 700)


func _top(c, regions, o):
	D.panel(c, 16, 16, 44, 44, 22, "rgba(8,16,36,.6)")
	_icon(c, "gear", 38, 38, "#cfe0f8")
	regions.append({ "x": 12, "y": 12, "w": 52, "h": 52, "action": "settings" })

	var money = Util.s(int(o.crystals))
	c.font = DarkScene.font(700, 19)
	var w = c.measure_text(money).width + 44
	D.panel(c, W - 16 - w, 21, w, 34, 17, "rgba(8,16,36,.6)")
	DarkScene.poly(c, [W - 32, 29, W - 27, 38, W - 32, 47, W - 37, 38], "#ffc56a")
	D.text(c, money, W - 44, 44.5, 19, "#ffffff", 700, "right")

	var streak = Util.nn(Util.g(o.stats, "streak"), 0)
	var note = ""
	if o.daily_banner and o.daily_banner.amount > 0:
		note = "Günlük giriş +" + Util.s(o.daily_banner.amount) + "  ·  " + Util.s(o.daily_banner.streak) + ". gün"
	elif streak >= 2:
		note = Util.s(streak) + " gündür buradasın"
	if note:
		D.text(c, note, (60 + W - 16 - w) / 2.0, 44, 16, D.GOLD, 600)


func _play(c, regions, stats):
	var best = stats.best_floor
	var hint = "Rekorun " + Util.s(best) + ". kat, geçebilir misin?" if best > 0 else "Karanlık yükselmeden tırman"
	DarkScene.glow(c, W / 2.0, PLAY_Y + 38, 210, DarkScene.AMBER, 0.26 + 0.06 * sin(Util.now() * 0.003), 0.42)
	c.cached(["dm_play", hint], 0, PLAY_Y, func(k):
		D.gold_panel(k, 72)
		D.text(k, "OYNA", W / 2.0, 40, 35, "#331605", 700)
		D.text(k, hint, W / 2.0, 60, 14.5, "#55290a", 700))
	regions.append({ "x": 40, "y": PLAY_Y - 4, "w": 320, "h": 86, "action": "play" })


func _cards(c, regions, o):
	var today = Util.either(Util.g(o.daily_tower, "best_floor"), 0)
	for i in CARDS.size():
		var card = CARDS[i]
		var label = "Bugün: " + Util.s(today) if i == 0 and today > 0 else card[1]
		var x = 40 + i * 82.0
		c.cached(["dm_card", i, label], x, PLAY_Y + 98, func(k):
			D.panel(k, 0, 0, 74, 62, 16, "rgba(14,27,58,.8)")
			_icon(k, card[0], 37, 23, D.GOLD)
			D.text(k, label, 37, 52, 13.5, "#e6eefb", 600))
		regions.append({ "x": x - 4, "y": PLAY_Y + 94, "w": 82, "h": 72, "action": card[2] })
	if o.open_quests > 0:
		var bx = 40 + 3 * 82.0 + 68
		c.fill_style = "#d8323c"
		c.begin_path()
		c.arc(bx, PLAY_Y + 101, 10, 0, TAU)
		c.fill()
		D.text(c, Util.s(o.open_quests), bx, PLAY_Y + 106, 14, "#ffffff", 700)


static func _line(c, points):
	c.begin_path()
	c.move_to(points[0], points[1])
	for i in range(2, points.size(), 2):
		c.line_to(points[i], points[i + 1])
	c.stroke()


static func _icon(c, kind, x, y, color):
	c.save()
	c.translate(x, y)
	c.stroke_style = color
	c.fill_style = color
	c.line_width = 2.2
	c.line_join = "round"
	c.line_cap = "round"
	match kind:
		"gear":
			c.begin_path()
			c.arc(0, 0, 5.5, 0, TAU)
			c.stroke()
			for i in 8:
				var v = Vector2.from_angle(i * TAU / 8)
				_line(c, [v.x * 7.5, v.y * 7.5, v.x * 10, v.y * 10])
		"tower":
			for q in [-9, -2.5, 4]:
				c.fill_rect(q, -9, 5, 5)
			c.fill_rect(-9, -5, 18, 3.5)
			_line(c, [-7, -1, -7, 10, 7, 10, 7, -1])
			_line(c, [0, 10, 0, 5])
		"cloak":
			DarkScene.poly(c, [0, -11, 6, -5, 5, 0, 10, 11, 3, 8.5, 0, 11, -3, 8.5, -10, 11, -5, 0, -6, -5], color)
		"bag":
			c.begin_path()
			c.round_rect(-9, -5, 18, 15, 3)
			c.stroke()
			c.begin_path()
			c.arc(0, -5, 4.5, PI, TAU)
			c.stroke()
		"cup":
			c.begin_path()
			c.move_to(-6, -10)
			c.line_to(6, -10)
			c.line_to(5, -2)
			c.quadratic_curve_to(0, 5, -5, -2)
			c.close_path()
			c.fill()
			_line(c, [0, 1, 0, 9])
			_line(c, [-5, 10, 5, 10])
			for s in [-1, 1]:
				c.begin_path()
				c.arc(s * 6, -6, 3.4, PI * 0.5 if s < 0 else -PI * 0.5, PI * 1.5 if s < 0 else PI * 0.5)
				c.stroke()
	c.restore()
