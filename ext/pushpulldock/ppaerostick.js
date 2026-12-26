/* bitGen Studio — ext/pushpulldock/ppaerostick.js (3.547.0): REAL CONTROLS FOR ▶ Fly (window.PPAeroStick) - a gamepad, a joystick, a yoke, a throttle box, or one you built
 * yourself: whatever the computer sees as a game controller, also an ESP32-S3 that says over USB that it is a joystick.
 *
 *   read()            {any, name, roll, pitch, yaw, throttle, prop, brake} (null = not set) + press[] = the buttons that went down since the last call (flapdn, flapup, gear …)
 *   dialog(at, done)  "press Set, move the lever": which axis or button does what, the other way round, the still middle; kept in this browser per controller
 *   guess(pad), take(map, pads, was) are pure (tested) */
(function (root) {
  "use strict";
  const KEY = "h3.pp.stick", AX = [["roll", "Roll (left / right)"], ["pitch", "Nose up / down"], ["yaw", "Rudder"], ["throttle", "Throttle"], ["prop", "Propeller lever (blue)"], ["brake", "Brake"]], BT = [["flapdn", "Flaps down a step"], ["flapup", "Flaps up a step"], ["gear", "Wheels up / down"], ["trimup", "Trim nose up"], ["trimdn", "Trim nose down"], ["hold", "Hold (autopilot)"], ["view", "Next view"], ["again", "Start again"]];
  const id = (p) => String(p.id || "Controller").slice(0, 80);
  /** a sensible start: a gamepad's two sticks, or a joystick with twist and throttle */
  function guess(p) {
    const n = id(p), m = {}, A = (a, rev, full) => ({ d: n, a, rev: !!rev, full: !!full }), B = (b) => ({ d: n, b }); if (p.mapping === "standard") { Object.assign(m, { roll: A(2), pitch: A(3), yaw: A(0), throttle: { d: n, pair: [7, 6] }, flapdn: B(13), flapup: B(12), gear: B(2), trimup: B(5), trimdn: B(4), hold: B(3), view: B(1), again: B(9) }); m.brake = { d: n, b: 0, hold: true }; }
    else { const k = p.axes.length; m.roll = A(0); m.pitch = A(1); if (k === 3) m.throttle = A(2, true, true); if (k >= 4) { m.yaw = A(2); m.throttle = A(3, true, true); } if (p.buttons.length > 1) { m.flapdn = B(0); m.flapup = B(1); } if (p.buttons.length > 2) m.gear = B(2); }
    return m;
  }
  const dead = (v, z) => { const a = Math.abs(v); return a <= z ? 0 : Math.sign(v) * (a - z) / (1 - z); };
  /** what the hands do now. was = {btn: {}, thr} is kept between calls */
  function take(map, pads, was, dt) {
    const out = { any: false, name: "", roll: null, pitch: null, yaw: null, throttle: null, brake: null, press: [] }, of = (m) => (m ? pads.find((p) => p && id(p) === m.d) : null), z = map.dead == null ? 0.06 : map.dead; pads.forEach((p) => { if (p) { out.any = true; out.name = out.name || id(p); } }); was.btn = was.btn || {};
    AX.forEach(([k]) => { const m = map[k], p = of(m); if (!p) return; if (m.pair) { const u = ((p.buttons[m.pair[0]] || {}).value || 0) - ((p.buttons[m.pair[1]] || {}).value || 0); if (Math.abs(u) > 0.05) { was[k] = (was[k] || 0) + u * (dt || 0.016) * 0.6; out[k + "add"] = u * (dt || 0.016) * 0.6; } return; } if (m.b != null) { out[k] = (p.buttons[m.b] || {}).value || 0; return; } let v = p.axes[m.a]; if (!Number.isFinite(v)) return; if (m.rev) v = -v; if (m.full || k === "throttle" || k === "prop" || k === "brake") { const u = Math.max(0, Math.min(1, (v + 1) / 2)); if (was["m" + k] == null) was["m" + k] = u; if (Math.abs(u - was["m" + k]) > 0.02) was["u" + k] = true; if (was["u" + k]) out[k] = u; } else out[k] = Math.max(-1, Math.min(1, dead(v, z))); });
    BT.forEach(([k]) => { const m = map[k], p = of(m); if (!p || m.b == null) return; const on = !!(p.buttons[m.b] && p.buttons[m.b].pressed); if (on && !was.btn[k]) out.press.push(k); was.btn[k] = on; }); return out;
  }
  const pure = { guess, take, AX, BT }; if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  const doc = root.document, W = { btn: {} }; let M = null; const el = (t, c, x) => { const e = doc.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const pads = () => { try { return [...(root.navigator.getGamepads ? root.navigator.getGamepads() : [])].filter((p) => p && p.connected !== false); } catch (e) { return []; } };
  const load = () => { try { return JSON.parse(root.localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }, keep = () => { try { root.localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { /* private */ } };
  /** the settings: what was set, and for a controller never seen before a guess */
  function map(P) { if (!M) M = load() || { seen: [] }; if (!Array.isArray(M.seen)) M.seen = []; P.forEach((p) => { const n = id(p); if (M.seen.includes(n)) return; M.seen.push(n); const g = guess(p); Object.keys(g).forEach((k) => { if (!M[k]) M[k] = g[k]; }); keep(); }); return M; }
  let last = 0; function read() { const P = pads(), t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t; return take(map(P), P, W, dt); }
  function dialog(host) {
    const old = doc.getElementById("ppStickBox"); if (old) { old.remove(); return; } const b = el("div"); b.id = "ppStickBox"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "Real controls"); host.append(b); let wait = null, raf = 0; const stop = () => { root.cancelAnimationFrame(raf); b.remove(); };
    const btn = (t, f, tip) => { const q = el("button", "ghost", t); q.type = "button"; if (tip) q.title = tip; q.onclick = f; return q; };
    const paint = () => { b.textContent = ""; const P = pads(); map(P); const h = el("div", "ah"); h.append(el("b", "", "🎮 Real controls"), btn("✕", stop)); b.append(h); b.append(el("div", "hint", P.length ? P.map(id).join(" · ") : "No controller is seen yet. Plug one in and press any of its buttons. A gamepad, a joystick or a yoke works, and so does one you built: a board like the ESP32-S3 that announces itself over USB as a joystick."));
      const row = (k, t, axis) => { const r = el("div", "sr"), m = M[k]; r.dataset.k = k; r.append(el("span", "", t)); const v = el("i"); if (axis) v.append(el("u")); r.append(v); const q = btn(wait && wait.k === k ? (axis ? "move it…" : "press it…") : m ? "Set again" : "Set", () => { wait = wait && wait.k === k ? null : { k, axis, was: pads().map((p) => ({ n: id(p), a: [...p.axes], b: p.buttons.map((x) => x.pressed) })) }; paint(); }); r.append(q); if (m && axis && m.a != null) { const s = btn("⇄", () => { m.rev = !m.rev; keep(); paint(); }, "The other way round"); s.classList.toggle("on", !!m.rev); r.append(s); } else r.append(el("span")); r.append(m ? btn("✕", () => { delete M[k]; keep(); paint(); }, "Not used") : el("span")); b.append(r); };
      AX.forEach(([k, t]) => row(k, t, true)); BT.forEach(([k, t]) => row(k, t, false)); const d = el("label", "sr"), i = el("input"); i.type = "range"; i.min = 0; i.max = 0.3; i.step = 0.01; i.value = M.dead == null ? 0.06 : M.dead; i.oninput = () => { M.dead = +i.value; keep(); }; d.append(el("span", "", "Still middle"), i); b.append(d, btn("Set everything back", () => { M = { seen: [] }; keep(); paint(); })); };
    const tick = () => { raf = root.requestAnimationFrame(tick); const P = pads(); if (P.length !== tick.n) { tick.n = P.length; paint(); }
      if (wait) { for (const p of P) { const w = wait.was.find((q) => q.n === id(p)); if (!w) { wait.was.push({ n: id(p), a: [...p.axes], b: p.buttons.map((x) => x.pressed) }); continue; } let hit = null; p.buttons.forEach((x, j) => { if (x.pressed && !w.b[j]) hit = { d: id(p), b: j }; }); if (!hit && wait.axis) { let best = 0.4; p.axes.forEach((v, j) => { const e = Math.abs(v - w.a[j]); if (e > best) { best = e; hit = { d: id(p), a: j, rev: false }; } }); } if (hit) { if (["throttle", "prop", "brake"].includes(wait.k) && hit.a != null) hit.full = true; M[wait.k] = hit; W["u" + wait.k] = W["m" + wait.k] = undefined; keep(); wait = null; paint(); break; } } }
      const now = take(M, P, { btn: {}, uthrottle: true, uprop: true, ubrake: true, mthrottle: 0, mprop: 0, mbrake: 0 }, 0.016); b.querySelectorAll(".sr[data-k]").forEach((r) => { const k = r.dataset.k, u = r.querySelector("u"), i = r.querySelector("i"); if (u) { const v = now[k]; u.style.left = (v == null ? 50 : k === "throttle" || k === "prop" || k === "brake" ? v * 100 : 50 + v * 50) + "%"; u.style.opacity = v == null ? 0.2 : 1; } else i.classList.toggle("lit", now.press.includes(k)); }); }; tick.n = -1; tick(); b.stop = stop; return b;
  }
  root.PPAeroStick = Object.assign({ read, dialog, pads }, pure);
})(typeof window !== "undefined" ? window : globalThis);
