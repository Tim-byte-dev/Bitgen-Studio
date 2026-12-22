#!/usr/bin/env python3
"""bitGen Studio 3.500.0 - the H3 AnyFlow style done right. Tim (22 Dec): "h3 anyflow works, 4 steps looks awful, 8 steps looks good but
lots of artifacting, 16 steps look good and keeps to the prompt" -> "give the style AnyFlow's exact schedule ... set the style's default to 16".
  scripts/anyflow_sched.py: sigmas (AnyFlow's published 4-step list exactly), find / apply on the shipped graph (ManualSigmas wired in);
  misc/worker.py: _patch_workflow keeps the AnyFlow LoRA with Settings ▸ 4-step LoRA OFF (it was bypassed - plain H3 rendered), resolve_steps
  auto = 16 for it, an explicit count wins. Run: python3 scripts/test-anyflow500.py"""
import copy
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "misc"))
sys.argv = ["x"]
P = F = 0


def check(name, ok, got=None):
    global P, F
    if ok:
        P += 1
        print("PASS:", name)
    else:
        F += 1
        print("FAIL:", name + ("" if got is None else "\n      got " + json.dumps(got, default=str)[:900]))


import anyflow_sched as A  # noqa: E402

s4 = A.sigmas(4, 12)
check("4 steps: AnyFlow's own video sigmas exactly (1, 0.9689, 0.9057, 0.7059, 0)", [round(x, 4) for x in s4] == [1.0, 0.9689, 0.9057, 0.7059, 0.0], s4)
s8, s16 = A.sigmas(8, 12), A.sigmas(16, 12)
check("8 / 16 steps: the same rule - falling, 1 first, 0 last, the last step 0.6 of the others in t (before the shift)",
      len(s8) == 9 and len(s16) == 17 and s8[0] == 1.0 and s8[-1] == 0.0 and all(a > b for a, b in zip(s8, s8[1:])) and all(a > b for a, b in zip(s16, s16[1:])), [s8, s16])
G = json.load(open(ROOT / "comfy_workflows" / "h3_anyflow2_ref2va.json"))
f = A.find(copy.deepcopy(G))
check("find: the shipped H3 AnyFlow graph - BasicScheduler 124 behind SigmaShift 12 with the AnyFlow LoRA, 4 steps through the switch", f == {"sched": "124", "shift": 12.0, "steps": 4}, f)
g, notes = A.apply(copy.deepcopy(G))
new = g["125"]["inputs"]["sigmas"]
check("apply: a ManualSigmas node with the list wired into the sampler's sigmas; said in the log",
      g[new[0]]["class_type"] == "ManualSigmas" and g[new[0]]["inputs"]["sigmas"] == "1.0000, 0.9689, 0.9057, 0.7059, 0.0000" and "own 4-step schedule" in notes[0], [new, g.get(new[0]), notes])
g2 = copy.deepcopy(G)
g2["146"]["inputs"]["value"] = False
check("the LoRA switched off (plain H3): nothing changed", A.find(g2) is None)
g3, n3 = A.apply(copy.deepcopy(G), has_manual=False)
check("a ComfyUI without ManualSigmas: the even schedule stays, and the log says to update", g3["125"]["inputs"]["sigmas"] == ["124", 0] and "no ManualSigmas" in n3[0], n3)
g4 = copy.deepcopy(G)
g4["145"]["inputs"]["lora_name"] = "minimax_h3_ref2va_turbo_4step.safetensors"
check("another LoRA behind the shift (not AnyFlow): not touched", A.find(g4) is None)

import worker as W  # noqa: E402

said = []
W.say = lambda t: said.append(str(t))
st, note = W.resolve_steps(copy.deepcopy(G), 0, False)
check("resolve_steps auto: 16 for the AnyFlow style (with or without Settings ▸ 4-step LoRA); an explicit count wins",
      (st, W.resolve_steps(copy.deepcopy(G), 0, True)[0], W.resolve_steps(copy.deepcopy(G), 8, False)[0]) == (16, 16, 8) and "H3 AnyFlow" in note, [st, note])
try:
    gp = W._patch_workflow(copy.deepcopy(G), prompt="a woman waves", seed=1, frames=121, width=832, height=480, steps=8, images=[], use_lora=False)
except Exception as e:  # noqa: BLE001
    gp = None
    check("_patch_workflow ran", False, repr(e))
if gp is not None:
    lor = [v for v in gp.values() if "LoraLoader" in str(v.get("class_type", ""))]
    check("_patch_workflow with Settings ▸ 4-step LoRA OFF: the AnyFlow LoRA KEPT and its switch on (it used to be bypassed - plain H3)",
          len(lor) == 1 and "anyflow" in lor[0]["inputs"]["lora_name"] and any("the style's own LoRA kept" in x for x in said), {"loras": lor, "said": said[-6:]})
    f2 = A.find(gp)
    check("…and AnyFlow's schedule then applies at the run's 8 steps", f2 is not None and f2["steps"] == 8, f2)
# 3.500.1 (Tim's log: "'anyflow2/anyflow2_h3_ref2va_4step.safetensors' not in (list of length 518)"): the name as ComfyUI lists it
pool = ["anyflow2\\anyflow2_h3_ref2va_4step.safetensors", "chars\\kevin.safetensors", "x.safetensors"]
check("_listed_lora: a subfolder LoRA with either slash / any case = ComfyUI's own spelling (Windows: a backslash); not there = None",
      W._listed_lora("anyflow2/anyflow2_h3_ref2va_4step.safetensors", pool) == pool[0] and W._listed_lora("ANYFLOW2_H3_REF2VA_4STEP.safetensors", pool) == pool[0]
      and W._listed_lora("x.safetensors", pool) == "x.safetensors" and W._listed_lora("nope.safetensors", pool) is None)
gl = {"145": {"class_type": "LoraLoaderModelOnly", "inputs": {"lora_name": "anyflow2/anyflow2_h3_ref2va_4step.safetensors"}},
      "9": {"class_type": "LoraLoaderModelOnly", "inputs": {"lora_name": "gone/missing.safetensors"}}}
nl = W._match_lora_names(gl, pool)
check("_match_lora_names: the AnyFlow node rewritten to the listed name, a missing one said (left as it is)",
      gl["145"]["inputs"]["lora_name"] == pool[0] and gl["9"]["inputs"]["lora_name"] == "gone/missing.safetensors"
      and any("-> anyflow2\\anyflow2_h3_ref2va_4step" in n for n in nl) and any("not in ComfyUI's LoRA list" in n for n in nl), nl)
src = (ROOT / "misc" / "worker.py").read_text(encoding="utf-8")
check("the H3 run matches every LoRA name against /object_info before queueing", "_match_lora_names(g, _combo_list(" in src)
print(f"\nRESULT: {P} passed, {F} failed")
sys.exit(1 if F else 0)
