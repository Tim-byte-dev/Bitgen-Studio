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
    ports: Object.fromEntries(Object.entries(P.ports).map(([k, v]) => [k, { label: v.label, vidpid: v.vidpid, serial: v.serial, note: v.note, fqbn: fqbnFor(P, k) }])),
    pins: { onBoard: P.pins.onBoard, taken: P.pins.taken, strapping: P.pins.strapping, usb: P.pins.usb, serial: P.pins.serial, jtag: P.pins.jtag, headers: P.pins.headers, touch: P.pins.touch, adc1: P.pins.adc1, adc2: P.pins.adc2 },
    templates: Object.entries(P.templates).map(([id, t]) => ({ id, name: t.name })) }));
}
/** a template by id from any profile -> {name, text} | null */
function template(id) { for (const P of PROFILES) if (P.templates[id]) return P.templates[id]; return null; }
/** the board picked for now: config boards.profile ("" = none), else the Freenove S3 Lite */
function current(cfg) { const b = (cfg && cfg.boards) || {}; return b.profile === "" ? null : byId(b.profile) ? b.profile : "freenove-s3-lite"; }

module.exports = { PROFILES, byId, fqbnFor, portKindOf, fits, matchPort, pinCheck, forPage, template, current };
