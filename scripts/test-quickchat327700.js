#!/usr/bin/env node
/* bitGen Studio 3.277.0 - ✨ the quick prompt: clampIn (the window kept inside its docker), HOSTS (the docker each context lives in),
 * lib/quickChat.js note() (a ✨ Generate kept as the user's turn, read by the LLM as "[generated …]"), and the wiring in quickchat.js. */
"use strict";
const fs = require("fs"), path = require("path");
const Q = require("../static/quickchat.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const H = { x: 100, y: 50, w: 800, h: 600 };
check("clampIn: a window already inside stays where it is", JSON.stringify(Q.clampIn({ x: 200, y: 100, w: 380, h: 460 }, H, 4)) === JSON.stringify({ x: 200, y: 100, w: 380, h: 460 }));
check("…half off the right / top: moved in (4 px margin)", JSON.stringify(Q.clampIn({ x: 800, y: 0, w: 380, h: 460 }, H, 4)) === JSON.stringify({ x: 516, y: 54, w: 380, h: 460 }), Q.clampIn({ x: 800, y: 0, w: 380, h: 460 }, H, 4));
check("…bigger than the docker: made to fit", JSON.stringify(Q.clampIn({ x: 0, y: 0, w: 1000, h: 900 }, H, 4)) === JSON.stringify({ x: 104, y: 54, w: 792, h: 592 }), Q.clampIn({ x: 0, y: 0, w: 1000, h: 900 }, H, 4));
check("HOSTS: image editor / timeline / audio / Sketcher dockers; General = free", Q.HOSTS.imageedit[0] === "imageeditdock" && Q.HOSTS.timeline[0] === "timelinedock" && Q.HOSTS.audio.includes("musicdock") && Q.HOSTS.sketcher[0] === "pushpulldock" && Q.HOSTS.general.length === 0);
// note(): in a scratch project
const core = require("../lib/core"), L = require("../lib/quickChat");
const was = core.currentProject ? core.currentProject() : null;
const ctx = "general", before = L.history(ctx).length;
const r = L.note(ctx, { text: "a lighthouse at night", gen: { type: "image", style: "🖼 Photo" } }), h = L.history(ctx), last = h[h.length - 1];
check("note(): a generate kept as the user's turn with what it made", r.ok && h.length === before + 1 && last.role === "user" && last.text === "a lighthouse at night" && last.gen.type === "image" && last.gen.style === "🖼 Photo", last);
let bad = null; try { L.note(ctx, { text: "  " }); } catch (e) { bad = e.status; }
check("…nothing to keep = 400", bad === 400);
let seen = null; L.setComplete(async (y) => { seen = y.messages; return { ok: true, text: "ok" }; });
(async () => {
  await L.chat(ctx, "and a boat?");
  const g = seen.find((m) => /lighthouse/.test(m.content));
  check("the LLM reads it as '[generated an image from this]: …'", g && g.role === "user" && /^\[generated an image from this\]: a lighthouse at night/.test(g.content), g);
  // tidy: drop the three turns this test added
  const fsP = path.join(core.pDir("chat"), "quick", ctx + ".json"), all = L.history(ctx); fs.writeFileSync(fsP, JSON.stringify(all.slice(0, before), null, 1));
  const S = read("static", "quickchat.js"), R = read("routes", "quickChat.js");
  check("quickchat.js: locked (lockIn every 300 ms while open, on open / its docker changed), clicks elsewhere do not move it while open", /setInterval\(\(\) => \{ if \(S\.built && isOpen\(\)\) lockIn\(\); \}, 300\)/.test(S) && /lockIn\(true\)/.test(S) && /if \(S\.auto && S\.built && \(!isOpen\(\) \|\| S\.ctx === "general"\)\) setCtx\(c\)/.test(S));   // 3.364.0: a docker's own chat stays locked; a General one follows the click
  check("…your generate in the chat (POST /api/quick/note), ↻ Retry + ⧉ Copy under your turns, ⧉ under replies", /\/api\/quick\/note/.test(S) && /data-qp="retry"/.test(S) && /data-qp="copy"/.test(S) && /app\.post\("\/api\/quick\/note"/.test(R));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
