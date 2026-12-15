# Reel Rogue — Entwicklungsprotokoll

Projekt: **Reel Rogue** (Repo/Ordner `SlotAndDiceRoguelike`) · App-ID `app.reelrogue.game` · Stand: 2026-12-15
Repository: https://github.com/dayplayer100-boop/SlotAndDiceRoguelike
Genre: Score-Roguelike mit Spielautomat im Querformat — Walzen per Antippen stoppen, Punkte × Multi, Ringe, Relikte, Booster-Packs, Ebenen mit Punktezielen, Endlos + Prestige.
Stack: React 19, Vite 8, Tailwind CSS 4, TypeScript 5.9 (strict), Vitest, Capacitor 9 (Android). Sprache: komplett Deutsch.

## 1. Status

- Web-Build: ✅ `npm run build` sauber (tsc strict + vite).
- Unit-Tests: ✅ 20/20 (`npm test`): Ketten, Symbole, Boss-Regeln, Ring-Reihenfolge/Kopien/Sperre, Spielablauf (Dreh → Stopp → Wertung → Auszahlung → Laden → nächste Ebene), Game Over + Splitter, Laden/Packs, Gewinnlinien + Walzen-Kauf, Magnet, Speicherstand-Migration, Bot-Simulation.
- Browser-Test: ✅ Playwright 780×360 mit Touch: Menü, Ebenen-Banner, Drehen/Stoppen, Wertungs-Animation, Ebene geschafft, Laden, Pack, Dialoge, Lang-Drück-Infos, Tasche, Anleitung — 0 Konsolenfehler.
- Lokaler APK-Build: ❌ im Container nicht möglich (kein Android SDK) → APK aus GitHub Actions (`build-apk.yml`, Pre-Release `apk-build-<Nr>`).
- Nicht geprüft: echtes Gerät (Touch-Timing, Leistung).

## 2. Architektur

```
src/game/types.ts    Zustandstypen (GameState → Meta + Run → Play), Save-Version 6
src/game/data.ts     Symbole, Relikte, Automaten (Start-Walzen), Boss-Regeln, Pack-Pools, Konstanten
src/game/score.ts    Gewinnlinie: Ketten finden, Punkte/Multi je Symbol → Wertungsschritte mit laufenden Werten
src/game/rings.ts    30 Ringe + applyRings() (links → rechts, Kopier-Ringe ohne Schleifen)
src/game/engine.ts   reiner, deterministischer Reducer reduce(state, action); Seed-RNG (mulberry32) im State:
                     Ebenen/Ziele, Dreh + Walzen-Stopp, Wertung, Auszahlung, Laden, Packs, Endlos, Prestige, Speichern
src/art/icons.tsx    Vektor-Icons (Symbole, Relikte, Ringe) im 4-Ton-Stil über CSS-Variablen
src/components/      Play (Automat, Wertungs-Animation, Ringband), Shop (Laden, Packs, Dialoge, Tasche),
                     Menu (Automat-Wahl, Stufe, Sieg, Anleitung), Info (Lang-Drück-Infos), Settings, common
src/App.tsx          useReducer + Autosave nach JEDER Aktion, Effekte (Sound, Wackeln, Popups), Musik, Zurück-Taste
```

- Alle Regeln im reinen Reducer → testbar, deterministisch; ungültige Aktionen ändern nichts.
- Walzen-Animation läuft in der Oberfläche (requestAnimationFrame, Position als Kommazahl). Beim Antippen wird die nächste Position bestimmt und als `stopReel {reel, pos}` an die Engine geschickt; die Walze rastet mit Federeffekt ein. Ein unterbrochener Dreh (App geschlossen) läuft beim Öffnen weiter.
- Die Engine liefert je Dreh `steps` (Symbol, Kette, Info, Ring) mit laufenden Punkten/Multi; die Oberfläche spielt sie nacheinander ab (Antippen überspringt). Sounds/Wackeln aus Engine-Events warten bis zum Ende dieser Animation.

## 3. Stil: Gameboy modern

4-Ton-Palette #0f380f / #306230 / #8bac0f / #9bbc0f (+ Leuchtton #d9f08a), Schrift Rubik (Logo Press Start 2P). Walzenfenster als helles LCD mit Punktraster, Rest dunkelgrün mit Glas-Panels. Scharfe Vektor-Icons statt Pixel-Sprites. Animationen: Walzen-Unschärfe beim Drehen, Einrast-Feder, Symbol-Pop, Ketten-Leuchten, schwebende Werte, hochzählende Zahlen, Funken, Bildschirmwackeln, Glanz-Effekt auf Knöpfen. Querformat erzwungen (Hinweis im Hochformat).

## 4. Regeln

- **Lauf:** 8 Akte × 3 Ebenen (Kleine / Große / Boss-Ebene) = 24 Ebenen. Danach Auszahlen (Prestige, nächste Stufe frei) oder Endlos.
- **Ebene:** Ziel `60 · 2.15^(Akt−1) · [1 / 1.5 / 2.2] · (1 + 0.2·Stufe)` (ab Akt 9 ×3 je Akt), 4 Drehs (+Ersatzdreh, +Herzschlag, −Knappe Zeit, −1 im Boss ab Stufe 6).
- **Ausbau:** Start mit 3 Walzen und 1 Gewinnlinie (Mitte). Im Laden: Walze +1 (12 G, +8 je weiterer, max. 5; Kopie einer eigenen Walze) und Gewinnlinie (6 G, +4 je weiterer; Reihenfolge Oben, Unten, Diagonale ↘, Diagonale ↗, Tal V, Dach Λ). Jede Linie wird einzeln mit allen Ringen gewertet, die Ergebnisse werden addiert. Herz-Bonus max. +1 Dreh je Dreh.
- **Dreh:** alle Walzen laufen langsam (2 Felder/s, +0.18 je Akt; Zeitlupe −25%, Turbo ×2). Antippen einer Walze oder „Stopp“ (nächste von links) hält sie an.
- **Wertung (mittlere Linie):** Jedes Symbol gibt Punkte; Ketten aus n gleichen Nachbarn zählen jedes Symbol n-fach und geben +2/+4/+8/+12 Multi (2er–5er). Regenbogen passt zu allem, Nieten trennen. Ergebnis = Punkte × Multi, danach Ringe links → rechts (+Punkte, +Multi, ×Multi).
- **Belohnung:** 3/4/5 Gold (ab Stufe 2 −1) + 1 je übrigem Dreh + Zinsen 1 je 5 Gold (max. 5, Sparschwein 10).
- **Laden:** 2 Ringe, 1 Relikt, 2 Booster-Packs (Symbol/Ring/Relikt, 1 aus 3), Dienste Feld entfernen (3), Symbol schleifen +50% (5), Ringplatz (10 + 5 je weiterem). Neu würfeln 3 G (+1 je Mal). Ringe verkaufen (halber Preis) und verschieben.
- **Meta:** Splitter = ⌊1.5·Ebene⌋ (+15 bei Sieg, +Endlos-Ebenen, +2 je Stufe) → Automaten freischalten; Stufen 0–8.
- **Spielstand:** Version 7 (v6-Läufe aus Build 11 werden übernommen und bekommen die Mittellinie). Ältere Stände (Kampf-Version) behalten Splitter, Läufe und Prestige; der laufende Lauf wird verworfen.

## 5. Inhalte (aus dem Code generiert)

### Symbole (14)

- **Kirsche** — 3 Punkte.
- **Zitrone** — 4 Punkte.
- **Glocke** — 6 Punkte.
- **BAR** — 10 Punkte.
- **Sieben** — 7 Punkte. 3er-Kette oder länger: JACKPOT, Multi ×2.
- **Klee** — 2 Punkte und +1 Multi.
- **Münze** — 1 Punkt und +1 Gold.
- **Diamant** — 2 Punkte und +2 Multi.
- **Stern** — Multi ×1.5.
- **Regenbogen** — Passt zu jedem Symbol und verbindet Ketten. Zählt wie das Symbol der Kette.
- **Herz** — 2 Punkte. In einer Kette (2+): +1 Dreh in dieser Ebene (max. 1 je Dreh).
- **Bombe** — 15 Punkte, explodiert danach: wird von der Walze entfernt.
- **Schädel** — −5 Punkte, aber Multi ×2.
- **Niete** — Nichts. Unterbricht Ketten.

### Automaten (6)

- **Klassiker** (frei, 3 Walzen) — Kirschen, Zitronen, Glocken. Der ehrliche Einarmige.
- **Juwelier** (6 Splitter, 3 Walzen, Relikt Glücksmünze) — Diamanten bringen Multi, Münzen füllen die Kasse.
- **Glückspilz** (10 Splitter, 3 Walzen, Ring Kleeblattring) — Klee und Sieben. Jagt den Jackpot.
- **Sternwarte** (15 Splitter, 3 Walzen, Relikt Sternkarte) — Sterne multiplizieren, Regenbogen verbinden.
- **Sprengmeister** (22 Splitter, 3 Walzen) — Bomben: riesige Punkte, die sich selbst verbrauchen.
- **Totenkopf** (30 Splitter, 3 Walzen, Ring Paarring) — Schädel verdoppeln den Multi – zum Preis von Punkten.

### Relikte (21)

- **Gewöhnlich:** Zeitlupe (Walzen drehen 25% langsamer.); Lupe (Jedes Symbol auf der Linie +1 Punkt.); Kirschkern (Kirschen +3 Punkte.); Zitronenpresse (Zitronen +4 Punkte.); Klöppel (Glocken +5 Punkte.); Glücksmünze (Münzen geben +1 Gold extra.)
- **Selten:** Ersatzdreh (+1 Dreh in jeder Ebene.); Sparschwein (Zinsen bis 10 statt 5 Gold.); Schleifstein (Diamanten +1 Multi.); Sternkarte (Sterne ×1.75 statt ×1.5.); Totenmaske (Schädel ziehen keine Punkte ab.); Rabattmarke (Laden 25% günstiger.)
- **Episch:** Zünder (Bomben bleiben auf der Walze.); Extra-Walze (+1 Walze (max. 5) – Kopie einer deiner Walzen.); Manipulierter Automat (Jackpot schon ab einer 2er-Kette Sieben.); Ringkasten (+1 Ringplatz.); Wildes Herz (Jeder Regenbogen auf der Linie +2 Multi.); Magnet (Stoppt eine Walze 1 Feld neben dem Symbol der linken Nachbarin, rastet sie dort ein.)
- **Mythisch:** Spielerkrone (Multi ×2.); Aufsteigender Stern (Jeder Jackpot: dauerhaft Multi ×1.1.); Schwarzes Loch (Nieten werden zu Regenbogen.)

### Ringe (30)

- **Gewöhnlich (5 G):** Kupferreif (+20 Punkte.); Eisenreif (+4 Multi.); Kirschring (+3 Multi je Kirsche auf der Linie.); Zitronenring (+15 Punkte je Zitrone auf der Linie.); Glockenring (+3 Multi je Glocke auf der Linie.); Münzring (+1 Gold und +8 Punkte je Münze auf der Linie.); Paarring (+6 Multi, wenn eine Kette auf der Linie liegt.); Kleeblattring (+2 Multi je Klee auf der Linie.); Eröffner (Multi ×2 beim ersten Dreh jeder Ebene.); Nietenfresser (+15 Punkte je Niete – Trostpreis.)
- **Selten (7 G):** Schlussglocke (Multi ×3 beim letzten Dreh einer Ebene.); Drillingsring (Multi ×2 bei einer Kette aus 3 oder mehr.); Bunter Reif (+2 Multi je verschiedenem Symbol auf der Linie.); Goldring (+1 Multi je 5 Gold, das du besitzt.); Diamantband (+4 Multi je Diamant auf der Linie.); Siebenerring (Multi ×7, wenn mindestens 2 Sieben auf der Linie liegen.); Zockerring (Münzwurf: Multi ×3 oder ×0.5.); Wachsender Reif (Startet bei +1 Multi, wächst nach jeder geschafften Ebene um +1.); Sammlerring (+15 Punkte je geöffnetem Booster-Pack.)
- **Episch (9 G):** Glaskanone (Multi ×3. 1 zu 6: zerbricht nach einer geschafften Ebene.); Echoring (Kopiert den Ring links daneben.); Spiegelring (Kopiert den Ring rechts daneben.); Leerenreif (Multi ×(1 + 1 je freiem Ringplatz).); Goldener Schnitt (Multi ×1.6 je Ring links davon.); Volltreffer (Multi ×5, wenn die ganze Linie eine einzige Kette ist.); Herzschlag (+1 Dreh in jeder Ebene.)
- **Mythisch (12 G):** Ewigkeitsreif (Multi ×1.5, +0.5 je geschaffter Boss-Ebene.); Königsring (Multi ×2 je mythischem Ring (auch sich selbst).); Singularität (Quadriert den Multi-Faktor aller Ringe links davon.); Phönixreif (Scheiterst du an einer Ebene, gilt sie als geschafft. Der Ring verbrennt.)

### Boss-Regeln (6)

- **Turbo** — Walzen drehen doppelt so schnell.
- **Nietenflut** — Jede Walze bekommt 2 Nieten dazu.
- **Verbot** — Ein Symbol zählt in dieser Ebene nichts.
- **Ringsperre** — Der erste Ring ist ausgeschaltet.
- **Knappe Zeit** — 1 Dreh weniger.
- **Halbe Ketten** — Ketten geben nur halben Multi.

## 6. Lang drücken = Info

Symbole, Walzen (Inhalt mit Anteilen), Ringe, Relikte, Laden-Angebote, Pack-Optionen, Automaten, Boss-Regel und Stufe zeigen nach 420 ms Halten ein Info-Fenster (`components/Info.tsx`); kurzes Antippen bleibt normal. Android-Zurück schließt es zuerst.

## 7. Updates & Einstellungen

- Build-Nummer wird beim CI-Build eingebrannt (`APP_BUILD` = GitHub-Run-Nummer → `__APP_BUILD__`, Android `versionCode`/`versionName 1.0.<Nr>` → APK installiert sich als Update über die alte).
- Beim Start (abschaltbar) fragt die App `api.github.com/repos/<repo>/releases` ab; neuester Tag `apk-build-<Nr>` > installierter Build → Dialog „UPDATE VERFÜGBAR!“ mit Release-Notizen (= Commit-Nachricht) und Download-Button (APK-Link). „Später“ blendet diesen Build aus.
- Nach Installation eines neuen Builds: einmaliger Hinweis „AKTUALISIERT AUF BUILD N ✓“.
- ⚙ EINSTELLUNGEN (Menü + Kopfzeile, Badge bei neuem Update): installierte Version, letzte Prüfung, „Nach Updates suchen“, Release-Notizen, Auto-Check an/aus, Ton an/aus. Speicher: `reelrogue.settings`.
- Repository ist öffentlich → Releases ohne Login abrufbar. Kein Token in der APK (Sicherheit). Wäre das Repo privat, zeigt die App „Releases nicht erreichbar“.

**In-App-Update (ab Build 8):** Natives Plugin `AppUpdaterPlugin.java` lädt die APK (nur von `github.com/dayplayer100-boop/SlotAndDiceRoguelike/releases/download/…`) in den App-Cache und öffnet per FileProvider den Android-Installer; Berechtigung `REQUEST_INSTALL_PACKAGES`, beim ersten Mal öffnet die App die Einstellung „Apps aus dieser Quelle zulassen“. JS-Seite: `src/system/updater.ts`, Knopf „JETZT AKTUALISIEREN“ im Update-Fenster und in den Einstellungen (Browser: weiterhin Download-Link). Voraussetzung: alle CI-APKs sind mit demselben Schlüssel signiert → `android/keystore/reelrogue-debug.jks` (Debug-Schlüssel, Passwort `android`, bewusst im Repo). Builds bis 7 hatten zufällige CI-Schlüssel → einmalig Build 7 deinstallieren und Build 8 installieren.

## 8. Musik

Prozedurale Chiptune-Engine (`src/game/music.ts`, WebAudio, keine Audiodateien): Lead (25%-Puls mit Vibrato/Echo), Bass (Dreieck), Arpeggio (12.5%-Puls), Drums (Kick, Snare, Hi-Hat aus Rauschen). Lookahead-Sequencer (25 ms Takt, 150 ms Vorlauf).
Vier eigene Tracks mit Teilen A/B/C und Arrangement von ~1–1,5 Min.; jeder zweite Durchlauf variiert (Echo-Stimme eine Oktave tiefer, Arpeggio-Richtung/Oktave), Drum-Fills am Teilende → ~2–3 Min. bis zur exakten Wiederholung.
- „Neonwalzen“ (Menü, 112 BPM, a-Moll) · „Dolchhagel“ (Ebene, 138 BPM, e-Moll) · „Die Bank gewinnt immer“ (Boss-Ebene, 150 BPM, d-Moll) · „Hinterzimmer“ (Laden/Packs, 96 BPM, Swing-Lounge).
- Automatischer Trackwechsel mit Ausblenden; Start nach erster Berührung (Autoplay-Regeln); Pause, wenn die App im Hintergrund ist.
- Einstellungen: Musik an/aus, Lautstärke Leise/Mittel/Laut, Anzeige des laufenden Tracks; Soundeffekte getrennt schaltbar.

## 9. Balancing

Bot-Simulation (`tests/engine.test.ts`, 6 Automaten × 6 Seeds, wählt beim Stoppen das beste Symbol im Bereich ±1 Feld um eine zufällige Landestelle, kauft das erste bezahlbare Angebot): erreichte Ebene Ø 11–16 von 24 (Klassiker 11.5, Juwelier 15.8, Glückspilz 12.2, Sternwarte 14.3, Sprengmeister 14.0, Totenkopf 13.7; Bot kauft auch Linien/Walzen). Mit Bereich ±2 Ø 15–17.5. Ziel: Sieg braucht guten Aufbau und Timing.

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
