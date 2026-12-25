# Yol Haritası

Durum: `v0.5.0` — oyun hissi iyileştirmeleri, Buz Kristali ekonomisi, blok coin/altınları, kozmetik mağaza, yaş grubu koruması ve sahte ödüllü reklam/ödeme altyapısı tamam.

---

## ✅ v0.2.0 — Tamamlandı

- [x] Tek dosyadan modüler ES modül yapısına geçiş
- [x] Sabit zaman adımlı döngü + interpolasyon (kare hızından bağımsız fizik)
- [x] **Prosedürel ses** — zıplama, iniş, duvar, combo, ölüm, UI
- [x] **Müzik** — yükseklikle temposu artan bas hattı
- [x] **Duraklatma** — buton, `Esc`, gamepad Start
- [x] **Görünürlük yönetimi** — sekme/uygulama arkaya atılınca otomatik duraklat
- [x] Ayarlar ekranı (ses, müzik, titreşim aç/kapa)
- [x] Kalıcı istatistik (oyun, kat, zıplama, rekorlar)
- [x] Yerel en iyi 10 skor tablosu
- [x] Haptik geri bildirim
- [x] Wake lock (oyun sırasında ekran kararmaz)
- [x] Gamepad desteği
- [x] 5 kule teması (100 katta bir bölge değişimi)
- [x] Havuzlanmış parçacık sistemi
- [x] PWA manifest + ikon
- [x] Güvenli alan (çentik) desteği

---

## ✅ v0.3.0 — Mağazaya hazırlık (teknik kısım)

- [x] **Fontlar gömüldü** — 8 `.woff2` dosyası (latin + latin-ext), 131 KB.
      Google CDN bağımlılığı sıfır.
- [x] **Service worker** — cache-first, tam çevrimdışı çalışma
- [x] **Capacitor 8.5** kurulu, Android platformu eklendi
- [x] Splash ekranı ve durum çubuğu yapılandırması
- [x] Maskable ikon (Android'in daire/squircle kırpması için güvenli alan)
- [x] Yatay mod kilidi (manifest `orientation: portrait`)
- [x] Üretim derlemesi doğrulandı: **212 KB toplam, 30.9 KB JS (11.3 KB gzip)**
- [x] `dist/` içinde sıfır dış URL — 4.2 için doğrulandı

### Kalanlar (araç kurulumu ve içerik)

- [ ] **JDK 21 + Android Studio** — APK derlemek için şart, henüz kurulu değil
- [ ] PNG ikon ve splash üretimi (`@capacitor/assets` ile SVG'den)
- [ ] İmzalama anahtarı (keystore) oluşturma
- [x] ~~Gizlilik politikası sayfası~~ — `docs/PRIVACY.md` ve `public/privacy.html` eklendi
- [ ] Play Console hesabı ($25 tek seferlik)
- [ ] Mağaza görselleri: ekran görüntüleri, özellik grafiği, açıklama metni
- [x] ~~`CHANGELOG.md`~~ — `v0.2.0`–`v0.5.0` sürüm geçmişi eklendi

> **App Store Kural 4.2 notu:** Uygulamanın "yeniden paketlenmiş web sitesi"
> sayılmaması için her şeyin gömülü ve çevrimdışı çalışıyor olması şart.
> Artık öyle: uzak URL yok, fontlar yerelde, service worker var. Haptik,
> wake lock ve duraklatma davranışı da bu ayrımın kanıtı.

---

## ✅ v0.4.0 — Oyun derinliği

- [x] **Karakter seçimi** — 5 karakter, her biri farklı fizikle. Çarpanlar
      0.85–1.2 arasında dar tutuldu: daha geniş aralıkta bir karakter açıkça
      en iyi olur ve seçim anlamını kaybeder.
- [x] **Başarımlar** — 12 adet. Tasarım kuralı: her biri oyunu farklı oynamayı
      öğretmeli, salt sayaç olmamalı.
- [x] **Günlük seri (streak)** — yerel saate göre, menüde görünür
- [x] **Skor kartı paylaşımı** — 1080×1920 story oranında PNG.
      Üç kademeli: Web Share API → indirme → yeni sekme.
- [x] **Öğretici** — ayrı bölüm değil, ilk oyunun içine gömülü 4 adım.
      Her adım oyuncunun o hareketi *yapmasıyla* geçiliyor.
- [x] **Birim testler** — 20 test, `node --test` ile, tarayıcısız

### Kalan fikirler

- [ ] **Özel kat tipleri** — kırılgan, hareketli, zıplatan. Denge testi gerekir;
      orijinalin saflığını bozma riski var.
- [ ] Karakterlere özel açılış replikleri
- [ ] Haftalık meydan okuma (sabit tohumlu kule, herkes aynı kuleyi oynar)

---

## 🧪 Teknik borç

- [x] ~~Test yok~~ — 20 birim test eklendi (fizik, combo, kule, karakter,
      seri, başarım, dünya bütünleşmesi)
- [x] ~~Gamepad yön mantığı klavyeyi eziyor~~ — girdi kaynakları ayrıldı ve
      OR'lanarak birleştiriliyor
- [ ] **TypeScript yok.** Proje büyüdükçe `world.js` ↔ `renderer.js` arasındaki
      örtük sözleşme kırılganlaşacak.
- [x] ~~ESLint + Prettier yapılandırması~~ — `eslint.config.js` ve `.prettierrc` eklendi
- [x] ~~CI (GitHub Actions: test + lint + build)~~ — `.github/workflows/ci.yml` ile her push/PR otomatik doğrulanıyor
- [ ] Görsel regresyon testi yok — çizim katmanı yalnızca elle doğrulanıyor

### Denge notu

Azami hızda zıplama, duruş zıplamasının yalnızca **~1.45 katı**. Orijinal
Icy Tower'da bu fark daha çarpıcıydı. `JUMP_SPEED` (şu an 0.8) yükseltilirse
momentum daha çok ödüllendirilir ama oyun kolaylaşır — oynanış verisiyle
karar verilmeli.

---

## ✅ v0.5.0 — Ekonomi, Mağaza, Yaş Grubu ve Test Servisleri

- [x] **Oyun hissi ve denge** — 6 kare zıplama toleransı (tek basış = tek zıplama), `Kor` denge ayarı, `landPower` iniş hızı düzeltmesi, çakışmasız HUD yerleşimi ve sıfırlama onay penceresi (gerçek para alımları korunur)
- [x] **Buz Kristali ekonomisi (`src/game/economy.js`)** — her kat 1 kristal, biten 10+/20+/30+/40+ combolar 5/15/30/50 kristal (yalnızca en yüksek kademe), günlük seri ödülleri (50→150, gün kaçırılırsa 1 basamak düşer, en az 1)
- [x] **Bloklarda toplanabilir coin (+2) ve altınlar (+5)** — görsel parıltı, ses efekti, HUD sayacı ve ölüm ekranı dökümü
- [x] **Kozmetik mağaza (güç satılmaz)** — 4 sıradan aksesuar, 3 nadir iz (katlardan önce çizilir, görüşü kapatmaz), 1 efsanevi kostüm (`Buz Şövalyesi`) + tek seferlik Başlangıç Paketi (`Altın Kaşif` + 1500 kristal), harcama öncesi onay, oyunda ve paylaşım kartında görünürlük
- [x] **Tarafsız yaş grubu koruması** — doğum yılı kaydedilmez, yalnızca yaş grubu saklanır; 13 yaş altı ve bilinmeyen yaşta gerçek para ürünleri tamamen gizlenir
- [x] **Sahte ödüllü reklam (`src/core/ads.js`) ve test ödemesi (`src/core/purchases.js`)** — yalnızca geliştirme modunda çalışır, yayın derlemesinde bedava ödül vermez. 4 reklam yeri (devam et, 2x kristal, kozmetik ilerlemesi, mağaza +60 kristal), yaşa göre günlük limit (5 / 12), güvenli geniş katta devam + 2 sn ekran duraklatma, tek seferlik ve kapanma korumalı sonuç kaydı
- [x] **44 birim test (`node --test`)** ve `390×844` mobil ekran doğrulaması

---

## 📊 v1.0 — İş tarafı (kalan adımlar)

- [ ] Gerçek ödüllü reklam SDK entegrasyonu (`src/core/ads.js` içine AdMob / `@capacitor-community/admob`)
- [ ] Gerçek uygulama içi satın alma entegrasyonu (`src/core/purchases.js` içine Google Play Billing / Apple StoreKit)
- [ ] Analitik (hangi katta ölünüyor, funnel nerede kırılıyor)
- [ ] Kaza raporlama
- [ ] Bulut skor tablosu (Game Center / Google Play Games)
