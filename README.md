# Reel Rogue 🎰🗡️🎲

Portrait mobile roguelike: roll dice, spin combat slot reels, chain Daggers into barrages, draft booster packs, prestige.
React + Vite + Tailwind + Capacitor (Android).

```sh
npm ci && npm run dev          # play in the browser
npm test && npm run build      # tests + production build
npx cap sync android && cd android && ./gradlew assembleDebug   # debug APK (Node ≥ 24, JDK 21, Android SDK)
```

Every push builds a debug APK via GitHub Actions (artifact + pre-release). Details: [DEVELOPMENT_PROTOCOL.md](DEVELOPMENT_PROTOCOL.md).
