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

# --- fener gücü: ışık azaldıkça görüş daralır, karanlık hızlanır ---
const LIGHT = {
	"drain_from": 5,  # bu kata kadar ışık azalmaz
	"seconds": 5.5,  # dolu fener başlangıçta kaç saniyede söner
	"seconds_min": 3.5,  # en yüksek katlarda kaç saniyede söner
	"hardest_floor": 250,
	"coin": 0.07,
	"gold": 0.16,
	"lantern": 0.35,  # kulede duran fener
	"low": 0.28,  # bunun altında uyarı verilir
	"scroll_dark": 2.4,  # fener sönükken karanlığın hız çarpanı
	"scroll_bright": 1.0,  # fener doluyken
	"continue": 0.75,
}

# --- ışık patlatma: ışığını harcayıp yukarı fırla ---
const BURST_VY = -18.4  # yaklaşık dört kat
const BURST_CALM = 80  # karanlık kaç kare durur

# --- karanlığın avcısı: fener azalınca gelir, ışıktan kaçar ---
const HUNTER = {
	"from": 20,  # bu kattan önce çıkmaz
	"below": 0.28,  # fener bunun altındayken
	"wait": 45,  # kaç kare sonra
	"burn": 0.5,  # fener buna ulaşınca yanar
	"speed": 2.5,
	"speed_per_floor": 0.006,
	"speed_max": 3.9,
	"reach": 21.0,  # yakalama mesafesi
	"rest": 240,  # yakaladıktan veya yandıktan sonra kaç kare gelmez
	"knock": 24,  # çarpınca kaç kare katların içinden düşersin
	"reward": 3,
}

# --- meşaleler: üst üste üçünü yakınca kule aydınlanır ---
const TORCH_FROM = 9
const TORCH_EVERY = 8
const TORCH_SET = 3
const BLAZE_FRAMES = 270

# --- kaçış: her biyomun son katlarında karanlık hızlanır ---
const ESCAPE_FLOORS = 6
const ESCAPE_SCROLL = 1.7
const ESCAPE_MIN = 1.5
const ESCAPE_CALM = 210
const ESCAPE_REWARD = 10

# --- biyomlar: 50 katta bir yeni oyun kuralı ---
# drain: fenerin sönme hızı, scroll: karanlığın hızı
const THEME_STEP = 50
const THEMES = [
	{ "id": "gece", "from": 0, "name": "Gece Kulesi", "rule": "", "sky": ["#071018", "#0b1a2a", "#102438"], "floor": "#24506d", "wall": "#0d1f30", "ice": ["#cdf2fa", "#a8e5f0", "#5fc8de"], "drain": 1.0, "scroll": 1.0 },
	{ "id": "orman", "from": 50, "name": "Sarmaşık Ormanı", "rule": "Yaylı katlar sıklaşır, seni fırlatır", "sky": ["#06140e", "#0c2418", "#123324"], "floor": "#2a5a3c", "wall": "#0c2016", "ice": ["#d8f7c8", "#9be08a", "#58b85a"], "drain": 1.0, "scroll": 1.0 },
	{ "id": "buz", "from": 100, "name": "Donmuş Kule", "rule": "Katlar kaygan, hızın artar", "sky": ["#08141f", "#10293c", "#183a52"], "floor": "#3a7090", "wall": "#102838", "ice": ["#ffffff", "#c8f0ff", "#7fd0f0"], "drain": 1.0, "scroll": 1.0 },
	{ "id": "kor", "from": 150, "name": "Kor Ocağı", "rule": "Kızgın katlar çöker, oyalanma", "sky": ["#150804", "#2a1008", "#3d190c"], "floor": "#6d3420", "wall": "#220d07", "ice": ["#ffe0b8", "#ffb070", "#ff7a3c"], "drain": 1.0, "scroll": 1.0 },
	{ "id": "kristal", "from": 200, "name": "Kristal Mağara", "rule": "Fener çabuk söner, her yeni kat ışık verir", "sky": ["#0a0d1e", "#1a1538", "#271c4c"], "floor": "#443a78", "wall": "#17122e", "ice": ["#f0e0ff", "#cfa8ff", "#9a6ae8"], "drain": 1.7, "scroll": 1.0 },
	{ "id": "safak", "from": 250, "name": "Şafak", "rule": "Fener sönmez, ama karanlık hızlı", "sky": ["#140c10", "#33201c", "#54321f"], "floor": "#70481a", "wall": "#241610", "ice": ["#fff0d0", "#ffd090", "#ffa860"], "drain": 0.0, "scroll": 1.3 },
]
const CRYSTAL_FLOOR_LIGHT = 0.045  # Kristal Mağara'da her yeni katın fazladan ışığı
const VINE_CHANCE = 0.30  # Sarmaşık Ormanı'nda yaylı kat olasılığı
const HOT_CHANCE = 0.42  # Kor Ocağı'nda kızgın kat olasılığı
const HOT_FRAMES = 52
const SLICK_FRIC = 0.955


## Altı biyomdan sonra ilk biyoma dönülür.
static func theme_for(floor_):
	return THEMES[int(max(0, floor_) / THEME_STEP) % THEMES.size()]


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
