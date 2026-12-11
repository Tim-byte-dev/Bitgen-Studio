# bitGen: Directing a Massive Build with AI, and the Thesis Behind It

## Part 1: How I set it up to build something this big

I built bitGen Studio, a local desktop AI studio of more than 1,300 releases, by directing an AI programmer rather than typing the code myself. What made it work was not the AI alone but the structure around it: clear roles, written rules, one repeatable release routine, and notes that carry the project from one conversation to the next.

### Roles

- **I am the developer.** I set the direction, make the calls, test, and decide what ships.
- **Claude is my programmer and advisor.** It reads the notes, traces the code, implements completely, tests, and tells me honestly what is and is not working.
- I speak in short, direct requests and record ideas verbatim, so the intent is never lost in translation.

### Written rules the AI must follow

A short list of non-negotiable rules sits in the project and is read before any work starts. Examples:

- Never modify the main server file; new logic goes in its own helper or route file.
- One file per named thing; no logic duplicated in two places.
- Never guess names or settings that can be checked; use verified values only.
- No third-party copyrighted data in the app.
- Show a busy indicator for every wait, so nothing looks broken while it works.
- A list of hard-won lessons, each written down after it cost us time: "a test that can silently skip is worse than none", "a UI feature is not shipped until a browser test confirms it", "check that scripted edits actually landed", "my direct corrections outrank the AI's reasoning".

### One release routine, every time

1. **Plan.** Big features start as a short proposal with my words quoted verbatim and my answers to its questions.
2. **Build** in small pieces, one feature per release.
3. **Test.** Every release adds a fast unit test and a real-browser test; about 860 unit tests run before anything ships.
4. **Release script.** One script updates the user guide, the feature list in four languages, the changelog, the version and the PDFs, then runs the checks. It only passes clean.
5. **Push** to GitHub; new versions go to testers before the public.
6. **Record.** A short "start here" note for that version and three items on my tester checklist.

### Continuity between conversations

AI conversations run out of room, so nothing important lives only in the chat:

- **Start-here notes** per release: what changed, where, and what comes next.
- **An ideas list**: every idea gets one line the moment it comes up, marked next, queued, to decide, or done.
- **Proposals** for big work, agreed before building.
- **A memory of how I work and the lessons learned**, read at the start of each session.

### Testing in batches

I do not test every build. I let several related features land, then test them together with a checklist of what each release added, ticking each item or describing the problem, and hand back the log. Bugs come back as exact error text and what I saw, which makes them quick to trace.

## Part 2: The original thesis, a society of specialists

bitGen began as a bet that the qualities we want from AI (competence, familiarity, the sense of talking to someone) come better from **structure** than from **scale**. Instead of one ever-larger model, bitGen uses many small minds, memory kept the way people keep it, and retrieval instead of retention.

### Three testable claims

1. **Diversity beats size.** Experts running genuinely different weights know different things and fail in different ways, so a second opinion is a real second opinion.
2. **Memory beats context.** A companion that keeps its history on disk, indexed, and retrieves only the relevant slice can remember years in a modest window.
3. **Local beats remote.** Everything runs on hardware you own; nothing leaves the machine.

### The anatomy

| **Faculty** | **In bitGen** | **Does what** |
| --- | --- | --- |
| Cerebrum | the LLM | thinking, judgement, wording, tone |
| Hippocampus | the monthly memory index and curated knowledge | consolidates episodes into long-term recall, retrieved when relevant |
| Prefrontal cortex | daily history, activities, environment, bio, instructions | the working set: who I am, where things are, what I am doing today |

A model that never has to remember only has to think. Every fact kept in a file the user can edit is a fact removed from the model's job, so the model can be smaller while the character gets more consistent. With empty files the honest answer is "I don't know, tell me", and that is the design working.

### What was built

Characters with their own folders (biography, instructions, interests, dated transcripts with a keyword index, a curated knowledge base), six voice engines with honest, engine-aware emotion, a Dewey-classified Library, stories from friends kept as attributed hearsay rather than fact, characters that may message you first, and a full local stack for chat, image, video and sound.

### What remains

- **The council**: several experts on different weights, answering in character, reading each other, with a chair to synthesise. Until it exists, the strongest claim is unproven.
- Memory that understands meaning, not just keywords.
- Owner approval to promote hearsay into knowledge; supervised companion "playdates"; non-NVIDIA and low-end hardware.

### Honest limits

Shared weights share blind spots; councils can talk themselves into being confidently wrong; one machine means taking turns; reading a stated preference is not the same as heeding it; retrieval can miss what a huge context would catch; and a companion that messages you first is engaging by design, so it ships off by default.

## Part 3: Back to the thesis, an agent that works the tools like I do

The next goal: I ask for something, a local model builds the plan and carries it out with all of bitGen's tools the way I would, and it grows its own personality and knowledge base as it works. bitGen Studio is closer to this than it looks, for two reasons.

- **The tools are already callable.** Every menu item is a command in the editors' registry, and most features have a plain interface that the tests already drive. An agent needs these listed as described tools, not a new engine.
- **The method already exists.** How I work with my AI programmer is plan, act in small steps, check, record. That loop is exactly the scaffolding a small local model needs. It is the thesis applied to doing work: the notes carry the memory, so the model only has to think.

### Stages

1. **Tool registry.** Commands and feature interfaces exported as a described tool list (what it does, its inputs, what to check after), read-only tools first.
2. **Plan, act, check.** The model writes a short plan, does one step, checks the result, and records it, with the steps visible and a stop or correction possible at any point.
3. **Recipes as memory.** What worked is saved as a reusable recipe in the character's folder, so its knowledge grows from work, not only chat. Its personality comes from preferences and feedback kept as files, approved by me before they count as known (the same gate as hearsay).
4. **The council.** Planner, maker and critic as different specialists on different models: the unbuilt centrepiece that proves the thesis.

### Limits to design for

- Small local models drift over long plans, so short steps, a check after each, and recipes beat improvising.
- Physical or irreversible actions (sending a job to the laser, deleting or overwriting work) always stop for my approval.
- A self-developed personality can entrench bad habits as easily as good ones, so what it learns gets reviewed.

## Part 4: What others directing AI builds learned

Others building software by directing AI report the same pressures, which confirms where my own process should keep improving.

| **Source** | **What they found** | **What I take from it** |
| --- | --- | --- |
| [A single-case study of a platform built by a non-programmer](https://www.preprints.org/manuscript/202610.1871) | Real evidence from a live system's records, not just interviews | Keep my release records; they are data worth sharing |
| [One Human, Many AIs](https://onehumanmanyais.substack.com/p/i-built-an-app-without-writing-code) | Once the coding disappeared, the project grew into an organisation of roles, including one to simplify the others | My rules and routine are that organisation; add a regular simplify pass |
| [Three vibe-coded apps in production](https://cloud.substack.com/p/weve-now-shipped-3-vibe-coded-apps) | Complexity is the silent killer | Breadth is bitGen's biggest risk; deepen before widening |
| [14 lessons from a developer building with AI](https://levelup.gitconnected.com/14-lessons-from-a-developer-who-actually-built-something-with-ai-not-just-vibed-f27cb02f0c1a) | One feature at a time, or something bad slips through | Keep one feature per release |

Where I go from here: close the gap between what ships and what I have tested myself, run a regular simplify pass, keep writing proposals before big features, and finish one real maker project end to end (a laser-cut puzzle or a folded card box on my own machine) to let real use choose the next work.
