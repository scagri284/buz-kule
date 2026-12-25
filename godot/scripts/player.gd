extends Node2D
## Oyuncu fiziği başlangıç betiği (src/game/player.js karşılığı).
## Çekirdek kural: zıplama gücü = JUMP_BASE + abs(vx) * JUMP_SPEED

signal jumped(power: float)
signal wall_bounced(power: float)
signal landed(floor_n: int, land_power: float)

var w: float = 22.0
var h: float = 30.0
var vx: float = 0.0
var vy: float = 0.0
var on_ground: bool = true
var face: int = 1
var jump_buffer: int = 0
var coyote: int = 0
var mods: Dictionary = { "accel": 1.0, "max_speed": 1.0, "jump": 1.0, "gnd_fric": 1.0, "air_fric": 1.0 }

func get_max_speed() -> float:
	return Config.MAX_SPEED * float(mods["max_speed"])

func get_gnd_friction() -> float:
	return minf(Config.FRIC_GND * float(mods["gnd_fric"]), 0.985)

func get_air_friction() -> float:
	return minf(Config.FRIC_AIR * float(mods["air_fric"]), 0.995)

func get_power() -> float:
	var a := Config.ACCEL * float(mods["accel"])
	var f := get_gnd_friction()
	var terminal := clampf((a * f) / (1.0 - f), 0.001, get_max_speed())
	return clampf(absf(vx) / terminal, 0.0, 1.0)

func step_physics(left: bool, right: bool, jump_pressed: bool) -> void:
	var dir: float = 0.0
	if left:
		dir -= 1.0
	if right:
		dir += 1.0

	var accel_mult: float = 1.0 if on_ground else Config.AIR_ACCEL_MULT
	if on_ground and dir != 0.0 and vx != 0.0 and signf(dir) != signf(vx):
		accel_mult = Config.BRAKE_MULT

	vx += dir * Config.ACCEL * float(mods["accel"]) * accel_mult
	vx *= get_gnd_friction() if on_ground else get_air_friction()
	vx = clampf(vx, -get_max_speed(), get_max_speed())
	if absf(vx) < 0.06:
		vx = 0.0
	if vx != 0.0:
		face = 1 if vx > 0.0 else -1

	# 6 kare zıplama toleransı + 6 kare kenar toleransı (tek basış tek zıplama)
	if jump_pressed:
		jump_buffer = Config.JUMP_BUFFER_FRAMES

	if jump_buffer > 0 and (on_ground or coyote > 0):
		var p := get_power()
		vy = -(Config.JUMP_BASE + absf(vx) * Config.JUMP_SPEED) * float(mods["jump"])
		on_ground = false
		coyote = 0
		jump_buffer = 0
		jumped.emit(p)

	vy = minf(vy + Config.GRAV, Config.MAX_FALL)
	position.x += vx
	position.y += vy

	# Duvardan sekme (hızın %92'sini koru)
	var half := w * 0.5
	if position.x - half < Config.WALL:
		position.x = Config.WALL + half
		if vx < -1.2:
			vx = -vx * Config.WALL_KEEP
			wall_bounced.emit(get_power())
		else:
			vx = absf(vx) * 0.4
	elif position.x + half > Config.W - Config.WALL:
		position.x = Config.W - Config.WALL - half
		if vx > 1.2:
			vx = -vx * Config.WALL_KEEP
			wall_bounced.emit(get_power())
		else:
			vx = -absf(vx) * 0.4

	# Basit zemin kontrolü (kule platform çarpışması tower.gd eklendiğinde buraya bağlanır)
	var was_on_ground := on_ground
	on_ground = false
	if vy >= 0.0 and position.y + h * 0.5 >= Config.GROUND_Y:
		var impact_vy := vy # sıfırlamadan önce sakla
		position.y = Config.GROUND_Y - h * 0.5
		vy = 0.0
		on_ground = true
		coyote = Config.COYOTE_FRAMES
		landed.emit(0, minf(absf(impact_vy) / 12.0 + 0.2, 1.0))

	if not on_ground:
		if was_on_ground and vy >= 0.0 and coyote == 0:
			coyote = Config.COYOTE_FRAMES
		elif coyote > 0:
			coyote -= 1

	if not jump_pressed and not on_ground and jump_buffer > 0:
		jump_buffer -= 1
