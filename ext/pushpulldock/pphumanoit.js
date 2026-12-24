/* bitGen Studio — ext/pushpulldock/pphumanoit.js (3.531.0): 🧍 HUMANOIT CHARACTERS IN THE SKETCHER (window.H3Humanoit). Tim (24 Dec, verbatim): "can we add tgis
 * to sketcher, https://github.com/azakhary/humanoit/tree/main". Humanoit makes the person (body, face, hair, sewn clothes) in its own window in the browser;
 * its Export ▸ Game-ready GLB comes in here by itself (lib/humanoitAddon.js) and stands in the Sketcher as a character: the same rings, 🕺 poses and 🎬 Mixamo
 * motion as the other characters (ppdaztools.js addModel), its 51 facial shapes as 🎚 dials. Exported again = the same character, changed, its pose kept.
 *   open() / close()   openEditor()   bring(File)   watch()   check()                                          the dialog #ppHum */
(function (root) {
  "use strict";
  if (!root.document) return;
  const doc = root.document, $ = (id) => doc.getElementById(id), st = { s: null, timer: 0, busy: false };
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const nice = (n) => String(n || "").replace(/_humanoit\.glb$/i, "").replace(/_/g, " ");
  const say = (t, bad) => { const m = $("phmMsg"); if (m) { m.textContent = t || ""; m.style.color = bad ? "#ff8a80" : ""; } const P = root.H3PushPull; if (t && P && P.msg) P.msg(t); };
  async function api(u, o) { const r = await fetch(u, o), j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw Object.assign(new Error(j.error || r.statusText), { needs: j.needs }); return j; }
  function ensure() {
    let d = $("ppHumDlg"); if (d) return d;
    d = doc.createElement("dialog"); d.id = "ppHumDlg"; d.setAttribute("aria-label", "Humanoit characters"); d.style.cssText = "padding:0;border:1px solid var(--line,#3a352d);border-radius:8px;background:var(--panel,#1b1915);color:var(--fg,#e8e2d4);width:min(520px,96vw);max-height:92vh";
    d.innerHTML = '<div style="display:flex;flex-direction:column;max-height:92vh;font-size:12px"><div data-dlg-drag title="Drag to move" style="display:flex;gap:8px;align-items:center;padding:8px 10px;border-bottom:1px solid var(--line,#3a352d);cursor:move"><b style="flex:1;font-size:13px">🧍 Characters from Humanoit</b><button type="button" class="ghost" id="phmX" title="Close (Esc)">✕</button></div>'
      + '<div style="display:flex;flex-direction:column;gap:8px;padding:10px;overflow:auto"><div>Shape a person, their face, hair and clothes in the Humanoit editor (it opens in your browser - Chrome or Edge). Then there: <b>Export ▸ Game-ready GLB</b> - the character comes in here by itself, ready to pose.</div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="primary" id="phmOpen">▶ Open the editor</button><button type="button" class="ghost" id="phmFile" title="A Game-ready .glb you exported before, or on humanoit.dev">📂 Bring in a .glb…</button><button type="button" class="ghost" id="phmStop" hidden title="Stops the editor on this computer (save your project there first)">⏹ Stop the editor</button><input type="file" id="phmIn" accept=".glb" hidden></div>'
      + '<div id="phmState" class="hint"></div><div id="phmList"></div><div class="hint">Humanoit by Avetis Zakharyan (its code: MIT). Its characters hold MetaHuman data of Epic Games - <a href="https://www.unrealengine.com/eula/unrealengine" target="_blank" rel="noopener">Epic\'s terms</a> go with what you export.</div></div>'
      + '<div style="padding:8px 10px;border-top:1px solid var(--line,#3a352d);min-height:18px"><span id="phmMsg" role="status"></span></div></div>';
    doc.body.appendChild(d); d.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
    $("phmX").onclick = close; $("phmOpen").onclick = openEditor; $("phmFile").onclick = () => $("phmIn").click(); $("phmStop").onclick = async () => { try { await api("/api/humanoit/stop", { method: "POST" }); say("⏹ the Humanoit editor is off"); } catch (e) { say("⚠ " + e.message, true); } refresh(); };
    $("phmIn").onchange = async () => { const f = $("phmIn").files[0]; $("phmIn").value = ""; if (f) await bring(f); };
    d.addEventListener("dragover", (e) => { e.preventDefault(); }); d.addEventListener("drop", (e) => { const f = e.dataTransfer && [...e.dataTransfer.files].find((x) => /\.glb$/i.test(x.name)); if (f) { e.preventDefault(); bring(f); } });
    return d;
  }
  function paint() {
    const s = st.s || {}; if (!$("phmState")) return;
    if (s.running) $("phmState").innerHTML = 'The editor is running: <a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.url) + "</a>"; else $("phmState").textContent = s.installed ? "Ready." : "The editor is not installed yet - ▶ asks first. 📂 works without it.";
    $("phmStop").hidden = !s.running; $("phmOpen").textContent = s.running ? "▶ Show the editor" : "▶ Open the editor";
    const L = s.characters || []; $("phmList").innerHTML = L.length ? '<div style="opacity:.8;margin-bottom:3px">In this project - click to stand one in the Sketcher:</div>' + L.map((n) => `<button type="button" class="ghost" data-hum="${esc(n)}" style="margin:0 4px 4px 0">🧍 ${esc(nice(n))}</button>`).join("") : "";
    $("phmList").querySelectorAll("[data-hum]").forEach((b) => { b.onclick = () => stand({ model: b.dataset.hum, name: nice(b.dataset.hum) }); });
  }
  async function refresh() { try { st.s = await api("/api/humanoit"); } catch (e) { say("⚠ " + e.message, true); } paint(); if (st.s && st.s.running) watch(); return st.s; }
  function open() { const d = ensure(); if (!d.open) d.showModal(); say(""); return refresh(); }
  function close() { const d = $("ppHumDlg"); if (d && d.open) d.close(); }
  /** the character into the scene (or, when it is there already, changed) */
  async function stand(c) {
    const D = root.H3DazTools; if (!D || !D.addModel) { say("the character tools did not load", true); return null; }
    if (!D.state.on) D.toggle(true);
    try { const r = await D.addModel(c.model, c.name, c.info); say(`${r.again ? "↻" : "🧍"} ${c.name} ${r.again ? "is up to date in the Sketcher" : "stands in the Sketcher"} - click it to move it, 🕺 Pose, 🎬 Motion, 🎚 its face${c.info && c.info.notes && c.info.notes.length ? " · " + c.info.notes.join(" · ") : ""}`); return r; } catch (e) { say("⚠ " + e.message, true); return null; }
  }
  async function bring(f) {
    if (st.busy) return null; st.busy = true; say("📂 " + f.name + " …");
    try { const j = await api("/api/humanoit/import?name=" + encodeURIComponent(f.name), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: f }); const r = await stand(j); await refresh(); if (r) close(); return r; } catch (e) { say("⚠ " + e.message, true); return null; } finally { st.busy = false; }
  }
  async function openEditor() {
    if (st.busy) return false; st.busy = true; $("phmOpen").disabled = true;
    try {
      const s = st.s && st.s.installed ? st.s : await refresh();
      if (!s || !s.installed) { const ok = root.H3NeedInstall ? await root.H3NeedInstall.ensure("humanoit", "The Humanoit character editor") : false; if (!ok) { say("the editor is not installed - 📂 brings in a .glb without it"); return false; } }
      say("▶ starting the Humanoit editor…"); const j = await api("/api/humanoit/start", { method: "POST" }); root.open(j.url, "_blank"); say("▶ it is open in your browser - there: Export ▸ Game-ready GLB"); await refresh(); watch(); return true;
    } catch (e) { say("⚠ " + e.message, true); return false; } finally { st.busy = false; const b = $("phmOpen"); if (b) b.disabled = false; }
  }
  /** while the editor runs: what it exported comes in */
  async function check() { let j; try { j = await api("/api/humanoit/in"); } catch (e) { return null; } for (const c of j.came || []) { if (c.error) say("⚠ " + c.name + ": " + c.error, true); else await stand(c); } if ((j.came || []).length) refresh(); if (!j.running && st.timer) { root.clearInterval(st.timer); st.timer = 0; if (st.s) { st.s.running = false; paint(); } } return j; }
  function watch() { if (st.timer) return; let on = false; st.timer = root.setInterval(async () => { if (on) return; on = true; try { await check(); } finally { on = false; } }, 2500); }
  function boot() { const b = $("ppHumanoit"); if (b) b.onclick = open; root.setTimeout(async () => { try { const s = await api("/api/humanoit"); st.s = s; if (s.running) watch(); } catch (e) { /* later */ } }, 6000); }   // a page opened again while the editor runs
  root.H3Humanoit = { open, close, openEditor, bring, stand, watch, check, state: st };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : globalThis);
