# Reel Rogue 🎰

Score-Roguelike am Spielautomaten im Querformat (Gameboy-Look, modern animiert, komplett auf Deutsch): Walzen per Antippen stoppen, Punkte × Multi, Ebenen mit Punktezielen, Ringe, Relikte, Booster-Packs, Endlosmodus, Prestige.
React + Vite + Tailwind + Capacitor (Android).

```sh
npm ci && npm run dev          # im Browser spielen
npm test && npm run build      # Tests + Produktions-Build
npx cap sync android && cd android && ./gradlew assembleDebug   # Debug-APK (Node ≥ 24, JDK 21, Android SDK)
```

Jeder Push baut per GitHub Actions eine Debug-APK (Artefakt + Pre-Release). Details: [DEVELOPMENT_PROTOCOL.md](DEVELOPMENT_PROTOCOL.md).
