// bitGen Studio — lib/mapsNav.js (3.400.0): 🧭 A ROUTE TO FOLLOW ON THE PHONE - the 📱 app's 🗺 Map tab (mobile/www/lib/nav.js).
// Tim (15 Dec, verbatim): "can we add the map to the app and give it gps? to follow the route". The phone asks the PC (POST /api/maps/nav,
// routes/maps.js) - Tim's Google key stays on the PC, and the call is counted and priced there (lib/googleUsage.js, 💲 Costs).
//   plan({to, mode, loc}, {home, work})  -> {ok, to, mode, url, distance, duration, seconds, meters, summary, path, steps, warnings}
//          lib/maps.js route({from: "here" (the phone's position), to, mode, steps: true}) - the turn-by-turn fields
//          (routes.legs.steps.navigationInstruction / polyline / startLocation) are NOT Pro or Enterprise triggers on Google's SKU page
//          (checked 15 Dec 2026 - Pro = 11-25 waypoints, optimizeWaypointOrder, TRAFFIC_AWARE(_OPTIMAL), side of road / heading / stopover;
//          Enterprise = two-wheeler, tolls, traffic on polylines, large vehicles) - so it stays Compute Routes Essentials, like Sam's routes
//          path   [[lat, lng], …] - the steps' own lines end to end (the route's line when a step has none), 6 decimals
//          steps  [{text, maneuver, i, m, s, mode, transit}] - i = where the step starts in path (null when the steps had no lines: the
//                 phone then places them by their metres); text = Google's instruction ("Turn left onto Northbourne Ave")
//   no key / no position -> {ok: false, url (Google Maps' own link - it navigates itself), note}
// The geometry (distance along the line, off the route, the next turn) is the phone's, every fix - mobile/www/lib/nav.js.
"use strict";
const M = () => require("./maps");
const r6 = (v) => Math.round(v * 1e6) / 1e6;
const clip = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
/** the steps' lines end to end -> {path, steps} (pure) */
function joinSteps(raw, routePoly) {
  const Mp = M(), path = [], steps = [];
  const same = (a, b) => a && b && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
  const withLines = (raw || []).length && (raw || []).every((s) => s.poly);
  for (const s of raw || []) {
    let i = null;
    if (withLines) {
      const pts = Mp.decodePoly(s.poly).map((p) => [r6(p[0]), r6(p[1])]);
      if (path.length && pts.length && same(path[path.length - 1], pts[0])) { i = path.length - 1; pts.shift(); }   // it starts where the last one ended
      else i = path.length;
      for (const p of pts) path.push(p);
    }
    steps.push({ text: clip(s.text, 200), maneuver: clip(s.maneuver, 40), i, m: Math.round(+s.m || 0), s: Math.round(+s.s || 0), mode: clip(s.mode, 12), transit: clip(s.transit, 200) });
  }
  if (!withLines) for (const p of Mp.decodePoly(routePoly || "")) path.push([r6(p[0]), r6(p[1])]);
  for (const st of steps) if (st.i != null && st.i > path.length - 1) st.i = Math.max(0, path.length - 1);
  return { path, steps };
}
async function plan(o, ctx) {
  const x = o || {}, c = ctx || {}, Mp = M();
  const to = clip(x.to, 200); if (!to) throw Object.assign(new Error("where to?"), { status: 400 });
  const loc = Mp.isLatLng(x.loc) ? { lat: +x.loc.lat, lng: +x.loc.lng, acc: +x.loc.acc || 0 } : null;
  const mode = Mp.modeOf(x.mode);
  if (!loc) return { ok: false, url: Mp.mapsUrl({ to: Mp.placeOf(to, c), mode }), note: "No position from the phone yet - wait for the blue dot (location on for bitGen), then Go." };
  const r = await Mp.route({ from: "here", to, mode, steps: true }, { home: c.home, work: c.work, loc });
  if (r.via !== "google" || !r.poly && !(r.steps || []).length) return { ok: false, url: r.url, note: r.note || "Google found no route for that." };
  const { path, steps } = joinSteps(r.steps, r.poly);
  if (path.length < 2) return { ok: false, url: r.url, note: "Google gave no line to follow for that route." };
  return { ok: true, to: r.to, mode: Mp.URL_MODE[mode], url: r.url, distance: r.distance, duration: r.duration, seconds: r.seconds || null, meters: r.meters || null,
    summary: r.summary, warnings: r.warnings || [], path, steps };
}
module.exports = { joinSteps, plan };
