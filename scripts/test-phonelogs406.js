#!/usr/bin/env node
/* bitGen Studio — 3.406.0 unit tests: 💬 TEXTS + 📞 THE CALL LOG FROM THE PHONE, KEPT ON THE PC. lib/phoneLogs.js (pure + its store in a
 * temp folder), routes/phoneLogs.js, Sam alone told (lib/characterMind.js), the app's www/lib/logsync.js (pure), static/phonelogs.js (pure),
 * the plugin + manifest + settings switch (source). The plugin's compile: scripts/test-phonelogs406-java.js (by hand - it runs javac). */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const L = require(path.join(ROOT, "lib", "phoneLogs.js"));
const LS = require(path.join(ROOT, "mobile", "www", "lib", "logsync.js"));
const PL = require(path.join(ROOT, "static", "phonelogs.js"));
const NOW = new Date(2026, 11, 16, 12, 0).getTime(), H = 3600e3;

check("numKey: 0412 345 678 and +61 412 345 678 are one person; a name stays a name", L.numKey("0412 345 678") === L.numKey("+61 412-345-678") && L.numKey("Telstra") === "telstra");
check("cleanSms: id + time needed; sent = out, the rest in; control characters out", L.cleanSms({ id: 5, addr: "0412", body: "hi\u0007", at: NOW, type: "2" }).box === "out" && L.cleanSms({ id: 5, at: NOW }).box === "in" && L.cleanSms({ id: 5, body: "a\u0007b", at: NOW }).body === "a b" && L.cleanSms({ id: 5 }) === null && L.cleanSms({ at: NOW }) === null);
check("cleanCall: Android's type numbers -> kinds (3 missed, 2 out, 5 rejected), a duration in seconds", L.cleanCall({ id: 1, at: NOW, type: 3 }).kind === "missed" && L.cleanCall({ id: 1, at: NOW, type: "2", dur: "61.4" }).kind === "out" && L.cleanCall({ id: 1, at: NOW, type: 5 }).kind === "rejected" && L.cleanCall({ id: 1, at: NOW, type: 2, dur: 61.4 }).dur === 61);
const m = L.mergeList([{ id: "a", at: 2 }, { id: "b", at: 1 }], [{ id: "a", at: 2, read: true }, { id: "c", at: 3 }, null]);
check("mergeList: by id (a newer copy wins), oldest first, added counts only new ones", m.added === 1 && m.list.map((x) => x.id).join() === "b,a,c" && m.list[1].read === true);
const sms = [
  { id: "1", addr: "+61 412 345 678", name: "Lili", body: "dinner at 7?", at: NOW - 3 * H, box: "in", read: true },
  { id: "2", addr: "0412345678", name: "", body: "yes, see you", at: NOW - 2 * H, box: "out", read: true },
  { id: "3", addr: "0412 345 678", name: "Lili", body: "bring bread", at: NOW - H, box: "in", read: false },
  { id: "4", addr: "Telstra", name: "", body: "Your bill is ready", at: NOW - 30 * H, box: "in", read: false }];
const T = L.threadsOf(sms);
check("threadsOf: one conversation per person (whatever the number's shape), newest first, its name, unread count, last message", T.length === 2 && T[0].name === "Lili" && T[0].count === 3 && T[0].unread === 1 && T[0].last.body === "bring bread" && T[1].addr === "Telstra", T);
check("…🔎 a word inside a message finds its conversation; a name finds it too", L.threadsOf(sms, "bill").length === 1 && L.threadsOf(sms, "lili").length === 1 && L.threadsOf(sms, "zzz").length === 0);
const calls = [{ id: "c1", num: "0412345678", name: "Lili", at: NOW - 5 * H, dur: 125, kind: "in" }, { id: "c2", num: "0299998888", name: "", at: NOW - H, dur: 0, kind: "missed" }];
check("callsOf: newest first; a kind; a name / number", L.callsOf(calls).map((c) => c.id).join() === "c2,c1" && L.callsOf(calls, { kind: "missed" }).length === 1 && L.callsOf(calls, { q: "lili" }).length === 1);
check("asks: texts / messages / missed calls / who rang - yes; \"call it a day\" alone too (a call word); a photo question - no", L.asks("any texts from Lili?") && L.asks("who rang this morning") && L.asks("missed calls?") && !L.asks("make a picture of a cat"));
const cl = L.contextLines({ sms, calls }, "what did Lili say?", NOW);
check("contextLines: the last 7 days as lines - who, when, unread, your own texts as Tim ->; calls with minutes", cl.sms.length === 4 && /from Telstra \(unread\)/.test(cl.sms[0]) && /from Lili \(unread\): bring bread/.test(cl.sms[3]) && /\] Tim -> 0412345678: yes, see you$/.test(cl.sms[2]) && /missed call from 0299998888/.test(cl.calls[1]) && /call from Lili \(2 min\)/.test(cl.calls[0]), cl);

(async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "bg406-"));
  try {
    L.setDir(D);
    const r1 = L.merge("app", { sms: sms.map((x) => Object.assign({}, x, { type: x.box === "out" ? 2 : 1 })), calls: calls.map((c) => Object.assign({ type: c.kind === "missed" ? 3 : 1 }, c)) }, NOW);
    check("merge: kept in <phone dir>/logs-app.json; added / total / since (the newest of each)", r1.ok && r1.added.sms === 4 && r1.total.calls === 2 && r1.since.sms === NOW - H && r1.since.calls === NOW - H && fs.existsSync(path.join(D, "logs-app.json")), r1);
    const r2 = L.merge("app", { sms: [{ id: "3", addr: "0412 345 678", name: "Lili", body: "bring bread", at: NOW - H, type: 1, read: true }] }, NOW);
    check("…again with one already there: nothing added, its newer copy kept (read now)", r2.added.sms === 0 && L.threads("app")[0].unread === 0);
    let e1 = null; try { L.merge("app", { sms: "x" }); } catch (e) { e1 = e; }
    check("…not a list: refused", e1 && e1.status === 400);
    check("thread: one person's texts, oldest first", L.thread("app", "0412345678").map((x) => x.id).join() === "1,2,3");
    check("contextBlock: only when asked about texts / calls, and private", /TIM'S PHONE/.test(L.contextBlock("any new texts?", { now: NOW })) && /never repeat them to anyone else/.test(L.contextBlock("who called?", { now: NOW })) && L.contextBlock("draw a cat", { now: NOW }) === "");
    // routes
    const Hs = {}; require(path.join(ROOT, "routes", "phoneLogs.js")).mount({ get: (p, ...f) => { Hs["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { Hs["POST " + p] = f[f.length - 1]; }, delete: (p, ...f) => { Hs["DELETE " + p] = f[f.length - 1]; } });
    const call = (k, req) => new Promise((res) => Hs[k](Object.assign({ query: {}, body: {}, params: {} }, req), { status(c) { this.c = c; return this; }, json(j) { res(Object.assign({ code: this.c || 200 }, j)); } }));
    check("routes: POST /api/phone/app/logs, GET since / logs / thread / calls, DELETE logs", ["POST /api/phone/app/logs", "GET /api/phone/app/logs/since", "GET /api/phone/logs", "GET /api/phone/logs/thread", "GET /api/phone/logs/calls", "DELETE /api/phone/logs"].every((k) => Hs[k]));
    const fr = await call("POST /api/phone/app/logs", { finder: "finder1", body: { sms: [] } });
    check("…a 📟 finder's key may not send texts (403)", fr.code === 403, fr);
    const g = await call("GET /api/phone/logs", { query: { q: "" } });
    check("…GET /api/phone/logs: state + conversations + calls", g.state.sms === 4 && g.threads.length === 2 && g.calls.length === 2, g);
    const RI = rd("routes", "index.js");
    check("…mounted before routes/phone.js (its DELETE /api/phone/:id would take /api/phone/logs)", RI.indexOf('require("./phoneLogs").mount(app)') > 0 && RI.indexOf('require("./phoneLogs").mount(app)') < RI.indexOf('require("./phone").mount(app)'));
    const del = await call("DELETE /api/phone/logs", {});
    check("🗑 DELETE: forgotten on the PC (since back to 0 - the phone sends everything again)", del.ok && !fs.existsSync(path.join(D, "logs-app.json")) && L.state("app").since.sms === 0);
    // Sam only
    const CM = rd("lib", "characterMind.js");
    check("lib/characterMind.js: the texts block goes in only for the assistant (inside if (A) - Sam), and only when asked (contextBlock)", /if \(A\) \{ try \{ const pb = \(x\.phoneBlock \|\| require\("\.\/phoneLogs"\)\.contextBlock\)\(text, \{ now: x\.now \}\); if \(pb\) sys \+= "\\n\\n" \+ pb; \}/.test(CM));
    const M = require(path.join(ROOT, "lib", "characterMind.js")), Ch = require(path.join(ROOT, "lib", "characters.js")), A = require(path.join(ROOT, "lib", "assistantCal.js"));
    const SAM = "Logs406 Sam", KEV = "Logs406 Kevin"; let seenSam = "", seenKev = "";
    try {
      A.ensure(undefined, SAM, { sam: true }); Ch.writeProfile(Object.assign({}, Ch.readProfile(SAM), { llm_file: "stand-in.gguf" }));
      Ch.writeProfile(Object.assign(Ch.blank(KEV), { name: KEV, llm_file: "stand-in.gguf" }));
      const pb = () => "TIM'S PHONE (test): from Lili: bring bread";
      await M.talk(require(path.join(ROOT, "lib", "core.js")), { name: SAM, text: "any texts from Lili?", turns: [], phoneBlock: pb, mailInbox: () => [], complete: async (o) => { seenSam = o.messages[0].content; return { ok: true, text: "Lili says bring bread." }; } });
      await M.talk(require(path.join(ROOT, "lib", "core.js")), { name: KEV, text: "any texts from Lili?", turns: [], phoneBlock: pb, complete: async (o) => { seenKev = o.messages[0].content; return { ok: true, text: "No idea." }; } });
      check("Sam is told her boss's texts when asked; Kevin (another character) never", /TIM'S PHONE \(test\)/.test(seenSam) && !/TIM'S PHONE/.test(seenKev), { sam: /TIM'S PHONE/.test(seenSam), kev: /TIM'S PHONE/.test(seenKev) });
    } finally { for (const n of [SAM, KEV]) { try { Ch.remove(n); } catch (e) { /* gone */ } } }
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { L.setDir(""); try { fs.rmSync(D, { recursive: true, force: true }); } catch (e) { /* fine */ } }

  // the app
  const b = LS.batchOf([{ id: 7, addr: "0412", name: "Lili", body: "hi", at: "1765850000000", box: "out", read: 0 }], [{ id: 9, num: "02", at: 1765850000000, dur: "12", type: 3 }]);
  check("logsync batchOf: ids as text, times as numbers, Android's call type -> kind", b.sms[0].id === "7" && b.sms[0].at === 1765850000000 && b.sms[0].box === "out" && b.calls[0].kind === "missed" && b.calls[0].dur === 12);
  check("…sinceFrom: the PC's answer", JSON.stringify(LS.sinceFrom({ since: { sms: 5, calls: 6 } })) === '{"sms":5,"calls":6}' && JSON.stringify(LS.sinceFrom(null)) === '{"sms":0,"calls":0}');
  check("phonelogs (PC): durText / callLine", PL.durText(125) === "2 min 5 s" && PL.durText(40) === "40 s" && /^✗ 02 · .* · missed$/.test(PL.callLine({ kind: "missed", num: "02", at: NOW, dur: 0 }, NOW)));
  const AI = rd("mobile", "www", "index.html"), AJ = rd("mobile", "www", "app.js"), MF = rd("mobile", "android", "app", "src", "main", "AndroidManifest.xml"), MA = rd("mobile", "android", "app", "src", "main", "java", "au", "com", "tigerart", "bitgen", "MainActivity.java");
  check("the app: ⚙ Settings ▸ 💬 Texts + 📞 calls to the PC (unticked - no checked attribute), logsync.js loaded and mounted", /<input type="checkbox" id="logSyncOn">/.test(AI) && /lib\/logsync\.js/.test(AI) && /BGLogSync\.mount\(\{ api: api, kget: kget, kset: kset \}\)/.test(AJ));
  check("…the plugin registered; READ_SMS, READ_CALL_LOG, READ_CONTACTS in the manifest; no SEND_SMS / CALL_PHONE", /registerPlugin\(PhoneLogPlugin\.class\)/.test(MA) && /READ_SMS/.test(MF) && /READ_CALL_LOG/.test(MF) && /READ_CONTACTS/.test(MF) && !/SEND_SMS|CALL_PHONE|WRITE_SMS/.test(MF));
  check("the PC: phonelogs.js loaded after the phone docker", /<script src="\/static\/phonedock\.js"><\/script><script src="\/static\/phonelogs\.js"><\/script>/.test(rd("static", "index.html")));
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
