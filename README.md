# Reel Rogue 🎰

Score-Roguelike am Spielautomaten im Querformat (Gameboy-Look, modern animiert, komplett auf Deutsch): Der Automat dreht eine Hand aus Symbolen, du legst Kombos (Paar, Drilling, Volles Haus …) für Punkte × Multi. Ebenen mit Punktezielen, Ringe, Relikte, Baupläne, Booster-Packs, Endlosmodus, Prestige.
React + Vite + Tailwind + Capacitor (Android).

```sh
npm ci && npm run dev          # im Browser spielen
npm test && npm run build      # Tests + Produktions-Build
npx cap sync android && cd android && ./gradlew assembleDebug   # Debug-APK (Node ≥ 24, JDK 21, Android SDK)
```

Jeder Push baut per GitHub Actions eine Debug-APK (Artefakt + Pre-Release). Details: [DEVELOPMENT_PROTOCOL.md](DEVELOPMENT_PROTOCOL.md).
