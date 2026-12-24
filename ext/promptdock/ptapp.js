/* ext/promptdock/ptapp.js — 2.888.0: 🎛 APP ACTIONS + SKILLS FOR THE CHAT (window.H3AppTools).
 * The prompt docker's 🎛 turns them on / off (localStorage h3.chat.app). static/index.html chatPost then sends context.app and
 * the app's state (H3Voice.state - the prompt, styles and their lists, Basic Settings, scenes, the job); the server's tool loop
 * (lib/llmAgent.js + lib/appActions.js) asks THIS page to do each action: while a chat turn runs, GET /api/agent/asks is polled
 * and an ask of kind "app" is done here with H3Voice.act (the same code as the 🎙 voice chat) or H3Voice.state, and answered
 * with what happened (POST /api/agent/answer {id, ok, result | state | why}). Skills: Settings ▸ Skills. */
(function (root) {
  "use strict";
  const doc = root.document, $ = (id) => doc.getElementById(id);
  if (!doc) return;
  const KEY = "h3.chat.app";
  const on = () => { try { return root.localStorage.getItem(KEY) === "1"; } catch (e) { return false; } };
  const post = (u, body) => root.fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({}));
  function paint() {
    const b = $("ptApp"); if (!b) return;
    const v = on(); b.classList.toggle("on", v); b.setAttribute("aria-pressed", v ? "true" : "false");
    b.style.outline = v ? "2px solid var(--tiger, #f5a623)" : "";
  }
  function set(v) { try { root.localStorage.setItem(KEY, v ? "1" : "0"); } catch (e) { /* fine */ } paint(); }
  /** 3.349.0: the image editor docker shown (not gone, not collapsed) and mounted - then its agent half is there */
  async function showEditor() {
    const d = $("imageeditdock");
    try { if (d && d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone("imageeditdock", "tIE"); } catch (e) { /* fine */ }
    try { if (d && d.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse("imageeditdock"); } catch (e) { /* fine */ }
    try { if (typeof root.mountImageEditor === "function") root.mountImageEditor(); } catch (e) { /* fine */ }
    for (let i = 0; i < 50 && !(root.PCAgent && typeof root.PCAgent.act === "function"); i++) await new Promise((r) => root.setTimeout(r, 100));
  }
  /** 3.491.0: while an action is being done here, the server is told every 15 s that it is still going (POST /api/agent/alive) - a slow
   *  model writing in the ✨ Assistant never looks like a page that stopped answering */
  async function run(a) {
    const beat = root.setInterval(() => { post("/api/agent/alive", { id: a.id }).catch(() => {}); }, 15000);
    try { return await run0(a); } finally { root.clearInterval(beat); }
  }
  /** one ask from the server: do it here, say what happened */
  async function run0(a) {
    const act = a.action || {};
    if (/^editor_/.test(String(act.do || ""))) {                       // 3.335.0: 🖼 the image editor does it (ext/imageeditdock/pcagent.js)
      if (/^editor_(design|new)$/.test(String(act.do))) await showEditor();   // 3.349.0 (Tim: "open image-editor if it is not open")
      if (/^editor_piece(_edit)?$/.test(String(act.do))) await showEditor();   // 3.529.0: ✏ a piece of the designer's opened to change it
      if (act.do === "editor_box") await showEditor();                   // 3.360.0: 📦 a box - the editor too (pcboxdesign.js starts the Sketcher itself)
      if (!root.PCAgent || typeof root.PCAgent.act !== "function") return post("/api/agent/answer", { id: a.id, ok: false, why: "the 🖼 image editor is not loaded on this page" });
      let r; try { r = await root.PCAgent.act(act); } catch (e) { r = { ok: false, why: String(e && e.message || e) }; }
      return post("/api/agent/answer", Object.assign({ id: a.id }, r));
    }
    if (/^slides_/.test(String(act.do || ""))) {                       // 3.539.0: 🎞 the Slides docker does it (ext/slidesdock/slidekevin.js)
      if (!root.H3SlideKevin) return post("/api/agent/answer", { id: a.id, ok: false, why: "the 🎞 Slides docker is not loaded on this page" });
      return post("/api/agent/answer", Object.assign({ id: a.id }, await root.H3SlideKevin.act(act)));
    }
    if (/^sketch_/.test(String(act.do || ""))) {                       // 3.201.0: 📏 the Sketcher builds it (ext/pushpulldock/ppaibuild.js)
      if (!root.PPAiBuild) return post("/api/agent/answer", { id: a.id, ok: false, why: "the 📏 Sketcher is not loaded on this page" });
      let r; try { r = await root.PPAiBuild.act(act); } catch (e) { r = { ok: false, why: String(e && e.message || e) }; }
      return post("/api/agent/answer", Object.assign({ id: a.id }, r));
    }
    if (!root.H3Voice || typeof root.H3Voice.act !== "function") return post("/api/agent/answer", { id: a.id, ok: false, why: "the app's actions are not loaded on this page" });
    if (act.do === "state") {
      let st = {}; try { st = root.H3Voice.state(); } catch (e) { st = {}; }
      return post("/api/agent/answer", { id: a.id, ok: true, state: st });
    }
    try {
      const did = await root.H3Voice.act(act);
      return post("/api/agent/answer", { id: a.id, ok: true, result: did || act.do.replace(/_/g, " ") + " - done" });
    } catch (e) { return post("/api/agent/answer", { id: a.id, ok: false, why: String((e && e.message) || e).slice(0, 300) }); }
  }
  const done = new Set();
  let polling = false;
  async function tick() {
    const busy = typeof root.chatBusyNow === "function" && root.chatBusyNow();
    const goal = !!(root.H3Goal && root.H3Goal.running && root.H3Goal.running());   // 3.335.0: a 🎯 goal always uses the app's actions
    if ((!on() && !goal) || (!busy && !goal) || polling) return;
    polling = true;
    try {
      const j = await (await root.fetch("/api/agent/asks")).json();
      for (const a of (j.asks || []).filter((x) => x.kind === "app" && !done.has(x.id))) { done.add(a.id); await run(a); }
    } catch (e) { /* the next tick */ } finally { polling = false; }
  }
  function wire() {
    const b = $("ptApp"); if (!b || b.dataset.wired) return; b.dataset.wired = "1";
    b.addEventListener("click", () => { set(!on()); const t = on() ? "🎛 app actions on - the chat's LLM can write the prompt, pick styles and settings, press Generate, work the StoryBoard and use your skills (never while web pages are in its answer)" : "🎛 app actions off"; if (root.H3PtRing && root.H3PtRing.note(t)) return; if (typeof root.appNote === "function") root.appNote(t); });
    root.setInterval(tick, 500);
    paint();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  setTimeout(wire, 1500);
  root.H3AppTools = { on, set, tick, run };
})(typeof window !== "undefined" ? window : globalThis);
