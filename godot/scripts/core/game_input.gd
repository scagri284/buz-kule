class_name GameInput
extends RefCounted
## Girdi toplama. Klavye, dokunmatik ve oyun kolu aynı soyut duruma yazar.
##
## "Kenar" (edge) bayrakları tuşun basıldığı ilk karede yanar; basılı tutmak
## yere değer değmez otomatik zıplama yaptırmaz.

const DIVE_SWIPE = 36.0  # hızlı aşağı kaydırma mesafesi (mantıksal birim)
const DIVE_SWIPE_MS = 280.0

static var input = {
	"left": false,
	"right": false,
	"jump": false,
	"jump_edge": false,
	"down": false,
	"down_edge": false,
	"left_edge": false,
	"right_edge": false,
	"any_edge": false,
	"pause_edge": false,
}
static var is_touch = false

static var _touches = {}  # parmak -> { key, y, t }


## Dokunmatik düğme yerleşimi: [merkez, yarıçap, tuş]
const PAD = [
	[Vector2(53, 643), 39.0, "left"],
	[Vector2(143, 643), 39.0, "right"],
	[Vector2(340, 636), 46.0, "jump"],
]


static func pad_key_at(p):
	for b in PAD:
		if p.distance_to(b[0]) <= b[1] + 8.0:
			return b[2]
	return ""


static func pad_down(key):
	for t in _touches.values():
		if t.key == key:
			return true
	return false


static func key_event(e, in_play):
	if e.is_echo():
		return
	for k in ["left", "right", "jump", "down"]:
		if e.is_action_pressed("move_" + k if k == "left" or k == "right" else k):
			input.any_edge = true
			input[k + "_edge"] = true
	if e.is_action_pressed("pause"):
		input.pause_edge = true
	if e.is_action_pressed("confirm") and not in_play:
		input.any_edge = true


static func touch_event(e, in_play):
	if e is InputEventScreenTouch:
		if e.pressed:
			is_touch = true
			var key = pad_key_at(e.position) if in_play else ""
			_touches[e.index] = { "key": key, "y": e.position.y, "t": Util.now() }
			if key == "jump":
				input.jump_edge = true
		else:
			_touches.erase(e.index)
	elif e is InputEventScreenDrag and _touches.has(e.index):
		var t = _touches[e.index]
		# Ekranda hızlı aşağı kaydırma = Buz Dalışı
		if t.t > 0 and e.position.y - t.y >= DIVE_SWIPE and Util.now() - t.t < DIVE_SWIPE_MS:
			input.down_edge = true
			t.t = 0
		# Parmak yön düğmeleri arasında kayabilir
		if t.key == "left" or t.key == "right":
			var over = pad_key_at(e.position)
			t.key = over if over == "left" or over == "right" else t.key


## Her adımdan önce: basılı tuşları ve düğmeleri birleştirir.
static func poll():
	input.left = Input.is_action_pressed("move_left") or pad_down("left")
	input.right = Input.is_action_pressed("move_right") or pad_down("right")
	input.jump = Input.is_action_pressed("jump") or pad_down("jump")
	input.down = Input.is_action_pressed("down")


## Kenar bayrakları tek adım yaşar.
static func consume_edges():
	input.jump_edge = false
	input.down_edge = false
	input.left_edge = false
	input.right_edge = false
	input.any_edge = false
	input.pause_edge = false


static func release_all():
	_touches.clear()
	for a in ["move_left", "move_right", "jump", "down"]:
		Input.action_release(a)
