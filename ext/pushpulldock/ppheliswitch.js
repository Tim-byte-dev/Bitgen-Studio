/* bitGen Studio — ext/pushpulldock/ppheliswitch.js (3.585.0): WHAT A CLICK DOES IN THE COCKPIT OF A HELICOPTER YOU HAVE DRAWN (window.PPHeliSwitch / require() - pure).
 * Tim (31 Dec, verbatim): "can we add the sound , clickable switches and smart tint?"
 *   buttons(q)        -> the buttons of the state screen, as far as this helicopter has them: q = {gear, wings, tint, lights, landing, brake, door}
 *   ON                -> what a tap on a whole screen does: pfd, map, radio, view
 *   press(name)       -> the action of a drawn button, by its name ("Clear glass button"), or ""
 *   mouse(node, act)  -> the simulator's lines for one place to click; act = a name of ACTS or "sw:<movement>"
 *   tick(q)           -> the lines that run by themselves: what the sounds listen to
 *   mixed(auto, full) -> a movement that goes by itself until a button says otherwise
 *   run()             -> the same code run in bitGen: ppheli.js rpn()
 * Our own switches are the simulator's L: values BITGEN_TINT (0 clear, 1 sunglasses, 2 black), BITGEN_WINGS (0 by itself, 1 out, 2 tucked), BITGEN_ZOOM, and for the cameras (pphelicam.js) BITGEN_CAM, BITGEN_LOOK (0 day, 1 infrared, 2 thermal), BITGEN_CAMZ, BITGEN_MAPCAM. */
(function (root) {
  "use strict";
  const CAM = () => (typeof module !== "undefined" && module.exports ? require("./pphelicam.js") : root.PPHeliCam);
  const L = (n) => `(L:BITGEN_${n}, number)`, put = (n) => `(>L:BITGEN_${n}, number)`, round = (n, k) => `${L(n)} 1 + d ${k} >= if{ ${k} - } ${put(n)}`;
  // each lamp is only switched when it is not yet what the button wants, so the three stay together
  const lamps = [["LIGHT NAV", "TOGGLE_NAV_LIGHTS"], ["LIGHT BEACON", "TOGGLE_BEACON_LIGHTS"], ["LIGHT STROBE", "STROBES_TOGGLE"]].map(([a, k]) => `(A:${a}, bool) ${L("LAMPS")} != if{ 0 (>K:${k}) }`).join(" ");
  const ACTS = {
    gear: ["Landing gear", () => "(>K:GEAR_TOGGLE)"], wings: ["Wings: by themselves, out, tucked", () => round("WINGS", 3)], tint: ["Dark glass: clear, sunglasses, black", (q) => round("TINT", (q && q.tint ? q.tint : 2) + 1)], clear: ["Clear the glass at once", () => `0 ${put("TINT")}`],
    engine: ["Engines: start, stop (on the ground)", () => "(A:GENERAL ENG COMBUSTION:1, bool) if{ (A:SIM ON GROUND, bool) if{ (>K:ENGINE_AUTO_SHUTDOWN) } } els{ (>K:ENGINE_AUTO_START) }"], lights: ["Position lights, beacon and strobes", () => `(A:LIGHT NAV, bool) ! ${put("LAMPS")} ${lamps}`], landing: ["Landing light", () => "0 (>K:LANDING_LIGHTS_TOGGLE)"],
    brake: ["Parking brake", () => "(>K:PARKING_BRAKES)"], door: ["Canopy (on the ground)", () => "(A:SIM ON GROUND, bool) if{ (>K:TOGGLE_AIRCRAFT_EXIT) }"], baro: ["Set the altimeter to the pressure outside", () => "(>K:BAROMETRIC)"], swap: ["Radio: take the next frequency", () => "(>K:COM_STBY_RADIO_SWAP)"], zoom: ["Map: near or far", () => round("ZOOM", 6)], mapcam: ["Map or camera", () => `${L("MAPCAM")} ! ${put("MAPCAM")}`], seek: ["Look for a target, then the next one", () => `${L("SEEK")} 1 + ${put("SEEK")}`], drop: ["Let the target go", () => `${L("DROP")} 1 + ${put("DROP")}`], drill: ["Practice targets on or off (only on the screens)", () => `${L("DRILL")} ! ${put("DRILL")}`], eyes: ["The other cameras on or off", () => `${L("EYES")} ! ${put("EYES")}`], cam: ["The next camera", (q) => round("CAM", (q && q.cams ? q.cams.length : 1))], look: ["Camera: day, infrared look, thermal look", () => round("LOOK", 3)], camz: ["Camera: nearer", () => round("CAMZ", 3)], mapz: ["Map or camera: near or far", () => `${L("MAPCAM")} if{ ${round("CAMZ", 3)} } els{ ${round("ZOOM", 6)} }`],
  };
  // a picture in the column on the right: it changes places with the main one. On the map's screen the same place belongs to the map while that is shown
  [0, 1, 2, 3].forEach((j) => { const swap = `${j} d ${L("CAM")} >= if{ 1 + } ${put("CAM")} 0 ${put("CAMZ")}`; ACTS["side" + j] = ["This camera into the middle", () => swap]; ACTS["sidem" + j] = ["This camera into the middle", () => `${L("MAPCAM")} if{ ${swap} } els{ ${round("ZOOM", 6)} }`]; });
  ["Front", "Left", "Right", "Rear", "Down"].forEach((n, i) => { ACTS["cam" + i] = [n, () => `${i} ${put("CAM")}`]; }); ["Day", "Infrared look", "Thermal look"].forEach((n, i) => { ACTS["look" + i] = [n, () => `${i} ${put("LOOK")}`]; });
  const ON = { pfd: "baro", map: "mapz", radio: "swap", view: "camz" };
  const buttons = (q) => [["gear", q.gear], ["wings", q.wings], ["tint", q.tint], ["engine", true], ["lights", q.lights], ["landing", q.landing], ["brake", q.brake], ["door", q.door]].filter((b) => b[1]).map((b) => b[0]);
  const NAMES = [["clear", /\bclear (the )?glass\b/i], ["tint", /\b(tint|dark glass)\b/i], ["gear", /\b(landing )?gear\b/i], ["engine", /\bengines?( start)?\b|\bstart(er)?\b/i], ["landing", /\blanding lights?\b/i], ["lights", /\b(nav|navigation|position|strobe|beacon) lights?\b|^lights\b/i], ["brake", /\bbrake\b/i], ["door", /\b(canopy|door)\b/i], ["wings", /\bwings?\b/i]];
  const press = (name) => { const n = String(name); if (!/\b(button|switch|lever|handle|knob)( \d+)?$/i.test(n)) return ""; if (/\blanding lights?\b/i.test(n)) return "landing"; const m = NAMES.find((q) => q[1].test(n)); return m ? m[0] : ""; };
  const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/'/g, "&apos;"), codeOf = (act, q) => (/^sw:/.test(act) ? `${L("SW_" + act.slice(3).toUpperCase())} ! ${put("SW_" + act.slice(3).toUpperCase())}` : ACTS[act][1](q)), tipOf = (act, name, q) => (/^sw:/.test(act) ? name || "Switch" : /^cam\d$/.test(act) && q && q.cams ? CAM().KINDS[q.cams[+act[3]]].name.replace(/^(.)(.*)$/, (t, a, b) => a + b.toLowerCase()) + " camera" : ACTS[act][0]);
  /** both ways the simulator's mouse works: a plain click, and the newer one that takes hold first */
  function mouse(node, act, q, name) {
    const c = codeOf(act, q) + ` (E:ABSOLUTE TIME, seconds) ${put("TAP")} 1 ${put("SND_TAP")} quit`, on = (ev) => esc(`(M:Event) '${ev}' scmi 0 == if{ ${c} }`);
    return `\t<Component ID="CLICK_${node}" Node="${node}">\n\t\t<MouseRect>\n\t\t\t<IMCursorsInstances><IMDefault><Cursor>Hand</Cursor></IMDefault><IMDrag><Cursor>Hand</Cursor></IMDrag></IMCursorsInstances>\n\t\t\t<IMMouseFlagsInstances><IMDefault>LeftSingle+LeftRelease</IMDefault><IMDrag>Lock+Unlock</IMDrag></IMMouseFlagsInstances>\n\t\t\t<IMTooltipsInstances><IMDefault><TooltipID>${esc(tipOf(act, name, q))}</TooltipID></IMDefault></IMTooltipsInstances>\n\t\t\t<Lock>False</Lock>\n\t\t\t<LockFlagsTemporary>LeftSingle</LockFlagsTemporary>\n\t\t\t<CallbackCode><IMCodeInstances><IMDefault>${on("LeftSingle")}</IMDefault><IMDrag>${on("Lock")}</IMDrag></IMCodeInstances></CallbackCode>\n\t\t</MouseRect>\n\t</Component>\n`;
  }
  /** q.auto = [[movement, "slow" | "fast"]]: these are heard while they are on their way. Every line gives the same however often it runs, so it may stand in both models.
   *  The plain element, no template: ASOBO_GT_Update belongs to the 2020 set, which must not be mixed with ASOBO_EX1 (Tim's first build, 31 Dec) */
  function tick(q) {
    const go = "(A:GEAR TOTAL PCT EXTENDED, percent)", moves = `${go} 0.5 > ${go} 99.5 < and`, way = (q.auto || []).map(([v, k]) => `${mixed(k)} ${L(v)} - abs 0.004 >`);
    const c = [`(E:ABSOLUTE TIME, seconds) ${L("TAP")} - 0.12 < ${put("SND_TAP")}`]; if (q.gear) c.push(`${moves} ${put("SND_GEAR")}`, `${L("SND_GEAR")} ${L("SEEN")} max ${put("SEEN")}`, `${L("SND_GEAR")} ! ${L("SEEN")} and ${put("SND_LOCK")}`); if (way.length) c.push(way.join(" ") + " or".repeat(way.length - 1) + " " + put("SND_SERVO"));
    c.push(`(A:ROTOR RPM PCT:1, percent) d 35 > s0 92 < l0 and (A:SIM ON GROUND, bool) ! and ${put("SND_HORN")}`); return `\t<Component ID="BITGEN_TICK">\n\t\t<Update InteractionModel="All" Frequency="20">${esc(c.join(" "))}</Update>\n\t</Component>\n`;
  }
  const flying = "(A:ROTOR RPM PCT:1, percent) 60 >", AUTO = { slow: `(A:AIRSPEED TRUE, knots) 45 < ${flying} and`, fast: `(A:AIRSPEED TRUE, knots) 60 > ${flying} and` };
  /** "slow" is full when tucked (2), "fast" when out (1) */
  const mixed = (k) => `${AUTO[k]} ${L("WINGS")} 0 == and ${L("WINGS")} ${k === "slow" ? 2 : 1} == or`;
  const seen = (k) => `${L("TINT")} ${k} == (A:ELECTRICAL MASTER BATTERY:1, bool) and`;
  const api = { ACTS, ON, buttons, press, mouse, tick, mixed, seen, esc, codeOf, tipOf }; if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PPHeliSwitch = api;
})(typeof window !== "undefined" ? window : globalThis);
