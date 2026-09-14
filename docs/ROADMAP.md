# Yol Haritası

Durum: `v0.3.0` — çevrimdışı çalışıyor, Capacitor kurulu, mağazaya teknik olarak hazır.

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
- [ ] Gizlilik politikası sayfası (mağaza zorunluluğu)
- [ ] Play Console hesabı ($25 tek seferlik)
- [ ] Mağaza görselleri: ekran görüntüleri, özellik grafiği, açıklama metni
- [ ] `CHANGELOG.md`

> **App Store Kural 4.2 notu:** Uygulamanın "yeniden paketlenmiş web sitesi"
> sayılmaması için her şeyin gömülü ve çevrimdışı çalışıyor olması şart.
> Artık öyle: uzak URL yok, fontlar yerelde, service worker var. Haptik,
> wake lock ve duraklatma davranışı da bu ayrımın kanıtı.

---

## 📋 v0.4.0 — Oyun derinliği

- [ ] **Karakter seçimi** — orijinalin en sevilen yanı. Her karaktere hafif
      farklı fizik (biri daha hızlı, biri daha iyi zıplıyor) verilirse
      tekrar oynanabilirlik artar.
- [ ] **Başarımlar** — "50 kat combo", "duvardan 100 sekme", "tema değiştir"
- [ ] **Günlük seri (streak)** — geri dönüş sebebi
- [ ] **Özel kat tipleri** — kırılgan, hareketli, zıplatan (denge testi gerekir,
      orijinalin saflığını bozma riski var)
- [ ] **Skor kartı paylaşımı** — canvas'tan PNG üretip paylaş. Viral döngünün
      kendisi bu; reels/story'ye atılabilir bir görsel olmadan organik büyüme olmaz.
- [ ] **Tutorial** — ilk oyunda momentum mekaniğini öğreten yönlendirme.
      Şu an oyuncu "hızlanınca yükseğe zıplıyorum" bağlantısını kendi kurmak zorunda.

---

## 🧪 Teknik borç

- [ ] **Test yok.** En azından `player.js` ve `combo.js` için birim test.
      Fizik saf fonksiyonlara yakın, test edilebilir.
- [ ] **TypeScript yok.** Proje büyüdükçe `world.js` ↔ `renderer.js` arasındaki
      örtük sözleşme kırılganlaşacak.
- [ ] ESLint + Prettier yapılandırması (`package.json`'da script var, config yok)
- [ ] CI (GitHub Actions: lint + build)
- [ ] `input.js` içindeki gamepad yön mantığı klavye ile çakışabiliyor —
      girdi kaynaklarını ayrı tutup birleştirmek gerekiyor

---

## 📊 v1.0 — İş tarafı

- [ ] Analitik (hangi katta ölünüyor, funnel nerede kırılıyor)
- [ ] Kaza raporlama
- [ ] Reklam entegrasyonu — ödüllü video ("düştüğün yerden devam et")
      banner'dan çok daha iyi eCPM veriyor ve oyun akışını bozmuyor
- [ ] Reklamsız sürüm için tek seferlik satın alma
- [ ] Bulut skor tablosu (Game Center / Google Play Games)
