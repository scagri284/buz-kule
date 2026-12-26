class_name Sfx
extends RefCounted

## Prosedürel ses. Tek bir ses dosyası yok — her efekt
## kodla üretiliyor. Böylece build boyutu değişmiyor, yükleme beklemesi
## olmuyor ve efektler parametrik olarak oyunun durumuna tepki verebiliyor
## (combo yükseldikçe perde yükseliyor gibi).
static var enabled = { "sound": true, "music": true }
static var host = null
static var sfx_player = null
static var music_player = null
static var music_on = false
static var music_step = 0
static var music_wait = 0.0
static var intensity_of = null

static var _bank = {}
static var _lock = Mutex.new()
static var _recording = null

const RATE = 44100


## Ses oynatıcılarını kurar ve sık kullanılan sesleri arka planda hazırlar.
static func setup(node):
	host = node
	sfx_player = _make_player(node, 24)
	music_player = _make_player(node, 8)
	_apply_volumes()
	_prewarm()


static func _make_player(node, voices):
	var stream = AudioStreamPolyphonic.new()
	stream.polyphony = voices
	var p = AudioStreamPlayer.new()
	p.stream = stream
	node.add_child(p)
	p.play()
	return p


static func _apply_volumes():
	if host == null:
		return
	sfx_player.volume_db = linear_to_db(0.9 * 0.85 if enabled.sound else 0.0)
	music_player.volume_db = linear_to_db(0.9 * 0.22 if enabled.music else 0.0)


static func set_enabled(kind, on):
	enabled[kind] = on
	_apply_volumes()


static func suspend():
	if host != null:
		sfx_player.stream_paused = true
		music_player.stream_paused = true


static func resume():
	if host != null:
		sfx_player.stream_paused = false
		music_player.stream_paused = false


## Uygulama kapanırken arka plan üretiminin bitmesini bekler.
static func shutdown():
	if _task != -1:
		WorkerThreadPool.wait_for_task_completion(_task)
		_task = -1


static var _task = -1


static func _prewarm():
	_recording = []
	for i in 6:
		sfx_jump(i / 5.0)
		sfx_land(i / 5.0, "stone")
		sfx_wall(i / 5.0, 1)
	for m in ["wood", "steel", "ice"]:
		sfx_land(0.5, m)
	for i in Config.COMBO_TIERS.size():
		sfx_combo(i, Config.COMBO_TIERS.size())
	for f in [sfx_death, sfx_ui, sfx_record, sfx_spring, sfx_crack, sfx_dive, sfx_dash, sfx_lantern, sfx_shield, sfx_shield_save, sfx_portal, sfx_milestone, sfx_magnet, sfx_falcon]:
		f.call()
	sfx_coin(true)
	sfx_coin(false)
	sfx_combo_end(9)
	for semi in BASS:
		_recording.append(_bass_spec(semi))
	var todo = _recording
	_recording = null
	_task = WorkerThreadPool.add_task(func():
		for spec in todo:
			_sample(spec))


## Aynı sesi yeniden üretmemek için frekans ve süreler yuvarlanıp saklanır.
static func _play(spec, player):
	if _recording != null:
		_recording.append(spec)
		return
	if player == null or player.stream_paused:
		return
	if not player.playing:
		player.play()
	player.get_stream_playback().play_stream(_sample(spec), 0.0, linear_to_db(max(0.0001, spec.vol)))


static func _sample(spec):
	var key = "%s|%d|%d|%.2f|%.3f|%.3f" % [spec.type, roundi(spec.freq), roundi(spec.freq2), spec.dur, spec.delay, spec.floor]
	_lock.lock()
	var wav = _bank.get(key)
	_lock.unlock()
	if wav != null:
		return wav
	wav = AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = RATE
	wav.data = _synth(spec)
	_lock.lock()
	_bank[key] = wav
	_lock.unlock()
	return wav


static func _synth(spec) -> PackedByteArray:
	var dur: float = spec.dur
	var lead := int(float(spec.delay) * RATE)
	var n := int(dur * RATE)
	var out := PackedByteArray()
	out.resize((lead + n) * 2)
	var kind: String = spec.type
	var attack: float = spec.attack
	var low: float = spec.floor
	if kind == "noise":
		# alçak geçiren süzgeç (Q = 1 dB)
		var w0: float = TAU * float(spec.freq) / RATE
		var al: float = sin(w0) / (2.0 * pow(10.0, 0.05))
		var cw := cos(w0)
		var a0 := 1.0 + al
		var b0 := (1.0 - cw) / 2.0 / a0
		var b1 := (1.0 - cw) / a0
		var a1 := -2.0 * cw / a0
		var a2 := (1.0 - al) / a0
		var x1 := 0.0
		var x2 := 0.0
		var y1 := 0.0
		var y2 := 0.0
		for i in n:
			var k := i / float(n)
			var x := randf_range(-1.0, 1.0) * (1.0 - k)
			var y := b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2
			x2 = x1
			x1 = x
			y2 = y1
			y1 = y
			out.encode_s16((lead + i) * 2, int(clampf(y * pow(low, k), -1.0, 1.0) * 32767.0))
		return out
	var f0: float = spec.freq
	var ratio: float = float(spec.freq2) / f0 if spec.freq2 > 0 else 1.0
	var phase := 0.0
	for i in n:
		var t := i / float(RATE)
		phase = fmod(phase + f0 * pow(ratio, t / dur) / RATE, 1.0)
		var v := 0.0
		match kind:
			"square": v = 1.0 if phase < 0.5 else -1.0
			"triangle": v = 1.0 - 4.0 * absf(fposmod(phase + 0.25, 1.0) - 0.5)
			"sawtooth": v = 2.0 * phase - 1.0
			_: v = sin(TAU * phase)
		v *= t / attack if t < attack else pow(low, (t - attack) / (dur - attack))
		out.encode_s16((lead + i) * 2, int(v * 32767.0))
	return out


# ---------- yapı taşları ----------
static func tone(o):
	if enabled.sound or _recording != null:
		_play({ "freq": snappedf(o.freq, 10.0) if o.freq < 700 else float(o.freq), "freq2": snappedf(o.get("freq2", 0), 10.0), "type": o.get("type", "square"), "dur": snappedf(o.get("dur", 0.12), 0.01), "vol": o.get("vol", 0.3), "delay": o.get("delay", 0), "attack": 0.008, "floor": 0.0004 }, sfx_player)


static func noise(o):
	if enabled.sound or _recording != null:
		_play({ "freq": snappedf(o.get("cutoff", 1400), 100.0), "freq2": 0, "type": "noise", "dur": o.get("dur", 0.09), "vol": o.get("vol", 0.25), "delay": o.get("delay", 0), "attack": 0.0, "floor": 0.0004 }, sfx_player)





# ---------- oyun efektleri ----------
## power 0..1 — hızlı zıplayış daha tiz ve daha uzun.
static func sfx_jump(power):
	var base = 210 + power * 260
	tone({ "freq": base, "freq2": base * 2.4, "type": "square", "dur": 0.1 + power * 0.07, "vol": 0.16 + power * 0.1 })
	noise({ "dur": 0.05, "vol": 0.07, "cutoff": 2600 })


static func sfx_land(power, material = "stone"):
	noise({ "dur": 0.08, "vol": 0.1 + power * 0.14, "cutoff": 700 + power * 900 })
	if material == "wood":
		tone({ "freq": 185, "freq2": 95, "type": "triangle", "dur": 0.08, "vol": 0.13 })
	elif material == "steel":
		tone({ "freq": 420, "freq2": 260, "type": "triangle", "dur": 0.07, "vol": 0.1 })
	elif material == "ice" or material == "crystal":
		tone({ "freq": 520, "freq2": 340, "type": "sine", "dur": 0.07, "vol": 0.09 })
	else:
		tone({ "freq": 140, "freq2": 70, "type": "sine", "dur": 0.09, "vol": 0.12 })


static func sfx_wall(power, chain = 1):
	var boost = min(chain - 1, 4) * 90 if chain >= 2 else 0
	tone({ "freq": 480 + power * 220 + boost, "freq2": 260 + boost, "type": "triangle", "dur": 0.08, "vol": 0.12 + power * 0.1 })
	noise({ "dur": 0.04, "vol": 0.09, "cutoff": 3200 })
	if chain >= 2:
		# Duvar Zinciri (Overdrive) kıvılcım çınlaması
		tone({ "freq": 740 + boost, "freq2": 1120 + boost, "type": "sine", "dur": 0.11, "vol": 0.12, "delay": 0.02 })


## tier 0 = en yüksek kademe. Yükseldikçe daha uzun arpej.
static func sfx_combo(tier, tier_count):
	var level = tier_count - tier  # 1..N
	var root = 330 * pow(1.06, level)
	var steps = [0, 4, 7, 11, 14, 19]
	var n = min(3 + int(floor(level / 2.0)), steps.size())
	for i in range(n):
		tone({
			"freq": root * pow(2, steps[i] / 12.0),
			"type": "square",
			"dur": 0.11,
			"vol": 0.14,
			"delay": i * 0.045,
		})


static func sfx_combo_end(floors):
	if floors < 5:
		return
	tone({ "freq": 520, "freq2": 880, "type": "triangle", "dur": 0.16, "vol": 0.13 })


static func sfx_death():
	tone({ "freq": 360, "freq2": 60, "type": "sawtooth", "dur": 0.55, "vol": 0.2 })
	noise({ "dur": 0.35, "vol": 0.14, "cutoff": 900 })


static func sfx_ui():
	tone({ "freq": 660, "type": "square", "dur": 0.05, "vol": 0.1 })


static func sfx_record():
	var _t1 = [0, 4, 7, 12]
	for i in _t1.size():
		var s = _t1[i]
		# TODO CallExpression
		pass


## Kristal sayacı artarken kısa, parlak buz çınlaması.
static func sfx_crystal(progress = 0):
	var p = min(max(progress, 0), 1)
	var freq = 760 + p * 460
	tone({ "freq": freq, "freq2": freq * 1.24, "type": "triangle", "dur": 0.055, "vol": 0.12 })


## Bloktan coin veya altın toplandığında çalan kısa ödül sesi.
static func sfx_coin(is_gold = false):
	if is_gold:
		tone({ "freq": 880, "type": "triangle", "dur": 0.07, "vol": 0.14 })
		tone({ "freq": 1175, "type": "triangle", "dur": 0.08, "vol": 0.14, "delay": 0.05 })
		tone({ "freq": 1568, "type": "sine", "dur": 0.12, "vol": 0.13, "delay": 0.1 })
	else:
		tone({ "freq": 988, "type": "triangle", "dur": 0.06, "vol": 0.12 })
		tone({ "freq": 1319, "type": "triangle", "dur": 0.09, "vol": 0.11, "delay": 0.045 })


## Yaylı buz fırlatma sesi.
static func sfx_spring():
	tone({ "freq": 240, "freq2": 880, "type": "triangle", "dur": 0.18, "vol": 0.22 })
	tone({ "freq": 520, "freq2": 1180, "type": "sine", "dur": 0.14, "vol": 0.12, "delay": 0.04 })


## Çatlak buz kırılma sesi.
static func sfx_crack():
	noise({ "dur": 0.11, "vol": 0.2, "cutoff": 3400 })
	tone({ "freq": 340, "freq2": 110, "type": "square", "dur": 0.09, "vol": 0.12 })


## Havada Buz Dalışı (hızlı iniş) sesi.
static func sfx_dive():
	tone({ "freq": 560, "freq2": 170, "type": "triangle", "dur": 0.11, "vol": 0.16 })
	noise({ "dur": 0.07, "vol": 0.09, "cutoff": 2200 })


## Havada Buz Atılımı (Ice Dash) sesi.
static func sfx_dash():
	tone({ "freq": 380, "freq2": 960, "type": "sine", "dur": 0.12, "vol": 0.18 })
	noise({ "dur": 0.08, "vol": 0.12, "cutoff": 4200 })


## Sıcak Fener fırtınayı geri ittiğinde çalan sıcak tını.
static func sfx_lantern():
	tone({ "freq": 523, "type": "triangle", "dur": 0.12, "vol": 0.15 })
	tone({ "freq": 659, "type": "triangle", "dur": 0.14, "vol": 0.15, "delay": 0.06 })
	tone({ "freq": 784, "type": "sine", "dur": 0.18, "vol": 0.14, "delay": 0.12 })


## Buz Kalkanı toplandığında çalan kristal ses.
static func sfx_shield():
	tone({ "freq": 660, "freq2": 990, "type": "sine", "dur": 0.14, "vol": 0.16 })
	tone({ "freq": 1320, "type": "triangle", "dur": 0.12, "vol": 0.12, "delay": 0.06 })


## Buz Kalkanı düşüşten kurtardığında çalan kurtarma patlaması.
static func sfx_shield_save():
	noise({ "dur": 0.14, "vol": 0.16, "cutoff": 3600 })
	tone({ "freq": 330, "freq2": 1180, "type": "triangle", "dur": 0.24, "vol": 0.22 })
	tone({ "freq": 880, "freq2": 1480, "type": "sine", "dur": 0.18, "vol": 0.15, "delay": 0.07 })


## Hız Kapısı / Portal geçiş sesi.
static func sfx_portal():
	tone({ "freq": 420, "freq2": 1240, "type": "sine", "dur": 0.16, "vol": 0.18 })
	tone({ "freq": 840, "freq2": 520, "type": "triangle", "dur": 0.14, "vol": 0.13, "delay": 0.05 })


## Her 50. kat Zirve Kemeri çan kutlaması.
static func sfx_milestone():
	var _t2 = [0, 4, 7, 12, 16]
	for i in _t2.size():
		tone({ "freq": 523 * pow(2, _t2[i] / 12.0), "type": "triangle", "dur": 0.22, "vol": 0.15, "delay": i * 0.07 })


## Buz Mıknatısı alındığında çalan manyetik tını.
static func sfx_magnet():
	tone({ "freq": 540, "freq2": 1080, "type": "sine", "dur": 0.16, "vol": 0.16 })
	tone({ "freq": 810, "freq2": 1420, "type": "triangle", "dur": 0.14, "vol": 0.12, "delay": 0.05 })


## Buz Şahini geçiş çığlığı ve altın yağmuru sesi.
static func sfx_falcon():
	tone({ "freq": 1380, "freq2": 880, "type": "triangle", "dur": 0.22, "vol": 0.15 })
	tone({ "freq": 1180, "freq2": 1560, "type": "sine", "dur": 0.16, "vol": 0.12, "delay": 0.08 })



## Işık patlatma: tok bir vuruş ve yükselen parlak ses.
static func sfx_burst():
	noise({ "dur": 0.26, "vol": 0.24, "cutoff": 2200 })
	tone({ "freq": 110, "freq2": 48, "type": "sine", "dur": 0.3, "vol": 0.3 })
	tone({ "freq": 392, "freq2": 1568, "type": "triangle", "dur": 0.34, "vol": 0.2 })


## Meşale yakma; üst üste yakıldıkça incelir.
static func sfx_torch(run):
	noise({ "dur": 0.16, "vol": 0.1, "cutoff": 1800 })
	tone({ "freq": 440 * pow(2, run * 4 / 12.0), "type": "triangle", "dur": 0.2, "vol": 0.17 })


## Avcı karanlıktan çıkarken alçak bir hırıltı.
static func sfx_hunter():
	tone({ "freq": 92, "freq2": 58, "type": "sawtooth", "dur": 0.5, "vol": 0.14 })
	noise({ "dur": 0.4, "vol": 0.08, "cutoff": 500 })


static func sfx_hunter_hit():
	noise({ "dur": 0.2, "vol": 0.22, "cutoff": 900 })
	tone({ "freq": 180, "freq2": 50, "type": "sawtooth", "dur": 0.32, "vol": 0.2 })


## Kaçış başlarken iki vuruşluk uyarı.
static func sfx_escape():
	for i in 2:
		tone({ "freq": 220, "freq2": 330, "type": "square", "dur": 0.16, "vol": 0.1, "delay": i * 0.2 })

# ---------- müzik ----------
const BASS = [0, 0, 3, 3, 5, 5, 3, 7]


## intensity 0..1 — yükseldikçe tempo ve parlaklık artar.
static func start_music(get_intensity):
	if music_on:
		return
	intensity_of = get_intensity
	music_on = true
	music_wait = 0.0


static func _bass_spec(semi):
	return { "freq": 65.4 * pow(2, semi / 12.0), "freq2": 0, "type": "triangle", "dur": 0.28, "vol": 0.5, "delay": 0, "attack": 0.02, "floor": 0.002 }


## Her karede çağrılır; sırası gelen notayı çalar. Yükseldikçe tempo artar.
static func tick_music(delta):
	if not music_on or not enabled.music or host == null or music_player.stream_paused:
		return
	music_wait -= delta
	if music_wait > 0.0:
		return
	var inten = clampf(intensity_of.call(), 0.0, 1.0)
	var bass = _bass_spec(BASS[music_step % BASS.size()])
	_play(bass, music_player)
	# yükseklerde ince bir arpej katmanı belirir
	if inten > 0.35 and music_step % 2 == 0:
		_play({ "freq": bass.freq * 8, "freq2": 0, "type": "square", "dur": 0.14, "vol": 0.08 * inten, "delay": 0, "attack": 0.01, "floor": 0.0125 }, music_player)
	music_step += 1
	music_wait = max(0.0, music_wait + (340 - inten * 150) / 1000.0)


static func stop_music():
	music_on = false
	music_step = 0
