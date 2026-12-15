# 📟 bitGen Finder - a second phone your PC can find and ring (3.402.0)

A small native Android app (Java, no libraries) for a spare / second phone. Once paired with bitGen Studio it reports where the phone is
in the background, and **rings on the ALARM volume** (so it is heard in silent / vibrate mode) when you press 🔔 Ring - in bitGen Studio's
📱 Phone docker on the PC, or in the bitGen app on your Fold (🗺 Map ▸ 📟 Devices).

Its key can do two things only: tell the PC where the phone is, and stop its own ringing. It cannot reach anything else on the PC.

## Build it

It is a plain Gradle project - the same Android Gradle Plugin (8.13.0) and SDK (36) as the bitGen app, so the tools you already use
for that build this too.

- **Anvil:** open the `mobile-finder` folder as the project and build (debug or release). The APK is
  `app/build/outputs/apk/<debug|release>/app-*.apk`.
- **Android Studio:** File ▸ Open ▸ `mobile-finder`, then Build ▸ Build APK(s).
- **Command line:** `gradlew assembleDebug` in this folder (with `local.properties` saying `sdk.dir=<your Android SDK>` - bitGen Studio's
  own SDK is in `tools/android/sdk` when it built the bitGen app for you).

Copy the APK to the second phone and install it (allow installing from that source once).

## Pair it

1. In bitGen Studio: **Settings ▸ General ▸ Remote access** on (the PC then listens on your Wi-Fi). For finding it away from home, turn
   on the same **Away** way the bitGen app uses (the relay or the Cloudflare tunnel).
2. **📱 Phone** (statusbar) ▸ **＋ 📟 Finder phone** ▸ a name. It shows the PC's address and a 6-digit code (10 minutes).
3. On the second phone, on the same Wi-Fi: open **bitGen Finder**, type the address and the code, **Pair with the PC**.
4. Allow what Android asks: **location - Allow all the time**, notifications. Tap **Keep it running (no battery limit)** and choose
   *Unrestricted* / *Don't optimise* for bitGen Finder - otherwise Android may put it to sleep.

The notification "📟 bitGen Finder" stays while it runs - Android's rule for anything that uses location in the background.

## How it works

- A foreground service keeps the position from GPS and the network (every 30 s / 25 m; every 5 s while it rings or 📍 Where now? was
  asked) and checks in with the PC every minute (5 s while ringing / asked): `POST /api/phone/finder<n>/here` with
  `X-Bitgen-Finder: <id>.<secret>`.
- Home Wi-Fi first; away, the Cloudflare tunnel or the relay - the relay gets **sealed boxes** (AES-256-GCM, its own key made at pairing,
  the same format as the bitGen app's), so the relay cannot read or change anything. The PC tells it the current away address every time
  it checks in on the Wi-Fi.
- 🔔 Ring: the phone's alarm sound at full alarm volume (put back afterwards), vibrating, a full-screen **STOP** over the lock screen.
  It stops by itself after 5 minutes. Only Do Not Disturb set to *total silence* stops alarms.
- **Share where this phone is** off: it only says it is alive - the PC forgets where it was.
- Restarts by itself after the phone restarts.

## Limits

- Android may delay check-ins when the phone sleeps for a long time (Doze) - the location updates usually wake it; *no battery limit*
  helps most.
- A phone that is switched off, or has no internet, cannot report - the PC shows when it last did.
- Pairing must be done on the PC's Wi-Fi. If the PC's address changes (a new router), pair again.

Source: `app/src/main/java/au/com/tigerart/bitgen/finder/` - `MainActivity` (the screen), `FinderService` (check-ins), `Ringer` /
`RingActivity` / `StopReceiver` (ringing), `Link` (Wi-Fi / tunnel / relay), `RelayBox` (the sealed boxes), `Json`, `Store`, `BootReceiver`.
The PC side: `lib/phoneFinders.js`, `lib/remoteGuard.js`, `lib/relayLink.js`, `routes/phone.js`.
