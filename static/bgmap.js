/* bitGen Studio — static/bgmap.js (3.398.0): 🗺 A MAP IN BITGEN - OpenStreetMap or Google, one way to draw on either (window.BGMap).
 * Tim (15 Dec): "which map inside bitGen?" -> "give the user the option" - Settings ▸ General ▸ 🗺 Maps ▸ Map (lib/maps.js engine):
 *   osm      OpenStreetMap through Leaflet (static/vendor/leaflet, BSD-2) - no key, nothing counted; the tiles come from
 *            tile.openstreetmap.org (© OpenStreetMap contributors, shown on the map)
 *   google   the Maps JavaScript API on Tim's key (GET /api/maps/jskey - this computer only) - each map drawn is one "Dynamic Maps"
 *            load, counted (POST /api/maps/used -> lib/googleUsage.js; 10,000 free a month). The key needs the Maps JavaScript API
 *            turned on in Google Cloud - if Google refuses it, the map falls back to OpenStreetMap and says why.
 *   BGMap.create(el, {engine}) -> Promise<map>: map.set({points: [{lat, lng, acc, label, kind: phone | home | start | end}],
 *            trail: [[lat, lng]…], route: [[lat, lng]…], fit}) · map.engine · map.note (why it is not Google) · map.destroy()
 * Pure (Node: scripts/test-phone398.js): decodePoly, boundsOf. */
(function (root) {
  "use strict";
  function decodePoly(s) {
    var out = [], i = 0, lat = 0, lng = 0, t = String(s || "");
    while (i < t.length) {
      for (var k = 0; k < 2; k++) {
        var shift = 0, res = 0, b;
        do { b = t.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20 && i < t.length + 1);
        var d = res & 1 ? ~(res >> 1) : res >> 1; if (k) lng += d; else lat += d;
      }
      out.push([lat / 1e5, lng / 1e5]);
    }
    return out;
  }
  /** [[lat, lng]…] -> {s, w, n, e} or null (pure) */
  function boundsOf(pts) {
    var b = null;
    (pts || []).forEach(function (p) { if (!p || !isFinite(p[0]) || !isFinite(p[1])) return; if (!b) b = { s: p[0], n: p[0], w: p[1], e: p[1] }; else { b.s = Math.min(b.s, p[0]); b.n = Math.max(b.n, p[0]); b.w = Math.min(b.w, p[1]); b.e = Math.max(b.e, p[1]); } });
    return b;
  }
  var pure = { decodePoly: decodePoly, boundsOf: boundsOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  var doc = root.document, COL = { phone: "#e8892c", home: "#3d8bfd", start: "#3d8bfd", end: "#e8892c", trail: "#e8892c", route: "#3d8bfd" };
  var loading = {};
  function script(src, test) {
    if (test()) return Promise.resolve();
    if (loading[src]) return loading[src];
    return (loading[src] = new Promise(function (ok, no) { var s = doc.createElement("script"); s.src = src; s.onload = function () { ok(); }; s.onerror = function () { delete loading[src]; no(new Error("could not load " + src)); }; doc.head.appendChild(s); }));
  }
  function css(href) { if (doc.querySelector('link[href="' + href + '"]')) return; var l = doc.createElement("link"); l.rel = "stylesheet"; l.href = href; doc.head.appendChild(l); }
  var label = function (p) { return String(p.label || "").replace(/[<>&]/g, ""); };

  /* ---- OpenStreetMap (Leaflet) */
  function osm(el) {
    css("/static/vendor/leaflet/leaflet.css");
    return script("/static/vendor/leaflet/leaflet.js", function () { return !!root.L; }).then(function () {
      var L = root.L; L.Icon.Default.imagePath = "/static/vendor/leaflet/images/";
      var m = L.map(el, { zoomControl: true, attributionControl: true }).setView([-35.28, 149.13], 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(m);
      var layer = L.layerGroup().addTo(m);
      return {
        engine: "osm",
        set: function (o) {
          layer.clearLayers(); var all = [];
          if (o.trail && o.trail.length > 1) { L.polyline(o.trail, { color: COL.trail, weight: 3, opacity: 0.55, dashArray: "4 6" }).addTo(layer); all = all.concat(o.trail); }
          if (o.route && o.route.length > 1) { L.polyline(o.route, { color: COL.route, weight: 5, opacity: 0.85 }).addTo(layer); all = all.concat(o.route); }
          (o.points || []).forEach(function (p) {
            if (p.acc) L.circle([p.lat, p.lng], { radius: p.acc, color: COL[p.kind] || COL.phone, weight: 1, fillOpacity: 0.12 }).addTo(layer);
            L.circleMarker([p.lat, p.lng], { radius: p.kind === "phone" ? 9 : 7, color: "#fff", weight: 2, fillColor: COL[p.kind] || COL.phone, fillOpacity: 1 }).bindTooltip(label(p)).addTo(layer);
            all.push([p.lat, p.lng]);
          });
          var b = boundsOf(all);
          if (o.fit !== false && b) { if (b.s === b.n && b.w === b.e) m.setView([b.s, b.w], 16); else m.fitBounds([[b.s, b.w], [b.n, b.e]], { padding: [30, 30], maxZoom: 17 }); }
          setTimeout(function () { m.invalidateSize(); }, 50);
        },
        resize: function () { m.invalidateSize(); },
        size: function () { var z = m.getSize(); return [z.x, z.y]; },   // 3.398.1: what Leaflet thinks its box is (the test compares)
        destroy: function () { m.remove(); },
      };
    });
  }

  /* ---- Google (Maps JavaScript API) */
  var gAuth = null;
  function google(el) {
    return fetch("/api/maps/jskey").then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "no Google key"); return j.key; }); }).then(function (key) {
      return new Promise(function (ok, no) {
        gAuth = function () { no(new Error("Google refused the key for the Maps JavaScript API - turn it on for this key in Google Cloud (APIs & Services ▸ Library ▸ Maps JavaScript API)")); };
        root.gm_authFailure = function () { if (gAuth) gAuth(); };
        if (root.google && root.google.maps && root.google.maps.Map) return ok();
        root.__bgmapReady = function () { ok(); };
        script("https://maps.googleapis.com/maps/api/js?key=" + encodeURIComponent(key) + "&callback=__bgmapReady&loading=async&v=weekly", function () { return !!(root.google && root.google.maps && root.google.maps.Map); })
          .then(function () { if (root.google && root.google.maps && root.google.maps.Map) ok(); }, no);
      });
    }).then(function () {
      var G = root.google.maps, m = new G.Map(el, { center: { lat: -35.28, lng: 149.13 }, zoom: 12, mapTypeControl: false, streetViewControl: false, fullscreenControl: false });
      fetch("/api/maps/used", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sku: "dynmap", what: "📱 Phone docker map" }) }).catch(function () { /* counted next time */ });
      var drawn = [];
      return {
        engine: "google",
        set: function (o) {
          drawn.forEach(function (x) { x.setMap(null); }); drawn = []; var all = [];
          var ll = function (p) { return { lat: p[0], lng: p[1] }; };
          if (o.trail && o.trail.length > 1) { drawn.push(new G.Polyline({ map: m, path: o.trail.map(ll), strokeColor: COL.trail, strokeOpacity: 0.55, strokeWeight: 3 })); all = all.concat(o.trail); }
          if (o.route && o.route.length > 1) { drawn.push(new G.Polyline({ map: m, path: o.route.map(ll), strokeColor: COL.route, strokeOpacity: 0.85, strokeWeight: 5 })); all = all.concat(o.route); }
          (o.points || []).forEach(function (p) {
            if (p.acc) drawn.push(new G.Circle({ map: m, center: { lat: p.lat, lng: p.lng }, radius: p.acc, strokeColor: COL[p.kind] || COL.phone, strokeWeight: 1, fillColor: COL[p.kind] || COL.phone, fillOpacity: 0.12 }));
            drawn.push(new G.Marker({ map: m, position: { lat: p.lat, lng: p.lng }, title: label(p), icon: { path: G.SymbolPath.CIRCLE, scale: p.kind === "phone" ? 9 : 7, fillColor: COL[p.kind] || COL.phone, fillOpacity: 1, strokeColor: "#fff", strokeWeight: 2 } }));
            all.push([p.lat, p.lng]);
          });
          var b = boundsOf(all);
          if (o.fit !== false && b) { if (b.s === b.n && b.w === b.e) { m.setCenter({ lat: b.s, lng: b.w }); m.setZoom(16); } else m.fitBounds({ south: b.s, west: b.w, north: b.n, east: b.e }, 30); }
        },
        resize: function () { /* Google follows its box */ },
        size: function () { return [el.clientWidth, el.clientHeight]; },
        destroy: function () { drawn.forEach(function (x) { x.setMap(null); }); el.innerHTML = ""; },
      };
    });
  }

  function create(el, opt) {
    var want = (opt && opt.engine) === "google" ? "google" : "osm";
    el.innerHTML = "";
    if (want === "osm") return osm(el);
    return google(el).catch(function (e) {
      el.innerHTML = "";
      return osm(el).then(function (m) { m.note = "🗺 Google map: " + e.message + " - showing OpenStreetMap"; return m; });
    });
  }
  root.BGMap = Object.assign({ create: create }, pure);
})(typeof window !== "undefined" ? window : globalThis);
