# Buz Kule — Godot sürümü

Oyunun tamamı Godot 4.8 (GDScript, GL Compatibility) ile çalışır. Web sürümünden
(`../src`) taşındı, ama artık kendi kuralları var: aynı tarihte iki sürümün Günün Kulesi farklıdır.

## Web sürümünde olmayan kurallar

**Fener gücü:** 5. kattan sonra fener söner; doluyken 5,5 saniyede, en yükseklerde 3,5 saniyede.
Işığı kristaller, kuledeki fenerler ve meşaleler verir. Işık azaldıkça görüş daralır, karanlık en
çok 2,4 kat hızlanır.

**Biyomlar:** 50 katta bir kural değişir, 300. katta baştan başlar.

| Kat | Biyom | Kural |
| --- | --- | --- |
| 0 | Gece Kulesi | Özel kural yok |
| 50 | Sarmaşık Ormanı | Yaylı katlar sıklaşır |
| 100 | Donmuş Kule | Katlar kaygan |
| 150 | Kor Ocağı | Kızgın katlar basınca çöker |
| 200 | Kristal Mağara | Fener çabuk söner, her yeni kat ışık verir |
| 250 | Şafak | Fener sönmez, karanlık hızlı |

**Işık patlatma:** Yerdeyken aşağı, havadayken iki kez aşağı basınca ışığın yarısı harcanır; oyuncu
yaklaşık dört kat fırlar, karanlık kısa süre durur.

**Avcı:** 20. kattan sonra fener iyice azalınca karanlıktan çıkar. Yakalarsa birkaç kat düşürür ve
combo'yu bitirir; ışık yarıya ulaşınca yanar ve 3 kristal bırakır.

**Meşaleler:** 9. kattan başlayarak 8 katta bir. Üst üste üçü yakılınca fener dolar ve birkaç
saniye sönmez.

**Kaçış:** Her 50 katın son 6 katında karanlık hızlanır. Kurtulana 10 kristal verilir.

**Kartlar:** Klasik modda, öğretici bittikten sonra her tırmanış üç karttan biri seçilerek başlar.
Her kart bir şey verir, bir şey alır. Günün Kulesi'nde kart yoktur.

Sayılar `scripts/game/config.gd`, kartlar `scripts/game/cards.gd` içinde.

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
