#!/usr/bin/env node
/* bitGen Studio — 3.55.0: ✨ THE EDITOR ASSISTANT + ✏ VISUAL MARKUP (IMAGE-EDITOR-GAP Round 2 item 9 - Round 2 done):
 * lib/editorAssist.js (the plan, made safe against the page's lists - a stand-in LLM), routes/imageEditAi.js POST
 * /api/imageedit/assist, ext/imageeditdock/pcassist.js. Tim (verbatim): "can u finish round 2" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const A = require(path.join(ROOT, "lib", "editorAssist.js")), PA = require(path.join(X, "pcassist.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const LISTS = {
  commands: [{ id: "image.fliph", label: "Flip Canvas Horizontal" }, { id: "layer.dup", label: "Duplicate Layer" }],
  filters: [{ id: "gaussian", name: "Gaussian Blur", params: [{ id: "radius", type: "range", min: 0, max: 250 }] },
            { id: "light", name: "Light", params: [{ id: "exposure", type: "range", min: -5, max: 5 }, { id: "contrast", type: "range", min: -100, max: 100 }] },
            { id: "photofilter", name: "Photo Filter", params: [{ id: "color", type: "color" }, { id: "preserve", type: "check" }, { id: "filter", type: "select", options: ["Warming (85)", "Cooling (80)"] }] }],
  adjust: ["light", "photofilter"],
};

(async () => {
  /* ---- cleanPlan: only what the page listed, settings fitted to their ranges */
  const c = A.cleanPlan({ reply: "Warmer and brighter.", steps: [
    { filter: "light", params: { exposure: 9, contrast: "20", nope: 3 } },
    { filter: "unsharp-made-up", params: {} },
    { adjust_layer: "photofilter", params: { color: "#ffaa00", preserve: "true", filter: "warming (85)" } },
    { adjust_layer: "curves-not-listed" },
    { select: "subject" }, { select: "words", words: "the red car" }, { select: "words" }, { select: "everything-else" },
    { ai: "remove", where: "markup" }, { ai: "edit", prompt: "", where: "all" }, { ai: "refine", prompt: "sharper", strength: 300 },
    { cmd: "image.fliph" }, { cmd: "file.delete-everything" }] }, LISTS);
  check("cleanPlan: a filter's settings fitted (exposure 9 → 5, '20' → 20, unknown settings dropped); unknown filters / layers / commands dropped",
    JSON.stringify(c.steps[0]) === '{"filter":"light","params":{"exposure":5,"contrast":20}}' && !c.steps.some((s) => s.filter === "unsharp-made-up" || s.adjust_layer === "curves-not-listed" || s.cmd === "file.delete-everything"), c.steps);
  check("cleanPlan: an adjustment layer's colour / check / select (case-insensitive) settings", JSON.stringify(c.steps[1]) === '{"adjust_layer":"photofilter","params":{"color":"#ffaa00","preserve":true,"filter":"Warming (85)"}}', c.steps[1]);
  check("cleanPlan: selections - subject, by words (empty words dropped), unknown dropped", c.steps[2].select === "subject" && c.steps[3].select === "words" && c.steps[3].words === "the red car" && c.steps.filter((s) => s.select).length === 2);
  check("cleanPlan: ✨ runs - remove at the markup; an edit with no prompt dropped; refine strength kept in 10..90", c.steps[4].ai === "remove" && c.steps[4].where === "markup" && !c.steps.some((s) => s.ai === "edit") && c.steps[5].ai === "refine" && c.steps[5].strength === 90);
  check("cleanPlan: at most 8 steps, the reply kept", c.steps.length <= A.MAX_STEPS && c.reply === "Warmer and brighter." && c.steps.length === 7, c.steps.length);
  const many = A.cleanPlan({ steps: Array.from({ length: 20 }, () => ({ cmd: "layer.dup" })) }, LISTS);
  check("cleanPlan: 20 steps asked → 8 kept", many.steps.length === 8);
  check("fitParam: a bad number / colour / option is left out", A.fitParam({ type: "range", min: 0, max: 1 }, "x") === undefined && A.fitParam({ type: "color" }, "red") === undefined && A.fitParam({ type: "select", options: ["a"] }, "b") === undefined);
  const lt = A.listsText(LISTS);
  check("listsText: each filter with its settings' ranges / options, the layer kinds, the commands - one line each", /gaussian = Gaussian Blur \(radius 0\.\.250\)/.test(lt) && /photofilter = Photo Filter \(color #rrggbb, preserve true\|false, filter Warming \(85\)\|Cooling \(80\)\)/.test(lt) && /ADJUSTMENT LAYERS: light, photofilter/.test(lt) && /image\.fliph = Flip Canvas Horizontal/.test(lt));

  /* ---- plan with a stand-in LLM */
  let seen = null;
  A.setComplete(async (o) => { seen = o; return { ok: true, text: "Sure!\n```json\n{\"reply\": \"Blurring the background.\", \"steps\": [{\"select\": \"subject\"}, {\"cmd\": \"sel.inverse-unknown\"}, {\"filter\": \"gaussian\", \"params\": {\"radius\": 12}}]}\n```" }; });
  const p = await A.plan(Object.assign({ ask: "blur the background", state: { w: 800, h: 600, selection: false, markup: true, layers: [{ name: "Background", type: "pixel", active: true }] } }, LISTS));
  check("plan: the LLM's fenced JSON read, made safe (the unknown command dropped)", p.reply === "Blurring the background." && p.steps.length === 2 && p.steps[1].filter === "gaussian" && p.steps[1].params.radius === 12, p);
  const um = seen && seen.messages[1].content;
  check("plan: the LLM is told the picture (size, layers, the markup) and what it can do; low temperature", /800 x 600 px/.test(um) && /Background \(pixel, ACTIVE\)/.test(um) && /DREW A MARKUP/.test(um) && /FILTERS:/.test(um) && /THE USER: blur the background$/.test(um) && seen.temperature <= 0.3 && /ONE JSON object/.test(seen.messages[0].content));
  A.setComplete(async () => ({ ok: true, text: "The picture is 800 pixels wide." }));
  const q = await A.plan(Object.assign({ ask: "how wide is it?" }, LISTS));
  check("plan: an answer that is not JSON = the reply, no steps", q.reply === "The picture is 800 pixels wide." && q.steps.length === 0, q);
  A.setComplete(async () => ({ ok: false, error: "llama-server is not running" }));
  let e1 = null; try { await A.plan(Object.assign({ ask: "x" }, LISTS)); } catch (e) { e1 = e; }
  check("plan: the LLM not running = a 502 that says so", e1 && e1.status === 502 && /not running/.test(e1.message));
  let e2 = null; try { await A.plan({}); } catch (e) { e2 = e; }
  check("plan: nothing asked = a 400", e2 && e2.status === 400);
  A.setComplete(null);

  /* ---- the page's pure parts */
  const cmds = PA.commandsOf(new Map([["file.new", { label: "New" }], ["view.zoomin", { label: "Zoom In" }], ["flt.gaussian", { label: "Gaussian Blur…" }], ["sel.subjectauto", { label: "✨ Subject…" }], ["edit.assistant", { label: "✨ Assistant…" }], ["layer.x", { label: "X", hidden: true }]]));
  check("commandsOf: the picture-editing families only (no views, no filter menu items, not itself, not hidden); emoji and … taken off", JSON.stringify(cmds) === '[{"id":"file.new","label":"New"},{"id":"sel.subjectauto","label":"Subject"}]', cmds);
  const fo = PA.filtersOf([{ id: "matchcolor", name: "Match Color", group: "Adjustments", params: [{ id: "source", type: "layerstats" }, { id: "fade", type: "range", min: 0, max: 100, step: 1, def: 0, label: "Fade" }] }]);
  check("filtersOf: only the settings a step can set (range / select / check / colour), compact", JSON.stringify(fo) === '[{"id":"matchcolor","name":"Match Color","group":"Adjustments","params":[{"id":"fade","type":"range","min":0,"max":100}]}]', fo);
  const loop = Array.from({ length: 30 }, (_, i) => [50 + 20 * Math.cos(i / 29 * 2 * Math.PI), 50 + 20 * Math.sin(i / 29 * 2 * Math.PI)]), line = Array.from({ length: 30 }, (_, i) => [i * 3, 10]);
  check("closedLoop: a circle drawn round something is a loop (filled), a line is not", PA.closedLoop(loop, 5) && !PA.closedLoop(line, 5) && !PA.closedLoop(loop.slice(0, 4), 5));
  check("stepWords: each step in a line", PA.stepWords({ filter: "gaussian", params: { radius: 12 } }) === "🎛 gaussian (radius 12)" && PA.stepWords({ ai: "remove", prompt: "", where: "markup" }) === "✨ remove (markup)" && PA.stepWords({ select: "words", words: "car" }) === '⬚ select "car"');

  /* ---- wiring */
  const rt = read("routes/imageEditAi.js"), src = read("ext/imageeditdock/pcassist.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts;
  check("POST /api/imageedit/assist (its own 4 MB json parser) -> lib/editorAssist.plan", /app\.post\("\/api\/imageedit\/assist", express\.json\(\{ limit: "4mb" \}\)/.test(rt) && /require\("\.\.\/lib\/editorAssist"\)\.plan/.test(rt));
  check("the page: Edit ▸ ✨ Assistant…, the quick bar's ✨ ask box, the Command Palette's ✨ Ask row; the pill while it thinks", /addCmd\("edit\.assistant", "✨ Assistant…"/.test(src) && /box\.id = "pcQbAsk"|id = "pcQbAsk"/.test(src) && /title !== "Command Palette"/.test(src) && /H3Busy\.task\("✨ The assistant is thinking"/.test(src));
  check("the steps run through the editor's own functions (applyFilter, newAdjust + setLayer, the selections, runAI with the markup as its mask, E.ui.run)",
    /E\.applyFilter\(s\.filter/.test(src) && /E\.newAdjust\(s\.adjust_layer\)/.test(src) && /E\.subject\.selectSubject\(\)/.test(src) && /o\.mask = m;/.test(src) && /E\.ui\.run\(s\.cmd\)/.test(src));
  check("ext.json (after pcneural) + installed AFTER the quick bar", ext.indexOf("pcassist.js") === ext.indexOf("pcneural.js") + 1 && ie.indexOf("PCAssist.install(E)") > ie.indexOf("PCQuickBar.install(E)"));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
