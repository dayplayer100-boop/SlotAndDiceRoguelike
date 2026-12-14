# Reel Rogue 🎰🗡️🎲

Mobile-Roguelike im Querformat (16-Bit-Pixel-Art, komplett auf Deutsch): Würfeln, Kampf-Slotwalzen drehen, Dolche zu Hageln verketten, Booster-Packs draften, Ringe kombinieren, Endlosmodus, Prestige.
React + Vite + Tailwind + Capacitor (Android).

```sh
npm ci && npm run dev          # im Browser spielen
npm test && npm run build      # Tests + Produktions-Build
npx cap sync android && cd android && ./gradlew assembleDebug   # Debug-APK (Node ≥ 24, JDK 21, Android SDK)
```

Jeder Push baut per GitHub Actions eine Debug-APK (Artefakt + Pre-Release). Details: [DEVELOPMENT_PROTOCOL.md](DEVELOPMENT_PROTOCOL.md).
