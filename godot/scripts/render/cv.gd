class_name Cv
extends RefCounted
## Çizim yüzeyi: yol, gradyan, desen ve yazı komutlarını Godot'un çizim sunucusuna aktarır.
##
## Bütün oyun tek bir düğümde, kodla çiziliyor. Bu sınıf o çizimin araç kutusu:
## dönüşüm yığını (save/restore), yumuşak kenarlı dolgular, gradyanlar ve kırpma.

const NO_TEX = RID()
static var QUAD = PackedInt32Array([0, 1, 2, 0, 2, 3])


class Grad extends RefCounted:
	var radial := false
	var p0 := Vector2.ZERO
	var p1 := Vector2.ZERO
	var r0 := 0.0
	var r1 := 1.0
	var offs = []
	var cols = []
	var tex = null
	var alpha := 1.0

	func add_color_stop(offset, color):
		offs.append(float(offset))
		cols.append(Cv.col(color))
		tex = null

	func at(t):
		if t <= offs[0]:
			return cols[0]
		for i in range(1, offs.size()):
			if t <= offs[i]:
				return cols[i - 1].lerp(cols[i], (t - offs[i - 1]) / max(0.00001, offs[i] - offs[i - 1]))
		return cols[-1]

	## Aynı renkli gradyanlar tek dokuyu paylaşır; saydamlık ayrı tutulduğu için
	## yanıp sönen efektler yeni doku üretmez.
	func texture():
		if tex != null:
			return tex
		alpha = 0.0
		for c in cols:
			alpha = max(alpha, c.a)
		if alpha <= 0.0:
			alpha = 0.0001
		var key = [roundi(r0 / r1 * 100.0) if radial else -1]
		for i in cols.size():
			var c: Color = cols[i]
			c.a /= alpha
			key.append(offs[i])
			key.append(c.to_rgba32())
		tex = Cv._grad_cache.get(key)
		if tex == null:
			if Cv._grad_cache.size() > 600:
				Cv._grad_cache.clear()
			tex = _build()
			Cv._grad_cache[key] = tex
		return tex

	func _build():
		var n = 256
		var ramp = PackedInt32Array()
		ramp.resize(n)
		for i in n:
			var c = at(i / float(n - 1))
			c.a /= alpha
			ramp[i] = c.to_abgr32()
		if not radial:
			return ImageTexture.create_from_image(Image.create_from_data(n, 1, false, Image.FORMAT_RGBA8, ramp.to_byte_array()))
		var m = 64
		var map = Cv._radial_map(m)
		var k = r0 / r1
		var px = PackedInt32Array()
		px.resize(m * m)
		for i in m * m:
			px[i] = ramp[int(clampf((map[i] - k) / (1.0 - k), 0.0, 1.0) * (n - 1))]
		return ImageTexture.create_from_image(Image.create_from_data(m, m, false, Image.FORMAT_RGBA8, px.to_byte_array()))


## Bir kez kaydedilip sonraki karelerde yalnızca yeri değiştirilen çizim (bkz. cached).
class Layer extends RefCounted:
	var root := RID()
	var items = []
	var held = []  # kullandığı dokular; önbellek boşalsa da ekrandan silinmesin
	var frame := -1
	var order := -1
	var alpha := 1.0
	var parent := RID()
	var shown := true

	func _notification(what):
		if what == NOTIFICATION_PREDELETE:
			for it in items:
				RenderingServer.free_rid(it)
			RenderingServer.free_rid(root)


static var _grad_cache = {}
static var _col_cache = {}
static var _map_cache = {}
static var _fonts = {}
static var _font_specs = {}
static var _rr_cache = {}
static var _mesh_cache = {}

var fill_style = "#000"
var stroke_style = "#000"
var line_width = 1.0
var global_alpha = 1.0
var font = "10px sans-serif"
var text_align = "left"
var text_baseline = "alphabetic"
var line_cap = "butt"
var line_join = "miter"

var _dash = []
var _t := Transform2D.IDENTITY
var _clip = null
var _stack = []

var _subs = []
var _closed = []
var _cur := PackedVector2Array()
var _shape = null

var _root := RID()
var _px := 1.0
var _frame := 0
var _order := 0
var _orders = []
var _held = []
var _held_before = []
var _layers = {}
var _live = []
var _recording := false
var _clip_box := RID()
var _clip_box_rect = null
var _items = []
var _used := 0
var _item := RID()
var _item_t := Transform2D.IDENTITY
var _item_repeat := false
var _item_clip = null
var _pass := RID()
var _pass_frame := -1


# ---------- kare başı / sonu ----------
## root: çizilecek düğümün canvas öğesi, pixel_scale: mantıksal birim başına ekran pikseli
func begin_frame(root, pixel_scale = 1.0):
	if root != _root:
		free_items()
		_root = root
	pixel_scale = max(0.25, pixel_scale)
	if pixel_scale != _px:
		_layers.clear()
		_live.clear()
		_px = pixel_scale
	_frame += 1
	_order = 0
	_held_before = _held
	_held = []
	if _frame % 240 == 0:
		_drop_old_layers()
	for i in _used:
		RenderingServer.canvas_item_clear(_items[i])
	_used = 0
	_item = RID()
	_clip_box = RID()
	_t = Transform2D.IDENTITY
	_clip = null
	_stack.clear()
	_dash = []
	global_alpha = 1.0
	text_align = "left"
	text_baseline = "alphabetic"
	line_cap = "butt"
	line_join = "miter"
	begin_path()


## Bu karede kullanılmayan kayıtlı çizimleri gizler. Kare bitince çağrılır.
func end_frame():
	if _pass != RID():
		RenderingServer.canvas_item_set_visible(_pass, _pass_frame == _frame)
	var now = []
	for l in _live:
		if l.frame == _frame:
			now.append(l)
		elif l.shown:
			RenderingServer.canvas_item_set_visible(l.root, false)
			l.shown = false
	_live = now


func _drop_old_layers():
	for key in _layers.keys():
		var keep = _layers[key].filter(func(l): return l.shown or _frame - l.frame < 600)
		if keep.is_empty():
			_layers.erase(key)
		else:
			_layers[key] = keep


## Değişmeyen bir çizimi bir kez kaydeder, sonraki karelerde yalnızca yerine koyar.
## draw kendi (0, 0) noktasına göre çizer. Görünüşü etkileyen her değer key içinde olmalı.
func cached(key, x: float, y: float, draw: Callable):
	var xf := _t.translated_local(Vector2(x, y))
	if _recording or xf.x.length_squared() > 1.002 or xf.y.length_squared() > 1.002:
		save()
		_t = xf
		draw.call(self)
		restore()
		return
	var copies = _layers.get(key)
	if copies == null:
		copies = []
		_layers[key] = copies
	var layer: Layer = null
	for l in copies:
		if l.frame != _frame:
			layer = l
			break
	if layer == null:
		layer = _record(draw)
		copies.append(layer)
	if layer.frame != _frame - 1:
		_live.append(layer)
	layer.frame = _frame
	var parent := _root if _clip == null else _clip_parent()
	if layer.parent != parent:
		RenderingServer.canvas_item_set_parent(layer.root, parent)
		layer.parent = parent
	RenderingServer.canvas_item_set_transform(layer.root, xf)
	if layer.order != _order:
		RenderingServer.canvas_item_set_draw_index(layer.root, _order)
		layer.order = _order
	_order += 1
	if not layer.shown:
		RenderingServer.canvas_item_set_visible(layer.root, true)
		layer.shown = true
	if layer.alpha != global_alpha:
		RenderingServer.canvas_item_set_modulate(layer.root, Color(1, 1, 1, global_alpha))
		layer.alpha = global_alpha
	if _clip == null:
		_clip_box = RID()
	_item = RID()  # sonraki çizimler bu kaydın üstünde kalsın


## Kırpma alanındaki kayıtlı çizimler, o alanı kesen boş bir öğenin altında toplanır.
func _clip_parent() -> RID:
	if _clip_box == RID() or _clip_box_rect != _clip or _item != RID():
		_item = RID()
		_clip_box = _use(false, Transform2D.IDENTITY)
		_clip_box_rect = _clip
	return _clip_box


func _record(draw):
	var layer = Layer.new()
	layer.root = RenderingServer.canvas_item_create()
	layer.parent = _root
	RenderingServer.canvas_item_set_parent(layer.root, _root)
	var kept = [_root, _items, _orders, _used, _order, _held]
	save()
	_clip = null
	_root = layer.root
	_items = []
	_orders = []
	_used = 0
	_order = 0
	_held = []
	_item = RID()
	_t = Transform2D.IDENTITY
	global_alpha = 1.0
	_recording = true
	draw.call(self)
	_recording = false
	restore()
	layer.items = _items
	layer.held = _held
	_root = kept[0]
	_items = kept[1]
	_orders = kept[2]
	_used = kept[3]
	_order = kept[4]
	_held = kept[5]
	_item = RID()
	return layer


## O ana kadar çizilen ekranı okuyup değiştiren tam kaplama gölgelendirici. Karede bir kez.
func screen_pass(material: Material, rect: Rect2):
	if _pass == RID():
		_pass = RenderingServer.canvas_item_create()
		RenderingServer.canvas_item_set_parent(_pass, _root)
	RenderingServer.canvas_item_clear(_pass)
	RenderingServer.canvas_item_set_material(_pass, material.get_rid())
	RenderingServer.canvas_item_set_draw_index(_pass, _order)
	RenderingServer.canvas_item_set_transform(_pass, _t)
	var a := rect.position
	var b := rect.end
	RenderingServer.canvas_item_add_polygon(_pass, PackedVector2Array([a, Vector2(b.x, a.y), b, Vector2(a.x, b.y)]), PackedColorArray([Color.WHITE]), PackedVector2Array([Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 1)]))
	_order += 1
	_pass_frame = _frame
	_item = RID()


func free_items():
	if _pass != RID():
		RenderingServer.free_rid(_pass)
		_pass = RID()
	_layers.clear()
	_live.clear()
	_orders.clear()
	for it in _items:
		RenderingServer.free_rid(it)
	_items.clear()
	_used = 0
	_item = RID()


func _notification(what):
	if what == NOTIFICATION_PREDELETE:
		if _pass != RID():
			RenderingServer.free_rid(_pass)
		for it in _items:
			RenderingServer.free_rid(it)


## Desen tekrarı ve kırpma öğe başına ayarlandığı için gerektiğinde yeni öğeye geçer.
func _use(repeat: bool, xf: Transform2D) -> RID:
	if _item == RID() or _item_repeat != repeat or _item_clip != _clip:
		if _used == _items.size():
			var fresh = RenderingServer.canvas_item_create()
			RenderingServer.canvas_item_set_parent(fresh, _root)
			RenderingServer.canvas_item_set_default_texture_filter(fresh, RenderingServer.CANVAS_ITEM_TEXTURE_FILTER_LINEAR_WITH_MIPMAPS)
			_items.append(fresh)
			_orders.append(-1)
		_item = _items[_used]
		if _orders[_used] != _order:
			RenderingServer.canvas_item_set_draw_index(_item, _order)
			_orders[_used] = _order
		_order += 1
		_used += 1
		RenderingServer.canvas_item_set_default_texture_repeat(_item, RenderingServer.CANVAS_ITEM_TEXTURE_REPEAT_ENABLED if repeat else RenderingServer.CANVAS_ITEM_TEXTURE_REPEAT_DISABLED)
		RenderingServer.canvas_item_set_clip(_item, _clip != null)
		RenderingServer.canvas_item_set_custom_rect(_item, _clip != null, _clip if _clip != null else Rect2())
		_item_repeat = repeat
		_item_clip = _clip
		_item_t = Transform2D.IDENTITY
	if xf != _item_t:
		RenderingServer.canvas_item_add_set_transform(_item, xf)
		_item_t = xf
	return _item


# ---------- durum ----------
func save():
	_stack.append([_t, _clip, fill_style, stroke_style, line_width, global_alpha, font, text_align, text_baseline, line_cap, line_join, _dash])


func restore():
	if _stack.is_empty():
		return
	var s = _stack.pop_back()
	_t = s[0]
	_clip = s[1]
	fill_style = s[2]
	stroke_style = s[3]
	line_width = s[4]
	global_alpha = s[5]
	font = s[6]
	text_align = s[7]
	text_baseline = s[8]
	line_cap = s[9]
	line_join = s[10]
	_dash = s[11]


func translate(x: float, y: float):
	_t = _t.translated_local(Vector2(x, y))


func scale(x: float, y: float):
	_t = _t.scaled_local(Vector2(x, y))


func rotate(a: float):
	_t = _t.rotated_local(a)


func set_line_dash(d):
	_dash = d


# ---------- renk ----------
static func rgba(r: float, g: float, b: float, a: float) -> Color:
	return Color(r / 255.0, g / 255.0, b / 255.0, clampf(a, 0.0, 1.0))


static func col(v) -> Color:
	if v is Color:
		return v
	var c = _col_cache.get(v)
	if c == null:
		if _col_cache.size() > 3000:
			_col_cache.clear()
		if v.begins_with("rgb"):
			var p = v.substr(v.find("(") + 1).trim_suffix(")").split(",")
			c = rgba(p[0].to_float(), p[1].to_float(), p[2].to_float(), p[3].to_float() if p.size() > 3 else 1.0)
		else:
			c = Color(v)
		_col_cache[v] = c
	return c


func _solid(style) -> Color:
	var c: Color = style.at(0.0) if style is Grad else col(style)
	c.a *= global_alpha
	return c


func create_linear_gradient(x0, y0, x1, y1):
	var gr = Grad.new()
	gr.p0 = Vector2(x0, y0)
	gr.p1 = Vector2(x1, y1)
	return gr


## Yalnızca eş merkezli daireler destekleniyor (oyunda başkası kullanılmıyor).
func create_radial_gradient(_x0, _y0, r0, x1, y1, r1):
	var gr = Grad.new()
	gr.radial = true
	gr.p0 = Vector2(x1, y1)
	gr.r0 = float(r0)
	gr.r1 = max(0.01, float(r1))
	return gr


static func _radial_map(m):
	if not _map_cache.has(m):
		var a = PackedFloat32Array()
		for y in m:
			for x in m:
				a.append(Vector2(x + 0.5 - m / 2.0, y + 0.5 - m / 2.0).length() / (m / 2.0 - 0.5))
		_map_cache[m] = a
	return _map_cache[m]


## Yerel koordinatı doku koordinatına çeviren dönüşüm.
func _uv_map(style) -> Transform2D:
	if style is Texture2D:
		return Transform2D.IDENTITY.scaled(Vector2.ONE / style.get_size())
	if style.radial:
		var k = (0.5 - 0.5 / 64.0) / style.r1
		return Transform2D(Vector2(k, 0), Vector2(0, k), Vector2(0.5, 0.5) - style.p0 * k)
	var d: Vector2 = style.p1 - style.p0
	d /= max(0.000001, d.length_squared())
	var n = 256.0
	d *= (n - 1.0) / n
	return Transform2D(Vector2(d.x, 0), Vector2(d.y, 0), Vector2(0.5 / n - style.p0.dot(d), 0.5))


# ---------- yol ----------
func begin_path():
	_subs = []
	_closed = []
	_cur = PackedVector2Array()
	_shape = null


func _flush(closed):
	if _cur.size() > 1:
		_subs.append(_cur)
		_closed.append(closed)
	_cur = PackedVector2Array()


func _expand():
	if _shape != null:
		var s = _shape
		_shape = null
		if s[0] == "rr":
			_cur = s[1] * _rr_points(s[2].size.x, s[2].size.y, s[3])
			var off = s[1].basis_xform(s[2].position)
			for i in _cur.size():
				_cur[i] += off
			_flush(true)
		else:
			_cur = s[1] * _arc_points(s[2], s[3], 0.0, 0.0, TAU)
			_cur.remove_at(_cur.size() - 1)
			_flush(true)


func move_to(x: float, y: float):
	_expand()
	_flush(false)
	_cur.append(_t * Vector2(x, y))


func line_to(x: float, y: float):
	_expand()
	_cur.append(_t * Vector2(x, y))


func close_path():
	if _shape != null:
		return
	var first = _cur[0] if _cur.size() else Vector2.ZERO
	_flush(true)
	_cur.append(first)


func rect(x: float, y: float, w: float, h: float):
	_expand()
	_flush(false)
	_cur = _t * PackedVector2Array([Vector2(x, y), Vector2(x + w, y), Vector2(x + w, y + h), Vector2(x, y + h)])
	_flush(true)


func round_rect(x: float, y: float, w: float, h: float, r: float):
	begin_path()
	r = max(0.0, min(r, w / 2.0, h / 2.0))
	_shape = ["rr", _t, Rect2(x, y, w, h), float(r)]


func _segs(radius, sweep):
	var r = radius * _t.get_scale().x * _px
	return clampi(ceili(absf(sweep) * sqrt(max(r, 0.5)) * 0.95), 3, 72)


func _arc_points(center: Vector2, radii: Vector2, rot: float, a0: float, sweep: float) -> PackedVector2Array:
	var n: int = _segs(max(radii.x, radii.y), sweep)
	var out := PackedVector2Array()
	out.resize(n + 1)
	for i in n + 1:
		var a := a0 + sweep * i / n
		out[i] = Vector2(cos(a) * radii.x, sin(a) * radii.y)
	return Transform2D(rot, center) * out


func arc(x, y, r, a0, a1, ccw = false):
	ellipse(x, y, r, r, 0, a0, a1, ccw)


func ellipse(x, y, rx, ry, rot, a0, a1, ccw = false):
	var sweep = float(a1 - a0)
	if ccw:
		sweep = -TAU if sweep <= -TAU else -fposmod(-sweep, TAU)
	else:
		sweep = TAU if sweep >= TAU - 0.0001 else fposmod(sweep, TAU)
	rx = max(0.0, rx)
	ry = max(0.0, ry)
	var full = absf(sweep) >= TAU - 0.0001
	if full and rot == 0 and _shape == null and _subs.is_empty() and _cur.is_empty():
		_shape = ["ell", _t, Vector2(x, y), Vector2(rx, ry)]
		return
	_expand()
	var pts = _t * _arc_points(Vector2(x, y), Vector2(rx, ry), rot, a0, sweep)
	if full and _cur.size() <= 1:
		_cur = pts
		_cur.remove_at(_cur.size() - 1)
		_flush(true)
	else:
		_cur.append_array(pts)


func arc_to(x1, y1, x2, y2, r):
	_expand()
	var inv = _t.affine_inverse()
	var p1 = Vector2(x1, y1)
	var p0 = inv * _cur[-1] if _cur.size() else p1
	var a = (p0 - p1).normalized()
	var b = (Vector2(x2, y2) - p1).normalized()
	var ang = a.angle_to(b)
	if r <= 0 or absf(sin(ang)) < 0.0001:
		_cur.append(_t * p1)
		return
	var d = r / tan(absf(ang) / 2.0)
	var center = p1 + (a + b).normalized() * (r / sin(absf(ang) / 2.0))
	var s = p1 + a * d - center
	var e = p1 + b * d - center
	_cur.append_array(_t * _arc_points(center, Vector2(r, r), 0.0, s.angle(), s.angle_to(e)))


func quadratic_curve_to(cx, cy, x, y):
	_expand()
	var p0 = _cur[-1]
	var c = _t * Vector2(cx, cy)
	var p = _t * Vector2(x, y)
	for i in range(1, 13):
		var k = i / 12.0
		_cur.append(p0.lerp(c, k).lerp(c.lerp(p, k), k))


## Şu ana kadarki yolun sınırlarını kırpma alanı yapar (dikdörtgen).
func clip():
	_expand()
	_flush(false)
	var r = null
	for s in _subs:
		for p in s:
			r = Rect2(p, Vector2.ZERO) if r == null else r.expand(p)
	if r != null:
		_clip = r if _clip == null else _clip.intersection(r)


# ---------- dolgu ----------
func _rr_points(w, h, r):
	var key = Vector4(w, h, r, _px)
	var p = _rr_cache.get(key)
	if p == null:
		if _rr_cache.size() > 1500:
			_rr_cache.clear()
		p = PackedVector2Array()
		if r < 0.05:
			p.append_array([Vector2(0, 0), Vector2(w, 0), Vector2(w, h), Vector2(0, h)])
		else:
			p.append_array(_arc_points(Vector2(w - r, r), Vector2(r, r), 0.0, -PI / 2, PI / 2))
			p.append_array(_arc_points(Vector2(w - r, h - r), Vector2(r, r), 0.0, 0.0, PI / 2))
			p.append_array(_arc_points(Vector2(r, h - r), Vector2(r, r), 0.0, PI / 2, PI / 2))
			p.append_array(_arc_points(Vector2(r, r), Vector2(r, r), 0.0, PI, PI / 2))
		_rr_cache[key] = p
	return p


## Sık çizilen yuvarlak köşeli kutu ve elipslerin hazır üçgenleri: [üçgenler, noktalar, iç nokta sayısı].
## Boyut değişmedikçe aynı ağ kullanılır; konum yalnızca dönüşümle verilir.
func _shape_mesh(s):
	var px = _px * s[1].get_scale().x
	var key = Vector4(s[2].size.x, s[2].size.y, s[3], px) if s[0] == "rr" else Vector4(s[3].x, s[3].y, -1.0, px)
	var m = _mesh_cache.get(key)
	if m == null:
		if _mesh_cache.size() > 1500:
			_mesh_cache.clear()
		var p
		if s[0] == "rr":
			p = _rr_points(s[2].size.x, s[2].size.y, s[3])
		else:
			p = _arc_points(Vector2.ZERO, s[3], 0.0, 0.0, TAU)
			p.remove_at(p.size() - 1)
		m = _feather(p, 0.5 / max(0.01, px))
		_mesh_cache[key] = m
	return m


func fill():
	if _shape != null:
		var s = _shape
		if s[0] == "ell":
			var radii = s[3]
			if radii.x <= 0 or radii.y <= 0:
				return
			if not (fill_style is Grad) and not (fill_style is Texture2D):
				var c = _solid(fill_style)
				if c.a > 0.002:
					var xf = s[1].translated_local(s[2]).scaled_local(Vector2(1.0, radii.y / radii.x))
					RenderingServer.canvas_item_add_circle(_use(false, xf), Vector2.ZERO, radii.x, c, true)
				return
		var m = _shape_mesh(s)
		if m.size():
			_mesh(m[0], m[1], m[2], s[1].translated_local(s[2].position if s[0] == "rr" else s[2]))
		return
	for sub in _subs:
		_fill_poly(sub)
	if _cur.size() > 2:
		_fill_poly(_cur)


func _fill_poly(src):
	var m = _feather(src, 0.5 / _px)
	if m.size():
		_mesh(m[0], m[1], m[2], Transform2D.IDENTITY)


## Köşeleri yarım piksel içe/dışa kaydırıp kenarı saydama eriterek yumuşak dolgu ağı kurar.
static func _feather(src: PackedVector2Array, half: float) -> Array:
	var pts := PackedVector2Array()
	for p in src:
		if pts.is_empty() or pts[-1].distance_squared_to(p) > 0.0004:
			pts.append(p)
	while pts.size() > 1 and pts[0].distance_squared_to(pts[-1]) <= 0.0004:
		pts.remove_at(pts.size() - 1)
	var n := pts.size()
	if n < 3:
		return []
	var tris := Geometry2D.triangulate_polygon(pts)
	if tris.is_empty():
		return []
	var area := 0.0
	var prev := pts[n - 1]
	for p in pts:
		area += prev.cross(p)
		prev = p
	var hw := half if area > 0 else -half
	var outer := PackedVector2Array()
	outer.resize(n)
	var edge := (pts[0] - pts[n - 1]).normalized()
	for i in n:
		var p := pts[i]
		var k := (i + 1) % n
		# son köşenin komşusu ilk köşedir; o içe kaydırılmış olsa da yön farkı gözle görülmez
		var nxt := (pts[k] - p).normalized()
		var m := (edge + nxt).orthogonal()
		var l := m.length_squared()
		m = m * (2.0 / l) if l > 0.5 else edge.orthogonal()
		pts[i] = p - m * hw
		outer[i] = p + m * hw
		edge = nxt
		tris.append(i)
		tris.append(k)
		tris.append(n + i)
		tris.append(k)
		tris.append(n + k)
		tris.append(n + i)
	pts.append_array(outer)
	return [tris, pts, n]


## xf: noktaların bulunduğu yerel düzlemin dönüşümü
func _mesh(tris: PackedInt32Array, pts: PackedVector2Array, solid_count: int, xf: Transform2D):
	var c: Color
	var tex := NO_TEX
	var uvs := PackedVector2Array()
	var repeat := false
	if fill_style is Grad:
		var t = fill_style.texture()
		c = Color(1, 1, 1, global_alpha * fill_style.alpha)
		tex = t.get_rid()
		_held.append(t)
	elif fill_style is Texture2D:
		repeat = true
		c = Color(1, 1, 1, global_alpha)
		tex = fill_style.get_rid()
	else:
		c = _solid(fill_style)
	if c.a <= 0.002:
		return
	if tex != NO_TEX:
		uvs = (_uv_map(fill_style) if xf == _t else _uv_map(fill_style) * _t.affine_inverse() * xf) * pts
	var cols := PackedColorArray([c])
	if pts.size() > solid_count:
		cols.resize(solid_count)
		cols.fill(c)
		var fade = PackedColorArray()
		fade.resize(pts.size() - solid_count)
		c.a = 0.0
		fade.fill(c)
		cols.append_array(fade)
	RenderingServer.canvas_item_add_triangle_array(_use(repeat, xf), tris, pts, cols, uvs, PackedInt32Array(), PackedFloat32Array(), tex)


func fill_rect(x: float, y: float, w: float, h: float):
	if w == 0 or h == 0:
		return
	if fill_style is Grad or fill_style is Texture2D:
		_mesh(QUAD, PackedVector2Array([Vector2(x, y), Vector2(x + w, y), Vector2(x + w, y + h), Vector2(x, y + h)]), 4, _t)
		return
	var c = _solid(fill_style)
	if c.a > 0.002:
		RenderingServer.canvas_item_add_rect(_use(false, _t), Rect2(x, y, w, h).abs(), c)


## Resmin bir parçasını keskin piksellerle çizer.
func draw_sprite(tex: Texture2D, src: Rect2, x: float, y: float):
	_held.append(tex)
	var item := _use(false, _t)
	RenderingServer.canvas_item_add_texture_rect_region(item, Rect2(x, y, src.size.x, src.size.y), tex.get_rid(), src, Color(1, 1, 1, global_alpha))


## Dokunun src parçasını dst alanına, verilen renkle çarparak basar.
func draw_tinted(tex: Texture2D, dst: Rect2, src: Rect2, tint: Color, repeat = false):
	tint.a *= global_alpha
	if tint.a <= 0.002:
		return
	_held.append(tex)
	RenderingServer.canvas_item_add_texture_rect_region(_use(repeat, _t), dst, tex.get_rid(), src, tint)


## Üst kenarı verilen noktalardan geçen, bottom'a kadar inen düz renkli şekil.
func fill_ridge(top: PackedVector2Array, bottom: float, color: Color):
	color.a *= global_alpha
	var n := top.size()
	var pts := PackedVector2Array()
	pts.resize(n * 3)
	var cols := PackedColorArray()
	cols.resize(n * 3)
	var clear := Color(color, 0.0)
	var tris := PackedInt32Array()
	for i in n:
		pts[i] = top[i] - Vector2(0, 0.8)
		pts[n + i] = top[i]
		pts[2 * n + i] = Vector2(top[i].x, bottom)
		cols[i] = clear
		cols[n + i] = color
		cols[2 * n + i] = color
		if i:
			for r in [0, n]:
				tris.append_array([r + i - 1, r + i, r + n + i, r + i - 1, r + n + i, r + n + i - 1])
	RenderingServer.canvas_item_add_triangle_array(_use(false, _t), tris, pts, cols)


# ---------- çizgi ----------
func stroke():
	if _shape != null and _shape[0] == "rr" and _dash.is_empty() and _shape[1] == _t:
		var col = _solid(stroke_style)
		if col.a > 0.002 and line_width > 0:
			var box = _shape[2]
			var key = Vector4(box.size.x, box.size.y, _shape[3], -_px)
			var ring = _rr_cache.get(key)
			if ring == null:
				ring = _rr_points(box.size.x, box.size.y, _shape[3]).duplicate()
				ring.append(ring[0])
				_rr_cache[key] = ring
			RenderingServer.canvas_item_add_polyline(_use(false, _t.translated_local(box.position)), ring, PackedColorArray([col]), line_width, true)
		return
	var before = _shape
	if before != null:
		_expand()
	var subs = _subs.duplicate()
	var closed = _closed.duplicate()
	if before != null:
		_subs = []
		_closed = []
		_shape = before
	elif _cur.size() > 1:
		subs.append(_cur)
		closed.append(false)
	var c = _solid(stroke_style)
	if c.a <= 0.002 or line_width <= 0 or is_zero_approx(_t.determinant()):
		return
	var inv = _t.affine_inverse()
	for i in subs.size():
		var p = inv * subs[i]
		if closed[i]:
			p.append(p[0])
		if _dash.size():
			for piece in _dashes(p):
				_line(piece, c, false)
		else:
			_line(p, c, closed[i])


func _line(p, c, closed):
	if p.size() < 2:
		return
	var grow := _t.get_scale().x
	if grow > 1.3:  # büyütülmüş çizimde kenar yumuşatması da büyüyüp bulanıklaşmasın
		RenderingServer.canvas_item_add_polyline(_use(false, _t.scaled_local(Vector2.ONE / grow)), Transform2D().scaled(Vector2.ONE * grow) * p, PackedColorArray([c]), line_width * grow, true)
		_use(false, _t)
	else:
		RenderingServer.canvas_item_add_polyline(_use(false, _t), p, PackedColorArray([c]), line_width, true)
	if line_cap == "round" and not closed and line_width > 1.5:
		RenderingServer.canvas_item_add_circle(_item, p[0], line_width / 2.0, c, true)
		RenderingServer.canvas_item_add_circle(_item, p[-1], line_width / 2.0, c, true)


func _dashes(p):
	var out = []
	var idx = 0
	var left = float(_dash[0])
	var piece = PackedVector2Array([p[0]])
	for i in range(1, p.size()):
		var a = p[i - 1]
		var rest = a.distance_to(p[i])
		while rest > left:
			a = a.move_toward(p[i], left)
			rest -= left
			piece.append(a)
			if idx % 2 == 0:
				out.append(piece)
			piece = PackedVector2Array([a])
			idx += 1
			left = max(0.1, float(_dash[idx % _dash.size()]))
		left -= rest
		piece.append(p[i])
	if idx % 2 == 0 and piece.size() > 1:
		out.append(piece)
	return out


func stroke_rect(x, y, w, h):
	var c = _solid(stroke_style)
	_line(PackedVector2Array([Vector2(x, y), Vector2(x + w, y), Vector2(x + w, y + h), Vector2(x, y + h), Vector2(x, y)]), c, true)


# ---------- yazı ----------
static func _face(name):
	if not _fonts.has(name):
		var f = load("res://assets/fonts/%s-latin.woff2" % name)
		var ext = load("res://assets/fonts/%s-latin-ext.woff2" % name)
		var list: Array[Font] = [ext]
		f.fallbacks = list
		_fonts[name] = f
	return _fonts[name]


## "700 13px 'Barlow Condensed', ..." -> [yazı tipi, boyut]
static func _spec(text):
	var s = _font_specs.get(text)
	if s == null:
		var weight = "500"
		var size_px = 10.0
		for part in text.split(" "):
			if part.ends_with("px"):
				size_px = part.to_float()
				break
			if part.is_valid_int():
				weight = part
		var face = _face("Bungee-400" if text.contains("Bungee") else "BarlowCondensed-" + weight)
		var int_size = maxi(1, ceili(size_px))
		s = [face, int_size, size_px / int_size, size_px]
		_font_specs[text] = s
	return s


func measure_text(text):
	var s = _spec(font)
	return { "width": s[0].get_string_size(Util.s(text), HORIZONTAL_ALIGNMENT_LEFT, -1, s[1]).x * s[2] }


func _text_xform(text, x, y):
	var s = _spec(font)
	if text_align != "left":
		var w = measure_text(text).width
		x -= w if text_align == "right" else w / 2.0
	if text_baseline == "middle":
		y += (s[0].get_ascent(s[1]) - s[0].get_descent(s[1])) * s[2] / 2.0
	return _t.translated_local(Vector2(x, y)).scaled_local(Vector2(s[2], s[2]))


func fill_text(text, x, y):
	text = Util.s(text)
	if text == "":
		return
	var s = _spec(font)
	var xf = _text_xform(text, x, y)
	if fill_style is Grad:
		# şerit şerit basıldığı için pahalı; aynı yazı bir kez hazırlanır
		var gr = fill_style
		cached([text, font, text_align, text_baseline, gr.p0.y - y, gr.p1.y - y, gr.offs, gr.cols], x, y, func(c):
			gr.p0.y -= y
			gr.p1.y -= y
			c._gradient_text(text, s, c._text_xform(text, 0, 0))
			gr.p0.y += y
			gr.p1.y += y)
		return
	var c = _solid(fill_style)
	if c.a > 0.002:
		s[0].draw_string(_use(false, xf), Vector2.ZERO, text, HORIZONTAL_ALIGNMENT_LEFT, -1, s[1], c, 3, 0, 0, _px)


## Dikey gradyanlı yazı: yazı ince yatay şeritlere kırpılıp her şerit kendi rengiyle basılır.
func _gradient_text(text, s, xf):
	var gr = fill_style
	var old = _clip
	var top = xf.origin.y - s[3] * _t.get_scale().y
	var height = s[3] * 1.3 * _t.get_scale().y
	var inv = _t.affine_inverse()
	var d = gr.p1 - gr.p0
	var step = 1.0 if height > 90.0 else 2.0  # büyük yazıda şeritler belli olmasın
	var y = floorf(top)
	while y < top + height:
		var band = Rect2(-1000, y, 4000, step)
		_clip = band if old == null else old.intersection(band)
		var c = gr.at(clampf(((inv * Vector2(xf.origin.x, y + step / 2.0)) - gr.p0).dot(d) / max(0.0001, d.length_squared()), 0.0, 1.0))
		c.a *= global_alpha
		s[0].draw_string(_use(false, xf), Vector2.ZERO, text, HORIZONTAL_ALIGNMENT_LEFT, -1, s[1], c, 3, 0, 0, _px)
		y += step
	_clip = old


func stroke_text(text, x, y):
	text = Util.s(text)
	var s = _spec(font)
	var c = _solid(stroke_style)
	if text != "" and c.a > 0.002:
		s[0].draw_string_outline(_use(false, _text_xform(text, x, y)), Vector2.ZERO, text, HORIZONTAL_ALIGNMENT_LEFT, -1, s[1], roundi(line_width / s[2]), c, 3, 0, 0, _px)
