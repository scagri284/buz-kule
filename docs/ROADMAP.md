# Yol Haritası

Durum: `v0.2.0` — modüler yapı, ses, duraklatma, ayarlar, istatistik tamam.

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

## 🔜 v0.3.0 — Mağazaya hazırlık

Öncelik sırasıyla. Bunlar bitmeden yayına çıkılmaz.

- [ ] **Fontları gömme** — şu an Google Fonts CDN'den çekiliyor. Native WebView'de
      offline açılınca yazılar yedek fonta düşer. `.woff2` dosyalarını `public/fonts/`
      altına indirip `@font-face` ile yerelden servis et.
- [ ] **Service worker** — tam offline çalışma
- [ ] **Capacitor entegrasyonu** — `npx cap add android`, `npx cap add ios`
- [ ] **Splash ekranı ve uygulama ikonları** — her yoğunluk için PNG üretimi
- [ ] **Yatay mod kilidi** — dikey zorunlu
- [ ] Gizlilik politikası sayfası (mağaza zorunluluğu)
- [ ] `CHANGELOG.md`

> **App Store Kural 4.2 notu:** Uygulamanın "yeniden paketlenmiş web sitesi"
> sayılmaması için her şeyin gömülü ve offline çalışıyor olması şart. Uzak URL
> yüklenmemeli. Haptik, wake lock ve duraklatma davranışı bu ayrımın kanıtı —
> bunlar zaten v0.2.0'da eklendi.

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
