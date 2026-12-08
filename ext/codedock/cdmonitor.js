/* ext/codedock/cdmonitor.js — 3.263.0: 🖥 THE SERIAL MONITOR + 📈 PLOTTER - the ESP32 / Arduino IDE in the 💻 Code docker, step 3
 * (claude/PROPOSAL-ESP32-IDE.md B3; window.H3Monitor). It lives at the foot of the 📝 sketch panel (cdarduino.js gives it #cdMon and
 * the 🖥 button); the server side is routes/serial.js + lib/serialMon.js.
 *   ▶ / ■      open / close the port (the board picked in 🔌, or one picked here) at the baud picked (115200 by default)
 *   ↺          taps the board's reset (its sketch starts again - handy to see what it prints first)
 *   ⏱ / ⇣      timestamps / keep scrolled to the end;  🧹 clears;  📈 plots the numbers in each line (the Arduino plotter's
 *              formats: "1 2 3", "1,2,3", "temp:21.5 hum:40")
 *   the send box + its line ending (None / LF / CR / CR+LF), Enter sends; ↑ / ↓ go through what was sent
 * ⬆ Upload lets go of the port and opens it again by itself (the server's pause / resume) - the poll just carries on.
 * plotOf / fmtLine / plotRange are pure. */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /** the Arduino plotter's line formats -> {labels, values} | null */
  function plotOf(text) {
    const t = String(text || "").trim(); if (!t || /^---/.test(t)) return null;
    const parts = t.split(/[\s,;\t]+/).filter(Boolean), labels = [], values = [];
    for (const p of parts) {
      const m = /^(?:([A-Za-z_][\w.-]*)[:=])?(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)$/i.exec(p);
      if (!m) return null;
      labels.push(m[1] || ""); values.push(+m[2]);
    }
    return values.length ? { labels, values } : null;
  }
  const two = (n) => String(n).padStart(2, "0");
  /** a line for the text view: "12:03:04.120 > text" with ⏱ on */
  function fmtLine(l, withTime) { if (!withTime) return l.text; const d = new Date(l.t); return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, "0")} > ${l.text}`; }
  /** the y range of the series shown (a little room above / below; a flat line gets ±1) */
  function plotRange(series) {
    let lo = Infinity, hi = -Infinity;
    for (const s of series) for (const v of s.v) { if (v < lo) lo = v; if (v > hi) hi = v; }
    if (lo === Infinity) return { lo: 0, hi: 1 };
    if (lo === hi) return { lo: lo - 1, hi: hi + 1 };
    const pad = (hi - lo) * 0.08; return { lo: lo - pad, hi: hi + pad };
  }
  const api = { plotOf, fmtLine, plotRange };
  const doc = root.document;
  if (!doc) { if (typeof module !== "undefined" && module.exports) module.exports = api; return; }

  const KEYS = { baud: "h3.codedock.baud", eol: "h3.codedock.eol", time: "h3.codedock.montime" };
  const COLORS = ["#4c8dff", "#f5a623", "#7bd88f", "#ff6b6b", "#c792ea", "#4dd0e1", "#ffd54f", "#a1887f"];
  const PLOT_N = 400, KEEP = 3000, EOL = { none: "", lf: "\n", cr: "\r", crlf: "\r\n" };
  let box = null, st = { open: false }, seq = 0, lines = [], partial = "", timer = null, plot = false, series = [], sent = [], sentAt = -1, busy = false;
  const ls = (k, d) => { try { const v = root.localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { root.localStorage.setItem(k, v); } catch (e) { /* fine */ } };
  const getJ = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.statusText); return j; };
  const q = (id) => box && box.querySelector("#" + id);
  const board = () => (root.H3CodeBoards && root.H3CodeBoards.board && root.H3CodeBoards.board()) || null;

  function mount(el) {
    if (!el || el.dataset.built) return;
    box = el; el.dataset.built = "1";
    const bauds = [9600, 19200, 38400, 57600, 74880, 115200, 230400, 460800, 921600];
    el.innerHTML = `<div class="cdmbar"><b>🖥</b><select id="cdmPort" title="The port - the board picked in 🔌 by default"></select>
      <select id="cdmBaud" title="Baud - the same number as Serial.begin(…) in the sketch">${bauds.map((b) => `<option value="${b}">${b}</option>`).join("")}</select>
      <button type="button" id="cdmOpen" title="Open the port (▶) / close it (■)">▶</button><button type="button" class="ghost" id="cdmReset" title="Reset the board - its sketch starts again">↺</button>
      <label title="Timestamps"><input type="checkbox" id="cdmTime"> ⏱</label><label title="Keep scrolled to the end"><input type="checkbox" id="cdmScroll" checked> ⇣</label>
      <button type="button" class="ghost" id="cdmPlot" title="📈 Plot the numbers in each line (1 2 3 / 1,2,3 / temp:21 hum:40)">📈</button><button type="button" class="ghost" id="cdmClear" title="Clear">🧹</button>
      <span class="cdbdim" id="cdmState"></span></div>
      <pre class="cdmtext" id="cdmText"></pre><div class="cdmplot" id="cdmPlotBox" style="display:none"><canvas id="cdmCanvas"></canvas><div class="cdmlegend" id="cdmLegend"></div></div>
      <div class="cdmsend"><input id="cdmIn" placeholder="type and Enter to send to the board" spellcheck="false"><select id="cdmEol" title="Added after what you send"><option value="none">No line ending</option><option value="lf">New line (LF)</option><option value="cr">Carriage return (CR)</option><option value="crlf">Both (CR+LF)</option></select><button type="button" id="cdmSend">Send</button></div>`;
    q("cdmBaud").value = ls(KEYS.baud, "115200");
    q("cdmEol").value = EOL[ls(KEYS.eol, "lf")] != null ? ls(KEYS.eol, "lf") : "lf";
    q("cdmTime").checked = ls(KEYS.time, "0") === "1";
    q("cdmBaud").onchange = () => { lsSet(KEYS.baud, q("cdmBaud").value); if (st.open) openPort(); };
    q("cdmEol").onchange = () => lsSet(KEYS.eol, q("cdmEol").value);
    q("cdmTime").onchange = () => { lsSet(KEYS.time, q("cdmTime").checked ? "1" : "0"); render(); };
    q("cdmOpen").onclick = () => (st.open || st.paused ? closePort() : openPort());
    q("cdmReset").onclick = () => act("/api/serial/reset");
    q("cdmClear").onclick = async () => { lines = []; series = []; partial = ""; await act("/api/serial/clear"); render(); };
    q("cdmPlot").onclick = () => { plot = !plot; q("cdmPlot").classList.toggle("on", plot); q("cdmPlotBox").style.display = plot ? "" : "none"; draw(); };
    q("cdmSend").onclick = () => send();
    q("cdmIn").onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); send(); }
      else if (e.key === "ArrowUp" && sent.length) { e.preventDefault(); sentAt = sentAt < 0 ? sent.length - 1 : Math.max(0, sentAt - 1); q("cdmIn").value = sent[sentAt]; }
      else if (e.key === "ArrowDown" && sentAt >= 0) { e.preventDefault(); sentAt++; q("cdmIn").value = sentAt < sent.length ? sent[sentAt] : ""; if (sentAt >= sent.length) sentAt = -1; }
    };
    ports(); poll(true);
  }
  async function ports() {
    const sel = q("cdmPort"); if (!sel) return;
    let list = []; try { list = ((await getJ("/api/boards")).ports || []).filter((p) => p.guess && p.guess.kind !== "unknown").map((p) => p.path); } catch (e) { /* none */ }
    const b = board(), want = st.port || (b && b.port) || sel.value || list[0] || "";
    if (want && !list.includes(want)) list.unshift(want);
    sel.innerHTML = list.length ? list.map((p) => `<option value="${esc(p)}">${esc(p)}${b && b.port === p ? " (🔌 in use)" : ""}</option>`).join("") : `<option value="">(no board - plug one in)</option>`;
    sel.value = want;
  }
  function stateText() {
    const s = q("cdmState"); if (!s) return;
    s.textContent = st.paused ? `⏸ ${st.paused} - ⬆ uploading…` : st.open ? `● ${st.port} · ${st.baud}` : st.error ? "" : "closed";
    s.style.color = st.open ? "#7bd88f" : "";
    q("cdmOpen").textContent = st.open || st.paused ? "■" : "▶";
    if (st.error && !st.open) { s.textContent = "✗ " + st.error; s.style.color = "#ff8a80"; }
  }
  async function act(u, body) { try { st = Object.assign(st, await getJ(u, body || {})); stateText(); return true; } catch (e) { st.error = e.message; stateText(); return false; } }
  async function openPort() {
    const port = q("cdmPort").value || ((board() || {}).port) || "";
    if (!port) { st.error = "plug a board in and pick it in 🔌 (✓ Use)"; stateText(); return false; }
    st.error = ""; const ok = await act("/api/serial/open", { port, baud: +q("cdmBaud").value });
    poll(true); return ok;
  }
  async function closePort() { const ok = await act("/api/serial/close"); poll(true); return ok; }
  async function send() {
    const t = q("cdmIn").value;
    if (!st.open) { st.error = "open the port first (▶)"; stateText(); return false; }
    const ok = await act("/api/serial/send", { text: t, eol: EOL[q("cdmEol").value] == null ? "\n" : EOL[q("cdmEol").value] });
    if (ok) { if (t && sent[sent.length - 1] !== t) sent.push(t); sentAt = -1; q("cdmIn").value = ""; }
    return ok;
  }
  function add(newLines) {
    for (const l of newLines) {
      lines.push(l);
      const p = plotOf(l.text);
      if (p) p.values.forEach((v, i) => {
        const name = p.labels[i] || "value " + (i + 1);
        let s = series.find((x) => x.name === name); if (!s) { s = { name, v: [], c: COLORS[series.length % COLORS.length] }; series.push(s); }
        s.v.push(v); if (s.v.length > PLOT_N) s.v.shift();
      });
    }
    if (lines.length > KEEP) lines.splice(0, lines.length - KEEP);
  }
  function render() {
    const pre = q("cdmText"); if (!pre) return;
    const t = q("cdmTime").checked;
    pre.textContent = lines.map((l) => fmtLine(l, t)).join("\n") + (partial ? (lines.length ? "\n" : "") + partial : "");
    if (q("cdmScroll").checked) pre.scrollTop = pre.scrollHeight;
    if (plot) draw();
  }
  function draw() {
    const cv = q("cdmCanvas"); if (!cv || !plot) return;
    const w = cv.clientWidth || 400, h = cv.clientHeight || 140, dpr = root.devicePixelRatio || 1;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const R = plotRange(series), y = (v) => h - 4 - (v - R.lo) / (R.hi - R.lo) * (h - 8);
    g.strokeStyle = "rgba(128,128,128,.25)"; g.lineWidth = 1; g.beginPath();
    for (let k = 0; k <= 4; k++) { const yy = 4 + k * (h - 8) / 4; g.moveTo(0, yy); g.lineTo(w, yy); } g.stroke();
    g.fillStyle = "rgba(200,200,200,.7)"; g.font = "10px ui-monospace, monospace"; g.fillText(String(+R.hi.toFixed(3)), 2, 12); g.fillText(String(+R.lo.toFixed(3)), 2, h - 6);
    for (const s of series) { g.strokeStyle = s.c; g.lineWidth = 1.5; g.beginPath(); s.v.forEach((v, i) => { const x = w - (s.v.length - 1 - i) * (w / (PLOT_N - 1)); if (i) g.lineTo(x, y(v)); else g.moveTo(x, y(v)); }); g.stroke(); }
    const lg = q("cdmLegend"); if (lg) lg.innerHTML = series.map((s) => `<span style="color:${s.c}">■ ${esc(s.name)}: ${esc(s.v[s.v.length - 1])}</span>`).join(" ");
  }
  async function poll(now) {
    clearTimeout(timer);
    if (!box || busy) return;
    busy = true;
    try {
      const j = await getJ("/api/serial/read?since=" + seq);
      if (j.seq < seq) { seq = 0; lines = []; }   // the server's lines were cleared / it started again
      add(j.lines || []); partial = j.partial || ""; if (j.lines && j.lines.length) seq = j.lines[j.lines.length - 1].n; else seq = Math.max(seq, j.seq || 0);
      const was = st.open; st = Object.assign(st, { open: j.open, port: j.port, baud: j.baud, paused: j.paused, error: j.error });
      stateText(); if ((j.lines && j.lines.length) || was !== j.open || now) render();
    } catch (e) { /* the server is busy - try again */ }
    busy = false;
    const visible = box.offsetParent !== null;
    timer = setTimeout(() => poll(), st.open || st.paused ? 300 : visible ? 2000 : 5000);
  }
  root.H3Monitor = Object.assign({ mount, open: openPort, close: closePort, send, ports, state: () => ({ st, lines, series, plot, seq, partial }) }, api);
})(typeof window !== "undefined" ? window : globalThis);
