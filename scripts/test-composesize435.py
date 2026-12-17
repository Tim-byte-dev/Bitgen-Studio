#!/usr/bin/env python3
"""bitGen Studio - 3.435.0 COMPOSE AT YOUR SIZE, the graph half (scripts/comfy_image.py apply_compose_size). Tim (17 Dec, verbatim):
"when i want to compose an image in 16:9 and use 9:16 reference images it defaults to 9:16 and i don't get the edit i want".
compose_size + Basic Settings' width / height: every GetImageSize width / height link becomes the number, Ideogram 4.6's
ReferenceMultiLatent empty_latent is replaced by an EmptyFlux2LatentImage at the size and its Snapback left out; a graph that edits
picture 1's own latent says so; without compose_size nothing changes (2.698.0 / test-editsize698 stays)."""
import copy, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import comfy_image as C
WF = os.path.join(HERE, "..", "comfy_workflows")
P = F = 0
def check(n, c, got=None):
    global P, F
    if c: P += 1; print("PASS: " + n)
    else: F += 1; print("FAIL: " + n + ("" if got is None else "\n      got " + json.dumps(got, default=str)[:900]))
def load(f):
    g = json.load(open(os.path.join(WF, f + ".json"), encoding="utf8"))
    return {k: v for k, v in g.items() if isinstance(v, dict) and "class_type" in v}
def run(f, **kw):
    prm = {"prompt": "the two of them on a beach at sunset", "width": 1920, "height": 1080, "images": ["a.png", "b.png"], "batch": 1, "seed": 5}
    prm.update(kw)
    out, rep = C.patch(copy.deepcopy(load(f)), {"name": f, "engine": "comfy", "steps": 12, "cfg": 1}, prm)[:2]
    return out, rep
def links_to(g, cls):
    ids = {k for k, v in g.items() if v["class_type"] == cls}
    return [(k, a) for k, v in g.items() for a, b in v["inputs"].items() if isinstance(b, list) and b and b[0] in ids]

o, rep = run("img_ideogram46_edit", compose_size=True, steps=20, seed=777)
lat = [v for v in o.values() if v["class_type"] == "EmptyFlux2LatentImage"]
samp = next(v for v in o.values() if v["class_type"] == "SamplerCustomAdvanced")
check("Ideogram 4.6 edit: a new latent at 1920 x 1088 (16-px steps) feeds the sampler - not ReferenceMultiLatent's (picture 1's shape)",
      len(lat) == 1 and lat[0]["inputs"]["width"] == 1920 and lat[0]["inputs"]["height"] == 1088 and o[samp["inputs"]["latent_image"][0]]["class_type"] == "EmptyFlux2LatentImage", lat)
sch = next(v for v in o.values() if v["class_type"] == "Ideogram4Scheduler")["inputs"]
mp = next(v for v in o.values() if v["class_type"] == "Ideogram46MagicPrompt")["inputs"]
check("…the scheduler and the ✨ Magic Prompt told 1920 x 1088; steps 20 and seed 777 still reach them", sch["width"] == 1920 and sch["height"] == 1088 and mp["width"] == 1920 and mp["height"] == 1088 and sch["steps"] == 20 and mp["seed"] == 777, [sch, mp])
save = next(v for v in o.values() if v["class_type"] == "SaveImage")["inputs"]["images"]
check("…Snapback left out (it restores picture 1's pixels at picture 1's size): SaveImage takes the decoded picture",
      not any(v["class_type"] == "Ideogram46Snapback" for v in o.values()) and o[save[0]]["class_type"] == "VAEDecode", save)
rml = next(v for v in o.values() if v["class_type"] == "ReferenceMultiLatent")["inputs"]
check("…the pictures still go in WHOLE as references (ReferenceMultiLatent keeps its images, 'keep resolution' - nothing cropped)",
      rml["resolution"] == "keep resolution" and sum(1 for k in rml if k.startswith("images.image")) >= 2, rml)
check("…and the job log says so", any("composed at Basic Settings' Size, the pictures as references" in x for x in rep), rep)
for f in ("img_flux2_klein_edit_9b", "img_flux2_9b_edit_verified", "img_flux3_klein_edit", "img_ph3_edit"):
    o2, rep2 = run(f, compose_size=True)
    check(f"{f}: nothing reads picture 1's size any more - the latent / scheduler / conditioning have 1920 x 1088",
          not links_to(o2, "GetImageSize") and any("composed at Basic Settings' Size" in x for x in rep2), [links_to(o2, "GetImageSize"), rep2])
o3, rep3 = run("img_qwen_edit_2511", compose_size=True, images=["a.png"])
check("Qwen Edit 2511 (edits picture 1's own latent): left alone, and the log says to use a FLUX.2 / Klein / Ideogram / P-H3 edit style",
      any("edits picture 1 in its own shape" in x for x in rep3), rep3)
o4, rep4 = run("img_ideogram46_edit")
check("without compose_size (Style's own, or picture 1 already that shape): Ideogram's edit unchanged - Snapback on, picture 1's latent",
      any(v["class_type"] == "Ideogram46Snapback" for v in o4.values()) and not any(v["class_type"] == "EmptyFlux2LatentImage" for v in o4.values())
      and not any("composed" in x for x in rep4), rep4)
print(f"RESULT: {P} passed, {F} failed")
sys.exit(1 if F else 0)
