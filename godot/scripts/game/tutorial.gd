class_name Tutorial
extends RefCounted

## Bağlama duyarlı öğretici.
## 
## Sorun: oyuncu "hızlandıkça yükseğe zıplıyorum" bağlantısını kendi
## kurmak zorundaydı. Kuramayan oyuncu tek kat zıplayıp sıkılıyor.
## 
## Çözüm olarak ayrı bir öğretici bölüm değil, ilk oyunun içine gömülü
## adımlar seçildi: oyuncu oynarken öğreniyor, hiçbir şey durmuyor.
## Her adım oyuncunun o davranışı GERÇEKLEŞTİRMESİYLE geçiliyor —
## okuyup geçilen metin öğretmez, yapılan hareket öğretir.
static var STEPS = [
	{
		"id": "run",
		"text": func(touch): return "◀ ▶ ile koşmayı dene" if touch else "← → ile koşmayı dene",
		"done": func(w): return abs(w.player.vx) > 2.5,
	},
	{
		"id": "speed",
		"text": func(_x): return "Sol üstteki hız çubuğuna bak — doldukça yükseğe zıplarsın",
		"done": func(w): return w.player.power > 0.55,
		"hint": "speedbar",
	},
	{
		"id": "jump",
		"text": func(touch): return "Şimdi hızlıyken ZIPLA" if touch else "Şimdi hızlıyken BOŞLUK'a bas",
		"done": func(w): return w.tutorial_big_jump,
	},
	{
		"id": "combo",
		"text": func(_x): return "Tek zıplamada 2+ kat çıkarsan COMBO başlar",
		"done": func(w): return w.combo.floors >= 2,
	},
]


var active
var index
var shown_at
var fade
var completed


func _init(active):
	self.active = active
	index = 0
	shown_at = 0
	fade = 0
	completed = not active

var step:
	get:
		return STEPS[index] if active and index < STEPS.size() else null

## Şu an vurgulanması gereken arayüz parçası ("speedbar" gibi).
var hint:
	get:
		return Util.nn(Util.g(step, "hint"), null)

func update(world, frames):
	if (not active) or completed:
		return false

	var step = self.step
	if not step:
		completed = true
		active = false
		return true  # yeni tamamlandı

	# Metin belirirken yumuşak geçiş
	fade = min(fade + 0.05, 1)

	if step.done.call(world):
		index += 1
		fade = 0
		shown_at = frames
	return false

func text(is_touch):
	var step = self.step
	return step.text.call(is_touch) if step else null

## Kaçıncı adımdayız (göstergede kullanılıyor).
var progress:
	get:
		return { "current": min(index + 1, STEPS.size()), "total": STEPS.size() }

func skip():
	active = false
	completed = true
