class_name Fx
extends RefCounted

## Havuzlanmış parçacık sistemi.
## Her patlamada yeni nesne ayırmak, çöp toplayıcıyı tetikleyip
## oyunun ortasında takılmaya yol açar. Bunun yerine sabit boyutlu bir
## havuzdan ödünç alıp geri veriyoruz — çalışma sırasında sıfır ayırma.
const MAX = 320


class Particles extends RefCounted:
	var pool
	var cursor


	func _init():
		pool = Util.array(MAX)
		for i in range(MAX):
			pool[i] = { "x": 0, "y": 0, "px": 0, "py": 0, "vx": 0, "vy": 0, "life": 0, "r": 0, "color": "#fff", "alive": false }
		cursor = 0

	func clear():
		for p in pool:
			p.alive = false

	func spawn(x, y, color, opts = {}):
		var p = pool[cursor]
		cursor = (cursor + 1) % MAX
		p.px = x
		p.x = p.px
		p.py = y
		p.y = p.py
		p.vx = Util.nn(Util.g(opts, "vx"), (randf() - 0.5) * 7)
		p.vy = Util.nn(Util.g(opts, "vy"), -randf() * 6 - 1)
		p.life = 1
		p.decay = Util.nn(Util.g(opts, "decay"), 0.028)
		p.gravity = Util.nn(Util.g(opts, "gravity"), 0.34)
		p.r = Util.nn(Util.g(opts, "r"), 1.6 + randf() * 2.6)
		p.color = color
		p.alive = true

	func burst(x, y, color, count, opts = {}):
		for i in range(count):
			spawn(x, y, color, opts)

	func update():
		for p in pool:
			if not p.alive:
				continue
			p.px = p.x
			p.py = p.y
			p.x += p.vx
			p.y += p.vy
			p.vy += p.gravity
			p.vx *= 0.98
			p.life -= p.decay
			if p.life <= 0:
				p.alive = false


## Ekranda beliren yazılar (combo adı, puan).
class Popups extends RefCounted:
	var items


	func _init():
		items = []

	func clear():
		items.clear()

	func add(text, color, big = false):
		# Aynı anda birden fazla bildirim çıkarsa üst üste binmesin diye eskileri yukarı kaydır
		for u in items:
			if u.big == big and abs(u.y) < (36 if big else 24):
				u.y -= 32 if big else 22
		items.append({ "text": text, "color": color, "big": big, "life": 1, "y": 0 })
		if items.size() > 12:
			items.pop_front()

	func update():
		for i in range(items.size() - 1, -1, -1):
			var u = items[i]
			u.life -= 0.013 if u.big else 0.022
			u.y -= 0.7 if u.big else 1.1
			if u.life <= 0:
				items.pop_at(i)


## Yüksek hızda beliren hız çizgileri.
class SpeedLines extends RefCounted:
	var items


	func _init():
		items = []

	func clear():
		items.clear()

	func add(x, y, dir):
		items.append({ "x": x, "y": y, "len": 10 + randf() * 22, "life": 1, "dir": dir })
		if items.size() > 40:
			items.pop_front()

	func update():
		for i in range(items.size() - 1, -1, -1):
			items[i].life -= 0.09
			if items[i].life <= 0:
				items.pop_at(i)

## Kozmetik hareket izleri için havuzlanmış parçacık dizisi.
## Platformları kapatmaması için küçük, kısa ömürlü ve sınırlı sayıdadır.
const MAX_TRAIL = 72


class TrailParticles extends RefCounted:
	var pool
	var cursor


	func _init():
		pool = Util.array(MAX_TRAIL)
		for i in range(MAX_TRAIL):
			pool[i] = {
				"x": 0,
				"y": 0,
				"px": 0,
				"py": 0,
				"vx": 0,
				"vy": 0,
				"life": 0,
				"decay": 0.05,
				"r": 3,
				"rot": 0,
				"alt": false,
				"alive": false,
			}
		cursor = 0

	func clear():
		for p in pool:
			p.alive = false

	func spawn(x, y, trail_id):
		var p = pool[cursor]
		cursor = (cursor + 1) % MAX_TRAIL
		p.px = x + (randf() - 0.5) * 10
		p.x = p.px
		p.py = y + (randf() - 0.5) * 10
		p.y = p.py
		p.life = 1
		p.rot = randf() * PI
		p.alt = cursor % 2 == 0
		if trail_id == "kar-izi":
			p.vx = (randf() - 0.5) * 0.6
			p.vy = 0.55 + randf() * 0.5
			p.r = 3.2 + randf() * 1.4
			p.decay = 0.042
		elif trail_id == "alev-izi":
			p.vx = (randf() - 0.5) * 0.8
			p.vy = -0.8 - randf() * 0.7
			p.r = 3.0 + randf() * 1.5
			p.decay = 0.055
		elif trail_id == "ates-bocegi":
			p.vx = (randf() - 0.5) * 1.4
			p.vy = (randf() - 0.5) * 1.2
			p.r = 2.6 + randf() * 1.2
			p.decay = 0.03
		elif trail_id == "kuzgun-tuyu":
			p.vx = (randf() - 0.5) * 0.9
			p.vy = 0.5 + randf() * 0.4
			p.r = 3.4 + randf() * 1.2
			p.decay = 0.032
		else:
			# yildiz-izi
			p.vx = (randf() - 0.5) * 0.7
			p.vy = (randf() - 0.5) * 0.5
			p.r = 3.0 + randf() * 1.4
			p.decay = 0.048
		p.alive = true

	func update():
		for p in pool:
			if not p.alive:
				continue
			p.px = p.x
			p.py = p.y
			p.x += p.vx
			p.y += p.vy
			p.life -= p.decay
			if p.life <= 0:
				p.alive = false

## Genişleyen şok dalgası / halka efektleri (iniş, yaylı fırlatma, coin, duvar sekmesi).
## Sabit havuzda tutulur, çalışma anında yeni nesne ayırmaz.
const MAX_RINGS = 24


class Shockwaves extends RefCounted:
	var pool
	var cursor


	func _init():
		pool = Util.array(MAX_RINGS)
		for i in range(MAX_RINGS):
			pool[i] = {
				"x": 0,
				"y": 0,
				"r": 0,
				"max_r": 20,
				"scale_y": 1,
				"color": "#a8e5f0",
				"line_w": 2,
				"life": 0,
				"decay": 0.06,
				"alive": false,
			}
		cursor = 0

	func clear():
		for s in pool:
			s.alive = false

	func spawn(x, y, color, opts = {}):
		var s = pool[cursor]
		cursor = (cursor + 1) % MAX_RINGS
		s.x = x
		s.y = y
		s.r = Util.nn(Util.g(opts, "start_r"), 4)
		s.max_r = Util.nn(Util.g(opts, "max_r"), 28)
		s.scale_y = Util.nn(Util.g(opts, "scale_y"), 1)
		s.color = color
		s.line_w = Util.nn(Util.g(opts, "line_w"), 2.2)
		s.life = 1
		s.decay = Util.nn(Util.g(opts, "decay"), 0.065)
		s.alive = true

	func update():
		for s in pool:
			if not s.alive:
				continue
			s.life -= s.decay
			s.r += (s.max_r - s.r) * 0.24
			if s.life <= 0:
				s.alive = false

## Yüksek hız / Buz Dalışı / Yaylı fırlatma / Duvar Zinciri sırasında
## oyuncunun arkasında süzülen yarı saydam hayalet izler (afterimage).
const MAX_GHOSTS = 10


class Afterimages extends RefCounted:
	var pool
	var cursor


	func _init():
		pool = Util.array(MAX_GHOSTS)
		for i in range(MAX_GHOSTS):
			pool[i] = {
				"x": 0,
				"y": 0,
				"face": 1,
				"squash": 1,
				"spin": 0,
				"color": "#a8e5f0",
				"life": 0,
				"alive": false,
			}
		cursor = 0

	func clear():
		for g in pool:
			g.alive = false

	func spawn(player, color = "#a8e5f0"):
		var g = pool[cursor]
		cursor = (cursor + 1) % MAX_GHOSTS
		g.x = player.x
		g.y = player.y
		g.face = player.face
		g.squash = player.squash
		g.spin = Util.either(Util.g(player, "spin_angle"), 0)
		g.color = color
		g.life = 1
		g.alive = true

	func update():
		for g in pool:
			if not g.alive:
				continue
			g.life -= 0.1
			if g.life <= 0:
				g.alive = false


## Yüksek combo kademesinde, inilen katın üstünde açılan buz patlaması.
class FrostNova extends RefCounted:
	const FRAMES = 48
	const TICKS = 2  # her resim kaç oyun karesi kalır
	var floor_ = null
	var dx = 0.0  # patlamanın kata göre yeri; kat kayarsa onunla gider
	var age = 0

	func clear():
		floor_ = null

	func spawn(x, on_floor):
		floor_ = on_floor
		dx = x - on_floor.x
		age = 0

	func update():
		if floor_ == null:
			return
		age += 1
		if age >= FRAMES * TICKS or Util.g(floor_, "broken"):  # kırılan katla birlikte kaybolur
			floor_ = null


## Hazır karelerden oynayan tek seferlik efektler: kat kırılması, sert iniş tozu, rekor konfetisi.
class Bursts extends RefCounted:
	# frames: kare sayısı, ticks: her karenin kaç oyun karesi kaldığı, variants: farklı çekim sayısı
	const KINDS = {
		"shatter": { "frames": 24, "ticks": 2, "variants": 3 },
		"dust": { "frames": 18, "ticks": 2, "variants": 1 },
		"confetti": { "frames": 36, "ticks": 3, "variants": 1 },
	}
	const SHATTER_PIECE = 48.0
	var items = []

	func clear():
		items.clear()

	func spawn(kind, x, y, floor_ = null, variant = 0):
		items.append({
			"kind": kind,
			"x": x,
			"y": y,
			"floor_": floor_,  # varsa efekt bu katla birlikte kayar ve onunla kaybolur
			"dx": x - floor_.x if floor_ else 0.0,
			"variant": variant,
			"age": 0,
		})

	## Kırılan katı genişliğine göre yan yana parçalara böler.
	func shatter(floor_):
		var n = int(ceil(floor_.w / SHATTER_PIECE))
		var step = floor_.w / float(n)
		for i in n:
			spawn("shatter", floor_.x + step * (i + 0.5), floor_.y, null, (i + int(floor_.n)) % KINDS.shatter.variants)

	func update():
		for i in range(items.size() - 1, -1, -1):
			var b = items[i]
			b.age += 1
			var k = KINDS[b.kind]
			if b.age >= k.frames * k.ticks or (b.floor_ and Util.g(b.floor_, "broken")):
				items.remove_at(i)
