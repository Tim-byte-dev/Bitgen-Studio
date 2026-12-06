// lib/sketchAgentTools.js — 3.201.0: 📏 THE CHAT'S LLM BUILDS SKETCHER SOLIDS (with the prompt docker's 🎛 on, as lib/appActions.js).
// sketch_build sends a short script (ext/pushpulldock/ppaibuild.js - one step per line, millimetres, named edges) to the page,
// which builds each line as an ordinary Sketcher solid / feature and answers with facts (sizes, volume, faces, errors by line);
// sketch_state = the solids there now. The page does them: a tool call waits here (lib/agentTools.js ask, kind "app") until the
// prompt docker's page (ext/promptdock/ptapp.js) hands it to window.PPAiBuild.act.
"use strict";
let HELP = "";
try { HELP = require("../ext/pushpulldock/ppaibuild.js").HELP; } catch (e) { HELP = "(the 📏 Sketcher extension is not installed)"; }
async function page(ctx, action) {
  if (!ctx.app) throw new Error("the app's page is not there to do it");
  const r = await ctx.app({ kind: "app", action });
  if (!r || !r.ok) throw new Error(r && r.why ? r.why : "the Sketcher did not do it");
  return r;
}
const parse = (r) => { try { return JSON.parse(r.result); } catch (e) { return { result: r.result }; } };
const TOOLS = {
  sketch_build: { risk: "app", about: "build 3D solids in the 📏 Sketcher from a short script (each line becomes a normal editable Sketcher step; the answer gives each solid's size, volume and faces, and any line that failed). " + HELP + " fresh=true starts a new model first.",
    args: { script: "text - the steps, one per line", fresh: "true | false" },
    async run(a, ctx) {
      if (!a.script || !String(a.script).trim()) throw new Error("sketch_build needs script: the steps, one per line - " + HELP);
      const r = await page(ctx, { do: "sketch_build", script: String(a.script), fresh: a.fresh === true || a.fresh === "true" });
      (ctx.appDone = ctx.appDone || []).push("📏 built in the Sketcher");
      return parse(r);
    } },
  sketch_state: { risk: "app", about: "the 📏 Sketcher's solids now - each one's name, size (mm), position, volume, faces and steps", args: {},
    async run(a, ctx) { return parse(await page(ctx, { do: "sketch_state" })); } },
};
module.exports = { TOOLS, page };
