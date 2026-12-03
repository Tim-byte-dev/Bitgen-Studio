#!/usr/bin/env node
/* bitGen Studio 3.156.0 in a REAL browser, against the running app (H3_URL) + a stand-in Unreal Editor started here
 * (scripts/ue-stub.js - bitGen Bridge 1.7.0): THE 🎮 UNREAL VIEW DOCKER beside the chat - ▶ Live frames through the orbit camera,
 * a drag orbits / the wheel zooms (the next frame's camera changes), 🎯 focus an actor, 📷 the editor's view, ▶ Simulate / ⏹ Stop
 * (frames from the play world), 🧊 a mesh exported into the project and turned in three.js, and a chat reply that worked in
 * Unreal opening the docker live. Tim: "is it possible to preview the mesh/body/physics in another docker in prompt chat?" … "both".
 * Settings put back. Screenshot /tmp/ue3156.png. No Playwright = SKIP. */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.156.0 browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = async (p, b) => (await fetch(URL_ + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) })).json();
const near = (a, b, e) => Math.abs(a - b) <= (e || 0.01);

(async () => {
  const UE0 = await (await fetch(URL_ + "api/unreal/settings")).json();
  const stub = await require("./ue-stub").start(39900 + Math.floor(Math.random() * 90));
  await post("api/unreal/settings", { port: stub.port });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const click = (id) => ev((id) => document.getElementById(id).click(), id);
  const lastFrame = () => stub.calls.filter((c) => c.cmd === "frame").pop();
  const waitFrames = async (n, play) => { const t0 = Date.now(); while (Date.now() - t0 < 15000) { if ((play ? stub.state.playFrames || 0 : stub.state.frames || 0) >= n) return true; await p.waitForTimeout(100); } return false; };
  let meshFile = "";
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3UeView && window.H3UeView.live && window.H3UeView.live(), null, { timeout: 60000 });
    await p.waitForTimeout(500);
    await ev(() => { localStorage.removeItem("h3.ueview.cam"); window.H3UeView.setCam(window.H3UeView.DEFAULT, true); window.H3UeView.open(); });
    const d0 = await ev(() => { const d = document.getElementById("ueviewdock"); return { shown: !d.classList.contains("dockgone") && !d.classList.contains("collapsed"), head: d.querySelector(".bhead").textContent, live: window.H3UeView.liveOn() }; });
    check("the 🎮 Unreal View docker is on the page (after the Code docker) and opens; it does not ask Unreal for frames until ▶ Live", d0.shown && /🎮 Unreal View/.test(d0.head) && !d0.live && !(stub.state.frames > 0), d0);

    await click("uvStart");
    const got = await waitFrames(2);
    const img = await ev(() => { const i = document.querySelector("#uvLive img"); return i ? { w: i.naturalWidth, h: i.naturalHeight } : null; });
    const f1 = lastFrame();
    check("▶ Live: frames come one after another through the orbit camera (1280 × 720 asked, the size picked) and show in the docker", got && img && img.w > 0 && f1.args.camera && f1.args.camera.loc.length === 3 && !f1.args.play, { got, img, f1: f1 && f1.args });

    /* a drag on the picture orbits; the wheel zooms */
    const yaw0 = await ev(() => window.H3UeView.view().yaw);
    await ev(() => { const pic = document.querySelector('#uvLive [data-u="pic"]'), r = pic.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const P = (t, dx, dy) => pic.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x + dx, clientY: y + dy, button: 0, pointerId: 7 }));
      P("pointerdown", 0, 0); P("pointermove", 60, 20); P("pointerup", 60, 20); });
    const c2 = await ev(() => window.H3UeView.view());
    await ev(() => document.querySelector('#uvLive [data-u="pic"]').dispatchEvent(new WheelEvent("wheel", { deltaY: 120, bubbles: true, cancelable: true })));
    const c3 = await ev(() => window.H3UeView.view());
    const n0 = stub.state.frames; await waitFrames(n0 + 2);
    const f2 = lastFrame();
    check("a drag on the picture ORBITS (60 px right = yaw +21°, 20 px down = 7° higher); the wheel zooms out ×1.15; the next frames use the new camera",
      near(c2.yaw, yaw0 + 21) && near(c2.elev, 27) && near(c3.dist, c2.dist * 1.15, 0.5) && JSON.stringify(f2.args.camera.rot) === JSON.stringify([0, -27, Math.round((yaw0 + 21) * 1000) / 1000]), { yaw0, c2, c3, cam: f2.args.camera });

    /* 🎯 focus an actor; 📷 the editor's view */
    await ev(() => window.H3UeView.loadActors(true)); await p.waitForFunction(() => document.getElementById("uvActor").options.length > 2, null, { timeout: 8000 });
    await ev(() => { const s = document.getElementById("uvActor"); s.value = "Lamp"; }); await click("uvFocus");
    await p.waitForFunction(() => window.H3UeView.view().target[2] === 300, null, { timeout: 8000 }).catch(() => {});
    const c4 = await ev(() => window.H3UeView.view());
    check("🎯 the Lamp picked: the view turns round its centre (0, 0, 300), framed to its size", JSON.stringify(c4.target) === "[0,0,300]" && c4.dist > 34 && c4.dist < 200 && stub.calls.some((c) => c.cmd === "bounds" && c.args.actor === "Lamp"), c4);
    await click("uvFromEd"); await p.waitForFunction(() => Math.abs(window.H3UeView.view().yaw - 25) < 0.01, null, { timeout: 8000 }).catch(() => {});
    const c5 = await ev(() => window.H3UeView.view());
    check("📷 Editor view: the orbit starts where the editor's viewport looks (yaw 25°, 10° down)", near(c5.yaw, 25) && near(c5.elev, 10), c5);

    /* ▶ Simulate / ⏹ Stop */
    await click("uvSim"); await p.waitForFunction(() => window.H3UeView.sim(), null, { timeout: 8000 }).catch(() => {});
    const sOn = await ev(() => ({ sim: window.H3UeView.sim(), btn: document.getElementById("uvSim").textContent, on: document.getElementById("uvSim").classList.contains("on") }));
    const pf = await waitFrames(2, true);
    check("▶ Simulate: Unreal simulates (the stand-in says so); the button is ⏹ Stop; the frames now come from the PLAY world (play: true)", sOn.sim && stub.state.simulating === true && sOn.btn === "⏹ Stop" && sOn.on && pf && lastFrame().args.play === true, { sOn, pf: stub.state.playFrames });
    await p.screenshot({ path: "/tmp/ue3156.png" });
    await click("uvSim"); await p.waitForFunction(() => !window.H3UeView.sim(), null, { timeout: 8000 }).catch(() => {});
    const n1 = stub.state.frames; await waitFrames(n1 + 2);
    check("⏹ Stop: not simulating, the frames from the editor world again", stub.state.simulating === false && !lastFrame().args.play && (await ev(() => document.getElementById("uvSim").textContent)) === "▶ Simulate");

    /* 🧊 a mesh in bitGen's own viewer */
    await click("uvTabMesh"); await p.waitForFunction(() => document.getElementById("uvMeshSel").options.length > 2, null, { timeout: 8000 }).catch(() => {});
    const opts = await ev(() => [...document.getElementById("uvMeshSel").options].map((o) => o.value));
    await ev(() => { document.getElementById("uvMeshSel").value = "/Game/Props/SM_Crate"; }); await click("uvMeshShow");
    await p.waitForFunction(() => window.H3UeView.viewer() && window.H3UeView.viewer().info, null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(400);
    const mv = await ev(() => { const v = window.H3UeView.viewer(); if (!v) return null; const c = v.canvas, g = document.createElement("canvas"); g.width = c.width; g.height = c.height; const x = g.getContext("2d"); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, g.width, g.height).data; let lit = 0; for (let i = 0; i < d.length; i += 16) if (d[i] > 90 && d[i + 1] > 90 && d[i + 2] > 90) lit++; return { info: v.info, lit, w: c.width, live: document.getElementById("uvPaneLive").classList.contains("off"), out: document.getElementById("uvOut").textContent }; });
    meshFile = mv && mv.info ? mv.info.name : "";
    check("🧊 Mesh: the project's meshes listed (Static + Skeletal); Show = Unreal exports SM_Crate into this project's 3D models and three.js turns it here (a 100 cm cube, lit)",
      opts.includes("/Game/Props/SM_Crate") && opts.includes("/Game/Chars/SK_Robot") && mv && mv.info.name === "ue_SM_Crate.obj" && JSON.stringify(mv.info.size) === "[100,100,100]" && mv.lit > 200 && mv.live && /ue_SM_Crate\.obj/.test(mv.out), mv);

    /* a chat reply that worked in Unreal opens the docker, live */
    await ev(() => { window.H3UeView.setLive(false); window.H3UeView.setTab("mesh"); const d = document.getElementById("ueviewdock"); if (!d.classList.contains("collapsed")) toggleCollapse("ueviewdock"); });
    const tk = await ev(() => { const a = window.H3UeView.take("Nothing in Unreal."), b2 = window.H3UeView.take("The crate falls.\n\nIn Unreal:\n• simulate: physics running (Simulate)"); const d = document.getElementById("ueviewdock"); return { a, b: b2, open: !d.classList.contains("collapsed"), live: window.H3UeView.liveOn(), tab: !document.getElementById("uvPaneLive").classList.contains("off") }; });
    check("a chat reply with 'In Unreal:' opens the docker on 📺 Live and starts the picture (one without it changes nothing)", !tk.a && tk.b && tk.open && tk.live && tk.tab, tk);
    await ev(() => window.H3UeView.setLive(false));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: threw " + (e.stack || e.message)); }
  await b.close(); await post("api/unreal/settings", { port: UE0.port }); await stub.close();
  if (meshFile) { try { const core = require("../lib/core"); fs.rmSync(path.join(core.projDir(core.getProject()), "models3d", meshFile), { force: true }); } catch (e) { /* left */ } }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
