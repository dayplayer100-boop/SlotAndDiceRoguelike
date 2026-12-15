# Reel Rogue — Entwicklungsprotokoll

Projekt: **Reel Rogue** (Repo/Ordner `SlotAndDiceRoguelike`) · App-ID `app.reelrogue.game` · Stand: 2026-12-15
Repository: https://github.com/dayplayer100-boop/SlotAndDiceRoguelike
Genre: Score-Roguelike mit Spielautomat im Querformat — der Automat dreht eine Hand aus 8 Symbolen, du legst Kombos (Paar, Drilling, Volles Haus …) für Punkte × Multi; Ringe, Relikte, Baupläne, Booster-Packs, Ebenen mit Punktezielen, Endlos + Prestige.
Stack: React 19, Vite 8, Tailwind CSS 4, TypeScript 5.9 (strict), Vitest, Capacitor 9 (Android). Sprache: komplett Deutsch.

## 1. Status

- Web-Build: ✅ `npm run build` sauber (tsc strict + vite).
- Unit-Tests: ✅ 15/15 (`npm test`): Kombo-Erkennung (inkl. Joker, Gruppen), Wertung, Boss-Regeln, Ringe, Inhaltstexte, Spielablauf (Austeilen → Neu drehen → Spielen → Auszahlung → Laden → nächste Ebene), Game Over + Splitter, Laden (Ring/Bauplan/Hand/Pack/Entfernen), Speicherstand-Migration, Bot-Simulation, Update-Prüfung, Musik-Daten.
- Browser-Test: ✅ Playwright 780×360 mit Touch: Menü, Austeil-Animation, Auswahl + Kombo-Vorschau, Wertungs-Animation, Neu drehen, Ebene geschafft, Laden, Entfernen-Dialog, Tasche — 0 Konsolenfehler.
- Lokaler APK-Build: ❌ im Container nicht möglich (kein Android SDK) → APK aus GitHub Actions (`build-apk.yml`, Pre-Release `apk-build-<Nr>`).
- Nicht geprüft: echtes Gerät (Touch-Timing, Leistung).

## 2. Architektur

```
src/game/types.ts    Zustandstypen (GameState → Meta + Run → Play), Save-Version 8
src/game/data.ts     Symbole (+Gruppen), Kombos, Relikte, Automaten (Start-Vorrat), Boss-Regeln, Konstanten
src/game/score.ts    findCombo() (beste Kombo aus ≤5 Symbolen, Joker) + scoreHand() → Wertungsschritte mit laufenden Werten
src/game/rings.ts    33 Ringe + applyRings() (links → rechts, Kopier-Ringe ohne Schleifen)
src/game/engine.ts   reiner, deterministischer Reducer reduce(state, action); Seed-RNG (mulberry32) im State:
                     Ebenen/Ziele, Stapel/Hand/Austeilen, Neu drehen, Spielen, Auszahlung, Laden, Packs, Endlos, Prestige, Speichern
src/game/music.ts    prozedurale Musik (WebAudio)
src/art/icons.tsx    Vektor-Icons (Symbole, Relikte, Ringe) im 4-Ton-Stil über CSS-Variablen
src/components/      Play (Hand, Kombo-Vorschau, Wertungs-Animation, Ringband), Shop (Laden, Packs, Dialoge, Tasche),
                     Menu (Automat-Wahl, Stufe, Sieg, Anleitung), Info (Lang-Drück-Infos), Settings, common
src/App.tsx          useReducer + Autosave nach JEDER Aktion, Effekte (Sound, Wackeln, Popups), Musik, Zurück-Taste
```

- Alle Regeln im reinen Reducer → testbar, deterministisch; ungültige Aktionen ändern nichts.
- Hand-Symbole „drehen“ beim Austeilen kurz wie eine Walze und rasten nacheinander ein (reine Oberfläche). Aktionen: `playHand {ids}`, `redraw {ids}`.
- Die Engine liefert je Zug `steps` (Kombo, Symbol, Info, Ring) mit laufenden Punkten/Multi; die Oberfläche spielt sie nacheinander ab (Antippen überspringt). Sounds/Wackeln aus Engine-Events warten bis zum Ende dieser Animation.

## 3. Stil: Gameboy modern

4-Ton-Palette #0f380f / #306230 / #8bac0f / #9bbc0f (+ Leuchtton #d9f08a), Schrift Rubik (Logo Press Start 2P). Symbol-Kärtchen als helles LCD, Rest dunkelgrün mit Glas-Panels. Scharfe Vektor-Icons statt Pixel-Sprites. Animationen: Austeil-Dreh, Einrasten, Anheben ausgewählter Symbole, Kombo-Banner, Symbol-Pop, schwebende Werte, hochzählende Zahlen, Funken, Bildschirmwackeln, Glanz-Effekt auf Knöpfen. Querformat erzwungen (Hinweis im Hochformat).

## 4. Regeln

- **Lauf:** 8 Akte × 3 Ebenen (Kleine / Große / Boss-Ebene) = 24 Ebenen. Danach Auszahlen (Prestige, nächste Stufe frei) oder Endlos.
- **Ebene:** Ziel `150 · 2.3^(Akt−1) · [1 / 1.5 / 2.1] · (1 + 0.2·Stufe)` (ab Akt 9 ×3 je Akt), 4 Spielzüge (+Ersatzzug, +Herzschlag, −Knappe Zeit, −1 im Boss ab Stufe 6), 3 Neu-Drehs.
- **Hand:** Der Automat teilt 8 Symbole aus deinem Vorrat aus (Stapel wird gemischt, Ablage wird neu gemischt, wenn er leer ist). Bis zu 5 wählen → „Spielen“ (wertet) oder „Neu drehen“ (ersetzt sie, kostet einen Neu-Dreh). Danach wird auf Handgröße aufgefüllt.
- **Wertung:** Höchste passende Kombo zählt (Einzeln → Fünfling, siehe Liste). Punkte = Kombo-Basis + Punkte der wertenden Symbole; Multi = Kombo-Multi + Symbol-Multi, dann ×-Effekte. Ergebnis = Punkte × Multi, danach Ringe links → rechts (+Punkte, +Multi, ×Multi). Regenbogen ist Joker, Nieten zählen nie.
- **Gruppen:** Süß (Kirsche, Zitrone, Herz), Glück (Sieben, Klee, Stern), Schatz (Münze, Diamant, Glocke, BAR), Gefahr (Bombe, Schädel) → Kombo „Sammlung“.
- **Belohnung:** 3/4/5 Gold (ab Stufe 2 −1) + 1 je übrigem Spielzug + Zinsen 1 je 5 Gold (max. 5, Sparschwein 10).
- **Laden:** 2 Ringe, 1 Relikt, 1 Bauplan (Kombo-Stufe +1, 4 G), 1 Pack (Symbol 4 / Ring 6 / Relikt 8 / Bauplan 5 G; 1 aus 3), Dienste Symbol entfernen (3, Vorrat min. 10), Symbol schleifen +50% (5), Handgröße +1 (10 G +6 je weiterer, max. 10), Ringplatz (10 + 5 je weiterem). Neu würfeln 3 G (+1 je Mal). Ringe verkaufen (halber Preis) und verschieben.
- **Meta:** Splitter = ⌊1.5·Ebene⌋ (+15 bei Sieg, +Endlos-Ebenen, +2 je Stufe) → Automaten freischalten; Stufen 0–8.
- **Spielstand:** Version 8. Ältere Stände (Walzen-Version) behalten Splitter, Freischaltungen, Läufe und Prestige; der laufende Lauf wird verworfen.

## 5. Inhalte (aus dem Code generiert)

### Kombos (9)

- **Einzeln** — Nur das stärkste Symbol zählt. Basis 5 × 1, je Stufe +10 / +1
- **Paar** — 2 gleiche Symbole. Basis 10 × 2, je Stufe +15 / +1
- **Doppelpaar** — 2 × 2 gleiche Symbole. Basis 20 × 2, je Stufe +20 / +1
- **Bunte Reihe** — 5 verschiedene Symbole (keine Nieten). Basis 30 × 3, je Stufe +25 / +2
- **Drilling** — 3 gleiche Symbole. Basis 30 × 3, je Stufe +20 / +2
- **Sammlung** — 5 Symbole derselben Gruppe (Süß, Glück, Schatz oder Gefahr). Basis 35 × 4, je Stufe +15 / +2
- **Volles Haus** — 3 gleiche + 2 gleiche. Basis 40 × 4, je Stufe +25 / +2
- **Vierling** — 4 gleiche Symbole. Basis 60 × 7, je Stufe +30 / +3
- **Fünfling** — 5 gleiche Symbole. Basis 100 × 12, je Stufe +35 / +3

### Symbole (14)

- **Kirsche** (Süß) — 3 Punkte.
- **Zitrone** (Süß) — 4 Punkte.
- **Herz** (Süß) — 4 Punkte. In einem Paar oder mehr: +1 Spielzug in dieser Ebene (max. 1 je Zug).
- **Sieben** (Glück) — 7 Punkte. Drei oder mehr Sieben gewertet: JACKPOT, Multi ×2.
- **Klee** (Glück) — 3 Punkte und +2 Multi.
- **Stern** (Glück) — 2 Punkte, Multi ×1.5.
- **Münze** (Schatz) — 2 Punkte und +1 Gold.
- **Diamant** (Schatz) — 4 Punkte und +3 Multi.
- **Glocke** (Schatz) — 6 Punkte.
- **BAR** (Schatz) — 10 Punkte.
- **Bombe** (Gefahr) — 20 Punkte, explodiert danach: verschwindet aus dem Automaten.
- **Schädel** (Gefahr) — −5 Punkte, aber Multi ×2.
- **Regenbogen** — Joker: zählt als das Symbol, das die beste Kombo ergibt (auch für Sammlungen).
- **Niete** — Nichts. Zählt nie – am besten neu drehen oder entfernen.

### Automaten (6)

- **Klassiker** (frei, 24 Symbole: 6× Kirsche, 5× Zitrone, 4× Glocke, 4× Niete, 3× BAR, 2× Sieben) — Kirschen, Zitronen, Glocken. Der ehrliche Einarmige.
- **Juwelier** (6 Splitter, 24 Symbole: 5× Münze, 4× Diamant, 4× Kirsche, 4× Zitrone, 4× Niete, 2× Glocke, 1× BAR; Relikt Glücksmünze) — Diamanten bringen Multi, Münzen füllen die Kasse.
- **Glückspilz** (10 Splitter, 24 Symbole: 5× Klee, 5× Niete, 4× Sieben, 4× Kirsche, 3× Zitrone, 3× Glocke; Ring Kleeblattring) — Klee und Sieben. Jagt den Jackpot.
- **Sternwarte** (15 Splitter, 24 Symbole: 5× Kirsche, 5× Zitrone, 5× Niete, 3× Stern, 3× Glocke, 2× Regenbogen, 1× BAR; Relikt Sternkarte) — Sterne multiplizieren, Regenbogen sind Joker.
- **Sprengmeister** (22 Splitter, 24 Symbole: 5× Bombe, 5× Kirsche, 5× Zitrone, 5× Niete, 3× Glocke, 1× BAR) — Bomben: riesige Punkte, die sich selbst verbrauchen.
- **Totenkopf** (30 Splitter, 24 Symbole: 4× Schädel, 4× BAR, 4× Glocke, 4× Kirsche, 4× Zitrone, 4× Niete; Ring Paarring) — Schädel verdoppeln den Multi – zum Preis von Punkten.

### Relikte (21)

- **Gewöhnlich:** Sanduhr (+1 Neu-Dreh in jeder Ebene.); Lupe (Jedes gewertete Symbol +2 Punkte.); Kirschkern (Kirschen +4 Punkte.); Zitronenpresse (Zitronen +4 Punkte.); Klöppel (Glocken +5 Punkte.); Glücksmünze (Münzen geben +1 Gold extra.)
- **Selten:** Ersatzzug (+1 Spielzug in jeder Ebene.); Sparschwein (Zinsen bis 10 statt 5 Gold.); Schleifstein (Diamanten +2 Multi.); Sternkarte (Sterne ×2 statt ×1.5.); Totenmaske (Schädel ziehen keine Punkte ab.); Rabattmarke (Laden 25% günstiger.)
- **Episch:** Zünder (Bomben bleiben im Automaten.); Breitbild (+1 Handgröße.); Manipulierter Automat (Jackpot schon ab zwei Sieben.); Ringkasten (+1 Ringplatz.); Wildes Herz (Jeder gewertete Regenbogen +4 Multi.); Magnet (Neu-Drehs ziehen bevorzugt Symbole, die schon in deiner Hand liegen.)
- **Mythisch:** Spielerkrone (Multi ×2.); Aufsteigender Stern (Jeder Jackpot: dauerhaft Multi ×1.1.); Schwarzes Loch (Nieten werden zu Regenbogen.)

### Ringe (33)

- **Gewöhnlich (5 G):** Kupferreif (+20 Punkte.); Eisenreif (+4 Multi.); Kirschring (+3 Multi je Kirsche gewertet.); Zitronenring (+15 Punkte je Zitrone gewertet.); Glockenring (+3 Multi je Glocke gewertet.); Münzring (+1 Gold und +8 Punkte je Münze gewertet.); Paarring (+6 Multi bei Paar oder besser.); Zwillingsband (+40 Punkte bei Doppelpaar oder Volles Haus.); Kleeblattring (+2 Multi je Klee gewertet.); Eröffner (Multi ×2 beim ersten Zug jeder Ebene.); Nietenfresser (+20 Punkte je mitgespielter Niete.)
- **Selten (7 G):** Prisma (Multi ×3 bei Bunter Reihe.); Sammlerstück (Multi ×3 bei Sammlung.); Schlussglocke (Multi ×3 beim letzten Zug einer Ebene.); Drillingsring (Multi ×2 bei Drilling, Volles Haus, Vierling oder Fünfling.); Bunter Reif (+2 Multi je verschiedenem Symbol gewertet.); Goldring (+1 Multi je 5 Gold, das du besitzt.); Diamantband (+4 Multi je Diamant gewertet.); Siebenerring (Multi ×7, wenn mindestens 2 Sieben gewertet werden.); Zockerring (Münzwurf: Multi ×3 oder ×0.5.); Wachsender Reif (Startet bei +1 Multi, wächst nach jeder geschafften Ebene um +1.); Sammlerring (+15 Punkte je geöffnetem Booster-Pack.)
- **Episch (9 G):** Glaskanone (Multi ×3. 1 zu 6: zerbricht nach einer geschafften Ebene.); Echoring (Kopiert den Ring links daneben.); Spiegelring (Kopiert den Ring rechts daneben.); Leerenreif (Multi ×(1 + 1 je freiem Ringplatz).); Goldener Schnitt (Multi ×1.6 je Ring links davon.); Volltreffer (Multi ×3 bei Volles Haus, Vierling oder Fünfling.); Herzschlag (+1 Spielzug in jeder Ebene.)
- **Mythisch (12 G):** Ewigkeitsreif (Multi ×1.5, +0.5 je geschaffter Boss-Ebene.); Königsring (Multi ×2 je mythischem Ring (auch sich selbst).); Singularität (Quadriert den Multi-Faktor aller Ringe links davon.); Phönixreif (Scheiterst du an einer Ebene, gilt sie als geschafft. Der Ring verbrennt.)

### Boss-Regeln (7)

- **Enges Fenster** — Handgröße −2.
- **Nietenflut** — 5 zusätzliche Nieten im Automaten.
- **Verbot** — Ein Symbol zählt in dieser Ebene nichts.
- **Ringsperre** — Der erste Ring ist ausgeschaltet.
- **Knappe Zeit** — 1 Spielzug weniger.
- **Halbe Kombos** — Kombos geben nur halben Multi.
- **Festgefahren** — Keine Neu-Drehs.

## 6. Lang drücken = Info

Symbole (mit Gruppe), Kombos (Vorschau, Tasche), Ringe, Relikte, Laden-Angebote, Pack-Optionen, Automaten, Boss-Regel und Stufe zeigen nach 420 ms Halten ein Info-Fenster (`components/Info.tsx`); kurzes Antippen bleibt normal. Android-Zurück schließt es zuerst.

## 7. Updates & Einstellungen

- Build-Nummer wird beim CI-Build eingebrannt (`APP_BUILD` = GitHub-Run-Nummer → `__APP_BUILD__`, Android `versionCode`/`versionName 1.0.<Nr>` → APK installiert sich als Update über die alte).
- Beim Start (abschaltbar) fragt die App `api.github.com/repos/<repo>/releases` ab; neuester Tag `apk-build-<Nr>` > installierter Build → Dialog „UPDATE VERFÜGBAR!“ mit Release-Notizen (= Commit-Nachricht) und Download-Button (APK-Link). „Später“ blendet diesen Build aus.
- Nach Installation eines neuen Builds: einmaliger Hinweis „AKTUALISIERT AUF BUILD N ✓“.
- ⚙ EINSTELLUNGEN (Menü + Kopfzeile, Badge bei neuem Update): installierte Version, letzte Prüfung, „Nach Updates suchen“, Release-Notizen, Auto-Check an/aus, Ton an/aus. Speicher: `reelrogue.settings`.
- Repository ist öffentlich → Releases ohne Login abrufbar. Kein Token in der APK (Sicherheit). Wäre das Repo privat, zeigt die App „Releases nicht erreichbar“.

**In-App-Update (ab Build 8):** Natives Plugin `AppUpdaterPlugin.java` lädt die APK (nur von `github.com/dayplayer100-boop/SlotAndDiceRoguelike/releases/download/…`) in den App-Cache und öffnet per FileProvider den Android-Installer; Berechtigung `REQUEST_INSTALL_PACKAGES`, beim ersten Mal öffnet die App die Einstellung „Apps aus dieser Quelle zulassen“. JS-Seite: `src/system/updater.ts`, Knopf „JETZT AKTUALISIEREN“ im Update-Fenster und in den Einstellungen (Browser: weiterhin Download-Link). Voraussetzung: alle CI-APKs sind mit demselben Schlüssel signiert → `android/keystore/reelrogue-debug.jks` (Debug-Schlüssel, Passwort `android`, bewusst im Repo). Builds bis 7 hatten zufällige CI-Schlüssel → einmalig Build 7 deinstallieren und Build 8 installieren.

## 8. Musik

Prozedurale Musik (`src/game/music.ts`, WebAudio, keine Audiodateien), seit Build 13 weicher Synthwave/Lo-Fi-Klang statt harter Chiptune: Lead aus zwei leicht verstimmten Oszillatoren durch Tiefpass mit Filter-Hüllkurve + Vibrato, Akkord-Flächen (Pad), Sub-Bass (Sinus + Dreieck), gezupfte Arpeggios, sanfte Drums (Sinus-Kick, Rausch-Snare mit Körper, leise Hi-Hats). Hall (erzeugte Impulsantwort), Echo im Takt (punktierte Achtel), Kompressor. Lookahead-Sequencer (25 ms Takt, 150 ms Vorlauf).
Vier neue eigene Tracks mit Teilen A/B/C; jeder zweite Durchlauf variiert (Oktav-Stimme, Arpeggio-Richtung), Fills am Teilende.
- „Leuchtreklame“ (Menü, 100 BPM, F-Dur-Septakkorde) · „Glückssträhne“ (Ebene, 116 BPM, a-Moll, leichter Swing) · „Hohe Einsätze“ (Boss-Ebene, 124 BPM, c-Moll) · „Feierabend“ (Laden/Packs, 84 BPM, Lo-Fi-Swing in Es-Dur).
- Automatischer Trackwechsel mit Ausblenden; Start nach erster Berührung (Autoplay-Regeln); Pause, wenn die App im Hintergrund ist.
- Einstellungen: Musik an/aus, Lautstärke Leise/Mittel/Laut, Anzeige des laufenden Tracks; Soundeffekte getrennt schaltbar.

## 9. Balancing

Bot-Simulation (`tests/engine.test.ts`, 6 Automaten × 6 Seeds; Bot probiert jede Auswahl ≤5 aus der Hand, spielt die beste, dreht neu, wenn sie das nötige Ergebnis nicht schafft, kauft das erste bezahlbare Angebot): erreichte Ebene Ø 12–20 von 24 (Klassiker 14.0, Juwelier 20.0, Glückspilz 14.0, Sternwarte 17.2, Sprengmeister 11.8, Totenkopf 16.3). Ziel: Sieg braucht guten Aufbau (Baupläne, Ringe, Vorrat ausdünnen).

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
15. Würfel entfernt (Spielerwunsch: Würfel + Walzen war zu viel). Zug = Walzen drehen → halten/stupsen/nachdrehen → LOS!. Entfernt: Würfelseiten, Würfel-Packs, Würfel verbessern/Extra-Würfel, Würfel verschmelzen. Ersetzt: Meisterschaft 2 = alternative Startwalze, Skills Schurke (Gezinkte Walze) und Astronomin (Konstellation: Stern erzwingen), Schurken-Ult (Symbol der 1. Walze), Würfel-Talente → Drehen-Talente (Politur, Drehschild, Schwere Hand, Glücksstart), Lizenz K3 + Infusor über Stupser, Relikt Bleigewicht, Ringe Glückssieben (2× Glücks-7) und Ungerader Reif (ungerade Züge). Ult lädt +15 je Auslösung. Gratis-Pack normaler Kämpfe: Walzen 70% / Ring 30%. SAVE_VERSION 5: Meta bleibt, laufender Lauf aus der Würfel-Version wird verworfen. Bot-Sim: Ø 15,0 Ebenen ohne / 24,3 mit voller Lizenz (vorher 14,9 / 22,3).
16. Umbau zum Score-Roguelike (Spielerwunsch: mehr wie Punkte-×-Multi-Spiele, Gameboy-Look modern statt Pixel). Entfernt: Kampf, Gegner, LP/Block/Gift, Skills/Ults, Talente, Casino-Lizenz, Helden, Karte/Schmiede, Flüche. Neu: Ebenen mit Punktezielen (3 je Akt, Boss-Regeln), Walzen drehen langsam und werden per Antippen gestoppt, Wertung Punkte × Multi mit Ketten, 30 Ringe, 21 Relikte, 14 Symbole, 6 Automaten als Startoptionen, Laden mit Packs/Diensten, Zinsen, Endlos + Auszahlen. Komplett neue Oberfläche (Vektor-Icons, Animationen, Rubik-Schrift); Lang-Drück-Infos, Einstellungen, In-App-Update und Musik übernommen. SAVE_VERSION 6 (Splitter bleiben).
17. Ausbau-System (Spielerwunsch): alle Automaten starten mit 3 Walzen (Sprengmeister vorher 4) und nur der Mittellinie. Neue Laden-Dienste „Walze +1“ (bis 5) und „Gewinnlinie“ (Oben, Unten, 2 Diagonalen, V, Dach). Jede Linie wird einzeln gewertet (Animation zeigt die Linie, Zwischensumme je Linie), Gewinnlinien-Anzeige links und in der Tasche. Bomben aus jeder Reihe explodieren; Herz max. +1 Dreh je Dreh. SAVE_VERSION 7 mit Übernahme der v6-Läufe.
18. Neues Spielprinzip (Spielerwunsch: Spiel langweilig, Musik schlecht): statt Walzen/Gewinnlinien teilt der Automat eine Hand aus 8 Symbolen aus; bis zu 5 wählen und Kombos legen (Einzeln, Paar, Doppelpaar, Bunte Reihe, Drilling, Sammlung, Volles Haus, Vierling, Fünfling) oder neu drehen. Symbol-Gruppen, Baupläne (Kombo-Stufen) als Laden-Angebot und Pack, Handgröße als Dienst, Vorrat statt Walzen (Symbol-Packs legen 2–3 Stück dazu, Entfernen wählt aus dem Vorrat). 3 neue Ringe (Zwillinge, Prisma, Sammlerstück), Ringe/Relikte/Boss-Regeln an Kombos angepasst. Neue Anleitung. Komplett neuer Soundtrack (weicher Synth mit Hall, 4 neue Stücke). SAVE_VERSION 8: laufender Lauf wird verworfen, Splitter/Freischaltungen bleiben.
