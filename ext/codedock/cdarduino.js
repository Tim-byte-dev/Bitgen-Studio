/* ext/codedock/cdarduino.js — 3.261.0: 📝 SKETCHES - the ESP32 / Arduino IDE in the 💻 Code docker, step 2 (window.H3Arduino).
 * Tim: "please continue with the esp32/arduino" (claude/PROPOSAL-ESP32-IDE.md B2). 📝 on the docker's bar swaps the view for the
 * sketch panel (routes/arduino.js, lib/arduino.js):
 *   SETUP      ⬇ arduino-cli (once) · the board cores: ⬇ ESP32 / ⬇ Arduino AVR (once - the ESP32 one is a few hundred MB)
 *   SKETCH     pick one / ＋ New (Blank, Blink, Serial hello, Wi-Fi scan) - a folder <name>/<name>.ino in the 🧰 folder's sketches/
 *   EDITOR     a tab per file, line numbers, Tab = 2 spaces; 💾 Save (Ctrl+S)
 *   ✓ VERIFY   compiles for the board picked in 🔌 (✓ Use) or the board id typed; errors / warnings listed - a click goes to the line;
 *              the flash / RAM it takes; a missing core = its ⬇ offered
 * problemsHtml / lineStart are pure. */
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
  const api = { lineStart, problemsHtml, sizeText };
  const doc = root.document;
  if (!doc) { if (typeof module !== "undefined" && module.exports) module.exports = api; return; }

  const $ = (id) => doc.getElementById(id), KEY = "h3.codedock.sketch";
  let on = false, st = null, sk = null, cur = 0, dirty = false, poll = null, lastJob = null, fqbnTyped = "";
  try { fqbnTyped = root.localStorage.getItem("h3.codedock.fqbn") || ""; } catch (e) { /* fine */ }
  const getJ = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.statusText); return j; };
  const board = () => (root.H3CodeBoards && root.H3CodeBoards.board && root.H3CodeBoards.board()) || null;
  const fqbn = () => fqbnTyped || ((board() || {}).fqbn) || "";
  const say = (t, bad) => { const o = $("cdaOut"); if (o) { o.textContent = t || ""; o.style.color = bad ? "#ff8a80" : ""; } };
  function shell() {
    const box = $("cdSketch"); if (!box) return;
    if (box.dataset.built) return;
    box.dataset.built = "1";
    box.innerHTML = `<div class="cdatop" id="cdaSetup"></div>
      <div class="cdabar"><select id="cdaPick" title="Your sketches (a folder each)"></select><button type="button" class="ghost" id="cdaNew" title="A new sketch from a template">＋ New</button>
        <span id="cdaTabs" style="display:flex;gap:3px;flex-wrap:wrap"></span><span style="flex:1"></span>
        <label title="The board it is compiled for - from 🔌 ✓ Use, or type a board id (FQBN) like esp32:esp32:esp32s3">for <input id="cdaFqbn" style="width:170px" placeholder="esp32:esp32:esp32s3"></label>
        <button type="button" class="ghost" id="cdaSave" title="Save the sketch's files (Ctrl+S)">💾</button><button type="button" id="cdaVerify" title="Compile it for the board (✓ Verify) - errors go to their line">✓ Verify</button></div>
      <div class="cdaedit"><pre class="cdagutter" id="cdaGutter"></pre><textarea id="cdaText" spellcheck="false" wrap="off"></textarea></div>
      <div class="cdaprobs" id="cdaProbs"></div><div class="cdaout" id="cdaOut"></div>`;
    $("cdaPick").onchange = () => openSketch($("cdaPick").value);
    $("cdaNew").onclick = newSketch;
    $("cdaSave").onclick = () => save();
    $("cdaVerify").onclick = () => verify();
    $("cdaFqbn").value = fqbn();
    $("cdaFqbn").onchange = () => { fqbnTyped = $("cdaFqbn").value.trim(); try { root.localStorage.setItem("h3.codedock.fqbn", fqbnTyped); } catch (e) { /* fine */ } };
    const ta = $("cdaText");
    ta.oninput = () => { if (sk && sk.files[cur]) { sk.files[cur].text = ta.value; dirty = true; gutter(); } };
    ta.onscroll = () => { $("cdaGutter").scrollTop = ta.scrollTop; };
    ta.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Tab") { e.preventDefault(); const a = ta.selectionStart, b = ta.selectionEnd; ta.value = ta.value.slice(0, a) + "  " + ta.value.slice(b); ta.selectionStart = ta.selectionEnd = a + 2; ta.oninput(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
    };
    $("cdaProbs").onclick = (e) => { const d = e.target.closest(".cdaprob"); if (d && lastJob && lastJob.result) go(lastJob.result.problems[+d.dataset.i]); };
    $("cdaSetup").onclick = (e) => { const b = e.target.closest("[data-act]"); if (!b) return; if (b.dataset.act === "cli") startJob("/api/arduino/install-cli", {}); else if (b.dataset.act === "core") startJob("/api/arduino/install-core", { id: b.dataset.id }); };
  }
  function gutter() { const n = (($("cdaText").value.match(/\n/g) || []).length) + 1; let s = ""; for (let i = 1; i <= n; i++) s += i + "\n"; $("cdaGutter").textContent = s; }
  function tabs() {
    $("cdaTabs").innerHTML = sk ? sk.files.map((f, i) => `<button type="button" class="ghost cdtab${i === cur ? " on" : ""}" data-i="${i}">${esc(f.name)}</button>`).join("") : "";
    $("cdaTabs").querySelectorAll("[data-i]").forEach((b) => { b.onclick = () => { cur = +b.dataset.i; show(); }; });
  }
  function show() { const ta = $("cdaText"); ta.value = sk && sk.files[cur] ? sk.files[cur].text : ""; ta.disabled = !sk; tabs(); gutter(); }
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
    try { st = await getJ("/api/arduino/status"); } catch (e) { st = { cli: null, cores: [], known: [], dir: "", error: e.message }; }
    setup();
    let L = { sketches: [] }; try { L = await getJ("/api/arduino/sketches"); } catch (e) { /* none */ }
    const pick = $("cdaPick"), want = (sk && sk.name) || (() => { try { return root.localStorage.getItem(KEY) || ""; } catch (e) { return ""; } })();
    pick.innerHTML = L.sketches.length ? L.sketches.map((s) => `<option value="${esc(s.name)}"${s.name === want ? " selected" : ""}>${esc(s.name)}</option>`).join("") : `<option value="">(no sketches - ＋ New)</option>`;
    if (!sk && L.sketches.length) await openSketch(L.sketches.some((s) => s.name === want) ? want : L.sketches[0].name);
    else if (!sk) show();
    return st;
  }
  async function openSketch(name) {
    if (!name) return null;
    if (dirty && sk && !(await confirmLose())) { $("cdaPick").value = sk.name; return sk; }
    try { sk = await getJ("/api/arduino/sketch?name=" + encodeURIComponent(name)); cur = 0; dirty = false; try { root.localStorage.setItem(KEY, name); } catch (e) { /* fine */ } show(); say(""); $("cdaProbs").innerHTML = ""; }
    catch (e) { say(e.message, true); }
    return sk;
  }
  async function confirmLose() { const q = `${sk.name} has changes that are not saved - open the other sketch anyway?`; return typeof root.appConfirm === "function" ? !!(await root.appConfirm(q)) : root.confirm(q); }
  async function newSketch() {
    let L = { templates: [] }; try { L = await getJ("/api/arduino/sketches"); } catch (e) { /* none */ }
    // the page's own text box (askText - window.prompt does not work in the desktop app); a click on a template = picked
    const ask = typeof root.askText === "function" ? root.askText : (t, q, d) => Promise.resolve(root.prompt ? root.prompt(q, d) : null);
    const name = String((await ask("📝 New sketch", "Its name - letters, digits, _ and - (a folder of that name):", "MySketch")) || "").trim(); if (!name) return null;
    const pickT = String((await ask("📝 New sketch", "Start from:", (L.templates[1] || L.templates[0] || {}).name || "Blank", L.templates.map((t) => t.name))) || "").trim();
    if (!pickT) return null;
    const t = L.templates.find((x) => x.name === pickT) || L.templates[0] || { id: "blank" };
    try { sk = await getJ("/api/arduino/sketches", { name, template: t.id }); cur = 0; dirty = false; try { root.localStorage.setItem(KEY, name); } catch (e) { /* fine */ } await refresh(); show(); say(`＋ ${name} (${t.name || "Blank"})`); return sk; }
    catch (e) { say(e.message, true); return null; }
  }
  async function save() {
    if (!sk) return null;
    try { const r = await getJ("/api/arduino/sketch", { name: sk.name, files: sk.files }); dirty = false; say(`💾 saved ${r.saved.join(", ")}`); return r; } catch (e) { say(e.message, true); return null; }
  }
  async function startJob(url, body) {
    try { await getJ(url, body); } catch (e) { say(e.message, true); return null; }
    clearInterval(poll);
    return new Promise((done) => {
      poll = setInterval(async () => {
        let j; try { j = await getJ("/api/arduino/job"); } catch (e) { return; }
        lastJob = j; say((j.lines || []).slice(-6).join("\n"), j.state === "error");
        if (st) { st.job = j; setup(); }
        if (j.state !== "running") { clearInterval(poll); await refresh(); done(j); }
      }, 1000);
    });
  }
  async function verify() {
    if (!sk) { say("open or make a sketch first (＋ New)", true); return null; }
    if (dirty) await save();
    const fb = ($("cdaFqbn").value || "").trim() || fqbn();
    $("cdaProbs").innerHTML = ""; say("✓ Verify " + sk.name + " for " + (fb || "?") + "…");
    const j = await startJob("/api/arduino/compile", { name: sk.name, fqbn: fb }); if (!j) return null;
    const r = j.result || {};
    $("cdaProbs").innerHTML = problemsHtml(r.problems);
    if (r.ok) say(`✓ ${sk.name} compiled in ${r.secs} s` + (r.size ? " - " + sizeText(r.size) : "") + (r.problems && r.problems.length ? ` · ${r.problems.length} warning(s)` : ""));
    else if (r.missingCore) say(`✗ the ${r.missingCore} core is not installed - ⬇ it above, then ✓ Verify again`, true);
    else if (r.problems && r.problems.length) { say(`✗ ${r.problems.filter((p) => p.kind === "error").length} error(s) - click one to go to its line`, true); const first = r.problems.find((p) => p.own && p.kind === "error"); if (first) go(first); }
    else say("✗ " + (r.error || j.error || "it did not compile"), true);
    return r;
  }
  /** a problem -> its file's tab, the line selected and scrolled to */
  function go(p) {
    if (!p || !p.own || !sk) return false;
    const i = sk.files.findIndex((f) => f.name === p.file); if (i < 0) return false;
    if (i !== cur) { cur = i; show(); }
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
    if (on) { if ($("cdaFqbn") && !fqbnTyped) $("cdaFqbn").value = fqbn(); refresh(); }
    return on;
  }
  function wire() {
    const btn = $("cdSketchBtn"); if (!btn) return false;
    btn.addEventListener("click", () => showPanel());
    const bb = $("cdBoardsBtn"); if (bb) bb.addEventListener("click", () => { if (on) showPanel(false); }, true);
    return true;
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.H3Arduino = Object.assign({ show: showPanel, refresh, openSketch, newSketch, save, verify, go, state: () => ({ on, st, sk, cur, dirty, lastJob }) }, api);
})(typeof window !== "undefined" ? window : globalThis);
