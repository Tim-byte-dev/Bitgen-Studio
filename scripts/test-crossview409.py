#!/usr/bin/env python3
"""3.409.0: 🎥 New angle (scripts/crossview_make.py - MoGe-2 -> CrossViewWarp -> MiniMax H3 + Cseti's CrossView-Warp LoRA)
end to end with a FAKE ComfyUI (comfy_client / comfy_progress swapped in sys.modules), + the graph patch
(scripts/crossview_graph.py). Tim (verbatim): "great please add it and add a visual aid to show camera movements"."""
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import types

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import crossview_graph as G  # noqa: E402

ok = fail = 0


def check(cond, what):
    global ok, fail
    if cond:
        ok += 1
    else:
        fail += 1
        print("FAIL", what)


# ---- pure
T0 = json.load(open(os.path.join(ROOT, "comfy_workflows", "h3_crossview_warp.json"), encoding="utf-8"))
check([G.frames_for(s) for s in (2.4, 3.1, 5.2, 9)] == [56, 73, 124, 141], "frames 17k+5, 56..141")
try:
    G.frames_for(2.0)
    check(False, "2 s refused")
except ValueError as e:
    check("2.3 s" in str(e), "the refusal says how long")
check(G.size(1920, 1080, 544) == (960, 544) and G.size(1080, 1920, 720) == (704, 1280) and G.size(640, 360, 999) == (960, 544), "sizes")
check(G.prompt_for("") == "crossview" and G.prompt_for("her back") == "crossview, her back" and G.prompt_for("Crossview, x") == "Crossview, x", "the trigger once")
kf = json.loads(G.keyframes({"az": 0, "el": 0, "dist": 1}, {"az": 999, "el": -10, "dist": 0}, 73))
check(kf == [{"f": 1, "az": 0.0, "el": 0.0, "dist": 1.0}, {"f": 73, "az": 180.0, "el": -10.0, "dist": 0.1}], f"keyframes clamped {kf}")
g, n = G.patch(T0, {"video": "v.mp4", "width": 960, "height": 544, "frames": 124, "seed": 1, "move": "hold", "pose": {"az": 20, "el": 5, "dist": 1}})
links = [x for v in g.values() for x in v["inputs"].values() if isinstance(x, list) and len(x) == 2 and isinstance(x[0], str)]
check(all(x[0] in g for x in links), "every link resolves (Fast)")
g2, n2 = G.patch(T0, {"video": "v.mp4", "width": 960, "height": 544, "frames": 124, "seed": 1, "quality": "full"})
links = [x for v in g2.values() for x in v["inputs"].values() if isinstance(x, list) and len(x) == 2 and isinstance(x[0], str)]
check(all(x[0] in g2 for x in links) and "15" not in g2 and g2["16"]["inputs"]["model"] == ["14", 0] and g2["32"]["inputs"]["steps"] == 20, "Full: the turbo out, the links mended")
for bad in ({"frames": 120}, {"frames": 124, "width": 950}, {"frames": 39}):
    try:
        G.patch(T0, {"video": "v", "width": 960, "height": 544, **bad})
        check(False, f"refused {bad}")
    except ValueError:
        check(True, "")
two = dict(T0)
two["99"] = dict(T0["5"])
try:
    G.patch(two, {"video": "v", "width": 960, "height": 544, "frames": 124})
    check(False, "two warp nodes refused")
except ValueError as e:
    check("exactly one CrossViewWarp" in str(e), "two warp nodes refused")

if not shutil.which("ffmpeg"):
    print("skip e2e: no ffmpeg")
    print(f"test-crossview409: {ok} ok, {fail} failed")
    sys.exit(1 if fail else 0)

import numpy as np  # noqa: E402
import scene_io as sio  # noqa: E402

T = tempfile.mkdtemp(prefix="t-cv409-")
seen = {"graphs": [], "uploads": []}
cc = types.ModuleType("comfy_client")


class ComfyError(Exception):
    pass


cc.ComfyError = ComfyError
cc.base_url = lambda cfg: "http://fake"
cc.preflight = lambda base: None
LORAS = ["minimax-h3/MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1_3500.safetensors", "minimax_h3_dmd_ref2va_8step_turbo_pruned.safetensors"]
LISTS = {"UNETLoader": ("unet_name", ["minimax_h3_ref2va_pruned_int8_convrot.safetensors"]),
         "CLIPLoader": ("clip_name", ["qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors"]),
         "VAELoader": ("vae_name", ["minimax_h3_video_vae_fp16.safetensors", "minimax_h3_audio_vae_fp32.safetensors"]),
         "LoadMoGeModel": ("model_name", ["moge_2_vitl_normal_fp16.safetensors"]),
         "LoraLoaderModelOnly": ("lora_name", LORAS)}
MISSING = set()


def object_info(base, ct):
    if ct in MISSING:
        return {}
    if ct in LISTS:
        k, ls = LISTS[ct]
        return {ct: {"input": {"required": {k: [list(ls)]}}}}
    return {ct: {"input": {"required": {}}}}


cc.object_info = object_info


def upload_image(base, p):
    seen["uploads"].append(p)
    dst = os.path.join(T, "up_" + os.path.basename(p))
    shutil.copy(p, dst)
    return os.path.basename(dst)


cc.upload_image = upload_image
cc.canonicalise_combos = lambda base, g: []
cc.clear_before_gen = lambda base, cfg, say, g=None: False
cc.download = lambda base, it, dst: shutil.copy(it["_path"], dst)
cp = types.ModuleType("comfy_progress")


def run(c, base, graph, say, label=""):
    seen["graphs"].append(graph)
    n = graph["20"]["inputs"]["length"]
    w, h = graph["20"]["inputs"]["width"], graph["20"]["inputs"]["height"]
    take = os.path.join(T, f"take{len(seen['graphs'])}.mp4")
    warp = os.path.join(T, f"warp{len(seen['graphs'])}.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"color=c=0xD02020:s={w}x{h}:r=24", "-frames:v", str(n),
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", take], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"color=c=magenta:s={w}x{h}:r=24", "-frames:v", str(n),
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", warp], check=True)
    say("[comfy] step 4/8")
    return "pid", {"45": {"images": [{"filename": "warp_00001.mp4", "subfolder": "bitgen_angle", "type": "output", "_path": warp}]},
                   "43": {"images": [{"filename": "take_00001.mp4", "subfolder": "bitgen_angle", "type": "output", "_path": take}]}}


cp.run = run
sys.modules["comfy_client"], sys.modules["comfy_progress"] = cc, cp
import crossview_make as CM  # noqa: E402


def go(job):
    jf = os.path.join(T, "job.json")
    json.dump(job, open(jf, "w"))
    buf, old = io.StringIO(), sys.stdout
    sys.argv = ["x.py", jf]
    sys.stdout = buf
    err = ""
    try:
        CM.main()
    except SystemExit as e:
        err = str(e.code)
    finally:
        sys.stdout = old
    lines = [json.loads(x) for x in buf.getvalue().splitlines() if x.startswith("{")]
    return err, lines, [x for x in lines if x.get("ok")]


src = os.path.join(T, "shot.mp4")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=gray:s=320x180:r=30:d=8", "-f", "lavfi",
                "-i", "sine=f=440:d=8", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", src], check=True)
wf = os.path.join(ROOT, "comfy_workflows", "h3_crossview_warp.json")
out = os.path.join(T, "shot_angle0000000001.mp4")
wout = os.path.join(T, "warps", "shot_angle0000000001_warp.mp4")
os.makedirs(os.path.dirname(wout))
err, lines, done = go({"input": src, "output": out, "warp_output": wout, "from": 1.0, "to": 7.5, "workflow": wf, "short": 384, "seed": 7,
                       "quality": "fast", "move": "move", "start": {"az": 0, "el": 0, "dist": 1}, "end": {"az": 45, "el": 10, "dist": 1},
                       "interp": "ease_in_out", "prompt": "the wall behind", "config": {}})
check(not err and done, f"the run finished ({err})")
if done:
    r = done[0]
    gr = seen["graphs"][-1]
    check(gr["20"]["inputs"]["length"] == 141 and gr["20"]["inputs"]["width"] % 32 == 0 and min(gr["20"]["inputs"]["width"], gr["20"]["inputs"]["height"]) == 384,
          f"141 frames (5.9 s of the 6.5 s range) at a 384 short side: {gr['20']['inputs']}")
    check(gr["5"]["inputs"]["use_keyframes"] is True and json.loads(gr["5"]["inputs"]["keyframes"])[1]["f"] == 141, "the move's keyframes to the last frame")
    check(gr["14"]["inputs"]["lora_name"] == LORAS[0], "the LoRA's name as ComfyUI lists it (in its subfolder)")
    check(gr["1"]["inputs"]["file"].startswith("up_") and gr["20"]["inputs"]["prompt"] == "crossview, the wall behind", "the uploaded clip + the trigger")
    P = sio.probe(out)
    check(P["w"] == 320 and P["h"] == 180 and abs(P["dur"] - 8) < 0.2, f"the whole clip back at its own size {P}")
    check(r["changed"] == round(141 / 24 * 30) and r["from"] == 1.0 and abs(r["to"] - (1 + 141 / 24)) < 0.01, f"the range replaced {r}")
    fr = dict(sio.frames(out, 0, 8, 320, 180, "rgb24"))
    a, b = fr[10], fr[30 + 60]
    check(abs(int(a[..., 0].mean()) - int(a[..., 1].mean())) < 10 and b[..., 0].mean() > 150 and b[..., 1].mean() < 80, "before the range: the clip; inside: the new angle")
    check(r["warp"] == os.path.basename(wout) and os.path.getsize(wout) > 0, "the warp preview kept")
    au = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_type", "-of", "csv=p=0", out], capture_output=True, text=True).stdout
    check("audio" in au, "the clip's own sound kept")
    check(any(x.get("p") and x.get("stage") == "rendering the new angle" for x in lines), "the progress follows ComfyUI's steps")

# Fast without the turbo LoRA -> Full
LORAS[:] = [LORAS[0]]
err, lines, done = go({"input": src, "output": out + ".b.mp4", "warp_output": "", "from": 0, "to": 3.2, "workflow": wf, "short": 384, "seed": 3,
                       "quality": "fast", "move": "hold", "pose": {"az": -30, "el": 15, "dist": 1}, "config": {}})
check(not err and done and "15" not in seen["graphs"][-1] and seen["graphs"][-1]["32"]["inputs"]["steps"] == 20
      and any("Quality Full" in x for x in done[0]["notes"]), f"no turbo LoRA: Full instead ({err})")
# no CrossView LoRA -> the add-on named
LORAS[:] = []
err, lines, done = go({"input": src, "output": out + ".c.mp4", "from": 0, "to": 3, "workflow": wf, "seed": 3, "quality": "full", "config": {}})
check("New angle" in err and "CrossView-Warp LoRA" in err, f"no LoRA: the add-on named ({err})")
# no warp node pack
LORAS[:] = ["MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1_3500.safetensors"]
MISSING.add("CrossViewWarp")
err, lines, done = go({"input": src, "output": out + ".d.mp4", "from": 0, "to": 3, "workflow": wf, "seed": 3, "quality": "full", "config": {}})
check("CrossViewWarp" in err and "ComfyUI-CrossViewWarp" in err, f"no node pack: named ({err})")
MISSING.clear()
err, lines, done = go({"input": src, "output": out + ".e.mp4", "from": 0, "to": 1.5, "workflow": wf, "seed": 3, "config": {}})
check("at least 2.3 s" in err, f"a short range refused ({err})")
# ---- 3.410.0: ✨ Sharper (h3_16gb's pass 2 on the new-angle graph) and ⧉ the cut-away (only the range)
import h3_16gb as H16  # noqa: E402
LORAS[:] = ["MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1_3500.safetensors", "experimental/" + H16.DMD, H16.REFINER]
LISTS["MinimaxH3LatentUpscaler3D"] = ("model_name", ["sub/" + H16.UPSCALER])
check(G.sharp_of(1.6) == 1.5 and G.sharp_of(0) == 0 and G.sharp_of("2") == 2.0 and G.sharp_of("x") == 0, "sharp_of")
err, lines, done = go({"input": src, "output": out + ".s.mp4", "from": 0, "to": 3.2, "workflow": wf, "short": 384, "seed": 5, "quality": "fast",
                       "move": "hold", "pose": {"az": 20, "el": 5, "dist": 1}, "sharp": 1.5, "config": {}})
gs = seen["graphs"][-1]
check(not err and done and "h16samp" in gs and gs["h16up"]["inputs"]["mode.scale"] == 1.5 and gs["h16up"]["inputs"]["model_name"] == "sub/" + H16.UPSCALER,
      f"sharper x1.5: the latent upscale + pass 2 in the graph ({err})")
check(gs["h16p2l0"]["inputs"]["model"] == ["14", 0] and gs["h16p2l0"]["inputs"]["lora_name"] == "experimental/" + H16.DMD
      and gs["40"]["inputs"]["samples"][0] in ("h16samp", "h16free") and gs["16"]["inputs"]["model"] == ["15", 0],
      "pass 2 starts at the CrossView LoRA (not after pass 1's turbo + shift), the decode reads pass 2, pass 1 untouched")
check(done and any("sharper" in x for x in done[0]["notes"]), "the notes say ✨ sharper")
LORAS[:] = ["MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1_3500.safetensors", "experimental/" + H16.DMD]
err, lines, done = go({"input": src, "output": out + ".s2.mp4", "from": 0, "to": 3.2, "workflow": wf, "short": 384, "seed": 5, "sharp": 2, "config": {}})
gs = seen["graphs"][-1]
check(not err and done and "h16samp" not in gs and any("left out" in x and "refiner" in x for x in done[0]["notes"]), f"no 2K refiner LoRA: one pass, the note says what to download ({err})")
cut = os.path.join(T, "shot_angle0000000002_cut.mp4")
err, lines, done = go({"input": src, "output": cut, "from": 2.0, "to": 6.0, "workflow": wf, "short": 384, "seed": 6, "quality": "fast",
                       "move": "hold", "pose": {"az": 30, "el": 0, "dist": 1}, "out": "range", "config": {}})
PC = sio.probe(cut) if os.path.exists(cut) else {"w": 0, "h": 0, "dur": 0}
check(not err and done and done[0]["out"] == "range" and PC["w"] == 320 and PC["h"] == 180 and abs(PC["dur"] - 90 / 24) < 0.15,
      f"⧉ cut-away: only the range (90 frames, 3.75 s) at the clip's size {PC} ({err})")
au = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_type", "-of", "csv=p=0", cut], capture_output=True, text=True).stdout
check("audio" in au and done and done[0]["from"] == 2.0 and abs(done[0]["to"] - (2 + 90 / 24)) < 0.01, "the cut-away has the range's own sound; from / to")
shutil.rmtree(T, ignore_errors=True)
print(f"test-crossview409: {ok} ok, {fail} failed")
sys.exit(1 if fail else 0)
