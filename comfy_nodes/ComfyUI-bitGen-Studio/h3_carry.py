"""bitGen Studio - carry the movement of one MiniMax H3 clip into the next.

A clip that only starts on the LAST FRAME of the one before knows how things looked, not how they moved: the walk stops
and starts again at the join. Here the last second and a half of the clip before is put at the START of the new one and
HELD while the rest is made (ComfyUI's own noise mask for H3: a masked latent stays exactly as it is, and the model sees
it at every step). The held stretch is then cut off again - what is left carries straight on.

  Keep the End   after the sampler: keeps the last frames of the clip as latents, under a name
  Carry On       before the sampler: puts them (or the frames of a finished clip) at the start of the new one, held
  Trim the Start after decoding: takes the held stretch off the pictures and the sound

H3 works in groups of 17 frames made of 5 latents (1 + 4 + 4 + 4 + 4 frames) and every clip is 17n + 5 frames long, so
a stretch of 5, 22, 39, 56 or 73 frames ends a clip and starts the next one on the same grid. The sound runs at 40
latents a second beside it (5 for every 3 frames).
"""
import os
import re

import torch

import comfy.nested_tensor
import comfy.utils
import folder_paths

HOLDS = ("39", "22", "5", "56", "73")
CATEGORY = "bitGen Studio/MiniMax H3"
FPS = 24


def latents_of(frames):
    """how many video latents 17n + 5 frames are"""
    return (int(frames) - 5) // 17 * 5 + 2


def frames_of(latents):
    """how many frames a clip of that many video latents has"""
    full, rest = divmod(int(latents), 5)
    return full * 17 + (0, 1, 5, 9, 13)[rest]


def sound_of(frames):
    """how many sound latents lie wholly inside that many frames"""
    return int(frames) * 5 // 3


def streams(latent, who):
    s = latent.get("samples") if isinstance(latent, dict) else None
    t = list(s.unbind()) if getattr(s, "is_nested", False) else []
    if len(t) < 2 or t[0].ndim != 5 or t[0].shape[1] != 24:
        raise ValueError(f"{who}: this is not a MiniMax H3 latent (picture + sound). Connect it to a MiniMax H3 node.")
    return t


def masks_of(latent, t):
    """the latent's own noise mask as one full mask a stream (1 = make it, 0 = keep it)"""
    m = latent.get("noise_mask")
    given = list(m.unbind()) if getattr(m, "is_nested", False) else ([m] if m is not None else [])
    out = []
    for i, x in enumerate(t):
        if i < len(given) and given[i] is not None:
            g = given[i]
            out.append(g.to(x).expand_as(x).clone() if g.ndim == x.ndim else comfy.utils.reshape_mask(g, x.shape).to(x).clone())
        else:
            out.append(torch.ones_like(x))
    return out


def resample(wave, rate, want):
    try:
        from comfy.audio import resample as f          # ComfyUI's own (newer versions)
    except ImportError:
        from torchaudio.functional import resample as f
    return f(wave, rate, want)


def kept_file(name):
    safe = re.sub(r"[^\w.-]+", "_", str(name or "")).strip("._")[:120]
    if not safe:
        raise ValueError("bitGen: a kept end needs a name")
    return os.path.join(folder_paths.get_temp_directory(), "bitgen_carry", safe + ".safetensors")


class KeepTheEnd:
    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "latent": ("LATENT", {"tooltip": "The finished MiniMax H3 latent (from the sampler)."}),
            "name": ("STRING", {"default": "my clip", "tooltip": "Carry On finds it by this name. Kept until ComfyUI is restarted."}),
            "frames": (list(HOLDS), {"default": "39", "tooltip": "How much of the end is kept (24 frames = 1 second)."}),
        }}

    RETURN_TYPES = ("LATENT",)
    FUNCTION = "keep"
    OUTPUT_NODE = True
    CATEGORY = CATEGORY
    DESCRIPTION = "Keeps the end of a MiniMax H3 clip, so that Carry On can start the next clip with it."

    def keep(self, latent, name, frames):
        t = streams(latent, "Keep the End")
        n = latents_of(frames)
        total = t[0].shape[2]
        if total % 5 != 2 or total < n:
            raise ValueError(f"Keep the End: the clip has {frames_of(total)} frames - it needs at least {frames} (17n + 5).")
        # the sound of the same stretch: it starts where that many frames before the end start
        at = round((frames_of(total) - int(frames)) * 5 / 3)
        end = {"video": t[0][:1, :, total - n:].contiguous().cpu(),
               "sound": t[1][:1, ..., at:at + sound_of(frames)].contiguous().cpu()}
        f = kept_file(name)
        os.makedirs(os.path.dirname(f), exist_ok=True)
        comfy.utils.save_torch_file(end, f)
        return (latent,)


class CarryOn:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "latent": ("LATENT", {"tooltip": "The new clip's empty latent (from the MiniMax H3 node). Make it this many frames longer: they are cut off again."}),
                "frames": (list(HOLDS), {"default": "39", "tooltip": "How much of the clip before is held at the start (24 frames = 1 second)."}),
                "carry_sound": ("BOOLEAN", {"default": True, "tooltip": "Hold its sound too. A song that is locked already stays as it is."}),
            },
            "optional": {
                "kept_end": ("STRING", {"default": "", "tooltip": "The name given to Keep the End. Best quality: nothing is encoded again."}),
                "images": ("IMAGE", {"tooltip": "Or the frames of the finished clip before (24 fps): its last ones are used."}),
                "vae": ("VAE", {"tooltip": "The MiniMax H3 video VAE (only for images)."}),
                "audio": ("AUDIO", {"tooltip": "The sound of the finished clip before, as long as its images."}),
                "audio_vae": ("VAE", {"tooltip": "The MiniMax H3 audio VAE (only for audio)."}),
            },
        }

    RETURN_TYPES = ("LATENT", "INT")
    RETURN_NAMES = ("latent", "trim_frames")
    FUNCTION = "carry"
    CATEGORY = CATEGORY
    DESCRIPTION = "Starts a MiniMax H3 clip with the end of the clip before, held as it is - so the movement carries straight on. Cut that stretch off afterwards with Trim the Start."

    @classmethod
    def IS_CHANGED(cls, kept_end="", **kw):
        try:
            return os.path.getmtime(kept_file(kept_end)) if str(kept_end or "").strip() else ""
        except (OSError, ValueError):
            return float("nan")

    def carry(self, latent, frames, carry_sound, kept_end="", images=None, vae=None, audio=None, audio_vae=None):
        t = streams(latent, "Carry On")
        hold, n = int(frames), latents_of(frames)
        if t[0].shape[2] <= n:
            raise ValueError(f"Carry On: the new clip has {frames_of(t[0].shape[2])} frames and {hold} of them would be held - make it longer.")
        h, w = t[0].shape[-2:]
        if str(kept_end or "").strip():
            f = kept_file(kept_end)
            if not os.path.exists(f):
                raise ValueError(f"Carry On: the end kept as '{kept_end}' is gone (ComfyUI was restarted?) - render the clip before again.")
            end = comfy.utils.load_torch_file(f, safe_load=True)
            video, sound = end["video"], end.get("sound")
            if video.shape[2] < n:
                raise ValueError(f"Carry On: only {frames_of(video.shape[2])} frames were kept, {hold} are asked for.")
            if video.shape[2] > n:
                sound = sound[..., -sound_of(hold):] if sound is not None else None
                video = video[:, :, -n:]
        elif images is not None:
            if vae is None:
                raise ValueError("Carry On: connect the MiniMax H3 video VAE to use images.")
            video, sound = self.from_clip(images, vae, audio if carry_sound else None, audio_vae, hold, w * 16, h * 16)
        else:
            raise ValueError("Carry On: connect the images of the clip before, or write the name of a kept end.")
        if tuple(video.shape[-2:]) != (h, w):
            raise ValueError(f"Carry On: the clip before is {video.shape[-1] * 16}x{video.shape[-2] * 16}, the new one {w * 16}x{h * 16} - they must be the same size.")

        masks = masks_of(latent, t)
        pic = t[0].clone()
        pic[:, :, :n] = video.to(pic)
        masks[0][:, :, :n] = 0.0
        snd = t[1]
        locked = bool(masks[1].amax() <= 0.0)          # the whole sound is given (a locked song): it plays under the held part too
        if carry_sound and sound is not None and not locked:
            k = min(sound.shape[-1], sound_of(hold), snd.shape[-1])
            if k > 0:
                snd = snd.clone()
                snd[..., :k] = sound[..., :k].to(snd)
                masks[1][..., :k] = 0.0
        out = dict(latent)
        out["samples"] = comfy.nested_tensor.NestedTensor([pic, snd] + t[2:])
        out["noise_mask"] = comfy.nested_tensor.NestedTensor(masks)
        return (out, hold)

    @staticmethod
    def from_clip(images, vae, audio, audio_vae, hold, width, height):
        if images.shape[0] < hold:
            raise ValueError(f"Carry On: the clip before has {images.shape[0]} frames, {hold} are needed.")
        total = images.shape[0]
        pics = images[total - hold:, :, :, :3]
        if pics.shape[1] != height or pics.shape[2] != width:
            pics = comfy.utils.common_upscale(pics.movedim(-1, 1), width, height, "lanczos", "center").movedim(1, -1)
        video = vae.encode(pics)
        sound = None
        if audio is not None and audio_vae is not None:
            wave, rate = audio["waveform"][:1], int(audio["sample_rate"])
            a, b = round((total - hold) / FPS * rate), round(total / FPS * rate)
            wave = wave[..., a:b]
            if wave.shape[-1] > 0:
                want = int(getattr(audio_vae, "audio_sample_rate", 32000))
                if rate != want:
                    wave = resample(wave, rate, want)
                sound = audio_vae.encode(wave.movedim(1, -1))
        return video, sound


class TrimTheStart:
    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"images": ("IMAGE",), "frames": ("INT", {"default": 39, "min": 0, "max": 9999, "tooltip": "Connect Carry On's trim_frames."})},
                "optional": {"audio": ("AUDIO",)}}

    RETURN_TYPES = ("IMAGE", "AUDIO")
    FUNCTION = "trim"
    CATEGORY = CATEGORY
    DESCRIPTION = "Takes the held stretch off the start of the decoded pictures and sound."

    def trim(self, images, frames, audio=None):
        n = min(int(frames), max(0, images.shape[0] - 1))
        if audio is not None:
            audio = dict(audio, waveform=audio["waveform"][..., round(n / FPS * int(audio["sample_rate"])):])
        return (images[n:], audio)


NODE_CLASS_MAPPINGS = {"BitGenH3KeepEnd": KeepTheEnd, "BitGenH3CarryOn": CarryOn, "BitGenH3TrimStart": TrimTheStart}
NODE_DISPLAY_NAME_MAPPINGS = {
    "BitGenH3KeepEnd": "Keep the End (bitGen, MiniMax H3)",
    "BitGenH3CarryOn": "Carry On (bitGen, MiniMax H3)",
    "BitGenH3TrimStart": "Trim the Start (bitGen, MiniMax H3)",
}
