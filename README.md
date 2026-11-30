<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/b2c80511-d4a6-4bfe-8cf4-d9caf4c21ee7

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Build an Android APK

**Prerequisites:** Node.js and Android Studio with the Android SDK installed.

1. Install dependencies: `npm install`
2. Build the web app: `npm run build`
3. Sync the Android project: `npm run android:sync`
4. Open it in Android Studio: `npm run android:open`
5. In Android Studio, select **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.
The app requests BLE access when connecting and only reports a connection after
connecting to a device named `VECTOR` (case-insensitive). In **Navigation**,
grant Android's Notification access and select the apps to relay. Supported
sources are Google Maps, Mappls, OsmAnd, and Waze. Parsed left/right/straight
directions are sent using `NAV:<direction>|<distance-m>|<ETA>|--|<time>` to the
ESP32 service `4fafc201-1fb5-459e-8fcc-c5c9c331914b`, characteristic
`beb5483e-36e1-4688-b7f5-ea07361b26a8`.

The app also accepts `.pmtiles` files in its picker, but the supplied ESP32
sketch has no map-file receiver, SD-card map reader, or GPS rendering yet.
Standalone offline navigation therefore still requires firmware support. For
direction messages larger than the default BLE payload, configure the ESP32
sketch with `BLEDevice::setMTU(185)`.
