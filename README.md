# VectorLink

VectorLink is a motorcycle navigation project. Its Android companion app
relays navigation directions from phone notifications to an ESP32 display over
Bluetooth Low Energy (BLE).

## Project idea

Motorcycle handlebar mounts expose phones to engine and road vibration. On
some phones, prolonged vibration can damage camera stabilization or autofocus
hardware, and repairs can be expensive. VectorLink aims to let riders keep
their phone stowed and show directions on a dedicated handlebar-mounted
display instead. This avoids the need to mount the phone for navigation and
reduces its exposure to that source of vibration; it is not a guarantee against
all device damage.

The longer-term goal is a standalone mode for when the phone is unavailable or
its battery is depleted: store an offline map on the device's SD card and use
a GPS module to show the motorcycle's position on that map. The target
hardware is an ESP32 with a 2.8-inch 320x240 TFT, microSD slot, and NEO-6M GPS
module.

## Current status

Phone notification relay is implemented. Standalone offline maps are a planned
feature and are not implemented yet; offline route calculation is not claimed.

## Download

[Download the VectorLink v1.0.0 debug APK](https://github.com/Rasarit/PROJECT-VECTORLINK/releases/download/v1.0.0/app-debug.apk)
or browse [all releases](https://github.com/Rasarit/PROJECT-VECTORLINK/releases).

The APK is debug-signed for testing and is not a Play Store production build.
Android may ask you to allow installation from the browser or file manager
where you opened the APK.

After installing:

1. Open **Navigation** and grant VectorLink Android's **Notification access**.
2. Select the navigation apps whose directions should be relayed.
3. Connect to the BLE device advertising as `VECTOR`.
4. Start navigation in a selected app.

## Navigation notification relay

VectorLink reads navigation guidance from Android notifications; it does not
read the navigation app's screen or use a private app API. Android requires
the rider to grant VectorLink **Notification access** in system settings.
Notifications are filtered against the navigation sources selected in the app,
so unrelated apps are ignored.

Supported sources and Android package IDs:

| Navigation app | Android package |
| --- | --- |
| Google Maps | `com.google.android.apps.maps` |
| Waze | `com.waze` |
| OsmAnd (OpenStreetMap-based) | `net.osmand`, `net.osmand.plus` |
| Mappls | `com.mmi.maps` |

OpenStreetMap is a map-data project, not one Android navigation app. The
current OSM-based integration is OsmAnd; another OSM app is not automatically
supported unless it posts usable turn instructions and is added to the app's
package allowlist.

When a selected app posts a notification, VectorLink reads its title, text,
expanded text, and text lines on the phone. The parser looks for left, right,
straight/continue, and U-turn instructions. It converts a recognized distance
in kilometres, miles, metres, or feet to whole metres, extracts an ETA when
one is present, and formats the notification time. Missing distance or ETA is
sent as `--`; speed is currently always `--`.

If VectorLink is connected to the BLE device named `VECTOR`, it sends the
compact `NAV:` message described below. The ESP32 firmware currently displays
left, right, and straight instructions; U-turns are detected but not sent
because the supplied sketch cannot render them. Notification formats can vary
between app versions, so actual directions should be verified on the rider's
phone and ESP32.

## Build from source

**Prerequisites:** Node.js, JDK 21, and Android Studio with the Android SDK.

```sh
npm install
npm run build
npm run android:sync
npm run android:open
```

In Android Studio, select **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
The debug APK is written to
`android/app/build/outputs/apk/debug/app-debug.apk`.

## ESP32 BLE protocol

The app connects to a device named `VECTOR` and writes navigation messages to
service `4fafc201-1fb5-459e-8fcc-c5c9c331914b`, characteristic
`beb5483e-36e1-4688-b7f5-ea07361b26a8`.

Messages use this format:

```text
NAV:<direction>|<distance-m>|<ETA>|--|<time>
```

The current app relays left, right, and straight directions. The supplied
firmware does not render U-turns. For longer BLE writes, configure the ESP32
sketch with `BLEDevice::setMTU(185)`.

## Offline map status

The app can select a `.pmtiles` file, but the current ESP32 sketch does not yet
receive map files, read maps from the SD card, or render GPS position on a map.
Standalone offline maps require corresponding ESP32 firmware support.
