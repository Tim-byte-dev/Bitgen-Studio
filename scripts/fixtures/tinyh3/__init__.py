"""Test only (scripts/test-carryon541-live.py): stand-ins for MiniMax H3's text encoder and its two VAEs, on H3's own grid (1 + 4 + 4 + 4 + 4 frames,
40 sound latents a second). The denoiser beside them is ComfyUI's REAL MiniMax H3 class, tiny, with random weights."""
import json
import os
import zlib

import torch

GRID = (1, 4, 4, 4, 4)
LOG = os.environ.get("TINYH3_LOG", "")


class Pictures:
    """a latent = the mean colour of its 16x16 block over its 1 or 4 frames"""

    def encode(self, p):
        x = p.movedim(-1, 0)[None]
        out, f = [], 0
        while f < x.shape[2]:
            g = GRID[len(out) % 5]
            out.append(x[:, :, f:f + g].mean(2))
            f += g
        z = torch.nn.functional.avg_pool3d(torch.stack(out, 2), (1, 16, 16))
        return torch.atanh((z.repeat(1, 8, 1, 1, 1) * 2 - 1).clamp(-.98, .98)) * 4

    def decode(self, z):
        lim = LOG and LOG + ".oom"
        if lim and os.path.exists(lim) and z.shape[2] // 5 * 17 > int(open(lim).read()):
            raise torch.OutOfMemoryError("CUDA out of memory. Tried to allocate 9.00 GiB")
        z = (torch.tanh(z[:, :3].cpu() / 4) + 1) / 2
        x = torch.stack([z[:, :, k] for k in range(z.shape[2]) for _ in range(GRID[k % 5])], 2)
        return x.repeat_interleave(16, -1).repeat_interleave(16, -2)[0].movedim(0, -1).clamp(0, 1)


class Sound:
    audio_sample_rate = 32000

    def encode(self, w):
        w = w.movedim(-1, 1)
        w = w.repeat(1, 2, 1) if w.shape[1] == 1 else w
        t = w.shape[-1] // 800
        return torch.atanh((w[..., :t * 800].reshape(1, 2, t, 800).mean(-1) * 2).clamp(-.98, .98))[:, None].repeat(1, 32, 1, 1) * 8

    def decode(self, z):
        return (torch.tanh(z[:, 0].cpu() / 8) * .5).repeat_interleave(800, -1).movedim(1, -1)


class Words:
    def tokenize(self, prompt, images=None, minimax_ref_items=None):
        return {"prompt": prompt, "pictures": len(images or []), "refs": len(minimax_ref_items or [])}

    def encode_from_tokens_scheduled(self, t):
        if LOG:
            with open(LOG, "a", encoding="utf-8") as f:
                f.write(json.dumps(t) + "\n")
        return [[torch.randn(1, 12, 64, generator=torch.Generator().manual_seed(zlib.crc32(t["prompt"].encode()))), {}]]


def node(kind, make):
    class T:
        @classmethod
        def INPUT_TYPES(cls):
            return {"required": {"name": ("STRING", {"default": ""})}}
        RETURN_TYPES = (kind,)
        FUNCTION = "go"
        CATEGORY = "test"

        def go(self, name):
            return (make(),)
    return T


NODE_CLASS_MAPPINGS = {"TinyWords": node("CLIP", Words), "TinyPictures": node("VAE", Pictures), "TinySound": node("VAE", Sound)}
