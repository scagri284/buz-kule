extends SceneTree
## Bütün oyun kuralları testlerini çalıştırır; hata varsa çıkış kodu 1 olur.


func _initialize():
	Store.path = ""  # testler gerçek kayda dokunmaz
	Ads.dev_mode = false  # yayın derlemesi gibi davran
	var cases = load("res://tests/cases.gd")
	var bad = 0
	var list = cases.all()
	for item in list:
		cases.failures = []
		var before = cases.checks
		await item[1].call()
		if cases.checks == before:
			cases.failures.append("test hiçbir şey denetlemedi (yarıda kesildi)")
		if cases.failures.size():
			bad += 1
			print("HATA  ", item[0])
			for f in cases.failures.slice(0, 4):
				print("      - ", f)
	print("%d testin %d tanesi geçti, %d denetim" % [list.size(), list.size() - bad, cases.checks])
	quit(1 if bad else 0)
