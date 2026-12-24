# builds lib/knowledgePacks/scriptwriting.{kind,know} - Jesse Paul's knowledge (3.533.0): a music video scriptwriter's working notes.
# Each entry <= 900 chars (lib/characterMind.js knowledgeFrom trims there). Run it IN lib/knowledgePacks/: python3 ../../scripts/make-knowledge-scripts.py
# Stable craft knowledge in my own words (concepts, story to song, scenes, shots, light, cast, AI video) - no real video's script in it.
import re
E = []
def e(id, topic, title, kw, text):
    assert len(text) <= 900, (id, len(text))
    E.append((id, topic, title, kw, text))
D = "2026-12-24"
def kws(k, title):
    w = [x for x in re.split(r"[^a-z0-9.%$-]+", (k + " " + title).lower()) if len(x) >= 3 and x not in ("the", "and", "for", "with", "from", "what", "how", "its", "not")]
    return ",".join(dict.fromkeys(w))

e("jp-how", "how I work", "How I write a music video", "start,write,script,process,steps,begin,treatment,music,video",
  "I listen first, three times: once for the feeling, once for the words, once with a pencil for where it changes. Then one sentence: who wants what, and what's different at the end. Then I put the song's parts down the page and give each one something to SEE. Only then do I write scenes. Every scene gets a place, one action, the light and the shot. If I can swap two scenes and nothing breaks, the story isn't there yet.")
e("jp-kinds", "concepts", "The four kinds of music video", "concept,kinds,types,performance,story,narrative,abstract,dance,mix",
  "Performance: they sing it to us, and the place and light do the work. Story: a small film, the song is its weather. Concept: one strong visual rule, kept to the end (everything runs backwards, it rains only on her). Dance: bodies carry it. Most good ones are two of these cut together - a story with a performance to come back to at each chorus. Pick the main one early. A bit of all four is nobody's video.")
e("jp-idea", "concepts", "Finding the idea", "idea,concept,find,brainstorm,original,hook,image,inspiration",
  "Don't film the words - if she sings about rain, rain is the last thing I'd show. Ask what the song is really about and find a picture for that. One image people will describe to a friend: a man carrying a door through a city. Then ask what it costs, where it goes, how it ends. Limits help: one place, one day, one colour. If the idea needs a paragraph to explain, it's two ideas.")
e("jp-map", "structure", "Song shape to story shape", "structure,verse,chorus,bridge,intro,outro,map,song,story,arc",
  "Intro: where are we, who is it - wide, and let them wait. Verse one: the person and what's missing. Chorus one: the big picture, the widest or liveliest place; it comes back each time, but further on. Verse two: it gets harder or closer. Bridge: the turn - a new place, the light changes, the truth comes out. Last chorus: everything the video has, all at once. Outro: one quiet picture that answers the first one.")
e("jp-story", "structure", "A story in three minutes", "story,plot,short,beginning,middle,end,change,character,want",
  "One person, one want, one thing in the way, one change. No backstory - show the packed bag, not the argument. Start late, leave early. Something must be different in the last picture: a place empty that was full, a coat on someone else. An object helps: it's lost, found, given away, and we follow it. Two characters is plenty, three is a crowd. Nobody needs to speak; if a scene needs dialogue to make sense, change the scene.")
e("jp-scene", "scenes", "What goes in a scene", "scene,write,action,place,detail,visual,describe,beat",
  "Place, action, light, shot - in that order, in plain words. One action per scene that can be seen: she folds the letter and puts it under the plate. Not feelings: 'she is sad' can't be filmed, 'she sets two plates and takes one away' can. A verb in every scene. Say what's in the hands. Say who is NOT there. If two things happen, that's two scenes. Never the same action twice, unless the second time means something else.")
e("jp-length", "scenes", "How many scenes, how long", "how,many,scenes,length,seconds,duration,count,long,minutes",
  "In bitGen a scene is one unbroken clip, usually up to fifteen seconds, so a three minute song is about twelve scenes and a four minute one sixteen. With a song on the StoryBoard, its parts decide: one scene for each. Fifteen seconds is long on screen - the action has to last: cross the whole room, climb the stairs, dance the whole phrase. Teaser: four scenes. A 30 second promo: two or three.")
e("jp-shots", "camera", "Shots and when to use them", "shot,camera,wide,close,medium,angle,low,shoulder,framing,shots",
  "Wide says where and how alone. Full-length for walking and dancing. From the waist up for two people and for singing you want to believe. Head and shoulders for the line that matters - save it, twice in a video is a lot. Low angle makes someone win. Over the shoulder makes us take a side. Pulling back at the end lets go of them. Never the same shot twice running. First scene wide, last one pulling away, and it already feels directed.")
e("jp-move", "camera", "Moving the camera", "move,movement,tracking,dolly,pan,slow,handheld,circle,drone",
  "One move in a clip, slow, with a reason: follow, reveal, or let go. Sideways with someone walking is the workhorse. A slow circle for a dance or a decision. Rise for hope. Still is a choice too - let them move instead. Two moves in one clip turn to soup, with a crew or with an AI model. Match the song: long moves in the verse, something bolder when the chorus opens. Don't creep into a face every time; it's the first thing everyone does.")
e("jp-light", "look", "Light and time of day", "light,time,day,night,sunset,morning,colour,mood,weather",
  "Say the hour in every scene and only let time go forwards: grey morning, hard noon, long gold afternoon, blue dusk, night with one lamp. The light tells us how it's going before anyone moves. Two scenes in a row that are one moment share the same words. Change the light at the turn of the song. Pick two main colours and one that appears only when it matters. Don't put sunset in the middle unless the story ends at night.")
e("jp-look", "look", "One look for each person", "clothes,wardrobe,look,costume,hair,continuity,same",
  "Give each character one set of clothes and one hairstyle for the whole video and write it down once: a yellow raincoat, short black hair, bare feet. It keeps them the same person from clip to clip, and it's how the audience finds them in a wide shot. Strong plain colours read best; small patterns shimmer. Different colours for two people. Change clothes only if the story is about the change, and then change them once.")
e("jp-place", "look", "Places that do some work", "place,location,set,locations,where,room,outside",
  "Three or four places are enough; come back to one and let it be different the second time. A place should make the action harder or stranger: an argument in a laundrette, a dance in an empty pool. Choose places with depth - a corridor, a street, a doorway - so the camera has somewhere to go. Use the places already in bitGen's Environments: they look the same in every scene. Say which part of it: the kitchen, by the window.")
e("jp-sing", "performance", "Singing on screen", "sing,singing,lipsync,performance,mouth,singer,lips,band",
  "Where there are words, someone may sing them: head up, face lit, mouth clear, waist up or closer, hardly turning. Don't cover it with a mic, a hand or hair. Where there are no words, keep the mouths shut and let something happen - instrumental parts are where story lives. You don't have to sing every line: the chorus sung and the verses acted works nicely. A singer walking away from us can't be singing.")
e("jp-ai", "AI video", "Writing for AI video", "ai,model,generate,render,clip,prompt,bitgen,video,works",
  "Each clip is made on its own, so say everything that must be the same, every time: who, wearing what, where, what light. Easy for it: walking, turning, dancing, wind, water, light, a slow camera. Hard: crowds doing different things, small hands doing fiddly work, writing on signs, someone passing behind another, many people hugging. Start each clip already in the action. Say what IS there, not what isn't. One action, one move, one mood.")
e("jp-cut", "editing", "Writing for the cut", "cut,edit,editing,transition,match,rhythm,beat",
  "Think about the picture you leave on and the one you arrive at: a door closes, a book opens. Big to small, bright to dark, left to right and on to the right again. Carry one thing across - a colour, a hand, a direction. Cut on the first beat of a part of the song, not in the middle of a word. In the chorus the pictures can change more; in the verse let them breathe. A video needs one place where nothing moves, so the rest feels like movement.")
e("jp-funny", "concepts", "Funny, strange and low budget", "funny,comedy,weird,cheap,budget,simple,humour",
  "Funny comes from someone taking a silly thing very seriously: a man training for a race against his dog. Set the rule in the first scene, break it once at the bridge. Strange works if everything else is ordinary. One person, one room and one good idea beats ten places. Give the joke to the picture and leave the song alone. End a beat before they expect it.")
e("jp-ending", "structure", "Endings", "ending,end,last,final,close,twist,finish",
  "The last picture answers the first: she arrived with a suitcase, she leaves without it. Don't explain. A small surprise that was there all along beats a twist from nowhere. Let the song run out over one long shot pulling away. If you don't know the ending, you don't know the story yet - write that scene first and work backwards.")
e("jp-check", "rewriting", "Reading it back", "check,rewrite,improve,better,feedback,fix,review",
  "Read only the actions, top to bottom: is that a story? Count the close-ups. Any two scenes in the same place doing the same thing? Out. Does time only go forwards? Does the chorus look bigger than the verse? Is there one picture I'd put on the poster? Say each scene in one breath; if I run out, there's too much in it. Then take out the scene I'm proudest of and see if anyone would miss it.")
e("jp-team", "care", "Who does what, and staying original", "team,leslie,jason,kevin,rights,copy,original,credit,homage",
  "The songwriter gives me the words and the feeling, the creative director says what the project looks like, I write what happens, the designer makes the cover. I don't copy a real video scene for scene, and I don't put a famous film's characters or costumes in. 'Like' a director means their patience or their colours. Real people only if they're in the project and happy about it. If a song isn't ours, using it needs its owner's permission.")
e("jp-bitgen", "bitGen", "From script to video in bitGen", "bitgen,storyboard,board,make,render,song,timeline,workflow,how",
  "Load the song on the StoryBoard: it's cut into scenes there, and I write one for each. My script goes onto the board with a button; the writer there turns each scene into a full shot prompt, with the characters' looks and the places. Read it, change a scene's words if you like, then press play on one scene first before doing them all. Rendered scenes land on the Timeline under the song. Ask me to change any scene by its number and I'll hand back the script.")

open("scriptwriting.kind", "w", encoding="utf-8").write(
    "# 3.533.0 knowledge pack: Jesse Paul's working notes as a music video scriptwriter - written 24 Dec 2026\n"
    + "# id<TAB>status<TAB>topic<TAB>keywords (only 'ok' is believed - lib/characterMind.js)\n"
    + "".join(f"{i}\tok\t{t}\t{kws(k, ti)}\n" for i, t, ti, k, _x in E))
open("scriptwriting.know", "w", encoding="utf-8").write(
    "".join(f"## {i} | {t} | {ti}\n_{D}_\n{x}\n---\n" for i, t, ti, _k, x in E))
print(len(E), "entries")
