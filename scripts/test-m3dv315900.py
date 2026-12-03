#!/usr/bin/env python3
"""bitGen Studio 3.159.0 - Pika Flex Turbo + Singularity for the swap dialog / 🎬 3D → Video, the Python side:
swap_graph.find_pika_lora / pika_steps / apply_quality("pika") on bitGen's swap graph, and swap_worker.style_models_present
(a style's model ComfyUI does not list = the workflow's own model, said). The rest: scripts/test-m3dv315900.js."""
import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import swap_graph as SG  # noqa: E402

PASS = FAIL = 0


def check(name, cond, detail=""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  ok   {name}")
    else:
        FAIL += 1
        print(f"  FAIL {name}  {detail}")


names = ["minimax-h3/minimax_h3_ref2v_lightx2v_turbo_4step_v0.1.safetensors", "minimax-h3/pika_h3_flex_turbo_4step_ref2va_lite_r32.safetensors",
         "minimax-h3/pika_h3_flex_turbo_8step_hd_fl2va.safetensors", "minimax-h3/pika_h3_flex_turbo_8step_hd_ref2va.safetensors"]
check("find_pika_lora: the 8-step HD ref2va file first; then the 4-step ref2va (full before lite); an fl2va only without a ref2va; none = None",
      SG.find_pika_lora(names) == names[3] and SG.find_pika_lora(names[:3]) == names[1] and SG.find_pika_lora(names[:1] + names[2:3]) == names[2]
      and SG.find_pika_lora(names[:1]) is None
      and SG.find_pika_lora(["x/pika_h3_flex_turbo_4step_ref2va.safetensors", "x/pika_h3_flex_turbo_4step_ref2va_lite_r32.safetensors"]) == "x/pika_h3_flex_turbo_4step_ref2va.safetensors")
check("pika_steps: the file's own (8 HD / 4 / 2 draft)", SG.pika_steps(names[3]) == 8 and SG.pika_steps(names[1]) == 4 and SG.pika_steps("pika_h3_flex_turbo_2step_draft_ref2va") == 2)
check("is_turbo still sees Pika's file as a turbo (so Full / Best switch it off too)", SG.is_turbo(names[3]))

g = json.loads((ROOT / "comfy_workflows" / "MiniMax_H3_Swap.json").read_text(encoding="utf-8"))
g2, notes = SG.apply_quality(g, "pika", pika=names[3])
rows = {k: v for k, v in g2["141"]["inputs"].items() if k.startswith("lora_")}
on = [r["lora"] for r in rows.values() if isinstance(r, dict) and r.get("on") is not False]
check("quality pika: the workflow's lightx2v turbo row OFF, Pika's 8-step HD LoRA ON at 1.0 on the Power Lora Loader; 8 steps, simple, euler",
      on == [names[3]] and any(isinstance(r, dict) and "lightx2v" in r["lora"] and r["on"] is False for r in rows.values())
      and any(isinstance(r, dict) and r.get("lora") == names[3] and r.get("strength") == 1.0 for r in rows.values())
      and g2["124"]["inputs"]["steps"] == 8 and g2["124"]["inputs"]["scheduler"] == "simple" and g2["123"]["inputs"]["sampler_name"] == "euler"
      and any("Pika Flex Turbo LoRA" in n for n in notes), (on, notes))
g3, _ = SG.apply_quality(g, "pika", pika=names[1])
check("…with the 4-step lite file: 4 steps", g3["124"]["inputs"]["steps"] == 4)
g4, n4 = SG.apply_quality(g, "pika", pika=None)
check("no Pika LoRA in ComfyUI = Fast (the graph's own turbo, its steps), said so", g4 == g and "no Pika Flex Turbo LoRA" in n4[0], n4)
g5, _ = SG.apply_quality(g2, "full")
check("Full on a graph that has Pika's row switches it off like any turbo", all(not (isinstance(r, dict) and r.get("on") is not False and SG.is_turbo(r.get("lora"))) for r in g5["141"]["inputs"].values()))
lone = {"1": {"class_type": "UNETLoader", "inputs": {"unet_name": "m"}}, "2": {"class_type": "BasicScheduler", "inputs": {"model": ["1", 0], "steps": 20, "scheduler": "beta"}},
        "3": {"class_type": "KSamplerSelect", "inputs": {"sampler_name": "res_multistep"}}}
l2, ln = SG.apply_quality(lone, "pika", pika=names[3])
check("a graph without a Power Lora Loader gets a LoraLoaderModelOnly after its loader (readers re-wired)",
      l2["2"]["inputs"]["model"][0] != "1" and l2[l2["2"]["inputs"]["model"][0]]["class_type"] == "LoraLoaderModelOnly"
      and l2[l2["2"]["inputs"]["model"][0]]["inputs"]["model"] == ["1", 0], l2)

spec = importlib.util.spec_from_file_location("swap_worker", ROOT / "misc" / "swap_worker.py")
W = importlib.util.module_from_spec(spec)
spec.loader.exec_module(W)


class FakeComfy:
    def __init__(self, have):
        self.have = have

    def combo_listed(self, base, ct, inp):
        return self.have


style = {"name": "mmh3_3d_singularity", "phases": [{"model": "Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors"}]}
W._comfy = FakeComfy(["minimax_h3_ref2va_pruned_int8_convrot.safetensors"])
s1, n1 = W.style_models_present("http://x", style)
W._comfy = FakeComfy(["minimax-h3\\Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors"])
s2, n2 = W.style_models_present("http://x", style)
W._comfy = FakeComfy(None)
s3, n3 = W.style_models_present("http://x", style)
check("style_models_present: the Singularity model not in ComfyUI = the phase's model blanked (the workflow's own renders) + a note; "
      "in a subfolder = kept; ComfyUI not answering = kept",
      s1["phases"][0]["model"] == "" and "ComfyUI has no Minimax-h3_Singularity" in n1 and style["phases"][0]["model"]
      and s2 is style and n2 is None and s3 is style and n3 is None, (s1, n1))
print(f"\nRESULT: {PASS} passed, {FAIL} failed")
sys.exit(1 if FAIL else 0)
