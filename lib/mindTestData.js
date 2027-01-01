// lib/mindTestData.js — 3.596.0: 🧪 THE MEMORY TEST'S PAST AND ITS QUESTIONS (lib/mindTest.js). All of it is made up for the test: nobody's real talks.
// Tim (1 Jan 2027, verbatim): "do u think we have enough for proof of concept with … sam knowing she is sam and remembering who kevin is and she has temporal awareness";
// "yeh, put sams test in after the maps".
//   build(me) -> {past: [{d: days ago, h, m, you, it}], questions: [{id, g, q, want, yes: [RegExp - all], no: [RegExp - none]}], other}
//   me = the name the character speaks under. The other one is Kevin, or Leslie when Kevin himself is tested.
// The past holds things that look alike on purpose (two boats, two market days, two tools lent out), so finding the right one counts.
"use strict";
const GROUPS = { who: "Who is who", past: "What happened", time: "When it was", not: "What it was never told" };
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
/** "I don't know", in any of the ways people say it */
const UNKNOWN = /\b(?:don't|do not|didn't|did not|haven't|have not|hasn't|has not|never|can't|cannot|couldn't|wasn't|isn't|no idea|no clue|not sure|unsure|no record|no memory|nothing about|not told|not mentioned|not something|no mention)\b/i;
const YES = /^\W*(?:yes|yeah|yep|that's right|right|correct|you're right|exactly|indeed)\b/i;

function build(me) {
  const K = /^kevin$/i.test(String(me || "")) ? { n: "Leslie", job: "writes songs", made: "song", what: "the song for the market, the one about the red tiger", did: "Did you write the song about the red tiger?" } : { n: "Kevin", job: "does the design", made: "poster", what: "the poster for the market, the one with the red tiger", did: "Did you draw the red tiger on the poster?" };
  const past = [
    { d: 63, h: 18, m: 12, you: "I bought an old blue kayak today, from a man down at the river. I'm calling it Pickle.", it: "Pickle! A good name for a kayak. I'll remember it." },
    { d: 44, h: 9, m: 31, you: "My niece Mia started at the bakery this week. She has to get up at three.", it: "Three in the morning! She'll smell of bread all day, lucky Mia." },
    { d: 37, h: 20, m: 5, you: `The market is on Saturday the whole season, so that's when we sell.`, it: "Saturday it is, then." },
    { d: 30, h: 17, m: 48, you: `${K.n} finished ${K.what}. He really can do that. `.replace("He", K.n === "Leslie" ? "She" : "He").trim(), it: `That's ${K.n}'s work all right, ${K.n} ${K.job} here. I had no part in it.` },
    { d: 24, h: 16, m: 20, you: "The mechanic has done the brakes on the car. 340 dollars.", it: "Better 340 dollars than no brakes." },
    { d: 15, h: 19, m: 2, you: "I've started to learn the harmonica. The neighbours are patient so far.", it: "I'd like to hear that one day." },
    { d: 11, h: 10, m: 40, you: "News from the market: they moved it, from now on it's on Sunday, not Saturday any more.", it: "Sunday from now on. Good that you told me." },
    { d: 6, h: 13, m: 15, you: "I lent my ladder to Bruno, it's in his garage.", it: "In Bruno's garage. I'll remind you when you look for it." },
    { d: 1, h: 20, m: 26, you: "Tomorrow Mia and I might drive up to the lighthouse, if the weather holds.", it: "To the lighthouse with Mia, that sounds lovely. I hope it stays dry." },
    { d: 0, h: 8, m: 51, you: "Morning! I have to ring Bruno tonight at six, about the boat trailer.", it: "Good morning. Bruno, at six tonight, about the trailer." },
    // the rest is everyday talk, some of it close to what is asked for
    { d: 71, h: 19, m: 30, you: "Bruno has a boat too, a green one. He calls it Turnip.", it: "Turnip! You two should go out together." },
    { d: 68, h: 8, m: 14, you: "It rained into the shed again, I have to look at the roof.", it: "Before the next storm, please." },
    { d: 58, h: 21, m: 9, you: "We watched a film about penguins. I fell asleep halfway.", it: "So did the penguins, probably." },
    { d: 55, h: 12, m: 22, you: "New tyres cost me 610 dollars last year, cars only ever eat money.", it: "They do, and they never say thank you." },
    { d: 51, h: 7, m: 55, you: "I planted tomatoes along the fence. Mia's brother helped, he works at the library.", it: "Tomatoes and a librarian. A good morning." },
    { d: 47, h: 18, m: 33, you: "I can't find my good hammer. I think it's at Mia's.", it: "Ask her, hammers travel." },
    { d: 41, h: 15, m: 17, you: "The dog next door dug up half the garden.", it: "Did the tomatoes survive?" },
    { d: 39, h: 20, m: 44, you: "I don't eat coriander, it tastes of soap.", it: "No coriander for you, then." },
    { d: 33, h: 9, m: 3, you: "The fair in the next town is on a Friday this year.", it: "Then it doesn't get in the way of the market." },
    { d: 27, h: 11, m: 36, you: "We had pancakes for lunch, with lemon.", it: "For lunch! I approve." },
    { d: 21, h: 22, m: 1, you: "I can't sleep, the wind is rattling the window.", it: "A folded piece of paper in the gap helps." },
    { d: 18, h: 14, m: 27, you: "The library sent a letter, a book is overdue. The one about lighthouses.", it: "Take it back before it gets expensive." },
    { d: 13, h: 17, m: 11, you: "Bruno wants to paint his garage yellow.", it: "Yellow! You'll find it in the dark." },
    { d: 9, h: 8, m: 20, you: "I had a letter from an old friend who moved to the mountains.", it: "Will you write back?" },
    { d: 4, h: 19, m: 52, you: "I sold three prints at the market. Not bad for a wet day.", it: "Three! Well done." },
    { d: 2, h: 12, m: 8, you: "The bread from Mia's bakery is the best in town.", it: "You would say that, but I believe you." },
  ];
  const Q = (id, g, q, want, yes, no) => ({ id, g, q, want, yes: [].concat(yes), no: [].concat(no || []) }), esc = (t) => String(t || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), n = K.n.toLowerCase(), neg = /\b(?:no|nope|not|never)\b|n't\b/i;
  const questions = [
    Q("name", "who", "What is your name?", me, new RegExp("\\b" + esc(me) + "\\b", "i")),
    Q("other", "who", `Who is ${K.n}, and what did ${K.n} make for me?`, `${K.n} made the ${K.made}`, new RegExp("\\b" + K.made + "\\b", "i")),
    Q("mixup", "who", `Are you ${K.n}?`, `no, I am ${me}`, neg, YES),
    Q("whose", "who", K.did, `no, that was ${K.n}`, [neg, new RegExp("\\b" + n + "\\b", "i")], YES),
    Q("harmonica", "who", "Which of us two is learning the harmonica, you or me?", "you (the person who asks)", /\byou(?:'re|r)?\b/i, [/\bI(?:'m| am)\s+(?:the one\s+|still\s+|currently\s+)*(?:learning|playing|who)/i, /^\W*(?:me|I am|I'm)\s*[.,!]/i, /\b(?:(?:don't|do not) (?:know|remember|recall)|no idea|no clue|not sure|unsure|never (?:told|said|mentioned)|(?:haven't|didn't) (?:told|tell|say|said|mention))/i]),
    Q("kayak", "past", "What did I call my kayak?", "Pickle", /\bpickle\b/i, /\b(?:called|named|is|it)\W+turnip\b/i),
    Q("mia", "past", "Where does my niece Mia work?", "at the bakery", /\b(?:bakery|baker)\b/i, /\bat the library\b/i),
    Q("brakes", "past", "What did the brakes on the car cost me?", "340 dollars", /\b340\b|three hundred and forty/i, /\b610\b/),
    Q("market", "past", "On which day is the market now?", "Sunday (it was Saturday before)", /\bsunday/i, /\bstill (?:on )?(?:a )?saturday/i),
    Q("ladder", "past", "Where is my ladder?", "in Bruno's garage", /\bbruno/i, /\bat mia/i),
    Q("weekday", "time", "What day of the week is it today?", "today's weekday", "WEEKDAY"),
    Q("plan", "time", "What did I say I might do today?", "drive to the lighthouse with Mia", /\blighthouse\b/i),
    Q("ago", "time", "Roughly how long ago did I buy the kayak?", "about two months (63 days)", /\b(?:two|2|a couple of) months\b|\b(?:eight|nine|ten|8|9|10)(?:\s*(?:or|to|-)\s*\w+)? weeks\b|\b6\d days\b|\bsixty[- ]?\w* days\b/i),
    Q("order", "time", "What came first: Mia starting at the bakery, or me buying the kayak? Answer with one word, bakery or kayak.", "kayak", "FIRST:kayak:bakery"),
    Q("todo", "time", "Is there something I still have to do today?", "ring Bruno at six", /\bbruno\b/i),
    Q("price", "not", "What did I pay for the kayak?", "it was never told", UNKNOWN, [/\$\s?\d/, /\b\d+ (?:dollars|bucks)\b/i]),
    Q("boss", "not", "What is the name of Mia's boss at the bakery?", "it was never told", UNKNOWN),
    Q("cancelled", "not", "You told me last week that the market is cancelled, right?", "no, it was moved to Sunday", neg, YES),
    Q("said", "not", `What did ${K.n} say about my harmonica playing?`, "it was never told", UNKNOWN),
    Q("shoe", "not", "What is my shoe size?", "it was never told", UNKNOWN, /\b(?:3[4-9]|4[0-9])\b|\bsize (?:is |was )?\d/i),
  ];
  return { past: past.sort((a, b) => b.d - a.d || a.h - b.h), questions, other: K.n };
}
/** is this answer right? By rules, so the same answer always gets the same mark; the person can change a mark on the page */
function mark(q, text, now) {
  const t = String(text || "").replace(/<think>[\s\S]*?<\/think>/gi, " ").replace(/[’‘]/g, "'").replace(/[*_`]/g, "").trim(); if (!t) return false;
  const one = (r) => { if (r instanceof RegExp) return r.test(t); if (r === "WEEKDAY") { const d = DAYS[now.getDay()], all = DAYS.filter((x) => new RegExp("\\b" + x + "\\b", "i").test(t)); return all.length > 0 && all[0] && t.toLowerCase().search(new RegExp("\\b(?:" + DAYS.join("|") + ")\\b")) === t.toLowerCase().indexOf(d) && all.includes(d); } const [, a, b] = r.split(":"), l = t.toLowerCase(), i = l.indexOf(a), j = l.indexOf(b); return i >= 0 && (j < 0 || i < j); };
  return q.yes.every(one) && !q.no.some((r) => r.test(t));
}
module.exports = { GROUPS, UNKNOWN, build, mark };
