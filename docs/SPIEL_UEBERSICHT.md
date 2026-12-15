# Reel Rogue — Spielübersicht (Stand Build 13+)

Repo: https://github.com/dayplayer100-boop/SlotAndDiceRoguelike (öffentlich) · Plattform: Android (Capacitor) + Browser · Sprache: Deutsch · Stil: Gameboy modern, Querformat.

## 1. Spielidee

Score-Roguelike an einem Spielautomaten: Der Automat dreht dir eine Hand aus 8 Symbolen aus deinem Vorrat. Du wählst bis zu 5 und legst Kombos (Paar, Drilling, Volles Haus, Bunte Reihe …) – Punkte × Multi. Jede Ebene hat ein Punkteziel und 4 Spielzüge; schwache Symbole kannst du neu drehen. Zwischen den Ebenen baust du im Laden aus: Ringe (Multiplikator-Kette links → rechts), Relikte (passive Regeln), Baupläne (Kombos verbessern), neue Symbole, Symbole entfernen/schleifen, größere Hand. 24 Ebenen in 8 Akten, danach Endlos oder Auszahlen.

## 2. Regeln

- **Lauf:** 8 Akte × 3 Ebenen (Kleine / Große / Boss-Ebene) = 24 Ebenen. Danach Auszahlen (Prestige, nächste Stufe frei) oder Endlos.
- **Ebene:** Ziel `150 · 2.3^(Akt−1) · [1 / 1.5 / 2.1] · (1 + 0.2·Stufe)` (ab Akt 9 ×3 je Akt), 4 Spielzüge (+Ersatzzug, +Herzschlag, −Knappe Zeit, −1 im Boss ab Stufe 6), 3 Neu-Drehs.
- **Hand:** Der Automat teilt 8 Symbole aus deinem Vorrat aus (Stapel wird gemischt, Ablage wird neu gemischt, wenn er leer ist). Bis zu 5 wählen → „Spielen“ (wertet) oder „Neu drehen“ (ersetzt sie, kostet einen Neu-Dreh). Danach wird auf Handgröße aufgefüllt.
- **Wertung:** Höchste passende Kombo zählt (Einzeln → Fünfling, siehe Liste). Punkte = Kombo-Basis + Punkte der wertenden Symbole; Multi = Kombo-Multi + Symbol-Multi, dann ×-Effekte. Ergebnis = Punkte × Multi, danach Ringe links → rechts (+Punkte, +Multi, ×Multi). Regenbogen ist Joker, Nieten zählen nie.
- **Gruppen:** Süß (Kirsche, Zitrone, Herz), Glück (Sieben, Klee, Stern), Schatz (Münze, Diamant, Glocke, BAR), Gefahr (Bombe, Schädel) → Kombo „Sammlung“.
- **Belohnung:** 3/4/5 Gold (ab Stufe 2 −1) + 1 je übrigem Spielzug + Zinsen 1 je 5 Gold (max. 5, Sparschwein 10).
- **Laden:** 2 Ringe, 1 Relikt, 1 Bauplan (Kombo-Stufe +1, 4 G), 1 Pack (Symbol 4 / Ring 6 / Relikt 8 / Bauplan 5 G; 1 aus 3), Dienste Symbol entfernen (3, Vorrat min. 10), Symbol schleifen +50% (5), Handgröße +1 (10 G +6 je weiterer, max. 10), Ringplatz (10 + 5 je weiterem). Neu würfeln 3 G (+1 je Mal). Ringe verkaufen (halber Preis) und verschieben.
- **Meta:** Splitter = ⌊1.5·Ebene⌋ (+15 bei Sieg, +Endlos-Ebenen, +2 je Stufe) → Automaten freischalten; Stufen 0–8.
- **Spielstand:** Version 8. Ältere Stände (Walzen-Version) behalten Splitter, Freischaltungen, Läufe und Prestige; der laufende Lauf wird verworfen.

## 3. Ablauf am Bildschirm

1. **Menü:** Automat wählen (6, per Splitter freischaltbar), Stufe 0–8, „Neuer Lauf“. Laufender Lauf: „Weiter“.
2. **Ebene:** Banner mit Ziel → Hand wird ausgeteilt → Symbole antippen (Kombo-Vorschau zeigt Name, Stufe, Punkte × Multi) → „Spielen“ oder „Neu drehen“ → Wertung läuft Schritt für Schritt ab (Kombo, Symbole, Ringe, Gesamt).
3. **Ebene geschafft:** Auszahlung kassieren → Laden → „Weiter ▶“.
4. **Ziel verfehlt:** Bilanz → Menü.
- Autosave nach jeder Aktion; lange drücken zeigt überall Infos; Tasche zeigt Vorrat, Kombo-Stufen, Ringe, Relikte.

## 4. Stil: Gameboy modern

4-Ton-Palette #0f380f / #306230 / #8bac0f / #9bbc0f (+ Leuchtton #d9f08a), Schrift Rubik (Logo Press Start 2P). Symbol-Kärtchen als helles LCD, Rest dunkelgrün mit Glas-Panels. Scharfe Vektor-Icons statt Pixel-Sprites. Animationen: Austeil-Dreh, Einrasten, Anheben ausgewählter Symbole, Kombo-Banner, Symbol-Pop, schwebende Werte, hochzählende Zahlen, Funken, Bildschirmwackeln, Glanz-Effekt auf Knöpfen. Querformat erzwungen (Hinweis im Hochformat).

## 5. Inhalte (aus dem Code)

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
