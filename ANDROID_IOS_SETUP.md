# The Green Basket — Firebase, Android APK & iPhone Setup Guide

## 1. Connect Your Live Firebase Project

The app ships in **Local Demo Mode** (persistent `localStorage` with full atomic/idempotent transaction engine) so every feature works immediately without credentials.

To connect your own Firebase project (Spark/free plan works — no Cloud Functions or paid billing required):

1. Copy `.env.example` to `.env.local` and fill in your Firebase Web App credentials:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
2. Enable **Authentication → Google** and **Phone (+91)** in the Firebase Console.
3. Deploy security rules and indexes (free tier):
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
4. Preserve all existing collections (`users`, `categories`, `products`, `orders`, `topUps`, `walletTransactions`, `purchases`, `expenses`, `notifications`, `auditLogs`, `settings`).

> **Important Security Note**: For production live money handling, enforce wallet credits, deductions, and refunds using Firestore batched transactions / trusted server endpoints (or Cloud Functions once billing is explicitly approved).

---

## 2. Android Application & Signed Release APK (Capacitor)

The Capacitor Android project lives in `android/`.

### Build a Debug APK
```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```
Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`

### Build a Signed Release APK (Keep Keystore Secure!)
1. Generate an upload keystore **outside** the repository:
   ```bash
   keytool -genkey -v -keystore ~/green-basket-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias greenbasket
   ```
2. Open `android/` in Android Studio → **Build → Generate Signed Bundle / APK**, OR configure `android/key.properties` (never commit `*.jks` or `key.properties` to Git!).
3. Run:
   ```bash
   cd android && ./gradlew assembleRelease
   ```
4. For Firebase Phone Auth & Google Sign-In on Android, add your release/debug **SHA-1 and SHA-256** fingerprints in Firebase Console → Project Settings → Android App, and download `google-services.json` into `android/app/`.

---

## 3. iPhone Support (PWA & Future Native iOS Build)

- **Immediate iPhone Use (Safari PWA)**:
  - Open the deployed HTTPS URL in Safari on iPhone.
  - Tap **Share → Add to Home Screen**.
  - Runs standalone with full iOS safe-area insets (`viewport-fit=cover`, `env(safe-area-inset-*)`), `apple-touch-icon.png`, and responsive bottom navigation.
- **Future Native iOS Build**:
  - On a macOS machine with Xcode:
    ```bash
    npm install @capacitor/ios
    npx cap add ios
    npx cap sync ios
    npx cap open ios
    ```
  - Sign with your Apple Developer account in Xcode. No IPA or App Store build is claimed unless actually built on macOS.
