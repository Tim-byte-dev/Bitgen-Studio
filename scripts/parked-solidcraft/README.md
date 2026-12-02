# The SolidCraft docker - parked (3.131.0)

Tim (3.131.0): "remove the solidcraft docker for now...hopefully we can build sketcher to be comparable".

- `ext/solidcraftdock/` was deleted from the repo in 3.131.0. The server side stays (lib/solidcraftAddon.js,
  routes/solidcraft.js, lib/cadGen.js, misc/cad_worker.py); its two add-ons (`solidcraft`, `cadgen` in lib/addons.js,
  `dock: "solidcraftdock"`) hide from Settings ▸ Add-ons while the docker is not installed.
- These tests are about that docker and are kept here, OUT of scripts/ci-units.sh (it runs scripts/test-*.js only).

To bring it back:
1. `git checkout ff8142c3 -- ext/solidcraftdock` (3.130.0, the last commit that had it)
2. `git mv scripts/parked-solidcraft/test-*.js scripts/`
3. Put back the 📐 button in static/appstrip.js (`MINI`: `["tX_solidcraftdock", "📐", "SolidCraft"]` before the Sketcher), and
   the SolidCraft lines in test-appstrip817, test-dockfull638, test-import630 and test-uilang707 (see the 3.131.0 diff).

Note: test-send579.js and test-ui581-ui.js also checked things outside the docker (a model deleted from the disk, the Blender /
Unreal send arguments; Civitai thumbnails, the LoRA keywords in ✨ Enhance). Those checks are parked with them - split them out if
the docker stays gone. scripts/e2e-stub-test.sh prints a note in place of the six legs.
