class_name Util
extends RefCounted
## Küçük yardımcılar: eksik anahtarda çökmeyen okuma, 32 bit çarpma, yazı biçimleme.


## Sözlükten veya nesneden okur; anahtar ya da nesne yoksa null döner.
static func g(o, key):
	if o is Dictionary:
		return o.get(key)
	if o == null:
		return null
	return o.get(key)


static func size(o):
	return 0 if o == null else o.size()


static func truthy(v):
	if v == null:
		return false
	if v is Array or v is Dictionary or v is Object:
		return true
	return false if not v else true


## v boş, sıfır veya null ise yedeği döndürür.
static func either(v, fallback):
	return v if truthy(v) else fallback


## Yalnızca null ise yedeği döndürür.
static func nn(v, fallback):
	return fallback if v == null else v


## Geçersiz değerlerde 0 döndüren sayı çevirici.
static func num(v):
	if v is int:
		return v
	if v is float:
		return v if is_finite(v) else 0
	if v is bool:
		return 1 if v else 0
	if v is String and v.is_valid_float():
		return v.to_float()
	return 0


## Sayıyı veya değeri yazıya çevirir (tam sayılı ondalıklar "5" olarak yazılır).
static func s(v):
	if v is String:
		return v
	if v == null:
		return "null"
	if v is float and is_finite(v) and v == floor(v):
		return str(int(v))
	return str(v)


static func fixed(v, digits):
	return ("%." + str(digits) + "f") % v


## Türkçe'ye uygun değil, JS toUpperCase ile aynı davranır (i -> I).
static func upper(v):
	return str(v).replace("i", "İ").to_upper()


static func slice(text, from, to = null):
	var n = text.length()
	var a = from if from >= 0 else max(0, n + from)
	var b = n if to == null else (to if to >= 0 else max(0, n + to))
	return text.substr(a, max(0, b - a))


static func find(list, test):
	for item in list:
		if test.call(item):
			return item
	return null


static func merged(parts):
	var out = {}
	for p in parts:
		if p != null:
			out.merge(p, true)
	return out


static func array(n):
	var a = []
	a.resize(n)
	return a


## 32 bit işaretsiz çarpma. Günün Kulesi web sürümüyle birebir aynı olmalı.
static func imul(a, b):
	a = a & 0xFFFFFFFF
	b = b & 0xFFFFFFFF
	return ((a & 0xFFFF) * b + ((((a >> 16) * b) & 0xFFFF) << 16)) & 0xFFFFFFFF


static func rand():
	return randf()


## Oyun açıldığından beri geçen süre (ms).
static func now():
	return Time.get_ticks_usec() / 1000.0


static func now_ms():
	return int(Time.get_unix_time_from_system() * 1000.0)


static func current_year():
	return Time.get_date_dict_from_system().year
