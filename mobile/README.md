# bitGen - the phone app for bitGen Studio

Make pictures and videos **on your own PC** from your phone. The app is the prompt docker in your pocket: you pick a style,
write the prompt, add pictures from the camera, press Generate - bitGen Studio on your PC renders it, and the result
comes back to the phone (play it, save it, share it). Nothing goes through a cloud service.

This first version talks to **your PC** ("My PC"). RunPod and OpenRouter directly from the phone come later.

## On the PC

1. bitGen Studio **2.909.0 or newer**.
2. **Settings ▸ General ▸ Remote access** - tick it. The first time, close bitGen Studio and start it again (it then listens
   on your network; Windows asks to let it through the firewall - allow it on **private** networks).
3. **Create link** shows a QR code. It works once and for 10 minutes.

## In the app

- **📷 Scan the QR** (a photo of it) - or paste the link - and **Connect**. Done; the pairing lasts a month and survives
  restarting the PC. One phone at a time.
- **✨ Create** - 🎬 Video / 🖼 Picture / 🎵 Music, the style, the prompt (a song's lyrics), pictures, size, seconds,
  Override style (a song: its sound words, seconds, title, mp3 / flac / wav - or ✨ Write the song: your PC's LLM writes
  them from an idea); ⏱ the time estimate; **Generate**.
- **⏳ Queue** - progress, the log, ■ Cancel.
- **🖼 Gallery** - your PC's videos, pictures and music; ⬇ Save (Documents/bitGen), ⤴ Share.
- **Folding phones** (a Galaxy Z Fold): compact on the cover screen / split screen / pop-up windows, wide (Create left,
  the other tab right, each on its own side of the hinge) unfolded - live as you fold and resize. **⛶** hides the
  status and navigation bars (Capacitor 8's SystemBars).
- **🗂 Sam** (bitGen Studio 3.389.0+) - your assistant on the phone: **💬** type or 🎙 speak to her - one conversation with the PC's
  ✨ quick prompt; her 📅 cards (✓ Agree adds it, ✗ Not now) and ✉ reply cards (✍ Draft it -> 💾 Drafts / 📤 Send, asked first); 🔊 her
  answers in her own voice from the PC (or the phone's voice when she has none), ⚙ describe her voice. **📅 Calendar** - the next two
  weeks by day; ＋ New (what + when in words: "tuesday at 3pm"); tap one ▸ ✕ Delete. **✉ Mail** - your ✉ accounts' inbox (↻ Check);
  tap one to read it; ✍ Draft a reply (your PC's AI) / ✏ Write one -> 💾 Save to Drafts / 📤 Send (it asks first); 🗂 Ask Sam about it.
- **⚙ Settings** - the PC's address (change it to your VPN / router address when you are away from home), Disconnect.

## Building the APK

**The easy way - from bitGen Studio 2.911.0+:** Settings ▸ General ▸ Remote ▸ 📱 The bitGen app. It uses Android Studio's
Java 21 + SDK when they are there, or ⬇ downloads them; pair the phone once with Wireless debugging (its 6-digit code),
then 🔨 Build + install builds the APK and installs it on the phone over Wi-Fi, no taps.

**No Wireless debugging (2.912.0+):** 📲 Install with a QR (the phone's browser downloads the APK from the PC for 15 minutes;
tap Install), or 📂 Show the APK and drag it into Windows Phone Link. Once installed, the app offers ⬆ Update itself when the
PC has a newer build (`GET /api/app/update`, `GET /api/app/apk` -> `@capacitor-community/file-opener` opens Android's
installer). Samsung's Auto Blocker must be off. Each build from bitGen stamps `www/lib/build.js` (its id) and passes
`-PbgVersionCode` (minutes since 2026, always higher) / `-PbgVersionName`; a build by hand is "dev" (versionCode 1).

**By hand:** you need **Node.js 20+** and **Android Studio** (it brings the Android SDK and JDK 21), or Anvil.

```
cd mobile
npm install
npm run sync          # copies www/ into the Android project (and the QR reader into www/vendor)
npm run open          # opens Android Studio -> Build ▸ Build App Bundle(s) / APK(s) ▸ Build APK(s)
```

Or from a terminal: `cd android && gradlew assembleDebug` (Windows: `gradlew.bat assembleDebug`) - the APK is
`android/app/build/outputs/apk/debug/app-debug.apk`. Copy it to the phone and open it (allow "install unknown apps" for
your file manager once), or `adb install -r app-debug.apk`.

For a release build, make a signing key once (Android Studio ▸ Build ▸ Generate Signed App Bundle / APK) and keep it safe -
updates must be signed with the same key.

After changing anything in `www/`: `npm run sync` again. Icons and the splash come from the bitGen logo:
`python3 scripts/icons.py`.

## How it talks to the PC

- **🎙 Conversation + viewer (2.915.0):** the recording stops itself after ~1.2 s of quiet (an AnalyserNode on the mic), the
  answer is said with `@capacitor-community/text-to-speech` (Android's TextToSpeech; speechSynthesis in a browser) and the
  app listens again; after Generate `watchJob` opens the result; the viewer swipes (touch) through that kind's Gallery.
- **🎙 Talk (2.914.0):** MediaRecorder (RECORD_AUDIO) -> `POST /api/app/voice` (the recording, mode talk | dictate, the
  conversation, My own phrases) -> the PC's speech to text + lib/appVoice.js -> {heard, intent: find | video | image | song |
  fix_photo | chat, text, reply, sources}; video / picture / song / fix photo are done by the app's own Create + Generate.
- **☁ Cloudflare (2.914.0):** away from the Wi-Fi with Remote access ▾ Cloudflare the app is told `{mode: "tunnel", url}` and
  calls the PC at that https address with its key (the same 6 hours).

- **💬 Texts + 📞 calls to the PC (3.406.0):** the `PhoneLog` plugin (android/…/PhoneLogPlugin.java, registered in MainActivity)
  reads the SMS inbox / sent box and the call log - READ only (READ_SMS, READ_CALL_LOG, READ_CONTACTS for the names; nothing sends a text
  or makes a call). Off until ⚙ Settings ▸ 💬 Texts + 📞 calls to the PC is ticked (www/lib/logsync.js). Android 13+ blocks these
  permissions for an app not installed from the Play Store until App info ▸ ⋮ ▸ Allow restricted settings.
- **📶 On the Wi-Fi, no QR (2.913.0):** the `LanInfo` plugin (android/…/LanInfoPlugin.java, registered in MainActivity) gives
  the phone's Wi-Fi address; `www/lib/net.js` asks every address of that /24 `GET /api/remote/hello` (32 at a time) and the
  app sends `POST /api/remote/lanpair {device}`, then waits on `GET /api/remote/lanpair/<rid>` until the PC says Allow (or
  its 📱 Connect the phone is open) -> the key + the relay. On start: the PC's address, else the PC found again by its name.
- **☁ The relay (2.913.0):** away from the Wi-Fi a request that cannot reach the PC goes to the relay (`relay.php` beside the
  Community server's `api.php`, `?a=send&pc=<id>`), sealed with AES-256-GCM (WebCrypto; the key from pairing) - the PC
  (lib/relayLink.js) fetches it, answers, and the app opens the answer. Files come in 4 MB `Range` parts. 6 hours after the
  app was last on the Wi-Fi the PC refuses (it checks; so does the app).

- Pairing: the QR's link is `http://<PC>:<port>/remote?t=<code>`; the app sends the code to `POST /api/remote/pair` and
  keeps the key it gets back (Capacitor Preferences). Every request carries it in `X-Bitgen-Key`; a picture or video the
  app shows carries it as `?bgk=` (an `<img>` / `<video>` cannot send a header).
- `GET /api/app/info` - the PC's styles; `POST /api/app/video` - one form for every video model (the PC sends it to the
  model's own renderer); `POST /api/genimage` (+ `POST /api/passets` for pictures); `POST /api/timeestimate`;
  `/api/jobs`, `/api/outputs`, `/outputs/<file>`.
- The app's page is `http://localhost` inside the app (Capacitor), so a PC on the Wi-Fi is plain `http` - the manifest
  allows cleartext traffic for that.

`node scripts/test-app.js` checks the app's pure parts; the studio's `scripts/test-909.js` and `scripts/test-ui909-ui.js`
test the app against a real studio.
