#!/usr/bin/env python3
"""bitGen Studio 3.541.0 - CARRY ON, the pure parts (scripts/carryon.py): the runs, the nodes in the shipped workflows, the
join measured with ffmpeg. By hand: python3 scripts/test-carryon541.py. Against a real ComfyUI: test-carryon541-live.py."""
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import carryon as C
import rawmaster as RM

N = {"p": 0, "f": 0}


def check(name, ok, got=None):
    N["p" if ok else "f"] += 1
    print(("PASS: " if ok else "FAIL: ") + name + ("" if ok or got is None else f"\n      got {str(got)[:600]}"))


# ---- the runs
bad = []
for top in (107, 124, 158, 243, 362):
    for head in (0, 5, 22, 39):
        for t in range(20, 1500):
            p = C.plan(t, top, head)
            if (not p or p["unique"] < t or p["trim"] > 50 or any(c % 17 != 5 or c > top for c in p["chunks"]) or p["heads"][0] != head
                    or any(h != C.HOLD for h in p["heads"][1:]) or p["unique"] != sum(p["chunks"]) - sum(p["heads"])):
                bad.append((t, top, head, p))
check("every length, 29,600 plans: runs on H3's grid (17n + 5), inside the limit, never too short", not bad, bad[:2])
check("a 15 s scene is one run; 20 s two about equal ones", C.plan(360, 362)["chunks"] == [362] and C.plan(480, 362)["chunks"] == [260, 260], C.plan(480, 362))
check("a 15 s scene that carries on needs two (its held part is made with it)", C.plan(360, 362, 39)["chunks"] == [226, 226])
check("very little graphics memory: no plan (the runs join on one frame)", C.plan(400, 90) is None)
p = C.plan(720, 362, 39)
o = C.offsets(p["chunks"], p["heads"])
check("where each run starts in the song: the first one before the scene, the next ones inside the run before", o[0] == -39 and o[1] == p["chunks"][0] - 78, (p, o))
check("how much is held: 39 frames, less when the song or the take before is that short", [C.pick_hold(400, 10.0), C.pick_hold(30, None), C.pick_hold(400, 1.0), C.pick_hold(4, None), C.pick_hold(400, 0.0)] == [39, 22, 22, 0, 0])
t = "<Picture 1> is Ana.\n\nThe clip opens exactly on <Picture 1> and continues from it.\nThe clip ends on <Picture 2>.\nShe walks."
check("the words: only run 1 opens on the opening picture, only the last one ends on the closing one",
      C.first_prompt(t) == "<Picture 1> is Ana.\n\nThe clip opens exactly on <Picture 1> and continues from it.\nShe walks."
      and C.later_prompt(t, True) == "<Picture 1> is Ana.\n\nThe clip ends on <Picture 2>.\nShe walks." and C.later_prompt(t, False) == "<Picture 1> is Ana.\n\nShe walks.")

# ---- the nodes in bitGen's own workflows
seen = {}
for f in sorted((ROOT / "comfy_workflows").glob("*.json")):
    g = json.loads(f.read_text(encoding="utf-8"))
    if not isinstance(g, dict) or f.stem.endswith("_tmp") or not all(isinstance(v, dict) and "class_type" in v for k, v in g.items() if not k.startswith("_")):
        continue
    at = C.find(g)
    if at:
        before = json.dumps(g)
        h, note = C.put(g, hold=39, clip="end.avi", keep="k")
        s = h[at["sampler"]]["inputs"]
        ins = h["bgcarry"]["inputs"]
        seen[f.name] = (json.dumps(g) == before and s["latent_image"] == ["bgcarry", 0] and ins["latent"] == at["link"] and "vae" in ins and "audio_vae" in ins
                        and h["bgkeep"]["inputs"]["latent"] == [at["last"], 0])
want = ["MMH3_NativeAudio_MV_fl2va.json", "fl2va.json", "fasth3_omni_r2v.json", "h3_anyflow2_ref2va.json", "h3_singularity_ref2va.json", "h3_scene_api.json"]
check(f"{len(seen)} shipped workflows take the nodes (the song one, FastH3 Omni, AnyFlow, Singularity …), the workflow itself untouched", all(seen.get(w) for w in want) and all(seen.values()), seen)
check("a chain workflow of its own, a picture workflow: no place, said", all(C.find(json.loads((ROOT / "comfy_workflows" / f).read_text(encoding="utf-8"))) is None for f in ("MM3H_Character_ref.json", "img_flux3_klein_t2i.json")))
g = {"1": {"class_type": "MiniMaxH3ImageToVideo", "inputs": {"vae": ["9", 0]}}, "2": {"class_type": "SamplerCustomAdvanced", "inputs": {"latent_image": ["1", 1]}},
     "3": {"class_type": "SamplerCustomAdvanced", "inputs": {"latent_image": ["2", 0]}}, "4": {"class_type": "MMH3UltimateUpscale", "inputs": {"latent": ["3", 0]}}}
h, _ = C.put(g, hold=39, kept="a", keep="b")
check("two passes and an upscaler: held before the first pass, kept after the second (at the size it was made in)", h["2"]["inputs"]["latent_image"] == ["bgcarry", 0] and h["3"]["inputs"]["latent_image"] == ["2", 0]
      and h["bgkeep"]["inputs"]["latent"] == ["3", 0] and "images" not in h["bgcarry"]["inputs"], h)

# ---- the join, measured
with tempfile.TemporaryDirectory() as d:
    d = Path(d)
    chunks, heads = [73, 90, 73], [0, 39, 39]
    off = C.offsets(chunks, heads)
    files = []
    for i, (c, a) in enumerate(zip(chunks, off)):          # grey level = the frame's place in the piece; a 440 Hz tone that never stops
        out = d / f"{i}.avi"
        short = 0.02 if i == 0 else 0                      # the first one's sound ends a little early (H3's sound grid)
        r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"color=black:s=32x32:r=24:d={c / 24 + 1},format=gray,geq=lum='N+{a}'", "-f", "lavfi", "-i",
                            f"aevalsrc='0.5*sin(2*PI*440*(t+{a / 24}))':s=48000:d={c / 24 - short}", "-frames:v", str(c)] + RM.ffv1_args() + RM.pcm_args() + [str(out)], capture_output=True, text=True)
        assert r.returncode == 0, r.stderr
        files.append(out)
    total = 73 + 51 + 30
    r = subprocess.run(C.join_cmd(files, d / "j.avi", chunks, heads, True, RM.ffv1_args() + RM.pcm_args(), 24, total), capture_output=True, text=True)
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(d / "j.avi"), "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
    lum = [raw[k * 1024 + 500] for k in range(len(raw) // 1024)]
    step = {b - a for a, b in zip(lum, lum[1:])}
    check("three runs joined: 154 frames, every one in its place, none twice", r.returncode == 0 and len(lum) == total and step <= {0, 1, 2} and abs(lum[-1] - lum[0] - (total - 1) * 219 / 255) < 3 or step == {1}, (r.stderr, len(lum), step))
    import array
    a = array.array("f", subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(d / "j.avi"), "-f", "f32le", "-ac", "1", "-"], capture_output=True).stdout)
    err = max(abs(a[k] - 0.5 * math.sin(2 * math.pi * 440 * k / 48000)) for k in range(200, len(a) - 200))
    check("the sound: one tone from start to end, no click, no gap, not shifted", abs(len(a) / 48000 - total / 24) < 0.001 and err < 0.01, (len(a) / 48000, err))
    r = subprocess.run(C.clip_cmd(files[1], d / "c.avi", 20, 39, (32, 16), (32, 32), RM.ffv1_args() + RM.pcm_args()), capture_output=True, text=True)
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(d / "c.avi"), "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
    src = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(files[1]), "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
    check("the end of a finished take as a clip: exactly the 39 frames asked for", len(raw) == 39 * 1024 and all(abs(raw[k * 1024 + 40] - src[(20 + k) * 1024 + 500]) <= 1 for k in range(39)), r.stderr)

print(f"\nRESULT: {N['p']} passed, {N['f']} failed")
sys.exit(1 if N["f"] else 0)
