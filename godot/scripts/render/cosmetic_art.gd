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


## Kostüm arka katmanı (pelerin veya kâşif sırt çantası — gövdenin arkasında kalır).
static func draw_costume_back(c: Cv, costume_id, bw, bh, phase, vy = 0):
	if costume_id == "buz-sovalyesi":
		var wave = sin(phase * 0.9) * 2.5
		var air_pull = max(-7, min(7, -vy * 0.38))  # yükselişte aşağı, dalışta yukarı savrulur
		c.fill_style = "#184e77"
		c.begin_path()
		c.move_to(-bw * 0.28, -bh * 0.08)
		c.line_to(-bw * 0.72 - wave, bh * 0.36 + air_pull)
		c.line_to(-bw * 0.25, bh * 0.42 + air_pull * 0.5)
		c.close_path()
		c.fill()
		c.stroke_style = "#90e0ef"
		c.line_width = 1.2
		c.stroke()
	elif costume_id == "altin-kasif":
		# Kâşif sırt çantası
		c.fill_style = "#8d4910"
		rr(c, -bw * 0.56, -bh * 0.06, bw * 0.3, bh * 0.38, 3)
		c.fill()
		c.fill_style = "#ffd166"
		c.fill_rect(-bw * 0.52, bh * 0.04, bw * 0.22, 3)


## Kostüm gövde katmanı (karakterin temel gövdesinin yerine çizilir).
static func draw_costume_body(c: Cv, costume_id, look, bw, bh):
	if costume_id == "buz-sovalyesi":
		# Parlak kristal zırh
		var g = c.create_linear_gradient(-bw * 0.36, -bh * 0.1, bw * 0.36, bh * 0.42)
		g.add_color_stop(0, "#d8f8ff")
		g.add_color_stop(0.5, "#5fc8de")
		g.add_color_stop(1, "#1e6091")
		c.fill_style = g
		rr(c, -bw * 0.38, -bh * 0.11, bw * 0.76, bh * 0.54, 4)
		c.fill()
		c.stroke_style = "#ffffff"
		c.line_width = 1.1
		c.stroke()

		# Göğüste buz elması amblemi
		c.fill_style = "#0b2545"
		c.begin_path()
		c.move_to(bw * 0.05, -bh * 0.01)
		c.line_to(bw * 0.2, bh * 0.13)
		c.line_to(bw * 0.05, bh * 0.27)
		c.line_to(-bw * 0.1, bh * 0.13)
		c.close_path()
		c.fill()
		return

	if costume_id == "altin-kasif":
		# Altın kâşif ceketi ve deri kemer
		var g = c.create_linear_gradient(-bw * 0.36, -bh * 0.1, bw * 0.36, bh * 0.42)
		g.add_color_stop(0, "#fff0a6")
		g.add_color_stop(0.5, "#ffb703")
		g.add_color_stop(1, "#d97706")
		c.fill_style = g
		rr(c, -bw * 0.36, -bh * 0.1, bw * 0.72, bh * 0.53, 4)
		c.fill()

		# Deri kemer + altın toka
		c.fill_style = "#6c340d"
		c.fill_rect(-bw * 0.36, bh * 0.19, bw * 0.72, 4)
		c.fill_style = "#fff3b0"
		c.fill_rect(-bw * 0.04, bh * 0.18, bw * 0.22, 6)
		return

	# Standart karakter gövdesi
	c.fill_style = look.body
	rr(c, -bw * 0.34, -bh * 0.1, bw * 0.68, bh * 0.52, 4)
	c.fill()


## Kostüme özel başlık (şapka değiştiren bir aksesuar takılı değilse görünür).
static func draw_costume_headgear(c: Cv, costume_id, bw, bh):
	if costume_id == "buz-sovalyesi":
		# Buz şövalyesi miğferi ve sorguç
		c.fill_style = "#90e0ef"
		c.begin_path()
		c.arc(0, -bh * 0.35, bw * 0.55, PI, 0)
		c.fill()
		c.fill_style = "#184e77"
		c.fill_rect(-bw * 0.54, -bh * 0.39, bw * 1.08, 4.5)
		# Üstte parlak buz sorgucu
		c.fill_style = "#e0fbfc"
		c.begin_path()
		c.move_to(-bw * 0.1, -bh * 0.52)
		c.line_to(bw * 0.08, -bh * 0.74)
		c.line_to(bw * 0.24, -bh * 0.5)
		c.close_path()
		c.fill()
		return true

	if costume_id == "altin-kasif":
		# Altın kâşif şapkası
		c.fill_style = "#ffb703"
		c.begin_path()
		c.arc(0, -bh * 0.37, bw * 0.53, PI, 0)
		c.fill()
		c.fill_style = "#8d4910"
		c.fill_rect(-bw * 0.58, -bh * 0.4, bw * 1.16, 4)
		# Ön amblem
		c.fill_style = "#fff8d6"
		c.begin_path()
		c.arc(bw * 0.12, -bh * 0.47, 2.6, 0, PI * 2)
		c.fill()
		return true
	return false


## Şapka/aksesuar katmanı (bütün karakterlerde ve kostümlerde çalışır).
static func draw_accessory(c: Cv, accessory_id, bw, bh, phase, vy = 0):
	if accessory_id == "kirmizi-atki":
		# Boyun sarımı + dikey hıza tepki veren dalgalanan atkı kuyruğu
		var wave = sin(phase * 1.1) * 2.6
		var air_pull = max(-8, min(8, -vy * 0.42))
		c.fill_style = "#e63946"
		rr(c, -bw * 0.46, -bh * 0.16, bw * 0.92, 6, 3)
		c.fill()
		c.fill_style = "#ffb3b8"
		c.fill_rect(-bw * 0.3, -bh * 0.16, bw * 0.18, 6)
		c.fill_rect(bw * 0.08, -bh * 0.16, bw * 0.18, 6)

		# Arkadan sarkan atkı ucu
		c.fill_style = "#d62828"
		c.begin_path()
		c.move_to(-bw * 0.34, -bh * 0.12)
		c.line_to(-bw * 0.9, -bh * 0.04 + wave + air_pull)
		c.line_to(-bw * 0.78, bh * 0.13 + wave + air_pull)
		c.line_to(-bw * 0.28, -bh * 0.02)
		c.close_path()
		c.fill()
		return

	if accessory_id == "kar-gozlugu":
		# Baş bandı + parlak turuncu kayak gözlüğü camı
		c.fill_style = "#1d3557"
		c.fill_rect(-bw * 0.52, -bh * 0.36, bw * 1.04, 4.5)

		c.fill_style = "#ff9f1c"
		rr(c, -bw * 0.05, -bh * 0.41, bw * 0.62, 9, 3.5)
		c.fill()
		c.stroke_style = "#ffffff"
		c.line_width = 1.2
		c.stroke()

		# Cam parlaması
		c.stroke_style = "rgba(255,255,255,.85)"
		c.line_width = 1.4
		c.begin_path()
		c.move_to(bw * 0.08, -bh * 0.39)
		c.line_to(bw * 0.24, -bh * 0.33)
		c.stroke()
		return

	if accessory_id == "yesil-bere":
		# Ponponlu zümrüt yeşili bere
		c.fill_style = "#2ec4b6"
		c.begin_path()
		c.arc(0, -bh * 0.38, bw * 0.54, PI, 0)
		c.fill()
		# Katlanmış şerit
		c.fill_style = "#118ab2"
		rr(c, -bw * 0.56, -bh * 0.43, bw * 1.12, 6, 3)
		c.fill()
		# Üstte beyaz-nane ponpon
		c.fill_style = "#cbf3f0"
		c.begin_path()
		c.arc(0, -bh * 0.59, 4.4, 0, PI * 2)
		c.fill()
		return

	if accessory_id == "penguen-sapkasi":
		# Siyah-beyaz penguen başlığı + turuncu gaga
		c.fill_style = "#141b29"
		c.begin_path()
		c.arc(0, -bh * 0.39, bw * 0.56, PI, 0)
		c.fill()
		c.fill_rect(-bw * 0.55, -bh * 0.42, bw * 1.1, 5)

		# Beyaz penguen yüz lekesi
		c.fill_style = "#f1f5f9"
		c.begin_path()
		c.arc(bw * 0.14, -bh * 0.48, bw * 0.22, 0, PI * 2)
		c.fill()

		# Penguen gözü
		c.fill_style = "#0f172a"
		c.begin_path()
		c.arc(bw * 0.22, -bh * 0.49, 1.5, 0, PI * 2)
		c.fill()

		# Belirgin turuncu gaga
		c.fill_style = "#ff9f1c"
		c.begin_path()
		c.move_to(bw * 0.46, -bh * 0.48)
		c.line_to(bw * 0.78, -bh * 0.42)
		c.line_to(bw * 0.46, -bh * 0.37)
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
	var costume_id = Util.either(Util.g(cosmetics, "costume"), null)
	var accessory_id = Util.either(Util.g(cosmetics, "accessory"), null)
	var replaces_hat = accessory_id == "yesil-bere" or accessory_id == "penguen-sapkasi"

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

	# Arka katman (pelerin / sırt çantası — hıza göre dalgalanır)
	draw_costume_back(c, costume_id, bw, bh, phase, vy)

	# Kol rengi (kostüme veya karaktere uyumlu)
	var arm_col = "#5fc8de" if costume_id == "buz-sovalyesi" else ("#e09f3e" if costume_id == "altin-kasif" else look.body)

	# Arka kol (koşuda ters salınır, zıplamada havaya kalkar, dalışta toplanır)
	var arm_y = bh * 0.14 if diving else ((-bh * 0.28 if vy < 0 else -bh * 0.18) if not on_ground else bh * 0.16)
	var back_arm_x = -bw * 0.24 if diving else (-bw * 0.44 if not on_ground else -bw * 0.34 - run * 0.7)
	var front_arm_x = bw * 0.24 if diving else (bw * 0.48 if not on_ground else bw * 0.34 + run * 0.7)

	c.stroke_style = arm_col
	c.line_width = 3.2
	c.line_cap = "round"
	c.begin_path()
	c.move_to(-bw * 0.18, bh * 0.02)
	c.line_to(back_arm_x, arm_y)
	c.stroke()

	# Bacaklar (yerde koşu adımı, zıplamada toplu poz, dalışta birleşik)
	c.stroke_style = "#3b82a6" if costume_id == "buz-sovalyesi" else ("#7c4712" if costume_id == "altin-kasif" else "#2b4b63")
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

	# Gövde (kostüm veya normal) + hafif 3D hacim gölgesi
	draw_costume_body(c, costume_id, look, bw, bh)
	c.fill_style = "rgba(0,0,0,0.18)"
	rr(c, -bw * 0.34, bh * 0.26, bw * 0.68, bh * 0.16, 3)
	c.fill()
	c.fill_style = "rgba(255,255,255,0.14)"
	c.fill_rect(-bw * 0.28, -bh * 0.08, bw * 0.24, bh * 0.32)

	# Ön kol + minik el
	c.stroke_style = arm_col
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

	# Şapka / başlık: bere veya penguen şapkası takılıysa varsayılan şapka yerine geçer
	if not replaces_hat:
		var drew_costume_hat = draw_costume_headgear(c, costume_id, bw, bh)
		if not drew_costume_hat:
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

	# Aksesuar en üstte çizilir (atkı dikey hıza göre dalgalanır)
	if accessory_id:
		draw_accessory(c, accessory_id, bw, bh, phase, vy)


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


## Oyun içindeki iz parçacıklarını çizer.
## Katlardan ÖNCE çağrılır ki platformlar her zaman net görünsün.
static func draw_trail_particles(c: Cv, trail, trail_id, cam_y, alpha = 1):
	if (not trail_id) or (not trail):
		return
	c.save()
	for p in trail.pool:
		if not p.alive:
			continue
		var life = max(0, min(1, p.life))
		var x = p.px + (p.x - p.px) * alpha
		var y = p.py + (p.y - p.py) * alpha - cam_y
		var r = p.r * (0.55 + life * 0.45)

		if trail_id == "kar-izi":
			c.global_alpha = life * 0.55
			draw_snowflake(c, x, y, r)
		elif trail_id == "alev-izi":
			c.global_alpha = life * 0.52
			c.fill_style = "#ffd166" if life > 0.55 else ("#ff7b29" if life > 0.25 else "#e63946")
			c.begin_path()
			c.move_to(x, y - r * 1.2)
			c.line_to(x + r * 0.75, y)
			c.line_to(x, y + r * 0.9)
			c.line_to(x - r * 0.75, y)
			c.close_path()
			c.fill()
		elif trail_id == "yildiz-izi":
			c.global_alpha = life * 0.6
			c.fill_style = "#c4b5fd" if p.alt else "#ffd700"
			draw_four_point_star(c, x, y, r * 1.25, p.rot + (1 - life) * 1.4)
	c.restore()


## Mağaza kartı ve paylaşım kartı için hareketli iz önizlemesi.
static func draw_trail_preview(c: Cv, x, y, trail_id, time_ms = 0, scale = 1):
	if not trail_id:
		return
	c.save()
	c.translate(x, y)
	c.scale(scale, scale)

	var t = time_ms / 1000.0
	for i in range(6):
		var k = fmod(i / 6.0 + fmod(t * 0.45, 1), 1)
		var px = -24 + k * 44
		var py = 12 - sin(k * PI) * 20 + (-4 if i % 2 == 0 else 5)
		var fade = sin(k * PI)
		var r = 3.2 + fade * 2.2

		if trail_id == "kar-izi":
			c.global_alpha = 0.25 + fade * 0.65
			draw_snowflake(c, px, py, r)
		elif trail_id == "alev-izi":
			c.global_alpha = 0.25 + fade * 0.65
			c.fill_style = "#ffd166" if i % 2 == 0 else "#ff6b35"
			c.begin_path()
			c.move_to(px, py - r * 1.2)
			c.line_to(px + r * 0.7, py)
			c.line_to(px, py + r * 0.85)
			c.line_to(px - r * 0.7, py)
			c.close_path()
			c.fill()
		elif trail_id == "yildiz-izi":
			c.global_alpha = 0.25 + fade * 0.7
			c.fill_style = "#ffd700" if i % 2 == 0 else "#c4b5fd"
			draw_four_point_star(c, px, py, r * 1.2, t * 2 + i)
	c.restore()
