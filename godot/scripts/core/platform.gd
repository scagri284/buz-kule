class_name Platform
extends RefCounted
## Cihaz entegrasyonu: titreşim ve ekranı açık tutma. Desteklenmeyen cihazda sessizce atlanır.

static var haptics_on = true


static func set_haptics(on):
	haptics_on = on


static func vibrate(ms):
	if haptics_on and OS.has_feature("mobile"):
		Input.vibrate_handheld(int(ms))


static func haptic_jump():
	vibrate(8)


static func haptic_land():
	vibrate(5)


static func haptic_wall():
	vibrate(12)


static func haptic_combo(tier_level):
	vibrate(20 + tier_level * 6)


static func haptic_death():
	vibrate(160)


## Oyun sırasında ekranın kararmasını engeller.
static func request_wake_lock():
	DisplayServer.screen_set_keep_on(true)


static func release_wake_lock():
	DisplayServer.screen_set_keep_on(false)
