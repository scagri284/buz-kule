class_name DarkScene
extends RefCounted
## Oyun sahnesi: gotik kule, ışık taşıyan kahraman ve aşağıdan yükselen karanlık.
##
## Yalnızca çizer; oyunun durumunu okur, hiçbir kuralı değiştirmez.
## Sıcak renk kahramana ve ışığa ayrılmıştır, geri kalan her şey soğuk ve soluktur.

const W = 400.0
const H = 700.0
const AMBER = Color(1.0, 0.73, 0.41)
const FLAME = Color(1.0, 0.84, 0.59)
const PALE = Color(0.84, 0.92, 0.87)
const INK = Color(0.010, 0.018, 0.045)
# Ay ışığı: canlı mavi gece, öne çıkan parlak yeşil katlar
const TRAIL = 16
# Bölge değişince kulenin havası bu renge kayar (THEMES ile aynı sırada)
const TINTS = [
	Color(0, 0, 0, 0),
	Color(0.16, 0.70, 0.30, 0.42),
	Color(0.62, 0.95, 1.0, 0.50),
	Color(1.0, 0.26, 0.10, 0.46),
	Color(0.70, 0.42, 0.95, 0.34),
	Color(1.0, 0.62, 0.30, 0.48),
]
const EYES = [[92, 40, 1.1, 0.95], [286, 30, 1.6, 1.0], [205, 62, 0.8, 0.5], [348, 66, 0.7, 0.45], [42, 70, 0.6, 0.35], [146, 76, 0.55, 0.3]]

const ART = {
	"tower": preload("res://assets/art/tower.png"),
	"hero": preload("res://assets/art/hero.png"),
	"cloak": preload("res://assets/art/hero_cloak.png"),
	"normal": preload("res://assets/art/platform_normal.png"),
	"moving": preload("res://assets/art/platform_moving.png"),
	"spring": preload("res://assets/art/platform_spring.png"),
	"cracked": preload("res://assets/art/platform_cracked.png"),
}

static var lighting = true  # kapatılınca gölgesiz, hafif bir parıltı kalır
var light_mat: ShaderMaterial = null
var light_power = 1.0
var lamp_off = Vector2.ZERO
static var fog_tex = null
static var grain_tex = null
static var glow_tex = null
static var night_tex = null
static var burst_known = false  # oyuncu ışık patlatmayı bir kez kullandı mı
var gloom := 0.0  # fener söndükçe 1'e yaklaşır: görüş daralır

var t := 0.0
var last_t := 0.0
var tint := Color(0, 0, 0, 0)
var dark_top := H - 40.0
var lamp := Vector2.ZERO  # ışığın dünya konumu
var lamp_trail = []
var tower_ref = null
var cloak = null  # giyilen pelerin (color alanı olan) veya karakterin rengi için null
var lantern = null  # takılı fener ışığı (Cosmetics) veya kor rengi için null


# ---------- dokular ----------
static func _textures():
	if fog_tex != null:
		return
	var n = FastNoiseLite.new()
	n.seed = 4
	n.frequency = 0.018
	n.fractal_octaves = 4
	var fog = Image.create(128, 128, false, Image.FORMAT_RGBA8)
	var soft = Image.create(128, 128, false, Image.FORMAT_RGBA8)
	for y in 128:
		var e = pow(sin(PI * y / 127.0), 2.0)
		for x in 128:
			var v = lerpf(n.get_noise_2d(x, y), n.get_noise_2d(x - 128, y), x / 127.0)
			fog.set_pixel(x, y, Color(1, 1, 1, clampf((v + 0.12) * 1.7, 0.0, 1.0) * e))
			var d = clampf(1.0 - Vector2(x - 63.5, y - 63.5).length() / 63.0, 0.0, 1.0)
			soft.set_pixel(x, y, Color(1, 1, 1, pow(d, 2.4)))
	fog_tex = ImageTexture.create_from_image(fog)
	glow_tex = ImageTexture.create_from_image(soft)
	var night = Image.create(128, 128, false, Image.FORMAT_RGBA8)
	for y in 128:
		for x in 128:
			night.set_pixel(x, y, Color(1, 1, 1, smoothstep(12.0, 34.0, Vector2(x - 63.5, y - 63.5).length())))
	night_tex = ImageTexture.create_from_image(night)
	var grain = Image.create(128, 128, false, Image.FORMAT_RGBA8)
	var r = RandomNumberGenerator.new()
	r.seed = 9
	for y in 128:
		for x in 128:
			var q = r.randf()
			grain.set_pixel(x, y, Color(1, 1, 1, 0.024 * q) if q > 0.5 else Color(0, 0, 0, 0.05 * (1.0 - 2.0 * q)))
	grain_tex = ImageTexture.create_from_image(grain)


# ---------- yardımcılar ----------
static func poly(c, p, style):
	c.begin_path()
	c.move_to(p[0], p[1])
	for i in range(2, p.size(), 2):
		c.line_to(p[i], p[i + 1])
	c.close_path()
	c.fill_style = style
	c.fill()


static func glow(c, x, y, r, color: Color, a, sy = 1.0):
	c.draw_tinted(glow_tex, Rect2(x - r, y - r * sy, r * 2, r * 2 * sy), Rect2(0, 0, 128, 128), Color(color, a))


static func vgrad(c, y0, y1, stops):
	var g = c.create_linear_gradient(0, y0, 0, y1)
	for s in stops:
		g.add_color_stop(s[0], s[1])
	return g


static func font(weight, size):
	return "%d %spx 'Barlow Condensed'" % [weight, str(size)]


func _fog(c, y, h, speed, a, color, off = 0.0):
	c.draw_tinted(fog_tex, Rect2(0, y, W, h), Rect2(fposmod(t * speed * 0.5 + off, 128.0), 0, 100, 128), Color(color, a), true)


# ---------- kare ----------
func draw(c, world, alpha, in_game, flash_on):
	_textures()
	t = Util.now() / 1000.0
	var dt = clampf(t - last_t, 0.0, 0.05)
	last_t = t
	var cam = float(world.cam_y)
	var p = world.player
	var alive = world.state != World.STATE.DEAD
	_track(world, p, alpha, dt)
	var lx = lamp.x
	var ly = lamp.y - cam

	tower(c, cam * 0.3)
	if tint.a > 0.004:
		c.fill_style = Color(Color.from_hsv(tint.h, minf(1.0, tint.s * 1.25 + 0.15), tint.v * 0.42), minf(tint.a * 0.95, 0.5))
		c.fill_rect(0, 0, W, H)
	if alive and not lighting:
		glow(c, lx, ly, 200 + p.power * 40, amber(), 0.28)
	_motes(c, cam)
	_updrafts(c, world.tower, cam)
	if in_game:
		_record_line(c, world, cam)
	CosmeticArt.draw_trail_particles(c, world.trail, world.cosmetics.trail, cam, alpha)
	_embers(c, world.bursts)
	for f in world.tower.floors:
		_floor(c, f, cam, lx, ly, alive)
	_nova(c, world.frost_nova, cam)
	_debris(c, world.bursts, cam)
	gloom = lerpf(gloom, clampf((0.62 - world.light) / 0.62, 0.0, 1.0) if alive else 0.0, 1.0 - exp(-dt * 3.0))
	if not lighting and gloom > 0.01:
		var size = lerpf(1150, 520, gloom) * 2.0
		c.draw_tinted(night_tex, Rect2(lx - size / 2, ly - size / 2, size, size), Rect2(0, 0, 128, 128), Color(INK, 0.86 * minf(1.0, gloom * 1.6)))
	if lighting:
		light_power = lerpf(light_power, (1.0 + p.power * 0.25) * (1.0 - 0.55 * gloom) if alive else 0.0, 1.0 - exp(-dt * 5.0))
		light(c, world.tower.floors, cam, Vector2(lx, ly), light_power)
	_pickups(c, world.tower, cam)
	_specials(c, world.tower, cam)
	_torches(c, world.tower, cam)
	_crow(c, world.falcon, cam)
	_waves(c, world, cam, alpha)
	if alive:
		_drop_shadow(c, p, world.tower, cam, alpha)
		_carrier(c, world, cam, alpha, in_game)
	if world.burst_glow > 0.02:
		burst_known = true
		var b = world.burst_glow
		glow(c, lx, ly, 120 + (1.0 - b) * 260, amber(), b * 0.8)
		glow(c, lx, ly, 90, Color.WHITE, b * b * 0.7)
	_darkness(c, world, cam, dt, alive, lx, ly)
	if world.blaze > 0:  # aydınlanan kule: her yer sıcak
		c.fill_style = Color(1.0, 0.72, 0.36, 0.10 * minf(1.0, world.blaze / 40.0))
		c.fill_rect(0, 0, W, H)
	_hunter(c, world.hunter, cam, Vector2(lx, ly + cam))
	if world.escaping and alive:
		var pulse = 0.30 + 0.16 * sin(t * 7.0)
		for s in [0, 1]:
			var g = c.create_linear_gradient(W * s, 0, W * s + (54 if s == 0 else -54), 0)
			g.add_color_stop(0, Color(0.95, 0.16, 0.10, pulse))
			g.add_color_stop(1, Color(0.95, 0.16, 0.10, 0))
			c.fill_style = g
			c.fill_rect(0 if s == 0 else W - 54, 0, 54, H)
	c.cached("ds_vignette", 0, 0, _vignette)
	c.draw_tinted(grain_tex, Rect2(0, 0, W, H), Rect2(floorf(t * 20.0) * 37.0, 0, W * 1.2, H * 1.2), Color.WHITE, true)
	if flash_on and world.flash and world.flash.alpha > 0.005:
		c.fill_style = Color(Cv.col(world.flash.color).lerp(FLAME, 0.7), world.flash.alpha * 0.7)
		c.fill_rect(0, 0, W, H)
	_popups(c, world.popups)
	_biome_card(c, world)


## Fenerin çevreye verdiği parıltının rengi.
func amber():
	return Color(lantern.color).lightened(0.08) if lantern else AMBER


## Renkli ışıkta fenerin camı da o renge döner. k: kahramanın büyütmesi.
func flame(c, x, y, k):
	if lantern == null:
		return
	var color = Color(lantern.color)
	glow(c, x, y + 1.8 * k, 10.5 * k, color, 1.0)
	glow(c, x, y + 1.8 * k, 8.5 * k, color, 0.9)
	glow(c, x, y + 1.0 * k, 5.0 * k, color.lightened(0.6), 0.95)


## Kesintisiz yinelenen kule. scroll: ne kadar yukarı çıkıldığı.
func tower(c, scroll):
	var per = 890.0 / 1.8
	var o = fposmod(-scroll, per)
	for i in range(-1, 2):
		c.draw_tinted(ART.tower, Rect2(0, i * per + o, W, per + 0.6), Rect2(0, 0, 720, 890), Color.WHITE)


## Kareler arasında yumuşak ilerleyen değerler: ışık ve izi, bölge rengi.
func _track(world, p, alpha, dt):
	var x = p.render_x(alpha)
	var y = p.render_y(alpha)
	var fresh = Vector2(x, y).distance_to(lamp) > 150.0 or tower_ref != world.tower
	tower_ref = world.tower
	var off = _lamp_offset(p)
	lamp_off = off if fresh else lamp_off.lerp(off, 1.0 - exp(-dt * 20.0))
	lamp = Vector2(x, y + p.h / 2.0) + lamp_off
	if fresh:
		lamp_trail.clear()
	if dt > 0.0:
		lamp_trail.push_front(lamp)
		if lamp_trail.size() > TRAIL:
			lamp_trail.pop_back()
	var i = Config.THEMES.find(world.theme)
	tint = tint.lerp(TINTS[clampi(i, 0, TINTS.size() - 1)], 1.0 if fresh else 1.0 - exp(-dt * 1.2))


static func _lean(p):
	return clampf(abs(p.vx) * 0.03, 0.0, 0.3)


static func _lamp_offset(p):
	if p.spin_angle and p.spin_angle > 0:
		return Vector2(0, -21) + (Vector2(19, -19).rotated(p.spin_angle) * Vector2(p.face, 1))
	if p.diving:
		return Vector2(8 * p.face, 0)
	return LANTERN_AT[_pose(p)].rotated(_lean(p) * 0.4) * Vector2(p.face, 1)


# ---------- kule ----------
func _motes(c, cam):
	for i in 26:
		var a = fposmod(i * 0.6180339, 1.0)
		var b = fposmod(i * 0.7548776, 1.0)
		var x = a * W + sin(t * (0.2 + b * 0.4) + i) * 9
		var y = fposmod(b * H * 3.7 - cam * (0.15 + a * 0.25) - t * (3 + b * 6), H)
		var r = 0.7 + a * 0.9
		c.fill_style = Color(PALE, (0.12 + b * 0.32) * (1 - y / H * 0.8))
		c.fill_rect(x - r, y - r, r * 2, r * 2)


static func _vignette(c):
	c.translate(W / 2, H * 0.46)
	c.scale(1, 1.55)
	var g = c.create_radial_gradient(0, 0, 0, 0, 0, 330)
	g.add_color_stop(0, "rgba(2,5,7,0)")
	g.add_color_stop(0.55, "rgba(2,5,7,0)")
	g.add_color_stop(1, "rgba(2,5,14,.34)")
	c.fill_style = g
	c.fill_rect(-W, -H, W * 2, H * 2)


# ---------- katlar ----------
func _floor(c, f, cam, lx, ly, lit):
	var y = f.y - cam
	if f.broken or y < -70 or y > H + 40:
		return
	if f.ground:
		c.cached("ds_ground", 0, y, _ground)
		_warm(c, 16, W - 32, y, lx, ly, lit)
		return
	if f.n > 0 and f.n % 50 == 0:
		_summit(c, f, y)
	var urgent = f.kind == "cracked" and f.cracking and 1 - f.crack_timer / float(Config.HOT_FRAMES if Util.g(f, "hot") else 38) > 0.5
	var x = f.x + ((randf() - 0.5) * 4 if f.kind == "cracked" and f.cracking else 0.0)
	y += Renderer._floor_bounce(f)
	if Util.g(f, "hot"):
		var heat = 1.0 - f.crack_timer / float(Config.HOT_FRAMES)
		glow(c, x + f.w / 2.0, y + 4, f.w * (0.6 + heat * 0.25), Color(1.0, 0.34, 0.10), 0.45 + heat * 0.5, 0.45)
	if Util.g(f, "glow"):
		f.glow = maxf(0.35, f.glow - 0.02)
		glow(c, x + f.w / 2.0, y + 4, f.w * 0.75, Color(0.72, 0.45, 1.0), f.glow, 0.5)
	if f.kind == "spring":
		glow(c, x + f.w / 2.0, y, 48, Color(1.0, 0.56, 0.68), 0.34 + 0.12 * sin(t * 3 + f.n), 0.45)
	elif urgent:
		glow(c, x + f.w / 2.0, y + 5, f.w * 0.5, Color(0.95, 0.30, 0.18), 0.5, 0.35)
	c.cached(["ds_slab", f.n, f.kind, f.w, urgent], x, y, _slab.bind(f, urgent))
	if Util.g(f, "slick"):  # kaygan kat: üstünde buz tabakası ve sarkıtlar
		c.cached(["ds_ice", f.n, f.w], x, y, func(k):
			for i in int(f.w / 11):
				var ix = 6 + i * 11
				var l = 5 + fposmod(ix * 0.37 + f.n * 1.7, 1.0) * 9
				poly(k, [ix - 3, 2, ix + 3, 2, ix + 0.4, 2 + l], "rgba(170,228,250,.8)")
			k.fill_style = "#bdeaff"
			k.fill_rect(-1, -2.4, f.w + 2, 5)
			k.fill_style = "#ffffff"
			k.fill_rect(0, -2.4, f.w, 1.5))
	if Util.g(f, "safe_continue"):
		c.fill_style = FLAME
		c.fill_rect(x, y - 1.4, f.w, 2.8)
	_warm(c, x, f.w, y, lx, ly, lit)


## Kahramanın ışığı yakındaki taşın üstünü ısıtır.
func _warm(c, x, w, y, lx, ly, lit):
	if not lit or y < ly - 20:
		return
	var cx = clampf(lx, x, x + w)
	var d = Vector2(cx - lx, y - ly).length()
	if d > 150:
		return
	var k = pow(1 - d / 150.0, 1.2)
	var a = max(x, cx - 72)
	var b = min(x + w, cx + 72)
	var src = Rect2((a - cx + 72) / 144.0 * 128.0, 63, (b - a) / 144.0 * 128.0, 2)
	c.draw_tinted(glow_tex, Rect2(a, y - 1.2, b - a, 3), src, Color(amber().lightened(0.3), k))
	c.draw_tinted(glow_tex, Rect2(a, y + 1.8, b - a, 8), src, Color(amber(), k * 0.35))


static func chev(c, m, y, s, col, lw = 1.6):
	c.stroke_style = col
	c.line_width = lw
	c.begin_path()
	c.move_to(m + s * 9, y - 3.5)
	c.line_to(m + s * 14, y)
	c.line_to(m + s * 9, y + 3.5)
	c.stroke()


const RP = 4.15  # platform resminde birim başına piksel

static func _part(c, n, x, w, sx, sw):
	c.draw_tinted(ART[n], Rect2(x, -2.2, w, 147 / RP), Rect2(sx, 0, sw, 147), Color.WHITE)


static func _ruin(c, n, x, w):
	var u = w * RP + 4
	var k = maxi(0, roundi((u - 283) / 88.5))
	var s = u / (283.0 + 88.5 * k) / RP
	var q = x - 2 * s
	_part(c, n, q, 142 * s + 0.15, 0, 142)
	q += 142 * s
	for i in k:
		_part(c, n, q, 88.5 * s + 0.15, 142 if i % 2 == 0 else 408, 88.5)
		q += 88.5 * s
	_part(c, n, q, 141 * s, 497, 141)


## Her tür renginden başka işaretiyle de ayrılır: oklar, dolu kemerler, çatlaklar.
static func _slab(c, f, urgent):
	if f.kind != "cracked":
		_ruin(c, f.kind, 0, f.w)
		if f.kind == "moving":
			for s in [-1, 1]:
				chev(c, f.w / 2.0 + s * (f.w / 2.0 + 5), 8, s, "#58e2ff", 2.6)
		return
	for d in parts(f):
		var s = (d[1] - d[0] + 1.0) / 194.0
		var x = d[0] - 0.5
		_part(c, "cracked", x, 97 * s + 0.15, 0, 97)
		_part(c, "cracked", x + 97 * s, 97 * s, 541, 97)
		var m = (d[0] + d[1]) / 2.0
		for l in [[3.4, "#05070b"], [1.8 if urgent else 1.2, "#ffd28a" if urgent else "#ff7a2c"]]:
			c.stroke_style = l[1]
			c.line_width = l[0]
			c.begin_path()
			c.move_to(m - 2, 0)
			for v in [[2.5, 6], [-2, 12], [3, 18], [-1, 25], [1, 31]]:
				c.line_to(m + v[0], v[1])
			c.stroke()


## Çatlak kat üç ayrı parçadır.
static func parts(f):
	var w = f.w
	return [[0, w * 0.31], [w * 0.345, w * 0.655], [w * 0.69, w]] if f.kind == "cracked" else [[0, w]]


static func _ground(c):
	c.fill_style = vgrad(c, 20, 110, [[0, "#0b1119"], [1, "#04070c"]])
	c.fill_rect(0, 14, W, 110)
	_ruin(c, "normal", -14, W + 28)


## Her 50. katın sayısı taşın altında yazar.
func _summit(c, f, y):
	c.font = font(700, 22)
	c.text_align = "center"
	c.fill_style = "#ffc45c"
	c.fill_text(Util.s(f.n), f.x + f.w / 2.0, y + 52)


func _record_line(c, world, cam):
	var n = world.record_floor
	if not n or n <= 0:
		return
	var y = Tower.floor_y(n) - cam
	if y < -28 or y > H + 28:
		return
	var broken = world.record_broken
	c.cached(["ds_record", broken], 0, y, func(k):
		k.stroke_style = "rgba(255,206,140,.75)" if broken else "rgba(214,232,222,.45)"
		k.line_width = 1.2
		k.set_line_dash([2, 7])
		k.begin_path()
		k.move_to(20, 0)
		k.line_to(W - 20, 0)
		k.stroke())
	c.font = font(600, 12)
	c.text_align = "right"
	c.fill_style = "rgba(255,215,154,.95)" if broken else "rgba(224,238,230,.8)"
	c.fill_text("REKOR GEÇİLDİ" if broken else ("GÜNÜN REKORU " if world.mode == "daily" else "REKOR ") + Util.s(n), W - 22, y - 6)


# ---------- toplananlar ----------
func _shard(c, x, y, big):
	y += sin(t * 2 + x) * 1.6
	if y < -20 or y > H + 20:
		return
	glow(c, x, y, 34 if big else 20, AMBER, 0.6)
	c.cached(["ds_shard", big], x, y, func(k):
		var s = 1.2 if big else 0.82
		poly(k, [0, -8 * s, 4.2 * s, -s, 0, 8 * s, -4.2 * s, -s], "#ffd79a")
		poly(k, [0, -8 * s, 4.2 * s, -s, 0, 8 * s], "#f0a24e")
		poly(k, [0, -8 * s, 1.3 * s, -1.4 * s, -4.2 * s, -s], "#fff3d6"))


func _pickups(c, tower, cam):
	for f in tower.floors:
		if f.pickup and not f.pickup.collected and not f.broken and not f.ground:
			_shard(c, f.pickup.x, f.pickup.y - cam + Renderer._floor_bounce(f), f.pickup.type == "gold")
	for a in tower.arcs:
		for q in a.items:
			if not q.collected:
				_shard(c, q.x, q.y - cam, q.type == "gold")
	for q in tower.bonus_drops:
		if not q.collected:
			_shard(c, q.x, q.y - cam, q.type == "gold")


func _specials(c, tower, cam):
	for l in tower.lanterns:
		var y = l.y - cam + sin(t * 4 + l.phase) * 2.5
		if l.collected or y < -50 or y > H + 50:
			continue
		var fl = 1 + 0.08 * sin(t * 9 + l.phase)
		glow(c, l.x, y, 62 * fl, Color(1.0, 0.55, 0.24), 0.75)
		c.cached("ds_lantern", l.x, y, func(k):
			k.stroke_style = "#0c1518"
			k.line_width = 2
			k.begin_path()
			k.arc(0, -13, 4, PI, 0)
			k.stroke()
			k.fill_style = "#ffb65e"
			k.fill_rect(-6, -7, 12, 14)
			poly(k, [-9, -7, -5, -12, 5, -12, 9, -7], "#0c1518")
			k.fill_style = "#0c1518"
			k.fill_rect(-8, 7, 16, 3.4)
			k.fill_rect(-7, -7, 1.8, 14)
			k.fill_rect(5.2, -7, 1.8, 14)
			poly(k, [-3, 5, 0, -5, 3, 5], "#fff6df"))
	for s in tower.shields:
		var y = s.y - cam + sin(t * 3.8 + s.phase) * 3
		if s.collected or y < -40 or y > H + 40:
			continue
		glow(c, s.x, y, 36, PALE, 0.55)
		c.cached("ds_shield", s.x, y, func(k):
			poly(k, [0, -12, 10, -7, 9, 3, 0, 12, -9, 3, -10, -7], "#eaf5ee")
			poly(k, [0, -8.5, 7, -5, 6.2, 2, 0, 8, -6.2, 2, -7, -5], "#4f7473")
			poly(k, [0, -5, 3, 0, 0, 5, -3, 0], "#ffffff"))
	for m in tower.magnets:
		var y = m.y - cam + sin(t * 4 + m.phase) * 3
		if m.collected or y < -40 or y > H + 40:
			continue
		glow(c, m.x, y, 34, AMBER, 0.55)
		c.stroke_style = "#ffe2ae"
		c.line_width = 2
		c.begin_path()
		c.arc(m.x, y, 5, 0, TAU)
		c.stroke()
		for i in 6:  # ışığı kendine çeken halka
			var a = i * TAU / 6 + t * 0.8
			var d = Vector2(cos(a), sin(a))
			var q = 15 - fposmod(t * 9, 6.0)
			c.begin_path()
			c.move_to(m.x + d.x * q, y + d.y * q)
			c.line_to(m.x + d.x * (q - 4), y + d.y * (q - 4))
			c.stroke()
	for pair in tower.portals:
		var ay = pair.a.y - cam
		var by = pair.b.y - cam
		if max(ay, by) < -50 or min(ay, by) > H + 50:
			continue
		c.stroke_style = "rgba(196,186,240,.20)"
		c.line_width = 1.2
		c.set_line_dash([2, 7])
		c.begin_path()
		c.move_to(pair.a.x, ay)
		c.line_to(pair.b.x, by)
		c.stroke()
		c.set_line_dash([])
		for ring in [pair.a, pair.b]:
			var y = ring.y - cam
			glow(c, ring.x, y, ring.r * 2.6, Color(0.70, 0.64, 0.98), 0.6)
			c.fill_style = "#06070d"
			c.begin_path()
			c.arc(ring.x, y, ring.r * 0.86, 0, TAU)
			c.fill()
			for i in 3:
				c.stroke_style = Color(0.86, 0.82, 1.0, 0.95 - i * 0.28)
				c.line_width = 2.2 - i * 0.5
				var a = t * (2.6 - i * 0.7) + i * 2.1 + pair.phase
				c.begin_path()
				c.arc(ring.x, y, ring.r * (0.95 - i * 0.24), a, a + PI * 1.35)
				c.stroke()


## Sönükken soğuk demir, yakılınca alevli meşale.
func _torches(c, tower, cam):
	for f in tower.floors:
		var q = Util.g(f, "torch")
		var y = f.y - cam
		if not q or f.broken or y < -10 or y > H + 60:
			continue
		var x = f.x + q.at
		y += Renderer._floor_bounce(f)
		if q.lit:
			glow(c, x, y - 34, 74 + 5 * sin(t * 13 + f.n), Color(1.0, 0.55, 0.22), 0.8)
		else:
			glow(c, x, y - 28, 34, PALE, 0.5 + 0.15 * sin(t * 3 + f.n))
		c.cached("ds_torch", x, y, func(k):
			k.fill_style = "#0d1520"
			k.fill_rect(-2, -24, 4, 24)
			k.fill_rect(-6, -2.5, 12, 2.5)
			poly(k, [-7.5, -31, 7.5, -31, 4.5, -22, -4.5, -22], "#0d1520")
			k.fill_style = "#7f93a8"
			k.fill_rect(-7.5, -31.5, 15, 1.6)
			k.fill_rect(-2, -22, 1.2, 20))
		if q.lit:
			for i in 3:
				var s = [1.0, 0.68, 0.38][i]
				var w = sin(t * (9 + i * 2) + f.n + i) * 2.0
				var top = -31 - 25 * s - sin(t * 14 + f.n) * 2.5
				c.fill_style = ["#ff7a2c", "#ffb84a", "#fff4d0"][i]
				c.begin_path()
				c.move_to(x - 6.5 * s, y - 31)
				c.quadratic_curve_to(x - 8 * s, y - 31 - 12 * s, x + w, y + top)
				c.quadratic_curve_to(x + 8 * s, y - 31 - 12 * s, x + 6.5 * s, y - 31)
				c.close_path()
				c.fill()


## Avcı: dumandan bir gövde, sürünen kuyruk ve oyuncuya bakan kızıl gözler.
func _hunter(c, h, cam, target):
	if h == null:
		return
	var burn = clampf(h.burn / 45.0, 0.0, 1.0)
	var a = minf(1.0, h.age / 20.0) * (1.0 - burn)
	var p = Vector2(h.x, h.y - cam)
	var v = Vector2(h.vx, h.vy)
	var d = v.normalized() if v.length() > 0.1 else Vector2.UP
	var n = d.orthogonal()
	for i in 5:  # kızıl hale: kara gövde karanlıkta da seçilsin
		var q = p - d * i * 14
		glow(c, q.x, q.y, 78 - i * 9, Color(0.85, 0.10, 0.16), 0.55 * a)
	for i in range(8, -1, -1):
		var q = p - d * i * 9.5 + n * sin(t * 8.0 - i * 0.75) * (2.0 + i * 1.3)
		glow(c, q.x, q.y, 36 - i * 2.8, Color(0.02, 0.01, 0.05), a)
		glow(c, q.x, q.y, 24 - i * 1.8, Color(0.02, 0.01, 0.05), a)
	for s in [-1, 1]:  # kollar
		var root = p + n * s * 9 - d * 5
		var hand = p + n * s * (19 + 3 * sin(t * 6 + s)) + d * (13 + 4 * sin(t * 7 + s * 2))
		c.stroke_style = Color(0.02, 0.01, 0.05, a)
		c.line_width = 5
		c.begin_path()
		c.move_to(root.x, root.y)
		c.line_to(hand.x, hand.y)
		c.stroke()
		c.line_width = 1.8
		for j in [-1, 0, 1]:
			var tip = hand + d.rotated(j * 0.5) * 9
			c.begin_path()
			c.move_to(hand.x, hand.y)
			c.line_to(tip.x, tip.y)
			c.stroke()
	if burn > 0:
		glow(c, p.x, p.y, 50, Color(1.0, 0.5, 0.2), (1.0 - burn) * 0.9)
	var look = (target - h_pos(h)).normalized() * 2.0
	for s in [-1, 1]:
		var e = Vector2(p.x + s * 6.2, p.y - 4) + look
		glow(c, e.x, e.y, 15, Color(1.0, 0.16, 0.10), 0.95 * a)
		c.save()
		c.translate(e.x, e.y)
		c.rotate(0.45 * s)
		c.fill_style = Color(1.0, 0.86, 0.70, a)
		c.begin_path()
		c.ellipse(0, 0, 4.0, 1.9, 0, 0, TAU)
		c.fill()
		c.restore()


static func h_pos(h):
	return Vector2(h.x, h.y)


func _updrafts(c, tower, cam):
	for u in tower.updrafts:
		var y = u.y - cam
		if y + u.h < -30 or y > H + 30:
			continue
		c.fill_style = vgrad(c, y, y + u.h, [[0, Color(PALE, 0.0)], [0.5, Color(PALE, 0.12)], [1, Color(PALE, 0.02)]])
		c.fill_rect(u.x, y, u.w, u.h)
		c.stroke_style = Color(PALE, 0.42)
		c.line_width = 1.3
		for i in 5:
			var x = u.x + 8 + i * (u.w - 16) / 4.0
			var ly = y + u.h - fmod(t * 105 + i * 57 + u.phase * 20, u.h)
			var seg = min(30, ly - y)
			if seg > 4:
				c.begin_path()
				c.move_to(x, ly)
				c.line_to(x + sin(t * 3 + i) * 2, ly - seg)
				c.stroke()


## Işık parçaları bırakan karga
func _crow(c, falcon, cam):
	if not falcon:
		return
	var flap = sin(falcon.wing * 2.2) * 14
	c.save()
	c.translate(falcon.x, falcon.y - cam)
	glow(c, 0, 0, 52, AMBER, 0.6)
	c.scale(falcon.dir, 1)
	poly(c, [4, -2, -6, -16 - flap * 0.7, -27, -7 - flap * 0.9, -19, -3 - flap * 0.3, -10, 4], "#0a1114")
	poly(c, [16, -4, 23, -1, 16, 1, 8, 5, -8, 5, -25, 8, -22, 1, -9, -3, 6, -6, 11, -8], "#05090b")
	poly(c, [5, -1, -4, -20 + flap, -23, -13 + flap, -15, -5 + flap * 0.4, -6, 5], "#121d20")
	c.fill_style = "#ffd79a"
	c.fill_rect(11.5, -5.4, 2, 2)
	c.restore()


# ---------- efektler ----------
func _waves(c, world, cam, alpha):
	for s in world.shockwaves.pool:
		if s.alive:
			c.stroke_style = Color(Cv.col(s.color).lerp(FLAME, 0.65), max(0, s.life * 0.5))
			c.line_width = s.line_w * (0.3 + s.life * 0.5)
			c.begin_path()
			c.ellipse(s.x, s.y - cam, s.r, s.r * s.scale_y, 0, 0, TAU)
			c.stroke()
	for s in world.speed_lines.items:
		c.fill_style = Color(FLAME, s.life * 0.4)
		c.fill_rect(min(s.x, s.x + s.len * s.dir), s.y - cam, s.len, 1.2)
	for g in world.afterimages.pool:
		if g.alive:
			glow(c, g.x, g.y - cam, 17, AMBER, max(0, g.life * 0.34), 1.35)
	for p in world.particles.pool:
		if not p.alive:
			continue
		var x = p.px + (p.x - p.px) * alpha
		var y = p.py + (p.y - p.py) * alpha - cam
		c.draw_tinted(glow_tex, Rect2(x - p.r * 1.7, y - p.r * 1.7, p.r * 3.4, p.r * 3.4), Rect2(0, 0, 128, 128), Color(Cv.col(p.color).lerp(FLAME, 0.7), clampf(p.life * 1.3, 0, 1)))


## Yüksek combo: inilen katta yayılan ışık
func _nova(c, nova, cam):
	if nova.floor_ == null:
		return
	var k = nova.age / float(nova.FRAMES * nova.TICKS)
	var f = nova.floor_
	var y = f.y - cam
	if y < -80 or y > H + 80:
		return
	var x = f.x + nova.dx
	var fade = pow(1 - k, 1.6)
	var reach = 30 + 150 * (1 - pow(1 - k, 3))
	glow(c, x, y, reach, AMBER, 0.6 * fade, 0.55)
	var a = max(f.x, x - reach)
	c.fill_style = Color(1, 0.93, 0.78, fade)
	c.fill_rect(a, y - 1.6, min(f.x + f.w, x + reach) - a, 3)
	for i in 11:  # taşın üstünden yükselen ince ışık huzmeleri
		var px = x + (i - 5) * reach * 0.15
		if px < f.x + 2 or px > f.x + f.w - 2:
			continue
		var h = (64 - abs(i - 5) * 8) * sin(PI * pow(k, 0.45)) * (0.75 + 0.25 * sin(i * 2.4))
		c.draw_tinted(glow_tex, Rect2(px - 5, y - h, 10, h), Rect2(0, 0, 128, 64), Color(FLAME, fade))


## Kırılan katın taşları ve sert iniş tozu
func _debris(c, bursts, cam):
	for b in bursts.items:
		var y = b.y - cam
		if b.kind == "shatter":
			var r = RandomNumberGenerator.new()
			r.seed = int(b.x) * 7 + b.variant
			var k = b.age / 48.0
			for i in 7:
				var sx = b.x + (i - 3) * 6.8
				var vx = r.randf_range(-0.8, 0.8)
				var vy = r.randf_range(-1.7, 0.7)
				var s = r.randf_range(2.6, 6.2)
				var rot = r.randf_range(-0.14, 0.14) * b.age + r.randf() * TAU
				var o = Vector2(sx + vx * b.age, y + 5 + vy * b.age + 0.13 * b.age * b.age)
				var pts = []
				for q in 5:
					var v = Vector2(s * r.randf_range(0.7, 1.15), 0).rotated(rot + q * TAU / 5)
					pts.append(o.x + v.x)
					pts.append(o.y + v.y)
				poly(c, pts, Color(Color("#d9a03f") if i % 3 == 0 else Color("#4d5f8c"), 1 - k * k))
			glow(c, b.x, y + 6 + b.age * 0.6, 30 + b.age * 0.7, Color(0.62, 0.72, 0.69), 0.34 * (1 - k), 0.6)
		elif b.kind == "dust":
			var k = b.age / 36.0
			var x = b.floor_.x + b.dx if b.floor_ else b.x
			for s in [-1, 1]:
				for i in 4:
					var dx = x + s * (8 + (i + 1) * 13 * (1 - pow(1 - k, 2.5)))
					if b.floor_ and (dx < b.floor_.x + 4 or dx > b.floor_.x + b.floor_.w - 4):
						continue
					glow(c, dx, y - 4 - k * (7 - i), 12 + k * 15, Color(0.86, 0.90, 0.84), 0.95 * (1 - k), 0.7)


## Yeni rekor: iki yandan yükselen kıvılcımlar. Katların arkasında kalır.
func _embers(c, bursts):
	for b in bursts.items:
		if b.kind != "confetti":
			continue
		var s = b.age / 60.0
		var k = b.age / 108.0
		for i in 56:
			var side = -1.0 if i % 2 else 1.0
			var a = fposmod(i * 0.6180339, 1.0)
			var q = fposmod(i * 0.7548776, 1.0)
			var out = (40 + a * 150) * (1 - exp(-s * 2.2))
			var x = (W - 18 - out if side > 0 else 18 + out) + sin(t * 2 + i) * 5
			var y = 400 - (90 + q * 230) * (1 - exp(-s * 1.7)) + s * s * 16
			var r = 2.5 + a * 4
			var lum = (1 - k) * (0.7 + 0.3 * sin(t * 9 + i))
			glow(c, x, y, r * 2.2, AMBER, lum * 0.7)
			c.fill_style = Color(1, 0.94, 0.8, lum)
			c.fill_rect(x - r * 0.22, y - r * 0.22, r * 0.44, r * 0.44)


## Yeni biyomun adı ve oyun kuralı, birkaç saniye.
func _biome_card(c, world):
	if world.biome_card <= 0:
		return
	c.global_alpha = clampf(minf(world.biome_card / 40.0, (230 - world.biome_card) / 14.0), 0, 1)
	c.text_align = "center"
	c.text_baseline = "alphabetic"
	glow(c, W / 2, 172, 230, INK, 0.95, 0.30)
	c.font = font(700, 32)
	c.fill_style = Cv.col(world.theme.ice[1]).lerp(FLAME, 0.35)
	c.fill_text(Util.upper(world.theme.name), W / 2, 172)
	if world.theme.rule:
		c.font = font(600, 17)
		c.fill_style = "#f3f0e4"
		c.fill_text(world.theme.rule, W / 2, 196)
	c.global_alpha = 1.0


func _popups(c, popups):
	c.text_align = "center"
	c.text_baseline = "alphabetic"
	for u in popups.items:
		c.global_alpha = clampf(u.life * 1.6, 0, 1)
		var y = H * 0.34 + u.y if u.big else H * 0.44 + u.y
		glow(c, W / 2, y - (12 if u.big else 6), 130 if u.big else 70, INK, 0.75, 0.32)
		c.font = font(700, 38 if u.big else 19)
		c.fill_style = Cv.col(u.color).lerp(FLAME, 0.75)
		c.fill_text(u.text, W / 2, y)
	c.global_alpha = 1.0


# ---------- kahraman ----------
func _drop_shadow(c, p, tower, cam, alpha):
	var x = p.render_x(alpha)
	var feet = p.render_y(alpha) + p.h / 2.0
	var best = null
	var gap = 260.0
	for f in tower.floors:
		if f.broken or x + p.w * 0.4 < f.x or x - p.w * 0.4 > f.x + f.w:
			continue
		var d = f.y - feet
		if d >= -4 and d < gap:
			gap = d
			best = f
	if best == null:
		return
	var k = 1 - gap / 260.0
	c.fill_style = Color(0.01, 0.03, 0.03, 0.25 + k * 0.5)
	c.begin_path()
	c.ellipse(x, best.y + Util.either(Util.g(best, "land_dip"), 0) - cam + 0.4, 5 + k * 9, 1.4 + k * 1.2, 0, 0, TAU)
	c.fill()


func _carrier(c, world, cam, alpha, in_game):
	var p = world.player
	var x = p.render_x(alpha)
	var dip = Util.either(Util.g(p.ground_floor, "land_dip"), 0) if p.on_ground and p.ground_floor else 0
	var y = p.render_y(alpha) + p.h / 2.0 - cam + dip
	var power = p.power

	for i in range(lamp_trail.size() - 1, 0, -1):  # ışığın havada bıraktığı iz
		var k = 1 - i / float(TRAIL)
		var q = lamp_trail[i]
		if q.distance_to(lamp) > 4:
			glow(c, q.x, q.y - cam, 5 + 9 * k, amber(), k * (0.22 + power * 0.42))

	c.save()
	c.translate(x, y)
	if p.diving:
		c.stroke_style = Color(FLAME, 0.5)
		c.line_width = 1.4
		for s in [-8, 0, 8]:
			c.begin_path()
			c.move_to(s, -50)
			c.line_to(s, -76 - abs(s) * -1.5)
			c.stroke()
	c.scale(p.face, 1)
	if p.spin_angle and p.spin_angle > 0:
		c.translate(0, -20)
		c.rotate(p.spin_angle)
		c.translate(0, 20)
	elif not p.diving:
		c.rotate(_lean(p))
	var breath = sin(t * 2.4) * 0.02 if p.on_ground and abs(p.vx) < 0.4 else 0.0
	var sq = p.squash + breath
	c.scale(1.0 / sq, sq)
	_hero(c, p, cloak_color(p.look))
	c.restore()

	var fl = 1 + sin(t * 11) * 0.04 + sin(t * 17.3) * 0.03
	var ly = lamp.y - cam + dip
	var warm = 1.25 if world.combo.active else 1.0
	flame(c, lamp.x, ly, 1.0)
	glow(c, lamp.x, ly, (30 + power * 20) * fl * warm, amber(), 0.34 if lighting else 0.5)

	if world.fever:  # yüksek combo: ışığın çevresinde dönen kıvılcımlar
		for i in 5:
			var a = t * 4.2 + i * TAU / 5
			glow(c, x + cos(a) * 24, y - 21 + sin(a) * 17, 6, FLAME, 0.95)
	if world.has_shield:
		c.stroke_style = Color(PALE, 0.8)
		c.line_width = 1.5
		c.begin_path()
		c.ellipse(x, y - 20, 25 + sin(t * 2.7), 29 + sin(t * 2.7), 0, 0, TAU)
		c.stroke()
		c.fill_style = Color(PALE, 0.08)
		c.fill()
	if Util.either(Util.g(world, "magnet_timer"), 0) > 0:
		c.stroke_style = Color(AMBER, 0.55)
		c.line_width = 1.3
		c.set_line_dash([3, 7])
		c.begin_path()
		c.arc(x, y - 20, 44 - fposmod(t * 14, 12.0), 0, TAU)
		c.stroke()
		c.set_line_dash([])

	var quote = world.opening_quote
	if in_game and world.state == World.STATE.PLAY and quote and quote.text and quote.timer > 0:
		c.global_alpha = min(1, quote.timer / 24.0)
		c.font = font(600, 15)
		c.text_align = "center"
		c.fill_style = "#f3f0e4"
		var half = c.measure_text(quote.text).width / 2.0
		var qx = clampf(x, 24 + half, W - 24 - half)
		glow(c, qx, y - 63, half + 40, INK, 0.9, 0.3)
		c.fill_text(quote.text, qx, y - 58)
		c.global_alpha = 1.0


const HERO = 72.0  # kare resmin oyundaki kenarı
const FRAME = 400  # hero.png içindeki kare: 0 duruş, 1-6 koşma
const RUN = [1, 2, 3, 4, 5, 6, 3, 4]
const AIR = 4
const LANTERN_AT = [  # her karede fenerin ayak noktasına göre yeri
	Vector2(17.6, -41.5), Vector2(18.4, -38.7), Vector2(19.3, -28.7), Vector2(17.6, -40.1),
	Vector2(19.0, -42.5), Vector2(17.6, -40.4), Vector2(18.9, -31.3),
]


static func _pose(p):
	if p.spin_angle and p.spin_angle > 0 or p.diving or not p.on_ground:
		return AIR
	if abs(p.vx) > 0.35:
		return RUN[posmod(floori(p.run_phase / TAU * 8.0), 8)]
	return 0


func _hero(c, p, color):
	if p.diving:
		c.translate(0, -22)
		c.rotate(2.0)
		c.translate(0, 22)
	elif p.on_ground and abs(p.vx) > 0.35:
		c.rotate(-_lean(p) * 0.6)  # resim zaten öne eğik
	elif not p.on_ground and not (p.spin_angle and p.spin_angle > 0):
		c.rotate(clampf(p.vy * 0.012, -0.12, 0.16))
	_hero_frame(c, _pose(p), color)


## color null ise resmin kendi kırmızısı kalır.
static func _hero_frame(c, i, color):
	var dst = Rect2(-540 / 1024.0 * HERO, -951 / 1024.0 * HERO, HERO, HERO)
	var src = Rect2(i * FRAME, 0, FRAME, FRAME)
	c.draw_tinted(ART.hero, dst, src, Color.WHITE)
	if color != null:
		c.draw_tinted(ART.cloak, dst, src, Cv.col(color).lightened(0.1))


## Giyilen pelerin, yoksa seçili karakterin rengi. İlk karakter resimdeki kırmızıyı giyer.
func cloak_color(look):
	return cloak.color if cloak else character_color(look)


static func character_color(look):
	return null if look.body == Characters.CHARACTERS[0].look.body else look.body


## Ekranlarda duran kahraman. (x, y) ayak noktası; look null ise yalnız silueti görünür.
func portrait(c, x, y, s, look):
	c.save()
	c.translate(x, y)
	c.scale(s * 0.8, s * 0.8)
	if look:
		flame(c, 17.6, -41.5, 1.0)
		glow(c, 17.6, -41.5, 17, amber(), 0.6)
		_hero_frame(c, 0, null if look.color == Characters.CHARACTERS[0].look.body else look.color)
	else:
		glow(c, 0, -30, 40, Color("#5f86c4"), 0.55)
		c.draw_tinted(ART.hero, Rect2(-540 / 1024.0 * HERO, -951 / 1024.0 * HERO, HERO, HERO), Rect2(0, 0, FRAME, FRAME), Color(0.03, 0.05, 0.12))
	c.restore()


# ---------- karanlık ----------
## Yüksekliği tehlikeyi anlatır: kule kaymazken alçak, kayarken yüksek, fener itince geri çekilir.
func _darkness(c, world, cam, dt, alive, lx, ly):
	var pushed = world.storm_push_timer > 0
	var active = world.scroll_speed > 0.05
	var goal = 40.0
	if not alive:
		goal = 330.0
	elif pushed:
		goal = 44.0
	elif active:
		goal = 78 + min(1, 0.68 + world.scroll_speed * 0.25) * 30
	dark_top = lerpf(dark_top, H - goal, 1 - exp(-dt * (4.0 if pushed or not alive else 1.6)))
	var top = dark_top
	var reach = 0.45 if goal < 50 else 1.0

	for k in 3:
		var pts := PackedVector2Array()
		var raise = [44.0, 22.0, 0.0][k] * reach
		for i in 82:
			var x = -5.0 + i * 5.1
			var y = top - raise + (sin(x * 0.021 + t * 0.6 + k * 2) * 12 + sin(x * 0.057 - t * 0.9 + k) * 6) * reach
			var q = max(0.0, sin(x * 0.047 + k * 1.9 + sin(t * 0.35 + k) * 0.8 + sin(x * 0.011) * 2.0))
			q = pow(q, 14.0) * (0.55 + 0.45 * sin(x * 0.013 + k * 2.2 + t * 0.4))
			pts.append(Vector2(x, y - q * (96 - k * 20) * reach))
		c.fill_ridge(pts, H + 5, Color(INK, [0.30, 0.55, 0.80][k]))
	_fog(c, top - 78 * reach, 150, 13.0, 0.7, INK)
	_fog(c, top - 40 * reach, 130, -9.0, 0.7, INK, 60)

	# Karanlığın içindeki katlar soluk bir çizgi olarak seçilir
	for f in world.tower.floors:
		var fy = f.y - cam
		if not f.broken and fy > top - 20 and fy < H:
			c.fill_style = Color(0.73, 0.82, 0.78, 0.32 * clampf((H + 20 - fy) / 90.0, 0.25, 1))
			c.fill_rect(f.x, fy - 1, f.w, 2)
	if alive and ly > top - 60:  # kahraman içindeyken ışığı karanlığı deler
		glow(c, lx, ly, 74, amber(), 0.5)
		c.fill_style = "#fffaf0"
		c.begin_path()
		c.arc(lx, ly, 3.2, 0, TAU)
		c.fill()

	if goal > 50:
		for e in EYES:
			var blink = 0.12 if fposmod(t * 0.4 + e[0] * 0.01, 3.0) < 0.05 else 1.0
			var look = clampf((lx - e[0]) * 0.012, -2, 2)
			for s in [-1, 1]:
				var ex = e[0] + s * 4.6 * e[2] + look
				var ey = top + e[1] + sin(t * 0.8 + e[0]) * 3
				glow(c, ex, ey, 11 * e[2], PALE, 0.4 * e[3])
				c.save()
				c.translate(ex, ey)
				c.rotate(0.38 * s)
				c.scale(1, blink)
				c.fill_style = Color(0.9, 0.97, 0.93, e[3])
				c.begin_path()
				c.ellipse(0, 0, 2.7 * e[2], 1.15 * e[2], 0, 0, TAU)
				c.fill()
				c.restore()


# ---------- göstergeler ----------
func hud(c, world, hint = null):
	var p = world.player
	c.save()
	c.cached("ds_hud_shade", 0, 0, func(k):
		k.fill_style = vgrad(k, 0, 120, [[0, "rgba(4,12,30,.66)"], [1, "rgba(4,12,30,0)"]])
		k.fill_rect(0, 0, W, 120))
	c.text_baseline = "alphabetic"
	c.text_align = "center"
	c.font = font(600, 56)
	c.fill_style = "#f3f0e4"
	c.fill_text(Util.s(world.max_floor), W / 2, 60)

	# hız: ışığın gücü. Yanındaki elmas atılım hazırken dolar.
	var pw = p.power
	if hint == "speedbar":
		glow(c, W / 2, 74, 90, FLAME, 0.4 + 0.3 * sin(t * 4), 0.35)
	c.fill_style = "rgba(240,240,228,.22)"
	c.fill_rect(W / 2 - 45, 73, 90, 2)
	glow(c, W / 2, 74, 62 * pw, AMBER, 0.4, 0.3)
	c.fill_style = "#fff0cf" if pw > 0.92 else "#ffc27a"
	c.fill_rect(W / 2 - 45 * pw, 72.4, 90 * pw, 3.2)
	var dash = p.dash_ready and (p.on_ground or (p.jumped_this_air and p.vy <= Config.DASH_MAX_VY))
	poly(c, [W / 2 + 58, 69, W / 2 + 63, 74, W / 2 + 58, 79, W / 2 + 53, 74], "#eaf5ee" if dash else "rgba(234,245,238,.22)")

	c.text_align = "left"
	_shard(c, 34, 32, false)
	c.font = font(600, 19)
	c.fill_style = "#f3f0e4"
	c.fill_text(Util.s(Util.either(Util.g(world, "pickup_crystals"), 0)), 45, 38.5)
	c.font = font(600, 14)
	c.fill_style = "#e3ecf4"
	c.fill_text("SKOR " + Util.s(int(floor(world.score))), 28, 59)

	# fenerin gücü: azalınca kızarır ve titrer
	var low = world.light < Config.LIGHT.low
	var beat = 0.65 + 0.35 * sin(t * 9) if low else 1.0
	glow(c, 33, 73, 14, amber(), 0.25 + world.light * 0.6)
	poly(c, [33, 65, 37, 72, 35.6, 77, 33, 78.5, 30.4, 77, 29, 72], Color("#ff6a3c" if low else "#ffd79a", beat))
	c.fill_style = "rgba(240,240,228,.22)"
	c.fill_rect(45, 70.5, 62, 5)
	c.fill_style = Color("#ff6a3c" if low else "#ffc27a", beat)
	c.fill_rect(45, 70.5, 62 * world.light, 5)
	# patlatma bedeli: çizgiyi geçince çubuk parlar
	var ready = world.light >= world.rules.burst
	c.fill_style = "#ffffff" if ready else "rgba(255,255,255,.45)"
	c.fill_rect(45 + 62 * world.rules.burst - 0.8, 68.5, 1.6, 9)
	if ready:
		glow(c, 76, 73, 44, FLAME, 0.22 + 0.1 * sin(t * 4), 0.3)
	# üst üste yakılan meşaleler
	if world.torch_run > 0 or world.blaze > 0:
		for i in Config.TORCH_SET:
			var on = i < world.torch_run or world.blaze > 0
			if on:
				glow(c, 121 + i * 12, 73, 11, Color(1.0, 0.55, 0.22), 0.8)
			c.fill_style = "#ffb84a" if on else "rgba(240,240,228,.28)"
			c.begin_path()
			c.arc(121 + i * 12, 73, 3.4, 0, TAU)
			c.fill()

	var y = 98
	c.font = font(600, 14)
	if world.has_shield:
		poly(c, [33, y - 10, 38, y - 7.5, 37.4, y - 2.5, 33, y + 1.5, 28.6, y - 2.5, 28, y - 7.5], "#eaf5ee")
		c.fill_style = "#eaf5ee"
		c.fill_text("KALKAN", 44, y)
		y += 20
	var magnet = Util.either(Util.g(world, "magnet_timer"), 0)
	if magnet > 0:
		c.stroke_style = "#ffd79a"
		c.line_width = 1.6
		c.begin_path()
		c.arc(33, y - 4.5, 4, 0, TAU)
		c.stroke()
		c.fill_style = "#ffd79a"
		c.fill_text("ÇEKİM " + Util.s(int(ceil(magnet / 60.0))), 44, y)

	c.text_align = "center"
	if not burst_known and ready and p.on_ground and world.max_floor >= 1 and not world.tutorial.active:
		glow(c, W / 2, H - 104, 190, INK, 0.9, 0.2)
		c.font = font(600, 18)
		c.fill_style = "#ffe2ae"
		c.fill_text("Aşağı kaydır: ışığını patlat, yukarı fırla" if GameInput.is_touch else "↓ ile ışığını patlat, yukarı fırla", W / 2, H - 98)
	y = 100
	if world.combo.active:
		c.font = font(700, 28)
		c.fill_style = "#ffd79a"
		c.fill_text("×" + Util.s(world.combo.floors), W / 2, 106)
		var left = world.combo.timer / float(Config.COMBO_WINDOW)
		c.fill_rect(W / 2 - 22 * left, 111, 44 * left, 2)
		y = 131
	var frozen = Util.either(Util.g(world, "continue_freeze_frames"), 0)
	if frozen > 0 or world.storm_push_timer > 0:
		c.font = font(600, 14)
		c.fill_style = "#f3f0e4" if frozen > 0 else "#ffc27a"
		c.fill_text(("KARANLIK BEKLİYOR " if frozen > 0 else "KARANLIK ÇEKİLDİ ") + Util.s(int(ceil((frozen if frozen > 0 else world.storm_push_timer) / 60.0))), W / 2, y)
	c.restore()


func tutorial(c, text, progress, fade):
	if not text:
		return
	c.save()
	c.global_alpha = min(fade, 1)
	var y = H - 150.0
	glow(c, W / 2, y + 26, 230, INK, 0.95, 0.24)
	c.text_align = "center"
	c.text_baseline = "alphabetic"
	c.fill_style = "#ffe2ae"
	c.font = font(600, 19)
	c.fill_text(text, W / 2, y + 26)
	for i in range(progress.total):
		c.fill_style = "#ffc27a" if i < progress.current else "rgba(255,255,255,.22)"
		c.fill_rect(W / 2 - progress.total * 9 + i * 18 + 2, y + 40, 14, 2)
	c.restore()


# ---------- fener ışığı ve gölgeler ----------
const MAX_BOX = 28
const EMBER = Color(1.0, 0.62, 0.27)
const EMIT = {
	"spring": Color(0.95, 0.16, 0.16),
	"moving": Color(0.10, 0.62, 0.85),
	"cracked": Color(0.34, 0.12, 0.02),
	"normal": Color(0, 0, 0),
}

## Buraya kadar çizilen sahneyi aydınlatır. at: fenerin ekrandaki yeri.
func light(c, floors, cam, at, strength):
	if light_mat == null:
		light_mat = ShaderMaterial.new()
		light_mat.shader = load("res://scripts/render/lantern_light.gdshader")
	var boxes = PackedVector4Array()
	var emits = PackedVector4Array()
	for f in floors:
		var y = f.y - cam
		if f.broken or y < -60 or y > H + 20:
			continue
		var pieces = [[-14.0 - f.x, W + 14.0 - f.x]] if f.ground else parts(f)
		var e = EMIT["normal" if f.ground else f.kind]
		for s in pieces:
			if boxes.size() >= MAX_BOX:
				break
			var r = Rect2(f.x + s[0], y, s[1] - s[0], 120.0 if f.ground else Util.nn(Util.g(f, "h"), 31.6))
			# fener platformun içinden geçerken gölge birden sönmesin
			var q = (at - r.get_center()).abs() - r.size / 2.0
			var out = Vector2(maxf(q.x, 0), maxf(q.y, 0)).length() + minf(maxf(q.x, q.y), 0)
			boxes.append(Vector4(r.position.x, r.position.y, r.end.x, r.end.y))
			emits.append(Vector4(e.r, e.g, e.b, 0.88 * smoothstep(0.0, 10.0, out)))
	var n = boxes.size()
	boxes.resize(MAX_BOX)
	emits.resize(MAX_BOX)
	light_mat.set_shader_parameter("size", Vector2(W, H))
	light_mat.set_shader_parameter("lamp", at)
	light_mat.set_shader_parameter("warm", Color(lantern.color) if lantern else EMBER)
	light_mat.set_shader_parameter("power", strength * (1 + sin(t * 11) * 0.03 + sin(t * 17.3) * 0.025))
	light_mat.set_shader_parameter("count", n)
	light_mat.set_shader_parameter("gloom", gloom)
	light_mat.set_shader_parameter("boxes", boxes)
	light_mat.set_shader_parameter("emits", emits)
	c.screen_pass(light_mat, Rect2(0, 0, W, H))
