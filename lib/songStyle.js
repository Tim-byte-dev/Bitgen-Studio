// bitGen Studio — lib/songStyle.js (3.540.0): 🎵 THE SONG IS IN THE STYLE TIM ASKED FOR. Tim (24 Dec, verbatim): "can you get leslie to add the music theme i tell her to add or make
// the song in the style of... right now i asked for gangster she made it country pop".
// Nothing compared her STYLE line with what he had said: a small model copies the style of the song that is open, or falls back on its own favourite.
//   wanted(text, turns, o) (pure)  what he asked the music to be -> {genres: [G], like, parts, no, line} | null    like = "in the style of <a name we have no style for>"
//   genresIn(line) (pure)          the styles a line names, in its order
//   fits(style, want) (pure)       is that STYLE line what he asked for?
//   dress(style, want) (pure)      the instruments, voice and tempo he named put in, what he does not want and any artist's name out
//   nudge(want) (pure)             what she reads last
//   isNew(text) (pure)             "make a gangster song" is a new song, "make it gangster" is this one
"use strict";
const low = (t) => String(t == null ? "" : t).toLowerCase().replace(/[‘’]/g, "'"), noQ = (t) => String(t || "").replace(/["“][^"”]*["”]/g, " ");
// name, family, the words for it, its STYLE line. loose = an everyday word too ("my country", "the house"): only counts where a style is meant
const G = (name, fam, re, line, loose) => ({ name, fam, re: new RegExp("\\b(?:" + re + ")\\b", "gi"), line, loose: !!loose });
const GENRES = [
  G("gangsta rap", "rap", "gang(?:st(?:er|a)|sta)s?[- ]?(?:rap|hip[- ]?hop)?|g[- ]?funk|west[- ]coast (?:rap|hip[- ]?hop)|street rap|thug(?: life)?", "gangsta rap, West Coast hip-hop, hard confident male rap vocal, deep 808 bass, menacing minor-key piano, whining G-funk synth lead, crisp snare, laid-back head-nodding groove, dark and tough, 92 BPM"),
  G("drill", "rap", "(?:uk |chicago |ny )?drill", "UK drill, cold deadpan male rap vocal, sliding 808 bass, skippy hi-hats, dark piano loop, tense and sparse, 142 BPM", true),
  G("trap", "rap", "trap", "trap, half-time rap vocal with ad-libs, booming 808 bass, rapid hi-hat rolls, dark bell melody, hard snare, moody, 140 BPM", true),
  G("boom bap", "rap", "boom[- ]?bap|old[- ]school (?:rap|hip[- ]?hop)|90'?s (?:rap|hip[- ]?hop)", "boom bap hip-hop, 90s, punchy male rap vocal, dusty drum break, jazzy sampled piano, upright bass, vinyl crackle, head-nodding, 90 BPM"),
  G("hip-hop", "rap", "hip[- ]?hop|rap(?:ped|ping|per|pers|s)?|rhymes over a beat", "hip-hop, rhythmic rap vocal, heavy drums, deep bass, sampled keys, simple sung hook, confident, 92 BPM"),
  G("R&B", "soul", "r ?(?:&|and|n) ?b|rnb|neo[- ]?soul", "contemporary R&B, smooth close vocal, stacked harmonies, warm electric piano, deep bass, slow groove, intimate, 78 BPM"),
  G("soul", "soul", "soul(?:ful)?|motown", "classic soul, powerful gritty vocal, horn section, Hammond organ, tambourine, warm bass, heartfelt, 96 BPM", true),
  G("funk", "soul", "funk(?:y)?", "funk, tight slap bass, wah guitar, punchy horns, dry drums, shouted group vocals, playful, 108 BPM"),
  G("disco", "dance", "disco", "disco, four-on-the-floor drums, octave bass, strings, rhythm guitar, bright female vocal, joyful, 118 BPM"),
  G("gospel", "soul", "gospel", "gospel, big choir, powerful lead vocal, Hammond organ, piano, hand claps, uplifting, 88 BPM"),
  G("blues", "blues", "blues(?:y)?", "electric blues, gravelly vocal, bent lead guitar, shuffle drums, harmonica, smoky bar feel, 84 BPM"),
  G("jazz", "jazz", "jazz(?:y)?|big band|bebop|swing(?: music)?", "jazz, warm vocal, upright bass, brushed drums, piano trio, muted trumpet, late-night club, swung, 110 BPM"),
  G("bossa nova", "latin", "bossa(?: nova)?|samba", "bossa nova, soft breathy vocal, nylon guitar, light percussion, gentle piano, breezy, 124 BPM"),
  G("reggaeton", "latin", "reggaeton|dembow|latin trap", "reggaeton, dembow beat, deep bass, bright synth pluck, confident vocal, party mood, 94 BPM"),
  G("salsa", "latin", "salsa|cumbia|mariachi|flamenco|latin(?: pop)?", "Latin, lively percussion, brass, piano montuno, passionate vocal, danceable, 100 BPM"),
  G("reggae", "reggae", "reggae|ska|dub|rocksteady|dancehall", "roots reggae, offbeat guitar skank, deep round bass, one-drop drums, organ bubble, relaxed vocal, sunny, 76 BPM"),
  G("country pop", "country", "country[- ]pop|pop[- ]country", "country pop, bright vocal, acoustic guitar, banjo, polished drums, catchy chorus, 110 BPM"),
  G("country", "country", "country(?: (?:and|&) western)?|honky[- ]?tonk|outlaw country|western swing", "country, twangy vocal, acoustic guitar, pedal steel, fiddle, train beat, storytelling, 104 BPM", true),
  G("bluegrass", "country", "blue ?grass|hoe ?down", "bluegrass, fast banjo, fiddle, mandolin, upright bass, close high harmonies, lively, 140 BPM"),
  G("folk", "folk", "(?:indie |bush )?folk|bush ballad|americana|singer[- ]songwriter", "folk, close plain vocal, fingerpicked acoustic guitar, light harmonies, wooden and warm, 92 BPM", true),
  G("sea shanty", "folk", "sea shant(?:y|ies)|shanty|pirate song", "sea shanty, hearty male group vocals, stomps and claps, accordion, fiddle, call and response, rowdy, 98 BPM"),
  G("celtic", "folk", "celtic|irish(?: folk)?", "Celtic folk, lilting vocal, tin whistle, fiddle, bodhran, acoustic guitar, 6/8, 112 BPM"),
  G("heavy metal", "metal", "(?:heavy|death|black|thrash|speed|power|doom|nu|hair)[- ]?metal|metal(?:core)?", "heavy metal, aggressive powerful vocal, distorted riffs, double-kick drums, screaming guitar solo, dark and loud, 150 BPM", true),
  G("punk", "rock", "(?:pop[- ])?punk(?: rock)?", "punk rock, shouted vocal, fast power chords, driving drums, raw production, rebellious, 176 BPM"),
  G("grunge", "rock", "grunge", "grunge, raspy tortured vocal, sludgy distorted guitar, quiet verse and loud chorus, 90s, 112 BPM"),
  G("indie rock", "rock", "(?:indie|alt(?:ernative)?)(?: rock)?", "indie rock, dry vocal, jangly guitars, driving bass, live drums, restless, 126 BPM", true),
  G("rock", "rock", "(?:hard|classic|pub|soft|blues|stadium|arena|southern|aussie|psychedelic|prog(?:ressive)?)[- ]rock|rock(?: and| &| n| 'n'?)? ?roll|rock(?:abilly)?", "rock, strong gritty vocal, crunchy electric guitar riff, solid bass, big live drums, anthemic, 124 BPM", true),
  G("synthwave", "electronic", "synth[- ]?wave|retro ?wave|synth[- ]?pop|80'?s(?: pop| synth)?|new wave", "synthwave, 80s, gated drums, analog synth bass, shimmering pads, cool vocal, neon and nostalgic, 104 BPM"),
  G("house", "dance", "(?:deep |tech |afro |acid )?house", "house, four-on-the-floor kick, rolling bass, piano stabs, soulful vocal hook, club energy, 124 BPM", true),
  G("techno", "dance", "techno|industrial", "techno, pounding kick, hypnotic synth loop, dark atmosphere, sparse chopped vocal, 132 BPM"),
  G("trance", "dance", "trance|hardstyle|euro ?dance|rave", "trance, driving kick, rolling bass, soaring supersaw lead, airy female vocal, euphoric build and drop, 138 BPM", true),
  G("drum and bass", "dance", "drum ?(?:and|&|n|'n') ?bass|dnb|jungle(?: music)?", "drum and bass, fast breakbeats, deep reese bass, atmospheric pads, soulful vocal, 174 BPM"),
  G("dubstep", "dance", "dub ?step", "dubstep, half-time drums, growling wobble bass, tense build, huge drop, chopped vocal, 140 BPM"),
  G("EDM", "dance", "edm|electronic(?: dance)?(?: music)?|electro|dance(?:[- ](?:music|pop|track))|club(?: banger| music)", "EDM, big build and drop, bright synth lead, punchy kick, sing-along vocal hook, festival energy, 126 BPM"),
  G("lo-fi", "electronic", "lo[- ]?fi|chill ?hop|chill ?wave", "lo-fi hip-hop, soft vocal, dusty drums, mellow electric piano, vinyl crackle, sleepy and warm, 78 BPM"),
  G("ambient", "electronic", "ambient|new age", "ambient, slow evolving pads, soft wordless vocal, distant piano, spacious reverb, peaceful, 60 BPM", true),
  G("K-pop", "pop", "k[- ]?pop|j[- ]?pop", "K-pop, glossy group vocals with a rap break, punchy synths, tight drums, huge catchy chorus, energetic, 122 BPM"),
  G("orchestral", "classical", "orchestra(?:l)?|cinematic|symphonic|classical|epic trailer|film score", "cinematic orchestral, sweeping strings, brass, timpani, choir, emotional build, 80 BPM"),
  G("opera", "classical", "opera(?:tic)?", "operatic, powerful trained vocal, full orchestra, dramatic, 76 BPM"),
  G("musical theatre", "theatre", "musical theat(?:re|er)|show ?tune|broadway|cabaret", "musical theatre, expressive storytelling vocal, piano, pit orchestra, big finish, 112 BPM"),
  G("lullaby", "folk", "lullaby|nursery rhyme|children'?s song", "lullaby, soft gentle vocal, music box, warm acoustic guitar, tender, 66 BPM"),
  G("christmas", "seasonal", "christmas (?:song|carol|music)|carol", "Christmas song, warm vocal, sleigh bells, piano, strings, choir, festive, 104 BPM", true),
  G("afrobeats", "african", "afro ?beats?|amapiano|highlife", "Afrobeats, syncopated percussion, log drum bass, bright guitar, smooth vocal, sunny, 108 BPM"),
  G("bollywood", "indian", "bollywood|bhangra", "Bollywood, dhol and tabla, strings, sitar, soaring vocal, colourful and danceable, 108 BPM"),
  G("ballad", "ballad", "(?:power |piano |love )?ballad", "slow ballad, intimate vocal, piano, strings that grow, tender, 68 BPM"),
  G("pop", "pop", "(?:indie |electro |dream |bubblegum |teen )?pop", "pop, bright expressive vocal, punchy drums, warm synths, big catchy chorus, 116 BPM", true),
];
/** every style named in some words -> [{g, at, end, word}], the longest at a place, in their order (pure) */
function hits(text) {
  const t = low(text), H = []; for (const g of GENRES) { g.re.lastIndex = 0; for (let m; (m = g.re.exec(t));) { H.push({ g, at: m.index, end: m.index + m[0].length, word: m[0] }); if (!m[0]) g.re.lastIndex++; } }
  H.sort((a, b) => a.at - b.at || b.end - a.end); const out = []; for (const h of H) if (!out.some((q) => h.at < q.end && h.end > q.at)) out.push(h); return out;
}
const genresIn = (line) => hits(line).map((h) => h.g);
const SONGW = "(?:songs?|tracks?|tunes?|raps?|anthems?|ballads?|jingles?|numbers?|bangers?|beats?|versions?|remix(?:es)?|lyrics|music|vibes?|feel|sound|style|theme|flavou?r|one|genre)";
/** is the word used for a style here? (pure) */
function meant(t, h, n) {
  if (!h.g.loose && h.word !== "gangster" && h.word !== "gangsters" && h.word !== "gangsta" && h.word !== "thug") return true;
  const before = t.slice(0, h.at), after = t.slice(h.end); if (/\b(?:my|your|our|his|her|their|this|that|new|old)\s+$/.test(before) && !new RegExp("^[\\s,-]*(?:[\\w'&-]+[\\s,-]+){0,2}" + SONGW + "\\b").test(after)) return false;
  if (new RegExp("^(?:[\\s,/&-]|and|meets)*(?:[\\w'&-]+[\\s,-]+){0,2}?" + SONGW + "\\b").test(after)) return true;
  return n <= 5 || /\b(?:style of|styled? (?:like|as|to)|genre|style|theme|more|less|like|as|into|to|it|be|sounds?|sounding|in|want|make|made|proper|real|full|pure|hard|dark|some|with|a bit(?: of)?|kind of|sort of|and|meets|asked for|wanted|said|\/|,|&)\s*:?\s*(?:an?\s+)?(?:(?!the\b|my\b|your\b|our\b)[\w'-]+\s+)?$/.test(before);
}
/** the words that say what the song is ABOUT are not its style (pure) */
const aboutOut = (t) => t.replace(/\b(?:about|called|named|titled|(?<!asked |wanted |went )for)\s+(?!me\b|us\b|a (?:song|track)\b).*?(?=,|;|\.(?:\s|$)|!|\?|\n|$|\s(?:in|with|as|but|and make|make|do it|in the)\s+(?:an?\s+|the\s+|it\s+)?(?:[\w'&-]+\s+){0,3}(?:style|genre|vibe|beat|feel|sound|voice|vocals?|rap|hip[- ]?hop)\b|\sin the style\b|\sbut\b)/g, " ");
const NOPE = /\b(?:not|no|without|don'?t (?:want|like|make it)|isn'?t|instead of|rather than|stop (?:with )?(?:the )?|less|never|made it|it'?s|i (?:like|love|hate)|you (?:made|did|gave|wrote)(?: me)?(?: it)?)\s+(?:an?\s+|any\s+|the\s+|so\s+|too\s+|more\s+)?(?:[\w'-]+\s+)?$/;
/* ---- the instruments, the voice, the tempo he names */
const PARTS = ["saxophone|sax", "piano", "organ", "violins?", "strings", "cello", "trumpets?", "brass", "horns?", "flute", "harmonica", "banjo", "fiddle", "(?:pedal |lap )?steel guitar", "(?:acoustic|electric|bass|slide|nylon|distorted) guitars?", "guitars?", "synths?|synthesi[sz]ers?", "808s?(?: bass)?", "drum machine", "(?:live |heavy |big )?drums", "beat ?box(?:ing)?", "choir", "bells", "didgeridoo", "turntables|scratching|record scratches", "tabla", "sitar", "accordion", "ukulele", "bagpipes", "whistling", "hand ?claps", "autotune",
  "(?:deep |raspy |gravelly |soft |young |older |strong )*(?:male|female|man'?s|woman'?s) (?:voice|vocals?|singer|rapper)", "(?:deep|raspy|gravelly|breathy|husky) (?:voice|vocals?)", "duet", "spoken word", "\\d{2,3} ?bpm", "(?:minor|major) key", "(?:in )?[a-g](?: ?(?:sharp|flat|#))? (?:minor|major)", "instrumental"].map((r) => new RegExp("\\b(?:" + r + ")\\b", "gi"));
const MOODS = /\b(?:dark(?:er)?|angry|aggressive|menacing|sad(?:der)?|melancholic|happy|happier|upbeat|joyful|romantic|dreamy|spooky|epic|chilled?(?: out)?|laid[- ]back|hard(?:er)?|soft(?:er)?|fast(?:er)?|slow(?:er)?|energetic|moody|gritty|funny|heavy|heavier)\b/gi, MOODIS = { darker: "dark", sadder: "sad", happier: "happy", harder: "hard", softer: "soft", faster: "fast", slower: "slow", heavier: "heavy" };
function partsOf(t) {
  const yes = [], no = [], said = t.replace(/\b(?:about|called)\b[^,;.]*/g, " "); for (const re of PARTS) { re.lastIndex = 0; for (let m; (m = re.exec(said));) { const b = said.slice(Math.max(0, m.index - 34), m.index), w = m[0].replace(/^in /, "").replace(/\bsax\b/, "saxophone").trim(), neg = /\b(?:no|without|lose|drop|remove|cut|take out|less|don'?t want)\s+(?:the |any |more |that |so much )?(?:[\w'-]+ )?$/.test(b); if ([...yes, ...no].some((q) => q.includes(w))) continue; (neg ? no : yes).push(w); } }
  return { yes: yes.filter((w, i) => !yes.some((q, j) => j !== i && q !== w && q.includes(w))), no };
}
/** one message (pure) -> {genres, like, parts, no, moods} | null */
function said(text0) {
  const raw = noQ(String(text0 || "")).replace(/[‘’]/g, "'"), t0 = low(raw); if (!t0.trim()) return null; const t = aboutOut(t0), n = t0.trim().split(/\s+/).length, genres = [], not = [];
  for (const h of hits(t)) { if (!meant(t, h, n)) continue; if (NOPE.test(t.slice(0, h.at))) { not.push(h.g); continue; } if (!genres.includes(h.g)) genres.push(h.g); }
  // "in the style of <somebody>" - a name we have no style for
  let like = ""; const m = /\b(?:in the (?:style|vein|spirit|manner) of|(?:in an? |the )?style (?:of|like)|sounds? like|sounding like|(?:a |that )?(?:song|track|something|one|it) like|(?:style|genre|music theme|theme|music style)\s*(?:is|=|:)|make it like|similar to|inspired by|à la|a la)\s+(?:an?\s+|the\s+|some\s+)?([^,;.!?\n]{2,60})/i.exec(raw);
  if (m) { const w = m[1].replace(/\s+(?:about|and make|and put|and add|for|with|please|but|song|songs|track|music|does|would|do)\b.*$/i, "").trim(); if (w && !/^(?:this|that|it|these|the last|before|me|you|what|how)\b/i.test(w) && !hits(w).some((h) => h.word.length >= low(w).length * 0.5)) like = w; }
  const P = partsOf(t), moods = [...new Set((/\b(?:make|more|sound|mood|feel|vibe|style|theme|music|song|track|beat|rap|tempo)\b/.test(t) || n <= 4 ? t.match(MOODS) || [] : []).map((w) => MOODIS[w] || w))].slice(0, 3); if (genres.length && !not.length) { /* as he said */ }
  if (!genres.length && !like && !P.yes.length && !P.no.length && !moods.length) return null; return { genres: genres.slice(0, 3), like, parts: P.yes.slice(0, 6), no: P.no.concat(not.map((g) => g.name)), moods };
}
const isNew = (text) => new RegExp("\\b(?:write|make|create|compose|do|give|gimme|need|want|record|pen)\\s+(?:me\\s+|us\\s+)?(?:up\\s+)?(?:an?|another|some|one|new)\\s+(?:[\\w'&/-]+[\\s,]+){0,6}?" + SONGW.replace("|music|vibes?|feel|sound|style|theme|flavou?r|one|genre", "") + "\\b|\\b(?:new|another|different) (?:[\\w'&-]+ ){0,3}?(?:song|track|tune|rap)\\b", "i").test(noQ(text)) && !/\b(?:make|turn|change) (?:it|this|that)\b/i.test(noQ(text));
/** what the music is to be: this message's words, and for a new song (or "yes, write it") what he said just before too (pure) */
function wanted(text, turns, o) {
  const now = said(text), x = o || {}; let w = now;
  if (!(now && (now.genres.length || now.like)) && x.back) for (const u of (turns || []).filter((q) => q && q.role === "user").slice(-4).reverse()) { const p = said(u.content); if (p && (p.genres.length || p.like)) { w = Object.assign({}, p, { parts: [...new Set(p.parts.concat(now ? now.parts : []))], no: [...new Set(p.no.concat(now ? now.no : []))], moods: now && now.moods.length ? now.moods : p.moods }); break; } }
  if (!w) return null; const G0 = w.genres; return Object.assign({}, w, { line: G0.length ? lineOf(G0) : "" });
}
/** a STYLE line for these styles: the first one's whole sound, the others named in it (pure) */
function lineOf(Gs) { const a = Gs[0], rest = Gs.slice(1).map((g) => g.name); return rest.length ? a.line.replace(/^[^,]+/, (h) => `${h} with ${rest.join(" and ")}`) : a.line; }
/** is it what he asked for: each style he named is in it, and it does not open with another one (pure) */
function fits(style, want) {
  if (!want || !want.genres.length) return true; const has = genresIn(style); if (!has.length) return false; const fam = want.genres.map((g) => g.fam), core = want.genres;
  return core.every((g) => has.includes(g) || (g.name === "hip-hop" && has.some((h) => h.fam === "rap")) || (g.name === "rock" && has.some((h) => h.fam === "rock"))) && fam.includes(has[0].fam);
}
/** near enough (gangsta asked, "dark hip-hop" written): his own word goes in front; "" = it is another music altogether (pure) */
function near(style, want) { const has = genresIn(style); if (!want || !want.genres.length || !has.length || has[0].fam !== want.genres[0].fam || want.genres.some((g) => !has.some((h) => h.fam === g.fam))) return ""; const miss = want.genres.filter((g) => !has.includes(g)); return miss.map((g) => g.name).concat(style).join(", "); }
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function dress(style0, want) {
  let s = String(style0 || "").trim().replace(/[\s.]+$/, ""); if (!want) return s;
  if (want.like) for (const nm of want.like.split(/\s+(?:and|&|meets|x)\s+|\s*\/\s*/)) { const words = nm.replace(/'s$/i, "").trim(); if (words.length > 2) s = s.replace(new RegExp("(?:,\\s*)?(?:\\b(?:in the (?:style|vein|spirit) of|reminiscent of|inspired by|similar to|sounds? like|like|à la|a la)\\s+)?\\b" + esc(words) + "(?:'s)?(?:[- ](?:style|like|esque|inspired|type))?\\b", "gi"), ""); }
  for (const w of want.no) { const stem = low(w).replace(/s$/, ""); const L = s.split(/\s*,\s*/).filter((p) => !low(p).includes(stem)); if (L.length && L.length < s.split(/\s*,\s*/).length) s = L.join(", "); }
  const have = low(s), bpm = want.parts.find((p) => /bpm$/.test(p)); if (bpm) s = /\d{2,3} ?bpm/i.test(s) ? s.replace(/\d{2,3} ?bpm/i, bpm.replace(/ ?bpm/i, " BPM")) : s + ", " + bpm.replace(/ ?bpm/i, " BPM");
  const v = want.parts.find((p) => /\b(?:fe)?male|\bman|\bwoman/.test(p)); if (v) { const f = /female|woman/.test(v); s = s.replace(f ? /\b(?:male|man's)\b/gi : /\b(?:female|woman's)\b/gi, f ? "female" : "male"); }
  const add = want.parts.filter((p) => p !== bpm && !(p === v && (/female|woman/.test(v) ? /\bfemale\b/i : /\bmale\b/i).test(s)) && !have.includes(low(p).replace(/s$/, ""))).concat((want.moods || []).filter((q) => !have.includes(q)));
  if (add.length) { const L = s.split(/\s*,\s*/), at = Math.min(L.length, 2); L.splice(at, 0, ...add); s = L.join(", "); } return s.replace(/\s*,\s*(?:,\s*)*/g, ", ").replace(/^[,\s]+|[,\s]+$/g, "").slice(0, 600);
}
/** in words, for her and for the short calls (pure) */
const say = (w) => [w.genres.map((g) => g.name).join(" + "), w.like ? `the sound of "${w.like}"` : "", w.parts.length ? "with " + w.parts.join(", ") : "", (w.moods || []).join(", "), w.no.length ? "NOT " + w.no.join(", ") : ""].filter(Boolean).join("; ");
function nudge(w) {
  if (!w) return ""; return `THE MUSIC TIM ASKED FOR: ${say(w)}. The song is that - not country, not pop, not what the last song was, unless he said so. The STYLE line opens with it${w.line ? ` (like: ${w.line})` : ""}, and the words are written the way that music is written${w.genres.some((g) => g.fam === "rap") ? ": rapped verses, long rhythmic lines, rhymes inside the lines, a short hook" : ""}.${w.like ? ` Never put the name "${w.like}" in the STYLE line: say in plain words what it sounds like (genre, voice, instruments, groove, BPM).` : ""}`;
}
module.exports = { GENRES, genresIn, said, wanted, fits, near, dress, nudge, say, isNew, lineOf };
