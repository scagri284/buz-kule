# Buz Kule — Godot 4 Taşıma İskeleti

Bu klasör, mevcut JavaScript (`v0.5.0`) oyununu **Godot 4 (GDScript)** ortamına taşırken temiz bir başlangıç noktası olarak hazırlanmıştır.

## Nasıl Açılır?
1. Godot 4.3+ editörünü aç.
2. **Import** (İçe Aktar) → `godot/project.godot` dosyasını seç.
3. `F5` ile başlangıç sahnesini çalıştırabilirsin.

## JS → Godot 4 Eşleme Tablosu

| JS Dosyası (`src/`) | Godot 4 Karşılığı (`godot/`) | Durum |
|---|---|---|
| `src/game/config.js` + `characters.js` | `autoload/config.gd` | Hazır |
| `src/game/economy.js` | `autoload/economy.gd` | Hazır |
| `src/core/storage.js` | `autoload/save_manager.gd` | Hazır |
| `src/game/player.js` | `scripts/player.gd` | Çekirdek fizik hazır |
| `src/game/tower.js` + `combo.js` + `world.js` | `scenes/Tower.tscn`, `scripts/world.gd` | Sıradaki adım |
| `src/render/hud.js` + `src/ui/screens.js` | `CanvasLayer` + `Control` sahneleri | Sıradaki adım |
| `src/core/ads.js` + `purchases.js` | AdMob / Play Billing eklentisi | Mağaza aşaması |
