#!/usr/bin/env node
/* bitGen Studio 3.341.0 against the RUNNING app (+ a real browser): 👥 the Room docker. Two made-up characters (through the API, removed
 * after) seated with ＋, each seat's 🧠 sets its own model (the real route); ▶ Start runs 2 rounds in seat order with the topic and the
 * talk so far; 🌱 learn after asks each character with the room's lines; 💬 Say while stopped = one round answering you; ■ Stop after the
 * turn in progress; 🆕 clears. The turns and the learning are stood in for (/api/rooms/turn, /api/characters/learn answered here) -
 * lib/characterRoom.js is covered by test-room341.js. No Playwright = SKIP. Tim: "interact with each other and me". */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const A = "Ada Roomui", B = "Ben Roomui";
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  const turns = [], learns = []; let slow = 0;
  try {
    await p.route("**/api/llms", (rt) => rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ files: ["/llm/ada-small.gguf", "/llm/ben-7b.gguf"], engine_found: true, running: null }) }));
    await p.route("**/api/rooms/turn", async (rt) => { const j = JSON.parse(rt.request().postData() || "{}"); turns.push(j); if (slow) await new Promise((r) => setTimeout(r, slow));
      await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: j.speaker, reply: j.speaker.split(" ")[0] + " says " + turns.length, llm: "x" }) }); });
    await p.route("**/api/characters/learn", async (rt) => { const j = JSON.parse(rt.request().postData() || "{}"); learns.push(j);
      await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, items: j.name === A ? [{ id: "x" }] : [], skipped: 0 }) }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Room && document.getElementById("rmBar") && document.getElementById("rmBar").dataset.wired, null, { timeout: 60000 });
    await ev(async (ns) => { localStorage.removeItem("h3.room"); for (const n of ns) { await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }).catch(() => {}); await fetch("/api/characters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n }) }); } }, [A, B]);
    const btn = await ev(() => { const b = document.getElementById("tX_roomdock"); return b ? b.textContent : null; });
    check("the 👥 Room docker is there, with its own button on the status bar", !!btn && /Room/.test(btn), btn);
    await ev(() => { const d = document.getElementById("roomdock"); if (d.classList.contains("dockgone")) toggleDockGone("roomdock", "tX_roomdock"); if (d.classList.contains("collapsed")) toggleCollapse("roomdock"); });
    for (const n of [A, B]) { await ev(() => H3Room.fillAdd()); await p.selectOption("#rmAdd", n); await p.waitForTimeout(500); }
    const s1 = await ev(() => ({ seats: [...document.querySelectorAll("#rmSeats .rmseat")].map((x) => x.dataset.name), lit: [...document.querySelectorAll("#rmSeats .rmllm")].every((x) => /solid/.test(x.style.outline)) }));
    check("＋ seat a character, twice: two seats, each with its own 🧠 picker - lit (no LLM yet)", s1.seats.join() === [A, B].join() && s1.lit, s1);
    await ev(() => document.getElementById("rmGo").click()); await p.waitForTimeout(300);
    check("▶ with no LLMs: it does not start, it says who needs one", turns.length === 0 && /need/.test(await ev(() => document.getElementById("rmNote").textContent)));
    await p.selectOption('#rmSeats .rmseat[data-name="' + A + '"] .rmllm', "ada-small.gguf"); await p.waitForTimeout(500);
    await p.selectOption('#rmSeats .rmseat[data-name="' + B + '"] .rmllm', "ben-7b.gguf"); await p.waitForTimeout(500);
    const prof = await ev(async (ns) => Promise.all(ns.map(async (n) => (await (await fetch("/api/characters/mind?name=" + encodeURIComponent(n))).json()).llm_file)), [A, B]);
    check("…each seat's 🧠 sets that character's OWN model (the real route)", prof.join() === "ada-small.gguf,ben-7b.gguf", prof);
    await p.fill("#rmTopic", "the new harbour"); await p.fill("#rmRounds", "2"); await ev(() => document.getElementById("rmRounds").dispatchEvent(new Event("change")));
    await ev(() => { window.__bw = []; const o = H3Busy.task; H3Busy.task = (w, f) => { window.__bw.push(w); return o.call(H3Busy, w, f); }; });
    await ev(() => document.getElementById("rmGo").click());
    await p.waitForFunction(() => !H3Room.running() && document.querySelectorAll("#rmLog .rmline").length >= 4, null, { timeout: 15000 }); await p.waitForTimeout(500);
    check("▶ Start, 2 rounds: 4 turns, in seat order (Ada, Ben, Ada, Ben), each with the topic, the seats and the talk so far",
      turns.length === 4 && turns.map((t) => t.speaker.split(" ")[0]).join() === "Ada,Ben,Ada,Ben" && turns.every((t) => t.topic === "the new harbour" && t.seats.join() === [A, B].join()) && turns[3].lines.length === 3, turns.map((t) => [t.speaker, t.lines.length]));
    const log = await ev(() => [...document.querySelectorAll("#rmLog .rmline")].map((x) => x.textContent));
    check("…the talk shows in the docker, each line under its speaker; the busy pill names who is thinking", log.length === 4 && /Ada says 1/.test(log[0]) && /Ben says 2/.test(log[1]) && await ev(() => window.__bw.filter((w) => /is thinking$/.test(w)).length === 4), log);
    check("🌱 learn after: when the rounds are done each character thinks over the room (the room's lines + who was there) - the note says who learned what",
      learns.length === 2 && learns.every((l) => l.lines.length === 4 && l.room.join() === [A, B].join()) && /Ada Roomui 🌱1/.test(await ev(() => document.getElementById("rmNote").textContent)), { learns: learns.length, note: await ev(() => document.getElementById("rmNote").textContent) });
    check("▶ now reads ▶ More (the room goes on from where it is)", (await ev(() => document.getElementById("rmGo").textContent)) === "▶ More");
    // join in while stopped: one round answers you
    await p.fill("#rmSay", "Ben, why not?"); await p.press("#rmSay", "Enter");
    await p.waitForFunction(() => !H3Room.running() && document.querySelectorAll("#rmLog .rmline").length >= 7, null, { timeout: 15000 }); await p.waitForTimeout(400);
    check("💬 Say while stopped: your line in the talk, then ONE round answers you (Ada then Ben); your line goes with the next turn (say), not twice",
      turns.length === 6 && turns[4].say.join() === "Ben, why not?" && !turns[4].lines.some((l) => l.text === "Ben, why not?") && turns[5].lines.some((l) => l.who === "You" && l.text === "Ben, why not?") && await ev(() => /you/.test(document.querySelectorAll("#rmLog .rmline")[4].textContent)), turns.slice(4));
    check("…and the learning after it reads only the new lines", learns.length === 4 && learns[2].lines.length === 3, learns.map((l) => l.lines.length));
    // ■ stop
    slow = 500; await p.fill("#rmRounds", "5"); await ev(() => document.getElementById("rmRounds").dispatchEvent(new Event("change")));
    await ev(() => document.getElementById("rmGo").click()); await p.waitForTimeout(700);
    await ev(() => document.getElementById("rmStop").click());
    await p.waitForFunction(() => !H3Room.running(), null, { timeout: 15000 });
    check("■ Stop: it stops after the turn in progress (not 10 turns), says so, and does not learn from a stopped room", turns.length <= 8 && turns.length >= 7 && /stopped/.test(await ev(() => document.getElementById("rmNote").textContent)) && learns.length === 4, turns.length);
    await ev(() => document.getElementById("rmNew").click());
    check("🆕 a new room: the talk here cleared (the characters keep it in their histories)", (await ev(() => document.querySelectorAll("#rmLog .rmline").length)) === 0 && (await ev(() => document.getElementById("rmGo").textContent)) === "▶ Start");
    await p.screenshot({ path: "/tmp/room341.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  try { await ev(async (ns) => { for (const n of ns) await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }); localStorage.removeItem("h3.room"); }, [A, B]); } catch (e) { /* fine */ }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
