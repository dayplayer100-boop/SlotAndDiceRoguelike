# Reel Rogue — Entwicklungsprotokoll

Projekt: **Reel Rogue** (Repo/Ordner `SlotAndDiceRoguelike`) · App-ID `app.reelrogue.game` · Stand: 2026-12-14
Repository: https://github.com/dayplayer100-boop/SlotAndDiceRoguelike
Genre: Mobile-Roguelike im Querformat — Würfel + Kampf-Slotwalzen + Dolch-Kombos + Booster-Packs + Ringe + Endlosmodus + Prestige.
Stack: React 19, Vite 8, Tailwind CSS 4, TypeScript 5.9 (strict), Vitest 5, Capacitor 9 (Android). Sprache: komplett Deutsch.

## 1. Status

- Web-Build: ✅ `npm run build` sauber (tsc strict + vite).
- Unit-Tests: ✅ 42/42 (`npm test`): Formeln, Ketten, große Zahlen, Endlos-Skalierung, Ringe, kompletter Bot-Lauf, Speicherstand-Migration.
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

### Symbole (23)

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
- **Bombe** — 6 echter Schaden pro Symbol ×MULTI. Kostet dich 1 LP pro Bombe.
- **Blitz** — Je Symbol ein Blitztreffer à 4 (×Kombo, ×MULTI), durchdringt Block komplett.
- **Stern** — +1 Kraft pro Symbol für den ganzen Kampf (3+: +1 extra).
- **Mond** — +2 Block und 1 Heilung pro Symbol. Ketten multiplizieren.
- **Eis** — +1 Frost pro Symbol: Gegner macht −10% Schaden je Frost (max. −60%). Sinkt um 1/Zug.
- **Schlüssel** — +1 Halten pro Symbol. 3+: zusätzlich +2 Nachdrehs.
- **Strudel** — Multipliziert Gift und Blutung am Gegner: 1 = ×1.5, 2 = ×2, 3+ = ×3.
- **Auge** — +1 Schärfe pro Symbol (×Kombo). Füttert den Dolchhagel.
- **Tiara** — +5 Gold pro Symbol (×Kombo). 3+: Gold dieser Auslösung ×2.
- **Glocke** — 2 echter Schaden pro verschiedenem Symbol auf der Linie, je Glocke (×Kombo, ×MULTI).

### Würfelseiten (30)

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
- **BOMBE** — N echter Schaden (×MULTI), 1 Selbstschaden. Walze: Bombe.
- **BLITZ** — 2 Treffer à N, voll durchdringend (×MULTI). Walze: Blitz.
- **STERN** — +1 Kraft und Zug-MULTI +N%. Walze: Stern.
- **MOND** — +N Block und halb so viel Heilung. Walze: Mond.
- **EIS** — +N Frost auf den Gegner. Walze: Eis.
- **SCHLÜSSEL** — +1 Halten, +1 Nachdreh. Walze: Schlüssel.
- **STRUDEL** — Gift und Blutung am Gegner ×1.5. Walze: Strudel.
- **AUGE** — +N Schärfe. Walze: Auge.
- **TIARA** — +N Gold, doppelt ab 100 Gold. Walze: Tiara.
- **GLOCKE** — N Schaden pro verschiedenem Symbol auf den Walzen (×MULTI). Walze: Glocke.
- **SCHILDSCHLAG** — Schaden = dein aktueller Block (×MULTI).

### Relikte (52)

- **Gewöhnlich:** Wetzstein (Dolch-Grundschaden +1.); Eisenniete (Schild-Grundwert +1.); Glücksmünze (Münzketten geben +50% Gold.); Giftdrüse (Gift-Grundwert +1.); Ersatzzahnrad (+1 Stups pro Zug.); Klemme (+1 Halten pro Zug.); Gezinkter Würfel (Angriffsseiten machen +2, wenn direkt genutzt.); Egelglas (Herzsymbole heilen doppelt.); Zunder (Flammen-Grundwert +2.); Lanzette (Blutungs-Grundwert +1.); Lunte (Bomben-Grundwert +3.); Kupferdraht (Blitz-Grundwert +2.); Sternkarte (Sterne geben +1 zusätzliche Kraft pro Kette.); Schlafmütze (Mond heilt doppelt.); Frostamulett (Eis gibt +1 Frost zusätzlich pro Kette.); Schlüsselbund (Schlüssel geben zusätzlich +1 Stups pro Symbol.)
- **Selten:** Zweiter Atem (+1 Nachdreh pro Zug.); Barrikade (Behält 50% des Blocks zwischen Zügen.); Sägeklinge (Dolchhagel ignoriert Block vollständig.); Jackpot-Glocke (Kritische Ausbrüche heilen 4 LP.); Midas-Schneide (+1 Gold pro verbrauchter Schärfe.); Scharfer Geist (Jeder Kampf beginnt mit 3 Schärfe.); Sparschwein (Nach jedem Kampf 10% Zinsen auf Gold (max. 25).); Blutsturz (Blutung sinkt nicht mehr.); Giftklinge (Jeder Dolchhagel-Treffer gibt 1 Gift.); Sprengschild (Bomben verursachen keinen Selbstschaden mehr.); Drittes Auge (Augen geben doppelte Schärfe.); Sturmstab (Jede Blitzkette trifft 2× zusätzlich.); Kronschatz (Tiara-Gold +100%.); Glockenseil (Glocke: 4 statt 2 Schaden pro verschiedenem Symbol.)
- **Episch:** Wildes Herz (Joker geben +1.0 Kombo-Multiplikator statt +0.5.); Extra-Walze (Fügt eine Walze hinzu (max. 5).); Goldene Kanone (Aller Schaden ×(1 + ungenutztes Gold / 100).); Echokammer (Bis zu 2 zusätzliche Bonusdrehs pro Zug durch Kritische Ausbrüche.); Katalysator (Gift wirkt doppelt.); Infusor (Jeder eingesetzte Würfel fügt sein Symbol dauerhaft der Walze hinzu.); Klee-Motor (3+ Klee-Kette: +3 Nachdrehs und +1 Bonus-Auslösung diesen Zug.); Henker (Schädel-Grundwert 7% statt 4%.); Spiegelschild (Block von den Walzen wird mit MULTI multipliziert.); Gletscher (Frost am Gegner sinkt nicht mehr.); Mahlstrom (Strudel zählt wie eine Kette mit 1 Symbol mehr.); Kriegskasse (Jeder Kampf beginnt mit Block = 20% deines Golds (max. 50).); Dornenpanzer (Geblockter Schaden trifft den Gegner zu 50% zurück.)
- **Mythisch:** Manipulierter Automat (Glücks-7-Jackpot schon ab 2 in Reihe (×2).); Unendliche Schneide (Schärfe wird nie zurückgesetzt.); Spielerkrone (Aller Schaden ×2.); Phiole der Weisen (Gift und Blutung von den Walzen sind ×MULTI.); Aufsteigender Stern (Jeder Kritische Ausbruch gibt dauerhaft ×1.05 MULTI für diesen Lauf.); Schwarzes Loch (Nieten werden zu Jokern.); Supernova (Bomben-Ketten ab 3 verdreifachen den MULTI dieser Auslösung.); Finsternis (Block aus Mond-Symbolen trifft den Gegner zusätzlich als echter Schaden.); Chronos-Uhr (+1 Bonus-Auslösung und +1 Nachdreh in jedem Zug.)

### Ringe (41)

- **Gewöhnlich (40 G):** Kupferreif (+3 Schaden pro Treffer.); Eisenschlinge (+10 fester Schaden.); Jadering (×1.5 Schaden, wenn eine 2er-Kette (oder länger) fällt.); Kupferspule (×1.2 Schaden. Immer.); Bollwerkring (+50% deines aktuellen Blocks als fester Schaden.); Stachelring (+1 Schaden pro Treffer je 3 Blutung am Gegner.); Frostreif (×1.5 Schaden, wenn der Gegner Frost hat.); Silberschlinge (+2 fester Schaden pro erreichter Ebene.); Rubinreif (×1.4 Schaden bei vollen LP.); Sternreif (+Kraft als Bonus pro Treffer (zählt doppelt).)
- **Selten (70 G):** Ring des Alphas (×4 Schaden bei der ersten Auslösung jedes Kampfes.); Siegel des letzten Gefechts (×5 Schaden unter 25% LP; sonst ×2 beim letzten Dreh (keine Nachdrehs mehr).); Zwillingszahn-Ring (×2 Schaden für jedes benachbarte Dolchpaar auf der Gewinnlinie (stapelt multiplikativ).); Minimalistenreif (×3 Schaden, wenn deine Walzen höchstens 3 verschiedene Symbole enthalten (Nieten zählen nicht).); Glückssieben-Reif (×7 Schaden, wenn die Augen deiner Würfel genau 7 oder 21 ergeben.); Midasring (+×0.25 Multiplikator je 25 ungenutztes Gold.); Glaskanonen-Reif (×3 Schaden. 15% Chance, nach jedem gewonnenen Kampf zu zerbrechen.); Sturmring (×2 Schaden, wenn ein Blitz auf der Gewinnlinie liegt.); Zünderring (×1.5 Schaden pro Bombe auf der Gewinnlinie (stapelt).); Spiegelring (Löst den Ring direkt RECHTS davon schon vorher einmal aus.); Zockerring (50%: ×3 Schaden, sonst ×0.75.); Ungerader Reif (×2.5 Schaden, wenn die Würfelsumme ungerade ist.)
- **Episch (115 G):** Echoring (Löst den Ring direkt links davon erneut aus.); Tüftlerring (Wächst dauerhaft um +×0.1 bei jedem Stups einer Walze.); Sammlerring (Wächst dauerhaft um +×0.15 für jedes geöffnete Booster-Pack.); Blutpakt (×2.5 Schaden, aber du verlierst 2 LP pro Auslösung.); Giftsiegel (+1 Schaden pro Treffer je 2 Gift am Gegner.); Kritkrone (×2 Schaden für jede 3er-Kette (oder länger) dieser Auslösung (stapelt).); Paarring (×1.5 für jede 2er-Kette (oder länger) dieser Auslösung (stapelt).); Sanduhrring (×(1 + 0.25 pro Zug in diesem Kampf). Lange Kämpfe lohnen sich.); Vampirring (×1.5 Schaden und heilt 1 LP pro Auslösung.); Prismenring (×1.2 pro verschiedenem Symbol auf der Gewinnlinie.); Kopfgeldring (Wächst dauerhaft um +×0.1 für jeden besiegten Gegner.)
- **Mythisch (185 G):** Unendlichkeitsschleife (Wächst dauerhaft um +×0.25 bei jedem Kritischen Ausbruch.); Ouroboros (×(Anzahl angelegter Ringe).); Singularität (Wendet den bisherigen Ring-Multiplikator ein zweites Mal an (quadriert ihn).); Goldener Schnitt (×1.618 für jeden Ring LINKS davon.); Leerenreif (×(1 + 1.5 pro freiem Ringplatz). Weniger ist mehr.); Königsring (×2 für jeden mythischen Ring auf der Leiste (inkl. sich selbst).); Ewigkeitsreif (Wächst dauerhaft um +×0.5 pro besiegtem Boss. Startet bei ×1.5.); Phönixreif (Würdest du sterben, lebst du mit 50% LP wieder auf. Der Ring verbrennt.)

### Helden

- **Schurke** (0 Splitter, 60 LP, 25 G) — Ausgewogene Walzen und Würfel. Solider Start.
- **Assassine** (12 Splitter, 48 LP, 20 G) — Dolche und Blutung. Hagel ignoriert Rüstung. Zerbrechlich.
- **Zocker** (25 Splitter, 55 LP, 60 G) — Vier Walzen, Glücks-7en, Münzen und Nachdrehs. Kauf dich nach oben.
- **Alchemist** (40 Splitter, 58 LP, 30 G) — Giftketten, Flammen und Heiltränke. Gewinnt auf lange Sicht.
- **Paladin** (15 Splitter, 70 LP, 25 G) — Schilde, Herzen und Mondlicht. Hält alles aus, schlägt mit Schildschlag zurück.
- **Pyromantin** (20 Splitter, 62 LP, 25 G) — Flammen und Bomben. Echter Schaden, aber jede Explosion kostet LP.
- **Sturmrufer** (30 Splitter, 54 LP, 25 G) — Blitz und Eis. Durchdringt jeden Block, friert Gegner ein.
- **Astronomin** (35 Splitter, 56 LP, 30 G) — Sterne bauen Kraft auf, Monde schützen. Wird mit jedem Zug stärker.
- **Juwelierin** (45 Splitter, 52 LP, 50 G) — Juwelen und Tiaras: echte Multiplikatoren und Goldregen.
- **Glöckner** (50 Splitter, 60 LP, 30 G) — Je bunter die Walzen, desto lauter die Glocke. Lebt von Vielfalt.
- **Schlosser** (55 Splitter, 58 LP, 35 G) — Schlüssel und Klee: hält, stupst und dreht, bis die Linie perfekt ist.
- **Totenbeschwörer** (65 Splitter, 55 LP, 25 G) — Schädel, Gift und Strudel: verwandelt Statuseffekte in Hinrichtungen.
- **Sprengmeister** (75 Splitter, 66 LP, 30 G) — Bomben und Blitze. Riskant, laut und tödlich.
- **Seherin** (90 Splitter, 50 LP, 30 G) — Augen schärfen die Klinge: riesige Dolchhagel, wenige Züge.

### Flüche (Endlos)

- **Gepanzert** — Gegner starten mit Block = 12% max. LP pro Stufe.
- **Regeneration** — Gegner heilen 3% max. LP pro Stufe und Zug.
- **Störsender** — Jeder Kampf fügt zwei Walzen 1 Niete pro Stufe hinzu.
- **Wütend** — Gegnerschaden +20% pro Stufe.
- **Rasend** — Mehrfachangriffe +1 Treffer pro Stufe.
- **Verflucht** — Jeder Kampf beginnt mit 1 Schwäche pro Stufe.
- **Dornig** — Jede Auslösung kostet dich 1 LP pro Stufe.
- **Gierig** — Gold-Belohnungen −20% pro Stufe.
- **Verhext** — −1 Nachdreh pro Zug und Stufe.
- **Verrostet** — −1 Stups pro Zug und Stufe.
- **Versiegelt** — −1 Halten pro Zug und Stufe.
- **Gehärtet** — Gegner-Block +30% pro Stufe.
- **Vampirisch** — Gegner heilen 25% pro Stufe ihres verursachten Schadens.
- **Toxisch** — Jeder Kampf beginnt mit 2 Gift pro Stufe auf dir.
- **Flink** — Gegner starten aufgeladen (erster Angriff ×2).
- **Inflation** — Ladenpreise +15% pro Stufe.
- **Riesig** — Gegner-LP +15% pro Stufe.

### Gegner

- **Akt 1:** Walzenratte (22), Münz-Mimik (26), Knochen-Croupier (24), Kröten-Buchmacher (28), Würfeldieb (24), Glücksfrosch (30), Frost-Mimik (27), Knochenwürfler (25) · Elite: Saalchef (52), Croupier-Gorilla (56) · Boss: Frostbank (90), Die Bank (85)
- **Akt 2:** Kartenhai (40), Würfelgolem (50), Giftgeber (42), Eishai (44), Rubin-Golem (56), Schattenskorpion (40) · Elite: Zwillingsnarr (85), Goldnarr (90) · Boss: Goldene Fortuna (160), Lady Fortuna (150)
- **Akt 3:** Tresorgeist (62), Eisen-Türsteher (75), Pestbankier (66), Pestgeist (64), Goldroboter (80), Höllenrad (70) · Elite: Jackpot-Hydra (130), Frostdrache (125) · Boss: Schattenfürst (250), Der Ewige Geber (240)

## 8b. Updates & Einstellungen

- Build-Nummer wird beim CI-Build eingebrannt (`APP_BUILD` = GitHub-Run-Nummer → `__APP_BUILD__`, Android `versionCode`/`versionName 1.0.<Nr>` → APK installiert sich als Update über die alte).
- Beim Start (abschaltbar) fragt die App `api.github.com/repos/<repo>/releases` ab; neuester Tag `apk-build-<Nr>` > installierter Build → Dialog „UPDATE VERFÜGBAR!“ mit Release-Notizen (= Commit-Nachricht) und Download-Button (APK-Link). „Später“ blendet diesen Build aus.
- Nach Installation eines neuen Builds: einmaliger Hinweis „AKTUALISIERT AUF BUILD N ✓“.
- ⚙ EINSTELLUNGEN (Menü + Kopfzeile, Badge bei neuem Update): installierte Version, letzte Prüfung, „Nach Updates suchen“, Release-Notizen, Auto-Check an/aus, Ton an/aus. Speicher: `reelrogue.settings`.
- Repository ist öffentlich → Releases ohne Login abrufbar. Kein Token in der APK (Sicherheit). Wäre das Repo privat, zeigt die App „Releases nicht erreichbar“.

**In-App-Update (ab Build 8):** Natives Plugin `AppUpdaterPlugin.java` lädt die APK (nur von `github.com/dayplayer100-boop/SlotAndDiceRoguelike/releases/download/…`) in den App-Cache und öffnet per FileProvider den Android-Installer; Berechtigung `REQUEST_INSTALL_PACKAGES`, beim ersten Mal öffnet die App die Einstellung „Apps aus dieser Quelle zulassen“. JS-Seite: `src/system/updater.ts`, Knopf „JETZT AKTUALISIEREN“ im Update-Fenster und in den Einstellungen (Browser: weiterhin Download-Link). Voraussetzung: alle CI-APKs sind mit demselben Schlüssel signiert → `android/keystore/reelrogue-debug.jks` (Debug-Schlüssel, Passwort `android`, bewusst im Repo). Builds bis 7 hatten zufällige CI-Schlüssel → einmalig Build 7 deinstallieren und Build 8 installieren.

## 8c. Musik

Prozedurale Chiptune-Engine (`src/game/music.ts`, WebAudio, keine Audiodateien): Lead (25%-Puls mit Vibrato/Echo), Bass (Dreieck), Arpeggio (12.5%-Puls), Drums (Kick, Snare, Hi-Hat aus Rauschen). Lookahead-Sequencer (25 ms Takt, 150 ms Vorlauf).
Vier eigene Tracks mit Teilen A/B/C und Arrangement von ~1–1,5 Min.; jeder zweite Durchlauf variiert (Echo-Stimme eine Oktave tiefer, Arpeggio-Richtung/Oktave), Drum-Fills am Teilende → ~2–3 Min. bis zur exakten Wiederholung.
- „Neonwalzen“ (Menü, 112 BPM, a-Moll) · „Dolchhagel“ (Kampf, 138 BPM, e-Moll) · „Die Bank gewinnt immer“ (Boss/Elite, 150 BPM, d-Moll) · „Hinterzimmer“ (Laden/Schmiede/Karte, 96 BPM, Swing-Lounge).
- Automatischer Trackwechsel mit Ausblenden; Start nach erster Berührung (Autoplay-Regeln); Pause, wenn die App im Hintergrund ist.
- Einstellungen: Musik an/aus, Lautstärke Leise/Mittel/Laut, Anzeige des laufenden Tracks; Soundeffekte getrennt schaltbar.

## 8d. Skills, Talente, Casino-Lizenz, Synergien (Spec P1–P4)

Daten: `src/game/progression.ts` (alle Texte deutsch, Name ≤ 22, Beschreibung ≤ 110 Zeichen – per Test geprüft). Logik: `engine.ts`, UI: `components/Progression.tsx`.

- **P1 Skills & Ults:** je Held 1 Skill (Abklingzeit, ggf. Gold/LP-Kosten, Ziel Würfel/Walze) + 1 Ultimative (Ladung 100: +25 je Kritischer Ausbruch, +20 je Kill → in den nächsten Kampf, +10 je genutztem/gesetztem Würfel; max. 1×/Zug). HUD links: 3px-EP-Leiste, SKILL- und ULT-Taste 44×44. Zielwahl: Würfel/Walze antippen, Symbolwahl per Fenster (Dietrich, Vorsehung). Dritter Blick würfelt die nächsten 2 Drehs vorab (deterministisch, `combat.foresight`).
- **P2 Stufen & 48 Talente:** EP je Kill `(10 + 3·Ebene) × (Elite 2 / Boss 3)`, +5 je Auslösung mit 4er/5er-Kette; `xpToNext = 25 + 15·lv + 5·lv²`. Aufstieg → 1-aus-3-Wahl auf dem Siegbildschirm (2 nach Build-Tags gewichtet, 1 zufällig); Einsammeln erst nach der Wahl. 12 Tags × 4 Talente mit Rängen.
- **P3 Casino-Lizenz:** L0 (5) + 4 Äste × 8 Knoten (8/12/25★/18/22/28/45★/60) = 877 Splitter. Neue Aktionen dafür: Laden neu auslegen (T2 gratis), Pack neu würfeln (T3), Schmiedepass (T6), Fluchbrecher-Ware (S3), Teufelspakt bei Boss-Truhe (S7), Walzentausch ⇄ (M7), Stups ±2 (M3), Skill-Reset für 5 LP (S5), Zweites Leben (S8). **Meisterschaft** pro Held: EP = Score/3 je Lauf; St 2/3/4/5 bei 100/300/600/1000 (Alt-Würfel B, Signatur-Ring, Skill −1 CD, Gold-Skin + 5% Splitter).
- **P4 Sets & Evolutionen:** Relikte/Ringe tragen Tags; Sets Feuer/Klinge/Gift/Sturm/Gold&Juwel wirken ab 3/5/7 Teilen. 12 Evolutionen verwandeln Teile automatisch (Prüfung bei Kampfende, Bildschirmwechsel, Talentwahl); entwickelte Relikte erben die Effekte ihrer Bestandteile (`EVOLVED_INCLUDES`), ihre Bestandteile tauchen danach nicht mehr in Packs auf.
- **Ringe:** Echo/Spiegel/Endlos-Spiegel lösen nie andere Kopier-Ringe aus (`visited`-Set) → keine Endlosschleifen.
- **Bot-Sim:** `tests/progression.test.ts` spielt alle 14 Helden × 3 Seeds ohne und mit voller Lizenz (nutzt Skills/Ults/Talente), prüft Abschluss ohne Fehler/NaN und gibt die erreichten Ebenen aus. Stand: ohne Lizenz meist Ebene 4–27, mit voller Lizenz 10–40. Totenbeschwörer/Schlosser/Seherin ohne Lizenz für den simplen Bot am schwächsten (Balancing offen).
- **Spielstand:** Version 4; v3-Läufe werden migriert (Felder ergänzt), nicht verworfen.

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
10. Inhalts-Erweiterung: +10 Symbole (Bombe, Blitz, Stern, Mond, Eis, Schlüssel, Strudel, Auge, Tiara, Glocke), +11 Würfelseiten, +18 Relikte, +16 Ringe, +16 Gegner (inkl. Diebstahl-Absicht, Frost), +11 Flüche, +10 Helden (Farbvarianten-Sprites `name@tint`), Helden-Auswahl scrollbar, Zahnrad-Sprite.
11. Musik: 4 eigene Chiptune-Tracks mit Variationen, Trackwechsel nach Bildschirm, Musik-Einstellungen.
12. Zurück-Taste „◀ ZURÜCK“ in jedem Fenster, „◀ MENÜ“ im Kopf, Android-Hardware-Zurück (`@capacitor/app`).
13. Spec P1–P4: 14 Skills + 14 Ults mit HUD, Stufen + 48 Talente, Casino-Lizenz (33 Knoten) + Helden-Meisterschaft, Set-Boni, 12 Evolutionen, Bot-Sim; Save-Version 4 mit Migration. Fix: Start-Block (Kriegskasse/Festung) ging in Zug 1 verloren.
14. In-App-Update: APK-Download + Installer direkt aus der App, fester Debug-Signaturschlüssel für alle Builds.
