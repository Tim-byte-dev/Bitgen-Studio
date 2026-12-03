bitGen Bridge for Unreal Engine 5.8 - 1.5.0 (bitGen Studio 2.590.0)

Links the Unreal Editor to bitGen Studio on the same computer. bitGen lists your project's levels, Level Sequences,
cameras, MetaHumans and animations, takes stills from a camera for its image editor (Unreal and MetaHuman layers) and
renders sequences with the Movie Render Queue for its timeline (Unreal, MetaHuman and Unreal camera layers).
1.4.0: bitGen's 📐 SolidCraft docker sends a part with "Send to Unreal" - it is imported as a Static Mesh into
/Game/bitGen/SolidCraft and placed in the open level (sent again, it replaces the one it placed).

Install - the easy way (bitGen Studio 2.513.0 and later)
  In bitGen Studio press 🎮 (Load UE project) in the menu bar, pick your project's folder and press Select. bitGen puts
  this plugin into <YourProject>\Plugins\bitGenBridge (or updates it), switches on the plugins it needs in the
  .uproject (the old file is kept as .uproject.bitgen-bak), closes Unreal if it has the project open (Unreal asks you to
  save first) and starts Unreal again with the project. Open your projects in Unreal as always - bitGen links to them.

Install - by hand
  1. Close the Unreal Editor. Copy the "bitGenBridge" folder from this zip into your project's Plugins folder:
       <YourProject>\Plugins\bitGenBridge\bitGenBridge.uplugin
     (make the Plugins folder if there is none). It is Python only - nothing to compile.
  2. Open the project. If Unreal asks, enable the plugins it needs: Python Editor Script Plugin, Editor Scripting
     Utilities, Sequencer Scripting, Movie Render Queue (Edit -> Plugins). Restart when asked.
  3. Window -> Output Log shows "[bitGen Bridge] listening on http://127.0.0.1:30020/bitgen".
  4. In bitGen Studio: Settings -> 3D -> Unreal Engine -> Test connection.

Transparent backgrounds (MetaHuman layers)
  Project Settings -> Engine -> Rendering -> Post Processing -> "Enable alpha channel support in post processing" ->
  "Allow through tonemapper", then restart the editor. Without it the stills and renders have a solid background.
  If the background comes out solid where it should be clear and the figure clear, tick "alpha is inverted" in
  bitGen's Settings -> 3D -> Unreal Engine.

What it does in your project
  - Stills: a Scene Capture is placed where the camera is for one picture, then removed. A MetaHuman layer places
    the MetaHuman (named bitGen_MetaHuman) for the picture and removes it again.
  - Renders: a Level Sequence of your own is rendered as it is. For bitGen's camera keys / MetaHuman layers a Level
    Sequence /Game/bitGen/bitGen_<id> is made (a CineCamera keyed like bitGen's camera, the MetaHuman with its
    animation). The Movie Render Queue writes PNG frames into bitGen's project folder; bitGen makes the video.
  - Nothing is sent anywhere else: the bridge only answers on 127.0.0.1 (this computer).
  - Another port: set the environment variable BITGEN_UE_PORT before starting the editor, and the same port in
    bitGen's settings.

1.1.0 (bitGen 2.475.0): the camera moves from bitGen
  - bitGen's image editor has an Unreal camera tool (orbit, look, pan, dolly, roll) and a Camera tab: lens (focal
    length, filmback), f-stop + focus distance (depth of field), exposure (EV), presets. Stills and renders carry them.
  - "To Unreal's viewport" points your level viewport through bitGen's camera; "Click to focus" asks Unreal how far
    away the clicked point is (a line trace).

1.2.0 (bitGen 2.476.0): lights and fog from bitGen
  - bitGen's Lights tab (image editor) and Lights & Fog (timeline) send point / spot / rect / sun / sky lights
    (colour or temperature, intensity, reach, cone, size, volumetric scattering, shadows) and an exponential height
    fog with volumetric fog. They are placed in the level as bitGen_light_* / bitGen_fog for the picture or the
    render and taken away after it - unless "keep them in the Unreal level" is ticked.
  - Volumetric fog in renders follows your project's settings (Project Settings -> Rendering -> Volumetric Fog on).

Units: Unreal centimetres, Z up; rotations (roll, pitch, yaw) in degrees.

This plugin was written from Unreal Engine 5.8's Python API documentation and tested in bitGen Studio against a
stand-in server, not a real Unreal Editor. If a command fails, the Output Log has a "[bitGen Bridge]" line and
bitGen shows Unreal's error - please send that back so it can be fixed.

1.3.0 (bitGen 2.540.0): the objects a camera sees
  - "actors_in_view": the level's mesh actors (their bounds) and the camera - bitGen puts each on the picture and gives
    it a picture from its reference docker (the image editor's 🖼 References / ✨ Make it real, the timeline's
    UNREAL ▸ Render to Real). Hidden, bitGen_*, landscape / sky / light / camera / fog actors are left out.

1.5.0 (bitGen 2.590.0): the 📺 Unreal View
  - "frame": a small live picture of what a layer's camera sees, for bitGen's 📺 Unreal View (the image editor and the
    timeline show it while an Unreal / MetaHuman layer or clip is selected). A sequence clip shows the frame under
    bitGen's playhead: the Level Sequence is opened in Sequencer at that time and the viewport is locked to its camera
    cut while the view is on.
  - "keep_fast": bitGen's ⚡ Keep Unreal fast switch turns off Editor Preferences > General > Performance > "Use Less
    CPU when in Background", so the editor keeps full speed behind bitGen (on, it slows to a few frames a second when
    it is not the window in front - the live view and stills slow down with it).
  - The Unreal Editor must be running with the project open (the bridge lives inside it). It does not have to be in
    front or on screen: minimize it, or keep it behind bitGen.

1.6.0 (bitGen Studio 3.154.0) - THE CHAT'S LLM IN UNREAL
  With 🎮 on in the Prompt docker, the chat's LLM can work in the open editor through these commands (each change is one
  undo step - Ctrl+Z in Unreal takes it back):
    assets / actors        what is in the project / the open level (the LLM looks before it changes anything)
    spawn                  put a Static Mesh or a Blueprint in the level (optionally with physics)
    make_blueprint         a Blueprint class with components (meshes, lights, collision shapes, a camera ...) and variables,
                           compiled and saved under /Game/bitGen/Blueprints. Python cannot wire a Blueprint's node graph -
                           the 💻 Code docker draws the graph and copies Unreal's node text: open the graph, click in it, Ctrl+V.
    set_physics            Simulate Physics, mass, gravity, damping; friction / bounciness make a Physical Material
                           (/Game/bitGen/Physics)
    add_constraint         a Physics Constraint Actor joining two actors (hinge / ball / fixed / slider)
    soft_body              a Chaos Flesh deformable solid - turn the Chaos Flesh plugin on first (Edit > Plugins). Making
                           its Flesh asset (a tetrahedral mesh from a Dataflow) is done in Unreal.
    exec_python            Unreal Python the LLM wrote - bitGen shows it to you first and runs it only after you say yes
                           (or the 💻 Code docker's ▶ Run in Unreal, which you click yourself)
  The Blueprint / physics / soft body calls were written from Unreal 5.8's Python documentation and tested against bitGen's
  stand-in, not a real editor - if one fails, the Output Log line starting "[bitGen Bridge]" says why.

1.7.0 (bitGen Studio 3.156.0) - THE 🎮 UNREAL VIEW DOCKER BESIDE THE CHAT
  The 🎮 Unreal View docker shows the open level live through bitGen's own orbit camera (drag = orbit, Shift / right drag =
  pan, wheel = zoom) - the editor's own viewport is not moved. New commands:
    simulate               ▶ Simulate in Editor / ⏹ end it (the docker's button, or the chat's LLM - ue_simulate). While it runs
                           the live frames are taken in the PLAY world, so you see things fall and swing; ending it puts the
                           level back as it was (Unreal's own Simulate rule).
    bounds                 an actor's box - 🎯 turns the view to the actor picked in the docker
    export_mesh            a Static / Skeletal Mesh (or a picked actor's) written into bitGen's project (3D models) as .glb -
                           Unreal's glTF Exporter plugin (Edit > Plugins > glTF Exporter) - or as .obj without it; the docker's
                           🧊 Mesh tab turns it in bitGen's own viewer, and the timeline can use it as a 3D layer.
  Written from Unreal 5.8's Python documentation and tested against bitGen's stand-in, not a real editor - if a call fails,
  the Output Log line starting "[bitGen Bridge]" says why.
