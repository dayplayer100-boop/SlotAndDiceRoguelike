# Reel Rogue — Spielübersicht (Stand Build 12+)

Repo: https://github.com/dayplayer100-boop/SlotAndDiceRoguelike (öffentlich) · Plattform: Android (Capacitor) + Browser · Sprache: Deutsch · Stil: Gameboy modern, Querformat.

## 1. Spielidee

Score-Roguelike an einem Spielautomaten: Jede Ebene hat ein Punkteziel und wenige Drehs. Die Walzen drehen langsam, du stoppst jede per Antippen. Die mittlere Linie wird gewertet – Punkte × Multi. Zwischen den Ebenen baust du im Laden deinen Automaten aus: neue Symbole auf die Walzen, Ringe (Multiplikator-Kette links → rechts), Relikte (passive Regeln), Felder entfernen, Symbole schleifen. 24 Ebenen in 8 Akten, danach Endlos oder Auszahlen.

## 2. Regeln

- **Lauf:** 8 Akte × 3 Ebenen (Kleine / Große / Boss-Ebene) = 24 Ebenen. Danach Auszahlen (Prestige, nächste Stufe frei) oder Endlos.
- **Ebene:** Ziel `60 · 2.15^(Akt−1) · [1 / 1.5 / 2.2] · (1 + 0.2·Stufe)` (ab Akt 9 ×3 je Akt), 4 Drehs (+Ersatzdreh, +Herzschlag, −Knappe Zeit, −1 im Boss ab Stufe 6).
- **Ausbau:** Start mit 3 Walzen und 1 Gewinnlinie (Mitte). Im Laden: Walze +1 (12 G, +8 je weiterer, max. 5; Kopie einer eigenen Walze) und Gewinnlinie (6 G, +4 je weiterer; Reihenfolge Oben, Unten, Diagonale ↘, Diagonale ↗, Tal V, Dach Λ). Jede Linie wird einzeln mit allen Ringen gewertet, die Ergebnisse werden addiert. Herz-Bonus max. +1 Dreh je Dreh.
- **Dreh:** alle Walzen laufen langsam (2 Felder/s, +0.18 je Akt; Zeitlupe −25%, Turbo ×2). Antippen einer Walze oder „Stopp“ (nächste von links) hält sie an.
- **Wertung (mittlere Linie):** Jedes Symbol gibt Punkte; Ketten aus n gleichen Nachbarn zählen jedes Symbol n-fach und geben +2/+4/+8/+12 Multi (2er–5er). Regenbogen passt zu allem, Nieten trennen. Ergebnis = Punkte × Multi, danach Ringe links → rechts (+Punkte, +Multi, ×Multi).
- **Belohnung:** 3/4/5 Gold (ab Stufe 2 −1) + 1 je übrigem Dreh + Zinsen 1 je 5 Gold (max. 5, Sparschwein 10).
- **Laden:** 2 Ringe, 1 Relikt, 2 Booster-Packs (Symbol/Ring/Relikt, 1 aus 3), Dienste Feld entfernen (3), Symbol schleifen +50% (5), Ringplatz (10 + 5 je weiterem). Neu würfeln 3 G (+1 je Mal). Ringe verkaufen (halber Preis) und verschieben.
- **Meta:** Splitter = ⌊1.5·Ebene⌋ (+15 bei Sieg, +Endlos-Ebenen, +2 je Stufe) → Automaten freischalten; Stufen 0–8.
- **Spielstand:** Version 6. Ältere Stände (Kampf-Version) behalten Splitter, Läufe und Prestige; der laufende Lauf wird verworfen.

## 3. Ablauf am Bildschirm

1. **Menü:** Automat wählen (6, per Splitter freischaltbar), Stufe 0–8, „Neuer Lauf“. Laufender Lauf: „Weiter“.
2. **Ebene:** Banner mit Ziel → „Dreh“ → Walzen antippen (oder „Stopp“) → Wertung läuft Schritt für Schritt ab (Symbole, Ketten, Ringe, Gesamt) → Punkte steigen.
3. **Ebene geschafft:** Auszahlung kassieren → Laden → „Weiter ▶“.
4. **Ziel verfehlt:** Bilanz (Ebene, bester Dreh, höchster Multi, Jackpots, Gold, Splitter) → Menü.
- Autosave nach jeder Aktion; lange drücken zeigt überall Infos; Tasche zeigt Walzen, Ringe, Relikte.

## 4. Stil: Gameboy modern

4-Ton-Palette #0f380f / #306230 / #8bac0f / #9bbc0f (+ Leuchtton #d9f08a), Schrift Rubik (Logo Press Start 2P). Walzenfenster als helles LCD mit Punktraster, Rest dunkelgrün mit Glas-Panels. Scharfe Vektor-Icons statt Pixel-Sprites. Animationen: Walzen-Unschärfe beim Drehen, Einrast-Feder, Symbol-Pop, Ketten-Leuchten, schwebende Werte, hochzählende Zahlen, Funken, Bildschirmwackeln, Glanz-Effekt auf Knöpfen. Querformat erzwungen (Hinweis im Hochformat).

## 5. Inhalte (aus dem Code)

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
