#!/usr/bin/env python3
"""bitGen Studio 3.543.0 - SenseNova-Realita: one prompt becomes its description + timed lines, the graph is set up (scripts/realita.py), and the
node's plan - which pieces are looked at, when, where they sit (comfy_nodes/ComfyUI-bitGen-Studio/h3_talk.py; needs torch, skipped without)."""
import json
import re
import sys
import types
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import realita as R

N = {"p": 0, "f": 0}


def check(name, ok, got=None):
    N["p" if ok else "f"] += 1
    print(("PASS: " if ok else "FAIL: ") + name + ("" if ok or got is None else f"\n      got {str(got)[:1200]}"))


RULES = "\n\nOnly the lines inside <d>...</d> are spoken - no other speech, no mumbling, no invented words. <Audio 1> gives the voice timbre only - the words heard in it are never said."
SELFIE = ("<subject 1> is in <picture 1>\nA woman in her late twenties films a selfie video in a sunny kitchen, holding a blue mug. She lifts the mug, laughs.\n"
          "<Audio 1> is the voice timbre for <Subject 1> - pitch, accent and tone only.\nShe looks into the lens and says, warmly, in the timbre of <Audio 1>: "
          "<d>[English] The coffee is finally ready and it smells amazing.</d>\nThen she stops talking and smiles, her lips closed." + RULES)
w = R.words(SELFIE, 209, "talk", True)
L = w["lines"]
check("a character's selfie video: what she does and says first, then quiet", len(L) == 2 and L[0]["frame"] == 0 and "She lifts the mug, laughs." in L[0]["text"]
      and "says warmly in a voice matching <Audio 1>, looking at the camera: <d>[English] The coffee is finally ready and it smells amazing.</d>" in L[0]["text"]
      and "stays silent" in L[1]["text"] and "<d>" not in L[1]["text"], L)
check("the words get the time they need: 9 words = 5 pieces (3.5 s)", L[1]["frame"] == 85, L[1])
check("bitGen's own rules for H3 are not said to it twice", not any("Only the lines" in x["text"] or "timbre" in x["text"] for x in L))
check("the description: her picture, her voice clip, the camera still, nothing she says", all(t in w["about"] for t in ("subject_definitions:", "A woman in her late twenties", "vocal timbre", "The camera is locked"))
      and "coffee" not in w["about"] and "<d>" not in w["about"], w["about"])
two = R.words("<Subject 1> stands at a desk.\nShe says: <d>[English] Welcome to the show.</d>\nShe waves both hands.\nShe says, excited: <d>[English] Today we build a rocket! It is not easy, "
              "but it is fun, and if you stay until the very end, you will see it fly over the house.</d>" + RULES, 362)
said = [m.group(2) for m in (R.SAY.search(x["text"]) for x in two["lines"]) if m]
check("a long text is cut at full stops and commas, nothing is lost, nothing twice", " ".join(said) == "Welcome to the show. Today we build a rocket! It is not easy, but it is fun, and if you stay until the very end, you will see it fly over the house."
      and all(R.count(s) <= R.MOST_WORDS for s in said), said)
check("what she does goes with the words after it", "She waves both hands." in next(x["text"] for x in two["lines"] if "rocket" in x["text"]) and not any("She waves" in x["text"] for x in two["lines"] if "rocket" not in x["text"]))
check("every line starts on a piece of 17 frames, one after the other, inside the clip", all(x["frame"] % 17 == 0 and x["frame"] < 357 for x in two["lines"]) and [x["frame"] for x in two["lines"]] == sorted({x["frame"] for x in two["lines"]}))
t = R.words("A man sits on a bench.\n0-3s: he waves\n0:04 he says: <d>[English] Hello there.</d>\n6s he stands up", 209)["lines"]
check("your own times are kept (0, 4 and 6 s), to the nearest 0.7 s", [x["frame"] for x in t] == [0, 102, 136] and "He waves." in t[0]["text"] and "Hello there." in t[1]["text"] and "He stands up." in t[2]["text"] and all("a man sits on a bench" in x["text"] for x in t), t)
many = R.words("A man. He says: <d>[English] " + "one two three four five six seven eight. " * 8 + "</d>", 124)
check("too many words for the clip: said how long it needs", any("make it longer" in n for n in many["notes"]) and len(many["lines"]) <= 7, many["notes"])
rec = R.words("A singer on a dark stage.", 400, "recording")
check("with a recording: the lips follow it, no words are made up", len(rec["lines"]) == 1 and "the lips following every word" in rec["lines"][0]["text"] and "reused 1:1" in rec["about"] and "silent" not in rec["lines"][0]["text"], rec["lines"])
check("nothing written at all still works", R.words("", 124)["lines"][0]["text"].startswith("[Shot 1] Static Shot. <Subject 1>, the person in <Picture 1>."))
check("Chinese: counted without spaces", R.count("北极星在右舷，我们正朝西航行。") == 7 and "[Chinese] 北极星在右舷" in R.words("A man. He says: <d>[Chinese] 北极星在右舷，我们正朝西航行。</d>", 124)["lines"][0]["text"])
own = "subject_definitions:\n<Subject 1> is a baker.\n\ndetailed_description:\n[Shot 1] Static Shot. <Subject 1> stands in a bakery. She says: <d>[English] Fresh bread!</d>\n\nnon_diegetic_music:\nNone."
o = R.words(own, 124)
check("a prompt already in H3's long form stays the description; its words are still timed", o["about"] == own and "Fresh bread!" in o["lines"][0]["text"], o)

G = {n: json.loads((ROOT / "comfy_workflows" / f"h3_realita_{n}.json").read_text(encoding="utf-8")) for n in ("talk", "recording")}
check("the two workflows: found, one speaks, one follows", R.detect(G["talk"]) == "talk" and R.detect(G["recording"]) == "recording" and R.detect(json.loads((ROOT / "comfy_workflows/ref2va.json").read_text())) is None)
check("the sampler runs only on the node's model, sampler and steps", all(g["126"]["inputs"]["model"] == ["140", 0] and g["125"]["inputs"]["sampler"] == ["140", 1] and g["125"]["inputs"]["sigmas"] == ["140", 2] for g in G.values()))
g = json.loads(json.dumps(G["talk"]))
g["136"]["inputs"]["ref_images.ref_image_1"] = ["200", 0]
g["200"] = {"class_type": "LoadImage", "inputs": {"image": "b.png"}}
g, notes = R.apply(g, SELFIE, 209)
check("one picture only: the second goes, with its loader, and it is said", "200" not in g and "ref_images.ref_image_1" not in g["136"]["inputs"] and any("ONE picture" in n for n in notes), notes)
check("4 steps unless Basic Settings' Override says otherwise", g["140"]["inputs"]["steps"] == 4 and R.apply(json.loads(json.dumps(G["talk"])), "A man.", 60, steps=6)[0]["140"]["inputs"]["steps"] == 6)
check("the lines are what the node reads", [x["frame"] for x in json.loads(g["140"]["inputs"]["lines"])] == [0, 85])
check("still missing: said before anything is sent", "picture" in R.missing("talk", [], []) and "recording" in R.missing("recording", ["a"], []) and not R.missing("talk", ["a"], []))

try:
    import torch                                                     # noqa: F401
except ImportError:
    print("SKIP: no torch here - the node's plan is not checked")
else:
    for n in ("comfy", "comfy.model_management", "comfy.patcher_extension", "comfy.samplers", "comfy.utils", "comfy.model_patcher"):
        sys.modules.setdefault(n, types.ModuleType(n))
    for n in ("model_management", "patcher_extension", "samplers", "utils", "model_patcher"):
        setattr(sys.modules["comfy"], n, sys.modules["comfy." + n])
    import importlib.util
    sp = importlib.util.spec_from_file_location("h3_talk", ROOT / "comfy_nodes" / "ComfyUI-bitGen-Studio" / "h3_talk.py")
    K = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(K)
    p = K.Plan(72, 408, [0, 3, 12])                                  # 243 frames
    check("243 frames: 14 pieces and the last 5 frames; every sound latent once", len(p.pieces) == 15 and p.pieces[0] == (0, 5, 0, 29) and p.pieces[-1][:2] == (70, 72) and p.pieces[-1][3] == 408 and all(a[3] == b[2] for a, b in zip(p.pieces, p.pieces[1:])), p.pieces)
    check("a piece looks at the first one, the one before and the sound of six", p.looks_at(2) == ([0, 1], []) and p.looks_at(0) == ([], []) and K.Plan(72, 408, [0]).looks_at(9) == ([0, 8], [3, 4, 5, 6, 7]), p.looks_at(2))
    check("new words: the first piece looks only at the one before them, which stays the anchor", p.looks_at(3) == ([2], []) and p.looks_at(8) == ([2, 7], [3, 4, 5, 6]), (p.looks_at(3), p.looks_at(8)))
    ok = True
    have = set(), set()
    for i in range(15):                                              # what is kept is always enough for what is looked at
        whole, sound = p.looks_at(i)
        ok &= set(whole) <= have[0] and set(sound) <= have[1]
        kept = p.keep_after(i)
        ok &= kept[0] <= have[0] | {i} and kept[1] <= have[0] | have[1] | {i} and len(kept[0]) <= 3
        have = kept
    check("what is remembered is always what the next pieces need, never more than three whole ones", ok)
    q = K.Plan(72, 408, [0])
    where = [round((q.shift(i, i) + q.t[q.pieces[i][0]]) / (17 * 5 / 3), 6) for i in range(15)]
    check("on the time axis nothing is further than 7 pieces from the anchor", where == [0, 1, 2, 3, 4, 5, 6, 7] + [7] * 7, where)
    check("lines: a list, or one text; none = asked for", K.read_lines('[{"frame": 85, "text": "a"}]') == [{"frame": 85, "text": "a"}] and K.read_lines("hello")[0]["text"] == "hello")
    check("a line always gets at least one piece, one past the end is left out", K.starts_of([{"frame": 0}, {"frame": 3}, {"frame": 85}, {"frame": 9999}], 14) == [0, 1, 5])
    check("the memory is taken outside of what ComfyUI recycles", "pause_malloc_graph" in (ROOT / "comfy_nodes/ComfyUI-bitGen-Studio/h3_talk.py").read_text() and re.search(r"with outside_graph\(\):\n\s+self\.drop", (ROOT / "comfy_nodes/ComfyUI-bitGen-Studio/h3_talk.py").read_text()) is not None)
print(f"\nRESULT: {N['p']} passed, {N['f']} failed")
sys.exit(1 if N["f"] else 0)
