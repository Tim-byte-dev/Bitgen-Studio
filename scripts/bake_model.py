#!/usr/bin/env python3
"""bitGen Studio - bake_model.py (3.510.0): A LoRA MERGED INTO A COMPRESSED BASE MODEL.

Tim (22 Dec): "the bake failed - ComfyUI could not merge ... ModelSave ... Only Tensors of floating point and complex dtype can require
gradients". ComfyUI's Save node cannot write a model whose weights are whole numbers (int8 / convrot / nvfp4 ...) while it is held on the
graphics card: its stand-in for such a weight (comfy/model_patcher.py LazyCastingParamPiece) asks for gradients, which PyTorch refuses.
On the processor the weights are merged for real before they are written and that stand-in is not used. This runs ComfyUI's OWN code that way,
in ComfyUI's own Python: load, apply the LoRA, compress the changed weights again, save. No ComfyUI window has to be open; the graphics card
is not touched; the RAM holds the model.

    <ComfyUI's python> bake_model.py spec.json      {comfy_dir, cat, base, lora, strength, out}
"""
import json
import os
import struct
import sys


def header(path):
    """a .safetensors file's list of tensors"""
    with open(path, "rb") as f:
        n = struct.unpack("<Q", f.read(8))[0]
        h = json.loads(f.read(n))
    h.pop("__metadata__", None)
    return h


def float_type(h):
    """the floating type most of the file's plain weights have: BF16 / F16 / F32"""
    c = {}
    for t in h.values():
        if t["dtype"] in ("BF16", "F16", "F32"):
            size = 1
            for x in t["shape"]:
                size *= x
            c[t["dtype"]] = c.get(t["dtype"], 0) + size
    return max(c, key=c.get) if c else "BF16"


def main():
    s = json.load(open(sys.argv[1], encoding="utf-8"))
    sys.path.insert(0, s["comfy_dir"])
    sys.argv = [sys.argv[0], "--cpu"]
    import comfy.options
    comfy.options.enable_args_parsing()
    import torch
    import comfy.sd
    import comfy.utils
    h = header(s["base"])
    quant = sum(1 for k in h if k.endswith("comfy_quant") or k.endswith("weight_scale"))
    ft = float_type(h)
    # what is not compressed stays the size it was (the processor's own choice would be 32 bits a number); a compressed file's few 32-bit
    # numbers are its scales, not its weights
    dtype = {"BF16": torch.bfloat16, "F16": torch.float16, "F32": torch.float32}["BF16" if quant and ft == "F32" else ft]
    print(f"[bake] loading {os.path.basename(s['base'])} into RAM ({len(h)} tensors{', compressed' if quant else ''}, {str(dtype).split('.')[1]})...", flush=True)
    clip = vae = None
    opts = {"dtype": dtype}
    if s.get("cat") == "checkpoints":
        model, clip, vae = comfy.sd.load_checkpoint_guess_config(s["base"], output_vae=True, output_clip=True, model_options=opts)[:3]
    else:
        model = comfy.sd.load_diffusion_model(s["base"], model_options=opts)
    lora = comfy.utils.load_torch_file(s["lora"], safe_load=True)
    st = float(s.get("strength", 1))
    model, clip = comfy.sd.load_lora_for_models(model, clip, lora, st, st if clip is not None else 0)
    n = len(model.patches)
    if not n:
        print("[bake] nothing in this LoRA fits this base model - pick the model it was trained on", flush=True)
        return 1
    print(f"[bake] merging {n} weights at strength {st}, then saving - a few minutes, on the processor", flush=True)
    tmp = s["out"] + ".part"
    os.makedirs(os.path.dirname(s["out"]), exist_ok=True)
    # every part keeps the number format it had in the base (ComfyUI holds a compressed model's plain parts in 32 bits - the file grew)
    kinds = {"BF16": torch.bfloat16, "F16": torch.float16, "F32": torch.float32}
    write = comfy.utils.save_torch_file

    def save(sd, path, metadata=None):
        for k in list(sd):
            o = h.get(k) or h.get(k.replace("model.diffusion_model.", "", 1))
            t = sd[k]
            if o and o["dtype"] in kinds and t.is_floating_point():
                t = t.to("cpu")
                sd[k] = t.to(kinds[o["dtype"]]) if t.dtype != kinds[o["dtype"]] else t
        write(sd, path, metadata=metadata)
    comfy.utils.save_torch_file = save
    comfy.sd.save_checkpoint(tmp, model, clip, vae, metadata={"format": "pt"})
    os.replace(tmp, s["out"])
    print(f"[bake] saved {len(header(s['out']))} tensors, {os.path.getsize(s['out']) / 2 ** 30:.2f} GB", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
