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


## Resmi telefonun galerisine ekleyip paylaş menüsünü açar (Android 10 ve üstü).
## Menü açılamazsa false döner; çağıran kartı dosyaya kaydeder.
static func share_image(png: PackedByteArray, file_name: String, text: String) -> bool:
	if not Engine.has_singleton("AndroidRuntime"):
		return false
	if JavaClassWrapper.wrap("android.os.Build$VERSION").SDK_INT < 29:
		return false  # eski sürümlerde galeriye yazmak ek izin ister
	var activity = Engine.get_singleton("AndroidRuntime").getActivity()
	if activity == null:
		return false
	var values = JavaClassWrapper.wrap("android.content.ContentValues").ContentValues()
	values.put("_display_name", file_name)
	values.put("mime_type", "image/png")
	values.put("relative_path", "Pictures/Buz Kule")
	var resolver = activity.getContentResolver()
	var images = JavaClassWrapper.wrap("android.provider.MediaStore$Images$Media")
	var uri = resolver.insert(images.getContentUri("external"), values)
	if uri == null:
		return false
	var stream = resolver.openOutputStream(uri)
	if stream == null:
		return false
	stream.write(png)
	stream.close()

	var Intent = JavaClassWrapper.wrap("android.content.Intent")
	var intent = Intent.Intent()
	intent.setAction("android.intent.action.SEND")
	intent.setType("image/png")
	intent.putExtra("android.intent.extra.TEXT", text)
	intent.putExtra("android.intent.extra.STREAM", uri)
	intent.addFlags(1)  # seçilen uygulama resmi okuyabilsin (FLAG_GRANT_READ_URI_PERMISSION)
	activity.startActivity(Intent.createChooser(intent, "Skorunu paylaş"))
	return JavaClassWrapper.get_exception() == null
