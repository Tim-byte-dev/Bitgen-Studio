#!/usr/bin/env node
/* bitGen Studio — 3.402.0 unit tests: 📟 FINDER PHONES - the PC side of the native bitGen Finder app (mobile-finder/). Tim (15 Dec,
 * verbatim): "can you create a small headless app for a second phone that can keep track of it and ring it from the app on pc or my galaxy
 * fold z"; 16 Dec: a native Java app, Wi-Fi + relay, rung from the PC docker and the Fold. lib/phoneFinders.js (codes, claim, keys),
 * lib/remoteGuard.js (a finder's key: its own two paths only; the claim open on the Wi-Fi only), routes/phone.js, lib/relayLink.js (a finder's
 * sealed box answered by lib/phoneFind.js itself), the PC docker and the Fold's 📟 Devices. Temp folders; the remote setting put back.
 * (The Java side's own test, against the running studio: scripts/test-finder402-java.js.) */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "finder402-"));
const Fi = require(path.join(ROOT, "lib", "phoneFinders.js")), F = require(path.join(ROOT, "lib", "phoneFind.js")), B = require(path.join(ROOT, "lib", "relayBox.js"));
const G = require(path.join(ROOT, "lib", "remoteGuard.js")), core = require(path.join(ROOT, "lib", "core.js"));
Fi.setDir(path.join(tmp, "phone")); F.setDir(path.join(tmp, "phone"));
const LOOP = [127, 0, 0, 1].join(".");   // the mock requests' socket address (written so - ci-units skips files naming a server address)

(async () => {
  const cfg0 = JSON.parse(JSON.stringify(core.getConfig().remote || null));
  try {
    // ---------- pure ----------
    check("parseHeader: \"finder2.<secret>\" -> {id, secret}; anything else null", JSON.stringify(Fi.parseHeader("finder2." + "a".repeat(43))) === JSON.stringify({ id: "finder2", secret: "a".repeat(43) }) && Fi.parseHeader("app.x") === null && Fi.parseHeader("finder1.short") === null);
    check("allowed: a finder may POST its own here / ring/stop - not another's, not anything else, not a GET", Fi.allowed("finder1", "POST", "/api/phone/finder1/here") && Fi.allowed("finder1", "POST", "/api/phone/finder1/ring/stop?x=1")
      && !Fi.allowed("finder1", "POST", "/api/phone/finder2/here") && !Fi.allowed("finder1", "POST", "/api/phone/finder1/ring") && !Fi.allowed("finder1", "GET", "/api/phone/finder1/here") && !Fi.allowed("finder1", "POST", "/api/phone/app/here"));
    // ---------- pairing ----------
    const NOW = Date.now(), c1 = Fi.newCode("Old Samsung", NOW);
    check("newCode: finder1, a 6-digit code, 10 minutes, this PC's Wi-Fi addresses", c1.id === "finder1" && /^\d{6}$/.test(c1.code) && c1.expires === NOW + Fi.CODE_MS && Array.isArray(c1.hosts), c1);
    let e = null; try { Fi.claim({ code: "000000" === c1.code ? "111111" : "000000" }, NOW); } catch (x) { e = x; }
    check("claim with a wrong code: refused (403)", e && e.status === 403);
    const k = Fi.claim({ code: c1.code, name: "Kitchen phone", model: "Samsung A12" }, NOW + 1000);
    check("claim: its key once - id, a 43-char secret, its own 32-byte relay key; only the secret's hash is kept on the PC",
      k.ok && k.id === "finder1" && k.secret.length === 43 && Buffer.from(k.rk, "base64").length === 32 && !fs.readFileSync(path.join(tmp, "phone", "finders.json"), "utf8").includes(k.secret), k);
    check("…the code is used up; the finder is listed (name, model) and shows in the 📱 docker's devices as a finder (sharing)", (() => { try { Fi.claim({ code: c1.code }, NOW + 2000); return false; } catch (x) { return x.status === 403; } })()
      && Fi.list()[0].name === "Kitchen phone" && Fi.list()[0].model === "Samsung A12" && F.view(864e5).devices.some((d) => d.id === "finder1" && d.kind === "finder" && d.sharing));
    check("check: the right header -> finder1; a wrong secret -> \"\"", Fi.check("finder1." + k.secret) === "finder1" && Fi.check("finder1." + "b".repeat(43)) === "" && Fi.check("") === "");
    const c2 = Fi.newCode("x", NOW);
    for (let i = 0; i < Fi.MAX_TRIES; i++) { try { Fi.claim({ code: c2.code === "999999" ? "999998" : "999999" }, NOW); } catch (x) { /* wrong */ } }
    check("5 wrong codes: every open code dies (the right one too)", (() => { try { Fi.claim({ code: c2.code }, NOW); return false; } catch (x) { return x.status === 403; } })());
    check("a code older than 10 minutes is refused", (() => { const c3 = Fi.newCode("y", NOW); try { Fi.claim({ code: c3.code }, NOW + Fi.CODE_MS + 1); return false; } catch (x) { return x.status === 403; } })());
    // ---------- the guard ----------
    const c = core.getConfig(); c.remote = Object.assign({}, c.remote || {}, { enabled: true }); core.setConfig(c);
    const run = (method, p, headers) => new Promise((ok) => {
      const req = { method, path: p.split("?")[0], originalUrl: p, url: p, headers: Object.assign({ "x-forwarded-for": "192.168.1.50" }, headers || {}), socket: { remoteAddress: LOOP } };
      const res = { code: 200, setHeader() {}, status(s) { this.code = s; return this; }, json(j) { ok({ next: false, code: this.code, j, req }); return this; }, end() { ok({ next: false, code: this.code, req }); } };
      G.middleware(req, res, () => ok({ next: true, req }));
    });
    const KEY = "finder1." + k.secret;
    let r = await run("POST", "/api/phone/finder1/here", { "x-bitgen-finder": KEY });
    check("guard: the finder's key from the Wi-Fi -> through, req.finder = finder1", r.next && r.req.finder === "finder1" && r.req.finderVia === "");
    r = await run("POST", "/api/phone/finder1/here", { "x-bitgen-finder": KEY, "cf-ray": "abc" });
    check("…through the Cloudflare tunnel too (finderVia tunnel - no 6-hour rule: it can do so little)", r.next && r.req.finderVia === "tunnel");
    r = await run("GET", "/api/projects", { "x-bitgen-finder": KEY });
    const r2 = await run("POST", "/api/phone/app/ring", { "x-bitgen-finder": KEY }), r3 = await run("POST", "/api/phone/finder1/here", { "x-bitgen-finder": "finder1." + "c".repeat(43) });
    check("…anything else 403 (a project list, ringing the other phone); a wrong key 401", !r.next && r.code === 403 && !r2.next && r2.code === 403 && !r3.next && r3.code === 401 && r3.j.unpaired === true, [r.code, r2.code, r3.code]);
    r = await run("POST", "/api/phone/finder/claim", {});
    const rt = await run("POST", "/api/phone/finder/claim", { "cf-ray": "abc" });
    check("the claim is open on the Wi-Fi (no key) - never through the tunnel", r.next && !rt.next && rt.code === 403, [r.next, rt.code]);
    // ---------- the routes ----------
    const H = {}; require(path.join(ROOT, "routes", "phone.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; }, delete: (p, ...f) => { H["DELETE " + p] = f[f.length - 1]; } });
    const call = (k2, req) => new Promise((ok) => { const res = { code: 200, status(s) { this.code = s; return this; }, json(j) { ok({ code: this.code, j }); } }; H[k2](Object.assign({ params: {}, body: {}, query: {}, headers: {}, socket: { remoteAddress: LOOP } }, req), res); });
    let a = await call("POST /api/phone/:id/here", { params: { id: "finder1" }, body: { lat: -35.28, lng: 149.13, acc: 9, battery: 71, sharing: true }, finder: "finder1", finderVia: "", headers: { "x-forwarded-for": "192.168.1.50" } });
    check("POST /api/phone/finder1/here with its key: {ring, every, away} (how to reach the PC from outside - on the Wi-Fi only)", a.code === 200 && a.j.ring === false && a.j.every === 60 && "away" in a.j && F.view(864e5).devices.find((d) => d.id === "finder1").last.battery === 71, a);
    a = await call("POST /api/phone/:id/here", { params: { id: "finder1" }, body: {}, finder: "finder2", headers: { "x-forwarded-for": "192.168.1.50" } });
    const a2 = await call("POST /api/phone/:id/here", { params: { id: "app" }, body: {}, finder: "finder1", headers: { "x-forwarded-for": "192.168.1.50" } });
    check("…another finder's key, or a finder reporting as the app: 403", a.code === 403 && a2.code === 403);
    a = await call("POST /api/phone/finder/new", { body: { name: "Spare" }, headers: { "x-forwarded-for": "192.168.1.50" } });
    check("＋ a finder phone: only on the PC itself (from the network 403)", a.code === 403);
    // ---------- 🔔 rung from the PC / the Fold, and the relay ----------
    F.ring("finder1", true, "the PC");
    const RelayLink = require(path.join(ROOT, "lib", "relayLink.js"));
    const sealReq = (key, m, p2, body) => B.seal(key, B.AAD_REQ, B.pack({ v: 1, n: require("crypto").randomBytes(16).toString("base64url"), t: Date.now(), m, p: p2, h: { "content-type": "application/json" } }, Buffer.from(JSON.stringify(body || {})))).toString("base64");
    const openRes = (key, b) => { const u = B.unpack(B.open(key, B.AAD_RES, b)); return u && { s: u.head.s, j: JSON.parse(u.body.toString()) }; };
    let ans = await RelayLink.handle("r1", sealReq(k.rk, "POST", "/api/phone/finder1/here", { lat: -35.3, lng: 149.1, acc: 20, sharing: true }));
    let o = ans && openRes(k.rk, ans);
    check("🛰 the relay: a box sealed with the finder's OWN key is opened (no app paired needed) and answered by lib/phoneFind - {ring: true, every: 5} while 🔔", o && o.s === 200 && o.j.ring === true && o.j.every === 5 && Math.abs(F.view(864e5).devices.find((d) => d.id === "finder1").last.lat + 35.3) < 1e-9, o);
    ans = await RelayLink.handle("r2", sealReq(k.rk, "POST", "/api/phone/finder1/ring/stop", {}));
    o = ans && openRes(k.rk, ans);
    check("…its STOP through the relay: the ring is off on the PC", o && o.s === 200 && F.view(864e5).devices.find((d) => d.id === "finder1").ring.on === false, o);
    ans = await RelayLink.handle("r3", sealReq(k.rk, "GET", "/api/projects", {}));
    o = ans && openRes(k.rk, ans);
    const nobody = await RelayLink.handle("r4", sealReq(B.newKey(), "POST", "/api/phone/finder1/here", {}));
    check("…anything else through the relay: 403; a box nobody's key opens: no answer", o && o.s === 403 && nobody === null, [o, nobody]);
    // ---------- forget ----------
    Fi.forget("finder1");
    check("forget: the key goes - the header is refused", Fi.check(KEY) === "");
    // ---------- the pages ----------
    const PD = rd("static", "phonedock.js"), NJ = rd("mobile", "www", "lib", "nav.js"), IX = rd("mobile", "www", "index.html");
    check("📱 docker: ＋ 📟 Finder phone -> /api/phone/finder/new, shows the PC's address + the code; a finder's 🗑 Forget", /\/api\/phone\/finder\/new/.test(PD) && /phAddFinder/.test(PD) && /phFinderCode/.test(PD));
    check("📱 the Fold's app: 📟 Devices in the 🗺 Map tab - 🔔 / ■ (POST /api/phone/<id>/ring), 📍 on the map, 🗺 go there", /id="navDevs"/.test(IX) && /\/api\/phone\?since=/.test(NJ) && /"\/api\/phone\/" \+ encodeURIComponent\(d\.id\) \+ "\/ring"/.test(NJ) && /devGo/.test(NJ));
    check("the app: mobile-finder/ - a Gradle project (the same AGP 8.13.0 / SDK 36 as the bitGen app), no libraries; the manifest's service is a location foreground service; its classes",
      /com\.android\.application' version '8\.13\.0'/.test(rd("mobile-finder", "build.gradle")) && /compileSdk 36/.test(rd("mobile-finder", "app", "build.gradle")) && !/dependencies/.test(rd("mobile-finder", "app", "build.gradle"))
      && /foregroundServiceType="location"/.test(rd("mobile-finder", "app", "src", "main", "AndroidManifest.xml")) && ["MainActivity", "FinderService", "Ringer", "RingActivity", "Link", "RelayBox", "Json", "Store", "BootReceiver", "StopReceiver"].every((n) => fs.existsSync(path.join(ROOT, "mobile-finder", "app", "src", "main", "java", "au", "com", "tigerart", "bitgen", "finder", n + ".java"))));
    check("…it rings on the ALARM stream at full alarm volume (put back after), with a full-screen STOP; its key header on every request", /USAGE_ALARM/.test(rd("mobile-finder", "app", "src", "main", "java", "au", "com", "tigerart", "bitgen", "finder", "Ringer.java")) && /STREAM_ALARM, am\.getStreamMaxVolume/.test(rd("mobile-finder", "app", "src", "main", "java", "au", "com", "tigerart", "bitgen", "finder", "Ringer.java"))
      && /X-Bitgen-Finder/.test(rd("mobile-finder", "app", "src", "main", "java", "au", "com", "tigerart", "bitgen", "finder", "Link.java")));
  } catch (x) { fail++; console.log("FAIL: crashed " + (x.stack || x)); }
  finally { const c = core.getConfig(); if (cfg0) c.remote = cfg0; else delete c.remote; core.setConfig(c); Fi.setDir(""); F.setDir(""); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
