#!/usr/bin/env python3
"""bitGen Studio 3.248.0 - scripts/h3_mt_vae.py's matching (the H3 multi-pass VAE onto ComfyUI's file layout) on made-up VAEs:
names in two different layouts (one with its up blocks numbered the other way round), a frozen encoder (equal numbers), a
fine-tuned decoder (close numbers), all-ones norms and zero biases that only their neighbours can place; an unrelated VAE and an
unplaceable tensor are refused. numpy only (no torch needed)."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import h3_mt_vae as H

ok = bad = 0


def check(name, cond, got=None):
    global ok, bad
    if cond:
        ok += 1; print("PASS: " + name)
    else:
        bad += 1; print("FAIL: " + name + ("" if got is None else "\n      got " + str(got)[:600]))


rng = np.random.default_rng(7)


def vae():
    """(orig in 'comfy' names, mt in 'diffusers' names, truth {orig: mt})"""
    orig, mt, truth = {}, {}, {}
    def add(o, m, arr, tuned):
        orig[o] = arr.astype(np.float16)
        mt[m] = (arr + (rng.normal(0, 0.05, arr.shape) * np.abs(arr).mean() if tuned else 0)).astype(np.float32)
        truth[o] = m
    for i in range(3):                                      # encoder: frozen
        for j in range(2):
            add(f"encoder.down.{i}.block.{j}.conv1.weight", f"encoder.down_blocks.{i}.resnets.{j}.conv1.weight", rng.normal(0, 1, (8, 8, 3, 3)), False)
            add(f"encoder.down.{i}.block.{j}.norm1.weight", f"encoder.down_blocks.{i}.resnets.{j}.norm1.weight", np.ones(8), False)
            add(f"encoder.down.{i}.block.{j}.conv1.bias", f"encoder.down_blocks.{i}.resnets.{j}.conv1.bias", np.zeros(8), False)
    for i in range(3):                                      # decoder: tuned; comfy's up.i = diffusers' up_blocks.(2-i)
        for j in range(2):
            add(f"decoder.up.{i}.block.{j}.conv1.weight", f"decoder.up_blocks.{2 - i}.resnets.{j}.conv1.weight", rng.normal(0, 1, (8, 8, 3, 3)), True)
            add(f"decoder.up.{i}.block.{j}.conv2.weight", f"decoder.up_blocks.{2 - i}.resnets.{j}.conv2.weight", rng.normal(0, 1, (8, 8, 3, 3)), True)
            add(f"decoder.up.{i}.block.{j}.norm1.weight", f"decoder.up_blocks.{2 - i}.resnets.{j}.norm1.weight", np.ones(8), False)
            add(f"decoder.up.{i}.block.{j}.conv1.bias", f"decoder.up_blocks.{2 - i}.resnets.{j}.conv1.bias", np.zeros(8), False)
    add("decoder.conv_out.weight", "decoder.conv_out.weight", rng.normal(0, 1, (3, 8, 3, 3)), True)
    return orig, mt, truth


o, m, truth = vae()
pairs, rep = H.match(o, m, log=lambda t: None)
wrong = {k: (pairs.get(k), v) for k, v in truth.items() if pairs.get(k) != v}
check("every tensor placed right - the frozen encoder by its equal numbers, the tuned decoder by likeness (its up blocks numbered the other way round), norms / zero biases by their neighbours",
      not wrong and len(pairs) == len(o), {"wrong": list(wrong.items())[:4], "rep": rep})
check("…the report counts each way", rep["exact"] >= 6 and rep["close"] >= 12 and rep["neighbours"] >= 1 and rep["kept_original"] == 0 and rep["unused_mt"] == 0, rep)

# an unrelated VAE (no frozen encoder in common) is refused
o2, m2, _ = vae()
m3 = {k: rng.normal(0, 1, v.shape).astype(np.float32) for k, v in m2.items()}
try:
    H.match(o2, m3, log=lambda t: None); check("an unrelated VAE is refused", False)
except ValueError as e:
    check("an unrelated VAE is refused (no equal encoder tensor)", "not a fine-tune" in str(e), str(e))

# a tuned tensor whose place cannot be told (its name's module unknown, its likeness gone) is refused, nothing half-done
o4, m4, _ = vae()
k = "decoder.up_blocks.1.resnets.0.conv2.weight"
m4["decoder.mystery.weight"] = rng.normal(0, 1, m4[k].shape).astype(np.float32); del m4[k]
try:
    H.match(o4, m4, log=lambda t: None); check("an unplaceable tuned tensor is refused", False)
except ValueError as e:
    check("an unplaceable tuned tensor is refused (nothing written)", "could not be matched" in str(e) or "found no place" in str(e), str(e))

src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "h3_mt_vae.py"), encoding="utf-8").read()
check("the script: lovartai/H3-VAE-MT vae/* only, onto minimax_h3_video_vae_fp16's names + dtypes + metadata, written atomically as minimax_h3_video_vae_mt_fp16",
      'allow_patterns=["vae/*"]' in src and 'OUT = "minimax_h3_video_vae_mt_fp16.safetensors"' in src and ".to(t.dtype)" in src and "os.replace(tmp, dst)" in src and "metadata=meta" in src)
print(f"\nRESULT: {ok} passed, {bad} failed")
sys.exit(1 if bad else 0)
