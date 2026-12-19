#!/usr/bin/env python3
"""bitGen Studio - scripts/anyflow_convert.py (3.474.0): NVIDIA's AnyFlow 2 MiniMax H3 LoRA (.pt) -> a LoRA ComfyUI loads (.safetensors).

Tim (20 Dec): "https://comfyui-wiki.com/en/news/2026-12-03-anyflow-2 , just do the minimax ones". The adapters come as PyTorch
checkpoints for AnyFlow's own code (github.com/NVlabs/AnyFlow, AnyFlow2.0/anyflow/utils/lora_util.py): a dict with 'model' / 'ema'
state dicts of PEFT keys, adapter name "real" - base_model.model.<module>.lora_A.real.weight (rank 256, alpha 256). The output
heads (proj_out / audio_proj_out) are saved single-head; AnyFlow copies them into identical horizon bases, whose weighted sum
(the weights add up to one) is the plain head again - so the LoRA on a plain MiniMax H3 is the same model. Out:
diffusion_model.<module>.lora_A.weight / lora_B.weight / alpha (bf16) - ComfyUI's LoRA loader maps diffusion_model.<module> to
the model's own keys.

  python anyflow_convert.py IN.pt OUT.safetensors [--base H3_MODEL.safetensors] [--weight ema|model]
--base reads only the model file's header and says how many LoRA targets it has (and strips a model.diffusion_model. prefix
it finds there). Prints one JSON line: {"ok", "pairs", "matched", "total", "out", "note"}. Needs torch + safetensors (ComfyUI's
Python has both).
"""
import json
import os
import struct
import sys

PREFIXES = ("base_model.model.", "module.", "transformer.", "model.diffusion_model.", "diffusion_model.")


def clean_key(k):
    """'base_model.model.transformer_blocks.0.attn.to_q.lora_A.real.weight' -> ('transformer_blocks.0.attn.to_q', 'lora_A')"""
    for p in PREFIXES:
        if k.startswith(p):
            k = k[len(p):]
            break
    for part in ("lora_A", "lora_B"):
        for tail in (f".{part}.real.weight", f".{part}.default.weight", f".{part}.weight"):
            if k.endswith(tail):
                mod = k[: -len(tail)]
                if mod.endswith(".basis_proj"):          # an expanded head: identical bases -> the plain head
                    return mod[: -len(".basis_proj")], part + "x"
                return mod, part
    return None, None


def base_keys(path):
    """the module names a .safetensors model file holds (its header only)"""
    with open(path, "rb") as f:
        n = struct.unpack("<Q", f.read(8))[0]
        head = json.loads(f.read(n))
    out = set()
    for k in head:
        if k == "__metadata__":
            continue
        for p in ("model.diffusion_model.", "diffusion_model."):
            if k.startswith(p):
                k = k[len(p):]
                break
        for t in (".weight", ".bias", ".weight_scale", ".comfy_quant", ".input_scale"):
            if k.endswith(t):
                k = k[: -len(t)]
                break
        out.add(k)
    return out


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    opt = {argv[i][2:]: argv[i + 1] for i in range(len(argv) - 1) if argv[i].startswith("--")}
    if len(args) < 2:
        print(json.dumps({"ok": False, "error": "usage: anyflow_convert.py IN.pt OUT.safetensors [--base MODEL] [--weight ema|model]"}))
        return 2
    src, dst = args[0], args[1]
    import torch
    from safetensors.torch import save_file
    ck = torch.load(src, map_location="cpu", weights_only=True, mmap=True)
    want = opt.get("weight", "ema")
    sd = ck.get(want) if isinstance(ck, dict) and isinstance(ck.get(want), dict) else \
        next((ck[k] for k in ("ema", "model", "state_dict") if isinstance(ck, dict) and isinstance(ck.get(k), dict)), ck)
    pairs = {}
    for k, v in sd.items():
        mod, part = clean_key(k)
        if not mod or not hasattr(v, "shape"):
            continue
        if part.endswith("x"):                          # expanded: keep it only when the file has no plain head
            part = part[:-1]
            pairs.setdefault(mod, {}).setdefault("_x", set()).add(part)
            if part in pairs[mod]:
                continue
        elif part in pairs.get(mod, {}).get("_x", set()):
            pairs[mod]["_x"].discard(part)
        pairs.setdefault(mod, {})[part] = v
    out, note = {}, []
    for mod, ab in pairs.items():
        a, b = ab.get("lora_A"), ab.get("lora_B")
        if a is None or b is None:
            note.append(f"{mod}: only one half")
            continue
        if b.shape[1] != a.shape[0]:
            note.append(f"{mod}: shapes do not fit {tuple(a.shape)} {tuple(b.shape)}")
            continue
        rank = a.shape[0]
        if "lora_B" in ab.get("_x", set()):            # basis_proj's B = K identical copies of the head -> one copy
            k = int(opt.get("bases", 128))
            if b.shape[0] % k == 0:
                b = b[: b.shape[0] // k]
        out[f"diffusion_model.{mod}.lora_A.weight"] = a.to(torch.bfloat16).contiguous()
        out[f"diffusion_model.{mod}.lora_B.weight"] = b.to(torch.bfloat16).contiguous()
        out[f"diffusion_model.{mod}.alpha"] = torch.tensor(float(rank))     # alpha 256 / rank 256 = 1 (AnyFlow's own scale)
    matched, total = None, len([k for k in out if k.endswith(".lora_A.weight")])
    if opt.get("base") and os.path.exists(opt["base"]):
        names = base_keys(opt["base"])
        matched = sum(1 for k in out if k.endswith(".lora_A.weight") and k[len("diffusion_model."):-len(".lora_A.weight")] in names)
    os.makedirs(os.path.dirname(os.path.abspath(dst)) or ".", exist_ok=True)
    save_file(out, dst, metadata={"source": os.path.basename(src), "converted_by": "bitGen anyflow_convert.py", "format": "comfyui-lora"})
    print(json.dumps({"ok": total > 0, "pairs": total, "matched": matched, "total": total, "out": dst, "note": "; ".join(note[:6])}))
    return 0 if total > 0 else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
