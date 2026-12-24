# bitGen Studio's own nodes for ComfyUI

MIT, part of [bitGen Studio](https://github.com/Tim-byte-dev/Bitgen-Studio). bitGen copies this folder into ComfyUI's `custom_nodes` when it starts
ComfyUI. To use it without bitGen, copy the folder there yourself. No extra packages. It needs a ComfyUI with the MiniMax H3 nodes and their noise mask
(tested with 0.49.0).

They let one MiniMax H3 clip carry on from the one before: the last frames are held at the start of the new clip while it is made, so the movement goes on
and not only the look. Then they are cut off.

| Node | Where | What |
|---|---|---|
| **Keep the End** | after the sampler | keeps the last 39 frames (or 5, 22, 56, 73) as latents, under a name, until ComfyUI is restarted |
| **Carry On** | between the MiniMax H3 node (or a song lock) and the sampler's `latent_image` | puts them at the start of the new clip, held. Or takes the last frames of a finished clip (`images` + `vae`) |
| **Trim the Start** | after decoding | cuts the held stretch off the pictures and the sound |

Make the new clip that many frames longer. Both clips must be the same size. A song that is locked for the whole clip stays locked: start it as much
earlier (39 frames = 1.625 s).
