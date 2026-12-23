#!/usr/bin/env node
/* bitGen Studio 3.520.0 against the RUNNING app (+ a real browser): 🎞 THE SLIDES' AUDIT - with the mouse and the keys.
 * Tim (23 Dec): "please audit slides". Each check is a fault that was there before (they fail on 3.519.0). No Playwright = SKIP. */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", SHOTS = process.env.H3_SHOTS || "";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), cx = await b.newContext({ viewport: { width: 1900, height: 1100 }, permissions: ["clipboard-read", "clipboard-write"] }), p = await cx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, x) => p.evaluate(f, x), key = (k) => p.keyboard.press(k), wait = (n) => p.waitForTimeout(n || 150);
  const deck = () => ev(() => JSON.parse(JSON.stringify(window.H3Slides.deck()))), cur = async () => { const i = await ev(() => window.H3Slides.St.cur); return (await deck()).slides[i]; };
  const sp = (x, y) => ev(([x, y]) => { const st = document.getElementById("slStage").getBoundingClientRect(), k = window.H3Slides.St.scale; return [st.left + x * k, st.top + y * k]; }, [x, y]);
  const click = async (x, y, o) => { const a = await sp(x, y); await p.mouse.click(a[0], a[1], o); await wait(120); }, dbl = async (x, y) => { const a = await sp(x, y); await p.mouse.dblclick(a[0], a[1]); await wait(160); };
  const drag = async (x0, y0, x1, y1, before) => { const a = await sp(x0, y0), c = await sp(x1, y1); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, { steps: 4 }); await p.mouse.move(c[0], c[1], { steps: 4 }); if (before) await before(); await p.mouse.up(); await wait(150); };
  const btn = async (id) => { await p.click("#" + id); await wait(150); };
  const T = (id, x, y, w, h, text, st, more) => Object.assign({ id, type: "text", x, y, w, h, text, st: st || { size: 28 } }, more || {});
  /** a deck of slides given as their items */
  const load = async (slides, more, name) => { await ev(([slides, more, name]) => { const H = window.H3Slides; document.querySelectorAll("#slDataBox, .slmenu").forEach((x) => x.remove()); if (H.St.edit) H.endEdit(true); H.load(Object.assign({ theme: "plain", slides: slides.map((s, i) => (Array.isArray(s) ? { id: "s" + i, layout: "blank", items: s } : Object.assign({ id: "s" + i }, s))), media: {} }, more || {}), name || "Audit520"); }, [slides, more, name]); await wait(250); };
  const asks = () => ev(() => { const d = [...document.querySelectorAll("dialog[open]")].pop(); return d ? d.textContent.replace(/\s+/g, " ").slice(0, 300) : ""; });
  const answer = async (yes) => { await ev((yes) => { const d = [...document.querySelectorAll("dialog[open]")].pop(); if (!d) return; const B = [...d.querySelectorAll("button")].filter((x) => x.offsetParent), c = B.find((x) => (yes ? /^(ok|yes|replace|leave|delete)/i : /^(cancel|no|keep)/i).test(x.textContent.trim())); (c || B[yes ? B.length - 1 : 0]).click(); }, yes); await wait(300); };
  const msg = () => ev(() => document.getElementById("slMsg").textContent);
  const T0 = "S520 " + process.pid, made = new Set();
  const run = async (name, fn) => { try { await fn(); } catch (e) { check(name + " (it stopped)", false, String(e.message || e).slice(0, 300)); await key("Escape").catch(() => {}); await p.mouse.up().catch(() => {}); await ev(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); document.querySelectorAll(".slmenu, #slDataBox, #slAiBox").forEach((m) => m.remove()); }).catch(() => {}); } };
  const api = (m, u, body) => ev(async ([m, u, body]) => { const r = await fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, u, body]);
  try {
    await p.addInitScript(() => { try { if (!sessionStorage.getItem("s520")) { sessionStorage.setItem("s520", "1"); localStorage.removeItem("h3.g.slidesdock"); localStorage.removeItem("h3.slides.draft"); localStorage.removeItem("h3.slides.clip"); } } catch (e) { /* fine */ } });
    const open = async () => {
      await p.goto(URL_, { waitUntil: "domcontentloaded" });
      await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Slides && window.SlideCore && window.H3SlideData && window.H3SlideShow && document.getElementById("tX_slidesdock"), null, { timeout: 60000 }); await wait(1000);
      await ev(() => { const d = document.getElementById("slidesdock"); if (d.classList.contains("dockgone")) document.getElementById("tX_slidesdock").click(); if (d.classList.contains("collapsed")) toggleCollapse("slidesdock"); }); await wait(500);
      await ev(() => { document.querySelectorAll(".h3fp.dfm-float, #promptdock").forEach((d) => { if (d.style.display !== "none") d.style.display = "none"; }); const d = document.getElementById("slidesdock"); d.style.cssText += ";position:fixed;left:10px;top:60px;width:1780px;height:960px;z-index:9000"; }); await wait(600);
    };
    await open();

    /* ---- undo */
    await run("undo a brand", async () => {
      await load([[T("a", 100, 100, 400, 80, "x")]], { theme: "brand", brand: { name: "One", bg: "#ffffff", title: "#111111", text: "#222222", accent: "#ff0000", accent2: "#00ff00", font: "Arial", titleFont: "Arial" } });
      await ev(() => { const H = window.H3Slides; H.step(); H.deck().brand = Object.assign({}, H.deck().brand, { name: "Two", accent: "#0000ff" }); H.changed(); }); await btn("slUndo");
      check("Ctrl+Z after a brand change: the old brand's colours are back", (await deck()).brand.name === "One", (await deck()).brand);
    });
    await run("esc drag", async () => {
      await load([[T("a", 100, 100, 300, 80, "move me")]]); await click(200, 140);
      const u0 = await ev(() => window.H3Slides.St.undo.length); await drag(200, 140, 600, 400, async () => { await key("Escape"); });
      const s = await cur(); check("Esc in the middle of a drag puts the box back, with no undo step left", s.items[0].x === 100 && s.items[0].y === 100 && (await ev(() => window.H3Slides.St.undo.length)) === u0, s.items[0]);
    });
    await run("fresh box", async () => {
      await load([[]]); await btn("slAddText"); await wait(200); await p.keyboard.type("Hello"); await key("Escape"); await wait(150); await key("Control+z"); await wait(150);
      check("a new text box typed in = one step: Ctrl+Z takes all of it (it left an empty box nobody could see)", (await cur()).items.length === 0, (await cur()).items);
      await key("Control+y"); await wait(150); check("…Ctrl+Y brings it back with its words", ((await cur()).items[0] || {}).text === "Hello");
    });
    await run("arrow steps", async () => {
      await load([[T("a", 100, 100, 300, 80, "nudge")]]); await click(200, 140); for (let i = 0; i < 12; i++) await key("ArrowRight"); await key("Control+z"); await wait(150);
      check("a run of arrow keys = one undo step", (await cur()).items[0].x === 100, (await cur()).items[0].x);
    });
    await run("notes of two slides", async () => {
      await load([[T("a", 1, 1, 90, 60, "1")], [T("b", 1, 1, 90, 60, "2")]]); await p.click("#slNotes"); await p.keyboard.type("one"); await ev(() => window.H3Slides.go(1)); await wait(200); await p.keyboard.type("two"); await btn("slUndo");
      const d = await deck(); check("notes typed on two slides are two steps", d.slides[0].notes === "one" && !d.slides[1].notes, d.slides.map((s) => s.notes));
    });

    /* ---- typing */
    await run("keys while typing", async () => {
      await load([[T("a", 100, 100, 700, 300, "First\nSecond", { size: 28, bullets: true })]]); await dbl(200, 120); await key("Control+End"); await key("Tab"); await key("Escape"); await wait(200);
      check("Tab while typing moves the line in: a level with its own mark (–)", (await cur()).items[0].text === "First\n\tSecond" && (await ev(() => [...document.querySelectorAll("#slStage .bu")].map((x) => x.textContent).join())) === "•,–", [(await cur()).items[0].text]);
      await click(200, 120); await btn("slBul"); check("•≡ once more = 1. 2. 3.", (await cur()).items[0].st.bullets === "num" && (await ev(() => document.querySelector("#slStage .bu").textContent)) === "1.");
      await p.click("#slNotes"); await p.keyboard.type("n"); await key("F5"); await wait(300); check("F5 in the notes starts the show (it loaded the page again)", await ev(() => window.H3SlideShow.on)); await key("Escape"); await wait(300);
    });
    await run("shape text looks", async () => {
      await load([[{ id: "r", type: "shape", shape: "rect", x: 100, y: 100, w: 300, h: 200, text: "Words" }]]); await click(150, 130);
      check("a shape's words are centred - the bar says so", await ev(() => document.getElementById("slAC").classList.contains("on")));
      await btn("slVA"); check("⇕ on a shape moves its words at the first press (middle → bottom)", (await cur()).items[0].st.valign === "bottom", (await cur()).items[0].st);
      await load([[{ id: "r", type: "shape", shape: "rect", x: 100, y: 100, w: 300, h: 200, fill: "none", line: "#000000", lw: 3, text: "Seen" }]]);
      check("words in a shape with no fill can be read (they were white on white)", (await ev(() => getComputedStyle(document.querySelector("#slStage .tx")).color)) !== "rgb(255, 255, 255)");
    });
    await run("toggle many", async () => {
      await load([[T("a", 100, 100, 300, 80, "a", { size: 28, b: true }), T("b", 100, 300, 300, 80, "b")]]); await click(150, 120); await key("Control+a"); await wait(100); await btn("slB");
      const it = (await cur()).items; check("B on two boxes, one bold: both the same after it (each was turned round)", !!it[0].st.b === !!it[1].st.b, it.map((i) => i.st));
      await key("Control+z"); await wait(150); check("the keys work on the slide after a button (Ctrl+Z did nothing)", (await cur()).items[0].st.b === true && !(await cur()).items[1].st.b, (await cur()).items.map((i) => i.st));
    });
    await run("enter on a table", async () => {
      await load([[{ id: "t", type: "table", x: 100, y: 100, w: 600, h: 200, rows: [["A", "B"], ["1", "2"]] }]]); await click(200, 150); await key("Enter"); await wait(200);
      check("Enter on a table opens its editor (it put a text box over the cells)", await ev(() => !!document.getElementById("slDataBox") && !window.H3Slides.St.edit));
      for (let i = 0; i < 4; i++) await p.click('#slDataBox [data-g="r+"]'); await p.uncheck("#sldBand"); await p.click("#sldOk"); await wait(200);
      const t = (await cur()).items[0]; check("the editor's Banded rows box counts", t.band === false && t.head === true, t); check("rows added: the table grows, its last row is on the slide", t.rows.length === 6 && t.h > 400 && t.y + t.h <= 720, t);
      check("a table's own text size in the bar (it said 28 for 20)", (await ev(() => { window.H3Slides.St.sel = new Set(["t"]); window.H3Slides.paintNow(); return document.getElementById("slSize").value; })) === "20", await ev(() => [document.getElementById("slSize").value, document.activeElement.id, window.H3Slides.slide().items[0].st]));
    });

    /* ---- copy, paste */
    await run("clipboard", async () => {
      await load([[T("t", 77, 43, 1126, 115, "Big title", { size: 60, b: true }, { role: "title" })], [T("u", 77, 43, 1126, 115, "Other", { size: 44 }, { role: "title" })]], { theme: "bold" });
      await click(300, 100); await key("Control+c"); await wait(200); check("Ctrl+C puts the words on the clipboard for other programs", (await ev(() => navigator.clipboard.readText())) === "Big title", await ev(() => navigator.clipboard.readText().catch((e) => String(e))));
      await ev(() => window.H3Slides.go(1)); await wait(150); await ev(() => document.getElementById("slStageWrap").focus()); await key("Control+v"); await wait(250);
      const s = await cur(), n = s.items[1]; check("a copied title pasted on another slide looks the same (it lost its font and colour)", n && n.text === "Big title" && n.st.font === "Impact" && n.st.size === 60 && !n.role, s.items);
      await ev(() => navigator.clipboard.writeText("Name\tCity\nAnn\t\"Two\nlines\"")); await key("Control+v"); await wait(250); const t = (await cur()).items[2];
      check("cells copied in another program: a table (the old copied box came instead)", t && t.type === "table" && t.rows[1][1] === "Two\nlines" && t.rows.length === 2, t);
      await ev(() => navigator.clipboard.writeText("Just words\nsecond line")); await ev(() => { window.H3Slides.St.sel.clear(); window.H3Slides.paint(); }); await key("Control+v"); await wait(250); const w = (await cur()).items[3];
      check("words copied in another program: a text box", w && w.type === "text" && w.text === "Just words\nsecond line", w);
    });

    /* ---- the pointer */
    await run("resize", async () => {
      await load([[T("a", 400, 200, 300, 200, "box")]]); await click(500, 300); await drag(700, 300, 200, 300); const i = (await cur()).items[0];
      check("a side dragged past the other one stops there (the box turned over and moved away)", i.x === 400 && i.w <= 10, i);
      await load([[{ id: "l", type: "shape", shape: "line", x: 100, y: 100, w: 400, h: 20, lw: 4 }, { id: "k", type: "shape", shape: "rect", x: 0, y: 690, w: 1280, h: 30, lock: true }]]); await click(300, 110);
      check("a line has its two ends to pull (8 squares on top of each other before)", (await ev(() => document.querySelectorAll("#slStage .hd").length)) === 2);
      await click(600, 705); check("a locked item (a template's bar) lets the click through", (await ev(() => window.H3Slides.St.sel.size)) === 0);
      await click(600, 705, { button: "right" }); const m = await ev(() => (document.querySelector(".slmenu") || {}).textContent || ""); check("…right-click: 🔓 Unlock", /Unlock/.test(m), m);
      await key("Escape"); await wait(120); check("Esc closes a menu", !(await ev(() => document.querySelector(".slmenu"))));
      await dbl(900, 400); await p.keyboard.type("Here"); await key("Escape"); await wait(150); const h = (await cur()).items.find((x) => x.text === "Here"); check("double-click on an empty place: the text box is there (it came in the middle)", h && Math.abs(h.x - 900) < 30 && Math.abs(h.y - 376) < 40, h);
    });
    await run("list", async () => {
      await load(Array.from({ length: 30 }, (_, i) => [T("a", 100, 100, 600, 80, "Slide " + (i + 1))])); await wait(300);
      const kept = await ev(async () => { const a = [...document.querySelectorAll("#slList .th")]; a[5].dataset.mark = 1; const H = window.H3Slides; H.step(); H.slide().items[0].x += 5; H.changed(); await new Promise((r) => setTimeout(r, 400)); return !!document.querySelector('#slList .th[data-mark="1"]'); });
      check("a change on one slide does not draw the other 29 again", kept);
      await ev(() => { const l = document.getElementById("slList"); l.scrollTop = 0; }); const r = await ev(() => [...document.querySelectorAll("#slList .th")].slice(0, 3).map((t) => { const q = t.getBoundingClientRect(); return [q.x + 60, q.y + q.height / 2]; }));
      await p.mouse.move(r[0][0], r[0][1]); await p.mouse.down(); await p.mouse.move(r[2][0], r[2][1] + 20, { steps: 6 }); await key("Escape"); await p.mouse.up(); await wait(300);
      check("Esc while a slide is dragged in the list leaves the order", (await deck()).slides[0].items[0].text === "Slide 1");
    });

    /* ---- the show */
    await run("show", async () => {
      await load([[T("a", 1, 1, 500, 60, "one")], [T("b", 1, 1, 500, 60, "two")], [T("c", 1, 1, 500, 60, "three")]]); await btn("slPlay"); await wait(300);
      await p.keyboard.press("Control+n"); await wait(150); check("Ctrl+N in the show does not turn the page", (await ev(() => window.H3SlideShow.at)) === 0, await ev(() => window.H3SlideShow.at));
      await key("End"); await key("ArrowRight"); await wait(200); await p.mouse.click(700, 500, { button: "right" }); await wait(200); check("a right-click on \"The end\" goes back to the last slide (it skipped it)", (await ev(() => window.H3SlideShow.at)) === 2, await ev(() => window.H3SlideShow.at));
      await key("Escape"); await wait(300);
    });

    /* ---- files */
    await run("save", async () => {
      const A = T0 + " A", B = T0 + " B"; made.add(A); made.add(B);
      await load([[T("a", 1, 1, 500, 60, "deck A")]], null, A); await p.fill("#slFile", A); await btn("slSave"); await wait(400);
      await load([[T("a", 1, 1, 500, 60, "deck B")]], null, B); await p.fill("#slFile", A); await btn("slSave"); await wait(500);
      const q = await asks(); check("Save with another presentation's name asks first (it was written over)", /already a presentation/.test(q), q); if (q) await answer(false);
      const f = await api("GET", "/api/slides/file?name=" + encodeURIComponent(A)); check("…Cancel: the other one is as it was", f.j.slides[0].items[0].text === "deck A", f.j.slides && f.j.slides[0].items);
      check("…and the name box waits for another name", await ev(() => document.getElementById("slFile").value !== "" && document.activeElement.id === "slFile"));
      const J1 = T0 + " 売上", J2 = T0 + " 予算"; made.add(J1); made.add(J2);
      const r1 = await api("POST", "/api/slides/file", { name: J1, deck: { slides: [{ items: [] }] } }), r2 = await api("POST", "/api/slides/file", { name: J2, deck: { slides: [{ items: [] }] } });
      check("names in other scripts are their own files (both were \"_\")", r1.j.name !== r2.j.name && /売上/.test(r1.j.name), [r1.j.name, r2.j.name]);
    });
    await run("draft", async () => {
      await load([[T("a", 100, 100, 500, 80, "kept")]], null, T0 + " draft"); await click(200, 140); await key("ArrowRight"); await wait(50); await open();     // closed at once
      const a = await ev(() => ({ x: window.H3Slides.slide().items[0] && window.H3Slides.slide().items[0].x, dirty: window.H3Slides.St.dirty, name: window.H3Slides.St.name }));
      check("closed right after a change: the change is back, and it knows it is not saved", a.x === 101 && a.dirty === true, a);
      await ev(() => { const c = document.createElement("canvas"); c.width = c.height = 1400; const g = c.getContext("2d"), d = g.createImageData(1400, 1400); for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : Math.random() * 256; g.putImageData(d, 0, 0); const u = c.toDataURL("image/png"), H = window.H3Slides; H.step(); H.deck().media.big = u; H.slide().items.push({ id: "big", type: "image", x: 300, y: 300, w: 300, h: 300, src: "media:big", fit: "cover" }); H.changed(); return u.length; });
      await wait(3500); await open(); await wait(1200);
      const k = await ev(() => { const it = window.H3Slides.slide().items.find((i) => i.id === "big"); return { it: !!it, pic: it ? window.H3Slides.mediaUrl(it.src).length : 0 }; });
      check("a presentation with an 8 MB picture comes back too (the browser's store is too small: an old draft came back)", k.it && k.pic > 5e6, k);
    });
    await run("pictures", async () => {
      await load([[]]); await ev(async () => { const c = document.createElement("canvas"); c.width = 400; c.height = 100; const g = c.getContext("2d"); g.fillStyle = "#f00"; g.fillRect(0, 0, 400, 100); const px = g.getImageData(0, 0, 400, 100).data; // a .bmp by hand
        const n = 54 + 400 * 100 * 4, b = new DataView(new ArrayBuffer(n)); b.setUint16(0, 0x424d); b.setUint32(2, n, true); b.setUint32(10, 54, true); b.setUint32(14, 40, true); b.setInt32(18, 400, true); b.setInt32(22, 100, true); b.setUint16(26, 1, true); b.setUint16(28, 32, true); for (let i = 0; i < px.length; i += 4) { b.setUint8(54 + i, px[i + 2]); b.setUint8(55 + i, px[i + 1]); b.setUint8(56 + i, px[i]); b.setUint8(57 + i, 255); }
        await window.H3Slides.addPictures([new File([b.buffer], "a.bmp", { type: "image/bmp" })]); await window.H3Slides.addPictures([new File(['<svg xmlns="http://www.w3.org/2000/svg" width="600" height="150"><rect width="600" height="150" fill="blue"/></svg>'], "a.svg", { type: "image/svg+xml" })]); });
      await wait(300); const c = await ev(() => { const d = window.SlideCore.clean(window.H3Slides.deck()); return d.slides[0].items.map((i) => ({ src: !!i.src, r: Math.round(i.w / i.h) })); });
      check("a .bmp picture is still there after Save (it was dropped); an .svg keeps its own shape", c.length === 2 && c[0].src && c[1].src && c[1].r === 4, c);
    });
    await run("chart data", async () => {
      await load([[{ id: "c", type: "chart", x: 100, y: 100, w: 700, h: 450, chart: { type: "column", title: "", legend: true, cats: ["a", "b"], series: [{ name: "s", values: [1, 2] }] } }]]); await dbl(400, 300); await p.click('.sldg input[data-r="1"][data-c="1"]');
      await ev(() => navigator.clipboard.writeText("(1,200)\t5\n\t6")); await key("Control+v"); await wait(200); await p.click("#sldOk"); await wait(200); const c = (await cur()).items[0].chart;
      check("cells pasted into a cell fill the grid from there; (1,200) = -1200; an empty one is a gap, not 0", c.series.length === 2 && c.series[0].values[0] === -1200 && c.series[0].values[1] === null && c.series[1].values.join() === "5,6", c);
    });
    await run("relayout", async () => {
      await load([{ layout: "content", items: [T("t", 77, 43, 1126, 115, "Red title", { size: 44, b: true, color: "#ff0000", valign: "middle", align: "left" }, { role: "title" }), T("b", 77, 187, 1126, 475, "x", { size: 28, bullets: true }, { role: "body" })] }]); await btn("slLayout"); await p.click('.slmenu [data-l="two"]'); await wait(200);
      check("▤ Layout keeps the colour you gave the title", (await cur()).items.find((i) => i.role === "title").st.color === "#ff0000", (await cur()).items[0]);
    });
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await load([{ layout: "content", items: [T("t", 77, 43, 1126, 115, "Levels and numbers", { size: 44, b: true }, { role: "title" }), T("b", 77, 187, 540, 475, "Plan\n\tPictures\n\tWords\nShow it", { size: 28, bullets: true }, { role: "body" }), T("c", 640, 187, 540, 475, "Open\nChange\nSave", { size: 28, bullets: "num" })] }]); await click(800, 300); await p.screenshot({ path: path.join(SHOTS, "slides520.png") }); }
    check("no page errors", !errs.length, errs.slice(0, 3));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const n of made) await api("DELETE", "/api/slides/file?name=" + encodeURIComponent(n)).catch(() => {});
  await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
