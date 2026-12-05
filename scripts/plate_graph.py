"""bitGen Studio — 🧽 AI PLATE (3.189.0): the pure half of scripts/plate_fill.py.

Tim (verbatim): "can we add lora to addons? and automate it's dl and rename in the right folder..and
https://github.com/AInVFX/ainvfx-paintaplate" -> "go with your suggestions".

Our own take on Paint-a-Plate's "clean" pass, as a Way of the timeline's 🩹 Remove (ext/timelinedock/tlvfill.js): the
hole bitGen already tracks through the shot (🧍 the cut-out, or the layer's ✒ masks) and, if you painted one, the
frame already cleaned (✎ Paint one) go to LTX 2.5 with Lightricks' in-outpainting IC-LoRA, which paints what is
behind the hole for the whole chunk at once (so it does not shimmer frame to frame).

build(o) -> a ComfyUI API graph for one chunk (port of paintaplate web/workflows/clean.json, our loaders):
    plate  VHS_LoadVideo (the chunk, cut at width x height, 24 fps, `frames` = 8k+1)
    hole   VHS_LoadVideo (the hole as a white-on-black video, same size + frames) -> mask -> made 0/1 -> grown
           (`grow` px) -> snapped to LTX's 32 px latent grid (scale 1/32, any of it -> the whole cell, nearest back up)
    guide  LTXVInpaintPreprocess(plate, hole) -> LTXAddVideoICLoRAGuide (frame 0, strength 1)
    frame1 (optional) the cleaned frame -> LTXVImgToVideoInplace (strength `hero_strength`)
    model  UNETLoader LTX 2.5 int8 -> LoraLoaderModelOnly in-outpainting 0.9 @ 1.0; Gemma text encoder; video + audio
           VAEs; the distilled 8-step sigmas, euler_ancestral, CFG 1
    out    LTXVCropGuides -> VAEDecode -> VHS_VideoCombine (h264, crf 12)
Pure: no ComfyUI, no files - scripts/test-plate.py.
"""
import re

FPS = 24
MAX_FRAMES = 121                    # one chunk (5 s) - the IC-LoRA's own limit in Paint-a-Plate
LORA = "ltx-2.3-22b-ic-lora-in-outpainting-0.9.safetensors"
LORA_RE = re.compile(r"in.?outpaint", re.I)
UNET = "ltx-2.5-22b-distilled-transformer-comfy-int8-convrot.safetensors"
CLIP = "gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors"
VVAE = "ltx-2.5-video-vae-conv-bf16.safetensors"
AVAE = "ltx-2.5-audio-vae-bf16.safetensors"
SIGMAS = "1.0, 0.99375, 0.9875, 0.98125, 0.975, 0.909375, 0.725, 0.421875, 0.0"
NEGATIVE = "blurry, low resolution, ugly, garbled mess, compression artifacts, glitch, flicker, still image"
PROMPT = "a clean plate of the same shot: the background continues naturally where the object was, same light, same camera move"

PACK_HINT = {
    "VHS_LoadVideo": "ComfyUI-VideoHelperSuite", "VHS_VideoCombine": "ComfyUI-VideoHelperSuite",
    "LTXVInpaintPreprocess": "ComfyUI-LTXVideo (update it)", "LTXAddVideoICLoRAGuide": "ComfyUI-LTXVideo",
    "LTXVImgToVideoInplace": "a newer ComfyUI (update it)", "LTXVCropGuides": "a newer ComfyUI (update it)",
    "LTXVConcatAVLatent": "a newer ComfyUI (update it)", "LTXVSeparateAVLatent": "a newer ComfyUI (update it)",
    "LTXVEmptyLatentAudio": "a newer ComfyUI (update it)", "ManualSigmas": "a newer ComfyUI (update it)",
}
# the model loaders -> (input, the kind of file, what, where) - scripts/model_match.best finds THIS ComfyUI's name
MODELS = {
    "UNETLoader": ("unet_name", r"ltx.?2\.?5.*(22b|19b|transformer|distilled|dev)", "the LTX 2.5 model",
                   "Settings -> Models -> Model catalog -> LTX 2.5 (int8) into ComfyUI/models/diffusion_models"),
    "VAELoader": ("vae_name", r"ltx.?2\.?5.*(video|audio).?vae", "an LTX 2.5 VAE",
                  "Model catalog -> LTX 2.5 video VAE (conv) + audio VAE into ComfyUI/models/vae"),
    "CLIPLoader": ("clip_name", r"gemma", "the LTX text encoder (Gemma)",
                   "Model catalog -> LTX 2.5 text encoder into ComfyUI/models/text_encoders"),
}


def pad81(n):
    """frames -> the LTX length that holds them: 8k+1, at least 9, at most MAX_FRAMES"""
    n = max(1, int(n))
    return max(9, min(MAX_FRAMES, 8 * ((n - 1 + 7) // 8) + 1))


def chunks(total, size=MAX_FRAMES):
    """the range's `total` 24 fps frames -> [(start, keep, render)]: each chunk starts on the last frame of the one
    before (that frame, already cleaned, is the next chunk's frame 1 - the chunks join without a jump)"""
    total, size = max(1, int(total)), max(9, min(MAX_FRAMES, int(size)))
    out, s = [], 0
    while True:
        keep = min(size, total - s)
        out.append((s, keep, pad81(keep)))
        if s + keep >= total:
            return out
        s += keep - 1


def size(w, h, short=544):
    """the render size: multiples of 32 at the source's shape, short side ~ `short` (the clip is stretched to it,
    at most half a cell, and back - nothing cropped)"""
    w, h, s = max(1, int(w)), max(1, int(h)), max(256, min(1088, int(short or 544)))
    k = s / float(min(w, h))
    r = lambda v: max(256, min(1920, int(round(v * k / 32.0)) * 32))  # noqa: E731
    return r(w), r(h)


def cut_args(src, dst, start, frames, width, height, fps=FPS):
    """ffmpeg: from `start` s, exactly `frames` frames at fps, stretched to width x height (the last frame held when
    the clip ends first), no sound"""
    vf = f"fps={fps},scale={int(width)}:{int(height)}:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop={int(frames)}"
    return ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{max(0.0, float(start)):.4f}", "-i", str(src),
            "-t", f"{int(frames) / float(fps) + 0.5:.4f}", "-vf", vf, "-frames:v", str(int(frames)), "-an",
            "-c:v", "libx264", "-crf", "10", "-preset", "veryfast", "-pix_fmt", "yuv420p", str(dst)]


def build(o):
    """one chunk's graph (see the top). o: video, mask (uploaded names), width, height, frames, prompt, seed, grow,
    hero (an uploaded picture or ""), hero_strength, lora_strength, prefix"""
    W, H, N = int(o["width"]), int(o["height"]), int(o["frames"])
    if W % 32 or H % 32:
        raise ValueError(f"the size {W}x{H} must be multiples of 32")
    if N % 8 != 1 or not 9 <= N <= MAX_FRAMES:
        raise ValueError(f"{N} frames: LTX needs 8k+1, 9..{MAX_FRAMES}")
    grow = max(0, min(64, int(o.get("grow") or 0)))
    g = {}

    def n(i, ct, **inp):
        g[str(i)] = {"class_type": ct, "inputs": inp}
        return str(i)

    def load(i, name):
        return n(i, "VHS_LoadVideo", video=name, force_rate=0, custom_width=0, custom_height=0, frame_load_cap=N,
                 skip_first_frames=0, select_every_nth=1, format="None")
    plate = load(1, o["video"])
    n(2, "ImageScale", image=[plate, 0], upscale_method="lanczos", width=W, height=H, crop="disabled")
    holev = load(3, o["mask"])
    n(4, "ImageScale", image=[holev, 0], upscale_method="bilinear", width=W, height=H, crop="disabled")
    n(5, "ImageToMask", image=["4", 0], channel="red")
    n(6, "ThresholdMask", mask=["5", 0], value=0.5)
    n(7, "GrowMask", mask=["6", 0], expand=grow, tapered_corners=True)
    n(8, "MaskToImage", mask=["7", 0])
    n(9, "ImageScaleBy", image=["8", 0], upscale_method="area", scale_by=0.03125)
    n(10, "ImageToMask", image=["9", 0], channel="red")
    n(11, "ThresholdMask", mask=["10", 0], value=0.02)
    n(12, "GrowMask", mask=["11", 0], expand=1, tapered_corners=False)
    n(13, "MaskToImage", mask=["12", 0])
    n(14, "ImageScale", image=["13", 0], upscale_method="nearest-exact", width=W, height=H, crop="disabled")
    n(15, "ImageToMask", image=["14", 0], channel="red")
    n(16, "LTXVInpaintPreprocess", images=["2", 0], mask=["15", 0])
    n(20, "UNETLoader", unet_name=o.get("unet") or UNET, weight_dtype="default")
    n(21, "LoraLoaderModelOnly", model=["20", 0], lora_name=o.get("lora") or LORA,
      strength_model=float(o.get("lora_strength") if o.get("lora_strength") is not None else 1.0))
    n(22, "CLIPLoader", clip_name=o.get("clip") or CLIP, type="ltxv", device="default")
    n(23, "VAELoader", vae_name=o.get("vvae") or VVAE)
    n(24, "VAELoader", vae_name=o.get("avae") or AVAE)
    n(25, "CLIPTextEncode", clip=["22", 0], text=str(o.get("prompt") or PROMPT))
    n(26, "CLIPTextEncode", clip=["22", 0], text=str(o.get("negative") or NEGATIVE))
    n(27, "LTXVConditioning", positive=["25", 0], negative=["26", 0], frame_rate=float(FPS))
    n(30, "EmptyLTXVLatentVideo", width=W, height=H, length=N, batch_size=1)
    latent = ["30", 0]
    if o.get("hero"):
        n(31, "LoadImage", image=o["hero"])
        n(32, "ImageScale", image=["31", 0], upscale_method="lanczos", width=W, height=H, crop="center")
        n(33, "LTXVImgToVideoInplace", vae=["23", 0], image=["32", 0], latent=latent,
          strength=float(o.get("hero_strength") or 0.7), bypass=False)
        latent = ["33", 0]
    n(34, "LTXAddVideoICLoRAGuide", positive=["27", 0], negative=["27", 1], vae=["23", 0], latent=latent,
      image=["16", 0], frame_idx=0, strength=1.0, latent_downscale_factor=1.0, crop="disabled",
      use_tiled_encode=False, tile_size=256, tile_overlap=64, use_streaming=False, tile_frames=97)
    n(35, "LTXVEmptyLatentAudio", audio_vae=["24", 0], frames_number=N, frame_rate=FPS, batch_size=1)
    n(36, "RandomNoise", noise_seed=int(o.get("seed") or 0) % (2 ** 31))
    n(37, "CFGGuider", model=["21", 0], positive=["34", 0], negative=["34", 1], cfg=1.0)
    n(38, "KSamplerSelect", sampler_name="euler_ancestral")
    n(39, "ManualSigmas", sigmas=SIGMAS)
    n(40, "LTXVConcatAVLatent", video_latent=["34", 2], audio_latent=["35", 0])
    n(41, "SamplerCustomAdvanced", noise=["36", 0], guider=["37", 0], sampler=["38", 0], sigmas=["39", 0], latent_image=["40", 0])
    n(42, "LTXVSeparateAVLatent", av_latent=["41", 0])
    n(43, "LTXVCropGuides", positive=["34", 0], negative=["34", 1], latent=["42", 0])
    n(44, "VAEDecode", vae=["23", 0], samples=["43", 2])
    n(45, "VHS_VideoCombine", images=["44", 0], frame_rate=FPS, loop_count=0, filename_prefix=o.get("prefix") or "bitgen_plate/clean",
      format="video/h264-mp4", pix_fmt="yuv420p", crf=12, save_metadata=False, trim_to_audio=False, pingpong=False, save_output=True)
    return g


def ring_shift(orig_mean, fill_mean, limit=24.0):
    """the colour the filled picture is moved by so it meets the frame round the hole (per channel, clamped)"""
    return [max(-limit, min(limit, float(a) - float(b))) for a, b in zip(orig_mean, fill_mean)]
