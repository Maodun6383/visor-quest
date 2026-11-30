# Visor Quest — Even G2 plugin

FPS / RPG tarzı HUD. Gözlükte nişangah, barlar, cephane ve güç efektleri; telefonda ayar ekranı ve canlı önizleme.

## Çalıştırma

```bash
npm install
npm run dev                 # http://localhost:5173 — tarayıcıda önizleme modu
npx evenhub-simulator http://localhost:5173   # simülatörde gözlük görüntüsü
npx evenhub qr http://<bilgisayar-ip>:5173    # gerçek gözlükte yerel test (QR)
npm run pack                # dist/ → visorquest.ehpk
```

## Kontroller

| | FPS | RPG |
|---|---|---|
| Dokun | Ateş | Güç (eşlemeye göre) |
| Yukarı kaydır | Nişangah değiştir | Aktif gücü değiştir |
| Aşağı kaydır | Şarjör değiştir | Aktif gücü değiştir |
| Uzun bas | FPS ↔ RPG | FPS ↔ RPG |
| Çift dokun | Çıkış penceresi | Çıkış penceresi |

RPG eşlemeleri: gözlük = 1. güç / yüzük = 2. güç (varsayılan), aktif güç, sağ sap / sol sap, rastgele.

## Dosyalar

- `src/data.ts` — stiller, 6 sınıf, 30 güç, cooldown'lar
- `src/draw.ts` — 8 nişangah ve güç efektleri (288×144 görsel alan)
- `src/layouts.ts` — A–F HUD düzenleri
- `src/engine.ts` — cephane, şarjör, cooldown, XP/seviye, giriş
- `src/display.ts` — gözlük konteynerleri ve telefon önizlemesi
- `src/sources.ts` — gözlük pili (SDK), telefon pili (Battery API), pusula
- `src/ui.ts` — telefon ayar ekranı

Yayından önce `app.json` içindeki `package_id` değerini kendine göre değiştir.
