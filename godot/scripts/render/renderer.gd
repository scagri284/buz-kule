class_name Renderer
extends RefCounted

## Çizim katmanı. Oyun durumunu okur, hiçbir şeyini değiştirmez.
## 
## Mantıksal çözünürlük sabit (400x700); gerçek piksel boyutu cihaza göre
## ölçekleniyor. Böylece fizik her ekranda birebir aynı davranıyor —
## bir telefonda daha kolay, tablette daha zor olmuyor.
const NOVA_SHEET = preload("res://assets/textures/frost_nova.png")
const NOVA_W = 160
const NOVA_H = 88
const NOVA_UP = 80  # resimde kat yüzeyinin üstünde kalan pay
const NOVA_FLASH_FRAMES = 3

# up: resimde efekt noktasının üstünde kalan pay, cols: sayfadaki sütun sayısı
const BURST_SHEETS = {
	"shatter": { "tex": preload("res://assets/textures/floor_shatter.png"), "w": 112, "h": 160, "up": 40, "cols": 12 },
	"dust": { "tex": preload("res://assets/textures/landing_dust.png"), "w": 160, "h": 53, "up": 44, "cols": 9 },
	"confetti": { "tex": preload("res://assets/textures/confetti.png"), "w": 336, "h": 180, "up": 156, "cols": 6 },
}
const CONFETTI_Y = 300  # konfetinin ekranda fırladığı yükseklik

var ctx
var textures


func _init(cv):
	ctx = cv
	textures = Textures.create_textures()


func begin(shake):
	var c = ctx
	c.save()
	if shake > 0.2:
		c.translate((randf() - 0.5) * shake, (randf() - 0.5) * shake)

func end():
	ctx.restore()

func backdrop(theme, cam_y, intensity):
	var c = ctx
	var g = c.create_linear_gradient(0, 0, 0, Config.H)
	g.add_color_stop(0, theme.sky[0])
	g.add_color_stop(0.55, theme.sky[1])
	g.add_color_stop(1, theme.sky[2])
	c.fill_style = g
	c.fill_rect(0, 0, Config.W, Config.H)

	var now = Util.now() / 1000.0

	# 1) Alaca bölgesinde dalgalanan Kuzey Işıkları (Aurora)
	if theme.name == "Alaca":
		c.save()
		for b in range(2):
			c.begin_path()
			var base_y = 120 + b * 95
			c.move_to(Config.WALL, base_y)
			var x = Config.WALL
			while x <= Config.W - Config.WALL:
				var y = base_y + sin(x * 0.018 + now * (0.7 + b * 0.3) + b) * 24
				c.line_to(x, y)
				x += 28
			c.line_to(Config.W - Config.WALL, base_y + 80)
			c.line_to(Config.WALL, base_y + 80)
			c.close_path()
			var ag = c.create_linear_gradient(0, base_y - 24, 0, base_y + 80)
			ag.add_color_stop(0, "rgba(125,249,212,0.09)" if b == 0 else "rgba(185,174,252,0.08)")
			ag.add_color_stop(1, "rgba(0,0,0,0)")
			c.fill_style = ag
			c.fill()
		c.restore()

	# 2) Yükseldikçe değişen gökyüzü paralaksı: önce karlı dağ zirveleri, sonra bulutlar, üstte yıldızlar
	var alt_progress = max(0, min(1, -cam_y / 14000.0))  # ~0..225 kat arası yumuşak geçiş
	c.save()
	# Uzak karlı dağ silüetleri (alt katlarda pencerelerin arkasından seçilir)
	if alt_progress < 0.55:
		var m_alpha = (1 - alt_progress / 0.55) * 0.24
		var m_off = fmod(-cam_y * 0.04, 260)
		c.global_alpha = m_alpha
		c.cached("mountains", 0, m_off * 0.4, func(k):
			k.fill_style = Cv.rgba(145, 205, 232, 1)
			k.begin_path()
			k.move_to(Config.WALL, Config.H + 110)
			k.line_to(Config.WALL, Config.H - 155)
			k.line_to(Config.WALL + 72, Config.H - 230)
			k.line_to(Config.WALL + 148, Config.H - 172)
			k.line_to(Config.W / 2.0 + 34, Config.H - 265)
			k.line_to(Config.W - Config.WALL - 62, Config.H - 188)
			k.line_to(Config.W - Config.WALL, Config.H - 220)
			k.line_to(Config.W - Config.WALL, Config.H + 110)
			k.close_path()
			k.fill())
		c.global_alpha = 1
	# Orta irtifada yumuşak süzülen bulut şeritleri
	if alt_progress > 0.12 and alt_progress < 0.85:
		var cl_alpha = sin(min(1, (alt_progress - 0.12) / 0.73) * PI) * 0.14
		c.fill_style = Cv.rgba(205, 236, 252, cl_alpha)
		for i in range(4):
			var cx = Config.WALL + (fmod(i * 115 + now * (8 + i * 2), Config.W - Config.WALL * 2 + 120) - 60)
			var cy = fmod(fmod(i * 170 - cam_y * 0.09, Config.H + 140) + Config.H + 140, Config.H + 140) - 70
			c.begin_path()
			c.ellipse(cx, cy, 62 + i * 10, 14 + i % 2 * 5, 0, 0, PI * 2)
			c.fill()
	c.restore()

	# 3) Parallax kule mimarisi — yüksek kemerli pencereler, iç gölge ve sütunlar
	var arch_step = 210
	var arch_off = fmod(fmod(-cam_y * 0.16, arch_step) + arch_step, arch_step)
	c.save()
	# Hafif taş/buz arka plan dokusu
	if Util.g(textures, "grain_pattern"):
		c.save()
		c.translate(0, fmod(fmod(-cam_y * 0.12, 64) + 64, 64))
		c.fill_style = textures.grain_pattern
		c.fill_rect(0, -64, Config.W, Config.H + 128)
		c.restore()

	# Kenar sütunları ve yan gölgeleri
	c.cached("columns", 0, 0, func(k):
		k.fill_style = "rgba(255,255,255,0.03)"
		k.fill_rect(Config.WALL + 14, 0, 12, Config.H)
		k.fill_rect(Config.W - Config.WALL - 26, 0, 12, Config.H)
		k.fill_style = "rgba(0,0,0,0.18)"
		k.fill_rect(Config.WALL + 26, 0, 5, Config.H)
		k.fill_rect(Config.W - Config.WALL - 31, 0, 5, Config.H))

	var ay = -arch_step + arch_off
	while ay < Config.H + arch_step:
		c.cached("window", 0, ay, _window)
		ay += arch_step
	c.restore()

	# 3) Paralaks yıldız alanı
	c.global_alpha = 0.08 + intensity * 0.1
	c.cached("stars", 0, -fmod(cam_y * 0.25, 60), _stars)
	c.global_alpha = 1

	# 4) Bölgeye özgü yumuşak atmosfer parçacıkları (kar / kor / toz)
	c.save()
	var is_red = theme.name == "Kızıl"
	var is_gold = theme.name == "Kavuk"
	c.fill_style = "rgba(255,155,95,0.28)" if is_red else ("rgba(255,215,120,0.22)" if is_gold else "rgba(215,245,255,0.22)")
	for i in range(18):
		var seed = i * 97 + 13
		var speed_y = -24 if is_red else 20  # Kızıl bölgede korlar yukarı süzülür
		var x = Config.WALL + fmod(seed * 31 + sin(now * 0.8 + i) * 18, Config.W - Config.WALL * 2)
		var raw_y = fmod(seed * 53 + now * speed_y - cam_y * 0.35, Config.H + 40)
		var y = fmod(raw_y + Config.H + 40, Config.H + 40) - 20
		var r = 1.3 + i % 3 * 0.6
		c.begin_path()
		c.arc(x, y, r, 0, PI * 2)
		c.fill()
	c.restore()

## Ortada yüksek sivri kule penceresi + yumuşak iç gölge
func _window(c):
	var pw = 92
	var ph = 112
	var px = Config.W / 2.0 - pw / 2.0
	c.begin_path()
	c.move_to(px, ph)
	c.line_to(px, 42)
	c.arc(Config.W / 2.0, 42, pw / 2.0, PI, 0)
	c.line_to(px + pw, ph)
	c.close_path()
	var wg = c.create_linear_gradient(0, 0, 0, ph)
	wg.add_color_stop(0, "rgba(0,0,0,0.22)")
	wg.add_color_stop(0.65, "rgba(255,255,255,0.035)")
	wg.add_color_stop(1, "rgba(255,255,255,0.06)")
	c.fill_style = wg
	c.fill()
	c.stroke_style = "rgba(255,255,255,0.06)"
	c.line_width = 1.2
	c.stroke()


func _stars(c):
	c.fill_style = "#ffffff"
	var gy = -60
	while gy < Config.H + 60:
		var gx = 0
		while gx < Config.W:
			var jx = fmod(gx * 37 + gy * 11, 43)
			var jy = fmod(gx * 17 + gy * 29, 37)
			c.fill_rect(gx + jx * 0.9, gy + jy * 0.8, 2, 2)
			gx += 60
		gy += 60


## Kule içinde oyuncunun rekor katını gösteren canlı altın eşik çizgisi.
func record_line(record_floor, broken, cam_y, mode = "classic"):
	if (not record_floor) or record_floor <= 0:
		return
	var y = Tower.floor_y(record_floor) - cam_y
	if y < -28 or y > Config.H + 28:
		return

	var c = ctx
	c.save()
	var col = "#7ef5b5" if broken else "#ffd166"

	c.cached(["record", broken], 0, y, func(k):
		# Hafif altın şerit parlaklığı
		k.fill_style = "rgba(126,245,181,0.08)" if broken else "rgba(255,209,102,0.09)"
		k.fill_rect(Config.WALL, -6, Config.W - Config.WALL * 2, 12)
		# Kesikli rekor çizgisi
		k.stroke_style = col
		k.global_alpha = 0.78
		k.line_width = 1.5
		k.set_line_dash([7, 5])
		k.begin_path()
		k.move_to(Config.WALL + 2, 0)
		k.line_to(Config.W - Config.WALL - 2, 0)
		k.stroke())

	# Sağ üstte net etiket
	c.global_alpha = 0.95
	c.font = "700 11px 'Barlow Condensed', 'Arial Narrow', sans-serif"
	c.text_align = "right"
	var text = "✓ REKOR GEÇİLDİ!" if broken else ("★ GÜNÜN REKORU · " + Util.s(record_floor) + ". KAT" if mode == "daily" else "★ REKOR · " + Util.s(record_floor) + ". KAT")
	c.fill_style = col
	c.fill_text(text, Config.W - Config.WALL - 6, y - 6)
	c.restore()

func walls(theme, cam_y):
	var c = ctx
	c.fill_style = theme.wall
	c.fill_rect(0, 0, Config.WALL, Config.H)
	c.fill_rect(Config.W - Config.WALL, 0, Config.WALL, Config.H)

	# Prosedürel taş/buz tuğla dokusu dünya koordinatında kayar
	if Util.g(textures, "wall_pattern"):
		var tile_h = 52
		var off = fmod(fmod(-cam_y, tile_h) + tile_h, tile_h)
		c.cached("bricks", 0, off - tile_h, func(k):
			k.fill_style = textures.wall_pattern
			k.fill_rect(0, 0, Config.WALL, Config.H + tile_h * 2)
			k.fill_rect(Config.W - Config.WALL, 0, Config.WALL, Config.H + tile_h * 2))
	c.cached("wall-edges", 0, 0, _wall_edges)

	# Duvarlara aralıklarla gömülü titreyen kule meşaleleri ve küçük buz sarkıtları
	var now = Util.now() / 1000.0
	var torch_step = 260
	var first_idx = int(floor((cam_y - 80) / float(torch_step)))
	var last_idx = int(ceil((cam_y + Config.H + 80) / float(torch_step)))
	c.save()
	for idx in range(first_idx, last_idx + 1):
		var sy = idx * torch_step - cam_y
		var is_left = (idx % 2 + 2) % 2 == 0
		var tx = Config.WALL + 6 if is_left else Config.W - Config.WALL - 6
		var flicker = 0.85 + sin(now * 9 + idx * 2.1) * 0.15

		# Duvar meşalesinin sıcak ışık halesi
		var tg = c.create_radial_gradient(tx, sy - 6, 1, tx, sy - 6, 26 * flicker)
		tg.add_color_stop(0, "rgba(255,190,85,0.28)")
		tg.add_color_stop(0.55, "rgba(255,120,40,0.09)")
		tg.add_color_stop(1, "rgba(255,100,20,0)")
		c.fill_style = tg
		c.begin_path()
		c.arc(tx, sy - 6, 26 * flicker, 0, PI * 2)
		c.fill()

		# Demir meşale tutacağı
		c.stroke_style = "#263646"
		c.line_width = 2
		c.begin_path()
		c.move_to(Config.WALL if is_left else Config.W - Config.WALL, sy + 2)
		c.line_to(tx, sy - 2)
		c.stroke()

		# Titreyen küçük alev damlası
		c.fill_style = "#ff9f1c"
		c.begin_path()
		c.ellipse(tx, sy - 6, 2.4 * flicker, 4.2 * flicker, 0, 0, PI * 2)
		c.fill()
		c.fill_style = "#fff3b0"
		c.begin_path()
		c.arc(tx, sy - 5, 1.4, 0, PI * 2)
		c.fill()
	c.restore()

func _wall_edges(c):
	# Duvarların iç kenar parlaması
	c.fill_style = "rgba(255,255,255,.13)"
	c.fill_rect(Config.WALL - 2, 0, 2, Config.H)
	c.fill_rect(Config.W - Config.WALL, 0, 2, Config.H)

	# Duvarların kule içine düşürdüğü yumuşak derinlik gölgesi (ambient occlusion)
	var left_sh = c.create_linear_gradient(Config.WALL, 0, Config.WALL + 18, 0)
	left_sh.add_color_stop(0, "rgba(0,0,0,0.42)")
	left_sh.add_color_stop(1, "rgba(0,0,0,0)")
	c.fill_style = left_sh
	c.fill_rect(Config.WALL, 0, 18, Config.H)

	var right_sh = c.create_linear_gradient(Config.W - Config.WALL, 0, Config.W - Config.WALL - 18, 0)
	right_sh.add_color_stop(0, "rgba(0,0,0,0.42)")
	right_sh.add_color_stop(1, "rgba(0,0,0,0)")
	c.fill_style = right_sh
	c.fill_rect(Config.W - Config.WALL - 18, 0, 18, Config.H)


func _ground(c):
	var g_style = Config.floor_style_for(0)
	c.fill_style = g_style.body
	c.fill_rect(0, 0, Config.W, Config.H + 60)
	# Zemin taş blok dokusu
	if Util.g(textures, "ground_pattern"):
		c.fill_style = textures.ground_pattern
		c.fill_rect(0, 0, Config.W, Config.H + 60)
	# Zemin üst ince kar/taş şeridi ve yumuşak alt gölge
	c.fill_style = g_style.top[0]
	c.fill_rect(0, 0, Config.W, 2.5)
	c.fill_style = g_style.top[1]
	c.fill_rect(0, 2.5, Config.W, 3.5)
	var g_sh = c.create_linear_gradient(0, 6, 0, 24)
	g_sh.add_color_stop(0, "rgba(0,0,0,0.34)")
	g_sh.add_color_stop(1, "rgba(0,0,0,0)")
	c.fill_style = g_sh
	c.fill_rect(0, 6, Config.W, 18)

	c.fill_style = "rgba(219,238,247,.38)"
	c.font = "600 13px 'Barlow Condensed', 'Arial Narrow', sans-serif"
	c.text_align = "center"
	c.fill_text("HIZLAN, SONRA ZIPLA", Config.W / 2.0, 36)


## Katın gövdesi; sol üst köşesi (0, 0).
func _floor_body(c, f, urgent):
	var h = 13
	# Platformun arka plana düşürdüğü yumuşak derinlik gölgesi
	c.fill_style = "rgba(0,0,0,0.34)"
	round_rect(c, 3, 6, f.w, h + 2, 4)
	c.fill()
	c.fill_style = "rgba(0,0,0,0.16)"
	round_rect(c, 6, 10, f.w - 2, h, 5)
	c.fill()

	if f.kind == "spring":
		# Yaylı Buz: parlak altın-turkuaz şerit ve yukarı oklar
		c.fill_style = "#1b4965"
		c.fill_rect(0, 0, f.w, h)
		var sg = c.create_linear_gradient(0, 0, 0, 7)
		sg.add_color_stop(0, "#fff3b0")
		sg.add_color_stop(0.5, "#ffd166")
		sg.add_color_stop(1, "#ff9f1c")
		c.fill_style = sg
		c.fill_rect(0, 0, f.w, 7)
		c.fill_style = "rgba(0,0,0,.35)"
		c.fill_rect(0, h - 3, f.w, 3)

		# Yukarı fırlatma işaretleri
		c.fill_style = "#102438"
		var count = max(2, int(floor(f.w / 34.0)))
		for i in range(count):
			var ax = (i + 0.5) * f.w / float(count)
			c.begin_path()
			c.move_to(ax, 1.5)
			c.line_to(ax + 4, 6)
			c.line_to(ax - 4, 6)
			c.close_path()
			c.fill()
	elif f.kind == "cracked":
		# Çatlak Buz: açık kırılgan buz rengi + kristal doku + belirgin çatlak çizgileri
		c.fill_style = "#5a3240" if urgent else "#2d5d7b"
		c.fill_rect(0, 0, f.w, h)
		c.fill_style = "#ffccd5" if urgent else "#e0f7ff"
		c.fill_rect(0, 0, f.w, 6)
		if Util.g(textures, "ice_pattern"):
			c.save()
			c.translate(0, 0)
			c.fill_style = textures.ice_pattern
			c.fill_rect(0, 0, f.w, h - 2)
			c.restore()
		c.fill_style = "rgba(0,0,0,.35)"
		c.fill_rect(0, h - 3, f.w, 3)

		# Zikzak çatlak çizgileri
		c.stroke_style = "#ff5a5f" if urgent else "#0b2545"
		c.line_width = 1.4
		c.begin_path()
		var segs = max(2, int(floor(f.w / 32.0)))
		for i in range(1, segs + 1):
			var cx = i * f.w / float(segs + 1)
			c.move_to(cx - 4, 0)
			c.line_to(cx + 2, 5)
			c.line_to(cx - 2, h - 1)
		c.stroke()
	elif f.kind == "moving":
		# Kayar Kat: mor-mavi metalik ray + kristal doku ve kenar yön işaretleri
		c.fill_style = "#3c366b"
		c.fill_rect(0, 0, f.w, h)
		var mg = c.create_linear_gradient(0, 0, 0, 6)
		mg.add_color_stop(0, "#e2dcff")
		mg.add_color_stop(1, "#9b8afb")
		c.fill_style = mg
		c.fill_rect(0, 0, f.w, 6)
		if Util.g(textures, "ice_pattern"):
			c.save()
			c.translate(0, 0)
			c.fill_style = textures.ice_pattern
			c.fill_rect(0, 0, f.w, h - 2)
			c.restore()
		c.fill_style = "rgba(0,0,0,.40)"
		c.fill_rect(0, h - 3, f.w, 3)

		# Yan ok noktaları
		c.fill_style = "#ffffff"
		c.fill_rect(4, 2, 4, 2)
		c.fill_rect(f.w - 8, 2, 4, 2)
	else:
		# Her 15 katta bir değişen taban malzemesi (Kaya → Ahşap → Buz → Kristal → Çelik → Obsidyen → Mermer)
		var st = Config.floor_style_for(f.n)
		c.fill_style = st.body
		c.fill_rect(0, 0, f.w, h)

		var g = c.create_linear_gradient(0, 0, 0, h)
		g.add_color_stop(0, st.top[0])
		g.add_color_stop(0.35, st.top[1])
		g.add_color_stop(1, st.top[2])
		c.fill_style = g
		c.fill_rect(0, 0, f.w, 6)

		# Malzemeye özel prosedürel yüzey dokusu
		var pat = Util.g(textures, "stone_pattern") if st.id == "stone" or st.id == "obsidian" else (Util.g(textures, "wood_pattern") if st.id == "wood" else (Util.g(textures, "steel_pattern") if st.id == "steel" else Util.g(textures, "ice_pattern")))
		if pat:
			c.save()
			c.translate(0, 0)
			c.fill_style = pat
			c.fill_rect(0, 0, f.w, h - 2)
			c.restore()

		# Üst kenarda ince ışık şeridi
		c.fill_style = "rgba(255,130,80,0.30)" if st.id == "obsidian" else "rgba(255,255,255,0.36)"
		c.fill_rect(1, 0, f.w - 2, 1.4)

		c.fill_style = "rgba(0,0,0,.40)"
		c.fill_rect(0, h - 3, f.w, 3)

		# Malzemeye özgü küçük ayırt edici detaylar
		if st.id == "wood":
			# Kalas uçlarında küçük çivi başları
			c.fill_style = "#2b1b10"
			c.fill_rect(6, 4, 2.2, 2.2)
			c.fill_rect(f.w - 8.2, 4, 2.2, 2.2)
		elif st.id == "steel":
			# Perçin noktaları
			c.fill_style = "rgba(225,245,255,0.65)"
			var rx = 8
			while rx < f.w - 6:
				c.fill_rect(rx, 7.5, 2, 2)
				rx += 22
		elif st.id == "obsidian":
			# Alt kenarda parlayan kızıl kor şeridi
			c.fill_style = "rgba(255,107,53,0.75)"
			c.fill_rect(6, h - 2.2, f.w - 12, 1.8)
		elif st.id == "marble":
			# Altın şerit süsü
			c.fill_style = "rgba(255,209,102,0.85)"
			c.fill_rect(2, 5.5, f.w - 4, 1.6)
		elif st.id == "ice" or st.id == "crystal":
			# Alt kenarda ince buz/kristal sarkıtları
			c.fill_style = st.top[2]
			c.global_alpha = 0.58
			var icicles = min(4, int(floor(f.w / 36.0)))
			for i in range(icicles):
				var ix = 14 + (f.n * 29 + i * 37) % max(8, int(floor(f.w - 28)))
				var il = 3 + (f.n + i) % 4
				c.begin_path()
				c.move_to(ix - 2.5, h)
				c.line_to(ix, h + il)
				c.line_to(ix + 2.5, h)
				c.close_path()
				c.fill()
			c.global_alpha = 1


func floors(tower, theme, cam_y):
	var c = ctx
	for f in tower.floors:
		if f.broken:
			continue
		var y = f.y - cam_y
		if y < -40 or y > Config.H + 46:
			continue

		if f.ground:
			c.cached("ground", 0, y, _ground)
			continue

		var h = 13
		var shake_x = (randf() - 0.5) * 4 if f.kind == "cracked" and f.cracking else 0
		var bounce_y = _floor_bounce(f)
		var fx = f.x + shake_x
		var fy = y + bounce_y

		var urgent = f.kind == "cracked" and f.cracking and 1 - f.crack_timer / 38.0 > 0.5
		c.cached([f.n, f.kind, f.w, urgent], fx, fy, _floor_body.bind(f, urgent))

		if Util.g(f, "safe_continue"):
			# Devam etme sonrası güvenli geniş kat parlaması
			c.fill_style = "rgba(255,217,138,.9)"
			c.fill_rect(fx, fy - 2, f.w, 2.5)

		# Her 50. katta duvarlar arasına uzanan görkemli Zirve Kemeri + sallanan bayraklar
		if f.n > 0 and f.n % 50 == 0:
			var now = Util.now() / 1000.0
			c.save()
			# Üst kemer kirişi
			var arch_y = fy - 48
			c.stroke_style = "rgba(255,209,102,0.42)"
			c.line_width = 2.4
			c.begin_path()
			c.move_to(Config.WALL, fy)
			c.line_to(Config.WALL, arch_y + 14)
			c.quadratic_curve_to(Config.W / 2.0, arch_y - 18, Config.W - Config.WALL, arch_y + 14)
			c.line_to(Config.W - Config.WALL, fy)
			c.stroke()

			# İki küçük sallanan kule bayrağı
			var sway = sin(now * 3.2 + f.n) * 3
			for side in [-1, 1]:
				var bx = Config.WALL + 24 if side < 0 else Config.W - Config.WALL - 24
				var by = arch_y + 8
				c.fill_style = "rgba(255,179,71,0.78)"
				c.begin_path()
				c.move_to(bx - 5, by)
				c.line_to(bx + 5, by)
				c.line_to(bx + sway, by + 18)
				c.close_path()
				c.fill()

			# Altın eşik şeridi ve Zirve Kemeri yazısı
			c.fill_style = "rgba(255,209,102,0.92)"
			c.fill_rect(fx, fy - 2.5, f.w, 2.5)
			c.font = "700 11.5px 'Barlow Condensed', 'Arial Narrow', sans-serif"
			c.text_align = "center"
			c.fill_style = "#ffe599"
			c.fill_text("★ " + Util.s(f.n) + ". KAT · ZİRVE KEMERİ (" + Util.upper(Config.floor_style_for(f.n).name) + ")", Config.W / 2.0, arch_y + 4)
			c.restore()
		elif f.n > 0 and f.n % Config.FLOOR_STYLE_STEP == 0:
			var st = Config.floor_style_for(f.n)
			c.fill_style = st.accent
			c.global_alpha = 0.85
			c.fill_rect(fx, fy - 1.5, f.w, 1.5)
			c.font = "700 10px 'Barlow Condensed', 'Arial Narrow', sans-serif"
			c.text_align = "left"
			c.fill_text(Util.s(f.n) + ". KAT · " + Util.upper(st.name), fx + 2, fy - 6)
			c.global_alpha = 1


static func _floor_bounce(f):
	return ((Util.either(Util.g(f, "spring_bounce"), 0)) * 4 if f.kind == "spring" else 0) + (Util.either(Util.g(f, "land_dip"), 0))


## Altın ve coinler. Buz patlaması örtmesin diye katlardan ayrı, ondan sonra çizilir.
func pickups(tower, cam_y):
	var c = ctx
	# Blok üstündeki toplanabilir altın ve coin çizimi + zemin gölgesi
	for f in tower.floors:
		if f.broken or f.ground or not f.pickup or f.pickup.collected:
			continue
		var y = f.y - cam_y
		if y < -40 or y > Config.H + 46:
			continue
		draw_pickup(c, f.pickup, cam_y, y + _floor_bounce(f))

	# Havada kavisli 3'lü altın/coin yayları
	if tower.arcs:
		for arc in tower.arcs:
			var ay = arc.y - cam_y
			if ay < -60 or ay > Config.H + 60:
				continue
			var any_left = arc.items.any(func(p): return not p.collected)
			if not any_left:
				continue

			# Kavis rehber çizgisi (çok hafif altın nokta çizgi)
			var a0 = arc.items[0]
			var a1 = arc.items[1]
			var a2 = arc.items[2]
			var bend = [a1.x - a0.x, a1.y - a0.y - 12, a2.x - a0.x, a2.y - a0.y]
			c.cached(bend, a0.x, a0.y - cam_y, func(k):
				k.stroke_style = "rgba(255,215,0,0.18)"
				k.line_width = 1.2
				k.set_line_dash([4, 5])
				k.begin_path()
				k.move_to(0, 0)
				k.quadratic_curve_to(bend[0], bend[1], bend[2], bend[3])
				k.stroke())

			for p in arc.items:
				if not p.collected:
					draw_pickup(c, p, cam_y)

	# Buz Şahini'nin havaya bıraktığı altın yağmuru parçaları
	if tower.bonus_drops:
		for p in tower.bonus_drops:
			if p.collected:
				continue
			var py = p.y - cam_y
			if py < -40 or py > Config.H + 40:
				continue
			draw_pickup(c, p, cam_y)

func speed_lines(lines, cam_y):
	var c = ctx
	c.stroke_style = "rgba(255,217,138,.55)"
	c.line_width = 2
	for s in lines.items:
		c.global_alpha = s.life * 0.8
		c.begin_path()
		c.move_to(s.x, s.y - cam_y)
		c.line_to(s.x + s.len * s.dir, s.y - cam_y)
		c.stroke()
	c.global_alpha = 1

func particles(particles, cam_y, alpha):
	var c = ctx
	for p in particles.pool:
		if not p.alive:
			continue
		c.global_alpha = max(0, p.life)
		c.fill_style = p.color
		var x = p.px + (p.x - p.px) * alpha
		var y = p.py + (p.y - p.py) * alpha
		c.fill_rect(x - p.r / 2.0, y - cam_y - p.r / 2.0, p.r, p.r)
	c.global_alpha = 1

## Kozmetik izini katlardan önce çizer; böylece platformlar asla kapanmaz.
func trail(trail, trail_id, cam_y, alpha):
	CosmeticArt.draw_trail_particles(ctx, trail, trail_id, cam_y, alpha)

## Genişleyen şok dalgası / halka efektleri.
func shockwaves(shockwaves, cam_y):
	if not shockwaves:
		return
	var c = ctx
	c.save()
	for s in shockwaves.pool:
		if not s.alive:
			continue
		c.global_alpha = max(0, s.life * 0.72)
		c.stroke_style = s.color
		c.line_width = s.line_w * (0.4 + s.life * 0.6)
		c.begin_path()
		c.ellipse(s.x, s.y - cam_y, s.r, s.r * s.scale_y, 0, 0, PI * 2)
		c.stroke()
	c.restore()

## Buz patlaması. Kristaller katın kenarından taşmasın diye resim kat genişliğinde kesilir.
## steady: parlama kapalıysa ilk beyaz kareler atlanır.
func frost_nova(nova, cam_y, steady = false):
	if nova.floor_ == null:
		return
	var i = int(nova.age / float(nova.TICKS))
	if steady and i < NOVA_FLASH_FRAMES:
		return
	var f = nova.floor_
	var y = f.y - cam_y
	if y < -20 or y > Config.H + NOVA_UP:
		return
	var left = f.x + nova.dx - NOVA_W / 2.0
	var from = max(0, f.x - left)
	var to = min(NOVA_W, f.x + f.w - left)
	if to <= from:
		return
	var src = Rect2(i % 8 * NOVA_W + from, int(i / 8.0) * NOVA_H, to - from, NOVA_H)
	ctx.draw_sprite(NOVA_SHEET, src, left + from, y - NOVA_UP)


## Hazır kareli efektlerden istenen türü çizer.
func bursts(bursts, kind, cam_y):
	var s = BURST_SHEETS[kind]
	var k = bursts.KINDS[kind]
	for b in bursts.items:
		if b.kind != kind:
			continue
		var x = b.x
		var y = b.y - cam_y
		var from = 0
		var to = s.w
		if kind == "confetti":
			x = Config.W / 2.0
			y = CONFETTI_Y
		if b.floor_:
			# Toz katın kenarından taşmasın
			x = b.floor_.x + b.dx
			from = max(0, b.floor_.x - x + s.w / 2.0)
			to = min(s.w, b.floor_.x + b.floor_.w - x + s.w / 2.0)
		if to <= from or y - s.up > Config.H or y - s.up + s.h < 0:
			continue
		var i = b.variant * k.frames + int(b.age / float(k.ticks))
		var src = Rect2(i % s.cols * s.w + from, int(i / float(s.cols)) * s.h, to - from, s.h)
		ctx.draw_sprite(s.tex, src, x - s.w / 2.0 + from, y - s.up)


## Yüksek aksiyon anlarında oyuncunun arkasında kalan hayalet silüetler.
func afterimages(afterimages, cam_y):
	if not afterimages:
		return
	var c = ctx
	c.save()
	for g in afterimages.pool:
		if not g.alive:
			continue
		var bw = 22 / float(g.squash)
		var bh = 30 * g.squash
		c.save()
		c.translate(g.x, g.y - cam_y)
		c.scale(g.face, 1)
		if g.spin:
			c.rotate(g.spin)
		c.global_alpha = max(0, g.life * 0.24)
		c.fill_style = g.color
		round_rect(c, -bw * 0.36, -bh * 0.1, bw * 0.72, bh * 0.52, 4)
		c.fill()
		c.begin_path()
		c.arc(0, -bh * 0.32, bw * 0.48, 0, PI * 2)
		c.fill()
		c.restore()
	c.restore()

## Rekor veya bölge geçişinde kısa, yumuşak ışık parlaması.
func screen_flash(flash):
	if (not flash) or flash.alpha <= 0.005:
		return
	var c = ctx
	c.save()
	c.global_alpha = flash.alpha
	c.fill_style = flash.color
	c.fill_rect(0, 0, Config.W, Config.H)
	c.restore()

## Oyuncunun altındaki en yakın kata gerçek zamanlı iniş gölgesi düşürür.
## Hem 3D derinlik katar hem de havadayken tam nereye ineceğini görmeyi kolaylaştırır.
func player_drop_shadow(p, tower, cam_y, alpha):
	if not tower:
		return
	var px = p.render_x(alpha)
	var py = p.render_y(alpha)
	var feet_y = py + p.h / 2.0

	var best_floor = null
	var best_dist = 260
	for f in tower.floors:
		if f.broken:
			continue
		if px + p.w * 0.4 < f.x or px - p.w * 0.4 > f.x + f.w:
			continue
		var dist = f.y - feet_y
		if dist >= -4 and dist < best_dist:
			best_dist = dist
			best_floor = f
	if not best_floor:
		return

	var c = ctx
	var t = max(0, 1 - best_dist / 260.0)  # kata yaklaştıkça gölge koyulaşıp netleşir
	var rx = 5 + t * 8.5
	var ry = 1.6 + t * 2.2
	var sy = best_floor.y + (Util.either(Util.g(best_floor, "land_dip"), 0)) - cam_y + 1.5

	c.save()
	c.fill_style = Cv.rgba(0, 0, 0, 0.12 + t * 0.38)
	c.begin_path()
	c.ellipse(px, sy, rx, ry, 0, 0, PI * 2)
	c.fill()
	c.restore()

func player(p, cam_y, alpha, cosmetics = null, opts = {}):
	var c = ctx
	if Util.g(opts, "tower"):
		player_drop_shadow(p, Util.g(opts, "tower"), cam_y, alpha)
	var x = p.render_x(alpha)
	# Koşuda hafif dikey sekme + dururken sakin nefes alma animasyonu
	var is_running = p.on_ground and abs(p.vx) > 0.35
	var walk_bob = -abs(sin(p.run_phase)) * 2.2 if is_running else 0
	var breath = sin(Util.now() / 420.0) * 0.028 if p.on_ground and (not is_running) else 0
	# Üzerinde durduğu platform inişte hafif esnediyse ayaklar platforma yapışık kalsın
	var floor_dip = Util.either(Util.g(p.ground_floor, "land_dip"), 0) if p.on_ground and p.ground_floor else 0
	var y = p.render_y(alpha) - cam_y + walk_bob + floor_dip
	var sq = p.squash + breath
	var bw = p.w / float(sq)
	var bh = p.h * sq

	c.save()
	c.translate(x, y)

	# Buz Dalışı sırasında yukarı doğru keskin düşüş çizgileri
	if p.diving:
		c.stroke_style = "rgba(205,242,250,.72)"
		c.line_width = 2
		c.begin_path()
		c.move_to(-7, -bh * 0.55)
		c.line_to(-7, -bh * 1.25)
		c.move_to(0, -bh * 0.65)
		c.line_to(0, -bh * 1.45)
		c.move_to(7, -bh * 0.55)
		c.line_to(7, -bh * 1.25)
		c.stroke()

	c.scale(p.face, 1)
	# Havada takla varsa 360° dön; yoksa yatay hıza orantılı hafif öne eğilme
	if (Util.either(Util.g(p, "spin_angle"), 0)) > 0:
		c.rotate(p.spin_angle)
	else:
		var tilt = min(0.2, abs(p.vx) * 0.02)
		if tilt > 0.01:
			c.rotate(tilt)

	var look = Util.either(Util.g(p, "look"), { "body": "#e8543f", "skin": "#f5c9a0", "hat": "#2f6f8f", "hat_style": "cap" })
	var run = sin(p.run_phase) * 4.5 if p.on_ground else -3
	var mood = Util.either(Util.g(opts, "mood"), "falling" if p.vy > 11 and (not p.diving) else ("excited" if p.vy < -13 or Util.g(opts, "combo_active") else ("fast" if p.power > 0.6 else "normal")))
	var overdrive = (Util.either(Util.g(p, "wall_chain"), 0)) >= 2 and (Util.either(Util.g(p, "wall_chain_timer"), 0)) > 0

	CosmeticArt.draw_character_visual(c, look, cosmetics, bw, bh, {
		"run": run,
		"phase": p.run_phase,
		"mood": mood,
		"overdrive": overdrive,
		"vy": p.vy,
		"on_ground": p.on_ground,
		"diving": p.diving,
		"show_shadow": not Util.g(opts, "tower"),  # gerçek zamanlı zemin gölgesi çizildiyse ikiz gölge olmasın
	})

	c.restore()

	# Tek kullanımlık Buz Kalkanı aktifse oyuncunun etrafında ince, parlayan buz halkası
	if Util.g(opts, "has_shield"):
		var t = Util.now() / 360.0
		c.save()
		c.translate(x, y)
		c.stroke_style = "rgba(126,242,255,0.78)"
		c.line_width = 2
		c.begin_path()
		c.arc(0, -1, 21 + sin(t) * 1.4, 0, PI * 2)
		c.stroke()
		c.fill_style = "rgba(126,242,255,0.12)"
		c.fill()
		c.restore()

	# Buz Mıknatısı aktifse karakterin etrafında ince, dalgalanan çekim halkası
	if Util.g(opts, "magnet_active"):
		var t = Util.now() / 260.0
		c.save()
		c.translate(x, y)
		c.stroke_style = "rgba(212,179,255,0.62)"
		c.line_width = 1.6
		c.set_line_dash([5, 5])
		c.begin_path()
		c.arc(0, 0, 26 + sin(t) * 3, 0, PI * 2)
		c.stroke()
		c.set_line_dash([])
		c.restore()

	# Fever (10+ combo) aktifse karakterin etrafında dönen 3 canlı kıvılcım
	if Util.g(opts, "fever"):
		var t = Util.now() / 220.0
		c.save()
		c.translate(x, y)
		for i in range(3):
			var ang = t + i * PI * 2 / 3.0
			var ox = cos(ang) * 20
			var oy = sin(ang) * 14
			c.fill_style = "#ffd966" if i % 2 == 0 else "#7ef2ff"
			c.begin_path()
			c.arc(ox, oy, 2.2, 0, PI * 2)
			c.fill()
		c.restore()

	# Oyun başında karakterin kısa açılış repliği balonu
	var quote = Util.g(opts, "opening_quote")
	if quote and quote.text and quote.timer > 0:
		var fade = min(1, quote.timer / 24.0)
		c.save()
		c.global_alpha = fade
		c.font = "700 12px 'Barlow Condensed', 'Arial Narrow', sans-serif"
		var tw = c.measure_text(quote.text).width
		var pw = tw + 18
		var ph = 22
		var bx = max(Config.WALL + 6, min(Config.W - Config.WALL - pw - 6, x - pw / 2.0))
		var by = y - bh - 26
		c.fill_style = "rgba(11,26,42,0.88)"
		round_rect(c, bx, by, pw, ph, 9)
		c.fill()
		c.stroke_style = "rgba(168,229,240,0.45)"
		c.line_width = 1
		c.stroke()
		c.fill_style = "#ffd98a"
		c.text_align = "center"
		c.text_baseline = "middle"
		c.fill_text(quote.text, bx + pw / 2.0, by + ph / 2.0 + 0.5)
		c.restore()

## Dikey Rüzgâr Sütunları — katlardan önce çizilir ki platformları kapatmasın.
func updrafts(tower, cam_y):
	if not Util.size(Util.g(tower, "updrafts")):
		return
	var c = ctx
	var now = Util.now() / 1000.0

	c.save()
	for u in tower.updrafts:
		var y = u.y - cam_y
		if y + u.h < -30 or y > Config.H + 30:
			continue

		# Yumuşak turkuaz dikey hava sütunu
		var g = c.create_linear_gradient(0, y + u.h, 0, y)
		g.add_color_stop(0, "rgba(126,242,255,0.02)")
		g.add_color_stop(0.5, "rgba(126,242,255,0.11)")
		g.add_color_stop(1, "rgba(126,242,255,0.01)")
		c.fill_style = g
		c.fill_rect(u.x, y, u.w, u.h)

		# Sütun içinde yukarı akan rüzgâr çizgileri
		c.stroke_style = "rgba(190,250,255,0.42)"
		c.line_width = 1.6
		for i in range(4):
			var lx = u.x + 12 + i * 14
			var cycle = fmod(now * 95 + i * 48 + u.phase * 20, u.h)
			var ly = y + u.h - cycle
			var seg = min(26, ly - y)
			if seg > 4:
				c.begin_path()
				c.move_to(lx + sin(now * 4 + i) * 2.5, ly)
				c.line_to(lx - sin(now * 4 + i) * 2.5, ly - seg)
				c.stroke()
	c.restore()

## Kule içinde fırtınayı geri iten sıcak turuncu Ateş Fenerleri.
func lanterns(tower, cam_y):
	if not Util.size(Util.g(tower, "lanterns")):
		return
	var c = ctx
	var now = Util.now() / 240.0

	c.save()
	for l in tower.lanterns:
		if l.collected:
			continue
		var bob = sin(now + l.phase) * 2.5
		var x = l.x
		var y = l.y - cam_y + bob
		if y < -40 or y > Config.H + 40:
			continue

		var pulse = 0.85 + sin(now * 1.9 + l.phase) * 0.15

		# Geniş sıcak ışık halesi (buz kulede uzaktan hemen seçilir)
		var glow = c.create_radial_gradient(x, y, 2, x, y, 30 * pulse)
		glow.add_color_stop(0, "rgba(255,195,85,0.46)")
		glow.add_color_stop(0.55, "rgba(255,120,40,0.16)")
		glow.add_color_stop(1, "rgba(255,100,30,0)")
		c.fill_style = glow
		c.begin_path()
		c.arc(x, y, 30 * pulse, 0, PI * 2)
		c.fill()

		# Fener metal askı ve şapkası
		c.stroke_style = "#2b3947"
		c.line_width = 2
		c.begin_path()
		c.arc(x, y - 12, 3.5, PI, 0)
		c.stroke()
		c.fill_style = "#1d2a38"
		round_rect(c, x - 8, y - 10, 16, 4, 2)
		c.fill()
		round_rect(c, x - 7, y + 7, 14, 3.5, 2)
		c.fill()

		# Fener camı ve parlayan alev çekirdeği
		c.fill_style = "#ff9f1c"
		round_rect(c, x - 6.5, y - 6, 13, 13, 3)
		c.fill()
		c.fill_style = "#fff3b0"
		c.begin_path()
		c.ellipse(x, y + 0.5, 3.4 * pulse, 4.8 * pulse, 0, 0, PI * 2)
		c.fill()

		# Dış çerçeve çubukları
		c.stroke_style = "#1d2a38"
		c.line_width = 1.4
		round_rect(c, x - 6.5, y - 6, 13, 13, 3)
		c.stroke()
	c.restore()

## Tek kullanımlık Buz Kalkanı kristalleri (25+ kat).
func shields(tower, cam_y):
	if not Util.size(Util.g(tower, "shields")):
		return
	var c = ctx
	var now = Util.now() / 260.0

	c.save()
	for s in tower.shields:
		if s.collected:
			continue
		var bob = sin(now + s.phase) * 3
		var x = s.x
		var y = s.y - cam_y + bob
		if y < -40 or y > Config.H + 40:
			continue

		# Turkuaz dış ışıltı
		var g = c.create_radial_gradient(x, y, 2, x, y, 24)
		g.add_color_stop(0, "rgba(126,242,255,0.45)")
		g.add_color_stop(1, "rgba(126,242,255,0)")
		c.fill_style = g
		c.begin_path()
		c.arc(x, y, 24, 0, PI * 2)
		c.fill()

		# Kalkan silüeti
		c.fill_style = "#5fc8de"
		c.begin_path()
		c.move_to(x, y - 11)
		c.line_to(x + 9, y - 6)
		c.line_to(x + 8, y + 3)
		c.quadratic_curve_to(x, y + 12, x, y + 12)
		c.quadratic_curve_to(x, y + 12, x - 8, y + 3)
		c.line_to(x - 9, y - 6)
		c.close_path()
		c.fill()
		c.stroke_style = "#e6fcff"
		c.line_width = 1.6
		c.stroke()

		# İç parlak haç/parıltı
		c.fill_style = "#ffffff"
		c.fill_rect(x - 1.2, y - 5, 2.4, 9)
		c.fill_rect(x - 4, y - 1.5, 8, 2.2)
	c.restore()

## Hız Kapısı / Portal Çiftleri (45+ kat): bağlı iki dönen mor-turkuaz halka.
func portals(tower, cam_y):
	if not Util.size(Util.g(tower, "portals")):
		return
	var c = ctx
	var now = Util.now() / 1000.0

	c.save()
	for pair in tower.portals:
		var ay = pair.a.y - cam_y
		var by = pair.b.y - cam_y
		if max(ay, by) < -50 or min(ay, by) > Config.H + 50:
			continue

		# İki portal arasında çok ince bağlantı çizgisi (nereye çıkacağını hemen gösterir)
		c.stroke_style = "rgba(199,146,255,0.20)"
		c.line_width = 1.4
		c.set_line_dash([5, 6])
		c.begin_path()
		c.move_to(pair.a.x, ay)
		c.line_to(pair.b.x, by)
		c.stroke()
		c.set_line_dash([])

		for ring in [pair.a, pair.b]:
			var rx = ring.x
			var ry = ring.y - cam_y
			var pulse = 0.9 + sin(now * 5 + pair.phase) * 0.1

			var g = c.create_radial_gradient(rx, ry, 2, rx, ry, ring.r * 1.8)
			g.add_color_stop(0, "rgba(126,242,255,0.45)")
			g.add_color_stop(0.55, "rgba(199,146,255,0.32)")
			g.add_color_stop(1, "rgba(199,146,255,0)")
			c.fill_style = g
			c.begin_path()
			c.arc(rx, ry, ring.r * 1.8, 0, PI * 2)
			c.fill()

			# Dönen dış halka
			c.save()
			c.translate(rx, ry)
			c.rotate(now * 3.2)
			c.stroke_style = "#d4b3ff"
			c.line_width = 2.4
			c.begin_path()
			c.arc(0, 0, ring.r * pulse, 0, PI * 1.55)
			c.stroke()
			c.stroke_style = "#7ef2ff"
			c.line_width = 1.8
			c.begin_path()
			c.arc(0, 0, ring.r * 0.68, PI * 0.4, PI * 1.85)
			c.stroke()
			c.restore()
	c.restore()

## 10+ kat combo'da ekranın yan kenarlarında parlayan Coşku (Fever) aurası.
## steady: parlama kapalıysa aura yanıp sönmeden sabit durur.
func fever_aura(active, color = "#ffd98a", steady = false):
	if not active:
		return
	var c = ctx
	var pulse = 0.55 if steady else 0.55 + sin(Util.now() / 160.0) * 0.3
	c.save()
	var lg = c.create_linear_gradient(Config.WALL, 0, Config.WALL + 36, 0)
	lg.add_color_stop(0, color)
	lg.add_color_stop(1, "rgba(0,0,0,0)")
	c.global_alpha = 0.18 * pulse
	c.fill_style = lg
	c.fill_rect(Config.WALL, 0, 36, Config.H)

	var rg = c.create_linear_gradient(Config.W - Config.WALL, 0, Config.W - Config.WALL - 36, 0)
	rg.add_color_stop(0, color)
	rg.add_color_stop(1, "rgba(0,0,0,0)")
	c.fill_style = rg
	c.fill_rect(Config.W - Config.WALL - 36, 0, 36, Config.H)
	c.restore()

## 20. kattan sonra çıkan, 8 sn altın çeken Buz Mıknatısı kristalleri.
func magnets(tower, cam_y):
	if not Util.size(Util.g(tower, "magnets")):
		return
	var c = ctx
	var now = Util.now() / 240.0

	c.save()
	for m in tower.magnets:
		if m.collected:
			continue
		var bob = sin(now + m.phase) * 3
		var x = m.x
		var y = m.y - cam_y + bob
		if y < -40 or y > Config.H + 40:
			continue

		var g = c.create_radial_gradient(x, y, 2, x, y, 24)
		g.add_color_stop(0, "rgba(212,179,255,0.48)")
		g.add_color_stop(0.55, "rgba(255,209,102,0.18)")
		g.add_color_stop(1, "rgba(212,179,255,0)")
		c.fill_style = g
		c.begin_path()
		c.arc(x, y, 24, 0, PI * 2)
		c.fill()

		# U şekilli buz-altın mıknatıs gövdesi
		c.stroke_style = "#b98eff"
		c.line_width = 4.2
		c.line_cap = "round"
		c.begin_path()
		c.arc(x, y - 1, 7.5, PI, 0, true)
		c.stroke()

		# Üst altın mıknatıs kutupları
		c.fill_style = "#ffd166"
		c.fill_rect(x - 9.8, y - 8, 4.6, 5.5)
		c.fill_rect(x + 5.2, y - 8, 4.6, 5.5)
		c.fill_style = "#ffffff"
		c.fill_rect(x - 9.2, y - 8, 3.2, 1.8)
		c.fill_rect(x + 5.8, y - 8, 3.2, 1.8)
	c.restore()

## Her 75. katta üstten süzülüp altın yağmuru bırakan Buz Şahini.
func falcon(falcon, cam_y):
	if not falcon:
		return
	var c = ctx
	var x = falcon.x
	var y = falcon.y - cam_y
	var flap = sin(falcon.wing * 2.2) * 14

	c.save()
	c.translate(x, y)
	c.scale(falcon.dir, 1)

	# Sıcak altın-buz ışık halesi
	var g = c.create_radial_gradient(0, 0, 4, 0, 0, 38)
	g.add_color_stop(0, "rgba(255,224,130,0.40)")
	g.add_color_stop(0.6, "rgba(126,242,255,0.16)")
	g.add_color_stop(1, "rgba(126,242,255,0)")
	c.fill_style = g
	c.begin_path()
	c.arc(0, 0, 38, 0, PI * 2)
	c.fill()

	# Arka kanat
	c.fill_style = "#8fd9e8"
	c.begin_path()
	c.move_to(-4, -2)
	c.quadratic_curve_to(-18, -16 - flap * 0.6, -28, -4 - flap * 0.5)
	c.line_to(-10, 4)
	c.close_path()
	c.fill()

	# Gövde
	c.fill_style = "#eaf9ff"
	c.begin_path()
	c.ellipse(0, 0, 15, 6.5, -0.08, 0, PI * 2)
	c.fill()

	# Kuyruk tüyleri
	c.fill_style = "#5fc8de"
	c.begin_path()
	c.move_to(-12, 0)
	c.line_to(-24, -4)
	c.line_to(-22, 5)
	c.close_path()
	c.fill()

	# Ön büyük kanat (çırpma animasyonlu)
	c.fill_style = "#cdf2fa"
	c.begin_path()
	c.move_to(2, -1)
	c.quadratic_curve_to(-8, -22 + flap, -22, -10 + flap)
	c.line_to(-6, 4)
	c.close_path()
	c.fill()
	c.stroke_style = "#ffd166"
	c.line_width = 1.4
	c.stroke()

	# Altın gaga ve göz
	c.fill_style = "#ffb347"
	c.begin_path()
	c.move_to(13, -2)
	c.line_to(20, 0.5)
	c.line_to(13, 3)
	c.close_path()
	c.fill()
	c.fill_style = "#102438"
	c.begin_path()
	c.arc(10, -1.5, 1.5, 0, PI * 2)
	c.fill()

	c.restore()

## Alttan yükselen yumuşak, belirgin buz sisi bulutları.
## İlk 10 katta alçak ve sakin durur; ekran kaymaya başladığında hızla birlikte
## kabaran, katmanlı ve doğal görünümlü soğuk sis kütlesine dönüşür.
## Tek sis bulutu, merkezi (0, 0).
func _fog(c, front, pushed, intensity, rx, ry):
	c.scale(1, ry / float(rx))
	var fog = c.create_radial_gradient(0, 0, 3 if front else 4, 0, 0, rx)
	if front and pushed:
		fog.add_color_stop(0, "rgba(255,222,145,0.40)")
		fog.add_color_stop(0.5, "rgba(255,165,70,0.18)")
		fog.add_color_stop(1, "rgba(255,130,40,0)")
	elif front:
		fog.add_color_stop(0, Cv.rgba(210, 248, 255, 0.46 * intensity))
		fog.add_color_stop(0.5, Cv.rgba(130, 220, 245, 0.22 * intensity))
		fog.add_color_stop(1, "rgba(18,58,82,0)")
	elif pushed:
		fog.add_color_stop(0, "rgba(255,175,80,0.30)")
		fog.add_color_stop(0.55, "rgba(210,115,40,0.14)")
		fog.add_color_stop(1, "rgba(40,18,6,0)")
	else:
		fog.add_color_stop(0, Cv.rgba(110, 208, 240, 0.36 * intensity))
		fog.add_color_stop(0.55, Cv.rgba(56, 146, 188, 0.18 * intensity))
		fog.add_color_stop(1, "rgba(6,24,40,0)")
	c.fill_style = fog
	c.begin_path()
	c.arc(0, 0, rx, 0, PI * 2)
	c.fill()


func danger_band(scroll_speed = 0, storm_push_timer = 0):
	var c = ctx
	var now = Util.now() / 1000.0
	var active = scroll_speed > 0.05
	var pushed = storm_push_timer > 0

	# Yoğunluk ve yükseklik: başta ince zemin sisi, 10+ katta belirgin yükselen sis
	var intensity = 0.55 if pushed else (min(1, 0.68 + scroll_speed * 0.25) if active else 0.36)
	var band_h = 48 if pushed else (int(round(78 + intensity * 30)) if active else 34)
	var top_y = Config.H - band_h

	c.save()
	# Sis bulutları duvarların üstüne taşmasın, kule içinde temizce aksın
	c.begin_path()
	c.rect(Config.WALL, top_y - 40, Config.W - Config.WALL * 2, band_h + 40)
	c.clip()

	# 1) Derinlik kontrastı: sisin arkasında yumuşak koyu uçurum gölgesi
	var abyss = c.create_linear_gradient(0, top_y - 18, 0, Config.H)
	if pushed:
		abyss.add_color_stop(0, "rgba(0,0,0,0)")
		abyss.add_color_stop(0.55, "rgba(38,18,6,0.36)")
		abyss.add_color_stop(1, "rgba(65,30,10,0.68)")
	else:
		abyss.add_color_stop(0, "rgba(2,10,18,0)")
		abyss.add_color_stop(0.5, Cv.rgba(4, 16, 28, 0.42 * intensity))
		abyss.add_color_stop(1, Cv.rgba(6, 24, 40, 0.76 * intensity))
	c.fill_style = abyss
	c.fill_rect(Config.WALL, top_y - 18, Config.W - Config.WALL * 2, band_h + 18)

	# 2) Arka sis katmanı (geniş, yavaş süzülen soğuk mavi bulutlar)
	var span = Config.W - Config.WALL * 2 + 160
	var thick = snappedf(intensity, 0.02)  # yakın yoğunluklar aynı hazır bulutu paylaşır
	for i in range(6):
		var cx = Config.WALL - 80 + fmod(fmod(i * 94 + now * 16, span) + span, span)
		var cy = Config.H - band_h * 0.42 - i % 2 * 10 + sin(now * 1.1 + i * 1.3) * 4
		var rx = 74 + i % 3 * 20
		var ry = 30 + i % 2 * 10

		c.cached(["fog", false, pushed, thick, rx, ry], cx, cy, _fog.bind(false, pushed, thick, rx, ry))

	# 3) Ön parlak sis bulutları (daha açık buz beyazı-turkuaz, ters yönde akış)
	for i in range(7):
		var cx = Config.WALL - 80 + fmod(fmod(i * 78 - now * 24 + 40, span) + span, span)
		var cy = Config.H - 10 - i % 3 * 10 + cos(now * 1.6 + i) * 3
		var rx = 62 + i % 3 * 16
		var ry = 24 + i % 2 * 8

		c.cached(["fog", true, pushed, thick, rx, ry], cx, cy, _fog.bind(true, pushed, thick, rx, ry))

	# 4) Alt kenarda net buzlu parlama (ve aktifken hafif nabız atan tehlike ışıltısı)
	var pulse = 0.78 + sin(now * 4) * 0.22
	var rim = c.create_linear_gradient(0, Config.H - 16, 0, Config.H)
	if pushed:
		rim.add_color_stop(0, "rgba(255,190,85,0)")
		rim.add_color_stop(1, "rgba(255,215,130,0.52)")
	else:
		rim.add_color_stop(0, "rgba(175,242,255,0)")
		rim.add_color_stop(0.55, Cv.rgba(175, 242, 255, 0.32 * intensity * pulse))
		rim.add_color_stop(1, Cv.rgba(225, 250, 255, 0.52 * intensity * pulse) if active else "rgba(175,242,255,0.28)")
	c.fill_style = rim
	c.fill_rect(Config.WALL, Config.H - 16, Config.W - Config.WALL * 2, 16)

	# 5) Sisten yukarı yükselen belirgin don/kar tanecikleri
	c.fill_style = "rgba(255,228,155,0.8)" if pushed else "rgba(232,252,255,0.75)"
	var count = 14 if active else 6
	var inner_w = Config.W - Config.WALL * 2 - 20
	for i in range(count):
		var mx = Config.WALL + 10 + fmod(fmod(i * 41 + sin(now * 1.4 + i) * 16, inner_w) + inner_w, inner_w)
		var lift = fmod(now * (20 + i % 3 * 9) + i * 21, band_h * 0.92)
		var my = Config.H - 4 - lift
		var alpha = max(0, 1 - lift / float(band_h * 0.92))
		c.global_alpha = alpha * 0.8
		c.begin_path()
		c.arc(mx, my, 1.5 + i % 2 * 0.7, 0, PI * 2)
		c.fill()

	c.restore()

func popups(popups):
	var c = ctx
	c.text_align = "center"
	for u in popups.items:
		c.save()
		c.global_alpha = max(0, min(1, u.life * 1.6))
		if u.big:
			var s = 1 + (1 - u.life) * 0.22
			c.translate(Config.W / 2.0, Config.H * 0.34 + u.y)
			c.scale(s, s)
			c.font = "28px 'Bungee', Impact, sans-serif"
			c.line_join = "round"
			c.line_width = 5
			c.stroke_style = "rgba(4,12,22,0.82)"
			c.stroke_text(u.text, 0, 0)
			c.fill_style = u.color
			c.fill_text(u.text, 0, 0)
		else:
			c.font = "700 20px 'Barlow Condensed', 'Arial Narrow', sans-serif"
			c.line_join = "round"
			c.line_width = 4
			c.stroke_style = "rgba(4,12,22,0.85)"
			c.stroke_text(u.text, Config.W / 2.0, Config.H * 0.44 + u.y)
			c.fill_style = u.color
			c.fill_text(u.text, Config.W / 2.0, Config.H * 0.44 + u.y)
		c.restore()


static func round_rect(c: Cv, x, y, w, h, r):
	c.round_rect(x, y, w, h, r)


## Blok üstündeki veya havadaki altın/coin'i gölge ve parlama ile çizer.
static func draw_pickup(c: Cv, p, cam_y, floor_screen_y = null):
	var t = Util.now() / 280.0 + p.phase
	var bob = sin(t) * 2.4
	var spin = 0.55 + abs(cos(t * 0.8)) * 0.45  # dönme hissi
	var x = p.x
	var y = p.y - cam_y + bob
	var is_gold = p.type == "gold"
	var r = p.r

	# Blok üstündeyse yüzeyde yumuşak temas gölgesi çiz
	if floor_screen_y != null:
		var scale_sh = 1 - (bob + 2.4) * 0.05
		c.save()
		c.fill_style = "rgba(0,0,0,0.34)"
		c.begin_path()
		c.ellipse(x, floor_screen_y + 1.5, r * 0.72 * scale_sh, 2, 0, 0, PI * 2)
		c.fill()
		c.restore()

	c.save()
	c.translate(x, y)

	# Hafif parlama halkası
	c.fill_style = "rgba(255,215,0,.24)" if is_gold else "rgba(168,229,240,.20)"
	c.begin_path()
	c.arc(0, 0, r + 3.8, 0, PI * 2)
	c.fill()

	c.scale(spin, 1)
	c.cached(["coin", is_gold, r], 0, 0, _coin_face.bind(is_gold, r))
	c.restore()


static func _coin_face(c, is_gold, r):
	# Sikke alt gölge kenarı (3D kalınlık hissi)
	c.fill_style = "#b87400" if is_gold else "#2e6d85"
	c.begin_path()
	c.arc(1.2, 1.4, r, 0, PI * 2)
	c.fill()

	# Sikke gövdesi
	c.fill_style = "#ffb703" if is_gold else "#7fc9dc"
	c.begin_path()
	c.arc(0, 0, r, 0, PI * 2)
	c.fill()

	# İç halka
	c.fill_style = "#ffd966" if is_gold else "#cdf2fa"
	c.begin_path()
	c.arc(0, 0, r * 0.66, 0, PI * 2)
	c.fill()

	# Üst sol ışık parlaması
	c.fill_style = "rgba(255,255,255,0.65)"
	c.begin_path()
	c.arc(-r * 0.28, -r * 0.28, r * 0.22, 0, PI * 2)
	c.fill()

	# Altında belirgin yıldız/parıltı izi, coin'de dikey parlama
	c.fill_style = "#9c5700" if is_gold else "#1d5b73"
	if is_gold:
		c.fill_rect(-1.4, -r * 0.42, 2.8, r * 0.84)
		c.fill_rect(-r * 0.34, -1.2, r * 0.68, 2.4)
	else:
		c.fill_rect(-1.2, -r * 0.36, 2.4, r * 0.72)

	c.stroke_style = "#fff6c2" if is_gold else "#ffffff"
	c.line_width = 1.2
	c.begin_path()
	c.arc(0, 0, r, 0, PI * 2)
	c.stroke()


## Karakter ve mağaza önizlemesi için sabit duran çizim.
static func draw_character_preview(c: Cv, x, y, look, scale = 1.6, dim = false, cosmetics = null):
	c.save()
	c.translate(x, y)
	c.scale(scale, scale)
	c.global_alpha = 0.28 if dim else 1

	CosmeticArt.draw_character_visual(c, look, cosmetics, 22, 30, { "run": 1.5, "phase": Util.now() / 220.0 })

	c.global_alpha = 1
	c.restore()


## Öğretici metni — oyunu durdurmadan, alt bantta.
static func draw_tutorial(c: Cv, text, progress, fade):
	if not text:
		return
	c.save()
	c.global_alpha = min(fade, 1)

	var box_h = 54
	var y = Config.H - 150
	c.fill_style = "rgba(4,9,14,.82)"
	round_rect(c, 24, y, Config.W - 48, box_h, 12)
	c.fill()
	c.stroke_style = "rgba(255,179,71,.45)"
	c.line_width = 1.5
	c.stroke()

	c.text_align = "center"
	c.fill_style = "#ffd98a"
	c.font = "600 15px 'Barlow Condensed', 'Arial Narrow', sans-serif"
	c.fill_text(text, Config.W / 2.0, y + 26)

	# adım noktaları
	var dots = progress.total
	var dw = 8
	var total_w = dots * dw + (dots - 1) * 6
	var dx = Config.W / 2.0 - total_w / 2.0
	for i in range(dots):
		c.fill_style = "#ffb347" if i < progress.current else "rgba(255,255,255,.2)"
		c.begin_path()
		c.arc(dx + dw / 2.0, y + 40, 3, 0, PI * 2)
		c.fill()
		dx += dw + 6

	c.restore()
