// bitGen Studio — scripts/test-vidtpl-ui.js (3.36.0): 🎞 whole-video templates in the running app's ✨ Auto edit box.
//   🎞 Template ▾ (the ten built in) -> its words -> tick clips from Assets -> 🎞 Fill the template = its storyboard with the
//   clips in its slots (round again when there are fewer) -> ✔ Build onto the timeline (pictures with their moves, the
//   words as text clips, 16 s at 120 BPM) -> 💾 Save as template -> listed under Yours, kept in <app>/vtemplates -> 🗑.
// Against the running app (H3_URL, default :8311).
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 failed"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const P = "zz_vt_" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "vtui_"));
const SAVED = path.join(ROOT, "vtemplates", "bakery-promo-" + process.pid + ".json");

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  try {
    for (const [n, c] of [["a_red.png", "red"], ["b_green.png", "green"], ["c_blue.png", "blue"]])
      execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${c}:s=640x360`, "-frames:v", "1", path.join(T, n)]);
    await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
    for (const n of ["a_red.png", "b_green.png", "c_blue.png"]) { const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, n))]), n); await fetch(URL_ + "api/passets", { method: "POST", body: fd }); }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlAutoEdit && window.H3VidTpl && window.TlCanvas && typeof tl === "object", null, { timeout: 30000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => {
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      tl.video = []; tl.vlayers = []; tl.images = []; tl.audio = []; tlSave(); renderTimeline();
      TlAutoEdit.open();
    });
    await p.waitForFunction(() => document.querySelectorAll("#aeTpl option").length >= 11, null, { timeout: 10000 });
    const o1 = await p.evaluate(() => ({ opts: [...document.querySelectorAll("#aeTpl option")].map((o) => o.textContent), groups: [...document.querySelectorAll("#aeTpl optgroup")].map((g) => g.label), plan: document.getElementById("aePlan").textContent }));
    check("🎞 Template ▾ in the ✨ Auto edit box: none (plan it) first, then the ten built in with their clip counts; ✨ Plan as before",
      /none: plan it/.test(o1.opts[0]) && o1.opts.length === 11 && /Quick promo \(16 s\) · 5 clips/.test(o1.opts.join("|")) && o1.groups[0] === "Built in" && o1.plan === "✨ Plan", o1);
    await p.evaluate(() => { const s = document.getElementById("aeTpl"); s.value = "quick-promo"; s.dispatchEvent(new Event("change")); });
    await p.waitForFunction(() => document.querySelectorAll("#aeTplFields .aeTplF").length === 2, null, { timeout: 8000 });
    const o2 = await p.evaluate(() => ({ info: document.getElementById("aeTplInfo").textContent, f: [...document.querySelectorAll("#aeTplFields .aeTplF")].map((x) => x.dataset.key + "=" + x.value), plan: document.getElementById("aePlan").textContent, tempo: document.getElementById("aeTempo").value }));
    check("picking one: what it is, 5 clip slots, 32 beats (16.0 s at 120 BPM), its words to fill in, the button says 🎞 Fill the template",
      /5 clip slot\(s\), 32 beats \(16\.0 s at 120 BPM/.test(o2.info) && o2.f.join() === "title=Something new,cta=Find out more" && o2.plan === "🎞 Fill the template" && o2.tempo === "120", o2);
    await p.evaluate(() => { const s = document.getElementById("aeSrc"); s.value = "assets"; s.dispatchEvent(new Event("change")); });
    await p.waitForFunction(() => document.querySelectorAll("#aeAssets input[type=checkbox]").length === 3, null, { timeout: 10000 });
    await p.fill('#aeTplFields .aeTplF[data-key="title"]', "Rosie's Bakery");
    await p.click("#aePlan");
    await p.waitForFunction(() => document.querySelectorAll("#aeBoard tr[data-i]").length === 6, null, { timeout: 15000 });
    const o3 = await p.evaluate(() => ({ ticked: [...document.querySelectorAll("#aeAssets input:checked")].map((x) => x.value),
      rows: [...document.querySelectorAll("#aeBoard tr[data-i]")].map((tr) => [tr.querySelector(".aeA") ? tr.querySelector(".aeA").value : "card", tr.querySelector(".aeT").value, tr.querySelector(".aeB").value]),
      sum: document.getElementById("aeSum").textContent, notes: document.getElementById("aeNotes").textContent, save: document.getElementById("aeTplSave").disabled }));
    const t0 = o3.ticked;
    check("🎞 Fill the template: its six shots, the clips in its slots in order and round again (5 slots, 3 clips), the title in shot 1, the card last",
      o3.rows.length === 6 && o3.rows[0][0] === t0[0] && o3.rows[1][0] === t0[1] && o3.rows[2][0] === t0[2] && o3.rows[3][0] === t0[0] && o3.rows[5][0] === "card"
      && o3.rows[0][1] === "Rosie's Bakery" && o3.rows[5][1] === "Find out more" && /🎞 Quick promo/.test(o3.sum) && /32 of 32 beats/.test(o3.sum) && /5 slots and 3 clip/.test(o3.notes) && !o3.save, o3);
    await p.evaluate(() => { document.getElementById("aeNewTl").checked = false; });
    await p.click("#aeBuild");
    await p.waitForFunction(() => /built on/.test(document.getElementById("aeMsg").textContent) || /✗/.test(document.getElementById("aeMsg").textContent), null, { timeout: 30000 });
    const o4 = await p.evaluate(() => {
      const clips = (tl.images || []).flatMap((L) => L.clips || []);
      return { msg: document.getElementById("aeMsg").textContent, pics: [...new Set(clips.filter((c) => c.name && !c.text && !/^autoedit-/.test(c.name)).map((c) => c.name))].sort(), words: clips.filter((c) => c.text).map((c) => c.text.content),
        moved: clips.filter((c) => !c.text && c.kf && c.kf.length > 1).length, v1: (tl.video || []).length, end: Math.max.apply(null, clips.map((c) => (+c.start || 0) + (+c.len || 0))) };
    });
    check("✔ Build: onto this timeline - the three pictures with their moves (keyframes) - and the flash seam's white frame, the words as text clips, 16 s, a V1 base",
      /built on/.test(o4.msg) && o4.pics.join() === t0.slice().sort().join() && o4.words.includes("Rosie's Bakery") && o4.words.includes("Find out more") && o4.moved >= 3 && o4.v1 === 1 && Math.abs(o4.end - 16) < 0.6, o4);
    // 💾 save it as a template of mine, then 🗑
    const nm = "Bakery promo " + process.pid;
    await p.evaluate((n) => { window.askText = () => Promise.resolve(n); }, nm);
    await p.click("#aeTplSave");
    await p.waitForFunction((n) => [...document.querySelectorAll("#aeTpl optgroup[label=Yours] option")].some((o) => o.textContent.startsWith(n)), nm, { timeout: 8000 });
    const o5 = await p.evaluate(() => ({ sel: document.getElementById("aeTpl").value, del: getComputedStyle(document.getElementById("aeTplDel")).display, msg: document.getElementById("aeMsg").textContent }));
    const saved = fs.existsSync(SAVED) ? JSON.parse(fs.readFileSync(SAVED, "utf8")) : null;
    check("💾 Save as template: kept in <app>/vtemplates (3 slots - each picture once, the words as fields), listed under Yours and picked, 🗑 shown",
      saved && saved.shots.filter((s) => !s.card).reduce((m, s) => Math.max(m, s.slot), 0) === 3 && saved.fields.some((f) => f.value === "Rosie's Bakery") && o5.sel === path.basename(SAVED, ".json") && o5.del !== "none" && /saved as the template/.test(o5.msg), [saved, o5]);
    await p.evaluate(() => { window.appConfirm = () => Promise.resolve(true); });
    await p.click("#aeTplDel");
    await p.waitForFunction(() => !document.querySelector("#aeTpl optgroup[label=Yours]"), null, { timeout: 8000 }).catch(() => {});
    check("🗑 deletes it (asked first): the file is gone, back to none", !fs.existsSync(SAVED) && await p.evaluate(() => document.getElementById("aeTpl").value === "" && document.getElementById("aePlan").textContent === "✨ Plan"));
    const mg = await api("/api/mogrt");
    check("the title pack: 16 motion-graphics templates in 🧩", mg.templates.length >= 16 && mg.templates.some((t) => t.name === "Countdown 3-2-1") && mg.templates.some((t) => t.name === "Credits roll"), mg.templates.map((t) => t.name));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("crashed: " + (e && e.stack || e), false); }
  finally {
    await b.close();
    try { fs.rmSync(SAVED, { force: true }); } catch { /* ok */ }
    try { await api("/api/projects/load", { name: "default" }); } catch { /* ok */ }
    try { fs.rmSync(path.join(ROOT, "projects", P), { recursive: true, force: true }); } catch { /* ok */ }
    fs.rmSync(T, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
