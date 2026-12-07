#!/usr/bin/env node
/* bitGen Studio 3.156.0 - THE 🎮 UNREAL VIEW DOCKER beside the chat: the open level live through bitGen's orbit camera, 🎯 focus an
 * actor, ▶ Simulate / ⏹ Stop (frames from the play world), and a mesh exported into the project for bitGen's own 3D viewer;
 * the chat's LLM can run the physics (ue_simulate). Tim: "is it possible to preview the mesh/body/physics in another docker in prompt
 * chat?" … "both". Pure orbit math (ext/ueviewdock/ueview.js), lib/ueView.js against the stand-in editor (scripts/ue-stub.js -
 * bridge 1.7.0), the plugin's new commands, the routes and the page's seams. The real run: scripts/test-ue315600-ui.js. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, ".."), rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const V = require(path.join(ROOT, "ext", "ueviewdock", "ueview.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 0.01);
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  /* ---- the orbit camera (Unreal's axes: X forward, Y right, Z up) */
  const c0 = V.cam({ target: [0, 0, 0], yaw: 0, elev: 0, dist: 500, fov: 60 });
  check("cam: yaw 0, level = 500 cm behind the target on -X, looking along +X", JSON.stringify(c0) === '{"loc":[-500,0,0],"rot":[0,0,0],"fov":60}', c0);
  const c1 = V.cam({ target: [100, 0, 50], yaw: 90, elev: 30, dist: 200 });
  check("cam: yaw 90, 30° above = behind on -Y, up by sin 30° × 200, pitched down 30°", near(c1.loc[0], 100) && near(c1.loc[1], -173.205) && near(c1.loc[2], 150) && c1.rot[1] === -30 && c1.rot[2] === 90, c1);
  const back = V.fromCamera(c1.loc, c1.rot, 200);
  check("fromCamera: the view round the point in front of a camera (the editor's viewport) - the same view back", near(back.target[0], 100) && near(back.target[1], 0) && near(back.target[2], 50) && near(back.yaw, 90) && near(back.elev, 30), back);
  const o = V.orbit({ yaw: 170, elev: 80 }, 40, 100);
  check("orbit: a drag turns round the target (yaw wraps to ±180, the height stops at 89°)", near(o.yaw, -176) && o.elev === 89, o);
  const p = V.pan({ target: [0, 0, 0], yaw: 0, elev: 0, dist: 500, fov: 90 }, 64, 0, 640);
  check("pan: dragging right moves the target left (-Y) by the picture's width at that distance / pixels", near(p.target[1], -100) && near(p.target[0], 0) && near(p.target[2], 0), p.target);
  const pu = V.pan({ target: [0, 0, 0], yaw: 0, elev: 0, dist: 500, fov: 90 }, 0, 64, 640);
  check("pan: dragging down moves the target up (+Z)", near(pu.target[2], 100), pu.target);
  check("zoom: a wheel step out = ×1.15, in = ÷1.15, kept within 5 cm … 10 km", near(V.zoom({ dist: 100 }, 1).dist, 115) && near(V.zoom({ dist: 115 }, -1).dist, 100) && V.zoom({ dist: 6 }, -9).dist === 5);
  const f = V.focus({ yaw: 45, elev: 20, fov: 60 }, { center: [10, 20, 30], radius: 100 }, 16 / 9);
  check("focus: the target = the actor's centre, the distance shows its sphere whole (the tighter of the two angles), the direction kept", JSON.stringify(f.target) === "[10,20,30]" && near(f.dist, 100 / Math.sin(Math.atan(Math.tan(Math.PI / 6) / (16 / 9))) * 1.05, 0.01) && f.yaw === 45, f);
  const rq = V.request(V.DEFAULT, true), rq0 = V.request(V.DEFAULT, false);
  check("request: 1280 × 720 through the orbit camera; play: true only while simulating", rq.w === 1280 && rq.h === 720 && rq.camera.loc.length === 3 && rq.play === true && !("play" in rq0), rq);
  check("inUnreal: a reply with llmAgent's 'In Unreal:' lines", V.inUnreal("Done.\n\nIn Unreal:\n• place: Crate1") && !V.inUnreal("In Unreal we could…"));

  /* ---- the server side against the stand-in editor */
  const UE = require(path.join(ROOT, "lib", "unreal.js")), LV = require(path.join(ROOT, "lib", "ueView.js")), LIVE = require(path.join(ROOT, "lib", "ueLive.js"));
  const UT = require(path.join(ROOT, "lib", "ueAgentTools.js")), stub = require(path.join(ROOT, "scripts", "ue-stub.js")), was = UE.settings().port;
  const S = await stub.start(39500 + Math.floor(Math.random() * 300)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ue3156-"));
  try {
    UE.saveSettings({ port: S.port });
    const s0 = await LV.simulate(undefined), s1 = await LV.simulate(true);
    check("simulate: asked (no on) = not simulating; on = simulating (the play world there)", s0.simulating === false && s1.simulating === true && s1.play_world === true, { s0, s1 });
    const fr = await LIVE.frame({ w: 320, h: 180, camera: V.cam(V.DEFAULT), play: true, client: "t3156" }, { dir: tmp });
    check("a live frame with play: true goes to the bridge with play (the stand-in counts frames of the play world)", fs.existsSync(fr.file) && S.state.playFrames === 1 && S.calls.filter((c) => c.cmd === "frame").pop().args.play === true, { fr, pf: S.state.playFrames });
    check("ueLive.cleanFrame keeps play only when it is true", LIVE.cleanFrame({ play: true }).play === true && !("play" in LIVE.cleanFrame({ play: "yes" })));
    const b = await LV.bounds({ actor: "Lamp" });
    check("bounds: an actor's centre / extent / radius", JSON.stringify(b.center) === "[0,0,300]" && near(b.radius, Math.hypot(20, 20, 20), 0.01), b);
    let eb = ""; try { await LV.bounds({}); } catch (e) { eb = e.message; }
    check("bounds without an actor: say which", /say which actor/.test(eb), eb);
    const ac = await LV.actors(""), ms = await LV.meshes("");
    check("actors + meshes (Static and Skeletal Meshes together)", ac.items.some((x) => x.label === "Floor") && ms.items.map((x) => x.name).join() === "SM_Crate,SM_Ball,SK_Robot", { ac, ms });
    const ex = await LV.exportMesh({ asset: "/Game/Props/SM_Crate" }, { dir: tmp });
    check("exportMesh: the bridge writes ue_<name> into models3d/ (.obj here - the stand-in has no glTF) -> {name, format}", ex.name === "ue_SM_Crate.obj" && ex.format === "obj" && fs.existsSync(path.join(tmp, ex.name)) && /^v -50 -50 0/m.test(fs.readFileSync(path.join(tmp, ex.name), "utf8")) && S.calls.filter((c) => c.cmd === "export_mesh").pop().args.out === path.join(tmp, "ue_SM_Crate.glb"), ex);
    let ee = ""; try { await LV.exportMesh({ asset: "../x" }, { dir: tmp }); } catch (e) { ee = e.message; }
    let ef = ""; try { await LV.exportMesh({}, { dir: tmp }); } catch (e) { ef = e.message; }
    check("exportMesh: a bad path / nothing picked refused before Unreal", /asset path like/.test(ee) && /pick a mesh asset or an actor/.test(ef), { ee, ef });
    check("clean.fileName: Unreal's names made safe", LV.clean.fileName("/Game/Props/SM Chair.SM Chair") === "ue_SM_Chair" && LV.clean.fileName("") === "ue_mesh");
    /* the chat's LLM: ue_simulate */
    const t1 = await UT.TOOLS.ue_simulate.run({ on: "false" }, {});
    check("ue_simulate (risk ue): on false stops it; its label reads back", UT.TOOLS.ue_simulate.risk === "ue" && t1.simulating === false && t1.label === "Simulate stopped", t1);
    const LA = require(path.join(ROOT, "lib", "llmAgent.js"));
    let k = 0; const script = ['<tool>{"name": "ue_simulate", "on": true}</tool>', "The crate falls - watch it in the Unreal View."];
    const out = await LA.run({}, { messages: [{ role: "user", content: "drop it" }], complete: async () => ({ ok: true, text: script[k++] }), ue: true, web: false, skills: false });
    check("the tool loop: ue_simulate with a flat 'on' key runs the physics; 'In Unreal:' says so (the page then opens the 🎮 docker)", S.state.simulating === true && /In Unreal:\n• simulate: physics running \(Simulate\)/.test(out.text) && V.inUnreal(out.text), out.text);
    const OLD = await stub.start(S.port + 401, { before17: true }); UE.saveSettings({ port: OLD.port });
    let eo = ""; try { await LV.simulate(true); } catch (e) { eo = e.message; }
    check("a 1.6.0 bridge: 'older than 1.7.0 - update it'", /older than 1\.7\.0/.test(eo), eo);
    OLD.close();
  } finally { UE.saveSettings({ port: was }); await S.close(); fs.rmSync(tmp, { recursive: true, force: true }); }

  /* ---- the plugin, the stand-in, the routes, the page */
  const PY = rd("ue", "bitGenBridge", "Content", "Python", "bitgen_bridge.py"), UP = JSON.parse(rd("ue", "bitGenBridge", "bitGenBridge.uplugin")), SB = rd("scripts", "ue-stub.js");
  check("bridge 1.7.0: simulate (editor_play_simulate / editor_request_end_play, waits for the play world), bounds (get_actor_bounds), export_mesh (GLTFExporter.export_to_gltf, else an AssetExportTask with StaticMeshExporterOBJ) - in the plugin AND the stand-in",
    /VERSION = "1\.(7|8)\.0"/.test(PY) && /^1\.(7|8)\.0$/.test(UP.VersionName) && UP.Version >= 8 && ["simulate", "bounds", "export_mesh"].every((c) => new RegExp('"' + c + '": cmd_' + c).test(PY) && new RegExp("\\b" + c + ": \\(").test(SB))
    && /les\.editor_play_simulate\(\)/.test(PY) && /les\.editor_request_end_play\(\)/.test(PY) && /get_actor_bounds\(False\)/.test(PY) && /GLTFExporter\.export_to_gltf/.test(PY) && /StaticMeshExporterOBJ/.test(PY));
  check("still / frame with play: the capture spawned in the PLAY world (GameplayStatics deferred spawn) and destroyed there; no level switch / MetaHuman / rig then",
    /play = _game_world\(\) if a\.get\("play"\) else None/.test(PY) && /_spawn_in_play\(play, unreal\.SceneCapture2D, loc, rot\) if play else/.test(PY) && /begin_deferred_actor_spawn_from_class/.test(PY) && /if play:\n\s+s\.destroy_actor\(\)/.test(PY) && /rig = None if play else a\.get\("rig"\)/.test(PY));
  const RI = rd("routes", "index.js"), RV = rd("routes", "ueView.js"), IDX = rd("static", "index.html"), EJ = JSON.parse(rd("ext", "ueviewdock", "ext.json")), DH = rd("ext", "ueviewdock", "dock.html");
  check("routes/ueView.js mounted after the Code docker's: GET / POST simulate, bounds, actors, meshes, mesh (server.js untouched)",
    /require\("\.\/ueView"\)\.mount\(app\)/.test(RI) && RI.indexOf('require("./ueView")') > RI.indexOf('require("./codeDock")') && ["get(\"/api/ueview/simulate\"", "post(\"/api/ueview/simulate\"", "post(\"/api/ueview/bounds\"", "get(\"/api/ueview/actors\"", "get(\"/api/ueview/meshes\"", "post(\"/api/ueview/mesh\""].every((x) => RV.includes(x)) && !/ueview/i.test(rd("misc", "server.js")));
  check("the docker: ext/ueviewdock (order 76, its marker after the Code docker's); 📺 Live / 🧊 Mesh tabs, ▶ Live, actors + 🎯, 📷 Editor view, ▶ Simulate; chatApplyReply hands each reply to H3UeView.take",
    EJ.order === 76 && JSON.stringify(EJ.scripts) === '["ueview.js"]' && IDX.indexOf("<!-- ext:dock ueviewdock -->") > IDX.indexOf("<!-- ext:dock codedock -->") && ["uvTabLive", "uvTabMesh", "uvStart", "uvActor", "uvFocus", "uvFromEd", "uvSim", "uvMeshSel", "uvMeshShow", "uvMeshActor", "uvLive", "uvMesh"].every((id) => DH.includes('id="' + id + '"'))
    && /H3UeView\.take\(j\.reply\)/.test(IDX));
  check("ue_simulate in the LLM's notes; parseCall lifts a flat 'on'", /ue_simulate to run the physics/.test(UT.note()) && /"limit", "on"(, "[a-z_]+")*\]\) if/.test(rd("lib", "llmAgent.js")));
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
