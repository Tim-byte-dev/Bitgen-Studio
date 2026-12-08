#!/usr/bin/env node
/* bitGen Studio 3.154.0 units: 💻 THE CODE DOCKER + 🎮 THE CHAT'S LLM IN UNREAL ENGINE 5.8.
 * Tim: "add a collapsible docker to prompt chat for code. i would like the llm to be able to write apps, and show blueprints for
 * unreal engine. i would like to be able to add models, blueprints, physics, soft body physics using the llm to ue5.8" (picked: the
 * bitGen Bridge + Python run after a yes; live app preview + save; graphs drawn + Unreal's paste text).
 * lib/ueAgentTools.js (checks; the tools against scripts/ue-stub.js through lib/llmAgent.js's loop with a scripted LLM), the
 * policy (🎮 off / web words in the turn / ue_python asked), lib/codeNote.js, ext/codedock (filesOf, previewDoc, cdblueprint parse /
 * svg / t3d), the bridge plugin 1.6.0 + the stub, the routes and the page's seams. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  const UT = require(path.join(ROOT, "lib", "ueAgentTools.js")), C = UT.clean;
  /* ---- the checks */
  let e1 = ""; try { C.place({ asset: "../etc/passwd" }); } catch (e) { e1 = e.message; }
  const pl = C.place({ asset: "/Game/Props/SM_Crate", label: "Crate1", loc: "[0, 100, 50]", simulate: "true", mass: 12 });
  check("place: an asset path is needed (no ..); loc as text JSON; physics only what was given (simulate, mass)", /asset path/.test(e1) && JSON.stringify(pl.loc) === "[0,100,50]" && JSON.stringify(pl.physics) === '{"simulate":true,"mass":12}' && JSON.stringify(pl.scale) === "[1,1,1]", { e1, pl });
  const bp = C.blueprint({ name: "BP Door!", parent: "Actor", components: '[{"type": "StaticMeshComponent", "name": "Frame", "mesh": "/Game/Props/SM_Crate", "simulate": true}, {"type": "PointLight", "parent": "Frame"}]', variables: [{ name: "Open", type: "bool" }, { name: "Speed", type: "weird" }], spawn_at: [0, 0, 0] });
  let e2 = ""; try { C.blueprint({ name: "BP_X", components: [{ type: "Teapot" }] }); } catch (e) { e2 = e.message; }
  check("blueprint: the name made an identifier, components typed (StaticMeshComponent -> StaticMesh), named, physics kept, variables typed (unknown -> float), spawn; an unknown component type = an error",
    bp.name === "BP_Door_" && bp.folder === "/Game/bitGen/Blueprints" && bp.components[0].type === "StaticMesh" && bp.components[0].physics.simulate === true && bp.components[1].name === "PointLight2" && bp.components[1].parent === "Frame"
    && bp.variables[1].type === "float" && JSON.stringify(bp.spawn) === '{"loc":[0,0,0],"rot":[0,0,0]}' && /a type of/.test(e2), { bp, e2 });
  const cn = C.constraint({ a: "Door", b: "Frame", kind: "hinge", limit: 300 }); let e3 = ""; try { C.constraint({ a: "", kind: "hinge" }); } catch (e) { e3 = e.message; }
  check("constraint: hinge, the limit clamped to 180, axis z by default; no first actor = an error", cn.kind === "hinge" && cn.limit === 180 && cn.axis === "z" && /first actor/.test(e3), { cn, e3 });
  let e4 = ""; try { C.python({ code: "  " }); } catch (e) { e4 = e.message; } let e5 = ""; try { C.physicsTool({ actor: "X" }); } catch (e) { e5 = e.message; }
  check("python: empty = an error; physics with nothing to set = an error", /give the Unreal Python/.test(e4) && /say what to set/.test(e5), { e4, e5 });
  check("the tools' risks: ue_status / ue_assets / ue_actors read; ue_place / blueprint / physics / constraint / soft_body change; ue_python exec (asked)",
    ["ue_status", "ue_assets", "ue_actors"].every((n) => UT.TOOLS[n].risk === "ue_read") && ["ue_place", "ue_blueprint", "ue_physics", "ue_constraint", "ue_soft_body"].every((n) => UT.TOOLS[n].risk === "ue") && UT.TOOLS.ue_python.risk === "ue_exec");
  /* ---- the policy (lib/llmAgent refuse) */
  const LA = require(path.join(ROOT, "lib", "llmAgent.js"));
  check("refuse: 🎮 off -> every ue_ tool refused; on -> read + change allowed; web words in the turn -> changes + Python refused (reading the editor still allowed); Python needs someone to ask",
    /Unreal is off/.test(LA.refuse(UT.TOOLS.ue_assets, { ue: false })) && LA.refuse(UT.TOOLS.ue_assets, { ue: true }) === null && LA.refuse(UT.TOOLS.ue_place, { ue: true }) === null
    && /web content/.test(LA.refuse(UT.TOOLS.ue_place, { ue: true, tainted: true })) && LA.refuse(UT.TOOLS.ue_assets, { ue: true, tainted: true }) === null && /web content/.test(LA.refuse(UT.TOOLS.ue_python, { ue: true, tainted: true, ask: () => 0 }))
    && /nobody to ask/.test(LA.refuse(UT.TOOLS.ue_python, { ue: true })) && LA.refuse(UT.TOOLS.ue_python, { ue: true, ask: () => 0 }) === null);
  const sn = LA.systemNote(UT.TOOLS, {});
  check("the model's note: it can work in Unreal; the ue_ tool lines; centimetres / Z up; look before you change; Python only when no tool can; the graph as a ```blueprint block",
    /work in the user's Unreal Engine 5\.8 editor/.test(sn) && /<tool>\{"name": "ue_place"/.test(sn) && /centimetres, Z is up/.test(sn) && /never invent a path/.test(sn) && /ue_python only for what they cannot do/.test(sn) && /```blueprint block/.test(sn), sn.slice(0, 300));
  /* ---- the tools against the stand-in editor, through the tool loop */
  const UE = require(path.join(ROOT, "lib", "unreal.js")), stub = require(path.join(ROOT, "scripts", "ue-stub.js")), was = UE.settings().port;
  const S = await stub.start(39100 + Math.floor(Math.random() * 300));
  try {
    UE.saveSettings({ port: S.port });
    const script = [
      '<tool>{"name": "ue_assets", "kind": "meshes", "query": "crate"}</tool>',
      '<tool>{"name": "ue_place", "arguments": {"asset": "/Game/Props/SM_Crate", "label": "Crate1", "loc": [0, 0, 200], "simulate": true, "mass": 5}}</tool>',
      '<tool>{"name": "ue_blueprint", "arguments": {"name": "BP_Swing", "parent": "Actor", "components": [{"type": "StaticMesh", "name": "Seat", "mesh": "/Game/Props/SM_Crate"}], "variables": [{"name": "Speed", "type": "float"}], "spawn_at": [300, 0, 100]}}</tool>',
      '<tool>{"name": "ue_constraint", "arguments": {"a": "BP_Swing", "kind": "hinge", "axis": "y", "limit": 60}}</tool>',
      '<tool>{"name": "ue_physics", "arguments": {"actor": "Crate1", "restitution": 0.8}}</tool>',
      '<tool>{"name": "ue_python", "code": "import unreal\\nprint(\'hello from the chat\')\\nresult = 1"}</tool>',
      '<tool>{"name": "ue_python", "code": "raise RuntimeError(\'no\')"}</tool>',
      "Done: a crate that falls and bounces, and a swing on a hinge.",
    ];
    let k = 0; const seenMsgs = [], asked = [];
    const complete = async (o) => { seenMsgs.push(o.messages[o.messages.length - 1].content); return { ok: true, text: script[k++] }; };
    const ask = async (d) => { asked.push(d); return asked.length === 1 ? { ok: true } : { ok: false, why: "the user said no" }; };
    const out = await LA.run({}, { messages: [{ role: "user", content: "make a crate fall and a swing" }], complete, ue: true, web: false, ask, skills: false });
    const st = S.state || {}, calls = S.calls.map((c) => c.cmd);
    check("the loop: ue_assets -> ue_place (physics with it) -> ue_blueprint (+ spawned) -> ue_constraint -> ue_physics -> ue_python asked (yes, ran) -> ue_python asked again (no - not run) -> the answer",
      out.ok && calls.join() === "assets,spawn,make_blueprint,add_constraint,set_physics,exec_python" && asked.length === 2 && asked[0].kind === "ue_python" && /hello from the chat/.test(asked[0].code), { calls, asked: asked.length, text: out.text });
    check("what the model read back: the asset list (SM_Crate), the Python's output + result; a no = 'not run - the user said no'",
      /SM_Crate/.test(seenMsgs[1]) && /OUTPUT:\nhello from the chat/.test(seenMsgs[6]) && /result = 'ok'/.test(seenMsgs[6]) && /not run - the user said no/.test(seenMsgs[7]), seenMsgs.slice(1).map((m) => String(m).slice(0, 160)));
    check("the answer lists what was done in Unreal (place, blueprint, constraint, physics, the Python)", /In Unreal:\n• place: Crate1\n• blueprint: BP_Swing/.test(out.text) && /• constraint: Joint_BP_Swing_World/.test(out.text) && /• physics: Crate1/.test(out.text) && /• ran Unreal Python \(3 lines\)/.test(out.text), out.text);
    check("the steps the page shows: ue_python shows its line count, not its code", out.steps.find((s) => s.tool === "ue_python").args.lines === 3 && !JSON.stringify(out.steps).includes("hello from the chat"), out.steps);
    // straight calls: soft body without Chaos Flesh, an old bridge
    let e6 = ""; try { await UT.TOOLS.ue_soft_body.run({ label: "Jelly" }, {}); } catch (e) { e6 = e.message; }
    check("ue_soft_body: the editor's answer when Chaos Flesh is off says how to turn it on", /Chaos Flesh plugin/.test(e6), e6);
    const r1 = await UT.runPython("print('x')");
    check("runPython (the docker's ▶ Run in Unreal): the output back", r1.output === "x\n", r1);
    const OLD = await stub.start(S.port + 401, { legacy: true }); UE.saveSettings({ port: OLD.port });
    let e7 = ""; try { await UT.TOOLS.ue_assets.run({}, {}); } catch (e) { e7 = e.message; }
    check("an older bridge (no 1.6.0 commands): 'update the bitGen Bridge plugin'", /older than 1\.6\.0/.test(e7), e7);
    OLD.close();
  } finally { UE.saveSettings({ port: was }); S.close(); }
  /* ---- the code note */
  const CN = require(path.join(ROOT, "lib", "codeNote.js"));
  check("codeNote: files as fenced blocks with a name, a web app = index.html (+ style.css / app.js); with Unreal also ```python unreal and the ```blueprint JSON + an example",
    /```html index\.html/.test(CN.note()) && !/```blueprint/.test(CN.note()) && /```python unreal/.test(CN.note({ ue: true })) && /```blueprint\n\{"name": "BP_Lamp"/.test(CN.note({ ue: true })));
  /* ---- the docker's pure parts */
  const CD = require(path.join(ROOT, "ext", "codedock", "codedock.js")), BP = require(path.join(ROOT, "ext", "codedock", "cdblueprint.js"));
  const reply = "Here is a counter.\n```html index.html\n<!doctype html><link rel=\"stylesheet\" href=\"style.css\"><button id=b>0</button><script src=\"app.js\"></script>\n```\n```css\nbutton{color:red}\n```\n```js app.js\nlet n=0;b.onclick=()=>b.textContent=++n;\n```\n```image\na cat\n```\n```python unreal\nimport unreal\nprint(1)\n```\n```python\nprint(2)\n```\n```blueprint\n" + CN.BLUEPRINT_EXAMPLE + "\n```";
  const fl = CD.filesOf(reply);
  check("filesOf: each block a file - names from the fence or by language (style.css, script.py), ```image skipped, ```python unreal = kind unreal, ```blueprint = kind blueprint named by its graph",
    JSON.stringify(fl.map((f) => [f.name, f.kind])) === '[["index.html","file"],["style.css","file"],["app.js","file"],["unreal_script.py","unreal"],["script.py","file"],["BP_Lamp.blueprint.json","blueprint"]]', fl.map((f) => [f.name, f.kind]));
  const pd = CD.previewDoc(fl);
  check("previewDoc: index.html with style.css / app.js PUT IN (no requests from the sandboxed frame)", /<style>\nbutton\{color:red\}/.test(pd) && /<script>\nlet n=0/.test(pd) && !/href="style\.css"/.test(pd) && !/src="app\.js"/.test(pd), pd);
  const g = BP.parse('{"name": "BP_Door", "nodes": [{"id": "ov", "type": "event", "title": "On Overlap", "event": "ReceiveActorBeginOverlap"}, {"id": "br", "type": "branch", "inputs": [{"name": "Condition", "type": "bool"}]}, {"id": "get", "type": "variable_get", "variable": "IsLocked", "outputs": [{"name": "IsLocked", "type": "bool"}]}, {"id": "open", "type": "call", "function": "OpenDoor"},], "links": [["ov.then", "br.execute"], ["get.IsLocked", "br.Condition"], ["br.else", "open.execute"], ["x.y", "open.execute"]]}');
  const G = g.graph, xs = Object.fromEntries(G.nodes.map((n) => [n.id, n.x]));
  check("blueprint parse: loose JSON (a trailing comma) read; the pins Unreal always has added (branch exec / then / else, the call's exec); a link to a missing node reported; laid out by the flow (event, branch, call left to right; the getter before the branch)",
    G && G.nodes.length === 4 && G.links.length === 3 && g.errors.length === 1 && /x\.y/.test(g.errors[0]) && JSON.stringify(G.nodes[1].outputs.map((p) => p.name)) === '["then","else"]'
    && xs.ov < xs.br && xs.br < xs.open && xs.get < xs.br, { errors: g.errors, xs });
  const sv = BP.svg(G), td = BP.t3d(G);
  check("svg: 4 nodes, 3 wires (exec white, bool red)", (sv.match(/class="bpnode"/g) || []).length === 4 && (sv.match(/class="bpwire"/g) || []).length === 3 && /stroke="#ffffff"/.test(sv) && /stroke="#950000"/.test(sv));
  check("t3d: K2Node_Event (ReceiveActorBeginOverlap on Actor), K2Node_IfThenElse, K2Node_VariableGet (IsLocked), K2Node_CallFunction on the Blueprint itself (bSelfContext); the links on both ends (LinkedTo with the other node's pin id)",
    /Class=\/Script\/BlueprintGraph\.K2Node_Event Name="K2Node_Event_0"/.test(td) && /MemberName="ReceiveActorBeginOverlap"/.test(td) && /K2Node_IfThenElse_0/.test(td) && /VariableReference=\(MemberName="IsLocked",bSelfContext=True\)/.test(td)
    && /FunctionReference=\(MemberName="OpenDoor",bSelfContext=True\)/.test(td) && (td.match(/LinkedTo=\(/g) || []).length === 6 && (td.match(/Begin Object/g) || []).length === 4, td.slice(0, 600));
  const ids = [...td.matchAll(/PinId=([0-9A-F]{32})/g)].map((m) => m[1]), linkedIds = [...td.matchAll(/LinkedTo=\(K2Node_\w+ ([0-9A-F]{32}),/g)].map((m) => m[1]);
  check("t3d: every LinkedTo names a pin id that is in the text (the paste can join them)", linkedIds.length === 6 && linkedIds.every((x) => ids.includes(x)), { ids: ids.length, linkedIds });
  /* ---- the plugin, the stub, the routes, the page */
  const PY = rd("ue", "bitGenBridge", "Content", "Python", "bitgen_bridge.py"), UP = JSON.parse(rd("ue", "bitGenBridge", "bitGenBridge.uplugin")), SB = rd("scripts", "ue-stub.js");
  const cmds = ["assets", "actors", "spawn", "make_blueprint", "set_physics", "add_constraint", "soft_body", "exec_python"];
  check("bridge 1.6.0: the eight commands in the plugin AND the stand-in; Blueprints through the Subobject Data Subsystem + BlueprintEditorLibrary; physics on the body instance + a physical material; constraints by Swing1 / Swing2 / Twist; Chaos Flesh looked for; Python run in an editor transaction with its print captured",
    /VERSION = "1\.[6-9]\.0"/.test(PY) && /^1\.[6-9]\.0$/.test(UP.VersionName) && cmds.every((c) => new RegExp('"' + c + '": cmd_' + c).test(PY) && new RegExp("\\b" + c + ": \\(").test(SB))
    && /SubobjectDataSubsystem/.test(PY) && /BlueprintEditorLibrary\.compile_blueprint/.test(PY) && /"simulate_physics"/.test(PY) && /PhysicalMaterialFactoryNew/.test(PY) && /set_angular_swing1_limit/.test(PY)
    && /ChaosDeformableSolidActor/.test(PY) && /contextlib\.redirect_stdout\(buf\)/.test(PY) && /ScopedEditorTransaction\("bitGen: Python from the chat"\)/.test(PY));
  const RI = rd("routes", "index.js"), RC = rd("routes", "codeDock.js"), IDX = rd("static", "index.html"), PD = rd("ext", "promptdock", "dock.html"), PJ = JSON.parse(rd("ext", "promptdock", "ext.json")), CJ = JSON.parse(rd("ext", "codedock", "ext.json"));
  check("routes: /api/chat takes context.code / context.ue (the note, longer answers, the tool loop with ue); /api/codedock/save writes into the 🧰 folder (planWrite / applyWrite, backups); /api/codedock/ue-python",
    /const ueOn = !arena && !!\(b\.context && \(b\.context\.ue === true/.test(RI) && /require\("\.\.\/lib\/codeNote"\)\.note\(\{ ue: ueOn \}\)/.test(RI) && /ue: ueOn,/.test(RI) && /require\("\.\/codeDock"\)\.mount\(app\)/.test(RI)
    && /app\.post\("\/api\/codedock\/save"/.test(RC) && /A\(\)\.planWrite\(s\.folder/.test(RC) && /A\(\)\.applyWrite\(plan, backups\)/.test(RC) && /app\.post\("\/api\/codedock\/ue-python"/.test(RC));
  check("the page: the codedock marker after the chat, chatPost's code / ue flags, chatApplyReply hands the reply to the docker; the prompt docker's 💻 / 🎮 (ptue.js); the docker's scripts",
    /<!-- ext:dock chatdock -->\n\s*<!-- ext:dock codedock -->/.test(IDX) && /chatCtx\.code = true/.test(IDX) && /chatCtx\.ue = true/.test(IDX) && /H3CodeDock\.take\(j\.reply\)/.test(IDX)
    && /id="ptCode"/.test(PD) && /id="ptUe"/.test(PD) && PJ.scripts.includes("ptue.js") && JSON.stringify(CJ.scripts.slice(0, 2)) === '["cdblueprint.js","codedock.js"]');
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
