class_name Textures
extends RefCounted
## Döşenen küçük yüzey dokuları (duvar, buz, taş, ahşap, çelik).
## Web sürümündeki prosedürel üreteçten (src/render/textures.js) bir kez alınıp PNG yapıldı.


static func create_textures():
	var out = {}
	for id in ["wall", "ice", "grain", "ground", "stone", "wood", "steel"]:
		out[id + "_pattern"] = load("res://assets/textures/%s.png" % id)
	return out
