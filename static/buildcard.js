// bitGen Studio — static/buildcard.js (3.572.0): 🧰 WHAT THE SKETCHER SPECIALIST BUILDS, on the page (lib/sketcherRob.js, lib/robBuild.js). Tim (29 Dec, verbatim): "build Rob Kosmalski as the
// Sketcher specialist … use scripts to guide and check?" One place for the ✨ quick prompt (static/quickchat.js) and the prompt chat (index.html chatSend):
//   run(b, {paint, say})   b = {id, kind build | change | add, brief, words, title, was, script?, llm}. The steps come from his model (/api/rob/write); the 📏 Sketcher builds them
//                          (ext/pushpulldock/ppaibuild.js), a script measures the result and what is wrong goes back - four rounds at most, the best one stays; a model that sees
//                          looks at it once; small gaps are closed without the model. Every round starts from the model as it was: all of it is ONE Ctrl+Z.
//   html(b)                the card (pure)          chat(el, r)   the card under a message of the prompt chat          stop()
"use strict";
(function (root) {
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), r0 = (x) => Math.round(x * 10) / 10, ROUNDS = 4;
  const nice = (n) => String(n || "").replace(/_/g, " "), span = (F) => { if (!(F || []).length) return ""; const a = [0, 1, 2].map((k) => Math.max(...F.map((f) => f.to[k])) - Math.min(...F.map((f) => f.from[k]))); return a.map(r0).join(" × ") + " mm"; };
  const DATA = (b) => JSON.stringify({ id: b.id, kind: b.kind, title: b.title || "", brief: b.brief || "", words: b.words || "", llm: b.llm || "", by: b.by || "", was: b.was, name: b.name, script: b.script });
  function html(b) {
    if (!b) return ""; const F = b.facts || [], bad = (b.faults || []).concat((b.errors || []).map((e) => ({ say: `step ${e.line}: ${e.why}` }))), st = b.state || "";
    const head = st === "run" ? `⏳ ${esc(b.now || "…")}` : st === "ok" ? `✓ ${F.length} part${F.length === 1 ? "" : "s"}, ${esc(span(F))} - closed, standing, nothing in the way${b.checked ? `, ${b.checked} size${b.checked === 1 ? "" : "s"} you gave checked` : ""}` : st === "faults" ? `⚠ ${F.length} part${F.length === 1 ? "" : "s"}, ${esc(span(F))} - not all of it is right yet` : st === "failed" ? `✗ ${esc(b.now || "it was not built")}` : st === "stopped" ? "⏹ stopped - the model is as it was" : "";
    const B = (k, t, h) => `<button type="button" class="ghost" data-build="${k}" title="${esc(h)}">${t}</button> `;
    return `<div class="buildcard" data-id="${esc(b.id)}" data-b="${esc(DATA(b))}" style="font-size:12px;margin-top:6px;padding:6px 8px;border:1px solid var(--line,#3a342a);border-left:3px solid var(--tiger,#f59e2c);border-radius:6px">`
      + `<b>🧰 ${esc(b.title || "Build")}</b>${b.kind === "change" ? ' <span class="dim">changed</span>' : b.kind === "add" ? ' <span class="dim">onto the open model</span>' : ""}<div class="dim">${esc(b.brief)}</div>` + (head ? `<div class="buildsay">${head}</div>` : "")
      + (st !== "run" && bad.length ? `<ul class="dim" style="margin:3px 0;padding-left:20px">${bad.slice(0, 6).map((f) => `<li>${esc(f.say)}</li>`).join("")}${bad.length > 6 ? `<li>… ${bad.length - 6} more</li>` : ""}</ul><div class="dim">Say "fix it" and he goes on from here.</div>` : "")
      + (F.length && st !== "run" ? `<details><summary class="dim" style="cursor:pointer">The parts</summary><div style="max-height:200px;overflow:auto">${F.map((f) => `<div>${esc(nice(f.name))} <span class="dim">${f.size.join(" × ")} mm</span></div>`).join("")}</div></details>` : "") + (b.script && st !== "run" ? `<details><summary class="dim" style="cursor:pointer">The steps he wrote</summary><pre style="white-space:pre-wrap;max-height:260px;overflow:auto;font-size:11px;margin:4px 0">${esc(b.script)}</pre></details>` : "")
      + `<div style="margin-top:4px">` + (st === "run" ? B("stop", "⏹ Stop", "Stop building - the model goes back to how it was") : (F.length && st !== "stopped" ? B("show", "📏 Show it", "Open the Sketcher and look at it") : "") + B("again", b.script || b.name ? "🔧 Build it here" : "🔧 Build it", "Build these steps in the model that is open now, beside what is there") + (b.script ? B("copy", "⧉ Copy the steps", "Copy the building steps as text") : "")) + `<span class="buildnote dim"></span></div>`
      + ((b.looked && st !== "run") || b.name ? `<div class="dim" style="font-size:11px">${[b.name ? `kept in the project's builds as "${esc(b.name)}"` : "", b.rounds > 1 ? `${b.rounds} rounds` : "", b.looked ? esc(b.looked) : "", b.stepsBy ? "steps by " + esc(b.stepsBy) : ""].filter(Boolean).join(" · ")}</div>` : "") + "</div>";
  }
  const pure = { html, span, ROUNDS }; if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}), j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), PP = () => root.H3PushPull, st = () => PP().state, L = () => root.PPBuildLang, live = new Map(); let busy = null;
  const sure = (t, h) => (typeof root.appConfirm === "function" ? root.appConfirm(t, h) : Promise.resolve(false));
  const inView = (d) => { if (!d.classList.contains("maxed") && d.getBoundingClientRect().height < 200) root.document.documentElement.style.setProperty("--pph", "460px"); const r = d.getBoundingClientRect(), H = root.innerHeight; if (r.top < -40 || r.top > H * 0.45) d.scrollIntoView({ block: "start" }); };   // he builds where Tim can see it
  /** the Sketcher open and started */
  async function ready() {
    const d = root.document.getElementById("pushpulldock"); if (!d || !PP()) throw new Error("the 📏 Sketcher is not installed"); if (d.classList.contains("dockgone")) root.toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) root.toggleCollapse("pushpulldock");
    for (let i = 0; i < 160; i++) { if (st().booted && st().T && st().M && root.PPAiBuild && L()) { inView(d); return; } await wait(250); } throw new Error("the 📏 Sketcher did not start");
  }
  const word = (n, used) => { let k = String(n || "part").normalize("NFKD").replace(/[^\w]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(\d)/, "p$1") || "part", i = 1; const b = k; while (used.has(k)) k = b + "_" + ++i; used.add(k); return k; };
  /** the solids there now, by names the steps can use */
  function there() { const used = new Set(), names = {}; (st().M.solids || []).forEach((s) => { names[word(s.name, used)] = s.id; }); return names; }
  function factsHere(names) { const all = root.PPAiBuild.allFacts(), M = st().M; return Object.keys(names).map((n) => { const s = M.solids.find((x) => x.id === names[n]), f = s && root.PPAiBuild.facts(s); return f ? { name: n, size: f.size_mm, from: f.from_mm || f.at_mm || [0, 0, 0], to: f.to_mm || f.size_mm } : null; }).filter(Boolean).slice(0, 60) || all; }
  const right = () => { const V = st().M.v; if (!V.length) return null; let m = -Infinity; const used = new Set(); st().M.f.forEach((f) => f.loops.forEach((l) => l.forEach((i) => used.add(i)))); used.forEach((i) => { if (V[i][0] > m) m = V[i][0]; }); return m > -Infinity ? m : null; };
  const same = (a, b) => Object.keys(a || {}).every((k) => (b || {})[k] === a[k]);

  async function run(b, ui0) {
    const ui = Object.assign({ paint: () => {}, say: () => {} }, ui0); if (busy) { b.state = "failed"; b.now = "something is being built already - stop it or wait for it, then ask again"; ui.paint(); return b; }
    busy = b; live.set(b.id, b); b.halt = false; b.state = "run"; b.faults = []; b.errors = []; const tell = (t) => { b.now = t; ui.paint(); ui.say("🧰 " + t); }, halt = () => { if (b.halt) throw Object.assign(new Error("stopped"), { stopped: true }); };
    let mine = 0; const back = async () => { if (mine && st().rev === mine) { PP().undo(); await wait(350); } mine = 0; };
    const job = async () => {
      tell("getting the Sketcher ready"); await ready(); let was = b.was ? (await api("/api/rob/build?name=" + encodeURIComponent(b.was))).build : null, kind = b.kind !== "change" ? b.kind : !was ? "build" : was.kind === "add" ? "add" : "change",   // put onto something of Tim's: more is put onto it, his parts are never taken out
         place = was && was.place, old = null;
      if (kind === "change") {
        const at = () => place && Object.values(place.names || {}).length && Object.values(place.names).every((id) => (st().M.solids || []).some((s) => s.id === id)) && PP().nameNow() === place.model;
        if (place && place.model && PP().nameNow() !== place.model) { const L2 = await fetch("/api/pushpull").then((r) => r.json()).then((j) => j.models || []).catch(() => []); if (Array.isArray(L2) && L2.some((m) => (m.name || m) === place.model) && await sure(`"${was.title}" is in the model "${place.model}". Open that model and change it there?\n\nCancel builds the changed one in the model that is open now.`, "🧰 Where is it?")) { await PP().open(place.model); await wait(1200); } }
        if (at()) old = place; halt();
      }
      const known = kind === "add" ? there() : null, here = known ? factsHere(known) : [], beside = old || kind === "add" ? null : right(), hand = old ? !same(place.stamp, root.PPAiBuild.stamp(Object.values(place.names))) : false;
      let best = null, last = null, looked = false, n = 0, okHand = !hand, tail = "";
      /** one try: built from the model as it was before the first one */
      const build = async (script, asks) => {
        await back(); halt(); let o; tail = "";
        if (kind === "add") o = { names: Object.assign({}, known), known: Object.keys(known), title: b.title };
        else if (old) { const w = String(was.script).trim(); if (hand && script.trim().startsWith(w) && L().parse(script.trim().slice(w.length), { names: Object.keys(old.names) }).steps.length) { tail = script.trim().slice(w.length); o = { names: Object.assign({}, old.names), known: Object.keys(old.names), origin: old.origin, title: b.title, comp: old.comp }; }
          else { if (!okHand) { if (!await sure(`You have changed "${was.title}" by hand since it was built. Building it again from its steps takes those changes out (Ctrl+Z brings them back).\n\nBuild it again?`, "🧰 Changed by hand")) throw Object.assign(new Error("left as it is"), { left: true }); okHand = true; } o = { names: {}, replace: Object.values(old.names), origin: old.origin, title: b.title, comp: old.comp }; } }
        else o = { names: {}, title: b.title, beside }; tell(n > 1 ? `building it again (${n} of ${ROUNDS} at most)` : "building it, step by step"); const rev0 = st().rev, r = await root.PPAiBuild.run(tail || script, Object.assign(o, { asked: asks, stopped: () => b.halt })); if (st().rev !== rev0) mine = st().rev; halt();
        return { script, asks, r, sc: r.report ? L().score(r) : 1000, facts: (r.report && r.report.facts) || [], faults: (r.report && r.report.faults) || [], errors: r.errors || [] };
      };
      const better = (t, eq) => { if (!best || t.sc < best.sc || (eq && t.sc <= best.sc)) { best = t; return true; } return false; };
      while (n < ROUNDS) {
        n++; let w; if (n === 1 && b.script) w = { script: b.script, asked: L().asked(b.words) }; else { tell(n === 1 ? "working out the steps" : `mending it: ${one((last.errors[0] && last.errors[0].why) || (last.faults[0] && last.faults[0].say) || (last.changes || [])[0] || "", 110)}`); w = await api("/api/rob/write", { kind, brief: b.brief, words: b.words, was: b.was, here, llm: b.llm, round: n, last: last ? { script: last.script, errors: last.errors, faults: last.faults, facts: last.facts, changes: last.changes } : null }); if (w.llm && w.llm !== b.llm) b.stepsBy = String(w.llm).replace(/\.gguf$/i, ""); } halt();
        let t = await build(w.script, w.asked || (last && last.asks) || []); if (st().rev !== mine && mine) { better(t); break; }       // Tim is working in it: hands off
        const m = L().mend(t.script, t.faults, 5); if (m && t.faults.every((f) => f.kind === "floating")) { tell("closing a small gap"); const t2 = await build(m.script, t.asks); if (t2.sc < t.sc) t = t2; }
        better(t, !!(last && last.changes)); last = t; if (t.sc > 0 && n < ROUNDS) continue; if (looked || best.sc > 4 || b.quick || n >= ROUNDS) break;
        // one look by a model that sees: what is missing or the wrong way round no ruler finds
        if (best !== t) last = best = await build(best.script, best.asks); looked = true; tell("looking at it"); let k = null; try { k = await api("/api/rob/look", { brief: b.words ? b.words + " - " + b.brief : b.brief, pictures: root.PPAiBuild.pictures() }); } catch (e) { k = null; } halt(); b.looked = k && !k.why ? "looked at" : "measured only (no model that sees)";
        if (!k || !(k.changes || []).length || n >= ROUNDS) break; last = Object.assign({}, best, { changes: k.changes });
      }
      if (!best) throw new Error("nothing was built"); let now = last && last.script === best.script && mine ? best : null; if (!now) now = await build(best.script, best.asks); const m = L().mend(now.script, now.faults); if (m) { const t2 = await build(m.script, now.asks); now = t2.sc < now.sc ? t2 : await build(best.script, best.asks); }
      if (!now.facts.length) { await back(); throw new Error((now.errors[0] && now.errors[0].why) || "nothing came out of the steps"); }
      const R = now.r, names = kind === "add" ? Object.fromEntries(Object.entries(R.names).filter(([k]) => !(k in known) || now.script.includes(k))) : R.names, full = now.script;
      Object.assign(b, { state: now.sc > 0 ? "faults" : "ok", facts: now.facts.filter((f) => f.name in names), faults: now.faults, errors: now.errors, script: full, rounds: n, checked: (now.asks || []).length, ids: Object.values(names), now: "" });
      try { const k = await api("/api/rob/keep", { id: b.id, kind: kind === "change" && !old ? "build" : kind, title: b.title, brief: kind === "change" ? `${was.brief} - then: ${b.brief}` : b.brief, words: kind === "change" ? was.words : b.words, script: full, facts: b.facts, faults: b.faults, notes: R.report.notes, rounds: n, by: b.by, llm: b.llm, place: { model: PP().nameNow(), names, origin: R.origin, comp: R.comp, stamp: root.PPAiBuild.stamp(Object.values(names)) } }); b.name = k.build.name; } catch (e) { b.now = "built, but not kept: " + (e.message || e); }
      ui.paint(); ui.say(`🧰 ${b.title}: ${b.state === "ok" ? "built and checked" : "built - not all of it is right yet"}`); show(b, true); return b;
    };
    try { return await (root.H3Busy && root.H3Busy.task ? root.H3Busy.task("🧰 " + (b.by || "Rob") + " is building: " + b.title, job) : job()); }
    catch (e) { try { await back(); } catch (er) { /* as it is */ } b.state = e.stopped ? "stopped" : "failed"; b.now = e.left ? "left as it is" : String(e.message || e); ui.paint(); ui.say("🧰 " + (e.stopped ? "stopped" : b.now)); return b; }
    finally { busy = null; }
  }
  const one = (t, n) => String(t || "").replace(/\s+/g, " ").slice(0, n);
  function show(b, quiet) { const M = st().M, ids = new Set((b.facts || []).map((f) => nice(f.name))), own = b.ids && b.ids.some((id) => (M.solids || []).some((s) => s.id === id)) ? new Set(b.ids) : null, F = (M.solids || []).filter((s) => (own ? own.has(s.id) : ids.has(s.name))).map((s) => s.gid); if (!F.length) return false; try { PP().setSel({ f: M.f.filter((x) => F.includes(x.grp)).map((x) => x.id), e: [], k: [] }); PP().zoomSel(); if (quiet) PP().setSel({ f: [], e: [], k: [] }); } catch (e) { /* the view as it is */ } return true; }
  const stop = () => { if (busy) busy.halt = true; };
  /** the cards of a build drawn again where they stand (the prompt chat's; the quick prompt paints its own log) */
  const redraw = (b) => root.document.querySelectorAll(".buildcard").forEach((c) => { if (c.dataset.id === b.id) { const d = root.document.createElement("div"); d.innerHTML = html(b); c.replaceWith(d.firstChild); } });
  root.document.addEventListener("click", async (e) => {
    const q = e.target.closest && e.target.closest("[data-build]"); if (!q) return; const c = q.closest(".buildcard"); if (!c) return; let b = live.get(c.dataset.id); if (!b) { try { b = JSON.parse(c.dataset.b); } catch (er) { return; } }
    const note = (t) => { root.document.querySelectorAll(".buildcard").forEach((x) => { if (x.dataset.id === b.id) { const n = x.querySelector(".buildnote"); if (n) n.textContent = t; } }); }, k = q.dataset.build;
    try {
      if (k === "stop") { stop(); note("stopping…"); return; } if (k === "copy") { await root.navigator.clipboard.writeText(b.script); note("copied"); return; }
      if (k === "show") { await ready(); if (!show(b)) note("it is not in the model that is open - 🔧 Build it here puts it there"); return; }
      if (k === "again") { if (busy) { note("something is being built already"); return; } if (!b.script) { const r = await api("/api/rob/build?" + (b.name ? "name=" + encodeURIComponent(b.name) : "id=" + encodeURIComponent(b.id))); if (r.build) Object.assign(b, { script: r.build.script, title: r.build.title }); } live.set(b.id, b);
        const j = Object.assign({}, b, b.script ? { kind: b.kind === "add" ? "add" : "build", was: undefined, quick: true } : {}); live.set(b.id, j); await run(j, { paint: () => redraw(j) }); Object.assign(b, j); }
    } catch (er) { note("⚠ " + (er.message || er)); }
  });
  /** the prompt chat (index.html chatSend): the card under his message */
  async function chat(el, r) { if (!r.build) return; const d = root.document.createElement("div"); d.innerHTML = html(r.build); if (el) el.appendChild(d); await run(r.build, { paint: () => redraw(r.build) }); }
  root.H3BuildCard = Object.assign({ run, ready, chat, stop, show, busy: () => !!busy, get: (id) => live.get(id) }, pure);
})(typeof window !== "undefined" ? window : globalThis);
