/* ext/codedock/cdlibs.js — 3.264.0: 📚 ARDUINO LIBRARIES in the 📝 sketch panel (window.H3ArduinoLibs) - step 4 of the ESP32 / Arduino IDE
 * (claude/PROPOSAL-ESP32-IDE.md B4). The Library Manager of arduino-cli (the same libraries as the Arduino IDE) - routes/arduino.js
 * /api/arduino/libs*, lib/arduinoLibs.js:
 *   🔍 search the index (name, author, what it does, its version) -> ⬇ Install (with what it needs) / ✓ installed / ⬆ a newer one
 *   Installed: each library, its version, 🗑 (your own ones), its examples -> ⧉ as a new sketch
 *   offer(headers): a compile that could not find "Foo.h" -> the libraries that give it, each with ⬇ Install (cdarduino.js calls it)
 * The installs are jobs (the busy pill + the log - H3Arduino.runJob). resultHtml / installedHtml are pure. */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /** one search result (pure): have = {name: installed version} */
  function resultHtml(l, have) {
    const v = have && have[l.name];
    const act = v ? (v === l.version ? `<span class="cdbok">✓ installed ${esc(v)}</span>` : `<button type="button" class="ghost" data-act="install" data-name="${esc(l.name)}" title="Update ${esc(v)} -> ${esc(l.version)}">⬆ ${esc(l.version)}</button>`)
      : `<button type="button" data-act="install" data-name="${esc(l.name)}" title="Install ${esc(l.name)} ${esc(l.version)} (and the libraries it needs)">⬇ Install</button>`;
    return `<div class="cdlrow"><div class="cdlhead"><b>${esc(l.name)}</b> <span class="cdbdim">${esc(l.version)}${l.author ? " · " + esc(l.author.split(/[<,]/)[0].trim()) : ""}${l.category ? " · " + esc(l.category) : ""}</span><span style="flex:1"></span>${act}</div>`
      + (l.sentence ? `<div class="cdbdim">${esc(l.sentence)}</div>` : "") + (l.includes && l.includes.length ? `<div class="cdbdim">#include ${l.includes.slice(0, 4).map((i) => "&lt;" + esc(i) + "&gt;").join(" ")}</div>` : "") + `</div>`;
  }
  /** the installed list (pure) */
  function installedHtml(list) {
    if (!list || !list.length) return `<div class="cdbdim">none yet - search above (the board's own libraries - WiFi, BLE, Preferences… - come with its core)</div>`;
    return list.map((l) => `<div class="cdlrow"><div class="cdlhead"><b>${esc(l.name)}</b> <span class="cdbdim">${esc(l.version)}${l.location && l.location !== "user" ? " · " + esc(l.location) : ""}${l.latest ? " · " + esc(l.latest) + " is out" : ""}</span><span style="flex:1"></span>`
      + (l.examples && l.examples.length ? `<select data-ex="${esc(l.name)}" title="Its examples">${l.examples.map((e) => `<option value="${esc(e.name)}">${esc(e.name)}</option>`).join("")}</select><button type="button" class="ghost" data-act="example" data-name="${esc(l.name)}" title="This example as a new sketch">⧉</button>` : "")
      + (l.latest ? `<button type="button" class="ghost" data-act="install" data-name="${esc(l.name)}" title="Update to ${esc(l.latest)}">⬆</button>` : "")
      + (!l.location || l.location === "user" ? `<button type="button" class="ghost" data-act="uninstall" data-name="${esc(l.name)}" title="Remove it">🗑</button>` : "") + `</div></div>`).join("");
  }
  const api = { resultHtml, installedHtml };
  const doc = root.document;
  if (!doc) { if (typeof module !== "undefined" && module.exports) module.exports = api; return; }

  let box = null, inst = [], results = [], offers = [];
  const q = (id) => box && box.querySelector("#" + id);
  const getJ = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.statusText); return j; };
  const A = () => root.H3Arduino;
  const have = () => Object.fromEntries(inst.map((l) => [l.name, l.version]));
  function note(t, bad) { const n = q("cdlNote"); if (n) { n.textContent = t || ""; n.style.color = bad ? "#ff8a80" : ""; } }
  function mount(el) {
    if (!el) return;
    if (el.dataset.built) { refresh(); return; }
    box = el; el.dataset.built = "1";
    el.innerHTML = `<div class="cdlbar"><b>📚</b><input id="cdlQ" placeholder="search the libraries - ArduinoJson, NeoPixel, MIDI, AppleMIDI…" spellcheck="false"><button type="button" id="cdlGo" title="Search the Library Manager's index">🔍</button><span class="cdbdim" id="cdlNote"></span></div>
      <div id="cdlOffer"></div><div id="cdlResults"></div><details open class="cdlinst"><summary id="cdlSum">Installed</summary><div id="cdlInstalled"></div></details>`;
    q("cdlGo").onclick = () => search();
    q("cdlQ").onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); search(); } };
    el.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-act]"); if (!b) return;
      const n = b.dataset.name, a = b.dataset.act;
      if (a === "install") install(n); else if (a === "uninstall") uninstall(n); else if (a === "example") example(n, (box.querySelector(`select[data-ex="${CSS.escape(n)}"]`) || {}).value);
    });
    refresh(); paintOffers();
  }
  async function refresh() {
    try { inst = (await getJ("/api/arduino/libs")).libraries || []; } catch (e) { inst = []; note(e.message, true); }
    const s = q("cdlSum"); if (s) s.textContent = `Installed (${inst.length})`;
    const i = q("cdlInstalled"); if (i) i.innerHTML = installedHtml(inst);
    paintResults(); paintOffers(); return inst;
  }
  function paintResults() { const r = q("cdlResults"); if (r) r.innerHTML = results.map((l) => resultHtml(l, have())).join(""); }
  async function search(text) {
    const s = String(text != null ? text : (q("cdlQ") || {}).value || "").trim(); if (!s) return [];
    if (q("cdlQ")) q("cdlQ").value = s;
    note("🔍 searching…");
    try { results = (await getJ("/api/arduino/libs/search?q=" + encodeURIComponent(s))).libraries || []; note(results.length ? `${results.length} found` : "nothing found - try another word"); }
    catch (e) { results = []; note(e.message, true); }
    paintResults(); return results;
  }
  async function install(name) {
    if (!A()) return null;
    note(`⬇ ${name}…`);
    const j = await A().runJob("/api/arduino/libs/install", { name }); if (!j) { note("", false); return null; }
    if (j.state === "done") { A().say(`📚 ${name} installed - #include it and ✓ Verify`); offers = offers.filter((o) => !o.libraries.some((l) => l.name === name)); } else A().say("✗ " + (j.error || "the install failed"), true);
    note(""); await refresh(); return j;
  }
  async function uninstall(name) {
    const qq = `Remove the library ${name}?`, yes = typeof root.appConfirm === "function" ? await root.appConfirm(qq) : root.confirm(qq); if (!yes) return null;
    const j = await A().runJob("/api/arduino/libs/uninstall", { name });
    if (j && j.state === "done") A().say(`🗑 ${name} removed`); await refresh(); return j;
  }
  async function example(lib, ex) {
    if (!ex) return null;
    try { const sk = await getJ("/api/arduino/libs/example", { lib, example: ex }); await A().refreshSketches(); await A().openSketch(sk.name); A().say(`⧉ ${lib}'s ${ex} is the new sketch ${sk.name}`); return sk; }
    catch (e) { A().say(e.message, true); return null; }
  }
  /** a compile's missing headers -> the libraries that give them (the panel opens) */
  async function offer(headers) {
    offers = [];
    for (const h of (headers || []).slice(0, 4)) {
      try { const r = await getJ("/api/arduino/libs/provides?h=" + encodeURIComponent(h)); offers.push({ header: h, libraries: r.libraries || [] }); }
      catch (e) { offers.push({ header: h, libraries: [], error: e.message }); }
    }
    if (A() && A().panel) A().panel("cdLibs", "cdaLibsBtn", true);
    paintOffers(); return offers;
  }
  function paintOffers() {
    const o = q("cdlOffer"); if (!o) return;
    o.innerHTML = offers.map((x) => `<div class="cdloffer">❓ <b>${esc(x.header)}</b> is not installed - ${x.libraries.length ? "it comes with:" : esc(x.error || "no library in the index gives it (check the spelling, or it belongs to another board's core)")}`
      + x.libraries.slice(0, 4).map((l) => resultHtml(l, have())).join("") + `</div>`).join("");
  }
  root.H3ArduinoLibs = Object.assign({ mount, refresh, search, install, uninstall, example, offer, state: () => ({ inst, results, offers }) }, api);
})(typeof window !== "undefined" ? window : globalThis);
