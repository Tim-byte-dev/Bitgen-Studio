#!/usr/bin/env node
/* bitGen Studio 3.525.0 - THE STORYBOARD'S AUDIT, the pure parts (Tim, 23 Dec, after his first whole film: "please audit the story board"):
 * lib/filmPlan.js (the shots, one look per character, scenes that say the same), lib/mvWriter.js (the singing line no longer calls the camera to the
 * mouth, the user's own notes), lib/scenes.js fromPlan (what an edit keeps), lib/sceneTiming.js / sceneTimeline.js (a take as long as its stretch of
 * the song), lib/sceneKeep.js (ids). Through the real routes: test-storyaudit525-live.js; in the browser: test-storyaudit525-ui.js. */
"use strict";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const F = require("../lib/filmPlan"), M = require("../lib/mvWriter"), S = require("../lib/scenes"), T = require("../lib/sceneTiming"), TL = require("../lib/sceneTimeline"), K = require("../lib/sceneKeep"), SP = require("../lib/screenplay");
/* the plan of the film */
for (const n of [1, 2, 7, 16, 40]) { const d = F.deal(n); check(`${n} scene(s): a wide opening, no shot twice in a row${n > 1 ? ", the last one pulls away" : ""}`, d.length === n && d[0] === "wide" && (n < 2 || d[n - 1] === "far") && d.every((x, i) => F.SHOTS[x] && x !== d[i - 1]), d); }
const cast = [{ tag: "ana", name: "Ana", wardrobe: "a red scarf" }, { tag: "big_tom", name: "Big Tom" }];
const f = F.make(3, { look: { "Big Tom": "wears a grey suit.", ana: 5 }, scenes: [{ beat: "They meet.", time: "noon" }, "They part."] }, cast);
check("the model's answer: a name written as the character's name counts, no answer for one = the profile's wardrobe, a missing scene still has its shot", f.look.big_tom === "a grey suit" && f.look.ana === "a red scarf" && f.scenes.length === 3 && f.scenes[1].beat === "They part." && f.scenes[2].shot === "far", f);
check("no answer at all: shots and wardrobe", F.make(2, null, cast).scenes.length === 2 && F.make(2, null, cast).look.ana === "a red scarf");
check("a board keeps the plan (safe, fromPlan)", JSON.stringify(S.safe({ film: f }).film) === JSON.stringify(f) && !!S.fromPlan({ shots: [{ id: "a", prompt: ["x"] }] }, { film: f, list: [] }).film);
const pre = F.withLook(["subject_definitions:", "", "@ana is Ana."], f.look);
check("the LOOK paragraph: added once - the user's own stays; the plan with it is valid", pre.includes(F.HEAD) && F.withLook(pre, { ana: "nothing" }).join("\n") === pre.join("\n") && SP.validate({ prompt_prefix: pre, shots: [{ id: "a", prompt: ["@ana and @big_tom wait."] }] }, cast).ok, pre);
check("a render gets the look of those it names, not what its words say already", F.lookFor(pre, "@ana waits.").length === 1 && /@ana wears a red scarf - the same/.test(F.lookFor(pre, "@ana waits.")[0]) && F.lookFor(pre, "@ana in a red scarf, @big_tom beside.").length === 1 && F.lookFor(["LOOK: @ana wears blue."], "@ana").length === 1);
const sh = (t) => ({ prompt: ["[Shot 1] " + t, "", "@ana " + M.SING, "", "Maintain the light."] });
check("the same scene in other words is told from another one", F.alike(sh("@ana and @big_tom hold hands on the garden path at sunset, smiling"), sh("On the garden path at sunset @ana and @big_tom hold hands and are smiling again")) >= 0.85 && F.alike(sh("@ana and @big_tom hold hands on the garden path at sunset"), sh("@ana rows a small boat across the grey lake while @big_tom sleeps")) < 0.5);
/* the words of a render */
const old = "[Shot 2] The garden.\n\n@ana sings the exact supplied vocal audio with natural, precise lip synchronization; mouth fully visible and unobstructed, facing the camera.";
const c1 = M.cleanPrompt(old, "song", ["ana"]);
check("a scene written before: the singing line loses \"mouth fully visible … facing the camera\", held at head and shoulders, said", !/mouth fully visible/.test(c1.text) && /lip synchronization/.test(c1.text) && c1.text.endsWith(M.FRAMING) && c1.changes.length === 2, c1);
check("a scene that asks for a close-up of a face keeps it", !M.cleanPrompt(old + "\nExtreme close-up of her eyes.", "song", ["ana"]).text.includes(M.FRAMING));
check("the global prompt: only the user's own lines ride as notes", M.ownNotes(SP.buildPrefix([{ name: "Ana", tag: "ana" }], { environment: "a pier" }).concat(["", F.HEAD, "@ana wears red."])) === "" && M.ownNotes(["subject_definitions:", "", "Grainy 16 mm film."]) === "For every scene: Grainy 16 mm film.", M.ownNotes(SP.buildPrefix([{ name: "Ana", tag: "ana" }], {})));
/* what an edit keeps */
const row = (n, x) => ({ n, id: "clip_0" + n, prompt: ["p" + n], length: 141 + (n - 1) * 17, status: "kept", output: `s${n}.mp4`, upscaled: `u${n}.mp4`, seed_used: n, error: n === 3 ? "why" : "", ...x });
const shot = (id, p, len) => ({ id, prompt: [p], length: len });
let r = S.fromPlan({ shots: [shot("clip_01", "p1", 141), shot("new", "in between", 158), shot("clip_02", "p2", 175), shot("clip_03", "p3", 192)] }, { list: [row(1), row(2), row(3)] }).list;
check("a scene put in between: the ones after it stay kept", r[2].status === "kept" && r[3].status === "kept" && r[3].upscaled === "u3.mp4" && r[3].error === "why" && !r[2].edited, r.map((x) => x.status));
r = S.fromPlan({ shots: [shot("clip_01", "p1", 362), shot("clip_02", "p2", 390)] }, { list: [row(1), row(2, { audio_dur: 9 })] }).list;
check("another board length: a scene without a Duration of its own is another render, one with its own is not", r[0].status === "idle" && r[0].edited === true && r[1].status === "kept", r.map((x) => [x.status, x.edited]));
r = S.fromPlan({ shots: [shot("clip_01", "other", 141)] }, { list: [row(1, { status: "running", job: "j1" })] });
check("changed while it renders: the job stays; its take lands as made from the old words; ▶ clears that", r.list[0].job === "j1" && r.list[0].status === "running" && r.list[0].edited && S.rendered(r, 1, "n.mp4").state.list[0].status === "idle" && S.rendered(S.starting(r, 1, "j2").state, 1, "n.mp4").state.list[0].status === "rendered");
check("the takes a scene had, the last one last", JSON.stringify(S.rendered(S.rendered({ list: [row(1)] }, 1, "b.mp4").state, 1, "c.mp4").state.list[0].takes) === '["s1.mp4","b.mp4"]');
r = S.fromPlan({ shots: [shot("clip_01", "p1", 141), shot("n", "x", 141), shot("clip_02", "p2", 141), { id: "bridge_01", prompt: ["b"], length: 22, bridge: { type: "fade", after: 1 } }, shot("clip_03", "p3", 141)] }, { list: [] });
check("a bridge says the scene it follows after an insert", r.list[3].bridge.after === 3 && r.plan.shots[3].bridge.after === 3, r.list[3].bridge);
/* time */
check("a take is its stretch of the song, to the frame - and two that follow each other share none", T.framesFor(15) === 360 && T.framesFor(9) === 216 && T.framesFor(12.34, 0, 12.34) + Math.round(12.34 * 24) === Math.round(24.68 * 24) && T.framesFor(20, 362) === 362);
const st = { audio: "x.wav", list: [{ n: 1, id: "a", audio_start: 0, audio_dur: 15 }] };
check("a take from before, a few frames too long, shows its stretch; a longer or shorter one as it is", TL.visible(st, 1, 15.083) === 15 && TL.visible(st, 1, 20) === 20 && TL.visible(st, 1, 12) === 12 && TL.visible({ ...st, audio: "" }, 1, 15.083) === 15.083);
/* ids */
const taken = new Set(["one_clip_01"]);
check("a scene put away gets an id no other board has", K.newId("clip_01", "One", taken) === "one2_clip_01" && K.newId("clip_01", "", new Set()) === "main_clip_01" && K.newId("one_clip_01", "One", new Set()) === "one_clip_01");
check("a scene's file keeps everything but the running jobs", (() => { const q = K.rowOf(row(1, { job: "j", status: "running", place: { loc: "x" }, audio_start: 3 })); return q.output === "s1.mp4" && q.place.loc === "x" && q.audio_start === 3 && q.job === undefined && q.status === "idle"; })() && K.wear({ n: 5 }, { cont_src: 1, output: "a" }, 3).cont_src === 4);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
