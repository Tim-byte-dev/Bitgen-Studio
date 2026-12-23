/* ext/promptdock/ptue.js — 3.154.0: 💻 CODE + 🎮 UNREAL FOR THE CHAT (window.H3CodeMode, window.H3UeTools).
 * 💻 (localStorage h3.chat.code): static/index.html chatPost sends context.code - the server tells the LLM to write code as whole
 *    files (lib/codeNote.js) and allows longer answers; the 💻 Code docker (ext/codedock) shows / runs / saves them.
 * 🎮 (localStorage h3.chat.ue): context.ue - the server's tool loop gets the ue_ tools (lib/ueAgentTools.js -> the bitGen Bridge in
 *    the open Unreal Editor). Its ue_python waits for YOUR yes: while a chat turn runs, GET /api/agent/asks is polled and an ask of
 *    kind "ue_python" is shown here with its code - ▶ Yes, run it / ✕ Refuse (Esc = refuse; no answer in 5 minutes = no). */
(function (root) {
  "use strict";
  const doc = root.document, $ = (id) => doc.getElementById(id);
  if (!doc) return;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const flag = (key) => ({ on: () => { try { return root.localStorage.getItem(key) === "1"; } catch (e) { return false; } }, set: (v) => { try { root.localStorage.setItem(key, v ? "1" : "0"); } catch (e) { /* fine */ } paint(); } });
  const code = flag("h3.chat.code"), ue = flag("h3.chat.ue");
  function paint() {
    for (const [id, f] of [["ptCode", code], ["ptUe", ue]]) { const b = $(id); if (!b) continue; const v = f.on(); b.classList.toggle("on", v); b.setAttribute("aria-pressed", v ? "true" : "false"); b.style.outline = v ? "2px solid var(--tiger, #f5a623)" : ""; }
  }
  const note = (t) => { if (root.H3PtRing && root.H3PtRing.note(t)) return; if (typeof root.appNote === "function") root.appNote(t); };   // 3.526.0: said in the ring while it is open
  /* the ue_python ask - its own small dialog */
  let shown = null; const seen = new Set();
  function dialog() {
    let d = $("ueAskDlg"); if (d) return d;
    d = doc.createElement("dialog"); d.id = "ueAskDlg"; d.style.cssText = "max-width:820px;width:92vw;padding:12px 14px;border-radius:8px";
    d.innerHTML = '<div style="font-weight:bold;margin-bottom:4px">🎮 The LLM wants to run Unreal Python in your editor</div>'
      + '<div class="dim" style="font-size:12px;margin-bottom:6px">It runs in the open Unreal Editor (one Ctrl+Z there undoes what it changed in the level). Read it first - say no if you are not sure.</div>'
      + '<pre id="ueAskCode" style="max-height:50vh;overflow:auto;margin:0 0 8px;padding:8px;background:#151515;color:#ddd;font:12px/1.45 ui-monospace,Consolas,monospace;white-space:pre-wrap;border-radius:4px"></pre>'
      + '<div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="ghost" id="ueAskNo">✕ Refuse</button><button type="button" id="ueAskYes">▶ Yes, run it</button></div>';
    doc.body.appendChild(d); return d;
  }
  function show(a) {
    const d = dialog(); shown = a.id; seen.add(a.id);
    $("ueAskCode").innerHTML = esc(a.code);
    const done = async (ok) => { d.onclose = null; if (d.open) d.close(); shown = null; try { await root.fetch("/api/agent/answer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: a.id, ok }) }); } catch (e) { /* it timed out already */ } };
    $("ueAskYes").onclick = () => done(true); $("ueAskNo").onclick = () => done(false);
    d.onclose = () => { if (shown === a.id) done(false); };
    if (!d.open) d.showModal(); $("ueAskNo").focus();
  }
  let polling = false;
  async function tick() {
    const busy = typeof root.chatBusyNow === "function" && root.chatBusyNow();
    if (!ue.on() || !busy || polling) { if (!busy && shown) { const d = $("ueAskDlg"); if (d && d.open) { d.onclose = null; d.close(); } shown = null; } return; }
    polling = true;
    try {
      const j = await (await root.fetch("/api/agent/asks")).json();
      const L = (j.asks || []).filter((a) => a.kind === "ue_python");
      if (shown && !L.some((a) => a.id === shown)) { const d = $("ueAskDlg"); if (d && d.open) { d.onclose = null; d.close(); } shown = null; }
      const next = L.find((a) => !seen.has(a.id)); if (!shown && next) show(next);
    } catch (e) { /* the next tick */ } finally { polling = false; }
  }
  function wire() {
    const b1 = $("ptCode"), b2 = $("ptUe"); if (!b1 || !b2 || b1.dataset.wired) return; b1.dataset.wired = "1";
    b1.addEventListener("click", () => { code.set(!code.on()); note(code.on() ? "💻 code on - the LLM writes code as whole files; the 💻 Code docker shows them (▶ Preview runs a web app, 💾 saves into your 🧰 folder)" : "💻 code off"); });
    b2.addEventListener("click", () => { ue.set(!ue.on()); note(ue.on() ? "🎮 Unreal on - the LLM can place models, make Blueprints, set physics / joints / soft bodies in the open Unreal Editor (the bitGen Bridge 1.6.0+); its Python waits for your yes" : "🎮 Unreal off"); });
    root.setInterval(tick, 600);
    paint();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  setTimeout(wire, 1500);
  root.H3CodeMode = { on: code.on, set: code.set };
  root.H3UeTools = { on: ue.on, set: ue.set, tick, show };
})(typeof window !== "undefined" ? window : globalThis);
