# Değişiklik Günlüğü (CHANGELOG)

Bu dosya Buz Kule sürümlerindeki önemli değişiklikleri özetler.

## [0.5.0] — 2026-12-25
### Eklenenler
- **Buz Kristali ekonomisi (`src/game/economy.js`):** Her kat 1 kristal, biten 10+/20+/30+/40+ combolar için 5/15/30/50 kristal (yalnızca en yüksek kademe), 7 günlük artan seri ödülleri (`50..150`) ve sayarak artan bakiye + kristal sesi.
- **Bloklarda toplanabilir coin ve altınlar:** 2. kattan itibaren blokların üstünde dönen coin (`+2`) ve altınlar (`+5`, her 15. katta garanti), toplama efekti, sesi ve HUD sayacı.
- **Kozmetik mağaza (`src/game/cosmetics.js`, `src/render/cosmetics.js`):** Güç satmadan yalnızca görünüm sunan 8 kozmetik (4 sıradan aksesuar, 3 nadir iz, 1 efsanevi kostüm) + tek seferlik Başlangıç Paketi (Altın Kaşif + 1500 kristal), harcama öncesi onay ve paylaşım kartı desteği.
- **Tarafsız yaş grubu koruması:** İlk açılışta doğum yılı sorulur ama kaydedilmez; 13 yaş altı ve bilinmeyen yaşta gerçek para ürünleri tamamen gizlenir.
- **Sahte ödüllü reklam (`src/core/ads.js`) ve ödeme (`src/core/purchases.js`):** Yalnızca geliştirme modunda çalışan 3 sn `TEST REKLAMI` ve `TEST ÖDEMESİ`, 4 reklam yeri, yaşa göre günlük reklam limitleri (5 / 12), güvenli geniş katta devam etme (2 sn ekran sabit kalma), tek seferlik & kapanma korumalı oyun kaydı ve `restorePurchases` iskeleti.
- **Kalite ve yayın altyapısı:** 45 birim test (`node --test`), ESLint 9 + Prettier yapılandırması, GitHub Actions CI (`test + lint + build`), GitHub Pages yayın akışı, gizlilik politikası (`docs/PRIVACY.md`, `public/privacy.html`) ve Godot 4 taşıma iskeleti (`godot/`).

### İyileştirmeler ve Düzeltmeler
- 6 kare zıplama toleransı (tek basış = tek zıplama).
- `Kor` karakterinin denge çarpanları güncellendi (`jump: 1.12`, `gndFriction: 1.02`).
- `player.js` içindeki `landPower` iniş hızı hatası düzeltildi (`vy` sıfırlanmadan önce saklanıyor).
- Üst HUD yerleşimi yenilendi: duraklat düğmesi, bölge adı ve combo yazısı artık çakışmıyor.
- "İlerlemeyi sıfırla" artık onay istiyor ve gerçek parayla alınan kalıcı hakları koruyor.
- Günlük seri gün kaçırılınca sıfırlanmıyor, yalnızca 1 basamak düşüyor (en az 1).

## [0.4.0]
- 5 fiziksel olarak farklı karakter (`Harun`, `Zeynep`, `Demir`, `Bulut`, `Kor`).
- 12 başarım ve yerel tarihe göre günlük seri.
- İlk oyuna gömülü 4 adımlı bağlama duyarlı öğretici.
- 1080×1920 paylaşılabilir skor kartı (Web Share / indirme / yeni sekme).
- Fizik ve oyun mantığı için ilk 20 birim test.

## [0.3.0]
- Gömülü `.woff2` fontlar (sıfır dış CDN), cache-first Service Worker ile tam çevrimdışı çalışma.
- Capacitor 8.5 Android entegrasyonu, maskable ikon, splash ve dikey mod kilidi.

## [0.2.0]
- Modüler ES yapısı, sabit 60Hz fizik döngüsü + interpolasyon.
- Prosedürel WebAudio ses efektleri ve yüksekliğe göre hızlanan bas müziği.
- Duraklatma, sekme görünürlük yönetimi, ayarlar, en iyi 10 skor tablosu, haptik, wake lock, gamepad ve 5 kule teması.
