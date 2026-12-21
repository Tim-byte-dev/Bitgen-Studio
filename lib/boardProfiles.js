// bitGen Studio — board profiles (3.262.0): the ESP32 / Arduino IDE tailored to the board on Tim's desk
// (Tim: "this is the board i am using now, lets taylor it for this board for now" - the Freenove ESP32-S3 WROOM Lite, FNK0099).
// Used by lib/boards.js (🔌 a port's card says which port of the board it is), lib/arduino.js (its templates, the pin check on
// ✓ Verify) and routes/boards.js (GET /api/boards/profiles - the page never works an FQBN out itself).
//
// A profile = the board as it ships: its chip, the Arduino board settings its maker gives (Tools menu -> FQBN options), each of
// its USB ports (VID:PID, what Serial is there), the pins on the board (LEDs, buttons, the ones taken by PSRAM / USB / Serial,
// the strapping ones) and sketches written for it. Everything here is pure.
//
// Sources for the Freenove S3 Lite: Freenove's repo (github.com/Freenove/Freenove_ESP32_S3_WROOM_Board_Lite -
// ESP32S3_Lite_Pinout.png, Arduino_Configuration_USB_UART.png / _USB_OTG.png) and the option ids in espressif/arduino-esp32's
// boards.txt (esp32s3.menu.*). Nothing of theirs is copied in - the facts only.
"use strict";

const BASE_S3 = "esp32:esp32:esp32s3";

/* ---------------- the sketches written for the Freenove S3 Lite ---------------- */
// rgbLedWrite is the 3.x core's name (neopixelWrite before it); the macro keeps both working
const RGB_MACRO = "#if ESP_ARDUINO_VERSION_MAJOR >= 3\n#define RGB(r, g, b) rgbLedWrite(RGB_PIN, r, g, b)\n#else\n#define RGB(r, g, b) neopixelWrite(RGB_PIN, r, g, b)\n#endif\n";
const FN_TEMPLATES = {
  "fns3-blink": { name: "Blink - the blue LED (GPIO2)", text: "// Blink - Freenove ESP32-S3 WROOM Lite: the blue LED (GPIO2) on and off every half second.\n// On this board LED_BUILTIN means the RGB LED (GPIO48), so the blue LED gets its own pin number here.\nconst int LED_PIN = 2;\n\nvoid setup() {\n  pinMode(LED_PIN, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(LED_PIN, HIGH);\n  delay(500);\n  digitalWrite(LED_PIN, LOW);\n  delay(500);\n}\n" },
  "fns3-rgb": { name: "RGB LED (GPIO48) - colours", text: "// RGB LED - Freenove ESP32-S3 WROOM Lite: the WS2812 RGB LED (GPIO48) slowly goes round the colours.\nconst int RGB_PIN = 48;\nconst int BRIGHT = 40;   // 0-255 - it is bright, 40 is plenty\n" + RGB_MACRO + "\nvoid setup() {\n  RGB(0, 0, 0);\n}\n\nvoid loop() {\n  for (int h = 0; h < 768; h += 4) {   // red -> green -> blue -> red\n    int r = 0, g = 0, b = 0, x = h % 256;\n    if (h < 256) { r = 255 - x; g = x; }\n    else if (h < 512) { g = 255 - x; b = x; }\n    else { b = 255 - x; r = x; }\n    RGB(r * BRIGHT / 255, g * BRIGHT / 255, b * BRIGHT / 255);\n    delay(15);\n  }\n}\n" },
  "fns3-boot": { name: "BOOT button -> blue LED", text: "// BOOT button - Freenove ESP32-S3 WROOM Lite: each press of BOOT (GPIO0) switches the blue LED (GPIO2) on / off,\n// and says so on the Serial Monitor (115200). BOOT reads LOW while it is held down.\nconst int BOOT_BUTTON = 0;\nconst int LED_PIN = 2;\nbool ledOn = false;\nint before = HIGH;\n\nvoid setup() {\n  Serial.begin(115200);\n  pinMode(BOOT_BUTTON, INPUT_PULLUP);\n  pinMode(LED_PIN, OUTPUT);\n}\n\nvoid loop() {\n  int now = digitalRead(BOOT_BUTTON);\n  if (before == HIGH && now == LOW) {\n    ledOn = !ledOn;\n    digitalWrite(LED_PIN, ledOn ? HIGH : LOW);\n    Serial.println(ledOn ? \"LED on\" : \"LED off\");\n  }\n  before = now;\n  delay(20);   // lets the button settle\n}\n" },
  "fns3-check": { name: "Board check (flash + PSRAM)", text: "// Board check - Freenove ESP32-S3 WROOM Lite: what the chip says about itself, on the Serial Monitor (115200).\n// The RGB LED goes GREEN when the 8 MB flash and the 8 MB PSRAM are both seen (the board settings are right),\n// RED when not. Then the blue LED blinks once a second.\nconst int RGB_PIN = 48;\nconst int LED_PIN = 2;\n" + RGB_MACRO + "\nvoid setup() {\n  Serial.begin(115200);\n  pinMode(LED_PIN, OUTPUT);\n  delay(1500);   // time to open the Serial Monitor\n  uint32_t flash = ESP.getFlashChipSize(), psram = ESP.getPsramSize();\n  Serial.printf(\"chip %s (revision %d), %d cores at %lu MHz\\n\", ESP.getChipModel(), ESP.getChipRevision(), ESP.getChipCores(), (unsigned long)ESP.getCpuFreqMHz());\n  Serial.printf(\"flash %lu MB, PSRAM %lu KB (%lu KB free)\\n\", (unsigned long)(flash >> 20), (unsigned long)(psram >> 10), (unsigned long)(ESP.getFreePsram() >> 10));\n  Serial.printf(\"MAC %012llX\\n\", ESP.getEfuseMac());\n  bool ok = flash >= (8UL << 20) && psram >= (4UL << 20);\n  Serial.println(ok ? \"OK - 8 MB flash + PSRAM found\" : \"NOT OK - check the board settings (Flash 8MB, PSRAM: OPI)\");\n  RGB(ok ? 0 : 40, ok ? 40 : 0, 0);\n}\n\nvoid loop() {\n  digitalWrite(LED_PIN, HIGH);\n  delay(100);\n  digitalWrite(LED_PIN, LOW);\n  delay(900);\n}\n" },
};

/* 3.267.0 (B5 - Tim's Synthstation adapter): the synth's USB-MIDI -> Wi-Fi MIDI, the board as a USB HOST on its native port.
 * Written against ESP-IDF's USB host API (usb/usb_host.h) and the AppleMIDI library - NOT compiled in the sandbox (no ESP32 core there). */
FN_TEMPLATES["fns3-synthmidi"] = { name: "🎹 Synth -> Wi-Fi MIDI (USB host)", port: "host", libraries: ["AppleMIDI", "MIDI Library"],
  text: "// Synthstation Wi-Fi MIDI - Freenove ESP32-S3 WROOM Lite as a USB HOST for a USB-MIDI keyboard (the Akai Synthstation 49 or any\n// class-compliant USB-MIDI controller) -> Wi-Fi MIDI (AppleMIDI / RTP-MIDI) on the network.\n//   The keyboard: into the board's NATIVE USB-C port (the board is its USB host). Upload + \ud83d\udda5 Serial: the UART port (CH343).\n//   The keyboard needs 5 V on that port - a powered USB hub between them, or a USB-A socket wired to the board's 5V pin (see bitGen's\n//   notes); a power bank on the UART port powers the board itself.\n//   Wi-Fi: your network in secrets.h. The PC: Windows - rtpMIDI (add the \"bitGen-Synth\" session and Connect); a Mac - Audio MIDI Setup >\n//   Network; then pick that MIDI input in the DAW / synth app.\n//   The RGB LED: red = no Wi-Fi, blue = Wi-Fi but no keyboard, green = keyboard on, a white blink = notes going out.\n//   Wireless updates: ArduinoOTA (\"bitgen-synth\" on the network) - \ud83d\udce1 in bitGen's \ud83d\udcdd panel sends it to bitgen-synth.local with the\n//   password OTA_PASS from secrets.h (the first upload is over the cable).\n//   Libraries (\ud83d\udcda): AppleMIDI (by lathoub) and MIDI Library (by Francois Best) - \u2713 Verify offers them if missing.\n//   bitGen Studio's Edit Booth (\ud83c\udfb9 Audio docker): call the rtpMIDI session \"bitGen-Synth\" on the PC and the Edit Booth picks the\n//   SynthStation 49 key map by itself - \ud83c\udf9b Map there puts your samples, actions and macros on any key, pad or button (it learns\n//   whatever they send: notes, CCs, program changes, SysEx). Everything the keyboard sends comes through.\n#include <WiFi.h>\n#include <ESPmDNS.h>\n#include <ArduinoOTA.h>\n#include <AppleMIDI.h>\n#include \"usb/usb_host.h\"\n#include \"secrets.h\"\n\nconst int RGB_PIN = 48;\n#if ESP_ARDUINO_VERSION_MAJOR >= 3\n#define RGB(r, g, b) rgbLedWrite(RGB_PIN, r, g, b)\n#else\n#define RGB(r, g, b) neopixelWrite(RGB_PIN, r, g, b)\n#endif\n\nAPPLEMIDI_CREATE_INSTANCE(WiFiUDP, MIDI, \"bitGen-Synth\", DEFAULT_CONTROL_PORT);\n\n/* ---------------- USB host: find the keyboard's MIDI-streaming interface, read its bulk IN endpoint ---------------- */\nstatic usb_host_client_handle_t client = nullptr;\nstatic usb_device_handle_t dev = nullptr;\nstatic usb_transfer_t *xfer = nullptr;\nstatic volatile bool devNew = false, devGone = false;\nstatic uint8_t devAddr = 0, midiIface = 0, inEp = 0;\nstatic uint16_t inMps = 64;\nstatic QueueHandle_t pktQ;                        // 4-byte USB-MIDI event packets, from the USB callback to loop()\nstatic bool wifiUp = false, keyboardOn = false, appleUp = false;\nstatic unsigned long blinkUntil = 0;\n\nstatic void clientEvent(const usb_host_client_event_msg_t *msg, void *arg) {\n  if (msg->event == USB_HOST_CLIENT_EVENT_NEW_DEV) { devAddr = msg->new_dev.address; devNew = true; }\n  else if (msg->event == USB_HOST_CLIENT_EVENT_DEV_GONE) { devGone = true; }\n}\nstatic void inDone(usb_transfer_t *t) {\n  if (t->status == USB_TRANSFER_STATUS_COMPLETED) {\n    for (int i = 0; i + 3 < t->actual_num_bytes; i += 4) {\n      if ((t->data_buffer[i] & 0x0F) == 0) continue;   // CIN 0 = nothing\n      xQueueSend(pktQ, &t->data_buffer[i], 0);\n    }\n  }\n  if (t->status == USB_TRANSFER_STATUS_COMPLETED || t->status == USB_TRANSFER_STATUS_TIMED_OUT) usb_host_transfer_submit(t);\n}\nstatic void usbLibTask(void *arg) {\n  for (;;) { uint32_t flags = 0; usb_host_lib_handle_events(portMAX_DELAY, &flags); }\n}\nstatic bool openKeyboard() {\n  if (usb_host_device_open(client, devAddr, &dev) != ESP_OK) { dev = nullptr; return false; }\n  const usb_config_desc_t *cfg = nullptr;\n  if (usb_host_get_active_config_descriptor(dev, &cfg) != ESP_OK || !cfg) return false;\n  const uint8_t *p = (const uint8_t *)cfg;\n  int len = cfg->wTotalLength, off = 0, iface = -1;\n  bool midi = false;\n  inEp = 0;\n  while (off + 2 <= len) {\n    uint8_t bl = p[off], type = p[off + 1];\n    if (bl == 0) break;\n    if (type == 0x04 && bl >= 9) { iface = p[off + 2]; midi = (p[off + 5] == 0x01 && p[off + 6] == 0x03); }   // audio class, MIDI streaming\n    else if (type == 0x05 && bl >= 7 && midi && (p[off + 2] & 0x80) && (p[off + 3] & 0x03) == 0x02 && !inEp) {   // a bulk IN endpoint\n      midiIface = (uint8_t)iface; inEp = p[off + 2]; inMps = (uint16_t)(p[off + 4] | (p[off + 5] << 8));\n    }\n    off += bl;\n  }\n  if (!inEp) { Serial.println(\"USB: that device has no MIDI interface\"); return false; }\n  if (usb_host_interface_claim(client, dev, midiIface, 0) != ESP_OK) { Serial.println(\"USB: could not claim the MIDI interface\"); return false; }\n  if (usb_host_transfer_alloc(inMps, 0, &xfer) != ESP_OK) return false;\n  xfer->device_handle = dev; xfer->bEndpointAddress = inEp; xfer->callback = inDone; xfer->context = nullptr; xfer->num_bytes = inMps;\n  if (usb_host_transfer_submit(xfer) != ESP_OK) return false;\n  Serial.printf(\"USB: MIDI keyboard on (interface %d, endpoint 0x%02X, %d bytes)\\n\", midiIface, inEp, inMps);\n  return true;\n}\nstatic void closeKeyboard() {\n  if (dev) {\n    if (xfer) { usb_host_interface_release(client, dev, midiIface); usb_host_transfer_free(xfer); xfer = nullptr; }\n    usb_host_device_close(client, dev); dev = nullptr;\n  }\n  inEp = 0; keyboardOn = false;\n  Serial.println(\"USB: keyboard gone\");\n}\n\n/* ---------------- a USB-MIDI packet -> Wi-Fi MIDI (everything the keyboard sends - bitGen's Edit Booth \ud83c\udf9b Map can learn any of it) ---------------- */\nstatic uint8_t sx[256];                          // a SysEx message being put together (CIN 4 = start / more, 5-7 = its end)\nstatic size_t sxLen = 0;\nstatic void sysexBytes(const uint8_t *b, int n, bool end) {\n  for (int i = 0; i < n; i++) { if (b[i] == 0xF0) sxLen = 0; if (sxLen < sizeof(sx)) sx[sxLen++] = b[i]; }\n  if (end) {\n    if (sxLen >= 2 && sx[0] == 0xF0 && sx[sxLen - 1] == 0xF7) { MIDI.sendSysEx(sxLen, sx, true); blinkUntil = millis() + 40; }\n    sxLen = 0;\n  }\n}\nstatic void forward(const uint8_t *k) {\n  uint8_t cin = k[0] & 0x0F, st = k[1];\n  if (cin >= 0x8 && cin <= 0xE) {                  // channel messages: note off / on, aftertouch, CC, program, pressure, pitch bend\n    MIDI.send((midi::MidiType)(st & 0xF0), k[2], k[3], (st & 0x0F) + 1);\n    blinkUntil = millis() + 40;\n  } else if (cin == 0x4) sysexBytes(k + 1, 3, false);                  // SysEx: start / goes on\n  else if (cin == 0x7) sysexBytes(k + 1, 3, true);                     // SysEx: ends with 3 bytes\n  else if (cin == 0x6) sysexBytes(k + 1, 2, true);                     // \u2026 with 2\n  else if (cin == 0x5 && st == 0xF7) sysexBytes(k + 1, 1, true);       // \u2026 with 1\n  else if (cin == 0x3 && st == 0xF2) MIDI.sendSongPosition((unsigned)(k[2] | (k[3] << 7)));   // song position\n  else if (cin == 0x2 && st == 0xF3) MIDI.sendSongSelect(k[2]);       // song select\n  else if ((cin == 0xF || cin == 0x5) && st >= 0xF8) {                // clock, start, continue, stop \u2026\n    MIDI.sendRealTime((midi::MidiType)st);\n  }\n}\n\nvoid setup() {\n  Serial.begin(115200);\n  delay(300);\n  RGB(40, 0, 0);\n  pktQ = xQueueCreate(64, 4);\n  usb_host_config_t hc = {};\n  hc.skip_phy_setup = false;\n  hc.intr_flags = ESP_INTR_FLAG_LEVEL1;\n  if (usb_host_install(&hc) != ESP_OK) Serial.println(\"USB: host install failed - is USB Mode = USB-OTG (TinyUSB)?\");\n  xTaskCreatePinnedToCore(usbLibTask, \"usblib\", 4096, nullptr, 2, nullptr, 0);\n  usb_host_client_config_t cc = {};\n  cc.is_synchronous = false;\n  cc.max_num_event_msg = 5;\n  cc.async.client_event_callback = clientEvent;\n  cc.async.callback_arg = nullptr;\n  usb_host_client_register(&cc, &client);\n  WiFi.mode(WIFI_STA);\n  WiFi.setHostname(\"bitgen-synth\");\n  WiFi.begin(WIFI_SSID, WIFI_PASS);\n  Serial.printf(\"Wi-Fi: joining %s\u2026\\n\", WIFI_SSID);\n  AppleMIDI.setHandleConnected([](const APPLEMIDI_NAMESPACE::ssrc_t &ssrc, const char *name) { Serial.printf(\"Wi-Fi MIDI: %s connected\\n\", name); });\n  AppleMIDI.setHandleDisconnected([](const APPLEMIDI_NAMESPACE::ssrc_t &ssrc) { Serial.println(\"Wi-Fi MIDI: disconnected\"); });\n}\n\nvoid loop() {\n  usb_host_client_handle_events(client, 0);\n  if (devGone) { devGone = false; closeKeyboard(); }\n  if (devNew) { devNew = false; keyboardOn = openKeyboard(); }\n  if (!wifiUp && WiFi.status() == WL_CONNECTED) {\n    wifiUp = true;\n    Serial.printf(\"Wi-Fi: %s - RTP-MIDI session \\\"bitGen-Synth\\\" on port %d\\n\", WiFi.localIP().toString().c_str(), DEFAULT_CONTROL_PORT);\n    MDNS.begin(\"bitgen-synth\");\n    MDNS.addService(\"apple-midi\", \"udp\", DEFAULT_CONTROL_PORT);\n    ArduinoOTA.setHostname(\"bitgen-synth\");\n    ArduinoOTA.setPassword(OTA_PASS);\n    ArduinoOTA.begin();\n    MIDI.begin(MIDI_CHANNEL_OMNI);\n    appleUp = true;\n  }\n  if (wifiUp && WiFi.status() != WL_CONNECTED) { wifiUp = false; Serial.println(\"Wi-Fi: lost - joining again\"); }\n  if (appleUp) { ArduinoOTA.handle(); MIDI.read(); }\n  uint8_t k[4];\n  while (xQueueReceive(pktQ, k, 0) == pdTRUE) if (appleUp) forward(k);\n  if (millis() < blinkUntil) RGB(30, 30, 30);\n  else if (!wifiUp) RGB(40, 0, 0);\n  else if (!keyboardOn) RGB(0, 0, 40);\n  else RGB(0, 40, 0);\n  delay(1);\n}\n",
  extra: [{ name: "secrets.h", text: "// Your Wi-Fi - this file stays in your sketch folder (never put it anywhere public)\n#define WIFI_SSID \"your-network\"\n#define WIFI_PASS \"your-password\"\n// the password for wireless updates (ArduinoOTA)\n#define OTA_PASS \"change-me\"\n" }] };

/* ---------------- the profiles ---------------- */
const PROFILES = [{
  id: "freenove-s3-lite",
  name: "Freenove ESP32-S3 WROOM Lite",
  short: "Freenove S3 Lite",
  model: "FNK0099",
  chip: "ESP32-S3", flashMB: 8, psram: "8 MB OPI",
  base: BASE_S3,
  // the maker's Tools menu (both of its pictures agree on these) -> boards.txt option ids
  options: { CPUFreq: "240", FlashMode: "qio", FlashSize: "8M", PartitionScheme: "default_8MB", PSRAM: "opi", UploadMode: "default", UploadSpeed: "921600", USBMode: "hwcdc" },
  settings: "240 MHz · flash 8 MB (QIO 80 MHz) · PSRAM: OPI · 3 MB app + 1.5 MB SPIFFS · upload 921600",
  ports: {
    uart: { vidpid: ["1a86:55d3"], label: "UART port (CH343)", options: { CDCOnBoot: "default" }, serial: "Serial = GPIO43 / 44 through the CH343 chip", note: "the CH343 USB-serial chip - uploads reset the board on their own; Windows may need the CH343 driver (Freenove's kit has it) before a COM port shows" },
    native: { vidpid: ["303a:1001"], label: "native USB port (USB OTG)", options: { CDCOnBoot: "cdc" }, serial: "Serial = the chip's own USB (USB CDC On Boot on)", note: "the ESP32-S3's own USB - also the port that can be a USB host / MIDI device later" },
    // 3.267.0: the native port as a USB HOST (a USB-MIDI keyboard plugged into it) - USB Mode = USB-OTG (TinyUSB); the board is
    // programmed and watched through the UART port meanwhile (uploadVia)
    host: { vidpid: [], label: "native USB as USB host (a keyboard in it)", options: { USBMode: "default", CDCOnBoot: "default" }, uploadVia: "uart", serial: "Serial = GPIO43 / 44 through the CH343 - upload and 🖥 on the UART port", note: "the native port drives a USB device (a MIDI keyboard) - it needs 5 V there: a powered hub or the socket wiring" },
  },
  defaultPort: "uart",
  pins: {
    led: 2, rgb: 48, boot: 0,
    onBoard: [{ gpio: 2, what: "blue LED" }, { gpio: 48, what: "WS2812 RGB LED" }, { gpio: 0, what: "BOOT button" }, { gpio: 43, what: "TX - to the CH343, TX LED" }, { gpio: 44, what: "RX - from the CH343, RX LED" }, { gpio: 19, what: "USB D- (native port)" }, { gpio: 20, what: "USB D+ (native port)" }],
    taken: { 35: "the OPI PSRAM", 36: "the OPI PSRAM", 37: "the OPI PSRAM" },
    usb: { 19: "D-", 20: "D+" },   // Espressif's datasheet (Freenove's pinout picture has these two the other way round)
    serial: { 43: "TX", 44: "RX" },
    strapping: { 0: "BOOT button - held LOW at reset = download mode", 3: "JTAG source select", 45: "flash voltage (VSPI) - keep it LOW at power-up", 46: "boot log / download mode - keep it LOW at power-up" },
    jtag: [39, 40, 41, 42],
    headers: [4, 5, 6, 7, 15, 16, 17, 18, 8, 3, 46, 9, 10, 11, 12, 13, 14, 43, 44, 1, 2, 42, 41, 40, 39, 38, 37, 36, 35, 0, 45, 48, 47, 21, 20, 19],
    // 3.483.0: 🔌 the two pin rows top to bottom (antenna up, USB-C sockets down) for the wiring picture - Freenove's
    // ESP32S3_Lite_Pinout.png; the two USB-C sockets are not told apart there, so the picture names them without a side
    layout: { left: ["3V3", "RST", 4, 5, 6, 7, 15, 16, 17, 18, 8, 3, 46, 9, 10, 11, 12, 13, 14, "5V"], right: [43, 44, 1, 2, 42, 41, 40, 39, 38, 37, 36, 35, 0, 45, 48, 47, 21, 20, 19, "GND"],
      usb: [{ id: "USB_NATIVE", label: "native USB (OTG)" }, { id: "USB_UART", label: "UART USB (CH343)" }] },
    touch: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    adc1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], adc2: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
  },
  identify: { family: "ESP32-S3", flash: /^8\s*MB/i, psram: /8\s*MB/i },
  templates: FN_TEMPLATES,
}];

const byId = (id) => PROFILES.find((p) => p.id === id) || null;
const hex4 = (v) => { const s = String(v == null ? "" : v).trim().toLowerCase().replace(/^0x/, ""); return /^[0-9a-f]{1,4}$/.test(s) ? s.padStart(4, "0") : ""; };

/** the FQBN for one port of a profile: base + every option (the port's own last) - "esp32:esp32:esp32s3:CPUFreq=240,…,CDCOnBoot=cdc" */
function fqbnFor(profile, portKind) {
  const P = typeof profile === "string" ? byId(profile) : profile; if (!P) return null;
  const port = P.ports[portKind] || P.ports[P.defaultPort];
  const o = Object.assign({}, P.options, port.options);
  return P.base + ":" + Object.keys(o).map((k) => k + "=" + o[k]).join(",");
}
/** which port of the profile a VID:PID is -> "uart" | "native" | null */
function portKindOf(profile, vid, pid) {
  const P = typeof profile === "string" ? byId(profile) : profile; if (!P) return null;
  const vp = hex4(vid) + ":" + hex4(pid);
  for (const [k, port] of Object.entries(P.ports)) if (port.vidpid.includes(vp)) return k;
  return null;
}
/** does an identify answer (lib/boards parseEsptool) fit the profile? -> {fits, why} (why = what does not fit, in words) */
function fits(profile, id) {
  const P = typeof profile === "string" ? byId(profile) : profile; if (!P || !id || !id.ok) return { fits: null, why: "" };
  const I = P.identify, miss = [];
  if (id.family !== I.family) miss.push(`the chip is ${id.family || id.chip}, not ${I.family}`);
  if (id.flash && !I.flash.test(id.flash)) miss.push(`flash ${id.flash}, not 8 MB`);
  if (I.psram && !(id.psram && I.psram.test(id.psram)) && !(id.features || []).some((f) => I.psram.test(f) && /psram/i.test(f))) miss.push("no 8 MB PSRAM reported");
  return { fits: !miss.length, why: miss.join(", ") };
}
/** a port's place on a profile (for 🔌): {profile, name, port, label, fqbn, note, serial} | null */
function matchPort(profileId, vid, pid) {
  const P = byId(profileId); if (!P) return null;
  const k = portKindOf(P, vid, pid); if (!k) return null;
  return { profile: P.id, name: P.name, short: P.short, port: k, label: P.ports[k].label, fqbn: fqbnFor(P, k), note: P.ports[k].note, serial: P.ports[k].serial };
}

/** ✓ Verify's pin check: the pin numbers a sketch writes in its own lines checked against the board -> problems like gcc's
 *  [{file, own, line, col, kind: "warning" | "note", msg}] (pinMode / digitalWrite / digitalRead / analogRead / analogWrite /
 *  ledcAttach / touchRead (a number first), `#define X_PIN 5` / `const int ledPin = 5` (a name with PIN / pin / LED / BUTTON)) */
const CALL_RE = /\b(pinMode|digitalWrite|digitalRead|analogRead|analogWrite|ledcAttach(?:Pin)?|touchRead|attachInterrupt\s*\(\s*digitalPinToInterrupt)\s*\(\s*(\d{1,3})\s*[,)]/g;
const NAME_RE = /^\s*(?:#define\s+([A-Za-z_]\w*)\s+\(?(\d{1,3})\)?\s*(?:\/\/.*)?$|(?:static\s+)?(?:const(?:expr)?\s+)?(?:int|uint8_t|byte|unsigned|gpio_num_t|int8_t)\s+([A-Za-z_]\w*)\s*=\s*\(?(?:gpio_num_t\)\s*)?(?:GPIO_NUM_)?(\d{1,3})\)?\s*;)/;
function pinCheck(files, profileId) {
  const P = byId(profileId); if (!P) return [];
  const pins = P.pins, out = [], seen = new Set();
  const say = (gpio) => {
    if (pins.taken[gpio]) return ["warning", `GPIO ${gpio} is wired to ${pins.taken[gpio]} on the ${P.short} - using it can crash the board`];
    if (pins.usb[gpio]) return ["warning", `GPIO ${gpio} is USB ${pins.usb[gpio]} of the native USB port - using it cuts that port off`];
    if (pins.serial[gpio]) return ["warning", `GPIO ${gpio} is Serial ${pins.serial[gpio]} to the CH343 (the UART port) - the Serial Monitor on that port stops working`];
    if (!pins.headers.includes(gpio)) return ["warning", gpio > 48 ? `there is no GPIO ${gpio} on the ESP32-S3` : `GPIO ${gpio} is not on the ${P.short}'s pins (inside the module, or not on this chip)`];
    if (pins.strapping[gpio] != null) return ["note", `GPIO ${gpio} is a strapping pin (${pins.strapping[gpio]}) - fine once running`];
    return null;
  };
  for (const f of files || []) {
    const lines = String(f.text || "").split(/\r?\n/);
    lines.forEach((raw, i) => {
      const L = raw.replace(/\/\/.*$/, (m) => (/^\s*#define/.test(raw) ? m : ""));
      const hits = [];
      let m; CALL_RE.lastIndex = 0;
      while ((m = CALL_RE.exec(L))) hits.push([+m[2], m.index]);
      const n = NAME_RE.exec(raw);
      if (n) { const name = n[1] || n[3], v = +(n[2] || n[4]); if (/pin|led|button|btn|rgb|gpio|relay|buzzer|sda|scl/i.test(name)) hits.push([v, raw.indexOf(name)]); }
      for (const [gpio, col] of hits) {
        const s = say(gpio); if (!s) continue;
        const key = f.name + ":" + (i + 1) + ":" + gpio; if (seen.has(key)) continue; seen.add(key);
        out.push({ file: f.name, own: true, line: i + 1, col: col + 1, kind: s[0], msg: s[1], pin: gpio });
      }
    });
  }
  return out;
}

/** what the page gets: each profile with its FQBNs worked out here (no logic in the page) */
function forPage() {
  return PROFILES.map((P) => ({ id: P.id, name: P.name, short: P.short, model: P.model, chip: P.chip, settings: P.settings, defaultPort: P.defaultPort,
    ports: Object.fromEntries(Object.entries(P.ports).map(([k, v]) => [k, { label: v.label, vidpid: v.vidpid, serial: v.serial, note: v.note, fqbn: fqbnFor(P, k), uploadVia: v.uploadVia || k }])),
    pins: { onBoard: P.pins.onBoard, taken: P.pins.taken, strapping: P.pins.strapping, usb: P.pins.usb, serial: P.pins.serial, jtag: P.pins.jtag, headers: P.pins.headers, layout: P.pins.layout, touch: P.pins.touch, adc1: P.pins.adc1, adc2: P.pins.adc2 },
    templates: Object.entries(P.templates).map(([id, t]) => Object.assign({ id, name: t.name }, t.port ? { port: t.port } : {}, t.libraries ? { libraries: t.libraries } : {})) }));
}
/** a template by id from any profile -> {name, text} | null */
function template(id) { for (const P of PROFILES) if (P.templates[id]) return P.templates[id]; return null; }
/** the board picked for now: config boards.profile ("" = none), else the Freenove S3 Lite */
function current(cfg) { const b = (cfg && cfg.boards) || {}; return b.profile === "" ? null : byId(b.profile) ? b.profile : "freenove-s3-lite"; }

module.exports = { PROFILES, byId, fqbnFor, portKindOf, fits, matchPort, pinCheck, forPage, template, current };
