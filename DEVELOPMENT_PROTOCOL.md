# Reel Rogue — Entwicklungsprotokoll

Projekt: **Reel Rogue** (Repo/Ordner `SlotAndDiceRoguelike`) · App-ID `app.reelrogue.game` · Stand: 2026-12-14
Repository: https://github.com/dayplayer100-boop/SlotAndDiceRoguelike
Genre: Mobile-Roguelike im Querformat — Würfel + Kampf-Slotwalzen + Dolch-Kombos + Booster-Packs + Ringe + Endlosmodus + Prestige.
Stack: React 19, Vite 8, Tailwind CSS 4, TypeScript 5.9 (strict), Vitest 5, Capacitor 9 (Android). Sprache: komplett Deutsch.

## 1. Status

- Web-Build: ✅ `npm run build` sauber (tsc strict + vite).
- Unit-Tests: ✅ 36/36 (`npm test`): Formeln, Ketten, große Zahlen, Endlos-Skalierung, Ringe, kompletter Bot-Lauf, Speicherstand-Migration.
- Browser-Test: ✅ Playwright im Querformat 915×412 und 740×360: Menü, Kampf, Ring-Kaskade, Laden, Pack-Öffnung, Weggabelung, Pfad, Schmiede, Boss — 0 Konsolenfehler.
- Android-Projekt: ✅ `cap add android`, `sensorLandscape`, Immersive-Fullscreen, compile/targetSdk 37, minSdk 26, JDK 21.
- Lokaler APK-Build: ❌ im Container nicht möglich (kein Android SDK, `dl.google.com` per Netzwerkrichtlinie gesperrt) → APK kommt aus GitHub Actions.
- APK-Workflow: ✅ `.github/workflows/build-apk.yml` bei jedem Push → Artefakt `ReelRogue-debug-apk` + Pre-Release `apk-build-<Nr>`.

## 2. Architektur

```
src/game/types.ts    Zustandstypen (GameState → Meta + Run → Combat), Save-Version 3
src/game/data.ts     Inhalte: Symbole, Würfelseiten, Relikte, Helden, Gegner (3 Akte), Flüche, Draft-Pools
src/game/rings.ts    25 Ringe + Ring-Pipeline applyRings() (links → rechts)
src/game/engine.ts   reiner, deterministischer Reducer reduce(state, action); Seed-RNG (mulberry32) im State;
                     Gewinnlinie, Kampf, Gegner-KI, Karte, Laden, Schmiede, Packs, Endlos, Prestige, Speichern/Laden
src/game/format.ts   fmt() 12.5K / 3.4M / 1.2B / … / 1.0e36, safe() begrenzt auf 1e300 (kein NaN/Infinity)
src/game/sfx.ts      WebAudio-Chiptune-Sounds (stumm schaltbar)
src/art/             Pixel-Sprites als ASCII-Paletten-Raster → SVG (crispEdges), Ring-Umfärbung per Tint
src/components/      Combat (3-Spalten-Arena), Rings (Ringleiste), Screens (Menü, Laden, Packs, Karte, Schmiede, Boss, Bilanz, Hilfe)
src/App.tsx          useReducer + Autosave nach JEDER Aktion, FX-Ebene (Popups, Partikel, Screenshake, Treffer-Blitz, Vibration)
```

- Alle Regeln im reinen Reducer → testbar, deterministisch; ungültige Aktionen ändern nichts.
- Ganzer `GameState` in `localStorage` (`reelrogue.save.v1`) nach jeder Aktion; App kann jederzeit beendet werden. Inkompatible Save-Version behält Meta-Fortschritt, verwirft nur den Lauf.
- Animationen über Zähler (`rollKey`, `spinKey`) und Event-Queue mit `delay` (Ring-Kaskade).

## 3. Kunststil: Option B — 16-Bit-Pixel-Arcade

Gewählt, weil: (1) Sprites werden als Code-Raster erzeugt → gestochen scharf auf jeder Pixeldichte, ohne Bild-Assets und ohne Lizenzfragen; (2) Pixel-Look passt zum Spielautomaten-/Arcade-Thema und zu „stepped“ Animationen (Walzen-Stopp, Würfel-Rollen), die sich knackig anfühlen; (3) im Querformat mit kleinen Elementen bleibt Pixel-Art besser lesbar als detailreiche Cartoon-Zeichnungen; (4) Farbvarianten (z. B. Ringe nach Seltenheit, Pest-Gegner) kosten nur eine Paletten-Umfärbung.
Juice: Popups („KRIT!“, „KOMBO x3!“, „×4!“), Screenshake, Partikel, Folien-Pack mit Aufreiß-Animation, CRT-Scanlines, Chiptune-Sounds.

## 4. Layout (erzwungenes Querformat)

`android:screenOrientation="sensorLandscape"`. Arena: **links** Held + Würfelschale, **Mitte** Ringleiste + Slotautomat (Walzenhöhe dynamisch aus Bildschirmhöhe) + Stups/Halten/Nachdrehen/LOS!, **rechts** Gegner + Absicht + LP. Im Browser-Hochformat erscheint „GERÄT DREHEN“.

## 5. Schadensformeln

Ketten = gleiche Nachbarsymbole auf der Gewinnlinie; Joker verbinden, Nieten unterbrechen. `comboMult(n)`: 1 → 1, 2 → 1.25, 3 → 1.75, 4 → 2.25, 5 → 3.
**Additiv** (zuerst): Grundwert × Symbolstufe × n × (comboMult + Joker-Bonus) + Kraft pro Dolchtreffer + Blutung pro Treffer.
**Multiplikativ** (danach): MULTI = Zug-Multi (×MULTI-Würfel) × Dauer-Multi (Aufsteigender Stern) × Spielerkrone × Goldene Kanone × Schwäche (0.75) × Juwel-Ketten × Glücks-7-Jackpot.
**Ringe** (zuletzt): Pipeline von links nach rechts auf den Schadenspool der Auslösung; Faktor skaliert jeden Treffer.
- Dolchhagel (n ≥ 2): Schärfe += n; Treffer = n + ⌊Schärfe/2⌋; 50% durchdringend (Sägeklinge 100%).
- Juwel: ×(1 + 0.25 · Juwelen · comboMult). Schädel: 4% (Henker 7%) der max. LP pro Symbol × MULTI. Flamme: echter Schaden. Glücks-7: 3/4/5 in Reihe = ×3/×5/×7.
- n ≥ 3: Kritischer Ausbruch → Bonus-Auslösung (max. 2/Zug, Echokammer +2).
- Treffer werden aggregiert `{dmg, pierce, count}` → `applyHit` O(1), auch bei Milliarden-Schaden.

## 6. Ringe & Talismane

4 Ringplätze (Ladenkauf bis 6). Auslösung strikt links → rechts, Reihenfolge jederzeit zwischen Zügen per ◀ ▶ änderbar; Verkauf für halben Preis. Quellen: Ring-Booster im Laden, Ring-Sockel (2 Ringe direkt kaufbar), Packs. Volle Leiste → Ersetzen-Dialog (alter Ring wird verkauft).
Beispiel-Kaskade: Kupferreif +3/Treffer → Alpha ×4 → Echo (wiederholt ×4) → Goldener Schnitt ×1.618³. Jeder Ring zeigt sein Popup (`+12`, `×4!`, `ECHO ×4!`) mit 200 ms Versatz, steigender Tonhöhe und Screenshake.
Wachsende Ringe (Tüftler, Sammler, Unendlichkeit) speichern ihren Zuwachs im Run (`grow`).

## 7. Karte, Endlosmodus, Prestige

- Pro Akt 5 Ebenen; nach jedem Kampf Weggabelung: Schwarzmarkt / Rast & Schmiede / Weiterziehen; danach Kampf oder Elite (garantierter mythischer Booster). Jede 5. Ebene Boss (Relikt-Booster).
- Nach dem Akt-3-Boss (Ebene 15): **Auszahlen & Prestige** (Splitter ×2) oder **Endlosmodus**.
- Endlos: Schleife = Akt − 2; Gegner-LP ×2.2^Schleife, Schaden ×1.35^Schleife, Block ×1.7^Schleife; jede Schleife +1 zufälliger Fluch (stapelbar).
- Punkte = 10·Ebene + 4·Kills + 6·längste Kette + 30·Bosse + Gold/10 (+15 pro Endlos-Ebene). Splitter = ⌊Punkte/12 × (1 + 0.15·Aufstieg) × (Tod 1 / Prestige 1.5 / Auszahlung 2)⌋.
- Splitter-Laden: Helden, Booster-Pool Silber 20 / Gold 45, Vitalität (+5 LP, 5 Stufen). Aufstieg 0–10.
- Laden-Preise × (1 + 0.03·Ebene, max. Ebene 60); Ringplatz-Preis +60% pro weiterem Platz.

## 8. Inhalte (aus dem Code generiert)

### Symbole (13)

- **Dolch** — Treffer 3 (+Kraft). Baut Schärfe auf. 2+ in Reihe: Dolchhagel — Mehrfachtreffer, 50% durchdringend.
- **Schild** — +3 Block pro Symbol. Ketten multiplizieren.
- **Münze** — +2 Gold pro Symbol. Ketten multiplizieren.
- **Gift** — 2 Gift pro Symbol. Wirkt in jedem Gegnerzug.
- **Joker** — Joker: verbindet Nachbarketten, +0.5 Kombo-Multiplikator.
- **Niete** — Totes Symbol. Unterbricht Ketten.
- **Blut** — 2 Blutung: jeder Dolchtreffer macht +Blutung. Sinkt um 1/Zug.
- **Flamme** — 3 echter Schaden pro Symbol (ignoriert Block), ×MULTI.
- **Herz** — Heilt 2 pro Symbol. Ketten multiplizieren.
- **Juwel** — ECHTER MULTIPLIKATOR: ×(1 + 0.25 pro Juwel × Kombo) auf allen Schaden dieser Auslösung. +1 Gold.
- **Schädel** — Hinrichtung: 4% der MAX-LP des Gegners pro Symbol, ×MULTI. Skaliert im Endlosmodus.
- **Klee** — +1 Nachdreh und +1 Stups pro Symbol. Treibstoff für Dreh-Engines.
- **Glücks-7** — 3 in Reihe: JACKPOT ×3 MULTI (4: ×5, 5: ×7). Sonst je 7 Gold.

### Würfelseiten (19)

- **ANG** — N Schaden (×MULTI). Walze: Dolch.
- **BLK** — +N Block. Walze: Schild.
- **GOLD** — +N Gold. Walze: Münze.
- **GIFT** — N Gift. Walze: Gift.
- **JOKER** — +1 Nachdreh. Walze: Joker.
- **STUPS** — +1 Stups-Ladung.
- **HALT** — +1 Halte-Ladung.
- **HEIL** — Heilt N. Walze: Herz.
- **—** — Nichts.
- **xMULTI** — Diesen Zug aller Schaden ×(1+N%). Stapelt multiplikativ.
- **KRAFT** — +N Kraft in diesem Kampf: fester Bonus auf jeden Dolchtreffer.
- **BLUT** — N Blutung. Walze: Blut.
- **FEUER** — N echter Schaden (×MULTI). Walze: Flamme.
- **JUWEL** — +N Gold. Walze: Juwel (echter Multiplikator).
- **EXEK** — N% der max. LP des Gegners. Walze: Schädel.
- **GLÜCK** — +1 Nachdreh, +1 Stups. Walze: Klee.
- **777** — +7 Gold. Walze: Glücks-7.
- **INFUS** — Nutzen: entfernt dauerhaft eine Niete von einer Walze. Walze: erzwingt Juwel UND fügt es der Walze dauerhaft hinzu.
- **NEUWURF** — Wirft alle anderen ungenutzten Würfel neu.

### Relikte (34)

- **Gewöhnlich:** Wetzstein (Dolch-Grundschaden +1.); Eisenniete (Schild-Grundwert +1.); Glücksmünze (Münzketten geben +50% Gold.); Giftdrüse (Gift-Grundwert +1.); Ersatzzahnrad (+1 Stups pro Zug.); Klemme (+1 Halten pro Zug.); Gezinkter Würfel (Angriffsseiten machen +2, wenn direkt genutzt.); Egelglas (Herzsymbole heilen doppelt.); Zunder (Flammen-Grundwert +2.); Lanzette (Blutungs-Grundwert +1.)
- **Selten:** Zweiter Atem (+1 Nachdreh pro Zug.); Barrikade (Behält 50% des Blocks zwischen Zügen.); Sägeklinge (Dolchhagel ignoriert Block vollständig.); Jackpot-Glocke (Kritische Ausbrüche heilen 4 LP.); Midas-Schneide (+1 Gold pro verbrauchter Schärfe.); Scharfer Geist (Jeder Kampf beginnt mit 3 Schärfe.); Sparschwein (Nach jedem Kampf 10% Zinsen auf Gold (max. 25).); Blutsturz (Blutung sinkt nicht mehr.); Giftklinge (Jeder Dolchhagel-Treffer gibt 1 Gift.)
- **Episch:** Wildes Herz (Joker geben +1.0 Kombo-Multiplikator statt +0.5.); Extra-Walze (Fügt eine Walze hinzu (max. 5).); Goldene Kanone (Aller Schaden ×(1 + ungenutztes Gold / 100).); Echokammer (Bis zu 2 zusätzliche Bonusdrehs pro Zug durch Kritische Ausbrüche.); Katalysator (Gift wirkt doppelt.); Infusor (Jeder eingesetzte Würfel fügt sein Symbol dauerhaft der Walze hinzu.); Klee-Motor (3+ Klee-Kette: +3 Nachdrehs und +1 Bonus-Auslösung diesen Zug.); Henker (Schädel-Grundwert 7% statt 4%.); Spiegelschild (Block von den Walzen wird mit MULTI multipliziert.)
- **Mythisch:** Manipulierter Automat (Glücks-7-Jackpot schon ab 2 in Reihe (×2).); Unendliche Schneide (Schärfe wird nie zurückgesetzt.); Spielerkrone (Aller Schaden ×2.); Phiole der Weisen (Gift und Blutung von den Walzen sind ×MULTI.); Aufsteigender Stern (Jeder Kritische Ausbruch gibt dauerhaft ×1.05 MULTI für diesen Lauf.); Schwarzes Loch (Nieten werden zu Jokern.)

### Ringe (25)

- **Gewöhnlich (40 G):** Kupferreif (+3 Schaden pro Treffer.); Eisenschlinge (+10 fester Schaden.); Jadering (×1.5 Schaden, wenn eine 2er-Kette (oder länger) fällt.); Kupferspule (×1.2 Schaden. Immer.); Bollwerkring (+50% deines aktuellen Blocks als fester Schaden.); Stachelring (+1 Schaden pro Treffer je 3 Blutung am Gegner.)
- **Selten (70 G):** Ring des Alphas (×4 Schaden bei der ersten Auslösung jedes Kampfes.); Siegel des letzten Gefechts (×5 Schaden unter 25% LP; sonst ×2 beim letzten Dreh (keine Nachdrehs mehr).); Zwillingszahn-Ring (×2 Schaden für jedes benachbarte Dolchpaar auf der Gewinnlinie (stapelt multiplikativ).); Minimalistenreif (×3 Schaden, wenn deine Walzen höchstens 3 verschiedene Symbole enthalten (Nieten zählen nicht).); Glückssieben-Reif (×7 Schaden, wenn die Augen deiner Würfel genau 7 oder 21 ergeben.); Midasring (+×0.25 Multiplikator je 25 ungenutztes Gold.); Glaskanonen-Reif (×3 Schaden. 15% Chance, nach jedem gewonnenen Kampf zu zerbrechen.)
- **Episch (115 G):** Echoring (Löst den Ring direkt links davon erneut aus.); Tüftlerring (Wächst dauerhaft um +×0.1 bei jedem Stups einer Walze.); Sammlerring (Wächst dauerhaft um +×0.15 für jedes geöffnete Booster-Pack.); Blutpakt (×2.5 Schaden, aber du verlierst 2 LP pro Auslösung.); Giftsiegel (+1 Schaden pro Treffer je 2 Gift am Gegner.); Kritkrone (×2 Schaden für jede 3er-Kette (oder länger) dieser Auslösung (stapelt).); Paarring (×1.5 für jede 2er-Kette (oder länger) dieser Auslösung (stapelt).)
- **Mythisch (185 G):** Unendlichkeitsschleife (Wächst dauerhaft um +×0.25 bei jedem Kritischen Ausbruch.); Ouroboros (×(Anzahl angelegter Ringe).); Singularität (Wendet den bisherigen Ring-Multiplikator ein zweites Mal an (quadriert ihn).); Goldener Schnitt (×1.618 für jeden Ring LINKS davon.); Phönixreif (Würdest du sterben, lebst du mit 50% LP wieder auf. Der Ring verbrennt.)

### Helden

- **Schurke** (0 Splitter, 60 LP, 25 G) — Ausgewogene Walzen und Würfel. Solider Start.
- **Assassine** (12 Splitter, 48 LP, 20 G) — Dolche und Blutung. Hagel ignoriert Rüstung. Zerbrechlich.
- **Zocker** (25 Splitter, 55 LP, 60 G) — Vier Walzen, Glücks-7en, Münzen und Nachdrehs. Kauf dich nach oben.
- **Alchemist** (40 Splitter, 58 LP, 30 G) — Giftketten, Flammen und Heiltränke. Gewinnt auf lange Sicht.

### Flüche (Endlos)

- **Gepanzert** — Gegner starten mit Block = 12% max. LP pro Stufe.
- **Regeneration** — Gegner heilen 3% max. LP pro Stufe und Zug.
- **Störsender** — Jeder Kampf fügt zwei Walzen 1 Niete pro Stufe hinzu.
- **Wütend** — Gegnerschaden +20% pro Stufe.
- **Rasend** — Mehrfachangriffe +1 Treffer pro Stufe.
- **Verflucht** — Jeder Kampf beginnt mit 1 Schwäche pro Stufe.

### Gegner

- **Akt 1:** Walzenratte (22), Münz-Mimik (26), Knochen-Croupier (24), Kröten-Buchmacher (28) · Elite: Saalchef (52) · Boss: Die Bank (85)
- **Akt 2:** Kartenhai (40), Würfelgolem (50), Giftgeber (42) · Elite: Zwillingsnarr (85) · Boss: Lady Fortuna (150)
- **Akt 3:** Tresorgeist (62), Eisen-Türsteher (75), Pestbankier (66) · Elite: Jackpot-Hydra (130) · Boss: Der Ewige Geber (240)

## 8b. Updates & Einstellungen

- Build-Nummer wird beim CI-Build eingebrannt (`APP_BUILD` = GitHub-Run-Nummer → `__APP_BUILD__`, Android `versionCode`/`versionName 1.0.<Nr>` → APK installiert sich als Update über die alte).
- Beim Start (abschaltbar) fragt die App `api.github.com/repos/<repo>/releases` ab; neuester Tag `apk-build-<Nr>` > installierter Build → Dialog „UPDATE VERFÜGBAR!“ mit Release-Notizen (= Commit-Nachricht) und Download-Button (APK-Link). „Später“ blendet diesen Build aus.
- Nach Installation eines neuen Builds: einmaliger Hinweis „AKTUALISIERT AUF BUILD N ✓“.
- ⚙ EINSTELLUNGEN (Menü + Kopfzeile, Badge bei neuem Update): installierte Version, letzte Prüfung, „Nach Updates suchen“, Release-Notizen, Auto-Check an/aus, Ton an/aus. Speicher: `reelrogue.settings`.
- Einschränkung: Solange das Repository privat ist, liefert die GitHub-API ohne Login 404 → App zeigt „Releases nicht erreichbar (Repository privat?)“. Für funktionierende Update-Hinweise Repository (oder nur Releases über ein öffentliches Repo) öffentlich machen. Kein Token in der APK (Sicherheit).

## 9. Balancing & große Zahlen

- Bot-Simulation (60 Seeds je Held, einfacher Bot ohne Stups/Halte-Taktik): Ø Ebene Schurke 6.5, Assassine 7.2, Zocker 5.4, Alchemist 11.2; keine Hänger (<1 s pro 60 Läufe).
- Test: Endlos ab Ebene 155 → Gegner-LP > 1e9, Fluch aktiv, Lauf < 3 s; Extrem-Ringketten bleiben endlich (safe ≤ 1e300).
- Hinweis: Endlos-Skalierung nach Einführung der Ringe auf 2.2/1.35/1.7 erhöht; noch nicht erneut per Bot simuliert.

## 10. Build

```sh
npm ci && npm test && npm run build
npx cap sync android && cd android && ./gradlew assembleDebug   # Node ≥ 24, JDK 21, Android SDK 37
```
CI: Tests → Web-Build → `cap sync` → `assembleDebug` → Artefakt + Pre-Release mit APK. SDK-Lizenzen über das vorinstallierte Runner-SDK (statt `setup-android`, das am Paket „tools“ scheiterte).

## 11. Changelog

1. Projekt-Gerüst Vite + React + TS + Tailwind 4 + Capacitor 9; reine Engine mit Seed-RNG, Save/Load; Hochformat-UI, Bot-Balancing.
2. `cap add android` (via Node 24); lokaler APK-Build nicht möglich (SDK-Download gesperrt) → GitHub-Actions-Workflow.
3. Repo-Erstellung per API abgelehnt (HTTP 403) → Repo vom Eigentümer angelegt, dann gepusht.
4. CI-Fix: `setup-android` ersetzt durch Lizenz-Schritt mit Runner-SDK → Lauf erfolgreich, erste APK.
5. Umbau auf erzwungenes Querformat + 16-Bit-Pixel-Art (Option B), volle Game-Juice-Ebene, Sounds, Immersive-Mode.
6. Endlosmodus + Deep Buildcrafting: Karte (Laden/Schmiede/Elite), 34 Relikte in 4 Seltenheiten, 19 Würfelseiten, 13 Symbole, Flüche, additive vs. multiplikative Schadenstrennung, Gift/Blutung, Infusion, Symbolstufen, Zahlenformat K/M/B/T.
7. Ringe & Talismane: 25 Ringe, 4–6 Plätze, Pipeline links → rechts, Ring-Sockel, Ring-Booster, Verkaufen/Umsortieren, Kaskaden-Popups mit Sound/Shake; Save-Version 3.
8. Komplette deutsche Lokalisierung (UI, Inhalte, Popups, Hilfe, Protokoll); Kampf-Layout für 360 px Höhe angepasst.
9. In-App-Update-Hinweis + Einstellungen-Screen; Build-Nummer in Web-App und APK-Version; Release-Notizen aus Commit-Nachricht.
