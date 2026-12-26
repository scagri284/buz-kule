class_name CosmeticArt
extends RefCounted

## Tüm kozmetiklerin Canvas çizim kodları.
## 
## Küçük telefon ekranlarında (390x844) ayırt edilebilir olmaları için
## belirgin silüet ve yüksek kontrast kullanılır.
## İzler (trail) düşük opaklıklı ve küçük çizilir; platformları kapatmaz.
static func rr(c: Cv, x, y, w, h, r):
	c.round_rect(x, y, w, h, r)


## Karakterin varsayılan şapkası (şapka değiştiren bir aksesuar yoksa çizilir).
static func draw_base_hat(c: Cv, look, bw, bh):
	c.fill_style = look.hat
	if look.hat_style == "cap":
		c.begin_path()
		c.arc(0, -bh * 0.36, bw * 0.51, PI, 0)
		c.fill()
		c.fill_rect(-bw * 0.1, -bh * 0.4, bw * 0.62, 4)
	elif look.hat_style == "beanie":
		c.begin_path()
		c.arc(0, -bh * 0.39, bw * 0.52, PI, 0)
		c.fill()
		c.fill_rect(-bw * 0.54, -bh * 0.41, bw * 1.08, 5)
	elif look.hat_style == "crown":
		var w = bw * 0.5
		var top = -bh * 0.52
		var base = -bh * 0.43
		c.begin_path()
		c.move_to(-w, base)
		c.line_to(-w, top + 4)
		c.line_to(-w * 0.45, base - 3)
		c.line_to(0, top - 3)
		c.line_to(w * 0.45, base - 3)
		c.line_to(w, top + 4)
		c.line_to(w, base)
		c.close_path()
		c.fill()


## Karakteri takılı kostüm ve aksesuarlarla birlikte çizer.
## Oyun içi renderer, mağaza önizlemesi ve paylaşım kartı aynı kodu kullanır.
static func draw_character_visual(c: Cv, look, cosmetics = null, bw = 22, bh = 30, opts = {}):
	var run = opts.get("run", 0)
	var phase = opts.get("phase", 0)
	var show_shadow = opts.get("show_shadow", true)
	var mood = opts.get("mood", "normal")
	var overdrive = opts.get("overdrive", false)
	var vy = opts.get("vy", 0)
	var on_ground = opts.get("on_ground", true)
	var diving = opts.get("diving", false)

	# Duvar Zinciri (Overdrive) aktifken hafif altın-buz parıltısı
	if overdrive:
		c.fill_style = "rgba(255,215,0,.22)"
		c.begin_path()
		c.ellipse(0, -bh * 0.05, bw * 0.85, bh * 0.68, 0, 0, PI * 2)
		c.fill()

	if show_shadow:
		c.fill_style = "rgba(0,0,0,.35)"
		c.begin_path()
		c.ellipse(0, bh / 2.0 + 2, bw * 0.5, 3, 0, 0, PI * 2)
		c.fill()

	# Arka kol (koşuda ters salınır, zıplamada havaya kalkar, dalışta toplanır)
	var arm_y = bh * 0.14 if diving else ((-bh * 0.28 if vy < 0 else -bh * 0.18) if not on_ground else bh * 0.16)
	var back_arm_x = -bw * 0.24 if diving else (-bw * 0.44 if not on_ground else -bw * 0.34 - run * 0.7)
	var front_arm_x = bw * 0.24 if diving else (bw * 0.48 if not on_ground else bw * 0.34 + run * 0.7)

	c.stroke_style = look.body
	c.line_width = 3.2
	c.line_cap = "round"
	c.begin_path()
	c.move_to(-bw * 0.18, bh * 0.02)
	c.line_to(back_arm_x, arm_y)
	c.stroke()

	# Bacaklar (yerde koşu adımı, zıplamada toplu poz, dalışta birleşik)
	c.stroke_style = "#2b4b63"
	c.line_width = 4
	c.line_cap = "round"
	c.begin_path()
	if diving:
		c.move_to(-2, bh / 2.0 - 8)
		c.line_to(-1.5, bh / 2.0 + 1)
		c.move_to(2, bh / 2.0 - 8)
		c.line_to(1.5, bh / 2.0 + 1)
	elif not on_ground:
		var tuck = -2.5 if vy < 0 else 1.5
		c.move_to(-3, bh / 2.0 - 8)
		c.line_to(-6, bh / 2.0 + tuck)
		c.move_to(3, bh / 2.0 - 8)
		c.line_to(5, bh / 2.0 - 1)
	else:
		c.move_to(-3, bh / 2.0 - 8)
		c.line_to(-3 + run, bh / 2.0)
		c.move_to(3, bh / 2.0 - 8)
		c.line_to(3 - run, bh / 2.0)
	c.stroke()

	# Gövde + hafif 3D hacim gölgesi
	c.fill_style = look.body
	rr(c, -bw * 0.34, -bh * 0.1, bw * 0.68, bh * 0.52, 4)
	c.fill()
	c.fill_style = "rgba(0,0,0,0.18)"
	rr(c, -bw * 0.34, bh * 0.26, bw * 0.68, bh * 0.16, 3)
	c.fill()
	c.fill_style = "rgba(255,255,255,0.14)"
	c.fill_rect(-bw * 0.28, -bh * 0.08, bw * 0.24, bh * 0.32)

	# Ön kol + minik el
	c.stroke_style = look.body
	c.line_width = 3.2
	c.line_cap = "round"
	c.begin_path()
	c.move_to(bw * 0.16, bh * 0.02)
	c.line_to(front_arm_x, arm_y)
	c.stroke()
	c.fill_style = look.skin
	c.begin_path()
	c.arc(front_arm_x, arm_y, 1.9, 0, PI * 2)
	c.fill()

	# Kafa + üst parlama / alt gölge hacmi
	c.fill_style = look.skin
	c.begin_path()
	c.arc(0, -bh * 0.32, bw * 0.5, 0, PI * 2)
	c.fill()
	c.fill_style = "rgba(0,0,0,0.14)"
	c.begin_path()
	c.arc(0, -bh * 0.32, bw * 0.5, 0.25, PI - 0.15)
	c.fill()
	c.fill_style = "rgba(255,255,255,0.22)"
	c.begin_path()
	c.arc(-bw * 0.18, -bh * 0.42, bw * 0.16, 0, PI * 2)
	c.fill()

	draw_base_hat(c, look, bw, bh)

	# Canlı yüz ifadesi (hızlı, heyecanlı, düşüş, normal)
	var ex = bw * 0.18
	var ey = -bh * 0.3
	c.fill_style = "#12263a"
	if mood == "falling":
		# Şaşkın göz + minik O ağız
		c.begin_path()
		c.arc(ex, ey, 2.7, 0, PI * 2)
		c.fill()
		c.fill_style = "#ffffff"
		c.begin_path()
		c.arc(ex + 0.6, ey - 0.7, 0.9, 0, PI * 2)
		c.fill()
		c.stroke_style = "#12263a"
		c.line_width = 1.2
		c.begin_path()
		c.arc(ex + 0.5, ey + 5.2, 1.8, 0, PI * 2)
		c.stroke()
	elif mood == "excited":
		# Parlak heyecanlı göz + gülümseme
		c.begin_path()
		c.arc(ex, ey, 2.4, 0, PI * 2)
		c.fill()
		c.fill_style = "#ffffff"
		c.begin_path()
		c.arc(ex + 0.7, ey - 0.7, 0.9, 0, PI * 2)
		c.fill()
		c.stroke_style = "#12263a"
		c.line_width = 1.3
		c.begin_path()
		c.arc(ex, ey + 3.6, 2.6, 0.15, PI - 0.15)
		c.stroke()
	else:
		c.begin_path()
		c.arc(ex, ey, 2.1, 0, PI * 2)
		c.fill()
		if mood == "fast":
			# Hızlı koşuda kararlı kaş çizgisi
			c.stroke_style = "#12263a"
			c.line_width = 1.4
			c.begin_path()
			c.move_to(ex - 2.6, ey - 3.6)
			c.line_to(ex + 2.6, ey - 2.4)
			c.stroke()


# ---------- İz çizimi (platformları kapatmayacak kadar hafif) ----------
static func draw_snowflake(c: Cv, x, y, r):
	c.stroke_style = "#e0f7ff"
	c.line_width = 1.2
	c.begin_path()
	for i in range(3):
		var a = i * PI / 3.0
		c.move_to(x - cos(a) * r, y - sin(a) * r)
		c.line_to(x + cos(a) * r, y + sin(a) * r)
	c.stroke()


static func draw_four_point_star(c: Cv, x, y, r, rot):
	c.save()
	c.translate(x, y)
	c.rotate(rot)
	c.begin_path()
	for i in range(8):
		var a = i * PI / 4.0
		var rad = r if i % 2 == 0 else r * 0.36
		if i == 0:
			c.move_to(cos(a) * rad, sin(a) * rad)
		else:
			c.line_to(cos(a) * rad, sin(a) * rad)
	c.close_path()
	c.fill()
	c.restore()


## Tek bir iz parçacığı. r: yarıçap, a: opaklık, i: sıra (renk ve açı için).
static func draw_trail_bit(c: Cv, id, x, y, r, a, i, t = 0.0):
	var keep = c.global_alpha
	c.global_alpha = keep * a
	match id:
		"kar-izi":
			draw_snowflake(c, x, y, r)
		"alev-izi":
			DarkScene.glow(c, x, y, r * 2.6, Color("#ff8a2c"), 0.5)
			DarkScene.poly(c, [x, y - r * 1.4, x + r * 0.75, y, x, y + r, x - r * 0.75, y], "#ffd166" if i % 2 else "#ff7b29")
		"yildiz-izi":
			DarkScene.glow(c, x, y, r * 2.4, Color("#ffd76a"), 0.4)
			c.fill_style = "#ffd95e" if i % 2 else "#cdbfff"
			draw_four_point_star(c, x, y, r * 1.35, i * 0.7 + t)
		"ates-bocegi":
			DarkScene.glow(c, x, y, r * 3.4, Color("#c8ff5a"), 0.65 + 0.25 * sin(t * 7 + i * 2.4))
			c.fill_style = "#f6ffd8"
			c.begin_path()
			c.arc(x, y, r * 0.42, 0, TAU)
			c.fill()
		"kuzgun-tuyu":
			c.save()
			c.translate(x, y)
			c.rotate(i * 1.1 + 0.4 + t * 0.8)
			c.fill_style = "#46507a"
			c.begin_path()
			c.ellipse(0, 0, r * 1.7, r * 0.55, 0, 0, TAU)
			c.fill()
			c.stroke_style = "#a9b8e8"
			c.line_width = 1
			c.begin_path()
			c.move_to(-r * 2.1, 0)
			c.line_to(r * 1.5, 0)
			c.stroke()
			c.restore()
	c.global_alpha = keep


## Oyun içindeki iz parçacıklarını çizer.
## Katlardan ÖNCE çağrılır ki platformlar her zaman net görünsün.
static func draw_trail_particles(c: Cv, trail, trail_id, cam_y, alpha = 1):
	if (not trail_id) or (not trail):
		return
	for i in trail.pool.size():
		var p = trail.pool[i]
		if p.alive:
			var life = clampf(p.life, 0, 1)
			draw_trail_bit(c, trail_id, p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha - cam_y, p.r * (0.55 + life * 0.45), life * 0.75, i, p.rot)


## Paylaşım kartı için duran iz önizlemesi.
static func draw_trail_preview(c: Cv, x, y, trail_id, scale = 1):
	c.save()
	c.translate(x, y)
	c.scale(scale, scale)
	for i in 6:
		var k = i / 5.0
		draw_trail_bit(c, trail_id, 20 - k * 44, 2 + sin(k * 5) * 8, 5.4 - k * 2.4, 0.9 - k * 0.5, i)
	c.restore()
