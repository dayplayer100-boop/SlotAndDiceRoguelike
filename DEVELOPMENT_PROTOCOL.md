# Reel Rogue — Development Protocol

Project: **Reel Rogue** (repo/folder name `SlotAndDiceRoguelike`)
Genre: portrait mobile roguelike — dice + combat slot reels + dagger combos + booster packs + prestige.
Stack: React 19, Vite 8, Tailwind CSS 4, TypeScript 5.9 (strict), Vitest 5, Capacitor 9 (Android).
App id: `app.reelrogue.game` · Date: 2026-12-14

## 1. Status

| Item | Status |
|---|---|
| Game (web build) | ✅ `npm run build` clean (tsc strict + vite) |
| Unit tests | ✅ 16/16 passing (`npm test`) |
| Browser smoke test | ✅ Playwright (Pixel 7 viewport): menu → combat → fire → end turn → reward → booster pack → reel pick, 0 console errors |
| Capacitor Android project | ✅ `android/` generated with `cap add android` (compileSdk/targetSdk 37, minSdk 26, JDK 21, Gradle 9.8.2), portrait locked |
| Local APK build | ❌ not possible in the build container: no Android SDK, `dl.google.com` blocked by network policy |
| GitHub Actions APK workflow | ✅ `.github/workflows/build-apk.yml` (runs on every push + manual dispatch) |
| GitHub repository | see changelog — creation via API was refused by the GitHub integration (HTTP 403) |

## 2. Architecture

```
src/
  game/types.ts     all state types (GameState → Meta + Run → Combat)
  game/data.ts      content: symbols, dice faces, relics, archetypes, enemies (3 acts), draft pools
  game/engine.ts    pure, deterministic reducer `reduce(state, action)`; seeded RNG (mulberry32) stored in state;
                    payline resolution, combat, enemy AI, shop, booster packs, prestige, save/load
  components/       Combat (reels, dice, intents), Screens (menu, shop, pack, reward, boss, summary, help), common
  App.tsx           useReducer + localStorage autosave, FX layer (popups, screen-shake, hurt flash, vibration)
tests/engine.test.ts  formulas, chains, actions, full auto-played run, meta unlocks, save round-trip
android/            Capacitor native project
```

Design decisions:
- All game rules live in the pure reducer → testable, deterministic, invalid actions return the unchanged state.
- Whole `GameState` is saved to `localStorage` (`reelrogue.save.v1`) after every action → app can be killed at any time and resumes mid-combat.
- Animations are driven by counters in state (`rollKey`, `spinKey`) and an event queue (`events`) consumed by the UI.

## 3. Turn structure

1. Start of turn: block resets (Barricade keeps 50%), player poison ticks, charges refill: 1 Lock, 1 Nudge, 1 Respin (+relics).
2. All dice roll, all reels spin (3–5 reels, one payline).
3. Player actions (any order):
   - **Use die** directly (attack, block, gold, poison, heal, +respin, +nudge, +lock).
   - **Slot die** into a reel → forces a symbol (⚔️→🗡️, 🛡️/❤️→🛡️, 🪙→🪙, 🧪→🧪, ✴️→✴️).
   - **Lock** a reel (kept on respin), **Nudge** a reel ±1 step, **Respin** unlocked reels.
   - **FIRE** resolves the payline once per turn (Critical Burst → bonus spin + fire again, max 2 per turn).
4. End Turn (auto-fires if not fired) → enemy poison ticks → enemy block resets → enemy executes its shown intent.

Enemy intents (always visible): ⚔️ attack (×hits), 🛡️ block, ⚔️🛡️ attack+block, 💫 Weak (player dmg ×0.75),
🧷 Jam (adds ▫️ blanks to your reels for this combat), ☠️ poison, ⚡ charge (next attack ×2), 💚 heal.

## 4. Slot & Dagger combo formulas

Chains = adjacent equal symbols on the payline. ✴️ Multiplier is wild: joins the chain on its left (leading ones join the right),
adds `+0.5` (Wild Heart: `+1.0`) to the multiplier. ▫️ Blank breaks chains.

`comboMult(n)`: 1 → 1.0, 2 → 1.25, 3 → 1.75, 4 → 2.25, 5 → 3.0

| Chain | Formula |
|---|---|
| 🛡️ Shield ×n | block = round(3 × n × (comboMult(n) + wild bonus)) (Iron Rivet: base 4) |
| 🪙 Coin ×n | gold = round(2 × n × (comboMult + wild)) × 1.5 with Lucky Coin |
| 🧪 Poison ×n | poison = round(2 × n × (comboMult + wild)) (Toxic Gland: base 3); poison deals its stacks each enemy turn, then −1 |
| ✴️ only ×n | Wild Jackpot: gold = round(3 × n × (comboMult + 0.5n)) |
| 🗡️ single | 1 hit of 3 (Whetstone 4), Edge +1 (kept) |
| 🗡️ Dagger Barrage (n ≥ 2) | Edge += daggers; hits = n + ⌊Edge/2⌋; dmg/hit = ⌈base × (1 + 0.25(n−1) + wild)⌉; 50 % of each hit ignores block (Serrated Edge 100 %); Edge → 0 |
| any n ≥ 3 | **Critical Burst**: bonus spin + fire again (max 2/turn), screen-shake, Jackpot Bell heals 4 |

Examples: 🗡️🗡️🗡️ with 1 Edge → Edge 4 → 5 hits × 5 = 25 dmg (half piercing). 🛡️🛡️🛡️ → 16 block.
Weak multiplies every player hit by 0.75.

## 5. Dice, relics & synergies

Dice faces: ⚔️ atk N, 🛡️ blk N, 🪙 gold N, 🧪 poison N, ❤️ heal N, ✴️ wild (+1 respin / slot ✴️), ↕️ +1 nudge, 🔒 +1 lock.

Relics (16): Whetstone, Iron Rivet, Lucky Coin, Toxic Gland, Spare Gear (+1 nudge), Clamp (+1 lock), Loaded Die (+1 direct atk),
Second Wind (+1 respin), Barricade (keep 50 % block), Serrated Edge (barrage 100 % pierce), Jackpot Bell (crit heals 4),
Midas Edge (gold per Edge consumed), Sharp Mind (start with 2 Edge), Venom Edge (each barrage hit +1 poison),
Wild Heart (✴️ +1.0), Extra Reel (adds a reel, max 5).

Key synergies:
- **Dagger engine**: Sharp Mind + Whetstone + Serrated Edge + Venom Edge, slot ⚔️ faces into reels to complete 🗡️ chains, lock 🗡️ reels and respin the rest.
- **Midas assassin**: single daggers build Edge over turns, one big barrage cashes it in for damage + gold.
- **Wild jackpot**: ✴️ symbols from Silver/Gold packs + Wild Heart + Extra Reel → 4–5 chains → double Critical Bursts.
- **Alchemist**: poison chains + Toxic Gland; Shield chains + Barricade for the long fight.
- **High Roller**: coin chains + Lucky Coin finance relic boosters and die upgrades.

## 6. Economy & booster packs

- After every win: gold (normal 12 + 2·floor + 0–5, elite 30 + 2·floor, boss 60) + free pack (normal: dice or reel pack, elite/boss: relic pack).
- Shop after every fight (prices × (1 + 0.03·floor), ×1.2 from Ascension 3):
  Dice Booster 35, Reel Booster 30, Relic Booster 75, Upgrade Die 45 (all faces +1, blanks → ⚔️3), Remove Symbol 35, Heal 30 % 25, Extra Die 90 (max 4 dice).
- Booster packs draft 1 of 3; pool tier (Bronze/Silver/Gold) is a prestige unlock. Silver adds ✴️ symbols, 6–7 value faces, uncommon relics; Gold adds 8–9 faces, double-symbol cards, rare relics.

## 7. Run structure, permadeath, prestige

- 15 floors in 3 acts. Floor 4/9/14 elite, 5/10/15 boss. Enemy HP × (1 + 0.06·(position−1)) (not bosses).
- HP 0 → Game Over summary (hero, ascension, floor, highest chain, highest hit, crits, damage, kills, gold, turns, score) → run deleted.
- Score = 10·floor + 4·kills + 6·highest chain + 30·bosses + gold/10.
- Shards = ⌊score/12 × (1 + 0.15·Ascension) × (death 1, prestige 1.5, final victory 2)⌋.
- After a boss: **Prestige** (bank shards ×1.5, unlock next Ascension if played at max) or continue.
- Shard shop: heroes (Assassin 12, High Roller 25, Alchemist 40), booster pool Silver 20 / Gold 45, Vitality +5 max HP (5 levels).
- Ascension (0–10): enemy HP +12 %/level, +1 enemy damage per 2 levels, A3 pricier shop, A4 extra blank on each reel, A5 −6 max HP.

## 8. Build instructions

```sh
npm ci
npm test            # unit tests
npm run build       # type-check + production web build → dist/
npx cap sync android
cd android && ./gradlew assembleDebug    # → android/app/build/outputs/apk/debug/app-debug.apk
```
Requirements: Node ≥ 24 (Capacitor 9 CLI), JDK 21, Android SDK (platform 37). Android Studio: `npx cap open android`.

CI: `.github/workflows/build-apk.yml` runs tests, builds the web app, syncs Capacitor, assembles the debug APK,
uploads it as artifact `ReelRogue-debug-apk` and publishes a pre-release `apk-build-<run>` with the APK attached.

## 9. Changelog of executed steps

1. Scaffolded Vite + React + TypeScript + Tailwind 4 + Capacitor 9 project.
2. Implemented pure game engine (types, content data, reducer, seeded RNG, save/load).
3. Wrote 16 Vitest tests incl. a full auto-played run → all pass.
4. Built mobile UI: menu/prestige shop, combat (animated reels, tumbling dice, intents, lock/nudge/slot), shop, booster draft, reward, boss prestige choice, game-over summary, help; FX: popups, screen-shake, hurt flash, vibration.
5. Balance pass with 240 bot-simulated runs (bot without slot/nudge/lock tactics); boss HP lowered (85/150/240).
6. Playwright smoke test on Pixel 7 viewport: no console errors.
7. `cap add android` (needs Node 24, run via `npx -p node@24`), portrait orientation locked in AndroidManifest.
8. Local APK build skipped: Android SDK not installable (network policy blocks dl.google.com).
9. Added GitHub Actions workflow `build-apk.yml`.
10. Local git repository initialised, initial commit on `main`.
11. GitHub repo creation via API refused (HTTP 403, integration lacks repo-creation permission) → repository has to be created by the owner, then pushed.
12. Google Drive: folder `SlotAndDiceRoguelike_APK` with source zip, protocol and key build files.
