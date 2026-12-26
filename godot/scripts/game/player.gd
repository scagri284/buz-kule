class_name Player
extends RefCounted

## Oyuncu fiziği.
## 
## Oyunun tek kuralı burada:  zıplama gücü = JUMP_BASE + |vx| * JUMP_SPEED
## Yani yükseğe çıkmanın tek yolu önce yatayda hızlanmak. Duvardan sekmek
## de bu yüzden var — dar bir alanda hız biriktirmenin yolu.
const NEUTRAL = { "accel": 1, "max_speed": 1, "jump": 1, "gnd_friction": 1, "air_friction": 1 }


var w
var h
var mods
var look
var max_speed
var gnd_friction
var air_friction
var ground_terminal
var x
var y
var px
var py
var vx
var vy
var on_ground
var face
var squash
var last_floor
var jump_from
var run_phase
var jump_count
var wall_bounces
var wall_chain
var wall_chain_timer
var last_wall_side
var max_jump_power
var jump_buffer
var coyote
var diving
var drop_boost_timer
var ground_floor
var spin_angle
var spin_speed
var air_frames
var jumped_this_air
var dash_ready
var dash_glow
var in_wind
var knocked  # avcı çarptı: kaç kare daha katlara tutunamaz


func _init():
	w = 22
	h = 30
	mods = NEUTRAL
	look = null
	reset()

## Karakterin fizik çarpanlarını uygular.
## Sürtünme çarpanı doğrudan değil, 1'e olan uzaklık üzerinden ölçekleniyor:
## 0.905 * 1.04 = 0.941 gibi bir değer "biraz daha kaygan" demek, ama
## 1'i geçerse hızlanan bir cisim oluşur. Bu yüzden 0.995'te kırpılıyor.
func set_character(char_):
	mods = Util.merged([NEUTRAL, Util.either(Util.g(char_, "mods"), {})])
	look = Util.either(Util.g(char_, "look"), null)
	max_speed = Config.MAX_SPEED * mods.max_speed
	gnd_friction = min(Config.FRIC_GND * mods.gnd_friction, 0.985)
	air_friction = min(Config.FRIC_AIR * mods.air_friction, 0.995)

	# Yerdeki denge hızı: v = a·f / (1−f)
	# Sürtünme her karede hızı kırptığı için yerde ulaşılabilecek bir tavan
	# var ve bu tavan MAX_SPEED'in çok altında. `power` bu gerçek tavana
	# göre ölçülüyor — aksi halde hız çubuğu hiç dolmaz ve "tam hızda zıpla"
	# türü hedefler ulaşılamaz olur. Zıplama yüksekliği hâlâ ham hıza bağlı,
	# yani hızlı karakter yine daha yükseğe çıkıyor.
	var a = Config.ACCEL * mods.accel
	var terminal = a * gnd_friction / float(1 - gnd_friction)
	ground_terminal = max(0.001, min(max_speed, terminal))

func reset():
	if not max_speed:
		set_character(null)
	x = Config.W / 2.0
	y = Config.GROUND_Y - h / 2.0
	px = x
	py = y
	vx = 0
	vy = 0
	on_ground = true
	face = 1
	squash = 1
	last_floor = 0
	jump_from = 0
	run_phase = 0
	jump_count = 0
	wall_bounces = 0
	wall_chain = 0  # üst üste zıt duvarlardan sekme zinciri (2+ = Overdrive)
	wall_chain_timer = 0  # zincirin geçerli kalma süresi (kare)
	last_wall_side = 0  # son çarpılan duvar (-1 sol, +1 sağ); aynı duvarda zincir artmaz
	max_jump_power = 0
	jump_buffer = 0  # yere inmeden önce basılan zıplama için kalan kare sayısı
	coyote = 0  # kenardan ayrıldıktan sonra zıplama toleransı (kare)
	diving = false  # havada hızlı iniş (Buz Dalışı) aktif mi
	drop_boost_timer = 0  # dalış inişinden sonra yaylanma bonusu penceresi
	ground_floor = null  # üzerinde durulan kat (kayar kat taşıması için)
	spin_angle = 0  # yüksek zıplama / yaylı fırlatmada 360° takla açısı (radyan)
	spin_speed = 0  # takla dönüş hızı
	air_frames = 0  # havada geçirilen kare sayısı
	jumped_this_air = false  # bu havalanma gerçek zıplamayla mı başladı (düşerek değil)
	dash_ready = true  # havada ZIPLA ile tek kullanımlık yatay Buz Atılımı hazır mı
	dash_glow = 0  # atılım sonrası kısa parlama sayacı
	knocked = 0
	in_wind = false  # şu an dikey rüzgâr sütunu içinde mi

## Havada coin, altın veya fener toplanınca Buz Atılımı hakkını yeniler.
func refresh_dash():
	if dash_ready:
		return false
	dash_ready = true
	dash_glow = 14
	return true

## 0..1 — yerde ulaşılabilir azami hıza oranla. Gösterge ve efekt şiddeti.
var power:
	get:
		return min(abs(vx) / float(ground_terminal), 1)

## @param {object} input
## @param {object} events  tepki toplayıcı: {jumped, wallHit, landedOn}
## @param {Tower} tower
func update(input, tower, events):
	px = x
	py = y

	# Kayar katın üstündeysek katın hareketini oyuncuya aktar
	if on_ground and ground_floor and (not ground_floor.broken) and ground_floor.mvx:
		x += ground_floor.x - ground_floor.prev_x

	# --- yatay ---
	var dir = 0
	if input.left:
		dir -= 1
	if input.right:
		dir += 1

	# Havada daha kontrollü ivme; yerde ters yöne frene basılınca ekstra tutuş
	var accel_mult = 1 if on_ground else Config.AIR_ACCEL_MULT
	var slick = on_ground and ground_floor and Util.g(ground_floor, "slick")
	if on_ground and dir != 0 and vx != 0 and signf(dir) != signf(vx) and not slick:
		accel_mult = Config.BRAKE_MULT
	vx += dir * Config.ACCEL * mods.accel * accel_mult
	vx *= max(gnd_friction, Config.SLICK_FRIC) if slick else (gnd_friction if on_ground else air_friction)
	vx = max(-max_speed, min(max_speed, vx))
	if abs(vx) < 0.06:
		vx = 0
	if vx != 0:
		face = 1 if vx > 0 else -1

	# --- zıplama toleransı: yere inmeden en fazla 6 kare önce basışı sakla ---
	if input.jump_edge:
		jump_buffer = Config.JUMP_BUFFER_FRAMES

	# --- zıplama: hız yüksekliğe dönüşür (yerde veya kenar toleransındayken, tek basış = tek zıplama) ---
	if jump_buffer > 0 and (on_ground or coyote > 0):
		var power = self.power
		if power > max_jump_power:
			max_jump_power = power
		var drop_boost = Config.DROP_JUMP_BONUS if drop_boost_timer > 0 else 1
		vy = -(Config.JUMP_BASE + abs(vx) * Config.JUMP_SPEED) * mods.jump * drop_boost
		on_ground = false
		ground_floor = null
		diving = false
		air_frames = 0
		jumped_this_air = true
		coyote = 0  # zıplama yapılınca kenar hakkı hemen biter (çift zıplama yok)
		jump_from = last_floor
		squash = 0.72
		jump_count += 1
		jump_buffer = 0  # kullanıldığı anda temizle ki ikinci kez zıplamasın
		# Yüksek hızda veya dalış bonuslu zıplamada şık 360° havada takla başlat
		if power > 0.72 or drop_boost > 1:
			spin_angle = 0.01
			spin_speed = PI * 2 / 22.0
		else:
			spin_angle = 0
			spin_speed = 0
		if drop_boost > 1:
			drop_boost_timer = 0
			events.drop_boosted = true
		events.jumped = power
	elif input.jump_edge and (not on_ground) and coyote == 0 and jumped_this_air and dash_ready and air_frames >= Config.DASH_MIN_AIR_FRAMES and vy <= Config.DASH_MAX_VY:
		# Havada aynı ZIPLA tuşuna ikinci basış = yatay Buz Atılımı (ekstra tuş yok!)
		# Yalnızca gerçek bir zıplamanın yükseliş/tepe anında çalışır; bloktan düşünce
		# veya aşağı düşerken asla yukarı çıkarmaz.
		var dash_dir = dir if dir != 0 else face
		face = dash_dir
		vx = dash_dir * min(max_speed, max(abs(vx) * 1.15, Config.DASH_VX))
		vy = min(vy, -Config.DASH_VY)
		diving = false
		dash_ready = false
		dash_glow = 18
		jump_buffer = 0
		squash = 0.72
		spin_angle = 0.01
		spin_speed = PI * 2 / 18.0
		events.dashed = true

	# --- Buz Dalışı: havada aşağı basınca dikey hızla nokta inişi yap ---
	if (not on_ground) and input.down_edge and (not diving):
		diving = true
		spin_angle = 0
		spin_speed = 0
		vy = max(vy, Config.DROP_SPEED)
		vx *= 0.45  # savrulmayı kesip alttaki kata nişan al
		squash = 0.68
		events.dived = true

	# --- Dikey Rüzgâr Sütunu: içine girince yumuşakça yukarı süzül (0 ek tuş) ---
	in_wind = false
	if (not diving) and tower.in_updraft(x, y):
		in_wind = true
		vy = max(Config.UPDRAFT_MAX_VY, vy - Config.UPDRAFT_LIFT)
		if on_ground and vy < -1.2:
			on_ground = false
			ground_floor = null

	# --- dikey ---
	vy += Config.GRAV
	if vy > Config.MAX_FALL:
		vy = Config.MAX_FALL

	var prev_bottom = y + h / 2.0
	x += vx
	y += vy

	# --- duvardan sekme: yalnızca ZIT duvarlar arasında zincirlenirse (2+) Overdrive açılır ---
	var half = w / 2.0
	var hit_left = x - half < Config.WALL
	var hit_right = x + half > Config.W - Config.WALL
	if hit_left or hit_right:
		var side = -1 if hit_left else 1
		var pushing_into_wall = (side == -1 and input.left) or (side == 1 and input.right)
		var speed_into_wall = -vx if side == -1 else vx
		x = Config.WALL + half if hit_left else Config.W - Config.WALL - half

		# Aynı duvara yaslanıp basılı tutuluyorsa titremek/çarpan kasmak yerine temizce dur
		var same_wall_grind = last_wall_side == side and pushing_into_wall
		if speed_into_wall > 2.0 and (not same_wall_grind):
			var opposite_chain = wall_chain_timer > 0 and last_wall_side == -side and speed_into_wall >= 3.0
			wall_chain = wall_chain + 1 if opposite_chain else 1
			wall_chain_timer = Config.WALL_CHAIN_WINDOW
			last_wall_side = side
			var keep = Config.WALL_OVERDRIVE_KEEP if wall_chain >= 2 else Config.WALL_KEEP
			vx = -side * min(max_speed, speed_into_wall * keep)
			wall_bounces += 1
			events.wall_hit = self.power
			events.wall_chain = wall_chain
		else:
			vx = 0
			if same_wall_grind:
				wall_chain = 0
				wall_chain_timer = 0

	if wall_chain_timer > 0:
		wall_chain_timer -= 1
		if wall_chain_timer == 0:
			wall_chain = 0
			last_wall_side = 0
	# Yerde durulunca duvar zinciri ve yön hafızası temizlenir
	if on_ground and abs(vx) < 0.35 and (not hit_left) and (not hit_right):
		wall_chain = 0
		wall_chain_timer = 0
		last_wall_side = 0

	# --- kat çarpışması (yalnızca düşerken) ---
	var was_on_ground = on_ground
	on_ground = false
	ground_floor = null
	if knocked > 0:
		knocked -= 1
	elif vy >= 0:
		var f = tower.collide(x, y, prev_bottom, half, h / 2.0)
		if f:
			var impact_vy = vy  # iniş hızını sıfırlamadan önce sakla
			var was_diving = diving
			diving = false
			y = f.y - h / 2.0

			if f.n != last_floor or f.n == 0:
				events.landed_on = f
				events.land_power = min(abs(impact_vy) / 12.0 + 0.2, 1)
			last_floor = f.n

			# Çatlak buza basılınca kırılma geri sayımı başlar
			if f.kind == "cracked" and (not f.cracking):
				f.cracking = true

			# Yaylı buz: yatay hızı koruyarak otomatik yüksek fırlatır
			if f.kind == "spring":
				var dive_bonus = 1.1 if was_diving else 1
				vy = -(Config.JUMP_BASE * Config.SPECIAL_FLOORS.spring_mult + abs(vx) * Config.JUMP_SPEED * 0.85) * mods.jump * dive_bonus
				on_ground = false
				ground_floor = null
				coyote = 0
				jump_buffer = 0
				jumped_this_air = true
				dash_ready = true
				air_frames = 0
				jump_from = f.n
				squash = 0.64
				spin_angle = 0.01
				spin_speed = PI * 2 / 20.0  # yaylı fırlatmada canlı takla
				f.spring_bounce = 1
				events.spring_hit = f
			else:
				vy = 0
				on_ground = true
				ground_floor = f
				coyote = Config.COYOTE_FRAMES
				jumped_this_air = false
				dash_ready = true
				air_frames = 0
				spin_angle = 0
				spin_speed = 0
				# Esneme ve kat çökmesi yalnızca havadan iniş anında tetiklenir (yerde dururken değil)
				if not was_on_ground:
					squash = 1.48 if was_diving else 1.35
					f.land_dip = min(4.5, 1.4 + abs(impact_vy) * 0.22)
					if was_diving:
						# Dalış sonrası hemen zıplanırsa yaylanma bonusu verir
						drop_boost_timer = Config.DROP_BOOST_WINDOW
						events.dive_landed = true

	if drop_boost_timer > 0:
		drop_boost_timer -= 1

	# Kenardan yürüyerek/kayarak düşüldüyse coyote sayacını bir azalt
	if not on_ground:
		if was_on_ground and vy >= 0 and coyote == 0:
			coyote = Config.COYOTE_FRAMES
		elif coyote > 0:
			coyote -= 1

	if not on_ground:
		air_frames += 1
	else:
		air_frames = 0
	if dash_glow > 0:
		dash_glow -= 1

	# Havada kalınan her karede zıplama toleransını bir azalt
	if (not input.jump_edge) and (not on_ground) and jump_buffer > 0:
		jump_buffer -= 1

	# --- görsel yumuşatma ---
	squash += (1 - squash) * 0.22
	if spin_speed > 0 and (not on_ground):
		spin_angle += spin_speed
		if spin_angle >= PI * 2:
			spin_angle = 0
			spin_speed = 0
	if on_ground and (input.left or input.right):
		run_phase += abs(vx) * 0.11

## Çizim için iki güncelleme arasını yumuşat.
func render_x(alpha):
	return px + (x - px) * alpha

func render_y(alpha):
	return py + (y - py) * alpha
