// bitGen Studio — lib/slideAgentTools.js (3.539.0): 🎞 THE SLIDES DOCKER AS TOOLS, for Kevin's SLIDES line (lib/openDoc.js) and for a 🎯 goal. Tim (24 Dec, verbatim): "kevin
// should also be able to work on slides and be creative". What each slide holds and its look come from lib/slideDesign.js; the page does it (ext/slidesdock/slidekevin.js,
// handed over by ext/promptdock/ptapp.js like the image editor's).
"use strict";
const PAGE = (ctx, a) => require("./sketchAgentTools").page(ctx, a), SD = () => require("./slideDesign");
const parse = (r) => { try { return JSON.parse(r.result); } catch (e) { throw new Error("the Slides docker's answer came back broken - try again"); } }, done = (ctx, t) => { (ctx.appDone = ctx.appDone || []).push("🎞 " + t); };
async function pictures(ctx, core) { try { const RD = require("./refDocker"); return require("./designTheme").picturesOf({ pictures: RD.designPictures(await RD.looks(core, RD.list(core, ctx.project), { budgetMs: 8000 })) }); } catch (e) { return []; } }
const direction = (core, ctx) => { try { return require("./creativeDirection").read(core, ctx.project); } catch (e) { return null; } };
const TOOLS = {
  slides_design: { risk: "app", about: "DESIGN A NEW PRESENTATION in the Slides docker from a brief, like a graphic designer: a full-picture cover, huge numbers, quotes, cards, steps, comparisons, charts, vanishing point words, AI pictures, the user's logo - every part an ordinary item that can be changed by hand. Use it ONCE with the user's whole request and every fact they gave", args: { brief: "what the presentation is about, how many slides, every fact and word" },
    async run(a, ctx) {
      const core = ctx.core || require("./core"), brief = String(a.brief || a.text || a.what || "").trim(), P = await pictures(ctx, core), D = await SD().design(core, { brief, llm_file: ctx.llm_file, complete: ctx.complete, pictures: P, direction: direction(core, ctx) }); if (D.error) throw new Error(D.error);
      const r = parse(await PAGE(ctx, { do: "slides_build", deck: D.deck })); done(ctx, `"${r.title}" - ${r.count} slides: ${r.looks.join(", ")}${r.pictures ? ` · ${r.pictures} AI picture(s) on the way` : ""}${r.logo ? " · your logo on it" : ""}`); if (D.how !== "model") done(ctx, "designed by " + D.how); for (const t of r.notes || []) done(ctx, "⚠ " + t); return r;
    } },
  slides_edit: { risk: "app", about: "CHANGE THE PRESENTATION THAT IS OPEN in the Slides docker: words, sizes, colours, a slide in a new look, a slide added, moved or taken out, the whole deck made more creative, the user's logo on every slide, vanishing point words, pictures, speaker notes - only what is asked changes, one undo step. \"put it back\" takes the last change back. changes = everything to change, in the user's exact words", args: { changes: "every change, in the user's words" },
    async run(a, ctx) {
      const core = ctx.core || require("./core"), changes = String(a.changes || a.text || a.what || a.brief || "").trim(); if (!changes) throw new Error("say what to change on the slides");
      if (/^\W*(?:please |can you |just )*(?:undo|revert|put (?:it|that|them) back|(?:go|change it) back)\b/i.test(changes)) { const r = parse(await PAGE(ctx, { do: "slides_undo" })); done(ctx, r.did); return r; }
      const view = parse(await PAGE(ctx, { do: "slides_state" })), P = await pictures(ctx, core), C = await SD().change(core, { changes, view, llm_file: ctx.llm_file, complete: ctx.complete, pictures: P, direction: direction(core, ctx) }); if (C.error) throw new Error(C.error);
      const r = parse(await PAGE(ctx, { do: "slides_apply", ops: C.ops, seen: view.seen })); if (!r.did.length) throw new Error("nothing on the slides changed" + ((r.notes || []).length ? " - " + r.notes.join("; ") : ""));
      done(ctx, `"${r.title}": ` + r.did.concat(r.notes || []).join(" · ") + (r.pictures ? ` · ${r.pictures} AI picture(s) on the way` : "")); if ((C.left || []).length) done(ctx, "⚠ not done (his model did not read it): " + C.left.join("; ")); return r;
    } },
  slides_state: { risk: "app", about: "the presentation open in the Slides docker: every slide, its title, words and items", args: {}, async run(a, ctx) { return parse(await PAGE(ctx, { do: "slides_state" })); } },
};
module.exports = { TOOLS };
