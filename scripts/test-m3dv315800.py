#!/usr/bin/env python3
"""bitGen Studio 3.158.0 - 🎬 3D → Video, the Python side: scripts/swap_graph.selflift (facok/comfyui-SelfLift's
SelfLiftH3Sampler in place of SamplerCustomAdvanced, on bitGen's own swap graph), pick_upscaler, and trim_args without
sound (the clip goes in silent; H3 makes the sound). The rest: scripts/test-m3dv315800.js."""
import json
import shutil
import subprocess
import sys
import tempfile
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


g = json.loads((ROOT / "comfy_workflows" / "MiniMax_H3_Swap.json").read_text(encoding="utf-8"))
g2, notes = SG.selflift(g, SG.pick_upscaler(["none", "other.safetensors", "minimax_h3_latent_upscaler_3d_bf16.safetensors"]))
s = g2["125"]
zero = [k for k, v in g2.items() if isinstance(v, dict) and v.get("class_type") == "ConditioningZeroOut"]
check("selflift: the sampler node (same id) becomes SelfLiftH3Sampler - model / positive from the BasicGuider, a zeroed negative, "
      "the gen node's video VAE, its latent, the sampler + sigmas, the noise seed, cfg 1",
      s["class_type"] == "SelfLiftH3Sampler" and s["inputs"]["model"] == ["141", 0] and s["inputs"]["positive"] == ["136", 0]
      and len(zero) == 1 and s["inputs"]["negative"] == [zero[0], 0] and s["inputs"]["vae"] == ["119", 0]
      and s["inputs"]["latent_image"] == ["136", 1] and s["inputs"]["sigmas"] == ["124", 0] and s["inputs"]["seed"] == 42
      and s["inputs"]["cfg"] == 1.0, s)
check("selflift: half the steps low (2 of 4) at 0.5 size, the H3 latent upscaler picked (rho 0), Euler forced",
      s["inputs"]["transition_step"] == 2 and s["inputs"]["lowres_scale"] == 0.5 and s["inputs"]["rho"] == 0.0
      and s["inputs"]["upscaler_model"] == "minimax_h3_latent_upscaler_3d_bf16.safetensors" and g2["123"]["inputs"]["sampler_name"] == "euler"
      and "2 of 4 steps" in notes[0], notes)
check("selflift: the decoders still read output 0 of the same node; the original graph untouched",
      g2["122"]["inputs"]["samples"] == ["125", 0] and g2["121"]["inputs"]["samples"] == ["125", 0] and g["125"]["class_type"] == "SamplerCustomAdvanced")
z, zn = SG.selflift(g, SG.pick_upscaler(["none"]))
check("no upscaler listed = SelfLift-zero (rho 0.6, 'none')", z["125"]["inputs"]["upscaler_model"] == "none" and z["125"]["inputs"]["rho"] == 0.6 and "SelfLift-zero" in zn[0])
c = {"1": {"class_type": "CFGGuider", "inputs": {"model": ["9", 0], "positive": ["5", 0], "negative": ["6", 0], "cfg": 3.5}},
     "2": {"class_type": "SamplerCustomAdvanced", "inputs": {"noise": ["3", 0], "guider": ["1", 0], "sampler": ["4", 0], "sigmas": ["7", 0], "latent_image": ["8", 1]}},
     "3": {"class_type": "RandomNoise", "inputs": {"noise_seed": 5}}, "4": {"class_type": "KSamplerSelect", "inputs": {"sampler_name": "res_multistep"}},
     "7": {"class_type": "BasicScheduler", "inputs": {"steps": 8}}, "8": {"class_type": SG.GEN, "inputs": {"vae": ["10", 0]}},
     "11": {"class_type": "VAEDecode", "inputs": {"samples": ["2", 1]}}}
c2, _ = SG.selflift(c, "none")
check("a CFGGuider keeps its own positive / negative / cfg (no zeroed node); a reader of the denoised output is moved to output 0",
      c2["2"]["inputs"]["negative"] == ["6", 0] and c2["2"]["inputs"]["cfg"] == 3.5 and c2["2"]["inputs"]["transition_step"] == 4
      and not any(v.get("class_type") == "ConditioningZeroOut" for v in c2.values()) and c2["11"]["inputs"]["samples"] == ["2", 0])
n, nn = SG.selflift({"1": {"class_type": "KSampler", "inputs": {}}})
check("no SamplerCustomAdvanced = the graph as it was, said in a note", n == {"1": {"class_type": "KSampler", "inputs": {}}} and "normal sampler" in nn[0])
a = SG.trim_args("in.mp4", "out.mp4", 0, 2, 41, 960, 544, audio=False)
b = SG.trim_args("in.mp4", "out.mp4", 0, 2, 41, 960, 544)
check("trim_args: audio=False = -an (the clip goes in silent); the default keeps AAC", "-an" in a and "aac" not in a and "aac" in b and "-an" not in b)
if shutil.which("ffmpeg") and shutil.which("ffprobe"):
    with tempfile.TemporaryDirectory() as t:
        src, dst = Path(t) / "s.mp4", Path(t) / "c.mp4"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=320x180:rate=24", "-f", "lavfi", "-i", "sine=f=440",
                        "-t", "2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", str(src)], check=True)
        subprocess.run(SG.trim_args(src, dst, 0, 1, 21, 320, 176, audio=False), check=True)
        out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", str(dst)], capture_output=True, text=True).stdout.split()
        check("a real cut with audio=False: video only", out == ["video"], out)
print(f"\nRESULT: {PASS} passed, {FAIL} failed")
sys.exit(1 if FAIL else 0)
