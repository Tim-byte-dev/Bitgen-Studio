/* bitGen Studio — lib/codeNote.js (3.154.0): what the chat's LLM is told when the 💻 Code docker is on (context.code) or 🎮 Unreal
 * is on (context.ue) - how to write code so the docker can show it (ext/codedock: each fenced block = a file; an app previews
 * live; ```python unreal runs in the editor after a click; ```blueprint draws a node graph + Unreal's paste text).
 * Tim: "add a collapsible docker to prompt chat for code. i would like the llm to be able to write apps, and show blueprints for
 * unreal engine" (picked: live preview + save; graphs drawn + copy-paste text).
 */
"use strict";

const BLUEPRINT_EXAMPLE = '{"name": "BP_Lamp", "graph": "EventGraph", "nodes": ['
  + '{"id": "begin", "type": "event", "title": "Event BeginPlay", "event": "ReceiveBeginPlay", "outputs": [{"name": "then", "type": "exec"}]}, '
  + '{"id": "print", "type": "call", "title": "Print String", "function": "KismetSystemLibrary.PrintString", "inputs": [{"name": "execute", "type": "exec"}, {"name": "InString", "type": "string", "value": "Hello"}], "outputs": [{"name": "then", "type": "exec"}]}'
  + '], "links": [["begin.then", "print.execute"]]}';

function note(o) {
  const ue = !!(o && o.ue);
  return "\n\nCODE (the user's 💻 Code docker shows every fenced block you write as a file): put each file in its own fenced block whose first line "
    + "names the language AND the file - ```html index.html, ```css style.css, ```js app.js, ```python tool.py. Write whole files, never fragments with \"...\". "
    + "A WEB APP previews live in the docker: give index.html (it may load style.css / app.js by those names - the docker puts them in), no build step, no "
    + "outside packages unless loaded from a CDN. Keep the explanation short - a few lines before or after the files."
    // 3.483.0: an ESP32 / Arduino project = its sketch + its wiring (the docker draws it and opens it as a sketch)
    + "\nESP32 / ARDUINO: a microcontroller project is a sketch - ```cpp <Name>.ino (+ ```cpp secrets.h for Wi-Fi details) for the board the user has "
    + "(the Freenove ESP32-S3 WROOM Lite unless they say another), compiling with the arduino-esp32 3.x core. " + require("./arduinoAi").WIRING_RULES
    + (ue ? "\nUNREAL PYTHON: a block ```python unreal (Unreal Editor Python, import unreal) gets a ▶ Run in Unreal button - the user runs it. "
      + "\nBLUEPRINT GRAPHS: a block ```blueprint holds ONE graph as JSON - nodes {id, type: event | call | pure | branch | variable_get | variable_set | "
      + "sequence | comment, title, event (an event's function name, e.g. ReceiveBeginPlay, ReceiveTick, ReceiveActorBeginOverlap), function (Library.Function "
      + "or a function of the Blueprint itself), variable (for variable_get / set), inputs / outputs [{name, type: exec | bool | int | float | string | name | "
      + "vector | rotator | object, value}]} - pin names are Unreal's own (execute / then for exec, Condition / else for a branch, the function's parameter "
      + "names); links [[\"from.pin\", \"to.pin\"]]. The docker draws it and gives Unreal's copy-paste text. Example:\n```blueprint\n" + BLUEPRINT_EXAMPLE + "\n```" : "");
}

module.exports = { note, BLUEPRINT_EXAMPLE };
