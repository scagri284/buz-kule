class_name Tower
extends RefCounted

## Kuleyi üreten ve geri dönüştüren yapı.
## 
## Katlar sonsuz: kamera yükseldikçe üstte yenileri doğar, altta kalanlar
## diziden çıkar. Böylece bellek sabit kalır, 10.000. katta da 10. kattaki
## kadar nesne tutulur.
## 
## Günün Kulesi modunda tarihten üretilen sabit tohum (PRNG) kullanılarak
## herkesin birebir aynı kat ve altın dizilimini oynaması sağlanır.
## Tarih dizesinden ("2026-12-25") deterministik 32-bit tohum üretir.
static func seed_from_date(date_str):
	var h = (2166136261) & 0xFFFFFFFF
	var s = Util.s(Util.either(date_str, "daily"))
	for i in range(s.length()):
		h ^= s.unicode_at(i)
		h = (Util.imul(h, 16777619)) & 0xFFFFFFFF
	return Util.either(h, 1)


## Deterministik rastgele sayı üreteci (mulberry32).
static func mulberry32(seed):
	var a = [(seed) & 0xFFFFFFFF]
	var _f1 = func():
		a[0] = a[0] & 0xFFFFFFFF
		a[0] = (a[0] + 0x6d2b79f5) & 0xFFFFFFFF
		var t = Util.imul(a[0] ^ (((a[0]) & 0xFFFFFFFF) >> 15), 1 | a[0])
		t = (t + Util.imul(t ^ (((t) & 0xFFFFFFFF) >> 7), 61 | t)) ^ t
		return ((t ^ (((t) & 0xFFFFFFFF) >> 14)) & 0xFFFFFFFF) / 4294967296.0
	return _f1


static func floor_y(n):
	return Config.GROUND_Y - n * Config.GAP


## Katın üstünde duran toplanabilir altın veya coin üretir (isteğe bağlı).
static func make_pickup(n, x, w, y, rng):
	if n < Economy.PICKUP_CHANCE.min_floor:
		return null

	var type = null
	if fmod(n, Economy.PICKUP_CHANCE.gold_every) == 0:
		type = "gold"
	else:
		var r = rng.call()
		if r < Economy.PICKUP_CHANCE.gold:
			type = "gold"
		elif r < Economy.PICKUP_CHANCE.gold + Economy.PICKUP_CHANCE.coin:
			type = "coin"
	if not type:
		return null

	# Dar katlarda ortada, geniş katlarda güvenli kenar payıyla yerleştir
	var margin = min(18, w * 0.3)
	var span = max(0, w - margin * 2)
	var px = x + margin + rng.call() * span
	var r = 9 if type == "gold" else 7.5
	return { "type": type, "x": px, "y": y - r - 7, "r": r, "collected": false, "phase": rng.call() * PI * 2 }


## Katın özel tipini belirler: normal, spring (yaylı), cracked (çatlak), moving (kayar).
static func pick_floor_kind(n, prev_floor, rng):
	if n == 0 or n % 50 == 0 or n < Config.SPECIAL_FLOORS.spring_from:
		return "normal"
	var biome = Config.theme_for(n).id
	var r = rng.call()
	var acc = 0

	if n >= Config.SPECIAL_FLOORS.spring_from:
		acc += Config.VINE_CHANCE if biome == "orman" else Config.SPECIAL_FLOORS.spring_chance
		if r < acc and Util.g(prev_floor, "kind") != "spring":
			return "spring"
	if n >= Config.SPECIAL_FLOORS.cracked_from:
		acc += Config.HOT_CHANCE if biome == "kor" else Config.SPECIAL_FLOORS.cracked_chance
		# Üst üste iki çatlak buz çıkmasın ki oyuncu sıkışmasın
		if r < acc and Util.g(prev_floor, "kind") != "cracked":
			return "cracked"
	if n >= Config.SPECIAL_FLOORS.moving_from:
		acc += Config.SPECIAL_FLOORS.moving_chance
		if r < acc:
			return "moving"
	return "normal"


## Kat üstünde sönük meşale. at: katın sol ucundan uzaklığı, kat kayarsa birlikte gider.
static func make_torch(n, w, rng):
	if n < Config.TORCH_FROM or (n - Config.TORCH_FROM) % Config.TORCH_EVERY != 0:
		return null
	return { "at": 12 + rng.call() * (w - 24), "no": int((n - Config.TORCH_FROM) / float(Config.TORCH_EVERY)), "lit": false }


static func make_floor(n, prev_floor = null, rng = Util.rand):
	var tight = min(n / float(Config.TIGHTEN_OVER), 1)
	# İlk 15 katta ısınma için biraz daha rahat platform genişliği
	var warmup_bonus = (1 - (n - 1) / 15.0) * 24 if n <= 15 else 0
	var max_w = min(Config.W - Config.WALL * 2 - 20, Config.FLOOR_MAX_W - tight * Config.TIGHTEN_MAX_W + warmup_bonus)
	var min_w = min(max_w, Config.FLOOR_MIN_W - tight * Config.TIGHTEN_MIN_W + warmup_bonus)
	# Her 50. kat "Zirve Kemeri" olarak daha geniş ve görkemli üretilir
	var w = max(168, min_w + rng.call() * (max_w - min_w)) if n > 0 and n % 50 == 0 else min_w + rng.call() * (max_w - min_w)

	# Ardışık katların ulaşılabilir yatay mesafede kalmasını sağla
	var min_x = Config.WALL
	var max_x = Config.W - Config.WALL - w
	if prev_floor and (not prev_floor.ground):
		var prev_center = prev_floor.x + prev_floor.w / 2.0
		min_x = max(Config.WALL, prev_center - Config.FLOOR_MAX_DX - w / 2.0)
		max_x = min(Config.W - Config.WALL - w, prev_center + Config.FLOOR_MAX_DX - w / 2.0)
		if min_x > max_x:
			min_x = Config.WALL
			max_x = Config.W - Config.WALL - w
	var x = min_x + rng.call() * max(0, max_x - min_x)
	var y = floor_y(n)
	var kind = pick_floor_kind(n, prev_floor, rng)

	# Kayar katlar için yumuşak yatay hız
	var mvx = 0
	if kind == "moving":
		var spd = Config.SPECIAL_FLOORS.moving_speed_min + rng.call() * (Config.SPECIAL_FLOORS.moving_speed_max - Config.SPECIAL_FLOORS.moving_speed_min)
		mvx = spd if rng.call() < 0.5 else -spd

	var biome = Config.theme_for(n).id
	var hot = biome == "kor" and kind == "cracked"
	return {
		"n": n,
		"slick": biome == "buz" and kind != "spring",
		"hot": hot,
		"x": x,
		"prev_x": x,
		"w": w,
		"y": y,
		"ground": false,
		"kind": kind,
		"mvx": mvx,
		"cracking": false,
		"crack_timer": Config.HOT_FRAMES if hot else Config.SPECIAL_FLOORS.crack_frames,
		"broken": false,
		"spring_bounce": 0,
		"land_dip": 0,  # inişte hafif esneme animasyonu
		"pickup": make_pickup(n, x, w, y, rng),
		"torch": make_torch(n, w, rng),
	}


## İki kat arasında havada kavis şeklinde dizili 3'lü altın/coin yayını üretir.
static func make_aerial_arc(n, rng):
	if n < 6 or n % 7 != 0:
		return null
	var cx = Config.WALL + 72 + rng.call() * (Config.W - Config.WALL * 2 - 144)
	var base_y = floor_y(n) - Config.GAP * 0.55
	var dir = 1 if rng.call() < 0.5 else -1
	var span = 52
	var peak = 26
	var items = [
		{ "type": "coin", "x": cx - span * dir, "y": base_y, "r": 7.5, "collected": false, "phase": rng.call() * 6 },
		{ "type": "gold", "x": cx, "y": base_y - peak, "r": 9, "collected": false, "phase": rng.call() * 6 },
		{ "type": "coin", "x": cx + span * dir, "y": base_y, "r": 7.5, "collected": false, "phase": rng.call() * 6 },
	]
	return { "n": n, "y": base_y, "items": items }


## Kulede fırtınayı geri iten Sıcak Fener üretir (14. kattan sonra her 12 katta bir).
static func make_lantern(n, rng):
	if n < 14 or (n - 14) % 12 != 0:
		return null
	var x = Config.WALL + 52 + rng.call() * (Config.W - Config.WALL * 2 - 104)
	var y = floor_y(n) - 34
	return { "n": n, "x": x, "y": y, "r": 12, "collected": false, "phase": rng.call() * PI * 2 }


## Kulenin kenarında yukarı süzülme sağlayan Dikey Rüzgâr Sütunu üretir (22. kattan sonra).
static func make_updraft(n, rng):
	if n < 22 or (n - 22) % 16 != 0:
		return null
	var w = 66
	var h = Config.GAP * 3.4
	var on_left = rng.call() < 0.5
	var x = Config.WALL + 10 if on_left else Config.W - Config.WALL - 10 - w
	var bottom_y = floor_y(n)
	return { "n": n, "x": x, "y": bottom_y - h, "w": w, "h": h, "bottom_y": bottom_y, "phase": rng.call() * PI * 2 }


## 20. kattan sonra nadir çıkan, 8 sn boyunca yakındaki altınları çeken Buz Mıknatısı.
static func make_magnet(n, rng):
	if n < Config.MAGNET_FROM_FLOOR or fmod(n - Config.MAGNET_FROM_FLOOR, Config.MAGNET_EVERY) != 0:
		return null
	var x = Config.WALL + 56 + rng.call() * (Config.W - Config.WALL * 2 - 112)
	var y = floor_y(n) - 34
	return { "n": n, "x": x, "y": y, "r": 11.5, "collected": false, "phase": rng.call() * PI * 2 }


## 25. kattan sonra nadir çıkan, 1 kez düşüşten kurtaran Buz Kalkanı kristali üretir.
static func make_shield(n, rng):
	if n < Config.SHIELD_FROM_FLOOR or fmod(n - Config.SHIELD_FROM_FLOOR, Config.SHIELD_EVERY) != 0:
		return null
	var x = Config.WALL + 58 + rng.call() * (Config.W - Config.WALL * 2 - 116)
	var y = floor_y(n) - 36
	return { "n": n, "x": x, "y": y, "r": 12, "collected": false, "phase": rng.call() * PI * 2 }


## 45. kattan sonra çıkan bağlı Hız Kapısı / Portal çifti üretir.
static func make_portal_pair(n, rng):
	if n < Config.PORTAL_FROM_FLOOR or fmod(n - Config.PORTAL_FROM_FLOOR, Config.PORTAL_EVERY) != 0:
		return null
	var left_first = rng.call() < 0.5
	var ax = Config.WALL + 44 if left_first else Config.W - Config.WALL - 44
	var bx = Config.W - Config.WALL - 44 if left_first else Config.WALL + 44
	var ay = floor_y(n) - 34
	var by = floor_y(n + 1) - 34
	return {
		"n": n,
		"y": ay,
		"a": { "x": ax, "y": ay, "r": 15 },
		"b": { "x": bx, "y": by, "r": 15 },
		"phase": rng.call() * PI * 2,
	}


var rng
var seed
var arcs
var lanterns
var updrafts
var shields
var portals
var magnets
var bonus_drops
var floors


func _init():
	rng = Util.rand
	seed = null
	reset()

func reset(seed = null):
	self.seed = seed
	rng = mulberry32(seed) if seed != null else Util.rand
	arcs = []
	lanterns = []
	updrafts = []
	shields = []
	portals = []
	magnets = []
	bonus_drops = []  # Buz Şahini'nin havaya bıraktığı tekil altınlar
	floors = [{
		"n": 0,
		"x": 0,
		"prev_x": 0,
		"w": Config.W,
		"y": Config.GROUND_Y,
		"ground": true,
		"kind": "normal",
		"mvx": 0,
		"cracking": false,
		"crack_timer": 0,
		"broken": false,
		"spring_bounce": 0,
		"land_dip": 0,
		"pickup": null,
	}]
	for i in range(1, 24 + 1):
		floors.append(make_floor(i, floors[floors.size() - 1], rng))
		var arc = make_aerial_arc(i, rng)
		if arc:
			arcs.append(arc)
		var lan = make_lantern(i, rng)
		if lan:
			lanterns.append(lan)
		var up = make_updraft(i, rng)
		if up:
			updrafts.append(up)
		var sh = make_shield(i, rng)
		if sh:
			shields.append(sh)
		var pt = make_portal_pair(i, rng)
		if pt:
			portals.append(pt)
		var mg = make_magnet(i, rng)
		if mg:
			magnets.append(mg)

## Kameranın üstünde tampon kat bırak, altta kalanları at.
func recycle(cam_y):
	var top = floors[floors.size() - 1]
	var guard = 0
	while top.y > cam_y - 300 and guard < 40:
		var next_n = top.n + 1
		floors.append(make_floor(next_n, top, rng))
		var arc = make_aerial_arc(next_n, rng)
		if arc:
			arcs.append(arc)
		var lan = make_lantern(next_n, rng)
		if lan:
			lanterns.append(lan)
		var up = make_updraft(next_n, rng)
		if up:
			updrafts.append(up)
		var sh = make_shield(next_n, rng)
		if sh:
			shields.append(sh)
		var pt = make_portal_pair(next_n, rng)
		if pt:
			portals.append(pt)
		var mg = make_magnet(next_n, rng)
		if mg:
			magnets.append(mg)
		top = floors[floors.size() - 1]
		guard += 1
	while floors.size() > 2 and floors[0].y > cam_y + Config.H + 240:
		floors.pop_front()
	while arcs.size() > 0 and arcs[0].y > cam_y + Config.H + 240:
		arcs.pop_front()
	while lanterns.size() > 0 and lanterns[0].y > cam_y + Config.H + 240:
		lanterns.pop_front()
	while updrafts.size() > 0 and updrafts[0].y > cam_y + Config.H + 240:
		updrafts.pop_front()
	while shields.size() > 0 and shields[0].y > cam_y + Config.H + 240:
		shields.pop_front()
	while portals.size() > 0 and portals[0].y > cam_y + Config.H + 240:
		portals.pop_front()
	while magnets.size() > 0 and magnets[0].y > cam_y + Config.H + 240:
		magnets.pop_front()
	while bonus_drops.size() > 0 and bonus_drops[0].y > cam_y + Config.H + 240:
		bonus_drops.pop_front()

## Her 60Hz karede kayar katları hareket ettirir ve çatlak buzların süresini işler.
## @returns {Array} bu karede kırılan çatlak katların listesi
func update():
	var just_broken = []
	for f in floors:
		f.prev_x = f.x
		if f.spring_bounce > 0.01:
			f.spring_bounce *= 0.82
		else:
			f.spring_bounce = 0
		if f.land_dip > 0.05:
			f.land_dip *= 0.76
		else:
			f.land_dip = 0

		if f.kind == "moving" and f.mvx != 0:
			f.x += f.mvx
			var left_bound = Config.WALL + 6
			var right_bound = Config.W - Config.WALL - 6 - f.w
			if f.x <= left_bound:
				f.x = left_bound
				f.mvx = abs(f.mvx)
			elif f.x >= right_bound:
				f.x = right_bound
				f.mvx = -abs(f.mvx)
			# Üstündeki toplanmamış coin/altın da katla birlikte kayar
			if f.pickup and (not f.pickup.collected):
				f.pickup.x += f.x - f.prev_x

		if f.kind == "cracked" and f.cracking and (not f.broken):
			f.crack_timer -= 1
			if f.crack_timer <= 0:
				f.broken = true
				just_broken.append(f)
	return just_broken

## Yalnızca düşerken ve yalnızca üst yüzeyden çarpışma.
## Yatay genişlik karakterin gerçek gövde/ayak genişliğine (7.5px) göre
## tutulur ki bloğun dışında boşlukta havada durma hissi olmasın.
func collide(px, py, prev_bottom, half_w, half_h):
	var bottom = py + half_h
	var foot_half = min(half_w, 7.5)
	for f in floors:
		if f.broken:
			continue
		if prev_bottom <= f.y + 3 and bottom >= f.y and px + foot_half > f.x and px - foot_half < f.x + f.w:
			return f
	return null

## Devam etme durumunda oyuncunun güvenle doğacağı geniş ve sağlam bir kat hazırlar.
func ensure_safe_continue_floor(target_n):
	var n = max(1, int(floor(Util.either(Util.num(target_n), 1))))
	var safe_x = Config.WALL + 16
	var safe_w = Config.W - Config.WALL * 2 - 32  # duvarlar arasında neredeyse tam genişlik
	var floor_ = Util.find(floors, func(f): return f.n == n)
	if floor_:
		floor_.slick = false
		floor_.hot = false
		floor_.x = safe_x
		floor_.prev_x = safe_x
		floor_.w = safe_w
		floor_.kind = "normal"
		floor_.mvx = 0
		floor_.cracking = false
		floor_.broken = false
		floor_.pickup = null
		floor_.safe_continue = true
	else:
		floor_ = {
			"n": n,
			"x": safe_x,
			"prev_x": safe_x,
			"w": safe_w,
			"y": floor_y(n),
			"ground": false,
			"kind": "normal",
			"mvx": 0,
			"cracking": false,
			"crack_timer": 0,
			"broken": false,
			"spring_bounce": 0,
			"land_dip": 0,
			"pickup": null,
			"safe_continue": true,
		}
		floors.append(floor_)
		floors.sort_custom(func(a, b): return (a.n - b.n) < 0)
	return floor_

## Oyuncunun tam altındaki en yakın kata olan dikey mesafeyi döndürür.
## İnmek üzereyken zıplama toleransını Buz Atılımı'ndan ayırmak için kullanılır.
func distance_below(px, feet_y, half_w):
	var best = INF
	var foot_half = min(half_w, 7.5)
	for f in floors:
		if f.broken:
			continue
		if px + foot_half > f.x and px - foot_half < f.x + f.w:
			var d = f.y - feet_y
			if d >= -2 and d < best:
				best = d
	return best

## Oyuncunun değdiği Sıcak Fener'i yalnızca bir kez toplar.
func collect_lantern(px, py, half_w, half_h):
	for l in lanterns:
		if l.collected:
			continue
		var dx = abs(px - l.x)
		var dy = abs(py - l.y)
		if dx <= half_w + l.r + 5 and dy <= half_h + l.r + 5:
			l.collected = true
			return l
	return null

## Oyuncu şu an bir Dikey Rüzgâr Sütunu içinde mi?
func in_updraft(px, py):
	for u in updrafts:
		if px >= u.x and px <= u.x + u.w and py >= u.y and py <= u.bottom_y:
			return u
	return null

## Oyuncunun değdiği tek kullanımlık Buz Kalkanı'nı yalnızca bir kez toplar.
func collect_shield(px, py, half_w, half_h):
	for s in shields:
		if s.collected:
			continue
		if abs(px - s.x) <= half_w + s.r + 5 and abs(py - s.y) <= half_h + s.r + 5:
			s.collected = true
			return s
	return null

## Oyuncu bir Hız Kapısı (Portal) halkasına değdiyse giriş ve çıkış noktalarını döndürür.
func hit_portal(px, py, half_w, half_h):
	for p in portals:
		if abs(px - p.a.x) <= half_w + p.a.r and abs(py - p.a.y) <= half_h + p.a.r:
			return { "pair": p, "from": p.a, "to": p.b }
		if abs(px - p.b.x) <= half_w + p.b.r and abs(py - p.b.y) <= half_h + p.b.r:
			return { "pair": p, "from": p.b, "to": p.a }
	return null

## Buz Şahini'nin bıraktığı tekil bonus altını havaya ekler.
func add_bonus_gold(x, y):
	bonus_drops.append({
		"type": "gold",
		"x": x,
		"y": y,
		"r": 9,
		"collected": false,
		"phase": rng.call() * PI * 2,
	})

## Yanından geçilen sönük meşaleyi bulur.
func touch_torch(px, py):
	for f in floors:
		var q = Util.g(f, "torch")
		if q and not q.lit and not f.broken and abs(px - f.x - q.at) < 30 and py > f.y - 58 and py < f.y + 8:
			return f
	return null

## Oyuncunun değdiği Buz Mıknatısı'nı yalnızca bir kez toplar.
func collect_magnet(px, py, half_w, half_h):
	for m in magnets:
		if m.collected:
			continue
		if abs(px - m.x) <= half_w + m.r + 5 and abs(py - m.y) <= half_h + m.r + 5:
			m.collected = true
			return m
	return null

## Mıknatıs aktifken yarıçap içindeki tüm coin ve altınları oyuncuya doğru çeker.
func pull_pickups(px, py, radius):
	var pull = func(p):
		if (not p) or p.collected:
			return
		var dx = px - p.x
		var dy = py - p.y
		var dist = Vector2(dx, dy).length()
		if dist > 1 and dist <= radius:
			var spd = 4.2 + (1 - dist / float(radius)) * 6.5
			p.x += dx / float(dist) * min(spd, dist)
			p.y += dy / float(dist) * min(spd, dist)
	for f in floors:
		pull.call(f.pickup)
	for arc in arcs:
		for p in arc.items:
			pull.call(p)
	for p in bonus_drops:
		pull.call(p)

## Oyuncunun değdiği blok, havadaki 3'lü kavis veya Şahin bonus ödülünü alır.
## Aynı ödül asla iki kez toplanamaz.
func collect_pickup(px, py, half_w, half_h):
	for f in floors:
		var p = f.pickup
		if (not p) or p.collected:
			continue
		var dx = abs(px - p.x)
		var dy = abs(py - p.y)
		if dx <= half_w + p.r + 3 and dy <= half_h + p.r + 3:
			p.collected = true
			return { "type": p.type, "x": p.x, "y": p.y, "floor_n": f.n, "aerial": false }
	for arc in arcs:
		for p in arc.items:
			if p.collected:
				continue
			var dx = abs(px - p.x)
			var dy = abs(py - p.y)
			if dx <= half_w + p.r + 5 and dy <= half_h + p.r + 5:
				p.collected = true
				return { "type": p.type, "x": p.x, "y": p.y, "floor_n": arc.n, "aerial": true }
	for p in bonus_drops:
		if p.collected:
			continue
		var dx = abs(px - p.x)
		var dy = abs(py - p.y)
		if dx <= half_w + p.r + 5 and dy <= half_h + p.r + 5:
			p.collected = true
			return { "type": p.type, "x": p.x, "y": p.y, "floor_n": 0, "aerial": true }
	return null
