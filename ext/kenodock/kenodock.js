/* bitGen Studio — ext/kenodock/kenodock.js (3.266.0): 🎱 KENO - the board, the animated draws, the tickets (window.H3Keno).
 * Tim: "can we add a game, animated keno game with my computer time + date + 10 minutes as the seed" - asked: both draws, free credits.
 *   the board     80 numbers - click to pick 1-10 (✨ Quick pick / 🧹 clear); the pay table for that many spots beside it
 *   ⚡ Quick Draw   now: the seed = this computer's date + time + 10 minutes (to the second) - the 20 balls come out one by one, the
 *                  ones you picked light up gold, the win is paid into the credits
 *   ⏰ next draw    one every 10 minutes (its own date + time is the seed) - 🎟 puts the picks on it; when the time comes it is drawn
 *                  (animated when the docker is showing); tickets on draws that passed while bitGen was closed are settled when it opens
 *                  (the numbers come from the seed, so they are the same whenever they are worked out)
 *   🔍 Check       any seed -> its 20 numbers (the same on any computer); the history keeps each draw's seed
 *   free play      1000 credits to start, ↺ Refill when they run out - no real money anywhere
 * The rules + seeds: kenocore.js (H3KenoCore). Saved in this browser (localStorage h3.keno.*).
 * 3.266.1 (Tim: "make the games about 2min to 2min30sec apart and save append each game to a daily csv file, allow a fullscreen mode"):
 *   the scheduled draws come every 2:00 - 2:30 (kenocore drawsOfDay) and, while the docker shows, EVERY one is drawn on screen (a ticket on
 *   it or not - your picks show what they would have caught); every game is appended to <install>/keno/keno-<day>.csv (kenoserver.js:
 *   the draws by the server's clock, each play posted from here) - 📄 today's file under the board; ⛶ = real full screen (Esc leaves). */
(function (root) {
  "use strict";
  const doc = root.document; if (!doc) return;
  const K = root.H3KenoCore, $ = (id) => doc.getElementById(id);
  const LS = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.keno." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.keno." + k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };
  try { if (root.localStorage.getItem("h3.g.kenodock") == null) root.localStorage.setItem("h3.g.kenodock", "1"); } catch (e) { /* fine */ }
  const SPEEDS = [["🐇 normal", 330], ["⚡ fast", 110], ["🐢 slow", 700]];
  const G = { credits: LS.get("credits", 1000), picks: LS.get("picks", []), tickets: LS.get("tickets", []), hist: LS.get("hist", []), speed: LS.get("speed", 0), sound: LS.get("sound", true), busy: false, timer: 0, audio: null, lastShown: 0, hello: null };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const save = () => { LS.set("credits", G.credits); LS.set("picks", G.picks); LS.set("tickets", G.tickets); LS.set("hist", G.hist.slice(0, 40)); };
  const bet = () => Number(($("knBet") || {}).value) || 5;
  const visible = () => { const d = $("kenodock"); return !!(d && !d.classList.contains("dockgone") && !d.classList.contains("collapsed") && d.offsetParent !== null); };

  /* ---------------- sound: a short blip (WebAudio, nothing to download) ---------------- */
  function blip(hit) {
    if (!G.sound) return;
    try {
      const A = G.audio || (G.audio = new (root.AudioContext || root.webkitAudioContext)());
      const o = A.createOscillator(), g = A.createGain(), t = A.currentTime;
      o.type = hit ? "triangle" : "sine"; o.frequency.setValueAtTime(hit ? 880 : 420, t); if (hit) o.frequency.exponentialRampToValueAtTime(1320, t + 0.12);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(hit ? 0.25 : 0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + (hit ? 0.25 : 0.12));
      o.connect(g).connect(A.destination); o.start(t); o.stop(t + 0.3);
    } catch (e) { /* no sound here */ }
  }

  /* ---------------- painting ---------------- */
  function board() {
    const b = $("knBoard"); if (!b) return;
    if (!b.children.length) {
      let h = ""; for (let n = 1; n <= K.NUMBERS; n++) h += `<div class="kn" data-n="${n}" role="gridcell" aria-label="${n}">${n}</div>`;
      b.innerHTML = h;
      b.onclick = (e) => { const c = e.target.closest && e.target.closest(".kn"); if (c) toggle(+c.dataset.n); };
    }
    const p = new Set(G.picks);
    b.querySelectorAll(".kn").forEach((c) => { c.classList.toggle("pick", p.has(+c.dataset.n)); c.classList.toggle("busy", G.busy); });
    $("knPicked").textContent = `${G.picks.length} / ${K.MAX_PICKS} picked`;
    pays();
  }
  function pays() {
    const t = $("knPay"); if (!t) return;
    const n = G.picks.length, row = K.PAYS[n];
    t.innerHTML = row ? `<tr><td colspan="2" style="text-align:center;opacity:.8">${n} spot${n > 1 ? "s" : ""} - catch : pays × bet</td></tr>` + Object.keys(row).map(Number).sort((a, b) => b - a).map((c) => `<tr data-c="${c}"><td>${c}</td><td>${row[c].toLocaleString()}</td></tr>`).join("") : `<tr><td>pick 1 - 10 numbers to see what they pay</td></tr>`;
  }
  function cred() { $("knCred").textContent = "💰 " + G.credits.toLocaleString(); $("knRefill").style.display = G.credits < 1 ? "" : "none"; }
  function hist() {
    const h = $("knHist"); if (!h) return;
    h.innerHTML = G.hist.length ? G.hist.slice(0, 30).map((x) => `<div class="${x.win > 0 ? "w" : ""}" title="${esc(x.seed)} - drawn ${x.drawn.join(", ")}">${x.kind} ${esc(x.seed)} · ${x.picks.length} spots · ${x.hits} hit${x.hits === 1 ? "" : "s"} · ${x.win > 0 ? "won " + x.win.toLocaleString() : "bet " + x.bet}${x.away ? " (while away)" : ""}</div>`).join("") : `<div style="opacity:.7">no draws yet - every draw's seed is kept here</div>`;
  }
  function next() {
    const box = $("knNext"); if (!box) return;
    const now = Date.now(), slot = K.nextSlot(now), left = Math.max(0, Math.ceil((slot - now) / 1000)), mine = G.tickets.filter((t) => t.slot === slot);
    box.innerHTML = `⏰ next draw <b>${esc(K.seedOf(slot).slice(11))}</b> in <b>${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}</b> · `
      + `<button type="button" class="ghost" id="knTicket" title="Put the picked numbers on the next scheduled draw (its seed: ${esc(K.seedOf(slot))})" ${G.busy ? "disabled" : ""}>🎟 Play it</button>`
      + (mine.length ? ` · ${mine.length} ticket${mine.length > 1 ? "s" : ""} on it` : "");
    $("knTicket").onclick = ticket;
  }
  const say = (t, win) => { const r = $("knResult"); r.textContent = t || ""; r.classList.toggle("win", !!win); };

  const post = (u, b) => root.fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) }).then((r) => r.json()).catch(() => null);
  /** 3.266.1: the docker shown -> the server logs every scheduled draw from now on; 📄 today's CSV */
  async function hello() {
    if (G.hello) return G.hello;
    G.hello = { pending: true };
    const j = await post("/api/keno/hello", {});
    G.hello = j && j.file ? j : null;
    csvLine(); return G.hello;
  }
  function csvLine() {
    const c = $("knCsv"); if (!c) return;
    const day = K.seedOf(Date.now()).slice(0, 10);
    c.innerHTML = G.hello && G.hello.dir ? `📄 every game goes into <a href="/api/keno/csv?day=${day}" download title="${esc(G.hello.file || "")}">keno-${day}.csv</a> <span style="opacity:.7">(${esc(G.hello.dir)})</span>` : "";
  }

  /* ---------------- playing ---------------- */
  function toggle(n) {
    if (G.busy) return;
    const i = G.picks.indexOf(n);
    if (i >= 0) G.picks.splice(i, 1); else if (G.picks.length < K.MAX_PICKS) G.picks.push(n); else { say(`${K.MAX_PICKS} is the most - take one off first`); return; }
    G.picks.sort((a, b) => a - b); save(); clearDrawn(); board();
  }
  function clearDrawn() { const b = $("knBoard"); if (b) b.querySelectorAll(".kn").forEach((c) => c.classList.remove("drawn", "hit")); }
  function canBet() {
    if (!K.validPicks(G.picks)) { say("pick 1 to 10 numbers first"); return false; }
    if (G.credits < bet()) { say("not enough credits - ↺ Refill (free) or a smaller bet"); cred(); $("knRefill").style.display = ""; return false; }
    return true;
  }
  function quick() {
    if (G.busy || !canBet()) return null;
    const b = bet(); G.credits -= b; save(); cred();
    return run({ kind: "⚡", seed: K.quickSeed(Date.now()), picks: G.picks.slice(), bet: b });
  }
  function ticket() {
    if (G.busy || !canBet()) return null;
    const b = bet(), slot = K.nextSlot(Date.now());
    G.credits -= b; G.tickets.push({ slot, picks: G.picks.slice(), bet: b }); save(); cred(); next();
    say(`🎟 on the ${K.seedOf(slot).slice(11, 16)} draw - ${b} credit${b > 1 ? "s" : ""}`);
    return slot;
  }
  /** settle one ticket on a drawn seed -> the history entry */
  function settle(t, kind, seed, drawn, away) {
    const r = K.payout(t.picks, drawn, t.bet);
    G.credits += r.win;
    const e = { kind, seed, picks: t.picks, drawn, hits: r.hits, win: r.win, bet: t.bet, t: Date.now(), away: !!away };
    G.hist.unshift(e); save();
    post("/api/keno/play", { kind, seed, picks: t.picks, bet: t.bet, win: r.win, credits: G.credits, note: away ? "settled while away" : "" });   // 3.266.1: the daily CSV
    return e;
  }
  /** the animated draw: the balls one by one, then the pay */
  function run(t, extra) {
    const drawn = K.draw(t.seed), picked = new Set(t.picks), ms = SPEEDS[G.speed % SPEEDS.length][1];
    G.busy = true; clearDrawn(); board(); next();
    $("knQuick").disabled = true;
    $("knSeed").textContent = (t.kind === "⚡" ? "⚡ Quick Draw · seed " : "⏰ draw · seed ") + t.seed;
    $("knDrawn").innerHTML = ""; say("");
    const ball = $("knBall");
    return new Promise((done) => {
      let i = 0, hits = 0;
      const step = () => {
        if (i >= drawn.length) {
          if (t.lounge) {   // 3.266.1: a scheduled draw with no ticket on it - shown, nothing paid (the server's CSV has it)
            G.busy = false; $("knQuick").disabled = false; board(); next();
            say(t.picks.length ? `⏰ ${t.seed.slice(11)} - your ${t.picks.length} picks would have caught ${hits} (🎟 Play it for the next one)` : `⏰ the ${t.seed.slice(11)} draw`);
            done({ lounge: true, seed: t.seed, drawn }); return;
          }
          const e = settle(t, t.kind, t.seed, drawn, false);
          for (const o of extra || []) settle(o, t.kind, t.seed, drawn, false);   // other tickets on the same scheduled draw
          G.busy = false; $("knQuick").disabled = false; cred(); hist(); board(); next();
          say(e.win > 0 ? `🎉 ${e.hits} of ${e.picks.length} - won ${e.win.toLocaleString()} credits!` : `${e.hits} of ${e.picks.length} - no win this time`, e.win > 0);
          if (e.win > 0) blip(true);
          done(e); return;
        }
        const n = drawn[i++], hit = picked.has(n); if (hit) hits++;
        ball.textContent = n; ball.classList.toggle("hit", hit); ball.classList.remove("pop"); void ball.offsetWidth; ball.classList.add("pop");
        const c = $("knBoard").querySelector(`.kn[data-n="${n}"]`); if (c) c.classList.add(hit ? "hit" : "drawn");
        const s = doc.createElement("span"); s.textContent = n; if (hit) s.className = "hit"; $("knDrawn").appendChild(s);
        say(`${i} / ${K.DRAWN} · ${hits} hit${hits === 1 ? "" : "s"}`);
        blip(hit);
        setTimeout(step, ms);
      };
      setTimeout(step, 250);
    });
  }
  /** the scheduled draws that are due: animated when showing (one draw at a time), else settled quietly */
  function due(quietAll) {
    const now = Date.now(), slots = [...new Set(G.tickets.filter((t) => t.slot <= now).map((t) => t.slot))].sort((a, b) => a - b);
    if (!slots.length) return 0;
    let settled = 0;
    for (const slot of slots) {
      const mine = G.tickets.filter((t) => t.slot === slot), seed = K.seedOf(slot);
      if (!quietAll && !G.busy && visible() && slot === slots[slots.length - 1] && now - slot < 5 * 60000) {
        G.tickets = G.tickets.filter((t) => t.slot !== slot); save(); G.lastShown = Math.max(G.lastShown, slot);
        run(Object.assign({ kind: "⏰", seed }, mine[0]), mine.slice(1)); continue;
      }
      if (G.busy) continue;
      const drawn = K.draw(seed);
      for (const t of mine) { settle(t, "⏰", seed, drawn, true); settled++; }
      G.tickets = G.tickets.filter((t) => t.slot !== slot); save();
    }
    if (settled) { cred(); hist(); say(`⏰ ${settled} ticket${settled > 1 ? "s" : ""} settled from draws that passed (their seeds are in the history)`); }
    return settled;
  }
  /** 3.266.1: the docker showing and a scheduled draw just came (no ticket on it): draw it on screen too */
  function lounge(now) {
    const t = now || Date.now(), slot = K.slotOf(t);
    if (G.busy || !visible() || slot <= G.lastShown || t - slot > 20000) return false;
    G.lastShown = slot;
    if (G.tickets.some((x) => x.slot === slot)) return false;   // due() draws it with the tickets
    run({ kind: "⏰", seed: K.seedOf(slot), picks: G.picks.slice(), bet: 0, lounge: true });
    return true;
  }
  function check() {
    const s = ($("knCheckSeed").value || "").trim(), out = $("knCheckOut"); if (!s) { out.textContent = "type a seed (a date + time)"; return null; }
    const d = K.draw(s), p = new Set(G.picks); out.innerHTML = d.map((n) => `<span class="${p.has(n) ? "hit" : ""}">${n}</span>`).join(""); return d;
  }

  /** ⛶ the whole window / back into its docker */
  function full(on) {
    doc.body.classList.toggle("kn-full", !!on);
    const de = doc.documentElement;   // 3.266.1: real full screen too (Esc leaves it - fullscreenchange brings the docker back)
    if (on && !doc.fullscreenElement && de.requestFullscreen) { try { de.requestFullscreen().then(() => { G.fsOurs = true; }, () => { G.fsOurs = false; }); } catch (e) { /* not allowed here */ } }
    if (!on && doc.fullscreenElement && G.fsOurs && doc.exitFullscreen) { G.fsOurs = false; try { doc.exitFullscreen().catch(() => {}); } catch (e) { /* fine */ } }
    const m = $("knMaxBtn"); if (m) { m.textContent = on ? "🗗" : "⛶"; m.title = on ? "Leave full screen (Esc)" : "Full screen (Esc leaves)"; }
    return !!on;
  }
  /* ---------------- wiring ---------------- */
  function boot() {
    const d = $("kenodock"); if (!d || d.dataset.knSeen || !K) return;
    d.dataset.knSeen = "1";
    try { if (root.localStorage.getItem("h3.g.kenodock") === "1") d.classList.add("dockgone"); } catch (e) { /* fine */ }
    $("knBet").value = String(LS.get("bet", 5)); $("knBet").onchange = () => LS.set("bet", bet());
    $("knQuick").onclick = quick;
    $("knClear").onclick = () => { if (G.busy) return; G.picks = []; save(); clearDrawn(); board(); };
    $("knQuickPick").onclick = () => { if (G.busy) return; G.picks = K.quickPick(+$("knQpN").value || 5, K.seedOf(Date.now()) + "|" + Math.random()); save(); clearDrawn(); board(); };
    const sp = () => { $("knSpeed").textContent = SPEEDS[G.speed % SPEEDS.length][0]; };
    $("knSpeed").onclick = () => { G.speed = (G.speed + 1) % SPEEDS.length; LS.set("speed", G.speed); sp(); }; sp();
    const so = () => { $("knSound").textContent = G.sound ? "🔊" : "🔈"; };
    $("knSound").onclick = () => { G.sound = !G.sound; LS.set("sound", G.sound); so(); }; so();
    $("knRefill").onclick = () => { G.credits = 1000; save(); cred(); say("↺ 1000 free credits"); };
    $("knCheckGo").onclick = check;
    $("knCheckSeed").onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") check(); };
    $("knCheckSeed").value = K.seedOf(K.slotOf(Date.now()));
    $("knCloseBtn").onclick = (e) => { e.stopPropagation(); full(false); if (typeof root.toggleDockGone === "function") root.toggleDockGone("kenodock", "tX_kenodock"); };
    $("knMaxBtn").onclick = (e) => { e.stopPropagation(); full(!doc.body.classList.contains("kn-full")); };
    doc.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.ctrlKey && !e.altKey && !e.metaKey && doc.body.classList.contains("kn-full")) { e.stopPropagation(); full(false); } }, true);
    board(); cred(); hist(); next();
    due(true);   // tickets on draws that passed while bitGen was closed
    G.lastShown = K.slotOf(Date.now());   // the draw before opening is not replayed
    if (visible()) hello();
    G.timer = setInterval(() => { next(); due(false); lounge(); if (!G.hello && visible()) hello(); }, 1000);
    doc.addEventListener("fullscreenchange", () => { if (!doc.fullscreenElement && G.fsOurs && doc.body.classList.contains("kn-full")) full(false); });
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
  setTimeout(boot, 0);
  root.H3Keno = { quick, ticket, due, lounge, hello, check, toggle, run, full, state: () => G };
})(typeof window !== "undefined" ? window : globalThis);
