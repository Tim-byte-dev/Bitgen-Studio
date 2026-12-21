/* ext/codedock/cdarduino.js — 3.261.0: 📝 SKETCHES - the ESP32 / Arduino IDE in the 💻 Code docker, step 2 (window.H3Arduino).
 * Tim: "please continue with the esp32/arduino" (claude/PROPOSAL-ESP32-IDE.md B2). 📝 on the docker's bar swaps the view for the
 * sketch panel (routes/arduino.js, lib/arduino.js):
 *   SETUP      ⬇ arduino-cli (once) · the board cores: ⬇ ESP32 / ⬇ Arduino AVR (once - the ESP32 one is a few hundred MB)
 *   SKETCH     pick one / ＋ New (Blank, Blink, Serial hello, Wi-Fi scan) - a folder <name>/<name>.ino in the 🧰 folder's sketches/
 *   EDITOR     a tab per file, line numbers, Tab = 2 spaces; 💾 Save (Ctrl+S)
 *   ✓ VERIFY   compiles for the board picked in 🔌 (✓ Use) or the board id typed; errors / warnings listed - a click goes to the line;
 *              the flash / RAM it takes; a missing core = its ⬇ offered
 * problemsHtml / lineStart are pure.
 * 3.262.0 - TAILORED TO THE BOARD ON THE DESK (Tim: "this is the board i am using now, lets taylor it for this board for now" - the
 * Freenove ESP32-S3 WROOM Lite): "for" is a board pick - the S3 Lite's UART port (CH343) / its native USB port (each with the maker's
 * own settings: 8 MB flash, OPI PSRAM, 8 MB partitions… - GET /api/boards/profiles works the FQBN out) or "another board" (the typed
 * id); ⚙ the settings in words; 📌 Pins (on-board LEDs / BOOT, the pins taken by PSRAM / USB / Serial, the strapping pins, the free
 * ones - the sketch's own pins marked); ＋ New offers the board's own sketches first; ✓ Verify checks the pins the sketch uses.
 * pinsHtml / targetOf / usedPins are pure.
 * 3.263.0 (B3): ⬆ Upload - compiles, then uploads to the board picked in 🔌 (its port; the "for" port must be the same port of the
 * board) with the progress in %, a failed upload says why in words (BOOT / port in use / unplugged / cable); 🖥 shows the Serial
 * Monitor at the foot of the panel (cdmonitor.js - H3Monitor.mount(#cdMon)); the monitor lets go of the port during the upload.
 * 3.264.0 (B4): every job shows the busy pill while it runs (H3Busy - "every wait shows it"); 📚 opens the libraries (cdlibs.js -
 * #cdLibs) and a compile's missing header offers its library; ✨ opens the AI (cdsketchai.js - #cdAi: ✨ Write / ✨ Fix, a preview, ✓
 * Apply). jobWords is pure.
 * 3.268.0 TABS (Tim: "add tabs to the code docker so user can have multiple files at once, if a file like secrets.h is necessary for
 * user input, open it in a new tab automatically"): a tab row over the editor - several sketches open at once (a pick in the list opens
 * one beside the others; each sketch's tabs together, its name before them), ● = changed, not saved, ✕ / middle-click = close (the last
 * tab of a changed sketch asks), Ctrl+Tab / Ctrl+PageDown = the next tab, ＋ = a new file in the sketch, 📄 = a file you closed, 🗑 = a
 * file out of the sketch (never its .ino); the tabs come back next time. A file that still needs your values (lib/arduino.js askOf -
 * secrets.h's "your-network") is marked ✎ with a note over the editor; a new sketch opens on it; ⬆ Upload asks while it is unfilled.
 * afterClose / fileNameOk / starter are pure.
 * 3.269.0 (B5b) 📡 OVER WI-FI: 📡 beside ⬆ Upload opens a line - the board's address (the sketch's own name.local first - the 🎹 synth
 * = bitgen-synth.local - or the last one used; 🔎 Find = the boards arduino-cli finds on the network), its password (empty = the
 * sketch's OTA_PASS), 📡 Upload over Wi-Fi: compiled, then sent by the ESP32 core's espota (lib/arduinoOta.js); a failure says why
 * (the password, not on the network, the firewall). otaHostOf is pure. */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /** where line n (1-based) starts in text */
  function lineStart(text, n) { let i = 0; for (let k = 1; k < n; k++) { const j = text.indexOf("\n", i); if (j < 0) return text.length; i = j + 1; } return i; }
  function problemsHtml(list) {
    if (!list || !list.length) return "";
    return list.map((p, i) => `<div class="cdaprob ${p.kind}" data-i="${i}" title="${p.own ? "go to the line" : esc(p.file)}">${p.kind === "error" ? "✗" : p.kind === "warning" ? "⚠" : "·"} <b>${esc(p.own ? p.file : p.file.split("/").pop())}:${p.line}</b> ${esc(p.msg)}</div>`).join("");
  }
  const kb = (n) => (n >= 1024 * 1024 ? (n / 1048576).toFixed(1) + " MB" : Math.round(n / 1024) + " KB");
  function sizeText(s) { if (!s) return ""; const f = s.flashMax ? ` (${Math.round(s.flash / s.flashMax * 100)}%)` : ""; const r = s.ramMax ? `, globals ${kb(s.ram)} of ${kb(s.ramMax)} (${Math.round(s.ram / s.ramMax * 100)}%)` : ""; return `flash ${kb(s.flash)}${s.flashMax ? " of " + kb(s.flashMax) : ""}${f}${r}`; }
  /** 📌 the board's pins (pure): P = a /api/boards/profiles profile, used = the GPIO numbers the open sketch uses */
  function pinsHtml(P, used) {
    if (!P || !P.pins) return "";
    const u = new Set(used || []), x = P.pins, taken = Object.keys(x.taken).map(Number), usb = Object.keys(x.usb).map(Number), ser = Object.keys(x.serial).map(Number), strap = Object.keys(x.strapping).map(Number);
    const cls = (g) => (taken.includes(g) || usb.includes(g) ? "bad" : strap.includes(g) ? "strap" : "") + (u.has(g) ? " mine" : "");
    const pn = (g, t) => `<span class="pn ${cls(g)}" data-g="${g}" title="${esc(t || "GPIO " + g)}">${g}</span>`;
    const free = x.headers.filter((g) => !taken.includes(g) && !usb.includes(g) && !ser.includes(g) && !x.onBoard.some((o) => o.gpio === g)).sort((a, b) => a - b);
    const tag = (g) => [x.touch.includes(g) ? "touch T" + g : "", x.adc1.includes(g) ? "ADC1" : x.adc2.includes(g) ? "ADC2 (not with Wi-Fi on)" : "", x.jtag.includes(g) ? "JTAG" : "", x.strapping[g] ? "strapping: " + x.strapping[g] : ""].filter(Boolean).join(", ");
    return `<b>📌 ${esc(P.name)}</b> <span class="cdbdim">(${esc(P.model || "")}, ${esc(P.chip)})</span> - <span class="pn mine">n</span> = used by this sketch<table>`
      + `<tr><td>on the board</td><td>${x.onBoard.map((o) => `${pn(o.gpio, o.what)} ${esc(o.what)}`).join(" · ")}</td></tr>`
      + `<tr><td>not free</td><td>${taken.map((g) => pn(g, x.taken[g])).join("")} ${esc(x.taken[taken[0]] || "")} · ${usb.map((g) => pn(g, "USB " + x.usb[g])).join("")} native USB · ${ser.map((g) => pn(g, "Serial " + x.serial[g])).join("")} Serial (UART port)</td></tr>`
      + `<tr><td>careful</td><td>${strap.map((g) => `${pn(g, x.strapping[g])} ${esc(x.strapping[g])}`).join(" · ")}</td></tr>`
      + `<tr><td>free</td><td>${free.map((g) => pn(g, tag(g))).join("")} <span class="cdbdim">(hover for touch / ADC; ADC2 cannot read while Wi-Fi is on)</span></td></tr></table>`;
  }
  /** the board "for" means (pure): v = the pick ("prof:<id>:<port>" | "other"), profiles, typed id -> {fqbn, profile, port, P} */
  function targetOf(v, profiles, typed) {
    const m = /^prof:([^:]+):(\w+)$/.exec(String(v || ""));
    const P = m && (profiles || []).find((x) => x.id === m[1]);
    if (P && P.ports[m[2]]) return { fqbn: P.ports[m[2]].fqbn, profile: P.id, port: m[2], P };
    return { fqbn: String(typed || "").trim(), profile: null, port: null, P: null };
  }
  /** the GPIO numbers a sketch's text uses in pinMode / digitalWrite… or a *pin* / *led* constant (for 📌's marks) */
  function usedPins(text) {
    const out = new Set(), t = String(text || "").replace(/\/\/.*$/gm, "");
    for (const m of t.matchAll(/\b(?:pinMode|digitalWrite|digitalRead|analogRead|analogWrite|ledcAttach(?:Pin)?|touchRead)\s*\(\s*(\d{1,2})\b/g)) out.add(+m[1]);
    for (const m of t.matchAll(/^\s*(?:#define\s+(\w+)\s+(\d{1,2})\b|(?:const\s+)?(?:int|uint8_t|byte)\s+(\w+)\s*=\s*(\d{1,2})\s*;)/gm)) { const n = m[1] || m[3]; if (/pin|led|button|btn|rgb|relay|buzzer|sda|scl/i.test(n)) out.add(+(m[2] || m[4])); }
    return [...out];
  }
  /** what the busy pill says for a job's call (pure) */
  function jobWords(url, body) {
    const u = String(url || "");
    if (/install-cli/.test(u)) return "Installing arduino-cli";
    if (/install-core/.test(u)) return "Installing the " + ((body && body.id) || "board") + " core";
    if (/libs\/install/.test(u)) return "Installing " + ((body && body.name) || "a library");
    if (/libs\/uninstall/.test(u)) return "Removing " + ((body && body.name) || "a library");
    if (/\/compile/.test(u)) return "Compiling " + ((body && body.name) || "the sketch");
    if (/\/upload-ota/.test(u)) return "Uploading " + ((body && body.name) || "the sketch") + " over Wi-Fi";   // 3.269.0
    if (/\/upload/.test(u)) return "Uploading " + ((body && body.name) || "the sketch");
    if (/\/ai/.test(u)) return body && body.mode === "write" ? "The AI is writing the sketch" : "The AI is fixing the sketch";
    return "Working";
  }
  /** 3.267.0: may this "for" upload through the port the 🔌 board is on? (pure) - the same port, or the port a use uploads through
   *  (the native port as a USB host = through the UART port) */
  function portOk(T, b) {
    if (!T || !T.profile || !b || b.profile !== T.profile || !b.portKind) return true;
    const via = (T.P && T.P.ports[T.port] && T.P.ports[T.port].uploadVia) || T.port;
    return via === b.portKind;
  }
  /** 3.269.0: the address a sketch gives its board on the network (pure): ArduinoOTA.setHostname / MDNS.begin / WiFi.setHostname
   *  ("bitgen-synth") -> "bitgen-synth.local" | "" */
  function otaHostOf(files) {
    const t = (files || []).map((f) => String(f.text || "")).join("\n");
    const m = /ArduinoOTA\.setHostname\(\s*"([A-Za-z0-9-]{1,63})"\s*\)/.exec(t) || /MDNS\.begin\(\s*"([A-Za-z0-9-]{1,63})"\s*\)/.exec(t) || /WiFi\.setHostname\(\s*"([A-Za-z0-9-]{1,63})"\s*\)/.exec(t);
    return m ? m[1] + ".local" : "";
  }
  /** 3.268.0: the tab to show after tab i of n closes, act = the one shown (pure) */
  function afterClose(n, act, i) { if (n <= 1) return -1; if (i < act) return act - 1; if (i === act) return Math.min(i, n - 2); return act; }
  /** 3.268.0: a new file's name in a sketch (pure) */
  function fileNameOk(n) { return /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,60}\.(ino|h|hpp|cpp|c)$/.test(String(n || "")); }
  /** 3.268.0: a new file's first text (pure) */
  function starter(n) { return /\.(h|hpp)$/i.test(n) ? "#pragma once\n\n" : /\.(cpp|c)$/i.test(n) ? "#include <Arduino.h>\n\n" : ""; }
  const api = { lineStart, problemsHtml, sizeText, pinsHtml, targetOf, usedPins, jobWords, portOk, afterClose, fileNameOk, starter, otaHostOf };
  const doc = root.document;
  if (!doc) { if (typeof module !== "undefined" && module.exports) module.exports = api; return; }

  const $ = (id) => doc.getElementById(id), KEY = "h3.codedock.sketch", TABS = "h3.codedock.tabs";
  /* 3.268.0 (Tim: "add tabs to the code docker so user can have multiple files at once, if a file like secrets.h is necessary for user
   * input, open it in a new tab automatically"): sks = every sketch open (name -> {name, dir, files [{name, text, ask?, dirty?}]}),
   * open = the tabs [{s: sketch, f: file}], act = the tab shown; sk / cur = its sketch / its file's index (what the rest works on) */
  let on = false, st = null, sk = null, cur = 0, poll = null, lastJob = null, jobSketch = null, fqbnTyped = "", profiles = null, profCur = null, pinsOn = false;
  const sks = new Map(); let open = [], act = -1;
  try { fqbnTyped = root.localStorage.getItem("h3.codedock.fqbn") || ""; } catch (e) { /* fine */ }
  const getJ = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || r.statusText), { status: r.status }); return j; };
  const board = () => (root.H3CodeBoards && root.H3CodeBoards.board && root.H3CodeBoards.board()) || null;
  const fqbn = () => fqbnTyped || ((board() || {}).fqbn) || "";
  const say = (t, bad) => { const o = $("cdaOut"); if (o) { o.textContent = t || ""; o.style.color = bad ? "#ff8a80" : ""; } };
  const isDirty = (s) => !!(s && s.files.some((f) => f.dirty));
  const askTxt = (t, q, d, list) => (typeof root.askText === "function" ? root.askText(t, q, d, list) : Promise.resolve(root.prompt ? root.prompt(q, d) : null));   // the page's own box (window.prompt does not work in the desktop app)
  const sure = async (q) => (typeof root.appConfirm === "function" ? !!(await root.appConfirm(q)) : root.confirm(q));
  function shell() {
    const box = $("cdSketch"); if (!box) return;
    if (box.dataset.built) return;
    box.dataset.built = "1";
    box.innerHTML = `<div class="cdatop" id="cdaSetup"></div>
      <div class="cdabar"><select id="cdaPick" title="Your sketches (a folder each) - a pick opens it in tabs beside the others"></select><button type="button" class="ghost" id="cdaNew" title="A new sketch from a template">＋ New</button>
        <span style="flex:1"></span>
        <label title="The board it is compiled for - the Freenove ESP32-S3 Lite's ports with its own settings, or another board (its id)">for <select id="cdaTarget"></select></label>
        <input id="cdaFqbn" style="width:170px" placeholder="esp32:esp32:esp32s3" title="Another board: its id (FQBN), or from 🔌 ✓ Use">
        <button type="button" class="ghost" id="cdaSave" title="Save the sketch's files (Ctrl+S)">💾</button><button type="button" id="cdaVerify" title="Compile it for the board (✓ Verify) - errors go to their line">✓ Verify</button><button type="button" id="cdaUpload" title="Compile and upload it to the board picked in 🔌 (⬆ Upload)">⬆ Upload</button><button type="button" class="ghost" id="cdaOtaBtn" title="📡 Upload over Wi-Fi - to a board on the network running ArduinoOTA (no cable)">📡</button><button type="button" class="ghost" id="cdaMonBtn" title="🖥 The Serial Monitor + 📈 plotter (what the board prints)">🖥</button><button type="button" class="ghost" id="cdaLibsBtn" title="📚 Libraries - search, install, examples">📚</button><button type="button" class="ghost" id="cdaAiBtn" title="✨ The AI writes the sketch from what you describe, or fixes it from the compile errors">✨</button><button type="button" class="ghost" id="cdaWireBtn" title="⚡ Wiring - the board and what is wired to it, beside the code (hover a wire = its lines in the sketch)">⚡ Wiring</button><button type="button" class="ghost" id="cdaFlowBtn" title="🔀 Flow - the code as a flow chart beside it (click a box = its line; the caret\'s box glows)">🔀 Flow</button><button type="button" class="ghost" id="cdaNodesBtn" title="🧩 Nodes - the sketch as nodes and wires (PCB traces), ⚙ written as its code">🧩 Nodes</button></div>
      <div class="cdainfo" id="cdaInfo"></div><div class="cdapins" id="cdaPins" style="display:none"></div>
      <div class="cdlibs" id="cdLibs" style="display:none"></div><div class="cdai" id="cdAi" style="display:none"></div>
      <div class="cdaota" id="cdaOta" style="display:none">📡 <b>Over Wi-Fi</b> to <input id="cdaOtaHost" list="cdaOtaList" placeholder="bitgen-synth.local or 192.168.1.50" title="The board's name on the network (….local) or its IP (🖥 prints it when it joins the Wi-Fi)"><datalist id="cdaOtaList"></datalist>
        <button type="button" class="ghost" id="cdaOtaFind" title="🔎 The boards arduino-cli finds on the network (ArduinoOTA announces itself)">🔎 Find</button>
        <label title="Empty = the sketch's own OTA_PASS (secrets.h)">password <input id="cdaOtaPass" type="password" placeholder="the sketch's OTA_PASS" style="width:130px"></label>
        <button type="button" id="cdaOtaGo" title="Compile, then send it to the board over Wi-Fi - the board restarts with it">📡 Upload over Wi-Fi</button>
        <div class="cdbdim">The board must already run a sketch with ArduinoOTA (the first upload is over the cable) and be on this PC's Wi-Fi; this PC's firewall must let espota take the board's connection.</div></div>
      <div class="cdatabs"><span id="cdaTabs" title="Ctrl+Tab / Ctrl+PageDown = the next tab · middle-click or ✕ = close"></span><button type="button" class="ghost" id="cdaAddFile" title="＋ A new file in this sketch (config.h, helpers.cpp …)">＋</button><select id="cdaMore" title="Open a file of this sketch you closed" style="display:none"></select><span style="flex:1"></span><button type="button" class="ghost" id="cdaDelFile" title="🗑 Remove this file from the sketch (deletes it - never the .ino)">🗑</button></div>
      <div class="cdaask" id="cdaAsk" style="display:none"></div>
      <div class="cdanodes" id="cdaNodes" style="display:none"></div>
      <div class="cdasplit"><div class="cdaedit"><pre class="cdagutter" id="cdaGutter"></pre><textarea id="cdaText" spellcheck="false" wrap="off"></textarea></div><div class="cdawire" id="cdaWire" style="display:none"></div><div class="cdawire cdaflow" id="cdaFlow" style="display:none"></div></div>
      <div class="cdaprobs" id="cdaProbs"></div><div class="cdaout" id="cdaOut"></div><div class="cdmon" id="cdMon" style="display:none"></div>`;
    $("cdaPick").onchange = () => openSketch($("cdaPick").value);
    $("cdaNew").onclick = newSketch;
    $("cdaSave").onclick = () => save();
    $("cdaVerify").onclick = () => verify();
    $("cdaUpload").onclick = () => upload();
    $("cdaOtaBtn").onclick = () => ota();
    $("cdaOtaGo").onclick = () => uploadOta();
    $("cdaOtaFind").onclick = () => findOta();
    $("cdaOtaHost").onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") uploadOta(); };
    $("cdaOtaPass").onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") uploadOta(); };
    $("cdaMonBtn").onclick = () => monitor();
    $("cdaLibsBtn").onclick = () => panel("cdLibs", "cdaLibsBtn");
    $("cdaAiBtn").onclick = () => panel("cdAi", "cdaAiBtn");
    $("cdaAddFile").onclick = () => addFile();
    $("cdaDelFile").onclick = () => delFile();
    $("cdaMore").onchange = () => { const v = $("cdaMore").value; if (v && sk) openTab(sk.name, v); };
    const tb = $("cdaTabs");
    tb.onclick = (e) => { const x = e.target.closest("[data-x]"); if (x) { closeTab(+x.dataset.x); return; } const b = e.target.closest("[data-i]"); if (b) activate(+b.dataset.i); };
    tb.onauxclick = (e) => { if (e.button !== 1) return; const b = e.target.closest("[data-i],[data-x]"); if (b) { e.preventDefault(); closeTab(+(b.dataset.i || b.dataset.x)); } };
    tb.onmousedown = (e) => { if (e.button === 1) e.preventDefault(); };   // no auto-scroll on a middle-click
    $("cdaFqbn").value = fqbn();
    $("cdaFqbn").onchange = () => { fqbnTyped = $("cdaFqbn").value.trim(); try { root.localStorage.setItem("h3.codedock.fqbn", fqbnTyped); } catch (e) { /* fine */ } if ($("cdaTarget").value !== "other") { $("cdaTarget").value = "other"; pickTarget("other"); } };
    $("cdaTarget").onchange = () => pickTarget($("cdaTarget").value);
    $("cdaInfo").onclick = (e) => { if (e.target.closest("[data-act=pins]")) { pinsOn = !pinsOn; pins(); } };
    const ta = $("cdaText");
    ta.oninput = () => { const f = sk && sk.files[cur]; if (f) { f.text = ta.value; if (!f.dirty) { f.dirty = true; tabs(); } gutter(); } };
    ta.onscroll = () => { $("cdaGutter").scrollTop = ta.scrollTop; };
    ta.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Tab" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); step(e.shiftKey ? -1 : 1); return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === "PageDown" || e.key === "PageUp")) { e.preventDefault(); step(e.key === "PageUp" ? -1 : 1); return; }
      if (e.key === "Tab") { e.preventDefault(); const a = ta.selectionStart, b = ta.selectionEnd; ta.value = ta.value.slice(0, a) + "  " + ta.value.slice(b); ta.selectionStart = ta.selectionEnd = a + 2; ta.oninput(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
    };
    $("cdaProbs").onclick = (e) => { const d = e.target.closest(".cdaprob"); if (d && lastJob && lastJob.result) go(lastJob.result.problems[+d.dataset.i]); };
    $("cdaSetup").onclick = (e) => { const b = e.target.closest("[data-act]"); if (!b) return; if (b.dataset.act === "cli") startJob("/api/arduino/install-cli", {}); else if (b.dataset.act === "core") startJob("/api/arduino/install-core", { id: b.dataset.id }); };
    if (root.H3WiringUi) root.H3WiringUi.wire();   // 3.483.0: ⚡ Wiring beside the editor
  }
  /* ---- 3.262.0: the board pick ---- */
  const TKEY = "h3.codedock.target";
  function wantTarget() {   // the user's own pick, else the board 🔌 ✓ Use picked, else the board picked for now
    let t = ""; try { t = root.localStorage.getItem(TKEY) || ""; } catch (e) { /* fine */ }
    if (t) return t;
    const b = board();
    if (b && b.profile) return `prof:${b.profile}:${b.portKind || "uart"}`;
    if (b || fqbnTyped) return "other";
    const P = profCur && (profiles || []).find((x) => x.id === profCur);
    return P ? `prof:${P.id}:${P.defaultPort}` : "other";
  }
  function targets() {
    const sel = $("cdaTarget"); if (!sel) return;
    const want = wantTarget();
    sel.innerHTML = (profiles || []).map((P) => Object.entries(P.ports).map(([k, v]) => `<option value="prof:${esc(P.id)}:${esc(k)}">${esc(P.short)} · ${esc(v.label)}</option>`).join("")).join("") + `<option value="other">another board (its id) …</option>`;
    sel.value = [...sel.options].some((o) => o.value === want) ? want : "other";
    pickTarget(sel.value, true);
  }
  function target() { return targetOf($("cdaTarget") ? $("cdaTarget").value : "other", profiles, ($("cdaFqbn") && $("cdaFqbn").value) || fqbn()); }
  function pickTarget(v, quiet) {
    if (!quiet) { try { root.localStorage.setItem(TKEY, v); } catch (e) { /* fine */ } }
    const T = target(), f = $("cdaFqbn");
    if (f) { f.style.display = T.P ? "none" : ""; if (!T.P && !f.value) f.value = fqbn(); }
    const info = $("cdaInfo");
    if (info) info.innerHTML = T.P ? `<span title="${esc(T.fqbn)}">⚙ ${esc(T.P.settings)} · ${esc(T.P.ports[T.port].serial)}</span><button type="button" class="ghost" data-act="pins" title="The board's pins - which are free, which are taken (PSRAM / USB / Serial), the LEDs and BOOT">📌 Pins</button>` : "";
    if (!T.P) pinsOn = false;
    pins();
    return T;
  }
  function pins() {
    const box = $("cdaPins"), T = target(); if (!box) return;
    box.style.display = pinsOn && T.P ? "" : "none";
    if (pinsOn && T.P) box.innerHTML = pinsHtml(T.P, sk ? usedPins(sk.files.map((f) => f.text).join("\n")) : []);
  }
  function gutter() {
    // 3.483.0: the lines of the wire under the mouse marked · 3.492.0: and of the 🔀 flow box under the mouse
    const n = (($("cdaText").value.match(/\n/g) || []).length) + 1, Ms = [root.H3WiringUi, root.H3FlowUi].filter((x) => x && x.gutterMark);
    if (!Ms.length) { let s = ""; for (let i = 1; i <= n; i++) s += i + "\n"; $("cdaGutter").textContent = s; return; }
    let s = ""; for (let i = 1; i <= n; i++) s += Ms.some((M) => M.gutterMark(i)) ? `<span class="wl">${i}</span>\n` : i + "\n";
    $("cdaGutter").innerHTML = s;
  }
  /* ---- 3.268.0: the tabs ---- */
  function keepTabs() { try { root.localStorage.setItem(TABS, JSON.stringify({ open, act })); } catch (e) { /* fine */ } }
  function tabs() {
    const box = $("cdaTabs"); if (!box) return;
    const many = new Set(open.map((t) => t.s)).size > 1;
    let h = "", last = null;
    open.forEach((t, i) => {
      const s = sks.get(t.s), f = s && s.files.find((x) => x.name === t.f); if (!f) return;
      if (many && t.s !== last) h += `<span class="cdtsk" title="the sketch ${esc(t.s)}">${esc(t.s)}</span>`;
      last = t.s;
      h += `<span class="cdtabw${i === act ? " on" : ""}${f.dirty ? " dirty" : ""}${f.ask ? " ask" : ""}"><button type="button" class="ghost cdtab${i === act ? " on" : ""}" data-i="${i}" title="${esc(t.s + "/" + t.f)}${f.dirty ? " - changed, not saved" : ""}${f.ask ? " - " + esc(f.ask) : ""}">${esc(t.f)}</button><span class="cdtx" data-x="${i}" title="Close (middle-click too)">✕</span></span>`;
    });
    box.innerHTML = h;
    const more = $("cdaMore");
    if (more) { const rest = sk ? sk.files.filter((f) => !open.some((t) => t.s === sk.name && t.f === f.name)) : []; more.style.display = rest.length ? "" : "none"; more.innerHTML = `<option value="">📄 ${rest.length} closed …</option>` + rest.map((f) => `<option value="${esc(f.name)}">${esc(f.name)}</option>`).join(""); }
    const del = $("cdaDelFile"); if (del) del.disabled = !sk || !sk.files[cur] || sk.files[cur].name === sk.name + ".ino";
    const add = $("cdaAddFile"); if (add) add.disabled = !sk;
  }
  function remember() { const f = act >= 0 && sk && sk.files[cur], ta = $("cdaText"); if (f && ta) f.pos = [ta.selectionStart, ta.selectionEnd, ta.scrollTop]; }
  /** show tab i (its sketch becomes the one ✓ Verify / ⬆ Upload / 💾 work on) */
  function activate(i) {
    remember();
    act = open.length && i >= 0 ? Math.min(open.length - 1, i) : -1;
    const t = open[act]; sk = t ? sks.get(t.s) || null : null; cur = sk ? Math.max(0, sk.files.findIndex((f) => f.name === t.f)) : 0;
    if (sk) { const p = $("cdaPick"); if (p && [...p.options].some((o) => o.value === sk.name)) p.value = sk.name; try { root.localStorage.setItem(KEY, sk.name); } catch (e) { /* fine */ } }
    keepTabs(); show(); return act;
  }
  function step(d) { if (open.length > 1) activate((act + d + open.length) % open.length); }
  /** a tab for file f of sketch s (after that sketch's other tabs); focus = show it */
  function openTab(s, f, focus) {
    let i = open.findIndex((t) => t.s === s && t.f === f);
    if (i < 0) { let at = -1; open.forEach((t, k) => { if (t.s === s) at = k; }); i = at < 0 ? open.length : at + 1; open.splice(i, 0, { s, f }); if (act >= i) act++; }
    if (focus === false) { keepTabs(); tabs(); return i; }
    return activate(i);
  }
  async function closeTab(i) {
    const t = open[i]; if (!t) return false;
    const s = sks.get(t.s), last = open.filter((x) => x.s === t.s).length === 1;
    if (last && isDirty(s) && !(await sure(`${t.s} has changes that are not saved - close it anyway? (the changes are lost)`))) return false;
    remember();
    const nx = afterClose(open.length, act, i);
    open.splice(i, 1); if (last) sks.delete(t.s);
    act = -1; activate(nx);   // -1 first: nothing to remember (the tab is gone)
    return true;
  }
  function show() {
    const ta = $("cdaText"), f = sk && sk.files[cur];
    ta.value = f ? f.text : ""; ta.disabled = !f; tabs(); gutter(); pins();
    if (root.H3WiringUi) root.H3WiringUi.paint();   // 3.483.0
    if (f && f.pos) { ta.setSelectionRange(f.pos[0], f.pos[1]); ta.scrollTop = f.pos[2]; $("cdaGutter").scrollTop = ta.scrollTop; }
    const a = $("cdaAsk");
    if (a) { a.style.display = f && f.ask ? "" : "none"; a.innerHTML = f && f.ask ? `✎ <b>${esc(f.name)}</b> needs your own values - ${esc(f.ask)} (type them in the quotes), then 💾` : ""; }
  }
  /** the sketch's files with their marks reset (a fresh read) */
  const prep = (s) => { s.files.forEach((f) => { f.dirty = false; }); return s; };
  function setup() {
    const box = $("cdaSetup"); if (!box || !st) return;
    const has = (id) => (st.cores || []).find((c) => c.id === id);
    let h = st.cli ? `<span title="${esc(st.cli)}">arduino-cli ✓ ${esc((st.version.match(/Version:\s*([\d.]+)/) || [])[1] || "")}</span>` : `<button type="button" data-act="cli" title="arduino-cli - the official command-line Arduino (a few tens of MB, once, into tools\\arduino-cli)">⬇ arduino-cli</button>`;
    if (st.cli) h += (st.known || []).filter((k) => k.id !== "arduino:renesas_uno").map((k) => has(k.id) ? ` · ${esc(k.name)} ✓ ${esc(has(k.id).version)}` : ` · <button type="button" class="ghost" data-act="core" data-id="${esc(k.id)}" title="${k.big ? "its compilers - a few hundred MB, once" : "once"}">⬇ ${esc(k.name)}</button>`).join("");
    const j = st.job; if (j && j.state === "running") h += ` · <span class="cdbdim">${esc(j.kind)}: ${esc((j.lines || []).slice(-1)[0] || "…")}</span>`;
    h += ` · <span class="cdbdim" title="${esc(st.dir)}">sketches: ${esc(st.dir)}</span>`;
    box.innerHTML = h;
  }
  async function refresh() {
    if (!profiles) { try { const j = await getJ("/api/boards/profiles"); profiles = j.profiles || []; profCur = j.current || null; } catch (e) { profiles = []; } targets(); }
    try { st = await getJ("/api/arduino/status"); } catch (e) { st = { cli: null, cores: [], known: [], dir: "", error: e.message }; }
    setup();
    let L = { sketches: [] }; try { L = await getJ("/api/arduino/sketches"); } catch (e) { /* none */ }
    const pick = $("cdaPick"), want = (sk && sk.name) || (() => { try { return root.localStorage.getItem(KEY) || ""; } catch (e) { return ""; } })();
    pick.innerHTML = L.sketches.length ? L.sketches.map((s) => `<option value="${esc(s.name)}"${s.name === want ? " selected" : ""}>${esc(s.name)}</option>`).join("") : `<option value="">(no sketches - ＋ New)</option>`;
    if (!sks.size && L.sketches.length) await restore(L, want);
    else if (!sks.size) show();
    return st;
  }
  /** 3.268.0: the tabs open last time (the sketches still there), else the sketch picked last */
  async function restore(L, want) {
    let saved = null; try { saved = JSON.parse(root.localStorage.getItem(TABS) || "null"); } catch (e) { saved = null; }
    const have = new Set(L.sketches.map((s) => s.name));
    if (saved && Array.isArray(saved.open) && saved.open.length) {
      for (const n of [...new Set(saved.open.map((t) => String(t.s)))].filter((n) => have.has(n))) { try { sks.set(n, prep(await getJ("/api/arduino/sketch?name=" + encodeURIComponent(n)))); } catch (e) { /* gone */ } }
      open = saved.open.filter((t) => sks.has(t.s) && sks.get(t.s).files.some((f) => f.name === t.f)).map((t) => ({ s: t.s, f: t.f }));
      for (const n of [...sks.keys()]) if (!open.some((t) => t.s === n)) sks.delete(n);
      if (open.length) { act = -1; activate(Math.min(Math.max(0, +saved.act || 0), open.length - 1)); return; }
    }
    await openSketch(have.has(want) ? want : L.sketches[0].name);
  }
  /** open a sketch: its files as tabs beside the ones open (a sketch open already: its first tab shown). o.file = that tab,
   *  o.askFirst = the file that needs the user's values first (a new sketch), o.reload = read it again */
  async function openSketch(name, o) {
    if (!name) return null; o = o || {};
    try {
      let s = sks.get(name);
      if (!s || o.reload) {
        const fresh = prep(await getJ("/api/arduino/sketch?name=" + encodeURIComponent(name)));
        if (s) { s.files = fresh.files; s.dir = fresh.dir; open = open.filter((t) => t.s !== name || s.files.some((f) => f.name === t.f)); } else { s = fresh; sks.set(name, s); }
      }
      if (!open.some((t) => t.s === name) || o.reload) s.files.forEach((f) => openTab(name, f.name, false));
      const ask = s.files.find((f) => f.ask), want = o.file || (o.askFirst && ask ? ask.name : null);
      let i = want ? open.findIndex((t) => t.s === name && t.f === want) : -1; if (i < 0) i = open.findIndex((t) => t.s === name);
      activate(i);
      if (!o.quiet) say(ask ? `✎ ${ask.name}: ${ask.ask} - then 💾` : "");
      const pr = $("cdaProbs"); if (pr) pr.innerHTML = "";
    } catch (e) { say(e.message, true); }
    return sk;
  }
  async function newSketch() {
    let L = { templates: [] }; try { L = await getJ("/api/arduino/sketches"); } catch (e) { /* none */ }
    // the page's own text box (askText); a click on a template = picked
    const name = String((await askTxt("📝 New sketch", "Its name - letters, digits, _ and - (a folder of that name):", "MySketch")) || "").trim(); if (!name) return null;
    const T = target(), mine = L.templates.filter((t) => t.board && T.P && t.board === T.P.short), rest = L.templates.filter((t) => !mine.includes(t));
    const order = mine.concat(rest), def = (mine[0] || L.templates[1] || L.templates[0] || {}).name || "Blank";
    const pickT = String((await askTxt("📝 New sketch", mine.length ? `Start from (the first ${mine.length} are written for the ${T.P.short}):` : "Start from:", def, order.map((t) => t.name))) || "").trim();
    if (!pickT) return null;
    const t = L.templates.find((x) => x.name === pickT) || L.templates[0] || { id: "blank" };
    try {
      const made = prep(await getJ("/api/arduino/sketches", { name, template: t.id })); sks.set(name, made); try { root.localStorage.setItem(KEY, name); } catch (e) { /* fine */ }
      await refresh(); await openSketch(name, { askFirst: true, quiet: true });   // 3.268.0: beside the tabs open; secrets.h (your Wi-Fi) shown first
      // 3.267.0: a sketch made for one use of the board (🎹 the synth: the native port as a USB host) switches "for" to it
      if (t.port && T.P && T.P.ports[t.port] && $("cdaTarget")) { const v = `prof:${T.P.id}:${t.port}`; $("cdaTarget").value = v; pickTarget(v); }
      const ask = sk && sk.files.find((f) => f.ask);
      say(`＋ ${name} (${t.name || "Blank"})` + (t.port && T.P && T.P.ports[t.port] ? ` - "for" = ${T.P.ports[t.port].label}` : "") + (t.libraries ? ` · it needs ${t.libraries.join(" + ")} (📚)` : "") + (ask ? ` · ✎ ${ask.name}: ${ask.ask}, then 💾` : ""));
      return sk;
    }
    catch (e) { say(e.message, true); return null; }
  }
  /** 💾 the shown sketch (every file of it) */
  async function save() {
    if (!sk) return null;
    const s = sk;
    try {
      const r = await getJ("/api/arduino/sketch", { name: s.name, files: s.files.map((f) => ({ name: f.name, text: f.text })) });
      s.files.forEach((f) => { f.dirty = false; if (r.asks && f.name in r.asks) { if (r.asks[f.name]) f.ask = r.asks[f.name]; else delete f.ask; } });
      if (s === sk) { remember(); show(); }
      const left = s.files.filter((f) => f.ask);
      say(`💾 saved ${r.saved.join(", ")}` + (left.length ? ` · ✎ still to fill in: ${left.map((f) => f.name + " (" + f.ask.replace(/^fill in /, "") + ")").join(", ")}` : ""));
      return r;
    } catch (e) { say(e.message, true); return null; }
  }
  /** ＋ a new file in the shown sketch */
  async function addFile(nameIn) {
    if (!sk) { say("open or make a sketch first (＋ New)", true); return null; }
    const n = String(nameIn || (await askTxt("＋ New file", `A new file in ${sk.name} - its name, ending .h, .cpp, .c or .ino:`, "config.h")) || "").trim(); if (!n) return null;
    if (!fileNameOk(n)) { say("✗ a file name like config.h, helpers.cpp or more.ino (letters, digits, _ - .)", true); return null; }
    const same = sk.files.find((f) => f.name.toLowerCase() === n.toLowerCase());
    if (same) { openTab(sk.name, same.name); say(`${same.name} is in ${sk.name} already - it is open`); return null; }
    sk.files.push({ name: n, text: starter(n), dirty: true }); openTab(sk.name, n);
    return save();
  }
  /** 🗑 the shown file out of its sketch (asked first; never the .ino) */
  async function delFile() {
    const f = act >= 0 && sk && sk.files[cur]; if (!f) return null;
    if (f.name === sk.name + ".ino") { say(`✗ ${f.name} is the sketch itself - it cannot be removed`, true); return null; }
    if (!(await sure(`🗑 Remove ${f.name} from ${sk.name}? (the file is deleted)`))) return null;
    try { await getJ("/api/arduino/sketch/remove", { name: sk.name, file: f.name }); } catch (e) { if (e.status !== 404) { say(e.message, true); return null; } }
    const s = sk; s.files = s.files.filter((x) => x !== f);
    const nx = afterClose(open.length, act, act); open.splice(act, 1); act = -1; activate(nx);
    say(`🗑 ${f.name} removed from ${s.name}`); return true;
  }
  async function startJob(url, body) {
    try { await getJ(url, body); } catch (e) { say(e.message, true); return null; }
    clearInterval(poll);
    const B = root.H3Busy, words = jobWords(url, body), tok = B && B.begin ? B.begin(words) : 0;   // 3.264.0: the busy pill until it ends
    return new Promise((done) => {
      poll = setInterval(async () => {
        let j; try { j = await getJ("/api/arduino/job"); } catch (e) { return; }
        lastJob = j; say((j.lines || []).slice(-6).join("\n"), j.state === "error");
        if (tok && B.update) { const last = (j.lines || []).filter((l) => String(l).trim()).slice(-1)[0]; if (last) B.update(tok, words + " - " + String(last).replace(/^\[[a-z.!]+\]\s*/i, "").slice(0, 60)); }
        if (st) { st.job = j; setup(); }
        if (j.state !== "running") { clearInterval(poll); if (tok && B.end) B.end(tok, j.state === "done"); await refresh(); done(j); }
      }, 1000);
    });
  }
  /* ---- 3.264.0: for 📚 (cdlibs.js) and ✨ (cdsketchai.js) ---- */
  function afterBuild(r, j) {   // a compile's leftovers: missing headers -> 📚 offers; errors -> ✨ Fix offered
    if (root.H3ArduinoLibs && r && r.missingHeaders && r.missingHeaders.length) root.H3ArduinoLibs.offer(r.missingHeaders);
    if (root.H3SketchAi) root.H3SketchAi.lastBuild(r, j);
  }
  /** the AI's files into the open sketch (replaced by name, new ones added), saved */
  async function apply(files) {
    if (!sk || !files || !files.length) return null;
    remember();
    for (const f of files) { const i = sk.files.findIndex((x) => x.name === f.name); if (i >= 0) { sk.files[i].text = f.text; sk.files[i].dirty = true; } else { sk.files.push({ name: f.name, text: f.text, dirty: true }); openTab(sk.name, f.name, false); } }
    show(); return save();
  }
  function panel(id, btnId, v) {   // 📚 / ✨ sections above the editor - one open at a time
    const box = $(id); if (!box) return false;
    const want = v == null ? box.style.display === "none" : !!v;
    for (const [i, b] of [["cdLibs", "cdaLibsBtn"], ["cdAi", "cdaAiBtn"]]) { const x = $(i); if (x) x.style.display = i === id && want ? "" : "none"; const bb = $(b); if (bb) bb.classList.toggle("on", i === id && want); }
    if (want && id === "cdLibs" && root.H3ArduinoLibs) root.H3ArduinoLibs.mount(box);
    if (want && id === "cdAi" && root.H3SketchAi) root.H3SketchAi.mount(box);
    return want;
  }
  async function verify() {
    if (!sk) { say("open or make a sketch first (＋ New)", true); return null; }
    if (isDirty(sk)) await save();
    const T = target(), fb = T.fqbn || fqbn(); jobSketch = sk.name;
    $("cdaProbs").innerHTML = ""; say("✓ Verify " + sk.name + " for " + (T.P ? T.P.short + " (" + T.P.ports[T.port].label + ")" : fb || "?") + "…");
    const j = await startJob("/api/arduino/compile", T.profile ? { name: sk.name, fqbn: fb, profile: T.profile } : { name: sk.name, fqbn: fb }); if (!j) return null;
    const r = j.result || {};
    afterBuild(r, j);
    $("cdaProbs").innerHTML = problemsHtml(r.problems);
    if (r.ok) say(`✓ ${sk.name} compiled in ${r.secs} s` + (r.size ? " - " + sizeText(r.size) : "") + (r.problems && r.problems.length ? ` · ${r.problems.length} warning(s)` : "") + (r.pinCheck ? ` · pins checked for the ${r.pinCheck}` : ""));
    else if (r.missingCore) say(`✗ the ${r.missingCore} core is not installed - ⬇ it above, then ✓ Verify again`, true);
    else if (r.problems && r.problems.length) { say(`✗ ${r.problems.filter((p) => p.kind === "error").length} error(s) - click one to go to its line`, true); const first = r.problems.find((p) => p.own && p.kind === "error"); if (first) go(first); }
    else say("✗ " + (r.error || j.error || "it did not compile"), true);
    pins();
    return r;
  }
  /* ---- 3.263.0: ⬆ Upload + 🖥 ---- */
  function monitor(v) {
    const m = $("cdMon"); if (!m) return false;
    const want = v == null ? m.style.display === "none" : !!v;
    m.style.display = want ? "" : "none"; $("cdaMonBtn").classList.toggle("on", want);
    try { root.localStorage.setItem("h3.codedock.mon", want ? "1" : "0"); } catch (e) { /* fine */ }
    if (want && root.H3Monitor) { root.H3Monitor.mount(m); root.H3Monitor.ports(); }
    return want;
  }
  async function upload() {
    if (!sk) { say("open or make a sketch first (＋ New)", true); return null; }
    const b = board(), T = target(), fb = T.fqbn || fqbn();
    if (!b || !b.port) { say("✗ pick the board in 🔌 first (✓ Use) - the upload goes to its port", true); return null; }
    if (!portOk(T, b)) { say(`✗ the board in 🔌 is on its ${T.P.ports[b.portKind].label} - set "for" to that port too (each port has its own settings)`, true); return null; }
    if (isDirty(sk)) await save();
    const ask = sk.files.find((f) => f.ask);   // 3.268.0: secrets.h still "your-network"? - shown, asked first
    if (ask && !(await sure(`${ask.name} still needs your own values (${ask.ask}) - upload anyway?`))) { openTab(sk.name, ask.name); say(`✎ ${ask.name}: ${ask.ask}, then 💾 and ⬆ Upload`, true); return null; }
    jobSketch = sk.name;
    $("cdaProbs").innerHTML = ""; say("⬆ Upload " + sk.name + " to " + b.port + "…");
    const body = { name: sk.name, fqbn: fb, port: b.port }; if (T.profile) body.profile = T.profile;
    const j = await startJob("/api/arduino/upload", body); if (!j) return null;
    const r = j.result || {};
    afterBuild(r, j);
    $("cdaProbs").innerHTML = problemsHtml(r.problems);
    if (r.uploaded) say(`✓ ${sk.name} uploaded to ${r.port} in ${r.uploadSecs} s` + (r.size ? " - " + sizeText(r.size) : "") + (r.problems && r.problems.length ? ` · ${r.problems.length} warning(s)` : "") + " - 🖥 shows what it prints");
    else if (r.stage === "upload") say(`✗ the upload to ${r.port} failed - ${r.hint || "the log above says why"}`, true);
    else if (r.missingCore) say(`✗ the ${r.missingCore} core is not installed - ⬇ it above, then ⬆ Upload again`, true);
    else if (r.problems && r.problems.some((p) => p.kind === "error")) { say(`✗ it did not compile - ${r.problems.filter((p) => p.kind === "error").length} error(s), nothing uploaded`, true); const first = r.problems.find((p) => p.own && p.kind === "error"); if (first) go(first); }
    else say("✗ " + (r.error || j.error || "it did not upload"), true);
    pins();
    return r;
  }
  /* ---- 3.269.0 (B5b): 📡 over Wi-Fi ---- */
  const OKEY = "h3.codedock.otahost";
  function ota(v) {
    const box = $("cdaOta"); if (!box) return false;
    const want = v == null ? box.style.display === "none" : !!v;
    box.style.display = want ? "" : "none"; $("cdaOtaBtn").classList.toggle("on", want);
    if (want) { const h = $("cdaOtaHost"); let last = ""; try { last = root.localStorage.getItem(OKEY) || ""; } catch (e) { /* fine */ } if (!h.value) h.value = (sk && otaHostOf(sk.files)) || last; }
    return want;
  }
  async function findOta() {
    say("🔎 looking for boards on the network (3 s)…");
    try {
      const j = await getJ("/api/arduino/netports"), ps = j.ports || [], dl = $("cdaOtaList"), own = sk ? otaHostOf(sk.files) : "";
      dl.innerHTML = (own ? [`<option value="${esc(own)}">this sketch's name</option>`] : []).concat(ps.map((x) => `<option value="${esc(x.address)}">${esc(x.label + (x.name ? " · " + x.name : ""))}</option>`)).join("");
      if (ps.length && !$("cdaOtaHost").value) $("cdaOtaHost").value = ps[0].address;
      say(ps.length ? `🔎 ${ps.length} on the network: ${ps.map((x) => x.label).join(", ")}` : `🔎 none found by name - type its address${own ? " (" + own + ")" : ""} or its IP (🖥 prints it)`);
      return ps;
    } catch (e) { say(e.message, true); return null; }
  }
  async function uploadOta() {
    if (!sk) { say("open or make a sketch first (＋ New)", true); return null; }
    const host = String($("cdaOtaHost").value || "").trim(), T = target(), fb = T.fqbn || fqbn();
    if (!host) { say("✗ 📡 type the board's address - its name (bitgen-synth.local) or its IP", true); $("cdaOtaHost").focus(); return null; }
    if (isDirty(sk)) await save();
    const ask = sk.files.find((f) => f.ask);
    if (ask && !(await sure(`${ask.name} still needs your own values (${ask.ask}) - upload anyway?`))) { openTab(sk.name, ask.name); say(`✎ ${ask.name}: ${ask.ask}, then 💾 and 📡`, true); return null; }
    try { root.localStorage.setItem(OKEY, host); } catch (e) { /* fine */ }
    jobSketch = sk.name; $("cdaProbs").innerHTML = ""; say("📡 Upload " + sk.name + " to " + host + " over Wi-Fi…");
    const body = { name: sk.name, fqbn: fb, host, password: $("cdaOtaPass").value || "" }; if (T.profile) body.profile = T.profile;
    const j = await startJob("/api/arduino/upload-ota", body); if (!j) return null;
    const r = j.result || {};
    afterBuild(r, j);
    $("cdaProbs").innerHTML = problemsHtml(r.problems);
    if (r.uploaded) say(`✓ ${sk.name} uploaded to ${r.port} over Wi-Fi in ${r.uploadSecs} s` + (r.size ? " - " + sizeText(r.size) : "") + " - the board restarts with it");
    else if (r.stage === "upload") say(`✗ the Wi-Fi upload to ${r.port} failed - ${r.hint || "the log above says why"}`, true);
    else if (r.missingCore) say(`✗ the ${r.missingCore} core is not installed - ⬇ it above, then 📡 again`, true);
    else if (r.problems && r.problems.some((p) => p.kind === "error")) { say(`✗ it did not compile - ${r.problems.filter((p) => p.kind === "error").length} error(s), nothing sent`, true); const first = r.problems.find((p) => p.own && p.kind === "error"); if (first) go(first); }
    else say("✗ " + (r.error || j.error || "it did not upload"), true);
    return r;
  }
  /** a problem -> its file's tab, the line selected and scrolled to */
  function go(p) {
    const s = (!(p && p.here) && jobSketch && sks.get(jobSketch)) || sk;   // 3.483.0: here = the sketch shown (⚡ Wiring), not the last job's
    if (!p || !p.own || !s) return false;
    if (!s.files.some((f) => f.name === p.file)) return false;
    if (!(sk === s && s.files[cur] && s.files[cur].name === p.file)) openTab(s.name, p.file);
    const ta = $("cdaText"), a = lineStart(ta.value, p.line), b = ta.value.indexOf("\n", a);
    ta.focus(); ta.setSelectionRange(a, b < 0 ? ta.value.length : b);
    const lh = parseFloat(root.getComputedStyle(ta).lineHeight) || 16; ta.scrollTop = Math.max(0, (p.line - 4) * lh); $("cdaGutter").scrollTop = ta.scrollTop;
    return true;
  }
  function showPanel(v) {
    on = v == null ? !on : !!v;
    if (on && root.H3CodeBoards && root.H3CodeBoards.state().on) root.H3CodeBoards.show(false);
    const box = $("cdSketch"), view = $("cdView"), btn = $("cdSketchBtn");
    if (on) shell();
    if (box) box.style.display = on ? "" : "none";
    if (view) view.style.display = on ? "none" : "";
    if (btn) btn.classList.toggle("on", on);
    if (on) { if ($("cdaFqbn") && !fqbnTyped) $("cdaFqbn").value = fqbn(); if (profiles) targets(); refresh(); let m = "0"; try { m = root.localStorage.getItem("h3.codedock.mon") || "0"; } catch (e) { /* fine */ } if (m === "1") monitor(true); }
    return on;
  }
  function wire() {
    const btn = $("cdSketchBtn"); if (!btn) return false;
    btn.addEventListener("click", () => showPanel());
    const bb = $("cdBoardsBtn"); if (bb) bb.addEventListener("click", () => { if (on) showPanel(false); }, true);
    return true;
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.H3Arduino = Object.assign({ show: showPanel, refresh, openSketch, newSketch, save, verify, upload, monitor, go, target, pickTarget, runJob: startJob, say, apply, panel, sketch: () => sk, refreshSketches: refresh,
    openTab, closeTab, activate, addFile, delFile,   // 3.268.0
    gutter,   // 3.483.0 (⚡ Wiring marks lines)
    ota, uploadOta, findOta,   // 3.269.0
    state: () => ({ on, st, sk, cur, dirty: isDirty(sk), lastJob, profiles, pinsOn, tabs: open.map((t) => t.s + "/" + t.f), act, sketches: [...sks.keys()] }) }, api);
})(typeof window !== "undefined" ? window : globalThis);
