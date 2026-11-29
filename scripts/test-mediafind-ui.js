// bitGen Studio — scripts/test-mediafind-ui.js (3.35.0): 🔎 AI search of all media, ★ ratings, 🏷 tags, smart bins in the
// running app's Assets dock. The vision model is not in the sandbox: the index holds what it would have written (real
// pictures, a real Gallery render), and the ✨ job's routes are answered by page.route.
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
const P = "zz_mf_" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "mfui_"));

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  let PD = "";
  try {
    for (const [n, c] of [["redcar.png", "red"], ["bluesky.png", "blue"], ["lighthouse.png", "white"]])
      execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${c}:s=320x180`, "-frames:v", "1", path.join(T, n)]);
    await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
    for (const n of ["redcar.png", "bluesky.png"]) { const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, n))]), n); await fetch(URL_ + "api/passets", { method: "POST", body: fd }); }
    PD = path.join(ROOT, "projects", P);
    fs.mkdirSync(path.join(PD, "output"), { recursive: true });
    fs.copyFileSync(path.join(T, "lighthouse.png"), path.join(PD, "output", "lighthouse.png"));
    const st0 = await api("/api/mediafind/status");
    check("all media: the two Assets pictures and the Gallery render are in the index's list", st0.total === 3 && st0.pending === 3, st0);
    // what the vision model would have written (the ✨ job itself is checked by test-mediafind-33500.js)
    fs.writeFileSync(path.join(PD, "media_index.json"), JSON.stringify({ v: 1, items: {
      "images/redcar.png": { desc: "A crimson sedan parked on a wet city street at night under neon signs.", auto: ["car", "night", "street"] },
      "images/bluesky.png": { desc: "A clear blue sky over green hills on a sunny day.", auto: ["sky", "hills"] },
      "output/lighthouse.png": { prompt: "a lighthouse on a cliff in a storm, cinematic" } } }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.H3MediaFind && document.getElementById("mfQ") && document.querySelector("#assetscroll [data-agkey]"), null, { timeout: 30000 });
    await p.waitForTimeout(1500);
    const lay = await p.evaluate(() => { const d = document.getElementById("assetsdock"), q = document.getElementById("mfQ"), h = d.querySelector(".dockhead");
      return { order: q.closest("#mfBar").previousElementSibling === h, chips: [...document.querySelectorAll("#mfBins .mfchip")].map((c) => c.textContent), stat: document.getElementById("mfStat").textContent }; });
    check("the box sits under the Assets title, the four built-in smart bins below it, the status line says what is indexed",
      lay.order && lay.chips.length === 4 && /★ 4 stars and up/.test(lay.chips[0]) && /2 of 3 described/.test(lay.stat), lay);
    await p.fill("#mfQ", "the shot with the red car at night");
    await p.waitForFunction(() => document.querySelectorAll("#mfResults .mfrow").length > 0, null, { timeout: 8000 });
    const r1 = await p.evaluate(() => ({ on: document.getElementById("assetsdock").classList.contains("mf-on"), tabs: getComputedStyle(document.getElementById("assettabs")).display,
      rows: [...document.querySelectorAll("#mfResults .mfrow")].map((r) => [r.dataset.mfkey, r.querySelector(".mfsn") ? r.querySelector(".mfsn").textContent : ""]),
      img: !!document.querySelector('#mfResults .mfrow[data-mfkey="images/redcar.png"] .aitem img[src*="redcar.png"]'), drag: document.querySelector('#mfResults .mfrow .aitem').draggable }));
    check("🔎 \"the shot with the red car at night\": the crimson sedan first (crimson = red, sedan = car), its sentence shown; the results replace the tabs",
      r1.on && r1.tabs === "none" && r1.rows[0][0] === "images/redcar.png" && /crimson sedan/.test(r1.rows[0][1]) && r1.img && r1.drag, r1);
    await p.fill("#mfQ", "lighthouse storm in:gallery");
    await p.waitForFunction(() => document.querySelector('#mfResults .mfrow[data-mfkey="output/lighthouse.png"]'), null, { timeout: 8000 });
    const r2 = await p.evaluate(() => { const r = document.querySelector("#mfResults .mfrow"); return { n: document.querySelectorAll("#mfResults .mfrow").length, where: r.querySelector(".mfwhere").textContent, src: r.querySelector("img").getAttribute("src"), lb: r.querySelector("[data-lb-url]").dataset.lbUrl, sn: r.querySelector(".mfsn").textContent }; });
    check("a Gallery render is found by the prompt it was made with (in:gallery) - shown from /outputs, ✎ snippet",
      r2.n === 1 && /Gallery/.test(r2.where) && r2.src === "/outputs/lighthouse.png" && r2.lb === "/outputs/lighthouse.png" && /^✎/.test(r2.sn), r2);
    // ★ rate, ⚑ flag, 🏷 tags in the box
    await p.fill("#mfQ", "red car");
    await p.waitForFunction(() => document.querySelector('#mfResults .mfrow[data-mfkey="images/redcar.png"] .mfrate'), null, { timeout: 8000 });
    await p.click('#mfResults .mfrow[data-mfkey="images/redcar.png"] .mfrate');
    await p.waitForSelector("#mfDlg[open]", { timeout: 5000 });
    const d1 = await p.evaluate(() => ({ title: document.querySelector("#mfDlg h2").textContent, desc: [...document.querySelectorAll("#mfDlg .mfdesc")].map((x) => x.textContent).join(" | ") }));
    await p.click('#mfStars button[data-n="4"]');
    await p.click('#mfDlg .mfflags button[data-flag="pick"]');
    await p.fill("#mfTags", "Hero shot, night");
    await p.click("#mfSave");
    await p.waitForFunction(() => !document.getElementById("mfDlg"), null, { timeout: 5000 });
    await p.waitForTimeout(600);
    const m1 = (await api("/api/mediafind/meta?keys=images/redcar.png")).items[0];
    const row1 = await p.evaluate(() => { const r = document.querySelector('#mfResults .mfrow[data-mfkey="images/redcar.png"] .mfrate'); return r ? [r.querySelectorAll("span:not(.off)").length, r.textContent] : null; });
    check("the rate box: the file's name, the vision model's tags and description; ★★★★ + ⚑ Pick + tags saved; the row shows them",
      d1.title === "redcar.png" && /#car/.test(d1.desc) && /crimson sedan/.test(d1.desc) && m1.rating === 4 && m1.flag === "pick" && m1.tags.join() === "hero-shot,night" && row1 && /⚑/.test(row1[1]), [d1, m1, row1]);
    // Esc: back to the tabs; the badge on the dock's own tile
    await p.focus("#mfQ"); await p.keyboard.press("Escape");
    await p.waitForFunction(() => !document.getElementById("assetsdock").classList.contains("mf-on"), null, { timeout: 5000 });
    await p.evaluate(() => refreshAssets());
    await p.waitForFunction(() => { const b = document.querySelector('#assetscroll [data-agkey="images/redcar.png"] .mfst'); return b && /★4/.test(b.textContent); }, null, { timeout: 8000 }).catch(() => {});
    const bd = await p.evaluate(() => [...document.querySelectorAll("#assetscroll [data-agkey] .mfst")].map((b) => [b.closest("[data-agkey]").dataset.agkey, b.textContent, b.classList.contains("none")]));
    const foc = await p.evaluate(() => document.activeElement && document.activeElement.id);
    check("Esc: the tabs again (and out of the box, so 1 … 5 rate); each tile has its badge - ⚑★4 on the red car, ☆ (shown on hover) on the unrated one",
      foc !== "mfQ" && bd.some((x) => x[0] === "images/redcar.png" && x[1] === "⚑★4" && !x[2]) && bd.some((x) => x[0] === "images/bluesky.png" && x[1] === "☆" && x[2]), bd);
    // keys over the dock: the tile under the pointer; the app's own "1" (Tools & Properties) does not fire there
    const tf0 = await p.evaluate(() => { const f = document.getElementById("tlFloat"); return f ? getComputedStyle(f).display : "none"; });
    await p.hover('#assetscroll [data-agkey="images/bluesky.png"]');
    await p.keyboard.press("1");
    await p.waitForTimeout(500);
    const k1 = (await api("/api/mediafind/meta?keys=images/bluesky.png")).items[0].rating;
    const tf1 = await p.evaluate(() => { const f = document.getElementById("tlFloat"); return f ? getComputedStyle(f).display : "none"; });
    await p.keyboard.press("3");
    await p.waitForTimeout(500);
    const k3 = (await api("/api/mediafind/meta?keys=images/bluesky.png")).items[0].rating;
    const bb = await p.evaluate(() => document.querySelector('#assetscroll [data-agkey="images/bluesky.png"] .mfst').textContent);
    check("1 … 5 with the pointer on a tile rate it (1 then 3) - the badge follows, the Tools & Properties window (the app's 1) stays as it was",
      k1 === 1 && k3 === 3 && bb === "★3" && tf0 === tf1, [k1, k3, bb, tf0, tf1]);
    // right-click: the AssetGroups menu has ★ Rate
    await p.click('#assetscroll [data-agkey="images/bluesky.png"]', { button: "right" });
    await p.waitForTimeout(300);
    const menu = await p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && /★ Rate, flag, tags…|✨ Describe for search/.test(e.textContent)).map((e) => e.textContent));
    await p.keyboard.press("Escape");
    check("right-click a tile: ★ Rate, flag, tags… and ✨ Describe for search", menu.some((t) => /★ Rate/.test(t)) && menu.some((t) => /Describe for search/.test(t)), menu);
    // smart bins: built-in ★4, a saved one
    await p.evaluate(() => { document.querySelector('#mfBins .mfchip[data-bin="b:best"]').click(); });
    await p.waitForFunction(() => document.querySelectorAll("#mfResults .mfrow").length > 0 && document.querySelector('#mfBins .mfchip.on'), null, { timeout: 8000 }).catch(() => {});
    const sb1 = await p.evaluate(() => ({ q: document.getElementById("mfQ").value, rows: [...document.querySelectorAll("#mfResults .mfrow")].map((r) => r.dataset.mfkey), on: document.querySelector('#mfBins .mfchip[data-bin="b:best"]').classList.contains("on") }));
    check("smart bin ★ 4 stars and up: the box says ★4, just the red car, the chip lit", sb1.q === "★4" && sb1.rows.join() === "images/redcar.png" && sb1.on, sb1);
    await p.evaluate(() => { H3MediaFind.state.ctx.ask = () => Promise.resolve("Good stills"); });
    await p.fill("#mfQ", "★3 type:image");
    await p.waitForSelector("#mfSaveBin", { timeout: 5000 });
    await p.click("#mfSaveBin");
    await p.waitForFunction(() => [...document.querySelectorAll("#mfBins .mfchip")].some((c) => /Good stills/.test(c.textContent)), null, { timeout: 5000 });
    await p.fill("#mfQ", "");
    await p.waitForTimeout(400);
    await p.evaluate(() => [...document.querySelectorAll("#mfBins .mfchip")].find((c) => /Good stills/.test(c.textContent)).click());
    await p.waitForFunction(() => document.querySelectorAll("#mfResults .mfrow").length === 2, null, { timeout: 8000 }).catch(() => {});
    const sb2 = await p.evaluate(() => [...document.querySelectorAll("#mfResults .mfrow")].map((r) => r.dataset.mfkey));
    const saved = JSON.parse(fs.readFileSync(path.join(PD, "smart_bins.json"), "utf8"));
    check("＋ Save as smart bin: kept in the project (smart_bins.json); it fills itself - ★4 and the ★3 picture, best first",
      saved.length === 1 && saved[0].q === "★3 type:image" && sb2.join() === "images/redcar.png,images/bluesky.png", [saved, sb2]);
    await p.evaluate(() => { window.__mfAsked = ""; H3MediaFind.state.ctx.confirm = (m) => { window.__mfAsked = m; return Promise.resolve(true); };
      [...document.querySelectorAll("#mfBins .mfchip")].find((c) => /Good stills/.test(c.textContent)).querySelector(".mfx").click(); });
    await p.waitForTimeout(800);
    const asked = await p.evaluate(() => window.__mfAsked);
    check("✕ on your smart bin deletes it (asked first); the built-ins have no ✕", /Delete the smart bin "Good stills"/.test(asked) && JSON.parse(fs.readFileSync(path.join(PD, "smart_bins.json"), "utf8")).length === 0
      && await p.evaluate(() => !document.querySelector('#mfBins .mfchip[data-bin^="b:"] .mfx')));
    // ✨ Index - no vision model: the Download / Cancel box; Cancel = it still indexes the rest (vision false); the pill shows
    let body = null, polls = 0;
    await p.route("**/api/mediafind/vision", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ installed: false }) }));
    await p.route("**/api/mediafind/index", (r) => { body = JSON.parse(r.request().postData() || "{}"); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: "tj1" }) }); });
    await p.route("**/api/mediafind/index/tj1", (r) => { polls++; const done = polls > 3; r.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify({ id: "tj1", state: done ? "done" : "running", step: done ? "done" : "looking", done: done ? 3 : 1, total: 3, log: ["looking at bluesky.png"], result: { described: 0 } }) }); });
    await p.evaluate(() => document.getElementById("mfIndex").click());
    await p.waitForSelector("#niDlg[open]", { timeout: 8000 });
    const nb = await p.evaluate(() => ({ t: document.getElementById("niTitle").textContent, why: document.querySelector("#niDlg .niwhy").textContent }));
    await p.evaluate(() => { const c = [...document.querySelectorAll("#niDlg button")].find((x) => /Cancel/.test(x.textContent)); c.click(); });
    await p.waitForFunction(() => document.getElementById("mfIndex").textContent === "⏹", null, { timeout: 8000 });
    const pill = await p.evaluate(() => (window.H3Busy && H3Busy.activity ? H3Busy.activity() : []).map((a) => a.words).join(" | ") + " || " + ((document.getElementById("h3Activity") || {}).textContent || ""));
    await p.waitForFunction(() => document.getElementById("mfIndex").textContent === "✨", null, { timeout: 15000 });
    const pill2 = await p.evaluate(() => (window.H3Busy && H3Busy.activity ? H3Busy.activity() : []).map((a) => a.words).join(" | "));
    check("✨ without a vision model: the ⬇ Download / Cancel box (WeVisOne-VL, why it is needed)", /Vision model \(WeVisOne-VL\)/.test(nb.t) && /finds a shot by what is in it/.test(nb.why), nb);
    check("...Cancel: it indexes the rest anyway (vision: false); ✨ turns ⏹ and the pill shows the run until it is done",
      body && body.vision === false && /Indexing media for search/.test(pill) && !/Indexing media/.test(pill2), [body, pill, pill2]);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("crashed: " + (e && e.stack || e), false); }
  finally {
    await b.close();
    try { await api("/api/projects/load", { name: "default" }); } catch { /* ok */ }
    try { if (PD) fs.rmSync(PD, { recursive: true, force: true }); } catch { /* ok */ }
    fs.rmSync(T, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
