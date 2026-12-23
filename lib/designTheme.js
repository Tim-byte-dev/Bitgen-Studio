// bitGen Studio — lib/designTheme.js (3.457.0): 🎨 THE DESIGNER'S HOUSE STYLE. Tim: "produce more work based on their original theme, like if
// i said design a business card, keep the same as the last poster you designed".
// Every piece the designer builds (lib/editorAgentTools.js editor_design) leaves its THEME here: its palette, fonts, the look of its
// background, its layout, the pictures it used. A site's pictures gathered for him (lib/designSources.js) are a theme too. A later brief
// that says "the same as the last poster", "keep the theme", "in the same style", "pictures from tigerart.com.au" gets that theme handed
// to the designer (block) and to bitGen's own layout (applyTo) - the new piece keeps its colours, fonts and pictures.
// Kept per project: projects/<p>/designs/themes.json (newest first, at most MAX).
//   wanted(text) (pure)          {kind?, last?: true, site?: host} when a brief asks to follow an earlier piece or a site; else null
//   siteOf(text) (pure)          a web address a brief wants pictures / a theme FROM (not one that just goes on the piece) -> url | ""
//   fromSpec(spec, o) (pure)     a design spec -> its theme
//   pick(themes, want) (pure)    the theme a brief means
//   block(theme) (pure)          the designer's instructions for it (its pictures by id)
//   applyTo(spec, theme) (pure)  bitGen's own layout recoloured / refonted / pictured from the theme
//   list(core, project) / save(core, theme, project) / dir(core, project)
"use strict";
const fs = require("fs"), path = require("path");

const MAX = 40;
const HEX = /^#[0-9a-f]{6}$/i;
const KIND_WORDS = "business\\s*cards?|cards?|posters?|fl[iy]ers?|leaflets?|banners?|invitations?|invites?|menus?|certificates?|thumbnails?|covers?|letterheads?|logos?|labels?|stickers?|signs?|postcards?|social(?:\\s+media)?\\s+posts?|stor(?:y|ies)|designs?|pieces?|ones?|works?|jobs?";
const LAST = new RegExp("\\b(?:last|previous|earlier|latest|recent|other|first)\\s+(?:[a-z0-9'-]+\\s+){0,2}?(" + KIND_WORDS + ")\\b", "i");
const SAME = /\b(?:same|matching|match(?:es|ing)?|keep(?:ing)?|like|consistent with|in the style of|based on|to go with|goes with|to suit|suits?|follow(?:ing|s)?|as)\b/i;
const SAME_LOOK = /\b(?:same|matching|consistent|our|my|the)\s+(?:theme|style|look|feel|colou?rs?|palette|branding|fonts?|house style)\b|\bhouse style\b/i;

/** the kind name a word stands for ("posters" -> "poster", "the last design" -> "") (pure) */
function kindName(w) {
  const s = String(w || "").toLowerCase();
  if (/card/.test(s)) return "business card";
  const K = require("./designBrief").kindOf(s);
  return K || "";
}
/** a web address in a brief that pictures / a theme are to come FROM ("pictures from tigerart.com.au", "scrape www.x.com") - not one that only
 *  goes on the piece ("the url is www.tigerart.com.au") (pure) */
const URL_RE = /(?<![@\w.-])(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|au|io|dev|app|co|uk|nz|art|shop|studio|gallery|design)(?:\.[a-z]{2})?(?:\/[^\s,"”')]*)?/gi;
const TAKE = /\b(?:scrape|scraping|crawl|gather|grab|collect|pull|download|take|use|using|get|borrow)\b/i;
const MEDIA = /\b(?:pictures?|images?|photos?|photographs?|videos?|clips?|media|artworks?|graphics?|theme|style|look|feel|colou?rs?|palette|branding|fonts?)\b/i;
function siteOf(text) {
  const s = String(text || "");
  for (const m of s.matchAll(URL_RE)) {
    const before = s.slice(Math.max(0, m.index - 100), m.index);
    const clause = before.split(/[.;!?\n]|,\s*(?=(?:and|but|then)\b)/).pop();
    if (/\b(?:scrape|scraping|crawl)\b/i.test(clause) || (MEDIA.test(clause) && /\b(?:from|off|of|on|at|in)\s+(?:the\s+|my\s+|our\s+|this\s+|that\s+|his\s+|her\s+)?(?:web\s*site\s+|site\s+|page\s+)?(?:at\s+)?$/i.test(clause))
      || (TAKE.test(clause) && MEDIA.test(clause))) {
      const u = m[0].replace(/[.,;:]+$/, "");
      return /^https?:\/\//i.test(u) ? u : "https://" + u;
    }
  }
  return "";
}
/** does a brief ask to follow an earlier piece / a site? (pure) */
function wanted(text) {
  const s = String(text || "");
  const site = siteOf(s);
  const lm = LAST.exec(s);
  const last = !!(lm && (SAME.test(s.slice(Math.max(0, lm.index - 60), lm.index)) || SAME_LOOK.test(s))) || SAME_LOOK.test(s) && /\b(?:same|matching|consistent|house)\b/i.test(s);
  if (!site && !last) return null;
  const out = {};
  if (last) { out.last = true; const k = lm ? kindName(lm[1]) : ""; if (k) out.kind = k; }
  if (site) { out.site = site; try { out.host = new URL(site).hostname.replace(/^www\./, ""); } catch (e) { /* none */ } }
  return out;
}
/** the colours a spec uses, most used first (pure) */
function coloursOf(spec) {
  const n = new Map(), add = (c) => { if (typeof c === "string" && HEX.test(c.trim())) { const k = c.trim().toLowerCase(); n.set(k, (n.get(k) || 0) + 1); } };
  const grad = (g) => { if (g && Array.isArray(g.stops)) g.stops.forEach((q) => add(Array.isArray(q) ? q[1] : q)); };
  const side = (sd) => { if (!sd) return; const b = sd.background || {}; add(b.color); grad(b.gradient); (sd.layers || []).forEach((l) => { if (!l) return; add(l.color); add(l.fill); grad(l.gradient); if (l.stroke) add(l.stroke.color); }); };
  side(spec); side(spec && spec.back);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}
/** a spec's theme (pure) */
function fromSpec(spec, o) {
  const s = spec || {}, x = o || {}, layers = (s.layers || []).concat((s.back && s.back.layers) || []);
  const pal = (Array.isArray(s.palette) ? s.palette.filter((c) => typeof c === "string" && HEX.test(c.trim())).map((c) => c.trim().toLowerCase()) : []);
  const palette = [...new Set(pal.concat(coloursOf(s)))].slice(0, 6);
  const fonts = [...new Set(layers.filter((l) => l && (l.type === "text" || l.text != null) && l.font).map((l) => String(l.font)))].slice(0, 3);
  const bg = s.background || {};
  const used = (bg.src ? [{ src: bg.src, desc: "the background" }] : []).concat(layers.filter((l) => l && l.src).map((l) => ({ src: l.src, desc: l.name || "" })));
  const pics = (x.pictures || []).concat(used.filter((u) => !(x.pictures || []).some((p) => p.src === u.src)));
  return { id: "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: Date.now(), source: x.source || "design", kind: String(s.kind || x.kind || "").toLowerCase(), title: String(s.title || "").slice(0, 80),
    brief: String(x.brief || "").slice(0, 600), palette, fonts, layout: String(s.layout || ""),
    background: { prompt: String(bg.prompt || "").slice(0, 600), gradient: bg.gradient || null, src: bg.src || "" },
    site: x.site || "", host: x.host || "",
    pictures: dedupe(pics).slice(0, 16) };
}
function dedupe(pics) { const seen = new Set(); return (pics || []).filter((p) => p && p.src && !seen.has(p.src) && seen.add(p.src)); }
/** the theme a brief means (pure): a site's -> its newest gather; "the last poster" -> the newest poster; "the last design" -> the newest piece */
function pick(themes, want) {
  const T = Array.isArray(themes) ? themes : [], w = want || {};
  const out = {};
  if (w.host) out.site = T.find((t) => t.source === "site" && t.host === w.host) || null;
  if (w.last) out.design = (w.kind && T.find((t) => t.source === "design" && t.kind === w.kind)) || T.find((t) => t.source === "design") || null;
  return out;
}
/** one theme from the two a brief may name: the earlier piece's look, the site's pictures (pure) */
function merge(design, site) {
  if (!design) return site || null;
  if (!site) return design;
  return Object.assign({}, design, { site: site.site, host: site.host, pictures: dedupe((site.pictures || []).concat(design.pictures || [])).slice(0, 16), palette: design.palette.length ? design.palette : site.palette });
}
/** the pictures of a theme, numbered for the designer (pure) */
/** 3.490.0: Tim's reference docker's pictures (lib/refDocker.js designPictures) put FIRST in a theme (or a theme of their own) - his logo is p1 */
function withRefs(theme, refPics) {
  const R = Array.isArray(refPics) ? refPics : []; if (!R.length) return theme || null;
  if (!theme) return { source: "refs", palette: [], fonts: [], pictures: R.slice(0, 12) };
  return Object.assign({}, theme, { pictures: R.concat(theme.pictures || []).slice(0, 20) });
}
/** 3.530.0: 💡 the project's creative direction (lib/creativeDirection.js) under what the brief says itself: an earlier piece / a site it is to match keeps
 *  its colours and fonts, and a brief with colours of its own keeps those (pure) */
function withDirection(theme, d, brief) {
  if (!d) return theme || null;
  const CD = require("./creativeDirection"), t = CD.theme(d), plain = String(brief || "").replace(/["“][^"”]*["”]/g, " "), own = CD.clean({ colours: plain.split(/[\s,.;:()]+/).join(", ") }), of = CD.clean({ idea: "-", fonts: plain });
  if (own && own.colours) t.palette = []; if (of && of.fonts) t.fonts = [];
  if (!theme) return t;
  return Object.assign({}, theme, { direction: d }, (theme.palette || []).length ? {} : { palette: t.palette }, (theme.fonts || []).length ? {} : { fonts: t.fonts });
}
function picturesOf(theme) { return ((theme && theme.pictures) || []).map((p, i) => Object.assign({ id: "p" + (i + 1) }, p)); }
/** the designer's instructions for a theme (pure) */
function block(theme) {
  if (!theme) return "";
  const t = theme, L = [];
  // 3.530.0: 💡 the project's creative direction (lib/creativeDirection.js) - on its own, or beside an earlier piece's look
  if (t.source === "direction") L.push(`THE CREATIVE DIRECTION of this project${t.title ? ` - "${t.title}"` : ""} - design it from this (what the brief itself says wins):`);
  else if (t.source === "design") {
    L.push(`HOUSE STYLE - this piece belongs with "${t.title || "the last " + (t.kind || "piece")}" (the ${t.kind || "piece"} designed before). Keep it the same family:`);
  } else if (t.source === "refs") { /* 3.490.0: only Tim's reference docker - no theme to keep, just its pictures */ }
  else L.push(`THEME FROM THE WEBSITE ${t.host || t.site} - design it in that site's own look:`);
  if (t.palette && t.palette.length) L.push(t.source === "direction" ? `- its palette: ${t.palette.join(", ")} (white, near-black and tints of these are fine; no other main colours)` : `- the SAME palette: ${t.palette.join(", ")} (no other main colours)`);
  if (t.fonts && t.fonts.length) L.push(t.source === "direction" ? `- its fonts: ${t.fonts.join(" + ")}` : `- the SAME fonts: ${t.fonts.join(" + ")}`);
  if (t.direction) { const d = t.direction; if (d.idea) L.push(`- the idea it has to carry: ${d.idea}`); if (d.look) L.push(`- how every picture looks (use it in your background / picture prompts): ${d.look}`); if (d.tone) L.push(`- the tone: ${d.tone}`); if (d.line) L.push(`- the line: "${d.line}" (on the piece only when the brief asks for it)`); if (d.avoid) L.push(`- never: ${d.avoid}`); }
  if (t.layout) L.push(`- the same kind of layout ("${t.layout}"), adapted to this piece's shape`);
  if (t.background && t.background.prompt) L.push(`- a background in the same look as before: "${t.background.prompt.slice(0, 300)}" (the same subject, light and style - recomposed for this shape)`);
  if (t.about) L.push(`- what the site is about: ${String(t.about).slice(0, 300)}`);
  const P = picturesOf(t);
  if (P.length) {
    L.push("PICTURES YOU CAN USE (real pictures, already here - prefer them to AI pictures). Put one in with {\"type\": \"image\", \"name\": …, \"src\": \"<id>\", x, y, w, h}"
      + " or as the whole background with \"background\": {\"src\": \"<id>\", \"gradient\": …}:");
    for (const p of P) L.push(`- ${p.id}: ${String(p.desc || "a picture").replace(/\s+/g, " ").slice(0, 220)}${p.video ? " (a frame from a video)" : ""}`);
  }
  return L.join("\n");
}
/** bitGen's own layout (lib/designBrief.js templateSpec) in the theme's colours, fonts and pictures (pure) */
function applyTo(spec, theme) {
  if (!spec || !theme) return spec;
  const s = JSON.parse(JSON.stringify(spec)), pal = (theme.palette || []).filter((c) => HEX.test(c));
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return 0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255); };
  if (pal.length >= 2 || (pal.length && theme.source === "direction")) {
    const sorted = pal.slice().sort((a, b) => lum(a) - lum(b)); let dark = sorted[0], light = sorted[sorted.length - 1];
    let accent = pal.find((c) => c !== dark && c !== light) || pal[1];
    const old = (spec.palette || []).map((c) => String(c).toLowerCase()), map = {};
    // 3.530.0: with one or two colours the accent was the page's own colour (words nobody could see); a direction's colours all count, and a light
    // sheet (a letterhead, a logo's paper) stays light
    if (pal.length < 3 || theme.source === "direction") { dark = lum(sorted[0]) < 100 ? sorted[0] : "#14141a"; light = lum(sorted[sorted.length - 1]) > 190 ? sorted[sorted.length - 1] : "#ffffff"; accent = pal.find((c) => c !== dark && c !== light) || (lum(dark) < 60 ? "#f59e2c" : light); }
    if (theme.source === "direction" && old[0] && old[2] && HEX.test(old[0]) && HEX.test(old[2]) && lum(old[0]) > lum(old[2])) { const k = dark; dark = /letterhead|logo/.test(String(spec.kind || "")) ? old[0] : light; light = k; }
    if (old[0]) map[old[0]] = dark; if (old[1]) map[old[1]] = accent; if (old[2]) map[old[2]] = light;
    const re = (c) => (typeof c === "string" && map[c.toLowerCase()] ? map[c.toLowerCase()] : c);
    const grad = (g) => { if (g && Array.isArray(g.stops)) g.stops = g.stops.map((q) => (Array.isArray(q) ? [q[0], re(q[1])] : re(q))); };
    const side = (sd) => { if (!sd) return; if (sd.background) { sd.background.color = re(sd.background.color); grad(sd.background.gradient); } (sd.layers || []).forEach((l) => { l.color = re(l.color); l.fill = re(l.fill); grad(l.gradient); if (l.stroke) l.stroke.color = re(l.stroke.color); }); };
    side(s); side(s.back);
    s.palette = [dark, accent, light];
  }
  if (theme.fonts && theme.fonts.length) {
    const [head, body] = [theme.fonts[0], theme.fonts[1] || theme.fonts[0]];
    const side = (sd) => (sd && sd.layers || []).forEach((l) => { if (l.type === "text") l.font = /^(Title|Name|Back title)$/.test(l.name) ? head : body; });
    side(s); side(s.back);
  }
  // 3.528.0: a picture of Tim's reference docker is his to place (his logo) - bitGen's own layout never spreads it over the whole page
  const P = picturesOf(theme).filter((p) => !p.refDocker);
  if (P.length && s.background && s.background.prompt) { s.background.src = P[0].id; delete s.background.prompt; }
  if (theme.direction && theme.direction.look && s.background && s.background.prompt) s.background.prompt = theme.direction.look.replace(/[.\s]+$/, "") + ", " + s.background.prompt;   // 3.530.0: 💡 its pictures in the direction's look
  const pi = (s.layers || []).find((l) => l.type === "image" && l.prompt);
  if (pi && P.length) { pi.src = (P[1] || P[0]).id; delete pi.prompt; }
  s.theme = theme.title || theme.host || "";
  return s;
}
/** a spec's picture ids (p1, p2 …) -> the addresses the image editor loads them from (pure); an id that is no picture of the theme is dropped */
function resolvePictures(spec, theme) {
  const P = picturesOf(theme), byId = new Map(P.map((p) => [p.id, p.src])), ok = (v) => /^\/api\/design\/source\?/.test(String(v || "")) || /^\/projrefs\/images\/[^\s"'<>]+$/.test(String(v || ""));   // 3.490.0: + the reference docker's
  const fix = (o) => { if (!o || o.src == null) return; const v = String(o.src).trim(); if (byId.has(v)) o.src = byId.get(v); else if (!ok(v)) delete o.src; };
  const side = (sd) => { if (!sd) return; fix(sd.background); (sd.layers || []).forEach(fix); };
  side(spec); side(spec && spec.back); (spec && Array.isArray(spec.pages) ? spec.pages : []).forEach(side);
  return spec;
}

/* ---- the store */
function dir(core, project) { const C = core || require("./core"); return path.join(project ? C.projDir(project) : C.pDir(""), "designs"); }
function list(core, project) { try { const j = JSON.parse(fs.readFileSync(path.join(dir(core, project), "themes.json"), "utf8")); return Array.isArray(j) ? j : []; } catch (e) { return []; } }
function save(core, theme, project) {
  const d = dir(core, project); fs.mkdirSync(d, { recursive: true });
  const L = [theme].concat(list(core, project).filter((t) => t.id !== theme.id && !(theme.source === "site" && t.source === "site" && t.host === theme.host))).slice(0, MAX);
  fs.writeFileSync(path.join(d, "themes.json"), JSON.stringify(L, null, 1));
  return theme;
}

/** tests: the project's themes as they are now -> {put()} puts them back (a test's own pieces never stay) */
function snapshot(core, project) {
  const f = path.join(dir(core, project), "themes.json"); let was = null; try { was = fs.readFileSync(f, "utf8"); } catch (e) { was = null; }
  return { put() { try { if (was == null) fs.rmSync(f, { force: true }); else fs.writeFileSync(f, was); } catch (e) { /* fine */ } } };
}

module.exports = { MAX, snapshot, wanted, siteOf, kindName, coloursOf, fromSpec, pick, merge, picturesOf, block, applyTo, resolvePictures, dir, list, save, withRefs, withDirection };
