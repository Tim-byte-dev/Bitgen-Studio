# bitGen Studio: A Society of Specialists, and a Small Office Team

## Abstract

bitGen began as a bet against the usual direction of artificial intelligence: that what we want from it (competence, familiarity, the feeling of working with someone) comes better from **structure** than from **scale**. Instead of one ever-larger model, bitGen uses many small, replaceable parts, keeps its memory in files you can read, and looks up what it needs instead of holding everything in a context window. Everything runs on your own computer.

This is the second rewrite of the thesis. The first (11 December 2026) described a local studio for film, pictures, music, design and 3D, with a first working agent. Since then the thesis has changed shape in one important way: **the specialists became people**. Each character has its own model, its own voice and look, its own memory, its own knowledge and its own skills, and together they work as a small team that can help run a small office. This document restates the thesis with those changes, and says plainly what works, what is built but still being tested, and what is still to do.

## 1. The thesis

One model asked to be everything has one of everything: one voice, one memory, one set of blind spots. bitGen's answer is **a society of specialists**: separate minds, each running the model suited to its job, each with its own instructions and its own memory.

Three claims follow, and each can be tested:

1. **Diversity beats size.** Specialists running genuinely different models know different things and fail in different ways, so a second opinion is a real second opinion.
2. **Memory beats context.** A system that keeps its history on disk, indexed, and retrieves only the relevant part can remember years while running in a modest window.
3. **Local beats remote.** Everything runs on hardware you own. Your projects, pictures, voice, mail and models never leave the machine.

### What the model is for

| Faculty | In bitGen | Does what |
|---|---|---|
| **Thinking** | the character's own LLM | judgement, wording, tone |
| **Long-term memory** | its history and knowledge, kept as files and indexed | recalls what matters, when it matters |
| **Working memory** | its notes, the project's state, the plan in front of it | who I am, where things are, what I am doing now |

The usual approach asks one set of weights to do all three. Split them and the job gets smaller: **a model that never has to remember only has to think.** Every fact kept in a file you can read and edit is a fact taken off the model, so the model can be smaller while the behaviour gets more consistent. With an empty file the honest answer is "I don't know, tell me", and that is the design working.

## 2. What changed: the modifications

These are the changes made to the thesis since the first rewrite, in the order they came.

### The specialists became a team of people

The original idea had specialists as separate models. In bitGen Studio they are **characters**: each with a name, an age, a look that stays the same from picture to picture, a voice, a wardrobe, a home and places it knows, its own model (and its own picture settings), and its own memory. Characters can talk with you, with each other in a room, and hand you on to the right colleague: ask the assistant for a logo and she passes you to the designer, who carries on. The goal is **a small team of specialists that helps run a small office**, where saying "Kevin, make a poster for printing" means Kevin does the work with bitGen's tools instead of you.

### Privacy by role

Only the assistant, Sam, may see your mail, calendar, location, maps, texts and calls. No other character is ever given them. This is enforced in the code, not left to a prompt.

### Memory built the way the thesis described it

Each character's history is kept as **one file per day**, with a monthly index and a yearly index, so a memory can be found anywhere from yesterday to a hundred years back by reading a handful of small files. Its knowledge sits in a **library** of topics and entries, each with a description. Both are searched by words, and by **meaning** with a small local model, so "that soggy pup" can find "the black dog in the rain". The aim is a memory that can outgrow the model.

### A sense of time

A character knows the day, the time, the part of the day and the season (southern hemisphere in Australia), the week ahead, the coming holidays, how long it has been since you last talked, and how old each memory is. Small models are poor at date arithmetic, so the week is spelled out for them instead of left to guesswork.

### People decide what is learned

After a talk a character proposes what it learned; nothing becomes known until you approve it. That is the thesis's "hearsay gate": what someone was told is kept apart from what it knows.

### Initiative, with limits

With 💌 on, a character may message you first now and then, and may send a selfie or a short video selfie of its own, at most three an hour while you do not answer. Ask in words ("send me a pic", "a video?") and it is made at once. Anything physical, such as printing or sending a job to a machine, always waits for your yes.

### Work, not only talk

🎯 Goal mode lets a model plan a job, do it one step at a time with the app's tools, check each step against the app's real state, and keep the run as a file. 🏛 The council puts two characters on it, a planner and a critic, each on its own model. The designer's first complete job is a print poster: he builds it at a real paper size, proofs his own work (your words, the safe zone, type size, contrast), fixes what he can, and hands you a print PDF.

## 3. Where it stands

The status, as of 1 January 2027, is in three lists. Built means it is released with automated tests behind it; confirmed means it has worked in real use on real hardware.

### Works: confirmed in real use

- **The local studio itself**: the app, the one-file installer, ComfyUI driven over its API, the local LLM through llama.cpp, the video, picture, music and sound engines in daily use.
- **Talking with a character on its own model**, in the prompt chat and the quick prompt, with chat tabs per character (confirmed 16 December).
- **Sam, the assistant**: web search with her sources, driving routes and timings, and finding hotels to a budget, all in real use (16 December).
- **Selfies and video selfies** from a character, made with the styles set in the prompt docker (confirmed 16 December).
- **The designer's first jobs**: Kevin made an A3 poster for a website, four steps of four done and checked (18 December), and now makes his pieces and changes them when asked (24 December).
- **Sam reads the post**: she opened a bill attached to an email, gave the due date and the amount, and put it in the calendar when asked (19 December).
- **Clothes, things and places in the picture**: two pieces of a character's wardrobe and one of its things in one picture (20 December), and its place in pictures and videos (21 December).
- **A face that is learned**: a character's LoRA trained from 94 pictures on one graphics card, and pictures made with it that look like her (22 December).
- **Memory instead of context in the chat**: the chat keeps its first message and latest turns and looks up the rest by relevance, so long sessions stay coherent in a modest window.
- **Honesty as a feature**: errors say the real cause, engines are never described as doing what they cannot, and tests are not allowed to pass by skipping.

### Built: still being tested

These are released and pass their automated tests, including tests that click through the real interface, but have not yet been confirmed in real use with a real local model or on real hardware.

- **Characters with a life of their own**: the original bitGen's characters imported with every file kept; notes, assets, wardrobe, goals, mistakes, knowledge and history in the character editor; possessions it really has (anything new it names is added), a day it remembers (where it was, what it wore), an inventory that runs down, hunger at random times, a home and places with travel times, trips, and a bookshelf.
- **A consistent look**: the same face, body and hair in every picture; wet hair that dries slowly; a natural skin tone; its own LoRAs that change with the moment, and its own model, CFG and steps.
- **The memory upgrade**: one indexed memory per character, history by year, month and day, the knowledge library with descriptions, and search by meaning (the meaning model has not yet run on a real machine).
- **Learning, the room, the council and initiative**: the 🌱 learning gate, 👥 characters talking with each other, the 🏛 planner and critic, 💌 first messages, the morning brief, and selfies of their own within the hourly limit.
- **Sam's office work**: a calendar built into bitGen, reminders in her voice, mail summarised and drafted (sending always waits for you), a report as a PDF, and texts and calls copied from the phone (the phone app has not been built with the real Android tools yet).
- **Kevin's other work**: product photos prepared for a website, changes to a project's own website with an undo, and a look over his own work before he says it is done.
- **Learning from work**: a goal that worked becomes a **recipe** the next similar job can start from, once you agree; a character describes its own library in its own words.
- **Graded jobs**: a set of standing jobs the specialists do again after a release, marked by bitGen's own checks, so progress is measured, not assumed. No run with a real model has been published yet.
- **Likeness**: an interview with a real person who agrees goes into a character's files, then 60 questions that were held back show how often it answers as the person does.
- **More specialists**: a songwriter, a scriptwriter, a creative director and a 3D modeller, each on its own model.
- **Time and media**: the sense of time, a photo album per character (every picture and video kept in its own media folders), times on every message, and video selfies that start from a photo taken first.

### Still to do

- **The full council.** A maker seat on different weights, more than one critic, a critic that checks the app's state itself, and seats chosen from the 🔁 Compare scores. **Until this exists, the strongest claim, diversity beats size, is still unproven.**
- **Results, not only tools.** The graded jobs and the likeness test have to be run with real models, more than once and with more than one person, before anything is claimed for the method.
- **More jobs end to end.** Each gets the same shape: a brief, the tools, a self-check, your approval.
- **Hardware beyond NVIDIA and low-end machines.** AMD and Intel cards and genuinely modest computers are the audience the local-first argument should serve best, and nothing has been tested on them yet.
- **The polish phase.** The most-used tools taken one at a time to the depth of the best tools of their kind.

## 4. What this shows so far

**Structure scales a one-person project.** bitGen Studio has had 1,463 releases, each planned, tested and recorded, directed by one person. 978 unit tests run on every push, and more than 2,300 test scripts cover the whole app. The method that built the studio (plan, act in small steps, check, record) is the same loop the agent runs.

**The memory design works at its intended scale in tests.** A hundred years of daily history is searched by reading fewer than forty small files to find a single day, and a five-thousand-entry library is searched the same way.

**Privacy can be a rule of the structure.** Who sees what is decided by role in the code, so a prompt cannot talk a character into reading your mail.

**A local stack can be made installable.** The hardest problem was never intelligence; it was getting Python, CUDA, ComfyUI and a model server to agree on one machine. That is one file.

## 5. Honest limits

- **Built is not the same as proven.** Much of section 3 waits on real use with a real local model.
- **Small models drift and forget formats.** Several features depend on a model writing a line in a set shape (a hand-off, a design brief, a selfie). The guard is short steps, a check after each, and wording that is easy to follow; recipes will help.
- **Shared weights share blind spots.** Specialists only differ when their models do, which is the unbuilt part of the council.
- **Councils can be confidently wrong.** A critic must check against the app's state, not only against another model's words.
- **On one machine they take turns.** Good for memory, slow for a round table.
- **Reading a preference is not heeding it.** A learned personality can lock in a bad habit as easily as a good one, so nothing is learned without review.
- **Retrieval can miss what a vast context would catch.** Targeted beats exhaustive on cost and focus, usually but not always.
- **Breadth has a cost.** bitGen covers film, pictures, music, design, 3D, an office calendar and a phone; the team only feels real if the tools it uses are solid.

## 6. Where this goes

The goal has not changed: a society of specialists you can work with. They remember what matters the way a colleague does, they bring different models to a problem, and they can be brought together to do what none could alone. Since the first rewrite they have become a team with names, faces, voices, homes, a sense of time and a memory built to last. What remains is to prove them in real use, give them recipes and colleagues on different weights, and let them argue.
