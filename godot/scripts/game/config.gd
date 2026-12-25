class_name Config
extends RefCounted

## Tüm ayarlanabilir sabitler tek yerde.
## Oyun hissini değiştirmek için başka dosyaya dokunmaya gerek yok.
# --- sahne ---
const W = 400  # mantıksal genişlik
const H = 700  # mantıksal yükseklik
const GROUND_Y = 620  # zemin katın üst yüzeyi
const GAP = 62  # katlar arası dikey mesafe
const WALL = 16  # kenar duvar kalınlığı

# --- fizik ---
# Oyunun çekirdek kuralı: zıplama gücü = JUMP_BASE + |vx| * JUMP_SPEED
const GRAV = 0.62
const ACCEL = 0.62
const AIR_ACCEL_MULT = 0.68  # havada kontrolsüz savrulmayı önleyen yumuşak ivme
const BRAKE_MULT = 1.45  # yerde ters yöne frene basınca daha net tutuş
const MAX_SPEED = 12.2
const FRIC_GND = 0.905  # buz hissi: yerde bile kayıyorsun
const FRIC_AIR = 0.982  # havada momentum korunur
const JUMP_BASE = 10.8
const JUMP_SPEED = 1.05
const JUMP_BUFFER_FRAMES = 6  # yere değmeden en fazla kaç kare önceki zıplama saklanır
const COYOTE_FRAMES = 4  # platform kenarından ayrıldıktan sonra kısa zıplama toleransı
const DROP_SPEED = 17.5  # havada hızlı iniş (Buz Dalışı) dikey hızı
const DROP_BOOST_WINDOW = 10  # dalış inişinden sonra yaylanma bonusu penceresi (kare)
const DROP_JUMP_BONUS = 1.12  # dalış sonrası hemen zıplayınca ek güç çarpanı
const DASH_MIN_AIR_FRAMES = 6  # zıpladıktan en az kaç kare sonra havada atılım açılır
const DASH_VX = 9.0  # Buz Atılımı yatay hamle hızı
const DASH_VY = 2.8  # Buz Atılımı hafif süzülme desteği (yukarı çift zıplama yapmaz)
const DASH_MAX_VY = 2.2  # yalnızca yükselirken veya tepe noktasında (düşerken yasak)
const STORM_PUSH_FRAMES = 150  # Sıcak Fener çığı kaç kare durdurur (2.5 sn @ 60Hz)
const UPDRAFT_LIFT = 0.92  # Dikey Rüzgâr Sütunu kaldırma ivmesi
const UPDRAFT_MAX_VY = -8.0  # Rüzgâr sütununda azami yukarı süzülme hızı
const SHIELD_FROM_FLOOR = 25  # Tek kullanımlık Buz Kalkanı kaçıncı kattan sonra çıkar
const SHIELD_EVERY = 28  # Kaç katta bir Buz Kalkanı çıkar
const SHIELD_RESCUE_VY = -17.8  # Kalkan kurtarma fırlatma hızı
const PORTAL_FROM_FLOOR = 45  # Hız Kapısı / Portal çifti kaçıncı kattan sonra çıkar
const PORTAL_EVERY = 24  # Kaç katta bir portal çifti çıkar
const PORTAL_COOLDOWN = 30  # Portal geçişi sonrası tekrar tetiklenmeme süresi (kare)
const NOVA_COMBO_FLOORS = 13  # Bu combo eşiğinden sonraki her kademede buz patlaması çıkar
const FEVER_COMBO_FLOORS = 10  # Coşku (Fever) aurasının açıldığı combo eşiği
const MAGNET_FROM_FLOOR = 20  # Buz Mıknatısı kaçıncı kattan sonra çıkar
const MAGNET_EVERY = 26  # Kaç katta bir Buz Mıknatısı çıkar
const MAGNET_DURATION_FRAMES = 480  # Mıknatıs süresi (8 sn @ 60Hz)
const MAGNET_RADIUS = 165  # Mıknatısın altın/coin çekim yarıçapı (px)
const FALCON_STEP = 75  # Kaç katta bir Buz Şahini altın yağmuru etkinliği çıkar
const WALL_KEEP = 0.92  # duvardan sekerken korunan hız oranı
const WALL_CHAIN_WINDOW = 90  # üst üste duvar sekmesi zincir penceresi (kare)
const WALL_OVERDRIVE_KEEP = 1.05  # 2+ duvar zincirinde hız artış çarpanı
const MAX_FALL = 20

# --- özel kat sabitleri ---
const SPECIAL_FLOORS = {
	"spring_from": 12,  # Yaylı Buz kaçıncı kattan sonra çıkar
	"spring_chance": 0.13,
	"spring_mult": 1.62,  # yaylı kat zıplatma çarpanı
	"cracked_from": 18,  # Çatlak Buz kaçıncı kattan sonra çıkar
	"cracked_chance": 0.17,
	"crack_frames": 38,  # basıldıktan kaç kare sonra kırılır (~0.63 sn)
	"moving_from": 35,  # Kayar Kat kaçıncı kattan sonra çıkar
	"moving_chance": 0.14,
	"moving_speed_min": 1.05,
	"moving_speed_max": 1.65,
}

# --- ilerleme ---
const SCROLL_START_FLOOR = 10  # bu kata kadar ekran kaymaz
const SCROLL_BASE = 0.45
const SCROLL_PER_STAGE = 0.35  # her 50 katlık dilimde eklenen akıcı hız
const SCROLL_MAX = 2.6  # ekran kayma üst sınırı
const STAGE_SIZE = 50  # hızlanma kademe aralığı
const COMBO_WINDOW = 105  # combo'nun hayatta kalma süresi (kare)

# --- kat üretimi ---
const FLOOR_H = 13
const FLOOR_MAX_W = 205
const FLOOR_MIN_W = 92
const FLOOR_MAX_DX = 210  # ardışık iki kat arasındaki azami yatay merkez mesafesi
const TIGHTEN_OVER = 480  # kaç katta tam darlığa ulaşılır
const TIGHTEN_MAX_W = 105
const TIGHTEN_MIN_W = 36

# --- combo kademeleri: [eşik, ad, renk] ---
const COMBO_TIERS = [
	[50, "INSANE!", "#ff7ad9"],
	[40, "GODLIKE!", "#ff8c5a"],
	[30, "WICKED SICK!", "#ffa03c"],
	[24, "SPLENDID!", "#ffb347"],
	[18, "FANTASTIC!", "#ffc46b"],
	[13, "EXTREME!", "#ffd98a"],
	[9, "AMAZING!", "#a8e5f0"],
	[5, "GREAT!", "#8fd9e8"],
	[2, "GOOD!", "#7fc9dc"],
]

# --- kule temaları: yükseldikçe ortam değişir ---
const THEMES = [
	{ "from": 0, "name": "Buz", "sky": ["#071018", "#0b1a2a", "#102438"], "floor": "#24506d", "ice": ["#cdf2fa", "#a8e5f0", "#5fc8de"], "wall": "#0d1f30" },
	{ "from": 100, "name": "Alaca", "sky": ["#0a0d1e", "#151534", "#1f1c46"], "floor": "#3a3670", "ice": ["#e2dcff", "#b9aefc", "#7d6ae0"], "wall": "#14122b" },
	{ "from": 200, "name": "Kızıl", "sky": ["#150810", "#2a0f1c", "#3d1526"], "floor": "#6d2a44", "ice": ["#ffd8e6", "#ff9dc0", "#e0568f"], "wall": "#220b14" },
	{ "from": 300, "name": "Kavuk", "sky": ["#100a04", "#241505", "#3a2108"], "floor": "#70481a", "ice": ["#ffe9c4", "#ffc978", "#e09a2e"], "wall": "#1c1006" },
	{ "from": 400, "name": "Boşluk", "sky": ["#000000", "#06060c", "#0c0c18"], "floor": "#2a2a3a", "ice": ["#ffffff", "#c8c8d8", "#8a8aa0"], "wall": "#050508" },
]


static func theme_for(floor_):
	var t = THEMES[0]
	for th in THEMES:
		if floor_ >= th.from:
			t = th
	return t

# --- 15 katta bir değişen platform taban malzemeleri (ilk taban Kaya, sonra Ahşap, Buz...) ---
const FLOOR_STYLE_STEP = 15

const FLOOR_STYLES = [
	{ "id": "stone", "name": "Kaya", "body": "#3a4c5e", "top": ["#d4e4f0", "#95aec2", "#5d7488"], "accent": "#dcebf5" },
	{ "id": "wood", "name": "Ahşap", "body": "#5c3a21", "top": ["#c99660", "#9e6939", "#724722"], "accent": "#f0d3b0" },
	{ "id": "ice", "name": "Buz", "body": "#24506d", "top": ["#cdf2fa", "#a8e5f0", "#5fc8de"], "accent": "#a8e5f0" },
	{ "id": "crystal", "name": "Kristal", "body": "#3d2e6d", "top": ["#eedfff", "#b9aefc", "#7d6ae0"], "accent": "#d4c7ff" },
	{ "id": "steel", "name": "Çelik", "body": "#33414f", "top": ["#c2d1de", "#8498ab", "#4d6073"], "accent": "#9be0f0" },
	{ "id": "obsidian", "name": "Obsidyen", "body": "#1d1624", "top": ["#4d3a54", "#312338", "#1a1320"], "accent": "#ff7b47" },
	{ "id": "marble", "name": "Mermer", "body": "#7a8494", "top": ["#ffffff", "#e6edf4", "#bcc8d6"], "accent": "#ffd166" },
]


static func floor_style_for(floor_n):
	var n = max(0, int(floor(Util.num(floor_n))))
	var idx = int(floor(n / float(FLOOR_STYLE_STEP))) % FLOOR_STYLES.size()
	return FLOOR_STYLES[idx]

# --- renk paleti (tema dışı sabit UI renkleri) ---
const COLOR = {
	"text": "#dbeef7",
	"dim": "#6f8ba0",
	"gold": "#ffb347",
	"gold_hot": "#ffd98a",
	"danger": "#ff5a5f",
	"ice": "#a8e5f0",
}
