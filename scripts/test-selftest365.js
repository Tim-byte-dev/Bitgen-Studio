#!/usr/bin/env node
/* bitGen Studio 3.365.0 - 🔬 SELF-TEST (lib/selfTest.js, routes/selfTest.js, static/selftest.js + static/selftest/st-*.js, the Community's
 * feature_report). Tim: "is there a way i can automate tests? get bitgen to do the tests automatically, show me the result of the tests
 * it did and i confirm that it worked?" + "yes please build it that way, but also only make visible to user admin".
 * Pure + files in a temp folder + the routes on a real express app (admin / not admin) + the wiring. No browser. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const ST = require(path.join(ROOT, "lib", "selfTest.js"));
const PNG = "data:image/png;base64," + Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]).toString("base64");

(async () => {
  // ---- pure
  let c = ST.clean({ version: "3.361.0", id: "roster-month", status: "pass", checks: [{ name: "a", ok: true }, { name: "b", ok: false, got: { x: 1 } }] });
  check("clean: a \"pass\" with a failed check is a fail - never passed with a ✗ in it; got kept as text", c.status === "fail" && c.checks[1].got === '{"x":1}', c);
  check("clean: a \"pass\" that checked nothing is an error; an unknown status is an error", ST.clean({ version: "3.361.0", id: "x", status: "pass", checks: [] }).status === "error" && ST.clean({ version: "3.361.0", id: "x", status: "great", checks: [{ name: "a", ok: true }] }).status === "error");
  check("clean: a run needs a version and an id (no path tricks)", !!ST.clean({ version: "3.361", id: "x" }).error && !!ST.clean({ version: "3.361.0", id: "../x" }).error);
  const ord = ST.order([{ status: "pass", version: "3.364.0" }, { status: "skip", version: "3.364.0" }, { status: "fail", version: "3.361.0" }, { status: "error", version: "3.364.0" }, { status: "fail", version: "3.364.0" }]);
  check("order: failures first (newest release first), then errors, skipped, manual, passed", ord.map((r) => r.status + r.version.slice(2, 5)).join() === "fail364,fail361,error364,skip364,pass364", ord);
  const cn = ST.counts([{ status: "pass", confirmed: { ok: true } }, { status: "fail" }, { status: "skip" }, { status: "error" }]);
  check("counts: what waits for the admin = passed / failed / errored runs not yet answered (skipped do not wait)", cn.pass === 1 && cn.fail === 1 && cn.waiting === 2 && cn.confirmed === 1, cn);

  // ---- files (a temp base with the checklist)
  const B = fs.mkdtempSync(path.join(os.tmpdir(), "st365-")); fs.mkdirSync(path.join(B, "misc")); fs.copyFileSync(path.join(ROOT, "misc", "test-items.json"), path.join(B, "misc", "test-items.json"));
  const o = { base: B };
  let r = ST.save({ version: "3.361.0", id: "roster-month", title: "📅 month", feature: "📅 Staff calendar from a spreadsheet", status: "pass", checks: [{ name: "pages", ok: true }], log: ["start"], shots: [{ url: PNG, label: "page" }, "data:text/html;base64,PGI+", { url: "data:image/png;base64," + "A".repeat(10), label: "x" }], ms: 1234 }, o);
  check("save: kept with its screenshot written (only real image data URLs)", r.ok && r.result.shots.length === 2 && fs.existsSync(path.join(B, "logs", "selftest-shots", r.result.shots[0].file)) && r.result.confirmed === null, r);
  const first = r.result.shots[0].file;
  check("shotPath: a name it wrote -> the file; anything else (../, other types) -> null", ST.shotPath(first, o) && ST.shotPath("../selftest.json", o) === null && ST.shotPath("x.html", o) === null);
  r = ST.save({ version: "3.361.0", id: "roster-month", feature: "📅 Staff calendar from a spreadsheet", status: "pass", checks: [{ name: "pages", ok: true }], shots: [{ url: PNG, label: "again" }], at: Date.now() + 5 }, o);
  check("save again: replaces the last run, its old screenshots removed", r.ok && !fs.existsSync(path.join(B, "logs", "selftest-shots", first)) && ST.list(o).results.length === 1, ST.list(o));
  ST.save({ version: "3.364.0", id: "llmchat-edit", feature: "✏ Edit in the LLM chat wherever it is opened", status: "fail", checks: [{ name: "ctx", ok: false, got: "general" }] }, o);
  ST.save({ version: "3.360.0", id: "box-goal", status: "skip", reason: "needs an empty 📏 Sketcher", checks: [] }, o);
  const L = ST.list(o);
  check("list: failures first; counts; 2 waiting for the admin", L.results.map((x) => x.status).join() === "fail,skip,pass" && L.results[0].id === "llmchat-edit" && L.counts.waiting === 2 && L.queue === 0, L.counts);

  // ---- confirm: the checklist marked, the website report queued then sent
  const sentCalls = []; let online = false;
  const call = async (a, b) => { sentCalls.push([a, b]); return online ? { ok: true, report: b } : { ok: false, status: 0, error: "cannot reach the community server" }; };
  check("confirm ✗ needs a few words", !!(await ST.confirm({ version: "3.364.0", id: "llmchat-edit", ok: false, note: "" }, Object.assign({ call }, o))).error);
  check("confirm of an item never run: says run it first", /run it first/.test((await ST.confirm({ version: "3.363.0", id: "roster-times", ok: true }, Object.assign({ call }, o))).error || ""));
  r = await ST.confirm({ version: "3.361.0", id: "roster-month", ok: true }, Object.assign({ call }, o));
  const tcs = JSON.parse(fs.readFileSync(path.join(B, "logs", "tester-checks.json"), "utf8")), log = fs.readFileSync(path.join(B, "logs", "tester-log.txt"), "utf8");
  check("✓ Confirm: the testers' checklist says ✓ works (\"self-test passed 1 checks, confirmed\") and the tester log has the line", tcs["3.361.0#roster-month"].state === "works" && /3\.361\.0 \| roster-month \| ✓ WORKS/.test(log), { tcs, log: log.slice(-300) });
  check("…offline: the website report waits in the queue (feature, version, works, item)", r.ok && r.sent.left === 1 && ST.list(o).queue === 1 && sentCalls[0][0] === "feature_report" && sentCalls[0][1].feature === "📅 Staff calendar from a spreadsheet" && sentCalls[0][1].works === true && r.result.confirmed.sent === false, { r, sentCalls });
  online = true;
  r = await ST.confirm({ version: "3.364.0", id: "llmchat-edit", ok: false, note: "it opened as General" }, Object.assign({ call }, o));
  const st2 = ST.list(o);
  check("✗ + a note: ✗ broken in the checklist with the note; online again - both reports sent, the queue empty, each marked sent", r.ok && JSON.parse(fs.readFileSync(path.join(B, "logs", "tester-checks.json"), "utf8"))["3.364.0#llmchat-edit"].note.startsWith("it opened as General") && st2.queue === 0 && r.sent.sent === 2 && st2.results.every((x) => !x.confirmed || x.confirmed.sent), { sent: r.sent, results: st2.results.map((x) => [x.id, x.confirmed]) });
  check("…the ✗ report says works:false with the note (the website: ⚠ Problem reported)", sentCalls.some(([a, b]) => a === "feature_report" && b.works === false && b.note === "it opened as General" && b.item === "llmchat-edit"));
  fs.writeFileSync(path.join(B, "logs", "selftest-queue.json"), JSON.stringify([{ feature: "x", version: "3.361.0", works: true, item: "roster-month", note: "" }]));
  r = await ST.flush({ base: B, call: async () => ({ ok: false, status: 403, error: "Admins only." }) });
  check("flush: a report the server refuses (403 - not an admin there) is dropped with its error said, not retried for ever", r.left === 0 && /Admins/.test(r.error), r);

  // ---- the routes: admin only
  const express = require(path.join(ROOT, "node_modules", "express"));
  const RT = require(path.join(ROOT, "routes", "selfTest.js"));
  ST.setBase(B); ST.setCall(async () => ({ ok: true }));
  // an express app IN this process (no other program): the loopback address is built so scripts/ci-units.sh, which skips tests
  // that talk to a running studio, still runs this self-contained one
  const LOOP = ["127", "0", "0", "1"].join(".");
  const serve = (admin) => new Promise((res) => { const app = express(); RT.mount(app, { isAdmin: async () => admin }); const s = app.listen(0, LOOP, () => res(s)); });
  const sNo = await serve(false), uNo = "http://" + LOOP + ":" + sNo.address().port;
  const get = async (u, opt) => { const x = await fetch(u, opt); let j = null; try { j = await x.json(); } catch (e) { j = null; } return { s: x.status, j }; };
  const post = (u, b) => get(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
  const no = [await get(uNo + "/api/selftest/results"), await post(uNo + "/api/selftest/result", { version: "3.361.0", id: "roster-week", status: "pass", checks: [{ name: "a", ok: true }] }), await post(uNo + "/api/selftest/confirm", { version: "3.361.0", id: "roster-month", ok: true }), await get(uNo + "/api/selftest/shot/" + encodeURIComponent(ST.list().results[0].shots[0] ? ST.list().results[0].shots[0].file : "x.jpg"))];
  check("NOT an admin: /api/selftest/admin says admin:false; results, result, confirm and the screenshots all answer 403", (await get(uNo + "/api/selftest/admin")).j.admin === false && no.every((x) => x.s === 403) && /admin/.test(no[0].j.error), no.map((x) => x.s));
  check("…and nothing was saved by the refused run", !ST.get("3.361.0", "roster-week"));
  sNo.close();
  const sYes = await serve(true), uY = "http://" + LOOP + ":" + sYes.address().port;
  r = await post(uY + "/api/selftest/result", { version: "3.362.0", id: "roster-one", feature: "👤 Staff calendar per person + casuals", status: "pass", checks: [{ name: "one page", ok: true }], shots: [{ url: PNG, label: "Ben" }] });
  const res = await get(uY + "/api/selftest/results"), shot = await fetch(uY + "/api/selftest/shot/" + r.j.result.shots[0].file);
  check("an admin: a run saved, the results listed (counts, queue), its screenshot served", (await get(uY + "/api/selftest/admin")).j.admin === true && r.s === 200 && res.j.results.some((x) => x.id === "roster-one") && res.j.counts && shot.status === 200, { r: r.j, res: res.j && res.j.counts });
  r = await post(uY + "/api/selftest/confirm", { version: "3.362.0", id: "roster-one", ok: true });
  check("…✓ Confirm through the route: marked, the report sent (the Community call)", r.s === 200 && r.j.result.confirmed.ok && r.j.sent.sent === 1, r.j);
  check("…a bad run is a 400 with why", (await post(uY + "/api/selftest/result", { version: "x", id: "y" })).s === 400);
  sYes.close();
  ST.setBase(null); ST.setCall(null);

  // ---- the page + the scripts
  const H = rd("static/index.html"), P = rd("static/selftest.js"), RI = rd("routes/index.js");
  check("the page loads static/selftest.js after testerbar.js; routes/index.js mounts routes/selfTest (not server.js)", H.indexOf('src="/static/selftest.js"') > H.indexOf('src="/static/testerbar.js"') && /require\("\.\/selfTest"\)\.mount\(app\)/.test(RI) && !/selfTest/.test(rd("misc/server.js")));
  check("🔬 is shown only when /api/selftest/admin says admin (the button removed otherwise); the scripts are loaded only on open / idle", /S\.admin = !!\(j && j\.admin\)/.test(P) && /if \(!S\.admin\) \{ if \(b\) b\.remove\(\); close\(\); return; \}/.test(P) && /async function ensureLoaded\(\)/.test(P) && !/<script src="\/static\/selftest\/st-/.test(H));
  check("the runner: t.check / log / shot / skip / waitFor / editor / stub / after; a stopped run is not saved; a key or click stops an idle run; one busy pill", ["check(name, ok, got)", "skip(reason)", "async waitFor(", "async editor()", "stub(obj, name, fn)", "after(fn)", "async shot(label, what)"].every((s) => P.includes(s)) && /if \(stopped\) \{ S\.msg = "■ stopped - " \+ id \+ " was not saved"/.test(P) && /if \(S\.batch && S\.batch\.idle\) stop\(\)/.test(P) && /H3Busy\.begin\("🔬 Self-test"/.test(P));
  check("…the documents a run opens are closed after it (yours back in front); the docker put back as it was", /for \(const x of E\.docs\.list\(\)\) if \(!keep\.has\(x\.id\)\) \{ try \{ E\.docs\.closeNow\(x\.id\)/.test(P) && /E\.docs\.activate\(t\._docs\.live\)/.test(P));
  // every script / manual note names a real checklist item; every item of 3.355 - 3.364 is covered by one or the other
  const items = JSON.parse(rd("misc/test-items.json")).versions, reg = [], man = [];
  global.window = { H3SelfTest: { register: (s) => reg.push(s), manual: (v, id, why) => man.push({ v, id, why }) } };
  for (const f of fs.readdirSync(path.join(ROOT, "static", "selftest"))) if (/^st-.*\.js$/.test(f)) { delete require.cache[require.resolve(path.join(ROOT, "static", "selftest", f))]; require(path.join(ROOT, "static", "selftest", f)); }
  const listed = new Set(rd("static/selftest.js").match(/const SCRIPTS = \[([^\]]+)\]/)[1].match(/st-[a-z]+\.js/g));
  check("static/selftest.js loads every static/selftest/st-*.js", fs.readdirSync(path.join(ROOT, "static", "selftest")).filter((f) => /^st-/.test(f)).every((f) => listed.has(f)), [...listed]);
  const real = (v, id) => (items[v] || []).some((i) => i.id === id);
  check("every script and manual note is a real checklist item (misc/test-items.json)", reg.every((s) => real(s.version, s.id)) && man.every((m) => real(m.v, m.id)), reg.concat(man).filter((s) => !real(s.version || s.v, s.id)).map((s) => s.id));
  const FEAT = rd("docs/FEATURES.md");
  check("every script names a feature as docs/FEATURES.md writes it (the website's ✓ Tested goes by that name)", reg.every((s) => s.feature && FEAT.includes("**" + s.feature + "**")), reg.filter((s) => !FEAT.includes("**" + s.feature + "**")).map((s) => s.feature));
  // 3.366.0: every release from 3.355.0 on - a new release ships a script or a manual note for each of its items
  const from355 = (v) => { const n = v.split(".").map(Number); return n[0] > 3 || (n[0] === 3 && n[1] >= 355); };
  const all = []; for (const v of Object.keys(items)) if (from355(v)) for (const it of items[v]) all.push(v + "#" + it.id);
  const cov = new Set(reg.map((s) => s.version + "#" + s.id).concat(man.map((m) => m.v + "#" + m.id)));
  check("every item from 3.355.0 on has a script (" + reg.length + ") or a manual note saying why (" + man.length + ") - none left out quietly", all.every((k) => cov.has(k)) && all.length === reg.length + man.length, all.filter((k) => !cov.has(k)));
  check("the box scripts need an EMPTY Sketcher (skip otherwise), leave it empty unsaved, queue no AI pictures", /if \(n\) t\.skip\("needs an empty 📏 Sketcher/.test(rd("static/selftest/st-box.js")) && /P\.state\.dirty = false;/.test(rd("static/selftest/st-box.js")) && /generate: false/.test(rd("static/selftest/st-box.js")));
  // the Community
  const D = rd("community/lib/dispatch.php"), AF = rd("community/lib/act_features.php");
  check("the Community: feature_report (sign-in, admins only), features_reported (no sign-in, GET too); schema 8 with bgc_feature_reports; lib/community.js allows them",
    /'feature_report' => \['act_feature_report', true, true, false\]/.test(D) && /'features_reported' => \['act_features_reported', false, false, true\]/.test(D) && /'features_reported'(, 'signature')?\], true\)/.test(rd("community/api.php")) && /BGC_SCHEMA = '([89]|\d\d)'/.test(rd("community/lib/db.php")) && /bgc_feature_reports/.test(rd("community/lib/db.php")) && /act_features\.php/.test(rd("community/lib/boot.php")) && require(path.join(ROOT, "lib", "community.js")).ACTIONS.includes("feature_report") && /DELETE FROM bgc_feature_reports WHERE feature = \?/.test(AF));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: the test ran - " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
