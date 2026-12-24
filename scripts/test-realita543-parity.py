#!/usr/bin/env python3
"""bitGen Studio 3.543.0 - does bitGen's node (comfy_nodes/ComfyUI-bitGen-Studio/h3_talk.py) give what the MAKERS' OWN CODE gives? The same tiny
MiniMax H3 with random weights, the same noise, once through OpenSenseNova/SenseNova-Realita's pipeline, once through ComfyUI with the node.
By hand, on the processor (nothing of their code is in bitGen):
  git clone https://github.com/OpenSenseNova/SenseNova-Realita; pip install --no-deps --target <D> git+https://github.com/huggingface/diffusers
  COMFY_DIR=<ComfyUI> REALITA_DIR=<the clone> DIFFUSERS_DIR=<D> <ComfyUI's python> scripts/test-realita543-parity.py"""
import sys, types, os, math, tempfile
COMFY, THEIRS, DIFF = (os.environ.get(k, "") for k in ("COMFY_DIR", "REALITA_DIR", "DIFFUSERS_DIR"))
if not all(os.path.isdir(x) for x in (COMFY, THEIRS, DIFF)):
    print("SKIP: set COMFY_DIR, REALITA_DIR and DIFFUSERS_DIR")
    sys.exit(0)
TINY = os.path.join(tempfile.mkdtemp(prefix="bgpar-"), "tiny.safetensors")
sys.argv = ["x", "--cpu"]
sys.path.insert(0, COMFY)
import comfy.options; comfy.options.enable_args_parsing()
import torch, torch.nn.functional as F
import comfy.ops, comfy.utils, comfy.sd, comfy.nested_tensor, comfy.samplers
from comfy.ldm.minimax.model import MiniMaxH3Model
torch.set_grad_enabled(False)
torch.manual_seed(1)
CFG = dict(hidden_size=64, num_layers=3, token_refiner_num_layers=2, num_attention_heads=2, attention_head_dim=32, ffn_hidden_size=64, text_dim=80, timestep_input_dim=32, time_embed_hidden_size=48, time_embed_dim=40, rope_inv_freq_len=4)
m = MiniMaxH3Model(**CFG, operations=comfy.ops.disable_weight_init, dtype=torch.float32)
sd = {k: (torch.randn(v.shape) * 0.15 if v.ndim > 1 else torch.ones(v.shape)) for k, v in m.state_dict().items()}
for k in sd:
    if k.endswith("bias"): sd[k] = torch.randn(sd[k].shape) * .1
sd["rope.inv_freq"] = 1 / (10000 ** (torch.arange(4) / 4))
comfy.utils.save_torch_file(sd, TINY)

# ---- the official side
fa = types.ModuleType("flash_attn_interface")
fa.flash_attn_func = lambda q, k, v: F.scaled_dot_product_attention(*(x.float().transpose(1, 2) for x in (q, k, v))).transpose(1, 2)
import importlib.machinery
fa.__spec__ = importlib.machinery.ModuleSpec("flash_attn_interface", None)
sys.modules["flash_attn_interface"] = fa
for name, body in {"omegaconf": {"OmegaConf": object}}.items():
    try: __import__(name)
    except ImportError:
        mod = types.ModuleType(name); mod.__dict__.update(body); sys.modules[name] = mod
sys.path.insert(0, DIFF); sys.path.insert(0, THEIRS)
stub = types.ModuleType("sensenova_realita.models.text_encoder"); stub.PromptEncoder = object; sys.modules[stub.__name__] = stub
stub2 = types.ModuleType("sensenova_realita.data")
from enum import Enum
class H3Task(str, Enum): ref2va="Ref2VA"; refa2v="RefA2V"; refa2va="RefA2VA"
stub2.H3Task = H3Task; sys.modules[stub2.__name__] = stub2
from sensenova_realita.models.transformer import CausalTransformer
import sensenova_realita.models.transformer as OT
from sensenova_realita import pipeline as OP
from sensenova_realita.config import AttentionConfig
from sensenova_realita.scheduler import H3State, RenoiseScheduler
from sensenova_realita.packing import patchify_video_latents, ImageReferenceGeometry
off = CausalTransformer(num_attention_heads=2, attention_head_dim=32, hidden_size=64, num_layers=3, num_refiner_layers=2, ffn_dim=64, text_dim=80, freq_dim=32, time_embed_hidden_dim=48, time_embed_dim=40, rope_freq_dim=4).eval()
# their attention rounds to 16 bits for flash attention: stay at 32 here, so the numbers can be compared
OT.torch = types.SimpleNamespace(**{k: getattr(torch, k) for k in ("cat", "Tensor", "nn", "device", "no_grad", "long", "float16", "float64")}, float32=torch.float32, bfloat16=torch.float32)
new = {}
MAP = {"video_patch_proj": "proj_in", "audio_patch_proj": "audio_proj_in", "condition_proj": "context_embedder", "time_embedder.proj_in": "time_embedder.linear_1", "time_embedder.proj_out": "time_embedder.linear_2",
       "token_refiner.final_norm": "token_refiner.final_norm", "final_layer.norm": "norm_out.norm", "final_layer.adaln_proj.linear": "norm_out.linear", "final_layer.video_out": "proj_out", "final_layer.audio_out": "audio_proj_out"}
for k, v in sd.items():
    if k == "rope.inv_freq": continue
    stem, leaf = k.rsplit(".", 1)
    if stem in MAP: new[MAP[stem] + "." + leaf] = v; continue
    stem = stem.replace("token_refiner.blocks.", "token_refiner.refiner_blocks.")
    if stem.startswith("blocks."): stem = "transformer_" + stem
    if stem.endswith("attn.qkv_proj"):
        for n, part in zip("qkv", v.chunk(3)): new[stem[:-8] + "to_" + n + "." + leaf] = part
        continue
    for a, b in (("attn.q_norm", "attn.norm_q"), ("attn.k_norm", "attn.norm_k"), ("attn.out_proj", "attn.to_out.0"), ("mlp.fc1", "ff.net.0.proj"), ("mlp.fc2", "ff.net.2")):
        stem = stem.replace(a, b)
    if stem.endswith("ff.net.0.proj"): v = torch.cat(v.chunk(2)[::-1])
    new[stem + "." + leaf] = v
print("weights:", off.load_state_dict(new, strict=False))

randn = torch.randn
def official(T, h, w, A, seg_starts, gtags, text, motions, ref, voice, given, X):
    pipe = object.__new__(OP.SenseNovaRealitaPipeline)
    pipe.device, pipe.transformer = torch.device("cpu"), off
    pipe.config = types.SimpleNamespace(attention=AttentionConfig(), num_inference_steps=4)
    got = {"v": [], "a": []}
    class VD:
        def push(s, r): got["v"].append(r); return []
        def finish(s): return torch.zeros(1, 3, 1, 1, 1)
    class AD:
        def push(s, r): got["a"].append(r); return []
        def finish(s): return 0, torch.zeros(1, 2, 1)
    pipe.vae = types.SimpleNamespace(create_video_decoder=lambda g, n: VD(), create_audio_decoder=lambda n: AD(), audio_vae=None)
    rows = patchify_video_latents(ref)[None]
    task = H3Task.refa2v if given is not None else H3Task.refa2va if voice is not None else H3Task.ref2va
    pack = lambda z: z[0].permute(1, 2, 0).reshape(1, -1, 32)
    class Enc:
        def __init__(s, *a): s.at = 0
        def encode_until(s, end): z = given[..., s.at:end]; s.at = end; return pack(z)
    OP.CausalAudioEncoder = Enc
    prep = OP.PreparedInput(prompt_embeds=torch.cat([text] + motions, 1), tag_blocks=(gtags, *[torch.ones(x.shape[1], dtype=torch.long) for x in motions]),
        geometry=torch.tensor([T, h, w, A]), references=[ImageReferenceGeometry(ref.shape[-2], ref.shape[-1])], clean_reference_video=rows,
        reference_audio=None if voice is None else pack(voice), segment_starts=tuple(seg_starts), num_frames=(T - 2) // 5 * 17 + 5, task=task, target_audio=torch.empty(0) if given is None else torch.ones(1))
    pipe._noise_state = lambda p, g: (H3State(patchify_video_latents(X[0])[None], pack(X[1])), .999 * rows)
    OP.RUNTIME = types.SimpleNamespace(is_main=True, sequence_parallel=False)
    torch.randn = lambda *a, **k: torch.zeros(a[0] if isinstance(a[0], (tuple, list, torch.Size)) else a)
    try: pipe.generate(prep, RenoiseScheduler(5., 3.), 0)
    finally: torch.randn = randn
    v = torch.cat(got["v"], 1)[0]
    v = v.reshape(T, h // 2, w // 2, 24, 2, 2).permute(3, 0, 1, 4, 2, 5).reshape(1, 24, T, h, w)
    a = torch.cat([x.reshape(2, -1, 32) for x in got["a"]], 1).permute(2, 0, 1)[None]
    return v, a

# ---- bitGen's node
import importlib.util
pk = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "comfy_nodes", "ComfyUI-bitGen-Studio")
import nodes, asyncio
spec = importlib.util.spec_from_file_location("bgnodes", pk + "/__init__.py", submodule_search_locations=[pk]); B = importlib.util.module_from_spec(spec); sys.modules["bgnodes"] = B; spec.loader.exec_module(B)
K = B.h3_talk
class Clip:
    def tokenize(s, t): return t
    def encode_from_tokens_scheduled(s, t): return [[MOT[t], {}]]
def ours(T, h, w, A, seg_starts, gtags, text, motions, ref, voice, given, X):
    global MOT
    MOT = {f"m{i}": x for i, x in enumerate(motions)}
    model = comfy.sd.load_diffusion_model(TINY)
    refs = [{"kind": "image", "latent_h": ref.shape[-2], "latent_w": ref.shape[-1], "latent": ref}]
    if voice is not None: refs.append({"kind": "audio", "ref_audio_t": voice.shape[-1], "audio_latent": voice})
    pos = [[text, {"minimax_token_tags": gtags, "minimax_refs": refs}]]
    lat = {"samples": comfy.nested_tensor.NestedTensor((torch.zeros(1, 24, T, h, w), torch.zeros(1, 32, 2, A)))}
    import json
    lines = json.dumps([{"frame": s * 17, "text": f"m{i}"} for i, s in enumerate(seg_starts)])
    keep = K.recording_latents
    K.recording_latents = lambda *a: given
    M, sampler, sigmas = K.TalkPieceByPiece().make(model, Clip(), lat, lines, 4, "auto", recording={} if given is not None else None, audio_vae=object())
    K.recording_latents = keep
    g = comfy.samplers.CFGGuider(M); g.set_conds(pos, pos); g.inner_set_conds({"positive": pos})
    torch.randn = lambda *a, **k: torch.zeros(a[0] if isinstance(a[0], (tuple, list, torch.Size)) else a)
    try: out = g.sample(comfy.nested_tensor.NestedTensor(X), lat["samples"], sampler, sigmas, seed=5)
    finally: torch.randn = randn
    return out.unbind()

G = torch.Generator().manual_seed(9)
R = lambda *s: randn(s, generator=G)
bad = 0
for name, T, starts, voice, given in (("speaks by itself, one line", 47, [0], 0, 0), ("lines that change", 72, [0, 2, 3, 12], 0, 0), ("with a voice", 47, [0, 4], 13, 0), ("follows a recording", 62, [0, 5], 0, 1), ("shortest", 7, [0], 0, 0)):
    h, w = 4, 6
    fr = (T - 2) // 5 * 17 + 5; A = round(fr / 24 * 40)
    tags = torch.tensor([1, 1, 0, 0, 0, 0, 1, 1, 1])
    args = (T, h, w, A, starts, tags, R(1, 9, 80), [R(1, 3 + i, 80) for i in range(len(starts))], R(1, 24, 1, 6, 4), R(1, 32, 2, voice) if voice else None, R(1, 32, 2, A) if given else None, (R(1, 24, T, h, w), R(1, 32, 2, A)))
    a, b = official(*args), ours(*args)
    ev, ea = (float((x - y).abs().max() / x.abs().max()) for x, y in zip(a, b))
    ok = ev < 2e-3 and ea < 2e-3
    bad += not ok
    print(("PASS: the same as theirs - " if ok else "FAIL: different - ") + name, "picture", f"{ev:.2e}", "sound", f"{ea:.2e}", tuple(a[0].shape), "size", float(a[0].abs().max()))
print(f"\nRESULT: {5 - bad} passed, {bad} failed")
sys.exit(1 if bad else 0)
