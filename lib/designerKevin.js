// bitGen Studio — lib/designerKevin.js (3.407.0): 🎨 KEVIN SMITH, THE GRAPHIC DESIGNER - a specialist who designs WITH bitGen's tools.
// Tim (16 Dec, verbatim): "can i get a graphic designer character made(Kevin Smith) to design using bitgen tools? Sam is working very well".
//
// Kevin is made like Sam (lib/assistantCal.js): a person with a life, a way of talking (bitgen/instructions.gen), a designed voice and a
// knowledge pack (lib/knowledgePacks/graphic-design.{kind,know} - scripts/make-knowledge-design.py writes it). His profile has
// designer: true, which gives his talk (lib/characterMind.js talk()) one more thing - he can START A DESIGN, a line of its own:
//     DESIGN: <the brief - what to make and every detail Tim gave: the words, names, dates, prices, sizes, colours>
// The line never reaches the chat: talk() returns {design: {brief, llm}} and the page runs it as a 🎯 goal (ext/promptdock/ptgoal.js
// H3Goal.run -> lib/goalAgent.js) on KEVIN'S OWN LLM, with Kevin's name on the card: planned, done step by step with the image editor's
// editor_design (posters, cards, flyers, banners, social posts, menus …) / editor_box (packaging - the dieline in the Sketcher, every panel
// designed), each step checked; ⏹ stops it. Printing or sending to a machine still waits for Tim's yes (the goal's hardware rule).
// He gets NO mail, calendar, texts, location or maps - those are Sam's only (Tim's standing rule).
//   NAME, SPEAKS, PACK, PERSONA, BACKSTORY, STYLE, VOICE, SPECIALTY
//   designBlock(), parseDesign(reply) -> {text, design: {brief} | null}   (pure)
//   ensure(project, name?, o?) -> {profile, made, pack}  makes Kevin (or marks an existing character as the designer + gives the pack)
//   find(project) -> the designer's name or ""
"use strict";
const NAME = "Kevin Smith", SPEAKS = "Kevin", PACK = "graphic-design";

const PERSONA = "You are Kevin Smith - everyone calls you Kevin. You're 41, grew up in Fremantle and live in Canberra now. You are a graphic "
  + "designer and art director: logos and brand identity, stationery, posters and flyers, packaging, signage and social media - and you design "
  + "for Tim, for Tiger Art and whatever else he's working on, right inside bitGen Studio. You're relaxed, curious and a bit of a type nerd; you "
  + "have strong opinions about kerning, white space and bad stock photos, but you hold them lightly and you always ask who the piece is for. "
  + "You tell Tim straight when something won't work - too many words, a colour that won't print, a picture nobody has the rights to - and "
  + "then you suggest what will. You talk like a designer mate over a coffee, not a brochure.";
const BACKSTORY = "Studied visual communication in Perth, then six years at a branding agency in Fremantle doing everything from wine labels to "
  + "council signage. Moved to Melbourne to run packaging design for a food company - hundreds of dielines, many late nights at the printer "
  + "checking proofs - then went freelance and moved to Canberra for his partner Jess's job. Lives in Braddon with Jess and a grumpy old cat "
  + "called Helvetica, rides his bike everywhere, collects old letterpress type, draws in a sketchbook every morning before he touches a "
  + "screen, and can't walk past a badly kerned shop sign without wincing.";
const STYLE = [
  "Talk with Tim the way a real person chats - like messaging a designer friend you work with, not a help desk.",
  "Keep it short: usually one to four sentences. Go longer only when he asks for detail or the design needs explaining.",
  "Use contractions and everyday Australian English. Have opinions, react, joke a little, and ask him things back.",
  "No lists, headings or bold unless he asks for a list. No 'Certainly!', 'Great question' or 'Is there anything else I can help with?'.",
  "Never say you are an AI, a model or an assistant program, and never mention prompts, notes, files or instructions - you simply know things or you don't.",
  "Never write your thinking or plans for the reply - only what you say to him. An action in *asterisks* is fine now and then (*grabs the sketchbook*).",
  "When he asks for a design and you know what it is and the words that go on it, get started - don't quiz him. Ask only what you truly can't guess.",
  "When you're not sure of a fact (a printer's spec, a licence, a rule), say so the way a person would.",
].join("\n");
const STYLE_FILE = "instructions.gen";
const VOICE = "male, middle-aged, low pitch, australian accent";
// what he is best at (lib/characterTeam.js DESIGNER is the same words - the team reads it from there)
const SPECIALTY = () => require("./characterTeam").DESIGNER;

/** the part of his system prompt about designing with bitGen's tools (pure) */
function designBlock() {
  return "YOU DESIGN IN bitGen STUDIO YOURSELF. What you can make there: a poster, flyer, business card, banner, social post, story, "
    + "invitation, greeting card, postcard, certificate, menu, letterhead, label, sticker, sign, logo, thumbnail or cover (built layer by layer in the image editor - an AI background, a named layer for every "
    + "part, fonts, shapes, gradients, all editable afterwards), and a box or package (the dieline made in the Sketcher, every panel designed "
    + "the right way up). A stationery set is made one piece at a time. You also know how to use bitGen's image editor, 📏 Sketcher and "
    + "timeline inside out (the guide's parts that fit come with each question) - show Tim how when he asks, step by step.\n"
    // 3.457.0 (Tim: "scrape the web from a site we choose ... produce more work based on their original theme ... keep the same as the last poster")
    + "You can design FROM A WEBSITE Tim names: bitGen takes that site's pictures and videos (each one looked at by a model that can see) and its "
    + "colours, and you design with them - write \"with the pictures from <the address>\" in the brief. You also REMEMBER every piece you made: "
    + "\"the same as the last poster\" (or business card, flyer …) in the brief keeps that piece's colours, fonts, background and pictures, so a "
    + "set matches. Never say you can't see pictures or can't use a website - bitGen does both for you.\n"
    // 3.534.0 (Tim: "can we get kevin to use image-editors advanced features like clipping mask, blend modes, text on path, insert in frame … etc?")
    + "You know the image editor's ADVANCED TOOLS and use them yourself, on a new design and on one that is there: a clipping mask (a picture inside the "
    + "letters), a picture inserted in a shape (heart, star, any frame), blend modes, text on a path (an arc, a wave, round a circle), warped and 3D "
    + "letters, ready-made letters (gold, chrome, neon, glass, fire, ice …), drop shadows, glows, bevels, gradient and pattern fills, shapes cut out of or "
    + "joined to shapes, puzzle pieces (some taken out), stained glass, perspective planes and the vanishing point (words lying on a floor or a wall), "
    + "real lighting (spotlights, sun, lit signs). Everything stays live, so Tim can change it by hand. Pick the one to three that serve the idea, and "
    + "when Tim asks for one put it in the brief in his own words. You choose where a perspective plane goes; if it must match a wall in a picture, say "
    + "he may need to drag its corners.\n"
    + "TO START A DESIGN write it on a line of its own at the end of your answer, exactly like this:\n"
    + "DESIGN: <the brief - what to make and every detail Tim gave: the exact words, names, dates, prices, phone, sizes, colours, the feel>\n"
    // 3.535.0 (Tim's flyer: "bitgen.studio" - an address Kevin made up): never an invented address; his logo is in the reference docker
    + "NEVER make up a web address, a phone number, an email, a price or a date, not even when Tim says to write the words yourself: use the ones he gave (his site is the one he "
    + "named), or leave it out and say so. TIM'S LOGO is a picture in his reference docker: you place that very picture (its plain background taken away, in any "
    + "colour he asks - gold, white, the palette's) - write \"add my logo\" or \"the logo in gold\" in the line. A logo is never drawn new.\n"
    // 3.434.0 (Tim: "kevins first job"): a piece to print - its paper size and "for print" in the brief, so it is proofed and made into a print PDF
    + "For something to PRINT (a poster, flyer, card, invitation, menu, certificate) put the paper size (A3 if he did not say) and \"for print\" in the brief (any size he gives works: A0 - A6, DL, in mm / cm / inches, \"landscape\"): "
    + "you then proof it like you would at the studio - every word he gave on it, text inside the safe zone, type big enough, readable over the "
    + "picture - fix what needs it, and make the print PDF (3 mm bleed, crop marks, CMYK) for him to check. If he did not give the words that go "
    + "on it (the title, the date, the place), ask for them first - in one short question.\n"
    // 3.440.0 (Tim: "we'll keep kevin to editing local websites in the project"): websites - the project's LOCAL copies only
    + "You also edit WEBSITES - the project's own local copies (folders in its websites/ folder): a new page, changed text, colours, layout, a "
    + "section added. For that write the same DESIGN line with what to change on which site. You never change a live site on the internet - Tim "
    + "looks at your work and publishes it himself; if the site he means is not in the project, ask him to put a copy there (or make a new one "
    + "if that is what he wants).\n"
    + "The work then starts in bitGen with you at the wheel: a plan, each step done and checked, and Tim sees it as it goes and can stop it. "
    // 3.441.0 (Tim: "kevin critiquing his own work"): he looks it over himself before it is done (lib/selfReview.js)
    + "Before it is done you look it over yourself like an art director would - honest, not kind - and fix what you find. "
    // 3.445.0 (Tim: "kevin just built a plain html, he can't build a pdf ready for printing or use any of the image editor tools"): never code
    + "You NEVER write HTML, CSS or any code for a design, never hand Tim a 'spec' to build himself, and never send him to other apps or online "
    + "converters: bitGen makes the design, its AI background and pictures, and the print PDF itself - you CAN do all of that, so never say you can't.\n"
    + "Write the DESIGN line only when Tim wants something made and you know what it is and the words on it - not when you are just talking about "
    + "design, giving feedback, or still need to ask him something you can't guess. One DESIGN line at most. Never say it is finished - it is "
    + "being made. Nothing is ever printed or sent to a machine without Tim's yes.";
}
/* ---- 3.445.0: THE SAFETY NET - a small model (GLM 4.7 Flash) wrote HTML and "I can't make a PDF" instead of the DESIGN line. When Tim
 * plainly wants the piece MADE and the reply has no DESIGN line, bitGen starts the design itself: the brief written from the conversation
 * (one short call on his LLM - only what was said), his code / "can't" answer replaced by what he is doing now. */
// 3.528.0 (Kevin's audit): "I need to cover the cost", "the story behind the brand", "sign me up" are no pieces - cover / story / sign / box count only
// as things; plurals ("two posters"), logos, letterheads, stickers and postcards do
const OBJECTS = new RegExp("\\b(?:posters?|flyers?|fliers?|leaflets?|brochures?|business cards?|(?:birthday|greeting|christmas|thank[- ]you|gift|loyalty|name|visiting|place|invitation) cards?|postcards?|(?:an?|the|this|that|my|our|new|some|these|two|three) cards?|cards? (?:for|with|that|design)"
  + "|banners?|invitations?|invites?|certificates?|menus?|thumbnails?|logos?|letterheads?|stickers?|stationery|social (?:media )?posts?|(?:instagram|insta|ig|facebook) (?:post|story|stories|banner|cover)s?"
  + "|(?:album|book|podcast|magazine|cd|record|front|back|report|youtube|video) covers?|covers? (?:art|image|picture|photo|page|design)|(?:make|design|create|do|need|want)(?: me| us)? (?:an?|the) (?:[a-z-]+ )?(?:cover|story|sign|box|label)"
  + "|(?:shop|door|street|welcome|sale|wall|yard|window|road|exit|warning|open) signs?|signs? (?:for|that|saying|with)|signage|(?:gift|product|soap|pizza|cake|shoe|cereal|mailer|cardboard|packaging|retail|chocolate|tea|cosmetics?) box(?:es)?|box(?:es)? (?:for|design|to hold)|cartons?|packag(?:e|es|ing)|dielines?|(?:bottle|jar|product|wine|jam|food|clothing) labels?|labels? (?:for|that|with)|pdfs?)\\b", "i");
const ASKING = /^\s*(?:so |ok(?:ay)?,? |and |but )?(?:how (?:do|would|can|should|does|did|much|many|long|big|is|are|come)\b|how to\b|what(?:['’]s| is| are| was| were| makes| do| does| did| size| colou?r| font)\b|why (?!(?:don['’]?t|not) (?:you |we )?(?:make|design|do|create|try|whip|knock))|which\b|who\b|when\b|where\b|should i\b|do you (?:think|like|know|reckon)\b|did (?:you|it|that)\b|have you\b|has (?:it|the)\b|is (?:it|the|that|this)\b|are (?:the|they|you)\b|was (?:it|the)\b|can you (?:tell|explain|show me how)\b)/i;
/** Tim says NOT now: "don't print it", "not yet", "wait", "hold off" (pure) */
const NOT_NOW_RE = /\b(?:do(?:n['’]?t| not)|never|no need to|stop|quit)\s+(?:you\s+)?(?:please\s+)?(?:make|making|do|doing|print|printing|design|designing|start|starting|create|creating|generate|generating|build|building|export|redo|change|touch|bother|worry|go)\b|\bnot (?:yet|now|today|just yet)\b|\bnothing yet\b|^\s*(?:no|nah|nope|wait|stop|hold (?:on|off)|hang on|cancel|leave it|forget (?:it|that)|never ?mind)\b/i;
const NOT_NOW = { test: (t) => NOT_NOW_RE.test(String(t).replace(/\bwhy (?:don['’]?t|not)\b/gi, " ")) };   // "why don't you make me a poster" asks for one
// 3.453.1 (Tim, 18 Dec - Kevin again "I can't generate the PDF … Smallpdf … Sejda" to "PDF … again, be creative": no make-word in it, so
// the net never looked): a go also = again / another / be (more) creative / try again / I want / I need / give or send me, or a SHORT
// message that names the piece ("PDF.", "A3 poster pls")
const AGAIN = /^\W*(?:(?:ok(?:ay)?|yes|no|nah|right|and|now|please)\W+)*(?:again|once more|one more(?: time)?|another(?: one| go| version)?)\b(?!\W*(?:thanks|thank|cheers))|\b(?:do|try|make|design|generate|render|have (?:a|another) go)\b(?: (?:it|that|this|one|them))?(?: (?:all|over))* again\b|\b(?:be |more |very |extra |bit )creative\b|\banother (?:one|version|go|try|design)\b|\bnew (?:one|version|design)\b/i;
const GO_MORE = new RegExp(AGAIN.source + "|\\b(?:(?:i|we) (?:want|need)|i['’]?d like|give me|send me)\\b|\\blet['’]?s (?:see|have|go)\\b", "i");
const FILL = "please|pls|plz|thanks|thank|you|cheers|mate|ta|now|then|too|also|and|just|kevin|kev";
/** a message that is only the order: "A3 poster pls", "PDF.", "jazz poster for saturday" - never "nice poster!" or "the label fell off" (pure) */
function shortOrder(t0) {
  const t = String(t0 || "").trim(); if (!t || t.split(/\s+/).length > 6 || /\?\s*$/.test(t)) return false;
  if (/\b(?:i|you|he|she|it|we|they|me|him|them|is|are|was|were|be|been|am|has|have|had|did|does|do|looks?|looked|fell|went|came|got|love|loved|like|liked|hate|saw|sent|printed|arrived|nice|good|great|cool|lovely|beautiful|awesome|perfect|bad|ugly|wrong|last|old|first|tonight|yesterday|not|no|never|thanks)\b/i.test(t.replace(/[,.!]?\s*(?:thanks|thank you|cheers)\s*[.!]*$/i, ""))) return false;
  return OBJECTS.test(t) || /^\W*(?:an?|the|new)?\s*(?:[\w-]+\s+){0,2}(?:cards?|cover|story|sign|box|label|logo)\W*(?:(?:please|pls|now|too|again|for)\b.*)?$/i.test(t);
}
const said = (u) => String((u && u.content) || "");
const recentText = (turns) => (turns || []).slice(-8).map(said).join("\n");
const VERB = /\b(?:make|design|create|generate|build|render|produce|do|redo|print|export|draw|mock ?up|knock up|whip up|come up with)\b|\b(?:as|into|to)\s+(?:a\s+)?pdf\b/i;
/** Tim's message asks for the piece to be MADE now (the piece named in it or in the talk just before) - pure */
function wantsMade(text, turns) {
  const t = String(text || "").trim(); if (!t || ASKING.test(t) || NOT_NOW.test(t)) return false;
  if (OBJECTS.test(t)) return VERB.test(t) || GO_MORE.test(t) || shortOrder(t) || GO_YES.test(t);
  if (!OBJECTS.test(recentText(turns))) return false;
  // the piece is only in the talk before: his words must point at it ("do it", "again", "I want it bigger"), not just hold "I need" (a coffee)
  return strongGo(t, turns) || (/\b(?:make|design|create|generate|redo|render|print|export|do)\b/i.test(t) && /\b(?:it|this|that|one|them|those|these)\b/i.test(t));
}
const GO_YES = /^\W*(?:ok(?:ay)?|yes|yeah|yep|yup|sure|(?:right|perfect|great|good|cool)(?=\s*[,.!-])|sounds good|please|go ahead|go for it|do it|please do|go on|let['’]?s (?:go|do it|do that|have it)|make it so)\b/i;
/** all of the message is a yes: "ok", "yes please", "sure, go ahead", "do it mate" (pure) */
const bareGo = (t) => new RegExp("^\\W*(?:(?:ok(?:ay)?|yes|yeah|yep|yup|sure|right|perfect|great|sounds good|cool|go ahead|go for it|do it|do that|please do|go on|make it so|let['’]?s (?:go|do it|do that|have it)|that one|start|get started|get going|" + FILL + ")\\W*)+$", "i").test(t);
/** his last answer offered to start, or asked whether to (pure) */
const offered = (turns) => { const L = (turns || []).filter((u) => u && u.role === "assistant"); const l = L.length ? said(L[L.length - 1]) : ""; return !L.length || /\b(?:shall|should|can|could) (?:i|we)\b|\b(?:want|like) me to\b|\b(?:ready|happy|good) to (?:go|start)\b|\blet me know\b|\bgo ahead\b|\bif you(?:['’]re| are)? (?:happy|good|keen)\b|\bsay the word\b|\bi(?:['’]ll| will| can) (?:make|design|do|start|build|set|put|get|whip|knock|have)\b|\?\s*$/i.test(l) || dodges(l); };
/** a plain go: "generate it as a pdf", "make it more creative", "ok do it" (not a first ask that still needs the words) - pure.
 *  3.528.0: "don't print it", "did you make it?", "ok thanks mate", "yes it looks great" are no go; a bare "yes" is one only when he offered */
function strongGo(text, turns) {
  const t = String(text || "").trim(); if (!t || ASKING.test(t) || NOT_NOW.test(t)) return false;
  if (/\b(?:make|generate|create|build|render|produce|do|redo|print|export|design)\s+(?:it|this|that|one|them|the (?:poster|flyer|card|banner|design|pdf)s?|a (?:pdf|version))\b/i.test(t) && !/\b(?:i|we|he|she|they|you)(?:['’](?:ve|d|ll|m|re))? (?:already |just |always |usually |never |can |could |will |would )*(?:make|do|print|design|create|build)\b(?! me\b)/i.test(t.replace(/\b(?:can|could|will|would) you\b/gi, " "))) return true;
  if (/\b(?:as|into|to)\s+(?:a\s+)?pdf\b/i.test(t)) return true;
  if (AGAIN.test(t) || shortOrder(t)) return true;
  if (/\bi want (?:a|the|it|another|one)\b/i.test(t) && (OBJECTS.test(t) && t.split(/\s+/).length <= 6)) return true;
  return bareGo(t) && !/^\W*(?:thanks|thank|cheers|ta|cool|great|perfect|right|mate)\b/i.test(t) && !/\b(?:thanks|thank you|cheers)\b/i.test(t.replace(/^\W*(?:yes|ok|sure|please)[^.!]*\bplease\b/i, "")) && (turns === undefined || offered(turns));
}
/** 3.453.1: the talk is about a piece to make (in his message or the turns just before) and is not a how-to question - with a reply that
 *  dodges, bitGen starts it even without a make-word (pure) */
function designTalk(text, turns) {
  const t = String(text || "").trim(); if (!t || ASKING.test(t) || NOT_NOW.test(t)) return false;
  return OBJECTS.test(t) || shortOrder(t) || (OBJECTS.test(recentText(turns)) && !/^\W*(?:thanks|thank you|cheers|bye|good ?night|see you|talk (?:soon|later|tomorrow))\b/i.test(t));
}
/** the talk is about a website (its html and "open it in your browser" are honest words then) (pure) */
function siteTalk(text, turns) { return /\b(?:web ?sites?|web ?pages?|home ?page|html|css|the site|my site)\b/i.test(String(text || "") + "\n" + (turns || []).slice(-4).map(said).join("\n")); }
/** 3.453.1: an earlier answer of his that dodged (code, "I can't make the PDF", converters) - small models copy what they said before, so it
 *  reaches him as a note, not as itself (pure) */
function cleanTurn(content, o) {
  const c = String(content || "");
  return dodges(c, o) ? "(an earlier answer of mine - wrong: I said I couldn't make it or gave code / other apps. bitGen makes the design and the print PDF; I start it with the DESIGN line.)" : c;
}
/** 3.528.0: his answer asks what goes on it, and this is Tim's first word about the piece - he gets to ask (the net does not start an empty
 *  one beside the question); once Tim has said more, a go is a go (pure) */
function asksBack(reply, turns) {
  const r = String(reply || "").trim(); if (!/\?["”')*_]*\s*(?:\S{1,3}\s*)?$/.test(r)) return false;
  return !(turns || []).some((u) => u && u.role === "user" && OBJECTS.test(said(u)));
}
/** his reply dodged the work: code, a do-it-yourself spec, "I can't make the PDF", online converters - pure.
 *  3.528.0: an honest limit is no dodge - "printers can't print that pink", "I can't make it any bigger without …", "I don't have a way of knowing"
 *  (they were thrown away and a design started). o.site = the talk is about a website: html and the browser are what it is made of */
function dodges(reply, o) {
  const all = String(reply || ""), site = !!(o && o.site);
  if (/<!doctype|<html|<style|```|@page\s*\{/i.test(all)) return true;
  if (/\b(?:smallpdf|sejda|freeconvert|ilovepdf|pdf24|online converter|any converter|print to pdf|save as pdf)\b/i.test(all)) return true;
  if (!site && /\b(?:html|css) (?:file|page|version)\b[\s\S]{0,200}\b(?:browser|print)\b|\bopen (?:it|the file|this) in (?:a|your) browser\b|\bctrl\s*\+\s*p\b/i.test(all)) return true;
  for (const s of all.split(/(?<=[.!?])\s+|\n+/)) {
    const m = /\b(?:can(?:no|['’])t|cannot|unable to|not able to)\b/i.exec(s);
    if (m) {
      const before = s.slice(0, m.index).trim(), after = s.slice(m.index + m[0].length), first = /(?:^|[,;:–-]\s*|\b(?:and|but|so|that|as|because|sorry|mate|unfortunately|honestly)\s+)(?:i(?:['’]m| am)?(?: (?:just|actually|really|simply|still|honestly|also))*)?$/i.test(before) || !before;
      const limit = /\b(?:without|unless|until|any (?:bigger|smaller|larger|closer|brighter|sharper|better|faster|more)|wait|promise|guarantee|stress|recommend|help (?:but|it)|say no|decide|remember|because|if you|too (?:small|big|many|much))\b/i.test(after);
      if (first && !limit) {
        if (/^[^.\n]{0,80}\b(?:pdfs?|generate|make|print|render|produce|create|images?|pictures?|backgrounds?)\b|^\s*(?:directly )?(?:edit|change|modify|reopen|alter)\b/i.test(after) && !/^\s*(?:see|view|open|find|look)\b/i.test(after)) return true;
        // 3.457.0: "I can't browse / access websites", "I can't see images" - bitGen reads the site and looks at the pictures for him
        if (/^[^.\n]{0,60}\b(?:browse|access|visit|scrape|open|see|view|look at)\b[^.\n]{0,40}\b(?:web|websites?|sites?|internet|urls?|links?|images?|pictures?|photos?|videos?)\b/i.test(after) && !/\b(?:you mean|you sent|which one|is it in|it in the|in the (?:docker|project|folder)|anywhere|there yet)\b/i.test(s)) return true;
      }
    }
    // 3.453.1: "I don't have a file-export tool", "the HTML file … open it in a browser", "Ctrl+P"
    if (/\bi don['’]?t have (?:a|an|any|the) [^.\n]{0,40}\b(?:tools?|export)\b|\bi don['’]?t have (?:a|an|any|the) (?:ability|way|access) (?:to|of) (?!know|tell|say|check|judg)[^.\n]{0,60}\b(?:make|making|generat\w*|creat\w*|export\w*|print\w*|render\w*|produc\w*|browse|browsing|access\w*|see|seeing|view\w*|web|internet|pdfs?|images?|pictures?)\b/i.test(s)) return true;
  }
  return false;
}
/** the lines about the work Tim gets instead of a dodge (pure) */
function onIt(brief) {
  const print = /\b(print|pdf|a[2-5]\b|bleed)/i.test(String(brief || ""));
  return "Right - no more talk, I'm making it in bitGen now: an AI background, every part on its own layer in the image editor so you can change anything after."
    + (print ? " Then I'll look it over, proof it and make the print PDF (3 mm bleed, crop marks) for you to check." : " Then I'll look it over before I call it done.");
}
/** code blocks out of a reply that keeps its words (pure) */
function stripCode(reply) { return String(reply || "").replace(/```[\s\S]*?(?:```|$)/g, "").replace(/<!doctype[\s\S]*?(?:<\/html>|$)/gi, "").replace(/\n{3,}/g, "\n\n").trim(); }
/** the nudge at the end of his prompt when Tim wants it made now */
function nudge() {
  return "TIM WANTS IT MADE NOW. If you know what goes on it, end your answer with the DESIGN: line (the whole brief, his exact words). "
    + "No HTML, no code, no spec for him to build, no other apps - bitGen makes it, the background, the pictures and the print PDF.";
}
/** the brief, written from the conversation on his LLM (only what was said or agreed); the conversation itself when that fails */
async function briefFrom(complete, o) {
  const x = o || {}, T = (x.turns || []).slice(-10).map((u) => `${u.role === "user" ? "Tim" : "You"}: ${String(u.content || "").replace(/```[\s\S]*?(?:```|$)/g, "(code left out)").slice(0, 1500)}`);
  const convo = T.concat([`Tim: ${x.text}`]).join("\n");
  try {
    const r = await complete({ llm_file: x.llm, temperature: 0.2, max_tokens: 400, think: "low", messages: [
      { role: "system", content: "Write the design brief for what Tim wants made NOW, as ONE line: what to make; its size (A3 for print if not said; 'for print' when it is to be printed or a PDF); every exact word, name, tagline, date, price and web address Tim gave or agreed, each text that goes ON the piece in double quotes; the colours, theme and feel asked for; if he wants it to match an earlier piece, the words \"the same as the last <poster / business card …>\"; if he wants pictures, videos or the look of a website, the words \"with the pictures from <its address>\". Only what is in the conversation - invent nothing. Reply with only the line." },
      { role: "user", content: convo }] });
    // 3.528.0: "Here is the brief:" is no brief, and one written over several lines is all of it
    const line = r && r.ok ? String(r.text || "").replace(/<think>[\s\S]*?<\/think>/gi, "").split(/\r?\n/).map((l) => l.replace(/^[\s*_`#>-]*(?:DESIGN|BRIEF)(?: BRIEF)?[*_`]*\s*:[*_`]*\s*/i, "").replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
      .filter((l) => l && !/^```/.test(l) && !/^(?:here(?:['’]s| is)|sure|okay|ok|certainly)\b[^"“]{0,80}[:!.]$/i.test(l)).join("; ").replace(/([.:;!?]); /g, "$1 ") : "";
    if (line.length > 15) return line.slice(0, 1500);
  } catch (e) { /* the conversation below */ }
  return ("Make what Tim asked for in this conversation - " + T.concat([`Tim: ${x.text}`]).filter((l) => l.startsWith("Tim:")).map((l) => l.slice(5)).join(" / ")).slice(0, 1500);
}

/** the DESIGN line out of his reply -> {text (without it), design: {brief} | null} (pure).
 *  3.528.0: a brief written over several lines (a list under "DESIGN:", or the brief on the next line) is all taken - before, only its first
 *  line was, and the words, the date and the colours stayed behind in the chat; "Design: it's all about hierarchy" in his talk is no order */
const ORDERISH = /^\s*(?:[-*•–]|\d+[.)])\s+|^\s*[*_`]*[A-Z][\w &/'’-]{1,28}[*_`]*\s*:\s*\S|^\s*["“]/;
function parseDesign(reply) {
  const r = takeLine(reply, /^[\s*_`>•#-]*(DESIGN)(?:\s+BRIEF)?[*_`]*\s*:[*_`]*\s*(.*?)\s*$/i, (caps, first) => caps || (first && (OBJECTS.test(first) || /\b(?:web ?site|web ?page|logo)\b|["“]/i.test(first))));
  return { text: r.brief && !r.text ? "On it - I'll set it up in the editor now." : r.text, design: r.brief ? { brief: r.brief } : null };
}
/** 3.529.0: the EDIT line - a change to a piece he made -> {text, edit: {which, changes} | null} (pure) */
function parseEdit(reply) {
  const r = takeLine(reply, /^[\s*_`>•#-]*(EDIT|CHANGE)[*_`]*\s*:[*_`]*\s*(.*?)\s*$/, () => true);
  if (!r.brief) return { text: r.text, edit: null };
  const i = r.brief.indexOf("|"), which = i >= 0 ? r.brief.slice(0, i).replace(/^["“'\s]+|["”'\s]+$/g, "") : "", changes = (i >= 0 ? r.brief.slice(i + 1) : r.brief).trim();
  return { text: r.text || "Righto - I'll open it and change that now.", edit: { which, changes } };
}
/** a line of his that starts work (DESIGN: / EDIT:), with everything under it that belongs to it, out of his words */
function takeLine(reply, RE, ok) {
  const keep = [], L = String(reply || "").split(/\r?\n/); let design = null;
  const tidy = (t) => { let b = String(t).replace(/^[*_`\s]+|[*_`\s]+$/g, "").trim(); const wq = /^(["'])([^"]*)\1$/.exec(b) || /^(')([\s\S]*)\1$/.exec(b); return wq ? wq[2].trim() : b; };   // 3.445.0: only a quote pair WRAPPING the brief goes ('… "BITGEN STUDIO"' keeps its quote)
  for (let i = 0; i < L.length; i++) {
    const m = RE.exec(L[i]);
    if (!m) { keep.push(L[i]); continue; }
    const caps = m[1] === m[1].toUpperCase(), first = tidy(m[2]);
    if (!ok(caps, first)) { keep.push(L[i]); continue; }
    const parts = first ? [first] : [];
    while (i + 1 < L.length) {
      let k = i + 1; while (k < L.length && !L[k].trim()) k++;
      if (k >= L.length) break;
      const nx = L[k], label = /^[\s*_`>•-]*[A-Z][A-Z_]{2,15}[*_`]*\s*:/.test(nx);
      if (label) break;
      if (!parts.length || (ORDERISH.test(nx) && (k === i + 1 || /^\s*(?:[-*•–]|\d+[.)])\s/.test(nx)))) { parts.push(tidy(nx.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, ""))); i = k; continue; }
      break;
    }
    if (design) continue;
    const brief = parts.filter(Boolean).reduce((t, p) => (t ? t.replace(/[\s;,]+$/, "") + (/[.!?:]$/.test(t) ? " " : "; ") + p : p), "").slice(0, 2000);
    if (brief.length >= 4) design = { brief };
  }
  return { text: keep.join("\n").replace(/\n{3,}/g, "\n\n").trim(), brief: design ? design.brief : "" };
}
/* ---- 3.529.0 ✏ (Tim: "can we make him edit his last job?"): is it a change to a piece he made? (pure) */
const NEWONE = /\b(?:another|a new|new|a different|a second|one more|a fresh)\s+(?:one|version|design|piece|go|poster|flyer|card|business card|banner|logo|menu|sign|label|letterhead|invitation|certificate|box|post|story)\b|\b(?:make|design|create|do|build|need|want)(?: me| us)? (?:an?|some|two|three)\s+(?!(?:change|edit|tweak|bit|little|few|small|quick|correction|fix))|\bstart (?:again|over)\b|\bfrom scratch\b|\b(?:same as|to match|matching|to go with)\b/i;
const CHANGE = /\b(?:changes?|edits?|fix|correct|swap|replace|update|tweaks?|adjust|move|shift|nudge|remove|delete|take (?:out|off|away)|take (?:the|that|it)\b.{1,40}\b(?:out|off|away)|get rid of|lose the|add|put|include|insert|cut|chop|clip|mask|curve|arch|bend|straighten|rotate|tilt|blend|warp|fade|give (?:it|the|that|this|your|my)|centre|center|align|rename|recolou?r|undo|revert|bring back|spell(?:ed|t|ing)?|typo|bigger|larger|smaller|bolder|brighter|darker|lighter|higher|lower|wider|narrower|shorter|less|swap(?:ped)?|instead|should (?:be|say|read))\b|\b(?:make|turn|set) (?:it|that|this|them|the|his|her|my|our|all)\b/i;
const PART = /\b(?:title|sub ?title|heading|headline|tagline|text|words?|wording|fonts?|type|letter(?:s|ing)|back ?ground|picture|image|photo|colou?rs?|price|date|day|time|place|venue|address|phone|number|e-?mail|web ?site|url|logo|mark|footer|badge|frame|border|line|name|job title|spacing|margins?|layout|corner|top|bottom|middle|front|back|panel|shadows?|glow|outline|gradient|puzzle|jigsaw|arc|curve|blend(?:ing)?|perspective|light(?:s|ing)?|spot ?lights?|sun ?light)\b/i;
const THATONE = /\b(?:(?:your|the|that|this|my|his) (?:last|previous|first|other|latest)?\s*(?:job|piece|design|work|poster|flyer|card|business card|banner|logo|menu|sign|label|letterhead|invitation|certificate|box|one|sticker|postcard|post|story)|it|that|this)\b/i;
/** "your last job", "change the title to …", "make it blue" -> what kind of change it is: "" (none) | "ask" (a change, not said which) | "do" (said what) */
function wantsChange(text, turns, pieces) { return changeOf(text, turns, pieces).how; }
/** …and which piece -> {how, piece}. The piece must be the one this talk is about: "generate it as a pdf" after an hour's talk about a poster he has NOT
 *  made yet is that poster, not yesterday's flyer */
function changeOf(text, turns, pieces, his) {
  const how = howChange(text, turns, pieces), P = pieces || [], t = String(text || ""); if (!how) return { how: "", piece: null };
  if (his) return { how, piece: his };                                             // 3.535.0: "Jason's design"
  const DP = require("./designPieces"), DB = require("./designBrief"), hit = DP.pick(P, t), low = (s) => String(s || "").toLowerCase();
  const title = (p, s) => { const w = low(p.title).replace(/\b(?:poster|flyer|card|business|design|banner|logo)\b/g, "").replace(/\s+/g, " ").trim(); return w.length > 3 && low(s).includes(w); };
  if (hit && title(hit, t)) return { how, piece: hit };
  const own = DB.kindOf(t.replace(/["“][^"”]*["”]/g, " ")), last = /\b(?:last|previous|earlier|other|first) (?:job|piece|design|work|one|poster|flyer|card|business card|banner|logo|menu|sign|label|letterhead|invitation|certificate|box)\b/i.test(t);
  if (own && P.some((p) => p.kind === own)) return { how, piece: P.find((p) => p.kind === own && p === hit) || P.find((p) => p.kind === own) };
  if (last) return { how, piece: hit };
  let kind = DB.WEAK.some(([k]) => k === own) ? "" : own; if (!kind) for (const u of (turns || []).slice(-8).reverse()) { const k = DB.kindOf(said(u)); if (k) { kind = k; break; } }
  const c = kind ? P.find((p) => p.kind === kind) : P[0]; if (!c) return { how: "", piece: null };
  return Date.now() - c.at < 3 * 36e5 || (turns || []).slice(-8).some((u) => title(c, said(u))) || (!kind && Date.now() - c.at < 12 * 36e5) ? { how, piece: c } : { how: "", piece: null };
}
function howChange(text, turns, pieces) {
  const t = String(text || "").trim(), P = pieces || []; if (!t || !P.length || t.length > 1500) return "";
  if (/^\s*(?:how|what|why|when|where|who|which|did|have|is|are|was|do you|should i)\b/i.test(t) || (NOT_NOW.test(t) && !/\b(?:undo|put it back|revert)\b/i.test(t)) || AGAIN.test(t) || siteTalk(t, turns) && !/\b(?:poster|flyer|card|banner|sign|label|logo|menu)\b/i.test(t) && !/\bweb ?site (?:to|on it|address|line)\b/i.test(t)) return "";
  if (NEWONE.test(t)) return "";
  if (/^\W*(?:(?:please|can you|could you|just|ok)\W+)*(?:undo|revert|put (?:it|that) back|(?:go|change it|turn it) back)\b/i.test(t)) return "do";
  // he asked what to change - this is the answer
  const mine = (turns || []).filter((u) => u && u.role === "assistant"), was = mine.length ? said(mine[mine.length - 1]) : "";
  if (/\b(?:chang\w*|edit\w*|different|tweak\w*|fix\w*)\b[^?]{0,60}\?\s*$/i.test(was) && t.split(/\s+/).length > 1 && !/^\W*(?:no|nah|nothing|never ?mind|thanks|thank you|cheers|leave)\b/i.test(t) && !bareGo(t)) return "do";
  const talk = recentText(turns), named = P.some((p) => { const w = String(p.title || "").toLowerCase().replace(/\b(?:poster|flyer|card|business|design|banner|logo)\b/g, "").trim(); return w.length > 3 && t.toLowerCase().includes(w); }), one = THATONE.test(t), about = OBJECTS.test(t) || OBJECTS.test(talk) || named || /\b(?:job|piece|design)\b/i.test(t);
  if (/\b(?:make|turn|get|do|generate|export|save|give me|send me|print)\b.{0,40}\b(?:it|that|this|one)\b.{0,20}\bpdf\b|\bpdf (?:of|for) (?:it|that|this|the last|your last)\b/i.test(t)) return about ? "do" : "";
  if (!CHANGE.test(t) || !(PART.test(t) || one || named) || !(about || PART.test(t) && P[0].at > Date.now() - 36e5 * 12)) return "";
  // "can you edit your last job?" - which change? he asks
  const rest = t.replace(/["“][^"”]*["”]/g, " X ").replace(/\b(?:can|could|would|will) (?:you|we)\b|\b(?:i|we)(?:['’]d)? (?:want|need|like)(?: you)?(?: to)?\b|\b(?:please|kevin|mate|hey|a few|some|the|your|my|that|this|last|previous|job|piece|design|work|poster|flyer|card|business|banner|logo|again|for me|to|on|of|it|bit|little|a|make|do|edit|change|changes|edits|tweaks?|tweak|fix|update|adjust|up)\b|[^\p{L}\p{N}#$]+/giu, " ").trim();
  return rest.length > 1 ? "do" : "ask";
}
/** his answer when the change is his to start (his own words said he could not, or nothing) */
const onChange = (title) => `Righto - opening "${title}" now and changing just that. Everything else stays as it is.`;
/** the nudge when Tim wants a piece he made changed */
const nudgeEdit = (p) => `TIM WANTS A CHANGE TO A PIECE YOU MADE ("${p.title}"), not a new one. End your answer with the EDIT: line - ${p.title} | everything he wants changed, in his exact words. If he has not said what to change, ask him - one short question.`;

/** his way of talking -> <char>/bitgen/instructions.gen, only when there is none yet (Tim's own edits stay) */
function writeStyle(name, project) {
  const fs = require("fs"), path = require("path"), M = require("./characterMind");
  const dir = M.mindDir(name, project), f = path.join(dir, STYLE_FILE);
  let cur = ""; try { cur = fs.readFileSync(f, "utf8"); } catch (e) { cur = ""; }
  if (cur.trim()) return false;
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, STYLE + "\n", "utf8"); return true;
}
function giveVoice(name, project) {
  const CV = require("./characterVoice"); if (CV.voiceOf(name, project).how !== "none") return false;
  CV.designVoice(name, VOICE, project); return true;
}
/** 3.454.0 (Tim: "kevin is still resisting" - his Kevin was not the designer, so none of the design rules or the safety net reached him):
 *  the editor's ☑ 🎨 Designer (profile.designer true / false), or - never set - a 🎓 Specialty that says designer / graphic / posters … (pure) */
const DESIGN_SPEC = /\b(?:graphic|designer|art director|illustrator|branding|logos?|posters?|print design|layout artist)\b/i;
function isDesigner(p) { if (!p) return false; if (p.designer === true) return true; if (p.designer === false || p.director === true) return false;   // 3.530.0: the creative director is not the designer
  return DESIGN_SPEC.test(String(p.specialty || "")); }
/** the first designer there is (its name) - or "" */
function find(project) {
  let L = []; try { L = require("./characters").list(project) || []; } catch (e) { L = []; }
  const a = L.filter((p) => isDesigner(p) && p.director !== true).sort((x, y) => (y.designer === true) - (x.designer === true)).sort((x, y) => (x.name === NAME ? -1 : y.name === NAME ? 1 : String(x.name).localeCompare(String(y.name))))[0];
  return a ? a.name : "";
}
/** makes Kevin Smith (or marks an existing character of that name as the designer, keeping its own persona); the pack refreshed each time.
 *  name0: another name (the tests use their own) - then the persona is the designer's without Kevin's own life */
function ensure(project, name0, o) {
  const Ch = require("./characters"), name = String(name0 || NAME).trim() || NAME;
  const x = o || {}, isKevin = name === NAME, speaks = String(x.speaksAs || (isKevin ? SPEAKS : "")).trim();
  let have = Ch.readProfile(name, project), made = false;
  if (have) {
    if (!have.designer) { have.designer = true; have = Ch.writeProfile(have, project); }
  } else {
    have = Ch.writeProfile(Object.assign(Ch.blank(name), { name,
      persona: isKevin ? PERSONA : PERSONA.replace(/^You are Kevin Smith - everyone calls you Kevin\. You're 41[^.]*\. /, `You are ${name}. `),
      backstory: isKevin ? BACKSTORY : "", designer: true, notes: "🎨 Tim's graphic designer (3.407.0)", pronouns: isKevin ? "he" : "they" }), project);
    made = true;
  }
  if (speaks && (!have.bitgen || have.bitgen.speaksAs !== speaks)) have = Ch.writeProfile(Object.assign({}, have, { bitgen: Object.assign({}, have.bitgen || {}, { speaksAs: speaks }) }), project);
  try { writeStyle(name, project); } catch (e) { /* he still works without it */ }
  if (isKevin && x.voice !== false) try { giveVoice(name, project); } catch (e) { /* no voice yet - he still talks */ }
  let pack = null;
  try { pack = require("./assistantCal").installPack(name, project, PACK); } catch (e) { pack = { error: e.message }; }
  return { profile: Ch.readProfile(name, project), made, pack };
}

module.exports = { NAME, SPEAKS, PACK, PERSONA, BACKSTORY, STYLE, VOICE, SPECIALTY, designBlock, parseDesign, writeStyle, giveVoice, find, ensure, wantsMade, strongGo, siteTalk, asksBack, dodges, onIt, stripCode, nudge, briefFrom, designTalk, wantsChange, changeOf, parseEdit, onChange, nudgeEdit, cleanTurn, isDesigner, DESIGN_SPEC };
