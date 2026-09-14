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
| **Bölgeler** | 100 katta bir tema değişir: Buz → Alaca → Kızıl → Kavuk → Boşluk. |

## Çalıştırma

ES modülleri kullanıldığı için `file://` ile açılmaz, bir sunucu gerekir.

```bash
# Node varsa
npm install
npm run dev            # http://localhost:5173

# Node yoksa (Python 3 yeterli)
python -m http.server 5173
```

## Yapı

```
src/
├── main.js              modülleri birbirine bağlar, döngüyü yönetir
├── core/
│   ├── loop.js          sabit zaman adımlı döngü + interpolasyon
│   ├── input.js         klavye / dokunmatik / gamepad → tek soyut durum
│   ├── audio.js         prosedürel WebAudio, sıfır ses dosyası
│   ├── storage.js       ayarlar, istatistik, skor tablosu
│   └── platform.js      titreşim, wake lock, görünürlük, güvenli alan
├── game/
│   ├── config.js        tüm ayarlanabilir sabitler
│   ├── player.js        fizik
│   ├── tower.js         kat üretimi ve geri dönüşümü
│   ├── combo.js         combo durum makinesi
│   ├── particles.js     havuzlanmış parçacıklar
│   └── world.js         oyun durumu, olay yayını
├── render/
│   ├── renderer.js      canvas ölçekleme, arka plan, katlar, oyuncu
│   └── hud.js           kat / skor / hız çubuğu / combo
└── ui/
    └── screens.js       menü, duraklat, ölüm, ayarlar, skorlar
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
