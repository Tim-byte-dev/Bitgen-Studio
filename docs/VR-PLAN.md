# bitGen Studio — VR plan: pose, sculpt and walk through scenes with a Quest 3 (30 Nov 2026)

Tim: "can we use vr goggles like oculus quest 3, to pose and sculpt sketcher or daz models using hands to grab and move
the model, and give instructions via prompt or voice like stand, squat, sit, bend your knees, hold the item? and
interact with the model. walking through a floor plan, adjusting furniture etc"

## Can it be done? Yes - and most of the pieces are already in bitGen
- **The scenes**: the Sketcher draws rooms, walls, floors, stairs, lights, furniture and people (mannequins standing /
  sitting / walking) in three.js; Daz figures load with their own TriAx skin weights (3.24.0) and pose with joint
  limits and IK (Alt+J, 3.28.0 - ppdazjoints.js).
- **VR in the browser**: three.js has WebXR built in (renderer.xr, hand models, controllers). The Quest 3's browser
  supports WebXR with **hand tracking** and **passthrough** (mixed reality: the figure stands in your real room).
- **Voice and words**: local speech-to-text (Whisper, lib/asr.js) and the local LLM already run in bitGen - a sentence
  ("sit on the sofa and hold the cup") can be turned into pose steps on this computer, no cloud.
- **What is new**: the VR session itself, grabbing with hands, pose commands, and a way for the headset to reach the app.

## Two ways to connect the headset (both offered)
1. **Link mode (recommended for Daz)** - the Quest 3 on Quest Link / Air Link, bitGen open in Chrome on the PC: the PC's
   graphics card renders, the headset shows it. `localhost` is a secure origin, so WebXR works with no certificates.
   Heavy Daz figures (4K textures, morphs) need this.
2. **Standalone mode** - the Quest's own browser opens bitGen over the home Wi-Fi. WebXR needs HTTPS off-localhost, so
   bitGen gets an opt-in local HTTPS port with its own certificate (made on this computer; the address and a QR code are
   shown). Good for Sketcher rooms and mannequins; Daz figures as lighter proxies.

## Honest limits
- **I cannot test on a headset here.** The interaction logic is tested with a WebXR emulator in the browser tests
  (simulated head, hands and pinches); how it FEELS needs your Quest 3 - each release ends with a short checklist for you.
- Daz figures are heavy for the Quest's own chip - full quality through Link; standalone gets decimated proxies.
- Hand tracking is less precise than controllers for fine work - controllers are supported too (trigger = grab).
- Sculpting in VR is the most demanding part (mesh resolution vs frame rate) - it comes last.

## The phases (about 12 releases)
| | Release | What you get |
|---|---|---|
| VR1 | 🥽 Enter VR | a 🥽 button in the Sketcher (and the Daz viewer): the scene in VR, Link or standalone (HTTPS port + QR); dollhouse ↔ life-size; teleport and snap-turn; hands and controllers shown; passthrough on / off |
| VR2 | Grab things | pinch (or trigger) to grab furniture, people and props: move, turn, two hands to resize; snapping to the floor and walls as on the desktop; undo; every change saved to the Sketcher scene |
| VR3 | Pose with your hands | grab a figure's wrist, ankle, hips, head, elbow or knee - the limb follows with IK inside its joint limits; pin a joint; mirror left / right; save / load poses |
| VR4 | Tell it what to do | push-to-talk (a pinch on your wrist) or type: "stand", "squat", "sit on the chair", "kneel", "bend your knees more", "raise your left arm", "look at me", "turn around" - Whisper + the local LLM -> pose steps, feet kept on the floor, hips on the seat |
| VR5 | Interact | "hold the cup": the item goes into the hand with a grip; "walk to the window": a walk to the point; the figure looks at you; hand them an item |
| VR6 | Walk the floor plan | life-size rooms from the Sketcher: walk / teleport through, move furniture, open doors, a tape measure, lights and time of day, "make the floor oak" by voice |
| VR7 | Daz in VR | Daz figures in VR (Link: full; standalone: proxies), their morphs and expressions by voice ("smile") |
| VR8 | Sculpt | hand sculpting on Sketcher meshes - grab, smooth, inflate, pinch, crease - with symmetry; best through Link |
| VR9 | Polish | comfort settings (vignette on movement, seated mode), recording a VR session to the timeline (camera = your head), screenshots |

Each phase is one or two releases; VR1-VR4 give the core (enter VR, grab, pose by hand, pose by voice).

## What I need from you to start
1. Will you use **Link / Air Link** (headset on the PC) or the **Quest's own browser** (over Wi-Fi) - or both?
2. Hand tracking, controllers, or both?
3. Start with **Sketcher scenes** (rooms, furniture, mannequins) or **Daz figures** first?
