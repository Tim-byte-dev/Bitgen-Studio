/* ext/codedock/cdboards.js — 3.256.0: 🔌 THE BOARDS ON THE USB PORTS - the first piece of the ESP32 / Arduino IDE in the 💻 Code
 * docker (window.H3CodeBoards). Tim: "lets start with the esp32/arduino ide, start with finding the board that is attached to the port".
 * 🔌 on the docker's bar swaps the code view for the boards panel: every serial port (GET /api/boards - lib/boards.js) with what is
 * on it - an ESP32's own USB, a USB-serial chip (CP210x / CH340 / CH9102 / FTDI: an ESP32 board or an Arduino clone behind it),
 * an Arduino's own id, what arduino-cli matched - looked at again every 3 s while the panel is open (a board plugged in shows
 * NEW); ⚡ Identify asks the chip itself (esptool: ESP32 / -S3 / -C3…, features, flash, PSRAM, MAC, its board id); ✓ Use = the
 * board the next steps (compile, upload, the serial monitor) work with, shown on the bar. cardHtml / kindIcon are pure.
 * 3.262.0: a port of the board picked for now (the Freenove ESP32-S3 WROOM Lite: its CH343 UART port / its native USB port) says
 * so (🎯), ⚡ Identify says whether the chip fits it, and ✓ Use takes the board's own settings (its full FQBN). */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ICON = { esp32: "🟦", arduino: "♾", bridge: "🔁", board: "🧩", unknown: "·" };
  const kindIcon = (k) => ICON[k] || "·";
  /** one port's card (pure): p = a /api/boards port, id = an identify answer for it, use = the chosen board, isNew */
  function cardHtml(p, id, use, isNew) {
    const g = p.guess || {}, vp = p.vid ? `${p.vid}:${p.pid}` : "", chosen = use && use.port === p.path;
    let h = `<div class="cdbcard${chosen ? " on" : ""}" data-port="${esc(p.path)}"><div class="cdbhead"><span class="cdbicon">${kindIcon(g.kind)}</span><b>${esc(p.path)}</b>`
      + (isNew ? ` <span class="cdbnew">NEW</span>` : "") + (chosen ? ` <span class="cdbnew" style="background:var(--tiger,#f5a623)">✓ in use</span>` : "")
      + `<span style="flex:1"></span>`
      + (g.kind !== "unknown" ? `<button type="button" class="ghost" data-act="identify" title="Ask the chip what it is (esptool) - an ESP32 answers; an Arduino (AVR) board does not">⚡ Identify</button>` : "")
      + (g.kind !== "unknown" ? `<button type="button" class="ghost" data-act="use" title="Work with this board: compile and upload go here">${chosen ? "✓ Using" : "✓ Use"}</button>` : "") + `</div>`;
    h += `<div class="cdbline">${esc(g.name || "")}${vp ? ` <span class="cdbdim">(${esc(vp)}${p.maker ? " · " + esc(p.maker) : ""})</span>` : ""}</div>`;
    if (g.note) h += `<div class="cdbdim">${esc(g.note)}${g.driver ? ` - Windows needs the ${esc(g.driver)} driver if no port shows` : ""}</div>`;
    if (g.chips) h += `<div class="cdbdim">one of: ${g.chips.map(esc).join(", ")} - ⚡ Identify says which</div>`;
    const pr = p.profile;   // 3.262.0: a port of the board picked for now (lib/boardProfiles.js)
    if (pr) h += `<div class="cdbprof">🎯 <b>${esc(pr.name)}</b> - ${esc(pr.label)}<div class="cdbdim">${esc(pr.serial)} · ${esc(pr.note)}</div></div>`;
    if (p.boards && p.boards.length) h += `<div class="cdbline">arduino-cli: ${p.boards.map((b) => `<b>${esc(b.name)}</b> <code>${esc(b.fqbn)}</code>`).join(", ")}</div>`;
    else if (g.fqbn) h += `<div class="cdbline">board id: <code>${esc(g.fqbn)}</code></div>`;
    if (id) {
      if (id.busy) h += `<div class="cdbdim">⚡ asking the chip…</div>`;
      else if (id.ok) h += `<div class="cdbid"><b>${esc(id.chipFull || id.chip)}</b>${id.flash ? ` · flash ${esc(id.flash)}` : ""}${id.psram ? ` · ${esc(id.psram.replace(/^Embedded\s*/i, ""))}` : ""}${id.crystal ? ` · ${esc(id.crystal)}` : ""}${id.usbMode ? ` · USB: ${esc(id.usbMode)}` : ""}`
        + `<div class="cdbdim">${esc((id.features || []).join(", "))}${id.mac ? ` · MAC ${esc(id.mac)}` : ""}</div>${id.fqbn ? `<div>board id: <code>${esc(id.fqbn)}</code></div>` : ""}`
        + (id.profile ? (id.profile.fits ? `<div class="cdbok">✓ it is the ${esc(id.profile.short)} (ESP32-S3, 8 MB flash, 8 MB PSRAM) - its own settings are used</div>` : id.profile.fits === false ? `<div class="cdbbad">not the ${esc(id.profile.short)}: ${esc(id.profile.why)} - the plain ${esc(id.family || id.chip)} settings are used</div>` : "") : "") + `</div>`;
      else h += `<div class="cdbbad">⚡ ${esc(id.why || id.error || "no answer")}${id.tail ? `<div class="cdbdim">${esc(id.tail)}</div>` : ""}</div>`;
    }
    return h + `</div>`;
  }
  const api = { cardHtml, kindIcon };
  const doc = root.document;
  if (!doc) { if (typeof module !== "undefined" && module.exports) module.exports = api; return; }

  const $ = (id) => doc.getElementById(id), KEY = "h3.codedock.board";
  let on = false, timer = null, last = null, seen = null, fresh = new Set(), ids = {}, use = null, installPoll = null;
  try { use = JSON.parse(root.localStorage.getItem(KEY) || "null"); } catch (e) { use = null; }
  const keepUse = () => { try { root.localStorage.setItem(KEY, JSON.stringify(use)); } catch (e) { /* fine */ } };
  const getJ = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.statusText); return j; };
  function chip() {
    const c = $("cdBoardChip"); if (!c) return;
    c.textContent = use ? `🔌 ${use.port}${use.name ? " · " + use.name : ""}` : "";
    c.style.display = use ? "" : "none";
  }
  function render() {
    const box = $("cdBoards"); if (!box) return;
    const t = (last && last.tools) || {};
    let h = `<div class="cdbtop"><b>🔌 Boards on the USB ports</b><span style="flex:1"></span><button type="button" class="ghost" data-act="refresh" title="Look at the ports again (it also looks every 3 s while this is open)">↻</button></div>`;
    h += `<div class="cdbdim" style="margin:2px 0 6px">esptool: ${t.esptool ? "✓ " + esc(t.esptool) : `<button type="button" class="ghost" data-act="install" title="Put esptool in venvs/esptool (pip, a few MB, once) - it asks an ESP chip what it is, and uploads to it later">⬇ esptool</button>`}`
      + ` · arduino-cli: ${t.arduinoCli ? "✓" : "not yet (it comes with compiling)"}${t.serial === false ? " · <span class=\"cdbbad\">the serial-port support is missing - run the installer again</span>" : ""}</div>`;
    const inst = last && last.install;
    if (inst && inst.state) h += `<div class="cdbdim">esptool install: ${esc(inst.state)}${inst.error ? " - " + esc(inst.error) : ""}${inst.state === "running" && inst.log && inst.log.length ? " · " + esc(inst.log[inst.log.length - 1]) : ""}</div>`;
    const ports = (last && last.ports) || [];
    const real = ports.filter((p) => p.guess && p.guess.kind !== "unknown"), other = ports.filter((p) => !p.guess || p.guess.kind === "unknown");
    if (!last) h += `<div class="cdempty">looking…</div>`;
    else if (!real.length) h += `<div class="cdempty">No board found. Plug the ESP32 / Arduino in with a <b>data</b> USB cable (a charge-only cable shows nothing). On Windows a board with a CP210x / CH340 chip may need its driver before a COM port appears.</div>`;
    h += real.map((p) => cardHtml(p, ids[p.path], use, fresh.has(p.path))).join("");
    if (other.length) h += `<details class="cdbdim" style="margin-top:6px"><summary>${other.length} other port${other.length === 1 ? "" : "s"} (not a USB board)</summary>${other.map((p) => cardHtml(p, null, use, false)).join("")}</details>`;
    box.innerHTML = h;
  }
  async function refresh() {
    try {
      const j = await getJ("/api/boards");
      const paths = new Set(j.ports.map((p) => p.path));
      if (seen) for (const p of paths) if (!seen.has(p)) fresh.add(p);
      for (const p of [...fresh]) if (!paths.has(p)) fresh.delete(p);
      seen = paths;
      last = Object.assign(j, { install: last && last.install });
    } catch (e) { last = { ports: [], tools: {}, error: e.message }; }
    if (on) render();
    return last;
  }
  async function identify(port) {
    ids[port] = { busy: true }; render();
    try { ids[port] = await getJ("/api/boards/identify", { port }); } catch (e) { ids[port] = { ok: false, why: e.message }; }
    const id = ids[port];
    if (id.ok && use && use.port === port) {   // the board in use: a profile kept when the chip fits it, dropped when it does not
      if (!use.profile || (id.profile && id.profile.fits === false)) { use.name = id.chip; use.fqbn = id.fqbn || use.fqbn; use.profile = null; use.portKind = null; }
      keepUse(); chip();
    }
    render(); return id;
  }
  function choose(port) {
    const p = ((last && last.ports) || []).find((x) => x.path === port); if (!p) return null;
    const id = ids[port], b = (p.boards || [])[0];
    const pr = p.profile && !(id && id.ok && id.profile && id.profile.fits === false) ? p.profile : null;   // 3.262.0: the board's own settings
    use = pr ? { port, name: `${pr.short} · ${pr.port === "uart" ? "UART" : "USB"}`, fqbn: pr.fqbn, profile: pr.profile, portKind: pr.port, vid: p.vid, pid: p.pid }
      : { port, name: (id && id.ok && id.chip) || (b && b.name) || p.guess.name, fqbn: (id && id.ok && id.fqbn) || (b && b.fqbn) || p.guess.fqbn || null, vid: p.vid, pid: p.pid };
    try { root.localStorage.removeItem("h3.codedock.target"); } catch (e) { /* fine */ }   // 📝 follows the board picked here
    keepUse(); chip(); render(); return use;
  }
  async function install() {
    try { last = Object.assign(last || {}, { install: (await getJ("/api/boards/install-esptool", {})).install }); } catch (e) { last = Object.assign(last || {}, { install: { state: "error", error: e.message } }); }
    render(); clearInterval(installPoll);
    installPoll = setInterval(async () => {
      let s; try { s = await getJ("/api/boards/status"); } catch (e) { return; }
      last = Object.assign(last || {}, { install: s.install }); if (!s.install || s.install.state !== "running") { clearInterval(installPoll); await refresh(); } else render();
    }, 1500);
  }
  function show(v) {
    on = v == null ? !on : !!v;
    const box = $("cdBoards"), view = $("cdView"), btn = $("cdBoardsBtn");
    if (box) box.style.display = on ? "" : "none";
    if (view) view.style.display = on ? "none" : "";
    if (btn) btn.classList.toggle("on", on);
    clearInterval(timer);
    if (on) { render(); refresh(); timer = setInterval(refresh, 3000); }
    return on;
  }
  function wire() {
    const btn = $("cdBoardsBtn"), box = $("cdBoards"); if (!btn || !box) return false;
    btn.addEventListener("click", () => show());
    box.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-act]"); if (!b) return;
      const card = b.closest(".cdbcard"), port = card && card.dataset.port, a = b.dataset.act;
      if (a === "refresh") refresh(); else if (a === "install") install(); else if (a === "identify" && port) identify(port); else if (a === "use" && port) choose(port);
    });
    const c = $("cdBoardChip"); if (c) c.addEventListener("click", () => show(true));
    chip(); return true;
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.H3CodeBoards = Object.assign({ show, refresh, identify, choose, install, board: () => use, state: () => ({ on, last, ids, fresh: [...fresh] }) }, api);
})(typeof window !== "undefined" ? window : globalThis);
