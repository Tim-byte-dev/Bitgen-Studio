/* bitGen Studio — static/libidle.js (3.448.0): ✍ CHARACTERS DESCRIBE THEIR NEW LIBRARY ENTRIES THEMSELVES, WHILE bitGen IS IDLE (window.H3LibIdle).
 * Tim (17 Dec, verbatim): "characters describe new library entry items themselves". 3.444.0 made the button (📚 Knowledge ▸ 🔎 ▸ ✍ Let <name>
 * describe the rest); now nobody has to press it: every TICK_MS, when you have not touched bitGen for IDLE_MS, the page is visible and nothing
 * else is working (no talk, goal, room, busy task), ONE character with entries still to write (GET /api/characters/library/due) gets one batch
 * written on its own LLM (POST /api/characters/library/describe {name, max: BATCH, background: true} - 3.449.1: only when its LLM is the
 * one already loaded and free; it never swaps the model - that swapping left Tim's talks "not responding"). On by default; off with set(false) (the ☑ beside ✍ in
 * the character editor). Two failures in a row for a character = it waits until the page is reloaded.
 * Pure (Node): KEY, IDLE_MS, TICK_MS, BATCH, shouldRun(state). */
(function (root) {
  "use strict";
  const KEY = "h3.libIdle", IDLE_MS = 3 * 60000, TICK_MS = 60000, BATCH = 8;
  /** may it write now? (pure) s: {on, visible, idleMs, busy, running} */
  function shouldRun(s) { const x = s || {}; return !!x.on && !!x.visible && (x.idleMs || 0) >= IDLE_MS && !x.busy && !x.running; }
  const pure = { KEY, IDLE_MS, TICK_MS, BATCH, shouldRun };
  if (typeof module !== "undefined" && module.exports && !(root && root.document)) { module.exports = pure; return; }
  const doc = root.document;
  let lastInput = Date.now(), running = false; const failed = {};
  for (const ev of ["keydown", "mousedown", "wheel", "touchstart"]) doc.addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true });
  const on = () => { try { return root.localStorage.getItem(KEY) !== "0"; } catch (e) { return true; } };
  const set = (b) => { try { root.localStorage.setItem(KEY, b ? "1" : "0"); } catch (e) { /* fine */ } };
  const busyNow = () => { try { return !!(root.H3Busy && root.H3Busy.activity && root.H3Busy.activity().length) || !!(root.H3Goal && root.H3Goal.running && root.H3Goal.running()) || !!(root.H3Room && root.H3Room.running && root.H3Room.running()) || (typeof root.chatBusyNow === "function" && root.chatBusyNow()) || !!(root.H3Graded && root.H3Graded.running && root.H3Graded.running()); } catch (e) { return true; } };
  const log = (t) => { try { if (typeof root.logLine === "function") root.logLine(t); } catch (e) { /* fine */ } };
  /** one batch for one character, if bitGen is idle (o.force: now, whatever the idle time - for a test) -> what was written or null */
  async function tick(o) {
    const force = !!(o && o.force);
    if (!force && !shouldRun({ on: on(), visible: doc.visibilityState !== "hidden", idleMs: Date.now() - lastInput, busy: busyNow(), running })) return null;
    if (running) return null;
    running = true;
    try {
      const r = await root.fetch("/api/characters/library/due"); const j = await r.json().catch(() => ({}));
      const c = (j.due || []).find((x) => (failed[x.name] || 0) < 2); if (!c) return null;
      const w = await root.fetch("/api/characters/library/describe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: c.name, max: BATCH, background: true }) });
      const d = await w.json().catch(() => ({}));
      // 3.449.1: its model is not the one up (or the LLM is in use) - not a failure: it never swaps the model, it waits for its own
      if (d.busy && !d.wrote) return { name: c.name, wrote: 0, busy: true };
      if (!w.ok || !d.wrote) { failed[c.name] = (failed[c.name] || 0) + 1; return { name: c.name, wrote: 0, error: d.error || "" }; }
      failed[c.name] = 0;
      log(`[✍] ${c.name} described ${d.wrote} librar${d.wrote === 1 ? "y entry" : "y entries"} in its own words while bitGen was idle (${d.left} left)`);
      return { name: c.name, wrote: d.wrote, left: d.left };
    } catch (e) { return null; } finally { running = false; }
  }
  root.setInterval(() => { tick().catch(() => {}); }, TICK_MS);
  root.H3LibIdle = Object.assign({ on, set, tick, running: () => running }, pure);
})(typeof window !== "undefined" ? window : globalThis);
