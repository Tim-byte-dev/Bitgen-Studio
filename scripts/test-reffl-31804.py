#!/usr/bin/env python3
"""bitGen Studio — 3.18.4: References mode never turns into a first / last frame render by itself (misc/worker.py
_frame_sources, _has_ref_inputs). Tim: "i have a feeling the the 2 step, 4 step and fast omni are defaulting to fl2va instead
of ref2va. it should only go into fl2va if a reference is assigned first".
pi-H3 (2 / 4 steps) is H3's first / last FRAME model: its graph has first_frame / last_frame and no reference input, so a
References render used to drop picture 1 in as the FIRST frame and picture 2 as the LAST frame. Now it renders from the words
(the pictures out, said in the log); a picture typed "first frame" (fl2va) still starts on it. FastH3 Omni and H3_Video_Ref
take the references as references."""
import copy
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "misc"))
sys.path.insert(0, str(ROOT / "scripts"))
import worker  # noqa: E402

P = F = 0


def check(name, ok, got=None):
    global P, F
    if ok:
        P += 1
        print("PASS: " + name)
    else:
        F += 1
        print("FAIL: " + name + ("" if got is None else "\n      got " + repr(got)[:700]))


def wf(name):
    return json.loads((ROOT / "comfy_workflows" / name).read_text(encoding="utf-8"))


refs = ["woman.png", "place.png"]
for name in ("pi_h3_dwd_2step.json", "pi_h3_dwd_4step.json"):
    g = wf(name)
    srcs, notes = worker._frame_sources(g, "ref2va", refs, None, None)
    check(f"{name}: References mode with 2 pictures -> NO pictures sent (not the 1st as the first frame, the 2nd as the last)",
          srcs == [] and any("first / last FRAME model" in n and "'first frame'" in n for n in notes), (srcs, notes))
    g2 = worker._patch_workflow(copy.deepcopy(g), prompt="a woman in a garden", seed=1, frames=121, width=960, height=544, steps=2, images=srcs)
    gen = next(v for v in g2.values() if v["class_type"] == "MiniMaxH3ImageToVideo")
    check(f"{name}: …the graph goes out as a text render - no first_frame / last_frame wired, no picture loader left",
          "first_frame" not in gen["inputs"] and "last_frame" not in gen["inputs"] and not any(v["class_type"] == "LoadImage" for v in g2.values()),
          {k: v for k, v in gen["inputs"].items() if "frame" in k})
    s3, n3 = worker._frame_sources(g, "fl2va", refs, "first.png", None)
    check(f"{name}: a picture typed 'first frame' (fl2va) -> that picture is the first frame, the references stay out", s3 == ["first.png"], (s3, n3))
for name, node in (("fasth3_omni_r2v.json", "FastH3 Omni"), ("ref2va.json", "H3_Video_Ref")):
    g = wf(name)
    srcs, notes = worker._frame_sources(g, "ref2va", refs, None, None)
    check(f"{node}: References mode -> both pictures go in as references", srcs == refs and not notes, (srcs, notes))
    g2 = worker._patch_workflow(copy.deepcopy(g), prompt="p", seed=1, frames=121, width=960, height=544, steps=8, images=srcs)
    gen = next(v for v in g2.values() if v["class_type"] == "MiniMaxH3ReferenceToVideo")
    got = [g2[v[0]]["inputs"].get("image") for k, v in sorted(gen["inputs"].items()) if k.startswith("ref_images.") and isinstance(v, list)]
    check(f"{node}: …<Picture 1> / <Picture 2> = ref_image_0 / ref_image_1, no first frame", got == refs and "first_frame" not in gen["inputs"], got)
check("_has_ref_inputs: Omni / H3_Video_Ref yes, pi-H3 no", worker._has_ref_inputs(wf("fasth3_omni_r2v.json")) and worker._has_ref_inputs(wf("ref2va.json")) and not worker._has_ref_inputs(wf("pi_h3_dwd_2step.json")))
print(f"\n{P} passed, {F} failed")
print(f"RESULT: {F} failed")
sys.exit(1 if F else 0)
