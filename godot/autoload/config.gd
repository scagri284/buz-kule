extends Node
## Oyunun tüm sahne, fizik ve tema sabitleri (src/game/config.js karşılığı).
## Sabit 60Hz _physics_process ile JS sürümüyle birebir aynı hissi verir.

# --- sahne ---
const W: float = 400.0
const H: float = 700.0
const GROUND_Y: float = 620.0
const GAP: float = 62.0
const WALL: float = 16.0

# --- fizik ---
# Çekirdek kural: zıplama gücü = JUMP_BASE + abs(vx) * JUMP_SPEED
const GRAV: float = 0.62
const ACCEL: float = 0.62
const AIR_ACCEL_MULT: float = 0.68
const BRAKE_MULT: float = 1.45
const MAX_SPEED: float = 12.2
const FRIC_GND: float = 0.905
const FRIC_AIR: float = 0.982
const JUMP_BASE: float = 10.8
const JUMP_SPEED: float = 1.05
const JUMP_BUFFER_FRAMES: int = 6
const COYOTE_FRAMES: int = 6
const WALL_KEEP: float = 0.92
const MAX_FALL: float = 20.0

# --- ilerleme ---
const SCROLL_START_FLOOR: int = 10
const SCROLL_BASE: float = 0.45
const SCROLL_PER_STAGE: float = 0.35
const SCROLL_MAX: float = 2.6
const STAGE_SIZE: int = 50
const COMBO_WINDOW: int = 105

# --- kat üretimi ---
const FLOOR_H: float = 13.0
const FLOOR_MAX_W: float = 205.0
const FLOOR_MIN_W: float = 92.0
const FLOOR_MAX_DX: float = 210.0
const TIGHTEN_OVER: float = 480.0
const TIGHTEN_MAX_W: float = 105.0
const TIGHTEN_MIN_W: float = 36.0

# --- 5 karakter fizik çarpanları ---
const CHARACTERS: Array[Dictionary] = [
	{
		"id": "harun", "name": "Harun", "tag": "Dengeli",
		"mods": { "accel": 1.0, "max_speed": 1.0, "jump": 1.0, "gnd_fric": 1.0, "air_fric": 1.0 },
	},
	{
		"id": "zeynep", "name": "Zeynep", "tag": "Hızlı",
		"mods": { "accel": 1.18, "max_speed": 1.1, "jump": 0.92, "gnd_fric": 1.0, "air_fric": 1.0 },
	},
	{
		"id": "demir", "name": "Demir", "tag": "Ağır",
		"mods": { "accel": 0.85, "max_speed": 0.95, "jump": 1.2, "gnd_fric": 0.97, "air_fric": 1.0 },
	},
	{
		"id": "bulut", "name": "Bulut", "tag": "Kaygan",
		"mods": { "accel": 1.0, "max_speed": 1.05, "jump": 1.0, "gnd_fric": 1.04, "air_fric": 1.008 },
	},
	{
		"id": "kor", "name": "Kor", "tag": "Uçarı",
		"mods": { "accel": 1.1, "max_speed": 1.12, "jump": 1.12, "gnd_fric": 1.02, "air_fric": 1.004 },
	},
]

# --- 5 bölge teması ---
const THEMES: Array[Dictionary] = [
	{ "from": 0,   "name": "Buz",    "floor": Color("#24506d"), "wall": Color("#0d1f30") },
	{ "from": 100, "name": "Alaca",  "floor": Color("#3a3670"), "wall": Color("#14122b") },
	{ "from": 200, "name": "Kızıl",  "floor": Color("#6d2a44"), "wall": Color("#220b14") },
	{ "from": 300, "name": "Kavuk",  "floor": Color("#70481a"), "wall": Color("#1c1006") },
	{ "from": 400, "name": "Boşluk", "floor": Color("#2a2a3a"), "wall": Color("#050508") },
]

func theme_for(floor_n: int) -> Dictionary:
	var current := THEMES[0]
	for th in THEMES:
		if floor_n >= int(th["from"]):
			current = th
	return current
