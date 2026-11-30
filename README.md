# Visor Quest — Even G2 plugin

A game-style HUD for Even Realities G2 glasses. FPS and RPG modes with crosshairs, health/armor bars, ammo, classes, powers and cooldowns on the glasses; a settings screen with a live preview on the phone.

## Run

```bash
npm install
npm run dev                                      # http://localhost:5173 — browser preview mode
npx evenhub-simulator http://localhost:5173      # glasses view in the simulator
npx evenhub qr --url http://<your-lan-ip>:5173   # local test on real glasses (QR)
npm run pack                                     # dist/ → visorquest.ehpk
```

Hosted test build (GitHub Pages, `gh-pages` branch): https://maodun6383.github.io/visor-quest/

## Controls

| | FPS | RPG |
|---|---|---|
| Tap | Fire | Cast (per input mapping) |
| Swipe up | Next crosshair | Switch active power |
| Swipe down | Reload | Switch active power |
| Long press | FPS ↔ RPG | FPS ↔ RPG |
| Double tap | Exit dialog | Exit dialog |

RPG input mappings: glasses = power 1 / ring = power 2 (default), active power, right/left temple, random.

## Content

- **FPS styles:** A · Tactical, B · Retro, C · Arena
- **RPG styles:** D · Classic, E · Action, F · Retro
- **Crosshairs:** 8 styles, 3 sizes
- **Classes:** Mage, Paladin, Warrior, Necromancer, Cleric, Ranger — 5 powers each, pick 2
- **Gauges:** glasses battery, phone battery, time left in day, or a fixed 100%

## Files

- `src/data.ts` — styles, classes, powers, cooldowns
- `src/draw.ts` — crosshairs and power effects (288×144 image area)
- `src/layouts.ts` — HUD layouts A–F
- `src/engine.ts` — ammo, reload, cooldowns, XP/level, input
- `src/display.ts` — glasses containers and phone preview
- `src/sources.ts` — glasses battery (SDK), phone battery (Battery Status API), compass
- `src/ui.ts` — phone settings screen
