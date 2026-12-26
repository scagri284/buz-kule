# Üçüncü taraf içerik

## pixelfx: efekt resimleri

Aşağıdaki resimler pixelfx 0.3.1 ile üretildi (https://github.com/patch-gg/pixelfx, commit 5294518).
Hepsi oyuna göre kırpıldı ve değiştirildi.

| Dosya (`assets/textures/`) | Kaynak | Değişiklik |
| --- | --- | --- |
| `frost_nova.png` | `ice/frost-nova` | küçültüldü, ışığı azaltıldı |
| `floor_shatter.png` | pixelfx'in parçacık koduyla bu oyun için çizildi | kat biçiminde parçalar, boşluğa düşer |
| `landing_dust.png` | `impacts/heavy-landing` | renkleri soğuk griye çevrildi, kısaltıldı |
| `confetti.png` | `ui/confetti` | genişletildi, patlangaçlar ve zemin kaldırıldı |

pixelfx'in parçacık kodu (`src/core/sim.js`), Hugo Duprez'in Sprite Fusion efektlerinden uyarlanmıştır
(https://www.spritefusion.com/pixel-art-vfx), Copyright (c) 2026 Hugo Duprez, MIT License.

pixelfx lisansı:

```
MIT License

Copyright (c) 2026 Patch
Copyright (c) 2026 Hugo Duprez

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
