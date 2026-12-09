#!/usr/bin/env node
/* bitGen Studio 3.265.0 in a REAL browser: ✨ the quick prompt (static/quickchat.js) - Ctrl+Space opens / closes it (a floating docker
 * with its ✕), it follows the docker clicked into (image editor -> Image / LLM, timeline -> Video, Sketcher -> 3D), the right ▾ is the
 * prompt docker's own list (picking it picks it there), Enter chats (JSON lines -> the reply), Shift+Enter = a new line, its own history
 * per docker, ✨ Generate -> the prompt docker's generateFrom, the finished render routed: timeline = H3Multi.dropAt at the playhead,
 * Sketcher 3D = H3PicScene.open(picked), Sketcher Image = PPCanvas.add; ✨ Generate this = the reply's fence. Screenshot /tmp/quickprompt3265.png */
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
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const chats = [], hist = { imageedit: [{ role: "user", text: "earlier question", t: 1 }, { role: "assistant", text: "earlier answer", t: 2 }] };
  await p.route(/\/api\/quick\/history/, (r) => { const ctx = new URL(r.request().url()).searchParams.get("ctx"); r.fulfill({ json: { ctx, messages: hist[ctx] || [] } }); });
  await p.route("**/api/quick/chat", (r) => {
    const q = JSON.parse(r.request().postData()); chats.push(q);
    const reply = "Here is one:\n```image\na red fox in deep snow, soft morning light\n```";
    r.fulfill({ status: 200, headers: { "Content-Type": "application/x-ndjson" }, body: ["Here is one:\n", "```image\na red fox ", "in deep snow, soft morning light\n```"].map((c) => JSON.stringify({ t: "tok", c })).join("\n") + "\n" + JSON.stringify({ t: "done", text: reply }) + "\n" });
  });
  await p.route(/\/api\/jobs\/qp-/, (r) => { const id = r.request().url().split("/").pop(); r.fulfill({ json: { id, status: "done", outputs: id === "qp-vid" ? ["shot_0001.mp4"] : ["pic_0001.png"] } }); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && document.getElementById("tQp"), null, { timeout: 60000 });
    await ev(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("h3.qp.")) localStorage.removeItem(k); });
    await p.waitForTimeout(600);
    const shown = () => ev(() => H3QuickPrompt.isOpen());
    check("closed at the start; ✨ Quick on the status bar", !(await shown()) && !!(await ev(() => document.getElementById("tQp"))));
    // the image editor is the docker clicked into last
    await ev(() => document.getElementById("imageeditdock").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    await p.keyboard.press("Control+Shift+Space"); await p.waitForTimeout(700);
    const o1 = await ev(() => ({ open: H3QuickPrompt.isOpen(), focus: document.activeElement && document.activeElement.id, ctx: H3QuickPrompt.state().ctx, ctxText: document.getElementById("qpCtx").selectedOptions[0].textContent, types: [...document.getElementById("qpType").options].map((o) => o.value), x: !!document.querySelector("#sf-quickprompt .sfx"), log: document.getElementById("qpLog").textContent }));
    check("Ctrl+Shift+Space: it opens for the image editor (Auto - 🖼 Image editor), the box focused, ✏ Edit … Image / LLM (3.285.0), the image editor's own history; a ✕ on its title bar",
      o1.open && o1.focus === "qpText" && o1.ctx === "imageedit" && /Auto - 🖼 Image editor/.test(o1.ctxText) && o1.types.join() === "edit,refine,background,image,llm" && o1.x && /earlier answer/.test(o1.log), o1);
    await ev(() => { const t = document.getElementById("qpType"); t.value = "image"; t.dispatchEvent(new Event("change")); });   // 3.285.0: ✏ Edit is the image editor's first kind now - these legs are about 🖼 Image
    const st = await ev(() => { const src = document.getElementById("styleSel"), dst = document.getElementById("qpStyle2"); return { src: [...src.options].map((o) => o.value), dst: [...dst.options].map((o) => o.value), v: dst.value === src.value }; });
    check("the right ▾ = the prompt docker's image styles (the same list, the same pick)", st.dst.join("|") === st.src.join("|") && st.v, st);
    if (st.src.length > 1) {
      const want = st.src[st.src.length - 1];
      await ev((w) => { const d = document.getElementById("qpStyle2"); d.value = w; d.dispatchEvent(new Event("change")); }, want);
      check("…picking a style here picks it in the prompt docker", (await ev(() => document.getElementById("styleSel").value)) === want);
    }
    // Enter chats, Shift+Enter = a new line
    await p.focus("#qpText"); await p.keyboard.type("line one"); await p.keyboard.press("Shift+Enter"); await p.keyboard.type("line two");
    const nl = await ev(() => document.getElementById("qpText").value);
    await p.keyboard.press("Enter"); await p.waitForTimeout(900);
    const c1 = await ev(() => ({ bubbles: [...document.querySelectorAll("#qpLog .qpm")].map((x) => x.className.split(" ")[1] + ":" + x.querySelector(".qptx").textContent), box: document.getElementById("qpText").value, llm: document.getElementById("llmSel") ? document.getElementById("llmSel").value : "" }));
    check("Shift+Enter = a new line; Enter chats: ctx imageedit, the prompt docker's LLM, the box emptied, the streamed reply in its bubble",
      nl === "line one\nline two" && chats[0] && chats[0].ctx === "imageedit" && chats[0].text === "line one\nline two" && chats[0].llm_file === c1.llm && c1.box === "" && /assistant:Here is one:\n```image\na red fox in deep snow/.test(c1.bubbles[c1.bubbles.length - 1]), { nl, chats, c1 });
    // ✨ Generate this (the reply's fence) -> generateFrom; the image editor keeps its own landing
    await ev(() => { window.__gen = []; window.__realGen = window.generateFrom; window.generateFrom = async (gm, text) => { window.__gen.push({ gm, text }); }; });
    await ev(() => [...document.querySelectorAll('#qpLog [data-qp="gen"]')].pop().click()); await p.waitForTimeout(300);
    const g1 = await ev(() => ({ gen: window.__gen, msg: document.getElementById("qpMsg").textContent }));
    check("✨ Generate this: the reply's ```image fence -> the prompt docker's generateFrom('image', …); it says where it goes", g1.gen[0] && g1.gen[0].gm === "image" && g1.gen[0].text === "a red fox in deep snow, soft morning light" && /image editor as a new layer/.test(g1.msg), g1);
    // the timeline: Video, the render lands at the playhead
    await ev(() => document.getElementById("tlCanvasWrap").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); await p.waitForTimeout(400);
    await ev(() => { H3QuickPrompt.toggle(false); H3QuickPrompt.toggle(true); }); await p.waitForTimeout(400);   // 3.277.0: locked to its docker while open - Auto follows when it is (re)opened
    const t1 = await ev(() => ({ ctx: H3QuickPrompt.state().ctx, types: [...document.getElementById("qpType").options].map((o) => o.value), style: [...document.getElementById("qpStyle2").options].map((o) => o.value).join("|") === [...document.getElementById("videoStyleSel").options].map((o) => o.value).join("|"), btn: document.getElementById("qpGo").textContent }));
    check("opened again after clicking into the timeline: it follows (Video, Image, LLM), the right ▾ = the video styles", t1.ctx === "timeline" && t1.types.join() === "video,image,llm" && t1.style && t1.btn === "✨ Generate", t1);
    await ev(() => { window.__drops = []; window.__realDrop = H3Multi.dropAt; H3Multi.dropAt = async (sec, list) => { window.__drops.push({ sec, list }); return list.length; }; try { playhead = 4.5; } catch (e) { /* none */ } });
    await ev(() => { document.getElementById("qpText").value = "a drone shot over cliffs"; document.getElementById("qpGo").click(); }); await p.waitForTimeout(300);
    await ev(() => document.dispatchEvent(new CustomEvent("h3:generated", { detail: { mode: "video", text: "a drone shot over cliffs", job: "qp-vid", status: "done" } }))); await p.waitForTimeout(9500);
    const t2 = await ev(() => ({ gen: window.__gen.slice(-1)[0], drops: window.__drops, msg: document.getElementById("qpMsg").textContent }));
    check("✨ Generate in the timeline: generateFrom('video', the box); the finished render -> a clip at the playhead (H3Multi.dropAt 4.5 s, the output video)",
      t2.gen.gm === "video" && t2.gen.text === "a drone shot over cliffs" && t2.drops[0] && Math.abs(t2.drops[0].sec - 4.5) < 1e-6 && t2.drops[0].list[0].name === "shot_0001.mp4" && t2.drops[0].list[0].kind === "video" && /🎞 1 clip on the timeline at 4\.50 s/.test(t2.msg), t2);
    // the Sketcher: 3D -> 🧱 Picture → 3D scene picked; Image -> a canvas
    await ev(() => document.getElementById("pushpulldock").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); await p.waitForTimeout(400);
    await ev(() => { H3QuickPrompt.toggle(false); H3QuickPrompt.toggle(true); }); await p.waitForTimeout(400);   // 3.277.0: locked to its docker while open - Auto follows when it is (re)opened
    await ev(() => { window.__scene = []; window.__canv = []; window.H3PicScene = window.H3PicScene || {}; window.__realScene = H3PicScene.open; H3PicScene.open = (pk) => window.__scene.push(pk); window.PPCanvas = window.PPCanvas || {}; window.__realCanv = PPCanvas.add; PPCanvas.add = async (src, kind, o) => { window.__canv.push({ src, kind, o }); return 7; }; });
    const s0 = await ev(() => ({ types: [...document.getElementById("qpType").options].map((o) => o.value), btn: document.getElementById("qpGo").textContent }));
    await ev(() => { document.getElementById("qpText").value = "a wooden chair"; document.getElementById("qpGo").click(); }); await p.waitForTimeout(300);
    await ev(() => document.dispatchEvent(new CustomEvent("h3:generated", { detail: { mode: "image", text: "a wooden chair", job: "qp-pic", status: "done" } }))); await p.waitForTimeout(800);
    await ev(() => { const t = document.getElementById("qpType"); t.value = "image"; t.dispatchEvent(new Event("change")); document.getElementById("qpText").value = "a lamp"; document.getElementById("qpGo").click(); }); await p.waitForTimeout(300);
    await ev(() => document.dispatchEvent(new CustomEvent("h3:generated", { detail: { mode: "image", text: "a lamp", job: "qp-pic", status: "done" } }))); await p.waitForTimeout(800);
    const s1 = await ev(() => ({ scene: window.__scene, canv: window.__canv, msg: document.getElementById("qpMsg").textContent }));
    check("the Sketcher: 🧊 3D / Image / LLM (🧊 Generate); 3D = the picture picked in 🧱 Picture → 3D scene; Image = a canvas on Front",
      s0.types.join() === "3d,image,llm" && s0.btn === "🧊 Generate" && s1.scene[0] && s1.scene[0].name === "pic_0001.png" && s1.scene[0].where === "output" && s1.canv[0] && s1.canv[0].src === "/outputs/pic_0001.png" && s1.canv[0].kind === "front" && /canvas in the Sketcher/.test(s1.msg), s1);
    check("…a render the quick prompt did not start is left alone", await ev(async () => (await H3QuickPrompt.routed({ mode: "image", text: "something else", job: "qp-pic", status: "done" })) === 0));
    // picked by hand: no longer follows
    await ev(() => { const c = document.getElementById("qpCtx"); c.value = "audio"; c.dispatchEvent(new Event("change")); });
    await ev(() => document.getElementById("imageeditdock").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); await p.waitForTimeout(300);
    check("the docker picked by hand (🎶 Audio): Music / LLM, and clicking elsewhere does not move it", (await ev(() => H3QuickPrompt.state().ctx)) === "audio" && (await ev(() => [...document.getElementById("qpType").options].map((o) => o.value).join())) === "music,llm");
    await p.screenshot({ path: "/tmp/quickprompt3265.png" });
    // 3.265.1: plain Ctrl+Space does nothing now; in the image editor's 🎨 focus (Artist) mode it opens ON TOP of the editor
    await p.keyboard.press("Control+Shift+Space"); await p.waitForTimeout(400);
    await p.keyboard.press("Control+Space"); await p.waitForTimeout(300);
    const plain = await shown();
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.waitForFunction(() => window.imageEditorInstance && imageEditorInstance.E && imageEditorInstance.E.focus, null, { timeout: 30000 });
    await ev(() => imageEditorInstance.E.focus.set(true)); await p.waitForTimeout(700);
    await p.keyboard.press("Control+Shift+Space"); await p.waitForTimeout(700);
    const fo = await ev(() => { const w = document.getElementById("sf-quickprompt"), r = w.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + 40); return { focus: document.body.classList.contains("ie-focus"), open: H3QuickPrompt.isOpen(), top: !!(at && w.contains(at)), at: at ? String(at.id || at.className).slice(0, 30) : null }; });
    check("plain Ctrl+Space does nothing; in the image editor's focus mode Ctrl+Shift+Space opens it ON TOP of the editor", !plain && fo.focus && fo.open && fo.top, { plain, fo });
    await p.keyboard.press("Control+Shift+Space"); await p.waitForTimeout(300);
    await ev(() => imageEditorInstance.E.focus.set(false)); await p.waitForTimeout(300);
    check("Ctrl+Shift+Space again closes it", !(await shown()));
    await p.keyboard.press("Control+Shift+Space"); await p.waitForTimeout(400);
    const before = await shown();
    await ev(() => document.querySelector("#sf-quickprompt .sfx").click()); await p.waitForTimeout(400);
    check("✕ on its title bar closes it", before && !(await shown()));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await ev(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("h3.qp.")) localStorage.removeItem(k); }).catch(() => {}); await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
