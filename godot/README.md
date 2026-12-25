# Buz Kule — Godot sürümü

Oyunun tamamı Godot 4.8 (GDScript, GL Compatibility) ile çalışır. Kurallar, web
sürümüyle (`../src`) aynıdır: aynı tarihte aynı Günün Kulesi, aynı girdilerle aynı sonuç.

## Çalıştırma

1. Godot 4.8'i aç, **Import** ile bu klasördeki `project.godot` dosyasını seç.
2. **F5** ile oyunu başlat.

## Testler

İlk seferde projeyi editörde bir kez aç (dosyalar içe aktarılsın), sonra:

```
godot --headless --path godot -s tests/run.gd
```

## Yapı

| Yer | İçerik |
| --- | --- |
| `scripts/main.gd` | Ekran akışı, sabit 60 Hz döngü, çizim sırası, girdi |
| `scripts/game/` | Oyun kuralları: fizik, kule, combo, ekonomi, görevler |
| `scripts/render/` | Çizim. `cv.gd` yol/gradyan/yazı araç kutusu, gerisi onu kullanır |
| `scripts/ui/screens.gd` | Menü, mağaza, ayarlar ve diğer ekranlar |
| `scripts/core/` | Kayıt, ses üretimi, girdi, reklam, satın alma, paylaşım kartı |
| `tests/` | Oyun kuralları testleri |

Kayıt `user://save.json` dosyasındadır; web sürümünün kaydı buraya taşınmaz.

## Çizim hızı

Değişmeyen parçalar (kat gövdesi, düğme, kart) `Cv.cached(anahtar, x, y, çizim)` ile bir kez
kaydedilir, sonraki karelerde yalnızca yeri değişir. Görünüşü etkileyen her değer anahtarda olmalı.

## Henüz bağlı olmayanlar

- **Reklam ve ödeme:** hata ayıklama derlemesinde test penceresi açılır, yayın
  derlemesinde ödül vermeden "bağlı değil" der. Gerçek servisler `ads.gd` ve
  `purchases.gd` dosyalarına bağlanır.
- **Paylaşım:** Android 10 ve üstünde paylaş menüsü açılacak şekilde yazıldı, gerçek telefonda
  henüz denenmedi. Menü açılamazsa ve bilgisayarda kart Resimler klasörüne kaydedilir. iOS bağlı değil.
- **Dışa aktarma:** Android/iOS ayarları yapılmadı.
