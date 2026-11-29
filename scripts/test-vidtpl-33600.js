#!/usr/bin/env node
// bitGen Studio 3.36.0 - EDITOR-GAP Round 2 item 4: 🎞 WHOLE-VIDEO TEMPLATES WITH CLIP SLOTS (static/vidtemplates.js - a fixed
// ✨ Auto edit plan with slots and fields, lib/vidTemplates.js - the saved ones) and the bigger TITLE (mogrt/) and CAPTION
// (static/capanim.js) packs. The page (ext/timelinedock/tlautoedit.js) is checked by scripts/test-vidtpl-ui.js.
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const ROOT = path.join(__dirname, "..");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "vtpl336_"));
process.env.H3_VTPL_DIR = T;
const V = require(path.join(ROOT, "static", "vidtemplates.js"));
const AE = require(path.join(ROOT, "static", "autoedit.js"));
const L = require(path.join(ROOT, "lib", "vidTemplates.js"));
const MG = require(path.join(ROOT, "static", "mogrt.js"));
const CA = require(path.join(ROOT, "static", "capanim.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 700))); } };
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

const ten = Array.from({ length: 10 }, (_, i) => (i % 2 ? { name: "p" + i + ".png", kind: "picture" } : { name: "v" + i + ".mp4", kind: "video", src: "video", dur: 30, in: 0, out: 30 }));
/* ---- the built-in pack, each one through Auto edit's own clean / build / check */
check("ten built-in templates, ids unique, each one valid", V.BUILTIN.length >= 10 && new Set(V.BUILTIN.map((t) => t.id)).size === V.BUILTIN.length && V.BUILTIN.every((t) => V.clean(t) && t.builtin));
const runs = V.BUILTIN.map((t) => {
  const p = V.fill(t, ten, {});
  const g = AE.grid({ beats: [], tempo: t.tempo, total: V.bars(t) * 60 / t.tempo });
  const cp = AE.clean(p, ten, g, { titles: true });
  const b = AE.build(cp, ten, g, { W: 1920, H: 1080 }, {});
  return { id: t.id, bars: V.bars(t), n: g.n, beats: V.beats(t), shots: cp.shots.length, want: t.shots.length, qa: AE.qa(b, cp, g, ten), notes: cp.notes.filter((x) => !/slots/.test(x)), total: b.total };
});
check("each fills, cleans, builds and passes Auto edit's check with ten clips - whole bars, every shot kept, nothing moved",
  runs.every((r) => r.beats % 4 === 0 && r.n === r.bars && r.shots === r.want && !r.qa.length && !r.notes.length && r.total > 5), runs.filter((r) => r.qa.length || r.notes.length || r.shots !== r.want));
const qp = V.BUILTIN.find((t) => t.id === "quick-promo");
const p1 = V.fill(qp, ten, { title: "Rosie's Bakery" });
check("fill: slot n = the n-th clip, the words filled in (a blank keeps the template's own), cards stay cards",
  p1.shots[0].asset === "v0.mp4" && p1.shots[1].asset === "p1.png" && p1.shots[0].text === "Rosie's Bakery" && p1.shots[5].card && p1.shots[5].text === "Find out more" && p1.by === "template", p1);
const p2 = V.fill(qp, ten.slice(0, 2), {});
check("fewer clips than slots: they come round again, and the notes say so", p2.shots[2].asset === "v0.mp4" && p2.shots[3].asset === "p1.png" && /5 slots and 2 clip/.test(p2.notes[0]), p2);
check("more clips than slots: the first ones, said in the notes", /first 5 of your 10/.test(V.fill(qp, ten, {}).notes[0]));
check("words: {key} from the values, else the field's own, unknown = empty", V.words("{a} - {b}{c}", { a: "x", b: "" }, [{ key: "b", value: "B" }]) === "x - B");
let e1 = false; try { V.fill(qp, [], {}); } catch (e) { e1 = e.status === 400; }
check("no clips: refused in words", e1);
/* ---- 💾 capture */
const plan = { title: "Mine", shots: [{ asset: "a.mp4", beats: 4, move: "push", enter: "cut", text: "Hello", title: "rise" }, { asset: "b.png", beats: 4, move: "kenburns", enter: "dissolve", text: "" },
  { asset: "a.mp4", beats: 4, move: "panL", enter: "push", text: "" }, { card: true, asset: "", beats: 4, move: "hold", enter: "flash", text: "Bye", title: "card" }] };
const cap = V.capture(plan, [], { name: "My edit", tempo: 100 });
check("capture: each clip -> the slot of its first use (a clip used twice = one slot), each line of words -> a field, cards kept",
  V.slots(cap) === 2 && cap.shots[0].slot === 1 && cap.shots[1].slot === 2 && cap.shots[2].slot === 1 && cap.shots[3].card && cap.fields.length === 2 && cap.shots[0].text === "{w1}" && cap.fields[1].value === "Bye" && cap.tempo === 100, cap);
const back = V.fill(cap, [{ name: "x.mp4", kind: "video" }, { name: "y.png", kind: "picture" }], {});
check("...and filled again with other clips: the same edit with them", back.shots.map((s) => s.asset || "card").join() === "x.mp4,y.png,x.mp4,card" && back.shots[0].text === "Hello" && back.shots[3].text === "Bye");
let e2 = false; try { V.clean({ name: "x", shots: [{ card: true, beats: 4, text: "hi" }] }); } catch (e) { e2 = /clip slot/.test(e.message); }
let e3 = false; try { V.clean({ name: " ", shots: [{ slot: 1, beats: 4 }] }); } catch (e) { e3 = /name/.test(e.message); }
check("clean: no clip slot / no name refused; bad field keys dropped, beats kept 1-128", e2 && e3 && V.clean({ name: "n", fields: [{ key: "9x" }, { key: "ok", value: "v" }], shots: [{ slot: 1, beats: 999 }] }).fields.length === 1
  && V.clean({ name: "n", shots: [{ slot: 1, beats: 999 }] }).shots[0].beats === 128);
/* ---- the saved ones (lib/vidTemplates.js) */
const s1 = L.save(cap);
check("save: <dir>/<id>.json, listed after the built-ins with its slots and beats", s1.id === "my-edit" && fs.existsSync(path.join(T, "my-edit.json")) && L.list().slice(-1)[0].id === "my-edit" && L.list().slice(-1)[0].slots === 2 && !L.list().slice(-1)[0].builtin);
let dup = false; try { L.save(Object.assign({}, cap, { name: "MY EDIT" })); } catch (e) { dup = /already/.test(e.message); }
let bi = false; try { L.remove("quick-promo"); } catch (e) { bi = /built-in/.test(e.message); }
let tr = false; try { L.get("../../etc"); } catch (e) { tr = e.status === 404; }
check("a second one with the same name, deleting a built-in, a path as an id: refused", dup && bi && tr);
check("get: a built-in (a copy) and yours", L.get("quick-promo").shots.length === qp.shots.length && L.get("my-edit").name === "My edit");
L.remove("my-edit");
check("remove: gone", !fs.existsSync(path.join(T, "my-edit.json")) && L.list().length === V.BUILTIN.length);
/* ---- the title pack (mogrt/) and the caption pack */
const mg = fs.readdirSync(path.join(ROOT, "mogrt")).filter((n) => /\.json$/.test(n));
const mgOk = mg.map((n) => { const t = MG.clean(JSON.parse(read("mogrt", n))); const ls = MG.instantiate(t, { at: 1, w: 1080, h: 1920, values: {}, newId: () => "t" }); return { n, f: MG.fields(t).length, ls: ls.length, pics: MG.assets(t).every((a) => fs.existsSync(path.join(ROOT, "mogrt", n.replace(/\.json$/, ""), a))) }; });
check("title templates: 16 (4 + 12 new), each with fields, dropping into a vertical frame, its pictures shipped", mg.length >= 16 && mgOk.every((x) => x.f >= 1 && x.ls >= 1 && x.pics), mgOk.filter((x) => !(x.f >= 1 && x.ls >= 1 && x.pics)));
check("caption presets: 24 (12 + 12 new), ids unique, every animation and position a real one",
  CA.PRESETS.length >= 24 && new Set(CA.PRESETS.map((p) => p.id)).size === CA.PRESETS.length && CA.PRESETS.every((p) => CA.ANIM_IDS.includes(p.style.anim) && ["bottom", "middle", "top"].includes(p.style.position)));
/* ---- wiring */
const html = read("static", "index.html"), ae = read("ext", "timelinedock", "tlautoedit.js");
check("wiring: vidtemplates.js loads after autoedit.js; routes/index.js mounts the route; nothing in server.js",
  html.indexOf("/static/vidtemplates.js") > html.indexOf("/static/autoedit.js") && /require\("\.\/vidTemplates"\)\.mount\(app\)/.test(read("routes", "index.js")) && !/vidTemplates/.test(read("misc", "server.js")));
check("the ✨ Auto edit box: 🎞 Template ▾, its fields, 🎞 Fill the template, 💾 Save as template, 🗑", /id="aeTpl"/.test(ae) && /id="aeTplFields"/.test(ae) && /🎞 Fill the template/.test(ae) && /id="aeTplSave"/.test(ae) && /H3VidTpl|VT\(\)\.fill|V\.fill\(t, st\.assets/.test(ae));
check("saved templates are user content: gitignored and never in a zip", /^\/vtemplates\/$/m.test(read(".gitignore")) && /! -path "\.\/vtemplates\/\*"/.test(read("scripts", "make_zips.sh")));

fs.rmSync(T, { recursive: true, force: true });
console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
