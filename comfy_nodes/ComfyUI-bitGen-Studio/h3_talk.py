"""bitGen Studio - a talking character with a MiniMax H3 model that works PIECE BY PIECE (SenseNova-Realita).

ComfyUI has every part of MiniMax H3's network, but it makes a clip in one go. Realita (a fine-tune of H3) was trained to go
through it in pieces of 17 frames (0.71 s): each piece is made in 4 steps and looks back at what came before - the
description, the picture, the voice, the FIRST piece, the piece just before it and the sound of the last 6. That is how it
keeps a face for minutes, and why its file gives nothing usable in an ordinary H3 graph.

This node runs it that way on ComfyUI's own H3 model (so its loading, memory handling, int8 and LoRAs all apply): it hands
back the model, the sampler and the steps for Sampler Custom (Advanced). What was already read or made is remembered per
layer (keys and values) and never computed again; it lives on the graphics card as far as there is room, the rest in RAM.

Written for bitGen from the description of the method in OpenSenseNova/SenseNova-Realita (Apache-2.0): which pieces are
looked at, where they sit on the time axis, the steps and the shifts. No code of it is in here.
"""
import inspect
import json
import logging
import math

import torch

import comfy.model_management as mm
import comfy.patcher_extension
import comfy.samplers
import comfy.utils

CATEGORY = "bitGen Studio/MiniMax H3"
WHO = "Talk Piece by Piece"
TAG = "bitgen_h3_talk"
PIECE = 5                      # latents a piece (17 frames)
SPANS = (1, 4, 4, 4, 4)        # frames in each latent of a piece
UNIT = 5 / 3                   # time units a frame (40 sound latents a second, 24 frames)
LOOK_BACK = 1                  # whole pieces just before
LOOK_BACK_SOUND = 6            # pieces whose sound is still heard
SLOT_MAX = 7                   # a piece never sits further than this from the anchor piece
WORDS_AT, MEDIA_AT = 20480.0, 30000.0
SHIFT_PICTURE, SHIFT_SOUND = 5.0, 3.0
PICTURE_T, SOUND_T = 0.999, 1.0


# ---- the plan (plain numbers, no model) ------------------------------------------------------------------------------
def times(n):
    """the time of each of n latents, in units"""
    out, t = [], 0.0
    for k in range(n):
        out.append(t)
        t += SPANS[k % PIECE] * UNIT
    return out


def pieces(latents, sounds):
    """[(first latent, last + 1, first sound latent, last + 1)]"""
    t, out, a = times(latents), [], 0
    for v0 in range(0, latents, PIECE):
        v1 = min(v0 + PIECE, latents)
        a1 = sounds if v1 == latents else min(sounds, math.ceil(t[v1] - 1e-6))
        out.append((v0, v1, a, a1))
        a = a1
    return out


def starts_of(lines, count):
    """the piece each line starts with, from its first frame; every line gets at least one piece"""
    out = []
    for i, x in enumerate(lines):
        at = 0 if i == 0 else max(out[-1] + 1, round(float(x.get("frame", 0)) / 17))
        if at >= count:
            break
        out.append(at)
    return out


class Plan:
    def __init__(self, latents, sounds, starts):
        self.pieces = pieces(latents, sounds)
        self.t = times(latents)
        self.starts = list(starts)

    def line(self, piece):
        return max(i for i, s in enumerate(self.starts) if s <= piece)

    def anchor(self, line):
        """the piece a line holds on to: the first one, or the last before the words changed"""
        return 0 if line == 0 else self.starts[line] - 1

    def looks_at(self, piece):
        """-> ([whole pieces], [pieces whose sound only])"""
        line = self.line(piece)
        whole = {self.anchor(line)} if self.anchor(line) < piece else set()
        if piece == self.starts[line]:
            return sorted(whole), []
        whole |= set(range(max(0, piece - LOOK_BACK), piece))
        return sorted(whole), [p for p in range(max(0, piece - LOOK_BACK_SOUND), piece) if p not in whole]

    def keep_after(self, piece):
        """what the pieces after this one still need: ({whole}, {sound only})"""
        nxt = piece + 1
        if nxt >= len(self.pieces):
            return set(), set()
        line = self.line(nxt)
        whole = {self.anchor(line)} | set(range(max(0, nxt - LOOK_BACK), nxt))
        if line + 1 < len(self.starts):
            whole.add(self.anchor(line + 1))
        whole = {p for p in whole if p <= piece}
        return whole, {p for p in range(max(0, nxt - LOOK_BACK_SOUND), nxt) if p not in whole}

    def shift(self, piece, now):
        """how far a piece is moved on the time axis while `now` is being made: the line's anchor is its zero, and a long
        line rolls - the anchor stays, the rest slides so that `now` is never further off than the model was trained for"""
        at = lambda p: self.t[self.pieces[p][0]]
        a = self.anchor(self.line(now))
        if piece == a or now - a <= SLOT_MAX:
            return -at(a)
        return SLOT_MAX * 17 * UNIT - at(now)


# ---- where the rows sit ----------------------------------------------------------------------------------------------
def words_grid(n, at=0.0):
    g = torch.zeros(n, 3, dtype=torch.float64)
    g[:, 0] = at + torch.arange(n, dtype=torch.float64)
    return g


def picture_grid(ts, frame):
    g = torch.empty(len(ts), frame.shape[0], 3, dtype=torch.float64)
    g[:, :, 0] = torch.tensor(ts, dtype=torch.float64)[:, None]
    g[:, :, 1:] = frame[None]
    return g.reshape(-1, 3)


def sound_grid(a0, a1, at, edge):
    n = a1 - a0
    g = torch.zeros(2 * n, 3, dtype=torch.float64)
    g[:, 0] = (at + torch.arange(a0, a1, dtype=torch.float64)).repeat(2)
    g[:n, 2], g[n:, 2] = edge
    return g


class Rows:
    """what ComfyUI's block loop asks of a layout"""

    def __init__(self, position_ids, segments):
        self.position_ids, self.segments = position_ids, segments
        self.seq_len = position_ids.shape[0]
        self.signature = (0, 0, 0, 0, 0)


# ---- the memory ------------------------------------------------------------------------------------------------------
def outside_graph():
    """ComfyUI's compiler reuses what is allocated while the model runs - what is remembered must be allocated outside of it"""
    import contextlib
    try:
        import comfy.model_prefetch as p
        return p.pause_malloc_graph()
    except (ImportError, AttributeError):
        return contextlib.nullcontext()


class Memory:
    def __init__(self, layers, on_card):
        self.layers = [dict() for _ in range(layers)]
        self.on_card = on_card                          # so many layers stay on the graphics card
        self.free = {}                                  # RAM buffers to use again (a pinned one is slow to get)
        self.pin = None

    def _ram(self, like):
        pool = self.free.get((tuple(like.shape), like.dtype))
        if pool:
            return pool.pop()
        b = torch.empty(like.shape, dtype=like.dtype)
        if self.pin is not False and like.device.type == "cuda":
            try:
                b = b.pin_memory()
                self.pin = True
            except RuntimeError:
                self.pin = False
        return b

    def put(self, layer, key, k, v):
        with outside_graph():
            self.drop(layer, key)
            if layer < self.on_card or k.device.type == "cpu":
                self.layers[layer][key] = (k.detach().clone(), v.detach().clone())
            else:
                kv = (self._ram(k), self._ram(v))
                for b, x in zip(kv, (k, v)):
                    b.copy_(x)
                self.layers[layer][key] = kv

    def get(self, layer, keys, device):
        return [tuple(x.to(device, non_blocking=True) for x in self.layers[layer][key]) for key in keys]

    def drop(self, layer, key):
        old = self.layers[layer].pop(key, None)
        if old is not None and old[0].device.type == "cpu" and self.pin:
            for b in old:
                self.free.setdefault((tuple(b.shape), b.dtype), []).append(b)

    def sound_only(self, piece, rows):
        """keep only the sound of a whole piece"""
        for i, layer in enumerate(self.layers):
            k, v = layer[("piece", piece)]
            if ("sound", piece) not in layer:
                self.put(i, ("sound", piece), k[rows], v[rows]) if k.device.type != "cpu" else layer.__setitem__(
                    ("sound", piece), (k[rows].clone(), v[rows].clone()))
            self.drop(i, ("piece", piece))

    def clear(self):
        self.layers, self.free = [], {}


def turn(x, table):
    """H3's rotary position on the first part of each head, in place. x [rows, heads, size]; table as ComfyUI makes it"""
    half = table.shape[3]
    c, s = table[0, :, :, :, 0, 0], table[0, :, :, :, 1, 0]
    a, b = x[..., :half].clone(), x[..., half:2 * half]
    x[..., :half] = a * c - b * s
    x[..., half:2 * half] = b * c + a * s
    return x


def attention_call(attn, q, k, v, heads, options):
    from comfy.ldm.modules import attention as A
    pack = getattr(A, "AttentionTensorContainer", lambda t: t)
    q, k, v = (pack(t.transpose(0, 1).unsqueeze(0)) for t in (q, k, v))
    more = {"preferred_attention": attn.comfy_attention} if hasattr(attn, "comfy_attention") else {}
    return A.optimized_attention(q, k, v, heads, mask=None, skip_reshape=True, transformer_options=options, **more).squeeze(0)


class Looking:
    """one layer's attention: the rows of now ask, everything they may look at answers"""

    def __init__(self, attn, run, layer):
        self.attn, self.run, self.layer = attn, run, layer

    def __call__(self, x, rope_freqs=None, transformer_options={}):
        a, run = self.attn, self.run
        n = x.shape[0]
        q, k, v = (t.reshape(n, a.heads, a.head_dim) for t in a.qkv_proj(x).split(a.heads * a.head_dim, dim=-1))
        q, k = a.q_norm(q), a.k_norm(k)
        if run.save:
            run.memory.put(self.layer, run.save, k, v)
        seen = run.memory.get(self.layer, run.see, x.device)
        k = torch.cat([p[0] for p in seen] + [k])
        v = torch.cat([p[1] for p in seen] + [v])
        del seen
        turn(k, run.table)
        q = turn(q.clone(), rope_freqs)
        return a.out_proj(attention_call(a, q, k, v, a.heads, transformer_options))


# ---- one run ---------------------------------------------------------------------------------------------------------
class Run:
    def __init__(self, words, given, card):
        self.words, self.given, self.card = words, given, card     # words = [{"cond", "tags"}] a line, given = the recording's latents
        self.plan = self.memory = None
        self.job = None

    def begin(self, model, latent_shapes, starts, budget):
        t, h, w = latent_shapes[0][2:]
        self.plan = Plan(t, latent_shapes[1][-1], starts)
        rows = (h // 2) * (w // 2)
        m = model.diffusion_model
        a = m.blocks[0].attn
        one = 2 * a.heads * a.head_dim * 2                          # bytes a row and layer (keys + values, 16 bit)
        whole = rows * PIECE + 58
        most = 3 * whole + LOOK_BACK_SOUND * 58 + 2 * rows + 1200
        per_layer = most * one
        layers = len(m.blocks)
        fit = {"graphics card": layers, "RAM": 0}.get(self.card)
        if fit is None:
            fit = max(0, min(layers, int(budget // per_layer)))
        self.memory = Memory(layers, fit)
        logging.info("[bitGen] talk: %d pieces of 17 frames, %d line(s); what it remembers: up to %.1f GB, %d of %d layers on the graphics card, the rest in RAM",
                     len(self.plan.pieces), len(starts), per_layer * layers / 1e9, fit, layers)

    # -- called by ComfyUI in place of the model's own forward
    def forward(self, executor, x, timestep, context, transformer_options={}, minimax_payload=None, **kw):
        from comfy.ldm.minimax import model as H3
        m = executor.class_obj
        if self.job is None:
            return executor(x, timestep, context, transformer_options, minimax_payload=minimax_payload, **kw)
        if 1 in (transformer_options.get("cond_or_uncond") or []):
            raise ValueError(f"{WHO}: this model has its guidance built in - use CFG 1 (Basic Guider).")
        kind, piece, line, sigma, clean = self.job
        p, device, dtype, plan = minimax_payload or {}, x[0].device, context.dtype, self.plan
        frame, edge_axis = H3._frame_grid(*x[0].shape[-2:])
        edge = (float(edge_axis[0]), float(edge_axis[-1]))
        n_words = context.shape[1]
        if kind == "about":
            pos, h = words_grid(n_words), context[0]
            segs = self.tagged(p.get("text_token_tags"), n_words)
        elif kind == "line":
            c = self.words[line]["cond"].to(device=device, dtype=dtype)
            h = m.token_refiner(m.condition_proj(c), transformer_options=transformer_options)
            pos = words_grid(h.shape[0], WORDS_AT)
            segs = self.tagged(None, h.shape[0])
        elif kind == "given":
            pos, at, n = [], float(n_words), 0
            for r in p.get("refs") or []:
                if r["kind"] == "image":
                    pos.append(picture_grid([at], H3._frame_grid(r["latent_h"], r["latent_w"])[0]))
                    at += 1
            n = sum(len(g) for g in pos)
            for r in p.get("refs") or []:
                if r["kind"] == "audio" and r["ref_audio_t"]:
                    pos.append(sound_grid(0, r["ref_audio_t"], at, edge))
                    at += r["ref_audio_t"]
            pos = torch.cat(pos)
            h = torch.empty(len(pos), m.hidden_size, dtype=dtype, device=device)
            h[:n] = m.video_patch_proj(m._cond_video_rows(p, device)).to(dtype)
            segs = [(0, n, PICTURE_T, 0)]
            if len(pos) > n:
                h[n:] = m.audio_patch_proj(m._cond_audio_rows(p, device)).to(dtype)
                segs.append((n, len(pos), SOUND_T, 2))
        else:
            v0, v1, a0, a1 = plan.pieces[piece]
            pic = H3.patchify_video(x[0][:, :, v0:v1].to(torch.float32), m.patch_size)
            snd = self.given if self.given is not None else x[1]
            snd = H3.pack_audio(snd[..., a0:a1].to(device=device, dtype=torch.float32))
            n, move = pic.shape[0], plan.shift(piece, piece)
            pos = torch.cat([picture_grid([MEDIA_AT + move + t for t in plan.t[v0:v1]], frame), sound_grid(a0, a1, MEDIA_AT + move, edge)])
            h = torch.empty(len(pos), m.hidden_size, dtype=dtype, device=device)
            h[:n] = m.video_patch_proj(pic).to(dtype)
            h[n:] = m.audio_patch_proj(snd).to(dtype)
            t_v = 1.0 if clean else 1.0 - sigma
            t_a = 1.0 if clean or self.given is not None else 1.0 - H3.time_shift_sigma(sigma, SHIFT_PICTURE, SHIFT_SOUND)
            segs = [(0, n, t_v, 0), (n, len(pos), t_a, 2)]
        # what may be looked at, and where it sits now
        self.see, seen_pos = self.sees(kind, piece, line, frame, edge)
        self.save = {"about": ("about", 0), "given": ("given", 0), "line": ("line", 0)}.get(kind) or (("piece", piece) if clean else None)
        table = H3.rope_rotation_table(m.rope_freqs(torch.cat(seen_pos + [pos]), device), dtype)
        self.table = table
        if kind != "piece":
            self.at[self.save[0]] = pos
        unique = sorted({s[2] for s in segs})
        t_emb = m._time_embedding(unique, device, dtype)
        mods = [(a, b, unique.index(t) * 3 + tag) for a, b, t, tag in segs]
        rows = Rows(pos, [(a, b, {0: "video", 1: "text", 2: "audio"}[tag]) for a, b, t, tag in segs])
        o = dict(transformer_options)
        rep = dict(o.get("patches_replace") or {})
        dit = dict(rep.get("dit") or {})
        for i, b in enumerate(m.blocks):
            dit[("double_block", i)] = self.block(Looking(b.attn, self, i), dit.get(("double_block", i)))
        rep["dit"] = dit
        o["patches_replace"], o["minimax_h3_layout"] = rep, rows
        h = m._run_blocks(h, t_emb, mods, rows, o)
        self.table = None
        out = [torch.zeros_like(x[0]), torch.zeros_like(x[1])]
        if kind != "piece" or clean:
            return out
        s = x[0].new_tensor(sigma, dtype=torch.float32)
        grids = (H3.pdd_grid(m.final_layer.pdd_steps, SHIFT_PICTURE), H3.pdd_grid(m.final_layer.pdd_steps, SHIFT_SOUND))
        v, a = m.final_layer(h, t_emb, (0, n, unique.index(t_v)), (n, len(pos), unique.index(t_a)), s, transformer_options.get("sample_sigmas"), grids)
        hh, ww = x[0].shape[-2:]
        out[0][:, :, v0:v1] = -H3.unpatchify_video(v, v1 - v0, hh // 2, ww // 2, m.latents_dim, m.patch_size).to(out[0].dtype)
        out[1][..., a0:a1] = -H3.unpack_audio(a).to(out[1].dtype)
        return out

    @staticmethod
    def tagged(tags, n):
        """the words, one part a run of the same kind (the picture's own words count as picture)"""
        if tags is None:
            return [(0, n, 1.0, 1)]
        t = [int(v) for v in tags.reshape(-1).tolist()]
        cuts = [0] + [i for i in range(1, n) if t[i] != t[i - 1]] + [n]
        return [(a, b, 1.0, t[a]) for a, b in zip(cuts, cuts[1:])]

    @staticmethod
    def block(looking, before):
        def f(args, extra):
            args = dict(args, attention=looking)
            return before(args, extra) if before is not None else extra["original_block"](args)
        return f

    def sees(self, kind, piece, line, frame, edge):
        if kind == "about":
            return [], []
        if kind == "given":
            return [("about", 0)], [self.at["about"]]
        base = [("about", 0), ("given", 0)]
        if kind == "line":
            return base, [self.at[k[0]] for k in base]
        plan = self.plan
        clean = self.job[4]
        keys = base + ([] if clean else [("line", 0)])
        pos = [self.at[k[0]] for k in keys]
        whole, sound = plan.looks_at(piece)
        for p in sorted(whole + sound):
            v0, v1, a0, a1 = plan.pieces[p]
            at = MEDIA_AT + plan.shift(p, piece)
            snd = sound_grid(a0, a1, at, edge)
            if p in whole:
                keys.append(("piece", p))
                pos.append(torch.cat([picture_grid([at + t for t in plan.t[v0:v1]], frame), snd]))
            else:
                keys.append(("sound", p))
                pos.append(snd)
        return keys, pos

    def tidy(self, piece, rows_a_frame):
        whole, sound = self.plan.keep_after(piece)
        for p in [k[1] for k in list(self.memory.layers[0]) if k[0] == "piece"]:
            if p in whole:
                continue
            v0, v1, a0, a1 = self.plan.pieces[p]
            if p in sound:
                self.memory.sound_only(p, slice((v1 - v0) * rows_a_frame, None))
            else:
                for i in range(len(self.memory.layers)):
                    self.memory.drop(i, ("piece", p))
        for p in [k[1] for k in list(self.memory.layers[0]) if k[0] == "sound"]:
            if p not in sound:
                for i in range(len(self.memory.layers)):
                    self.memory.drop(i, ("sound", p))


def sample_talk(model, x, sigmas, extra_args=None, callback=None, disable=None, run=None, starts=(0,), budget=0):
    """every piece in its few steps, then once more finished, for the ones after it to look at"""
    extra_args = dict(extra_args or {})
    inner = model.inner_model.inner_model
    shapes = inner.latent_shapes
    if not shapes or len(shapes) < 2:
        raise ValueError(f"{WHO}: connect the latent of the MiniMax H3 Reference to Video node.")
    run.at = {}
    run.begin(inner, shapes, starts, budget)
    options = extra_args["model_options"] = comfy.model_patcher.create_model_options_clone(extra_args["model_options"])
    to = options.setdefault("transformer_options", {})
    comfy.patcher_extension.add_wrapper_with_key(comfy.patcher_extension.WrappersMP.DIFFUSION_MODEL, TAG, run.forward, to)
    ones = x.new_ones([x.shape[0]])
    scale = inner.audio_scale() if hasattr(inner, "audio_scale") else 1.0
    pic, snd = (t.clone() for t in comfy.utils.unpack_latents(x, shapes))
    if run.given is not None:
        snd = run.given.to(snd) * scale
    rows = (shapes[0][-2] // 2) * (shapes[0][-1] // 2)
    dice = torch.Generator().manual_seed(int(extra_args.get("seed") or 0) + 1)
    fresh = lambda t: torch.randn(t.shape, generator=dice, dtype=torch.float32).to(t)
    steps, plan, line = len(sigmas) - 1, run.plan, None
    bar, done = comfy.utils.ProgressBar(steps * len(plan.pieces)), 0

    def ask(kind, piece=0, line=0, sigma=1.0, clean=False):
        mm.throw_exception_if_processing_interrupted()
        run.job = (kind, piece, line, float(sigma), clean)
        s = 0.0 if clean else sigma
        out = model(comfy.utils.pack_latents([pic, snd])[0], s * ones, **extra_args)
        return comfy.utils.unpack_latents(out, shapes)

    try:
        ask("about")
        ask("given")
        for c, (v0, v1, a0, a1) in enumerate(plan.pieces):
            if plan.line(c) != line:
                line = plan.line(c)
                ask("line", line=line)
            for i in range(steps):
                p, s = ask("piece", c, line, sigmas[i])
                nxt = float(sigmas[i + 1])
                for whole, made, at in ((pic, p, (slice(None), slice(None), slice(v0, v1))), (snd, s, (..., slice(a0, a1)))):
                    if whole is snd and run.given is not None:
                        continue
                    m = made[at]
                    whole[at] = m if nxt == 0 else (1 - nxt) * m + nxt * fresh(m)
                done += 1
                bar.update_absolute(done)
            if c + 1 < len(plan.pieces):
                ask("piece", c, line, clean=True)
                run.tidy(c, rows)
        return comfy.utils.pack_latents([pic, snd])[0]
    finally:
        run.job = None
        run.memory.clear()


def recording_latents(vae, audio, count, sizes):
    """the recording as sound latents, heard the way the model hears it: each piece knows only what was said up to its end
    (at most the 15 s before it)"""
    wave, rate = audio["waveform"][:1].float(), int(audio["sample_rate"])
    want = int(getattr(vae, "audio_sample_rate", 32000))
    if rate != want:
        from .h3_carry import resample
        wave = resample(wave, rate, want)
    wave = wave.repeat(1, 2, 1) if wave.shape[1] == 1 else wave[:, :2]
    hop = want // 40
    need = count * hop
    wave = torch.nn.functional.pad(wave[..., :need], (0, max(0, need - wave.shape[-1])))
    out = []
    for a0, a1 in sizes:
        w0 = max(0, a1 - 600)
        z = vae.encode(wave[..., w0 * hop:a1 * hop].movedim(1, -1))
        out.append(z[..., a0 - w0:a1 - w0].cpu())
    z = torch.cat(out, -1)
    if z.shape[-1] != count:
        raise ValueError(f"{WHO}: the sound VAE gave {z.shape[-1]} latents, {count} were expected - is it MiniMax H3's?")
    return z


def read_lines(text):
    """[{"frame", "text"}] - one line, or a list as JSON"""
    t = str(text or "").strip()
    if t.startswith("["):
        try:
            v = [{"frame": int(x.get("frame", 0)), "text": str(x.get("text") or "").strip()} for x in json.loads(t)]
            v = [x for x in v if x["text"]]
            if v:
                return v
        except (ValueError, AttributeError, TypeError):
            pass
    if not t:
        raise ValueError(f"{WHO}: write what the person does or says.")
    return [{"frame": 0, "text": t}]


class TalkPieceByPiece:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "model": ("MODEL", {"tooltip": "SenseNova-Realita (Settings ▸ Add-ons in bitGen)."}),
                "clip": ("CLIP", {"tooltip": "MiniMax H3's text encoder."}),
                "latent": ("LATENT", {"tooltip": "From MiniMax H3 Reference to Video, which gets the description, the picture and the voice."}),
                "lines": ("STRING", {"multiline": True, "default": "", "tooltip": "What happens and what is said. One text for the whole clip, or a list: "
                                     '[{"frame": 0, "text": "She smiles."}, {"frame": 85, "text": "She waves."}] - a line can change every 17 frames.'}),
                "steps": ("INT", {"default": 4, "min": 1, "max": 50, "tooltip": "Steps a piece. The model is made for 4."}),
                "memory": (["auto", "graphics card", "RAM"], {"default": "auto", "tooltip": "Where it remembers the pieces before. auto = on the graphics card as far as there is room beside the model."}),
            },
            "optional": {
                "recording": ("AUDIO", {"tooltip": "A recording the lips follow, word for word. Leave it out and the model speaks the words itself."}),
                "audio_vae": ("VAE", {"tooltip": "The MiniMax H3 audio VAE (only for a recording)."}),
            },
        }

    RETURN_TYPES = ("MODEL", "SAMPLER", "SIGMAS")
    FUNCTION = "make"
    CATEGORY = CATEGORY
    DESCRIPTION = ("A talking character with SenseNova-Realita: makes the clip in pieces of 17 frames that look back at the ones before. "
                   "Connect all three outputs to Basic Guider (CFG 1) and Sampler Custom Advanced.")

    def make(self, model, clip, latent, lines, steps, memory, recording=None, audio_vae=None):
        from .h3_carry import streams
        t = streams(latent, WHO)
        try:
            from comfy.ldm.minimax import model as H3
            from comfy_extras.nodes_minimax_h3 import MiniMaxH3SigmaShift
            new_enough = "attention" in inspect.signature(H3.DiTBlock.forward).parameters and hasattr(H3, "rope_rotation_table")
        except ImportError:
            new_enough = False
        if not new_enough:
            raise RuntimeError(f"{WHO}: this ComfyUI is too old for it - update ComfyUI (0.49 or newer).")
        if not isinstance(model.model.diffusion_model, H3.MiniMaxH3Model):
            raise ValueError(f"{WHO}: this is not a MiniMax H3 model.")
        latents, sounds = t[0].shape[2], t[1].shape[-1]
        cut = pieces(latents, sounds)
        said = read_lines(lines)
        starts = starts_of(said, len(cut))
        words = [{"cond": clip.encode_from_tokens_scheduled(clip.tokenize(x["text"]))[0][0]} for x in said[:len(starts)]]
        for w in words:
            w["cond"] = w["cond"][0]
        given = None
        if recording is not None:
            if audio_vae is None:
                raise ValueError(f"{WHO}: connect the MiniMax H3 audio VAE to use a recording.")
            given = recording_latents(audio_vae, recording, sounds, [(a0, a1) for _, _, a0, a1 in cut])
        m = MiniMaxH3SigmaShift.execute(model, SHIFT_PICTURE, SHIFT_SOUND)[0]
        # ComfyUI makes room for the whole clip at once - only one piece is ever worked on
        share = min(1.0, 4 * PIECE / max(1, latents))
        prep = lambda go, mp, shape, *a, **kw: go(mp, [*shape[:-1], max(1, int(shape[-1] * share))], *a, **kw)
        comfy.patcher_extension.add_wrapper_with_key(comfy.patcher_extension.WrappersMP.PREPARE_SAMPLING, TAG, prep, m.model_options, is_model_options=True)
        card = mm.get_torch_device()
        budget = 0 if card.type == "cpu" else mm.get_total_memory(card) - model.model_size() - 6 * 1024 ** 3
        base = [1 - i / steps for i in range(steps + 1)]
        sigmas = torch.tensor([SHIFT_PICTURE * b / (1 + (SHIFT_PICTURE - 1) * b) for b in base], dtype=torch.float32)
        sampler = comfy.samplers.KSAMPLER(sample_talk, {"run": Run(words, given, memory), "starts": starts, "budget": budget})
        return (m, sampler, sigmas)


NODE_CLASS_MAPPINGS = {"BitGenH3Talk": TalkPieceByPiece}
NODE_DISPLAY_NAME_MAPPINGS = {"BitGenH3Talk": "Talk Piece by Piece (bitGen, MiniMax H3)"}
