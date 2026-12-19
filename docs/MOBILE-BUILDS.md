# Kapinda mobile builds

Capacitor packages the React frontend in the Android and iOS apps. Both apps use the deployed Spring Boot API. The proposed package and bundle identifier is `us.kapinda.app`. Confirm it before generating the projects. If Kapinda already has a store listing, use its existing identifier and signing setup to release an update.

## Production configuration

Copy `web/.env.example` to `web/.env.mobile.local`. Set `VITE_API_BASE_URL` to the public HTTPS URL of the production API, ending in `/api`, and fill in the production Firebase web configuration used for SMS login. Keep backend and provider credentials out of all `VITE_` variables. The website build uses `dist` and the mobile build uses `dist-mobile`.

On Render, append `https://localhost` and `capacitor://localhost` to `DELIVERY_ALLOWED_ORIGINS`, keeping the existing web origins. Redeploy the backend before testing native API calls. These origins come from the Capacitor configuration.

For Android push, register `us.kapinda.app` in the same Firebase project used by the backend and save its `google-services.json` in `web/android/app` before building. Deploy the backend with Android FCM message support before testing push. Sign in, enable notifications from the bell screen, then verify an order update while the app is in the background and tap the notification to open its destination.

## Generate the native projects

From `web`, with Node.js 22 or later and npm registry access, run:

```sh
npm ci
npm install @capacitor/core@8 @capacitor/android@8 @capacitor/ios@8
npm install --save-dev @capacitor/cli@8
npm run build:mobile
npx cap add android
```

On macOS, from the same directory, run `npx cap add ios`. Run each `cap add` once and commit the package changes, lockfile, and generated native projects. After subsequent React or native dependency changes, run `npm run build:mobile` and `npx cap sync` before opening the native IDE.

## Build and verify

| Platform | Build | Release output |
|---|---|---|
| Android | In Android Studio, install SDK 36, open with `npx cap open android`, and verify `targetSdkVersion` is at least 36. Set `versionName` to `1.0.0` and `versionCode` to `1` for a new listing. Run a device build, then use **Build → Generate Signed Bundle / APK → Android App Bundle** with your upload key. | Signed `.aab` |
| iOS | On a Mac or macOS build runner, use Xcode 26 or later with the iOS 26 SDK. Open with `npx cap open ios`. Set Version to `1.0.0` and Build to `1` for a new listing. Select the Apple Developer team when available, then use **Product → Archive** and distribute from Organizer. | Xcode archive and App Store distribution build |

Before signing or uploading, replace the native template icons and splash screens with Kapinda branding. Verify on real devices that the app launches, loads stores, signs in by SMS, saves a delivery location, calculates delivery fees, and completes an agreed test order. Test Arabic and English, permission prompts, and opening Google Maps. Web push uses the browser service worker. Native iOS push still needs APNs integration. Keep the Android upload key, Apple signing credentials, and provisioning profiles out of Git.
