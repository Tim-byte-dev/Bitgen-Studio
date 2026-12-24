# bitGen Studio's own nodes for ComfyUI

MIT, part of [bitGen Studio](https://github.com/Tim-byte-dev/Bitgen-Studio). bitGen copies this folder into ComfyUI's `custom_nodes` when it starts
ComfyUI. To use it without bitGen, copy the folder there yourself. No extra packages. It needs a ComfyUI with the MiniMax H3 nodes and their noise mask
(tested with 0.49.0).

## Carry on

These let one MiniMax H3 clip carry on from the one before: the last frames are held at the start of the new clip while it is made, so the movement goes on
and not only the look. Then they are cut off.

| Node | Where | What |
|---|---|---|
| **Keep the End** | after the sampler | keeps the last 39 frames (or 5, 22, 56, 73) as latents, under a name, until ComfyUI is restarted |
| **Carry On** | between the MiniMax H3 node (or a song lock) and the sampler's `latent_image` | puts them at the start of the new clip, held. Or takes the last frames of a finished clip (`images` + `vae`) |
| **Trim the Start** | after decoding | cuts the held stretch off the pictures and the sound |

Make the new clip that many frames longer. Both clips must be the same size. A song that is locked for the whole clip stays locked: start it as much
earlier (39 frames = 1.625 s).

## A character that talks

**Talk Piece by Piece** runs [SenseNova-Realita](https://github.com/OpenSenseNova/SenseNova-Realita), a fine-tune of MiniMax H3 that keeps one person talking.
It makes the clip in pieces of 17 frames (0.7 s), 4 steps each, and every piece looks back at the ones before. An ordinary H3 workflow with that file gives
nothing usable.

- `latent`: from **MiniMax H3 Reference to Video**. That node gets the description (what stays true for the whole clip), one picture and, if you like, a voice clip.
- `lines`: what happens and what is said - one text, or a list with the frame each line starts at.
- `recording` + `audio_vae`: the lips follow this sound word for word. Leave it out and the model speaks the lines itself.
- Outputs: the model for **Basic Guider** (CFG 1), the sampler and the sigmas for **Sampler Custom Advanced**. The shifts (5 / 3) are set by the node.

What it remembers is large (about 10 GB at 960x544, 19 GB at 1344x768). `memory: auto` keeps as much on the graphics card as fits beside the model, the rest
in RAM. Written for bitGen from the method's description; the makers' code (Apache-2.0) is not in it. On the same small test network it gives the same numbers
as their code (`scripts/test-realita543-parity.py` in the bitGen repository).
