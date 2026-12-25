# Buz Kule

Momentum tabanlı sonsuz kule tırmanma oyunu. Saf JavaScript, canvas, sıfır bağımlılık.

> **Çekirdek kural:** Zıplama gücü = `JUMP_BASE + |vx| * JUMP_SPEED`
> Yükseğe çıkmanın tek yolu önce yatayda hızlanmak.

## Mekanik

| | |
|---|---|
| **Momentum** | Yatay hız dikey yüksekliğe çevrilir. Dururken bir kat, tam hızda altı kat çıkarsın. |
| **Duvardan sekme** | Duvara hızlı çarpınca hızın %92'sini koruyup yön değiştirirsin. Dar alanda hız biriktirmenin tek yolu. |
| **Combo** | Tek zıplamada 2+ kat çıkarsan başlar, her çok katlı zıplamayla büyür, tek kat çıkarsan biter. Puan kat sayısının karesiyle artar. |
| **Buz fiziği** | Yerde sürtünme 0.905, havada 0.982. Anında duramaz, havada yön değiştiremezsin. |
| **Artan tempo** | 8. kattan sonra ekran kaymaya başlar, her 50 katta bir kademe hızlanır. |
| **Zıplama toleransı** | Yere değmeden en fazla 6 kare önce basılan zıplama inince otomatik çalışır (tek basış = tek zıplama). |
| **Bölgeler** | 100 katta bir tema değişir: Buz → Alaca → Kızıl → Kavuk → Boşluk. |
| **Buz Kristali & Coinler** | Her kat 1 kristal, biten 10+/20+/30+/40+ combolar 5/15/30/50 kristal, bloklardaki coin (+2) ve altınlar (+5) kristal kazandırır. |
| **Kozmetik Mağaza** | Güç satılmaz. 8 kozmetik + Başlangıç Paketi (Altın Kaşif) yalnızca görünümdür ve tüm karakterlerde çalışır. |
| **Yaş Grubu Koruması** | İlk açılışta doğum yılı tarafsızca sorulur, yalnızca yaş grubu saklanır. 13 yaş altı ve bilinmeyen yaşta gerçek para ürünleri tamamen gizlenir. |

## Çalıştırma

```bash
npm install
npm run dev            # http://localhost:5173
```

`dev` sunucusu ağa da açık (`host: true`) — telefonundan yerel IP üzerinden
test edebilirsin.

### Üretim derlemesi

```bash
npm run build          # -> dist/  (~233 KB, 91.6 KB JS / 30.4 KB gzip)
npm run preview
npm test               # -> 44 birim test (node --test)
```

`public/` içeriği build sırasında `dist/` köküne kopyalanır. Bu yüzden
`index.html` bu dosyalara `./fonts.css` gibi **kök göreli** referans verir,
`./public/fonts.css` değil. Kaynak ağacını doğrudan statik sunucuyla açarsan
bu yollar çözülmez — geliştirme için `npm run dev` kullan.

### Mobil (Capacitor)

```bash
npm run cap:sync       # build + native projelere kopyala
npm run cap:android    # Android Studio'da aç
```

APK derlemek için **JDK 21** ve **Android Studio** (SDK + platform araçları)
gerekiyor. `android/` ve `ios/` klasörleri türetilmiş olduğu için depoya
dahil değil; `npx cap add android` ile yeniden üretilir.

## Yapı

```
src/
├── main.js              modülleri birbirine bağlar, döngüyü yönetir
├── core/
│   ├── loop.js          sabit zaman adımlı döngü + interpolasyon
│   ├── input.js         klavye / dokunmatik / gamepad → tek soyut durum
│   ├── audio.js         prosedürel WebAudio, sıfır ses dosyası
│   ├── storage.js       ayarlar, istatistik, ekonomi, kozmetik, yaş grubu
│   ├── share.js         1080×1920 paylaşılabilir skor kartı
│   ├── ads.js           ödüllü reklam arayüzü (geliştirme modunda TEST REKLAMI)
│   ├── purchases.js     uygulama içi satın alma arayüzü (geliştirme modunda TEST ÖDEMESİ)
│   └── platform.js      titreşim, wake lock, görünürlük, güvenli alan
├── game/
│   ├── config.js        fizik ve sahne sabitleri
│   ├── economy.js       tüm fiyat, kristal ödülü, yaş sınırı ve reklam limitleri
│   ├── cosmetics.js     8 kozmetik + Başlangıç Paketi kataloğu (güç satılmaz)
│   ├── characters.js    5 farklı fizikte karakter (oynayarak açılır)
│   ├── achievements.js  12 başarım ve günlük seri mantığı
│   ├── player.js        fizik ve 6 kare zıplama toleransı
│   ├── tower.js         kat üretimi, blok coin/altınları ve güvenli devam katı
│   ├── combo.js         combo durum makinesi
│   ├── particles.js     havuzlanmış parçacıklar ve kozmetik izleri
│   ├── tutorial.js      ilk oyuna gömülü 4 adımlı öğretici
│   └── world.js         oyun durumu, olay yayını
├── render/
│   ├── cosmetics.js     tüm aksesuar, kostüm ve izlerin canvas çizimleri
│   ├── renderer.js      canvas ölçekleme, arka plan, katlar, coinler, oyuncu
│   └── hud.js           kat / skor / hız çubuğu / combo / bölge adı
└── ui/
    └── screens.js       yaş ekranı, menü, mağaza, duraklat, ölüm, ayarlar, skorlar, karakterler, ödüller
```

### Tasarım kararları

**Oyun mantığı çizimden ayrı.** `world.js` canvas'ı bilmez, `renderer.js` durumu değiştirmez. Bu ayrım sayesinde fizik tarayıcı olmadan test edilebilir.

**Sabit zaman adımı.** Fizik kare süresine bağlı olsaydı 120Hz ekranda iki kat hızlı çalışırdı. `loop.js` güncellemeyi sabit 60Hz'de tutar, çizimi serbest bırakır ve interpolasyonla yumuşatır. Birikmiş zamana üst sınır konarak uzun duraklamalardan sonraki "ölüm sarmalı" önlenir.

**Prosedürel ses.** Hiç ses dosyası yok; her efekt WebAudio ile anlık üretilir. Build boyutu sabit kalır ve efektler oyunun durumuna parametrik tepki verir — hızlı zıplayış daha tiz, combo kademesi yükseldikçe arpej uzar.

**Havuzlanmış parçacıklar.** Sabit boyutlu havuz, çalışma sırasında sıfır bellek ayırma. Çöp toplayıcının oyun ortasında takılma yapmasını engeller.

**Sabit mantıksal çözünürlük.** 400×700 mantıksal alan cihaz pikseline ölçeklenir. Oyun her ekranda birebir aynı zorlukta.

## Kontroller

| | Masaüstü | Mobil |
|---|---|---|
| Koş | `←` `→` / `A` `D` | ◀ ▶ butonları |
| Zıpla | `Boşluk` / `↑` / `W` | ZIPLA butonu |
| Duraklat | `Esc` / `P` | ❚❚ butonu |

Gamepad de desteklenir: sol çubuk/D-pad yön, A/X zıplama, Start duraklatma.

## Yol haritası

Planlanan özellikler ve öncelikler için [docs/ROADMAP.md](docs/ROADMAP.md).

## Lisans

MIT
