# Reel Rogue — Komplette Spielübersicht (Stand Build 4+)

Zweck: vollständige Beschreibung des aktuellen Spiels als Grundlage für das Design eines neuen Skill-/Progressionssystems.
Repo: https://github.com/dayplayer100-boop/SlotAndDiceRoguelike (öffentlich) · Plattform: Android (Capacitor) + Browser · Sprache: Deutsch · Stil: 16-Bit-Pixel-Arcade, Querformat.

## 1. Spielidee in einem Satz

Rundenbasiertes Roguelike-Deckbuilding ohne Karten: Statt Karten hat man **Würfel** (eigene Seiten) und **Slotwalzen** (eigene Symbol-Streifen). Jeder Zug: würfeln, Walzen drehen, Würfel nutzen oder in Walzen „einsetzen“ um Symbole zu erzwingen, dann die Gewinnlinie auslösen. Gleiche Nachbarsymbole bilden Ketten → Schaden, Block, Gold, Statuseffekte. Dazu Relikte (passiv), Ringe (Multiplikator-Pipeline links→rechts), Booster-Packs (Draft 1 aus 3), Karte mit Laden/Schmiede/Elite, 3 Akte + Endlosmodus, Prestige-Metaprogression.

Inspiriert von: Slay the Spire (Struktur, Absichten), Dice a Million / Balatro-artige Multiplikatoren, Slot-&-Dagger-artige Walzenkämpfe, Booster-Pack-Drafting.

## 2. Ablauf eines Laufs (Run)

1. **Menü:** Held wählen (14 Helden, 13 per Splitter freischaltbar), Aufstieg 0–10 wählen, „NEUER LAUF“.
2. **Kampf** (Ebene 1).
3. **Belohnung:** Gold + Gratis-Pack (normal: Würfel- oder Walzen-Pack; Elite: mythisches Pack; Boss: Relikt-Pack).
4. **Weggabelung:** Schwarzmarkt (Laden) / Rast & Schmiede / Weiterziehen.
5. **Pfad:** normaler Kampf oder Elite (Risiko, garantiert mythischer Booster). Jede 5. Ebene: Boss (erzwungen).
6. Nach Boss: Prestige nehmen (Lauf beenden, Splitter ×1.5) oder weiter. Nach dem Akt-3-Boss (Ebene 15): **Auszahlen & Prestige** (Splitter ×2) oder **Endlosmodus**.
7. Tod = Permadeath → Bilanz-Screen (Ebene, längste Kette, höchster Schaden, höchster MULTI, Krits, Schaden, Kills, Gold) → Splitter.
- Autosave nach **jeder** Aktion (localStorage). App kann jederzeit geschlossen werden.

## 3. Ein Kampfzug im Detail

- Zugbeginn: Würfel werden geworfen (2–4 Würfel, je 6 Seiten), alle Walzen drehen (3–5 Walzen). Ressourcen pro Zug: 1 Halten, 1 Stups, 1 Nachdreh (+ Relikte, − Flüche).
- **Würfel nutzen:** Seite wirkt sofort (z. B. 5 Schaden, 4 Block, +1 Stups).
- **Würfel einsetzen:** Würfel antippen → Walze antippen → diese Walze zeigt garantiert das Symbol der Würfelseite (ERZWUNGEN). Mit Relikt *Infusor* oder Seite *Infus* wird das Symbol dauerhaft der Walze hinzugefügt.
- **Halten:** Walze bleibt beim Nachdrehen stehen. **Stups:** Walze ±1 Position. **Nachdrehen:** alle nicht gehaltenen Walzen neu.
- **LOS!:** Gewinnlinie (mittlere Reihe) wird ausgewertet. Ketten ≥3 = Kritischer Ausbruch → Bonus-Auslösung (max. 2/Zug, Relikte erhöhen).
- **ZUG ENDE:** Gegner führt seine angezeigte Absicht aus (Angriff, Block, Angriff+Block, Schwäche, Blockade = Nieten in Walzen, Gift, Aufladen ×2, Heilung, Diebstahl von Gold). Gift tickt, Blutung/Frost sinken.

## 4. Schadens- und Wertelogik (Formeln)

- **Ketten:** gleiche Nachbarsymbole auf der Gewinnlinie. Joker verbinden Ketten (+0.5 Kombo, Wildes Herz +1.0). Nieten unterbrechen.
- **Kombo-Multiplikator:** 1 Symbol ×1 · 2 ×1.25 · 3 ×1.75 · 4 ×2.25 · 5 ×3.
- **Grundformel pro Kette:** Grundwert × Symbolstufe × Anzahl × (Kombo + Joker-Bonus). Symbolstufe: +50% pro Schmiede-Verschmelzung.
- **Reihenfolge:**
  1. **Additiv:** Kettenwerte + Kraft (pro Dolchtreffer) + Blutung (pro Treffer).
  2. **Multiplikativ (MULTI):** Zug-MULTI (×MULTI-Würfel, Stern-Würfel) × Dauer-MULTI (Aufsteigender Stern) × Spielerkrone ×2 × Goldene Kanone (1+Gold/100) × Schwäche 0.75 × Juwel-Ketten × Glücks-7-Jackpot × Supernova.
  3. **Ringe:** Pipeline links→rechts auf den Schadenspool. Ringe addieren (+X) oder multiplizieren (×X). Reihenfolge entscheidend (erst +, dann ×). Faktor skaliert jeden Treffer.
- **Dolchhagel:** ab 2 Dolchen: Treffer = n + ⌊Schärfe/2⌋, 50% durchdringend (Sägeklinge 100%). Schärfe baut sich durch Dolche/Augen auf und wird beim Hagel verbraucht.
- **Block** verfällt jeden Zug (Barrikade: 50% bleibt). Gegner-Block wird von „durchdringend“ ignoriert.
- **Echter Schaden** (Flamme, Bombe, Schädel, Glocke) ignoriert Block.
- **Statuseffekte am Gegner:** Gift (Schaden pro Gegnerzug, −1/Zug), Blutung (+Schaden pro Treffer, −1/Zug), Frost (−10% Gegnerschaden je Stapel, max. −60%, −1/Zug). Strudel multipliziert Gift & Blutung.
- **Am Spieler:** Schwäche (×0.75 Schaden), Gift.
- **Große Zahlen:** Anzeige 12.5K / 3.4M / 1.2B / T / Qa … / 1.0e36; intern auf 1e300 begrenzt, Treffer aggregiert (keine Hänger bei Milliarden).

## 5. Ressourcen & Wirtschaft

- **LP** (Start 48–70 je Held, +5 pro Vitalität-Stufe). Heilung: Herz/Mond-Symbole, Heil-Würfel, Trank im Laden, Rast (35%).
- **Gold:** Belohnung normal 12+2·Ebene+0–5, Elite 30+2·Ebene, Boss 60+2·Ebene. Münz-/Tiara-/Juwel-/7er-Symbole. Gegner können stehlen.
- **Laden (Schwarzmarkt):** Würfel-Booster 35, Walzen-Booster 30, Relikt-Booster 75, Ring-Booster 60, Würfel verbessern 45 (alle Seiten +1, Nieten→ANG 3), Walze ausdünnen 35 (Symbol entfernen), Trank 25 (30% Heilung), Extra-Würfel 90 (max. 4), Ringplatz 80 (+60% pro weiterem, max. 6), Ring-Sockel (2 Ringe direkt, 40/70/115/185 nach Seltenheit). Preise × (1 + 0.03·Ebene).
- **Rast & Schmiede (eine Wahl):** 35% heilen ODER zwei Würfel verschmelzen (beste Seite je Position +1) ODER 2 Kopien eines Symbols aus den Walzen einschmelzen → Symbol +50% Stärke für den Lauf (dünnt Walzen aus).
- **Booster-Packs:** immer „wähle 1 aus 3“ mit Folien-Aufreiß-Animation. Würfel-Pack (Würfelseite → auf welchen Würfel, welche Seite ersetzen), Walzen-Pack (1–2× Symbol → welche Walze), Relikt-Pack, Ring-Pack, Mythisches Pack (Epic/Mythic-Relikte). Pool-Stufe Bronze/Silber/Gold ist Metaprogression.

## 6. Meta-Progression (zwischen Läufen)

Neu (Build 6+): Casino-Lizenz (33 Knoten, 877 Splitter) und Helden-Meisterschaft St 1–5; im Lauf Stufen mit 48 Talenten, Skills/Ultimatives je Held, Set-Boni und 12 Evolutionen – Details in DEVELOPMENT_PROTOCOL.md §8d.


- **Prestige-Splitter** = ⌊Punkte/12 × (1 + 0.15·Aufstieg) × (Tod 1 / Prestige 1.5 / Auszahlung 2)⌋. Punkte = 10·Ebene + 4·Kills + 6·längste Kette + 30·Bosse + Gold/10 + 15 pro Endlos-Ebene.
- Ausgaben: Helden freischalten (12–90), Booster-Pool Silber 20 / Gold 45, Vitalität +5 LP (5 Stufen, 8+6·Stufe).
- **Aufstieg 0–10:** Gegner +12% LP/Stufe, +1 Schaden pro 2 Stufen, ab 3 teurerer Laden, ab 4 Niete auf jeder Walze, ab 5 −6 max. LP. Nächste Stufe wird durch Sieg/Prestige auf max. Stufe freigeschaltet.
- Statistiken: Läufe, beste Ebene, beste Kette, Prestige-Anzahl.
- **Es gibt KEIN Skill-System, keinen Talentbaum, keine Errungenschaften, keine dauerhaften Heldenlevel, keine Sammlung/Enzyklopädie, keine täglichen Herausforderungen.**

## 7. Endlosmodus

- Schleife = Akt − 2. Gegner-LP ×2.2^Schleife, Schaden ×1.35^Schleife, Block ×1.7^Schleife.
- Jede Schleife +1 zufälliger **Fluch** (stapelbar, 17 Arten, siehe unten). Endlos-Ebenen geben +15 Punkte.

## 8. Ringe (Kernsystem für Multiplikator-Builds)

- 4 Plätze (bis 6 kaufbar). Auslösung strikt links→rechts; Reihenfolge zwischen Zügen per ◀ ▶ änderbar; Verkauf zum halben Preis.
- Typen: flache Boni (+X / +X pro Treffer), bedingte Multiplikatoren (erste Auslösung, wenig LP, ungerade Würfelsumme, Blitz auf Linie …), Positions-Ringe (Goldener Schnitt ×1.618^Ringe links, Echo wiederholt linken Ring, Spiegel löst rechten vorab aus, Singularität quadriert bisherigen Ring-Faktor), wachsende Ringe (pro Stups, Pack, Krit, Kill, Boss), Risiko-Ringe (Glaskanone 15% Bruch, Blutpakt −2 LP, Zockerring 50/50), Leere-Ring (stark bei freien Plätzen) vs. Ouroboros (stark bei vielen Ringen).
- Jede Ring-Auslösung zeigt ein Popup (+12, ×4!, ECHO ×4!, SPIEGEL ×2!) mit 200 ms Kaskade, steigendem Ton und Screenshake.

## 9. Helden-Archetypen (Startausrüstung)

Jeder Held = Start-LP, Start-Gold, 2 Start-Würfel, 3–4 Start-Walzen, 0–2 Start-Relikte. Unterschiede sind nur die Startausstattung — **keine eigenen aktiven Fähigkeiten oder Skillbäume**.

## 10. Vollständige Inhaltslisten (aus dem Code)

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

## 11. UI / Juice / Technik

- Querformat-Arena: links Held + Würfelschale, Mitte Ringleiste + Slotautomat + Buttons, rechts Gegner + Absicht + LP + Status-Chips.
- Popups (KRIT!, KOMBO x3!, HAGEL 5 TREFFER, JACKPOT, STRUDEL), Partikel, Screenshake, Treffer-Blitz, Vibration, Chiptune-Sounds (stumm schaltbar), CRT-Scanlines, Folien-Pack-Aufreißen.
- Tasche: Ringleiste, Würfel, Walzen, Symbolstufen, Relikte, Flüche, Dauer-MULTI.
- Einstellungen: Version, Update-Check (GitHub-Releases), Auto-Check, Ton. In-App-Hinweis bei neuem Build.
- Technik: React 19 + TypeScript strict, reiner deterministischer Reducer mit Seed-RNG (gut testbar, 40 Unit-Tests), Capacitor 9 → Android-APK via GitHub Actions bei jedem Push.

## 12. Bekannte Schwächen / Lücken (Ansatzpunkte)

- Helden unterscheiden sich nur durch Startausrüstung; keine aktiven Fähigkeiten, keine Ultimates, keine Heldenlevel.
- Metaprogression flach: nur Helden, Pool-Stufe, Vitalität. Kein Langzeitziel nach ~10 Stunden.
- Keine Ereignisse/Zufallsbegegnungen auf der Karte, keine Schatztruhen, keine Quests, kein Boss-Rewards-Choice.
- Keine Synergie-Tags/Sets (z. B. „Feuer-Set“), keine Evolutionen (Relikt/Ring/Symbol verwandelt sich bei Bedingung).
- Keine Errungenschaften, keine Sammlung/Kodex, keine Tages-/Wochen-Herausforderungen, kein Seed-Teilen.
- Würfel-Upgrades simpel (+1); keine Würfel-Typen (z. B. goldener Würfel, gezinkter Würfel mit Gewichtung).
- Balancing per einfachem Bot geprüft (Ø Ebene 5–11 je Held), Endlos-Skalierung nach Ringen nicht erneut simuliert.
