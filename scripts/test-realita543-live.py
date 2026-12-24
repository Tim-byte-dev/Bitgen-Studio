#!/usr/bin/env python3
"""bitGen Studio 3.543.0 - REALITA (a talking character, piece by piece) against a REAL ComfyUI: bitGen's worker (misc/worker.py), bitGen's shipped workflows and bitGen's own nodes;
the MiniMax H3 model is ComfyUI's own class, tiny, with random weights (scripts/fixtures/tinyh3) - so what is sent, timed and joined is
measured, how good somebody looks and speaks is not (that the node gives the makers' own numbers: test-realita543-parity.py). By hand, on the processor:  COMFY_DIR=<ComfyUI> COMFY_PY=<its python> python3 scripts/test-realita543-live.py"""
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COMFY, PY, PORT = os.environ.get("COMFY_DIR", ""), os.environ.get("COMFY_PY", sys.executable), 8196
if not COMFY or not (Path(COMFY) / "main.py").exists():
    print("SKIP: set COMFY_DIR (a ComfyUI folder) and COMFY_PY (its Python)")
    sys.exit(0)
import numpy as np

N = {"p": 0, "f": 0}
T = Path(tempfile.mkdtemp(prefix="bgtalk-"))
W, H = 256, 192


def check(name, ok, got=None):
    N["p" if ok else "f"] += 1
    print(("PASS: " if ok else "FAIL: ") + name + ("" if ok or got is None else f"\n      got {str(got)[:1500]}"))


def pictures(f, w=W, h=H):
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(f), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    return np.frombuffer(r, np.uint8).reshape(-1, h, w, 3).astype(int)


def sound(f):
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(f), "-f", "f32le", "-ac", "1", "-ar", "32000", "-"], capture_output=True).stdout
    return np.frombuffer(r, np.float32)


def workflow(name):
    g = {k: v for k, v in json.loads((ROOT / "comfy_workflows" / name).read_text(encoding="utf-8")).items() if not k.startswith("_")}
    for v in g.values():
        c, i = v["class_type"], v["inputs"]
        if c == "UNETLoader":
            i["unet_name"] = "tiny_h3.safetensors"
        elif c == "CLIPLoader":
            v.update(class_type="TinyWords", inputs={"name": "x"})
        elif c == "VAELoader":
            v.update(class_type="TinySound" if "audio" in i["vae_name"] else "TinyPictures", inputs={"name": "x"})
    f = T / ("wf_" + name)
    f.write_text(json.dumps(g), encoding="utf-8")
    return str(f)


def render(name, wf, frames, mode="t2va", refs=(), comfy=None, w=W, h=H, **kw):
    d = T / name
    (d / "out").mkdir(parents=True)
    params = dict({"mode": mode, "prompt": "a man walks along the beach", "video_style": {"name": "t", "kind": "video", "workflow": wf, "workflows": {}}, "width": w, "height": h,
                   "frames": frames, "steps": 2, "cfg": 1, "seed": 7, "format": "mp4", "pipeline": "auto", "trim_exact": True, "reference_files": [str(x) for x in refs],
                   "raw_master": True, "segment_frames": 362}, **kw)
    (d / "job.json").write_text(json.dumps({"params": params, "app_dir": str(ROOT), "output_dir": str(d / "out"), "raw_dir": str(d / "raw"), "models_dir": str(T),
                                            "config": {"sd_cli": "x", "engine": {"backend": "comfy", "comfy": dict({"url": f"http://127.0.0.1:{PORT}", "workflows": {}}, **(comfy or {}))},
                                                       "models": {}, "flags": {}, "defaults": {}}}))
    r = subprocess.run([sys.executable, str(ROOT / "misc" / "worker.py"), str(d / "job.json")], cwd=d, capture_output=True, text=True, timeout=900)
    m = list((d / "raw").glob("*.avi")) if (d / "raw").exists() else []
    return r.returncode == 0 and len(m) == 1, r.stdout + r.stderr, d, m[0] if m else None


srv = None
try:
    base = T / "base"
    for x in ("custom_nodes", "models/diffusion_models", "input", "output", "temp", "user"):
        (base / x).mkdir(parents=True)
    shutil.copytree(ROOT / "comfy_nodes" / "ComfyUI-bitGen-Studio", base / "custom_nodes" / "ComfyUI-bitGen-Studio", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copytree(ROOT / "scripts" / "fixtures" / "tinyh3", base / "custom_nodes" / "tinyh3", ignore=shutil.ignore_patterns("__pycache__"))
    (T / "front").mkdir()
    (T / "front" / "index.html").write_text("<html></html>")
    mk = f'''import sys; sys.path.insert(0, {COMFY!r}); sys.argv = ["x", "--cpu"]
import comfy.options; comfy.options.enable_args_parsing()
import torch, comfy.ops, comfy.utils
from comfy.ldm.minimax.model import MiniMaxH3Model
torch.manual_seed(1)
m = MiniMaxH3Model(hidden_size=64, num_layers=2, token_refiner_num_layers=1, num_attention_heads=2, attention_head_dim=32, ffn_hidden_size=64, text_dim=64, timestep_input_dim=32,
                   time_embed_hidden_size=32, time_embed_dim=32, rope_inv_freq_len=4, operations=comfy.ops.disable_weight_init, dtype=torch.float32)
sd = {{k: (torch.randn(v.shape) * 0.15 if v.ndim > 1 else torch.ones(v.shape)) for k, v in m.state_dict().items()}}
sd["rope.inv_freq"] = 1 / (100 ** (torch.arange(4) / 4))
comfy.utils.save_torch_file(sd, {str(base / "models/diffusion_models/tiny_h3.safetensors")!r})'''
    r = subprocess.run([PY, "-c", mk], capture_output=True, text=True, cwd=COMFY)
    assert r.returncode == 0, r.stderr[-2000:]
    words = T / "words.txt"
    log = open(T / "comfy.log", "w")
    srv = subprocess.Popen([PY, "main.py", "--cpu", "--port", str(PORT), "--base-directory", str(base), "--front-end-root", str(T / "front"), "--disable-api-nodes"],
                           cwd=COMFY, stdout=log, stderr=log, env=dict(os.environ, TINYH3_LOG=str(words)))
    for _ in range(120):
        try:
            info = json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/api/object_info", timeout=5))
            break
        except OSError:
            time.sleep(1)
    check("a real ComfyUI loads bitGen's node", "BitGenH3Talk" in info and info["BitGenH3Talk"]["output"] == ["MODEL", "SAMPLER", "SIGMAS"])
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"testsrc2=s={W}x{H}:d=1", "-frames:v", "1", str(T / "r0.png")], check=True)
    r0, voice, speech = T / "r0.png", T / "voice.wav", T / "speech.wav"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "sine=f=200:d=3", str(voice)], check=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "aevalsrc='0.15+0.3*sin(2*PI*t/7)':s=32000:d=30", "-c:a", "pcm_f32le", str(speech)], check=True)
    said = lambda n: [json.loads(x) for x in words.read_text().splitlines()][-n:]
    clog = lambda: (T / "comfy.log").read_text(errors="ignore")
    PROMPT = "<Subject 1> stands at a desk.\nShe waves.\nShe says, warmly, in the timbre of <Audio 1>: <d>[English] Good morning, everybody. The coffee is ready.</d>\n\nOnly the lines inside <d>...</d> are spoken."

    ok, o, d, m = render("talk", workflow("h3_realita_talk.json"), 209, mode="ref2va", refs=[r0], ref_audios=[str(voice)], prompt=PROMPT)
    p = pictures(m) if ok else []
    check("speaks by itself with a voice clip: 209 frames with sound", ok and len(p) == 209 and abs(len(sound(m)) / 32000 - 209 / 24) < .05, o[-3500:])
    q = said(3)
    check("the description goes with the picture and the voice; then each line on its own, in order", len(q) == 3 and q[0]["refs"] == 2 and q[0]["prompt"].startswith("subject_definitions:") and "vocal timbre" in q[0]["prompt"]
          and "Good morning, everybody" in q[1]["prompt"] and "She waves." in q[1]["prompt"] and "stays silent" in q[2]["prompt"], q)
    check("it says so: pieces, steps, each line with its time", "209 frames in 12 pieces of 0.7 s, 4 steps each, 2 lines - the voice clip gives the voice" in o and "says: Good morning, everybody. The coffee is ready." in o, o[-2500:])
    check("ComfyUI: 13 pieces, everything in RAM on a processor", "[bitGen] talk: 13 pieces of 17 frames, 2 line(s)" in clog(), clog()[-1500:])
    check("the progress is counted over the whole clip (52 steps)", re.search(r"(?:step |/)52\b", o) is not None, re.findall(r".*(?:step|%).*", o)[-6:])
    check("not black, not frozen", len(p) and p.std() > 3 and abs(p[100] - p[20]).mean() > .5)
    ok2, o2, d2, m2 = render("again", workflow("h3_realita_talk.json"), 209, mode="ref2va", refs=[r0], ref_audios=[str(voice)], prompt=PROMPT)
    check("the same seed gives the same clip", ok2 and (pictures(m2) == p).all(), o2[-800:])

    ok, o, d, m = render("rec", workflow("h3_realita_recording.json"), 400, mode="ref2va", refs=[r0], ref_audios=[str(speech)], prompt="A singer on a dark stage.")
    S = sound(m) if ok else np.zeros(1)
    want = 0.15 + 0.3 * np.sin(2 * math.pi * (np.arange(len(S)) / 32000) / 7)
    check("follows a recording: 400 frames in ONE run (16.7 s), no split at 15 s", ok and len(pictures(m)) == 400 and "plan=[413]" in o, o[-2500:])
    check("the clip carries the recording itself, not a copy through the model", len(S) > 500000 and abs(S - want)[1000:-1000].max() < .01, abs(S - want)[1000:-1000].max())
    check("the recording is not also given as a voice", said(2)[0]["refs"] == 1 and "reused 1:1" in said(2)[0]["prompt"], said(2))

    ok, o, d, m = render("more", workflow("h3_realita_talk.json"), 60, mode="ref2va", refs=[r0, r0], prompt="A man sits.", cfg=3, steps=20, refmods=["x"], comfy={"vram_ceiling": 158, "vram16": "on"})
    check("two pictures, CFG 3, 20 steps, 16 GB mode, a RefMod, a learned limit: one picture, CFG 1, 4 steps - and said", ok and "ONE picture" in o and "cfg 3 -> 1" in o and "4 steps each" in o and "RefMod is left out" in o and "16 GB mode: pass" not in o and "VRAM ceiling 158" not in o, o[-3000:])
    ok, o, d, m = render("over", workflow("h3_realita_talk.json"), 60, mode="ref2va", refs=[r0], prompt="A man sits.", steps=6, cfg_override=True)
    check("Basic Settings' Override decides the steps (6)", ok and "6 steps each" in o, o[-1500:])
    ok, o, d, m = render("nosound", workflow("h3_realita_recording.json"), 60, mode="ref2va", refs=[r0], prompt="A man sits.")
    check("the recording style without a recording: refused with what to do", not ok and "put one in the References docker" in o, o[-1500:])
    Path(str(words) + ".oom").write_text("100")
    ok, o, d, m = render("oom", workflow("h3_realita_talk.json"), 209, mode="ref2va", refs=[r0], prompt="A man sits.")
    check("out of graphics memory: once more with its memory in RAM, never in shorter runs; then what to do", not ok and "once more with everything Realita remembers in RAM" in o and "re-planning" not in o and "smaller size" in o and "@@CFG" not in o, o[-2500:])
    Path(str(words) + ".oom").unlink()
finally:
    if srv:
        srv.terminate()
        srv.wait(20)
    if N["f"]:
        print("kept:", T)
    else:
        shutil.rmtree(T, ignore_errors=True)
print(f"\nRESULT: {N['p']} passed, {N['f']} failed")
sys.exit(1 if N["f"] else 0)
