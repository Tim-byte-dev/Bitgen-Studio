/* bitGen Studio — static/selftest/st-roster.js (3.365.0): 🔬 the self-test's scripts for the 📅 staff calendar (3.361.0 - 3.363.0).
 * Each one reads a small availability sheet made here (March 2027: Anna full time with Hours 9-5 and ✓ days, Ben with an Early
 * shift, Cara with 0900-1700, Gil a casual), builds what the checklist item says in the image editor (its own documents - closed
 * after, yours stays) and checks the pages, the layers, the pixels and the words the calendar uses. The PDF download is not tried
 * (it would save a file to your Downloads) - the export is checked to be there. Registered with window.H3SelfTest (static/selftest.js). */
(function () {
  "use strict";
  const ST = window.H3SelfTest; if (!ST) return;
  const F1 = "📅 Staff calendar from a spreadsheet", F2 = "👤 Staff calendar per person + casuals", F3 = "🕘 Staff calendar: times for every available day";
  const SHIFTS = "Early = 6am-2pm, Late = 2pm-10pm", USUAL = { from: 540, to: 1020 };
  /** the sheet: staff down, dates across (d/mm/yyyy), a Type and an Hours column */
  function csv() {
    const days = []; for (let t = Date.UTC(2027, 2, 1); t <= Date.UTC(2027, 2, 31); t += 86400000) days.push(new Date(t));
    const f = (d) => d.getUTCDate() + "/" + String(d.getUTCMonth() + 1).padStart(2, "0") + "/" + d.getUTCFullYear();
    const rows = [["Name", "Type", "Hours"].concat(days.map(f))];
    [["Anna", "Full time", "9-5"], ["Ben", "Part time", ""], ["Cara", "Full time", ""], ["Gil", "Casual", ""]].forEach(([n, ty, h], i) => rows.push([n, ty, h].concat(days.map((d, k) =>
      d.getUTCDay() === 0 ? "" : (k + i) % 5 === 0 ? "off" : (k + i) % 7 === 0 ? "Annual leave" : i === 0 ? "✓" : i === 1 ? "Early" : i === 2 ? "0900-1700" : k % 2 ? "available" : ""))));
    return rows.map((r) => r.join(",")).join("\n");
  }
  async function setup(t) {
    const E = await t.editor();
    if (!E.roster || !window.PCRoster) t.skip("the image editor's staff calendar (pcroster.js) is not loaded");
    const buf = new TextEncoder().encode(csv()).buffer;
    const got = await E.roster.read({ name: "selftest-roster.csv" }, buf);
    t.log("read the sheet: " + got.roster.layout + ", " + got.roster.staff.length + " staff, " + got.roster.from + " to " + got.roster.to);
    return { E, r: got.roster };
  }
  const OPTS = { title: "Self-test staff", pdf: false, bgColor: "#ffffff", accent: "#ff8800", times: true, timeFmt: "12", usual: USUAL, usualOn: true, shifts: null };
  /** how much of the Calendar layer is drawn (0..1) */
  function ink(E) {
    const L = E.S.layers.find((x) => x.name === "Calendar"); if (!L) return 0;
    const w = L.canvas.width, h = L.canvas.height, d = L.canvas.getContext("2d").getImageData(0, 0, w, h).data; let n = 0, all = 0;
    for (let i = 3; i < d.length; i += 4 * 16) { all++; if (d[i] > 10) n++; }
    return n / Math.max(1, all);
  }
  let mg = null;
  const measure = (s, z, w) => { const g = mg || (mg = document.createElement("canvas").getContext("2d")); { g.font = `${w || 400} ${Math.max(1, z)}px sans-serif`; return g.measureText(String(s)).width; } };
  const planMonth = (E, r, o) => { const C = window.PCRoster, k = 150 / 25.4, x = C.layoutMonth(C.planPages(r, { layout: "month" })[0], C.filterStaff(r), Object.assign({ logo: false }, o), 1754, 1240, k, measure); return Array.isArray(x) ? x : x.layers; };
  const planPerson = (E, r, o, only) => { const C = window.PCRoster, k = 150 / 25.4, fr = C.filterStaff(r), pg = C.planPages(fr, { layout: "person", only }).find((p) => p.kind === "person"); return C.layoutPerson(pg, fr, o, 1754, 1240, k, measure); };

  ST.register({ version: "3.361.0", id: "roster-month", feature: F1, needs: ["the image editor"], async run(t) {
    const { E, r } = await setup(t);
    t.check("the sheet read: staff down, dates across - 4 staff (Anna, Ben, Cara, Gil), 1 - 31 March 2027", r.layout === "grid" && r.staff.map((s) => s.name).join() === "Anna,Ben,Cara,Gil" && r.from === "2027-03-01" && r.to === "2027-03-31", { layout: r.layout, staff: r.staff.map((s) => s.name), from: r.from, to: r.to });
    const b = await E.roster.build(r, Object.assign({}, OPTS, { layout: "month" }));
    t.log("built: " + b.pages.join(", ") + " at " + b.size.join(" × "));
    t.check("a page a month: March 2027, A4 landscape at 150 dpi (1754 × 1240)", b.pages.join() === "March 2027" && b.size[0] === 1754 && b.size[1] === 1240, b);
    const names = E.S.layers.map((x) => x.name);
    t.check("the page's layers: Background, Panel, Calendar, Title, Period (+ Logo when one is picked)", ["Background", "Panel", "Calendar", "Title", "Period"].every((n) => names.includes(n)), names);
    const title = (E.S.layers.find((x) => x.name === "Title") || {}).text;
    t.check("the title is real text: \"Self-test staff\"", title && /Self-test staff/.test(title.str), title && title.str);
    const k = ink(E); t.check("the calendar is drawn (the grid, the days, who is on)", k > 0.02, Math.round(k * 1000) / 10 + " % of the layer");
    const p = planMonth(E, r, OPTS), on = (p.find((d) => d.name === "Who's on 2027-03-02") || {}).str || "";
    t.check("2 March says who is on with their times (Cara · 9am–5pm)", /Cara · 9am–5pm/.test(on), on);
    t.check("📄 PDF export is there (File ▸ Export ▸ PDF; the download itself is left for you)", !!(E.dtpOut && typeof E.dtpOut.exportDoc === "function"));
    await t.shot("the March 2027 page", "editor");
  } });

  ST.register({ version: "3.361.0", id: "roster-week", feature: F1, needs: ["the image editor"], async run(t) {
    const { E, r } = await setup(t);
    const b = await E.roster.build(r, Object.assign({}, OPTS, { layout: "week", title: "Roster" }));
    t.log("built: " + b.pages.length + " pages: " + b.pages.join(", "));
    t.check("📋 a page a week: 1 - 31 March 2027 = 5 weeks", b.pages.length === 5, b.pages);
    t.check("each week page has its Calendar layer drawn (staff × days, leave shaded)", ink(E) > 0.02, Math.round(ink(E) * 1000) / 10 + " %");
    const C = window.PCRoster, k = 150 / 25.4, pg = C.planPages(C.filterStaff(r), { layout: "week" }, C.weekCapacity(1754, 1240, k, {}))[0];
    const lay = C.layoutWeek(pg, C.filterStaff(r), { accent: "#ff8800" }, 1754, 1240, k, measure).layers;
    const cell = (lay.find((d) => d.name === "Ben 2027-03-02") || {}).str, off = lay.filter((d) => d.type === "text" && /off|leave/i.test(d.str || "")).length;
    t.check("Ben's 2 March cell shows his shift; off / leave cells are written", /Early/.test(cell || "") && off > 0, { cell, offCells: off });
    await t.shot("the first week", "editor");
  } });

  ST.register({ version: "3.362.0", id: "roster-person", feature: F2, needs: ["the image editor"], async run(t) {
    const { E, r } = await setup(t);
    const b = await E.roster.build(r, Object.assign({}, OPTS, { layout: "person" }));
    t.log("built: " + b.pages.join(", "));
    t.check("👤 Contents, then a page per person (4 people × March = 5 pages)", b.pages.length === 5 && b.pages[0] === "Contents" && b.pages[1] === "Anna - March 2027", b.pages);
    E.pages.go(b.pages.indexOf("Gil - March 2027"));
    const gt = (E.S.layers.find((x) => x.name === "Title") || {}).text;
    t.check("the casual's page says \"Gil (casual)\"", gt && /Gil \(casual\)/.test(gt.str), gt && gt.str);
    await t.shot("Gil's page", "editor");
    E.pages.go(0); await t.shot("the Contents page", "editor");
  } });

  ST.register({ version: "3.362.0", id: "roster-one", feature: F2, needs: ["the image editor"], async run(t) {
    const { E, r } = await setup(t);
    const b = await E.roster.build(r, Object.assign({}, OPTS, { layout: "person", only: "Ben" }));
    t.log("built: " + b.pages.join(", "));
    t.check("Staff ▾ Ben: just Ben's calendar (one page, his name on it)", b.pages.length === 1 && /Ben/.test(b.pages[0]), b.pages);
    await t.shot("Ben's calendar", "editor");
  } });

  ST.register({ version: "3.362.0", id: "roster-casuals", feature: F2, needs: ["the image editor"], async run(t) {
    const { E, r } = await setup(t);
    const gil = r.staff.find((s) => s.name === "Gil");
    t.check("a Type column saying Casual makes Gil a casual (the others not)", gil && gil.casual && r.staff.filter((s) => s.casual).length === 1, r.staff.map((s) => s.name + (s.casual ? " (casual)" : "")));
    const C = window.PCRoster;
    t.check("casuals come after the rostered staff; left out; or alone", C.filterStaff(r).staff.map((s) => s.name).join() === "Anna,Ben,Cara,Gil" && C.filterStaff(r, "exclude").staff.length === 3 && C.filterStaff(r, "only").staff.map((s) => s.name).join() === "Gil");
    const b = await E.roster.build(r, Object.assign({}, OPTS, { layout: "month", casuals: "only", title: "Who can I call in?" }));
    t.check("Casuals ▸ only casuals: a calendar of who can be called in", b.pages.length === 1 && ink(E) > 0.01, b.pages);
    const p = planMonth(E, r, OPTS), on = (p.find((d) => d.name === "Who's on 2027-03-02") || {}).str || "";
    t.check("in the full calendar a casual is listed after the rostered staff", !/Gil/.test(on) || on.indexOf("Gil") > Math.max(on.indexOf("Anna"), on.indexOf("Cara")), on);
    await t.shot("only casuals", "editor");
  } });

  ST.register({ version: "3.363.0", id: "roster-times", feature: F3, needs: ["the image editor"], async run(t) {
    const C = window.PCRoster; if (!C) t.skip("the staff calendar is not loaded");
    const tt = (s, f) => C.timeText({ text: s }, {}, { timeFmt: f || "12" }).text;
    t.check("9-5, 0900-1700 and 9am-5pm are all written one way: 9am–5pm", tt("9-5") === "9am–5pm" && tt("0900-1700") === "9am–5pm" && tt("9am-5pm") === "9am–5pm", [tt("9-5"), tt("0900-1700"), tt("9am-5pm")]);
    t.check("…or as 24-hour times (09:00–17:00)", tt("0900-1700", "24") === "09:00–17:00", tt("0900-1700", "24"));
    const { E, r } = await setup(t);
    const p = planMonth(E, r, OPTS), on = (p.find((d) => d.name === "Who's on 2027-03-02") || {}).str || "", off = (p.find((d) => d.name === "Off 2027-03-02") || {}).str || "";
    t.check("the calendar's 2 March: every available person with times", /Cara · 9am–5pm/.test(on) && /Anna · 9am–5pm/.test(on), on);
    t.check("days off show no times", !/\d(am|pm)/.test(off), off);
    await E.roster.build(r, Object.assign({}, OPTS, { layout: "month" })); await t.shot("March with times", "editor");
  } });

  ST.register({ version: "3.363.0", id: "roster-usual", feature: F3, needs: ["the image editor"], async run(t) {
    const { E, r } = await setup(t);
    const anna = r.staff.find((s) => s.name === "Anna"), C = window.PCRoster;
    t.check("Anna's Hours column (9-5) is read", anna && anna.hours === "9-5", anna);
    const a = C.timeText({ text: "✓" }, anna, { timeFmt: "12", usual: USUAL }), g = C.timeText({ text: "available" }, r.staff.find((s) => s.name === "Gil"), { timeFmt: "12", usual: USUAL });
    t.check("a ✓ day shows the person's own hours from the Hours column (9am–5pm, no *)", a.text === "9am–5pm" && !a.assumed, a);
    t.check("an \"available\" day with no hours anywhere shows the dialog's Usual hours with a * (9am–5pm*)", g.text === "9am–5pm*" && g.assumed === true, g);
    const pp = planPerson(E, r, Object.assign({}, OPTS), "Gil"), sum = (pp.layers.find((d) => d.name === "Summary") || {}).str || "";
    t.check("the casual's page says its times include the usual hours (*)", /usual hours/.test(sum), sum);
  } });

  ST.register({ version: "3.363.0", id: "roster-shifts", feature: F3, needs: ["the image editor"], async run(t) {
    const { E, r } = await setup(t);
    const C = window.PCRoster, sh = C.parseShifts(SHIFTS);
    t.check("Shifts: Early = 6am-2pm, Late = 2pm-10pm read", sh.early && sh.early.from === 360 && sh.early.to === 840 && sh.late && sh.late.to === 1320, sh);
    const o = Object.assign({}, OPTS, { shifts: sh });
    const on = (planMonth(E, r, o).find((d) => d.name === "Who's on 2027-03-02") || {}).str || "";
    t.check("a cell that says Early shows \"Early 6am–2pm\"", /Ben · Early 6am–2pm/.test(on), on);
    const pp = planPerson(E, r, o, "Ben"), sum = (pp.layers.find((d) => d.name === "Summary") || {}).str || "";
    t.check("Ben's page totals his hours (8 h a shift)", pp.counts && pp.counts.minutes > 0 && pp.counts.minutes % 480 === 0 && / h/.test(sum), { minutes: pp.counts && pp.counts.minutes, sum });
    await E.roster.build(r, Object.assign({}, o, { layout: "person", only: "Ben" })); await t.shot("Ben's month with shift times", "editor");
  } });
  ST.manual("3.371.0", "roster-pdf-each", "downloads a .zip and saves a PDF per person into your project's dtp folder - pick your own spreadsheet and press Make yourself");
})();
