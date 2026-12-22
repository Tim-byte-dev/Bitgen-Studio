// bitGen Studio — lib/trainSubjects.js (3.515.0): WHAT A LORA LEARNS - not only a character.
// Tim (23 Dec): "other loras should be able to be made too, not just character loras, save datasets for non character models in
// root/datasets/data set name". A job's settings.subject = one of these ("" = a job from before 3.515.0, or something else). It decides:
//   caption  what ✨ asks the captioner. A caption names what may CHANGE from picture to picture; what is the same in all of them - the thing
//            it learns - is left to the trigger word. So a style's captions never say the style, a product's never its design.
//   samples  the sample prompts a new job starts with     tip  which pictures, how many
// A new job's pictures live in <app>/datasets/<name>/ (a ds: dataset - lib/trainSets.js), a character's stay with the character. Pure.
"use strict";
const END = " One plain sentence, no preamble.";
const L = [
  { id: "character", label: "🧑 A character - a person or animal", caption: "Write a training caption for this picture. Say what the person or animal wears and does, the pose, how close the camera is, the setting and the light. Do not describe their face, hair or body.",
    samples: ["[trigger] portrait, soft window light", "[trigger] full body, standing in a park, daylight", "[trigger] laughing at a cafe table, evening"], tip: "15 - 40 pictures of the same one: close and full length, different clothes, places and light." },
  { id: "style", label: "🎨 A style - a look, an artist's hand, a film stock", caption: "Write a training caption for this picture. Say only what is in it: the subjects, what they do, the place. Do not mention the art style, the medium, the technique, the colours, the mood or the quality.",
    samples: ["[trigger], a woman reading by a window", "[trigger], a small town street in the rain", "[trigger], a bowl of fruit on a table", "[trigger], a mountain lake at dawn"], tip: "20 - 60 pictures in the one look, of many different things (people, places, objects) - so it learns the look and not a subject." },
  { id: "object", label: "📦 An object - a product, a prop, a logo", caption: "Write a training caption for this picture of an object. Name the kind of object in one or two words, then say where it is, what is around it, the camera angle and the light. Do not describe its design, shape, colours, material or any text on it.",
    samples: ["[trigger] on a white table, studio light", "[trigger] held in a hand, outdoors", "[trigger] from the side, close-up"], tip: "10 - 30 pictures of the same thing: every side, near and far, different backgrounds." },
  { id: "clothing", label: "👗 Clothing - a garment, an outfit", caption: "Write a training caption for this picture of a garment. Name the kind of garment in one or two words, then say who wears it or how it is laid out, the pose, the setting and the light. Do not describe its colour, cut, pattern or material.",
    samples: ["a woman wearing [trigger], full length, standing in a street", "a man wearing [trigger], studio light", "[trigger] on a hanger, plain wall"], tip: "10 - 30 pictures of the same garment: worn by different people, front, side and back." },
  { id: "place", label: "🌍 A place - a room, a building, a landscape", caption: "Write a training caption for this picture of a place. Say the time of day, the weather or light, the camera angle and any people or things that would not always be there. Do not describe the place itself.",
    samples: ["[trigger], wide view, daylight", "[trigger] at night, lamps on", "a woman walking through [trigger], evening light"], tip: "15 - 40 pictures of the same place: every direction, near and wide, day and night." },
  { id: "vehicle", label: "🚗 A vehicle or machine", caption: "Write a training caption for this picture of a vehicle or machine. Name its kind in one or two words, then say where it is, whether it moves, the camera angle, the weather and the light. Do not describe its shape, colour or details.",
    samples: ["[trigger] parked in a street, daylight", "[trigger] driving on a coast road, sunset", "[trigger] from behind, close-up"], tip: "15 - 40 pictures of the same one: front, sides, back, inside, moving and still." },
  { id: "motion", label: "🏃 A pose or a movement", caption: "Write a training caption for this picture. Say who is in it, what they wear, the setting, the camera angle and the light. Do not describe the pose or what they are doing.",
    samples: ["a woman [trigger] in a park, daylight", "a man in a suit [trigger] on a stage", "a girl [trigger] on a beach, sunset"], tip: "15 - 40 pictures of different people in the same pose; for a movement: short clips and a video model." },
  { id: "effect", label: "✨ An effect or an idea - glitch, smoke, a framing", caption: "Write a training caption for this picture. Say the subject, the setting, the camera angle and the light, as if the special effect in it were not there. Do not mention the effect.",
    samples: ["[trigger], portrait of a woman", "[trigger], a city street at night", "[trigger], a car on a road"], tip: "15 - 50 pictures that all have it, on very different subjects." },
];
const of = (id) => L.find((s) => s.id === id) || null;
const clean = (id) => (of(id) ? id : "");
/** the captioner's question for a job ("" = the general one, lib/trainSets.js PROMPT) */
const ask = (id) => (of(id) ? of(id).caption + END : "");
const samples = (id) => (of(id) ? of(id).samples.slice() : null);
/** the character editor's 🎓: a thing of theirs -> what it is */
const ofNote = (f) => (!f || f === "self" ? "character" : /ward|cloth|wear|outfit/i.test(f) ? "clothing" : /home|room|place/i.test(f) ? "place" : /action|pose/i.test(f) ? "motion" : "object");
module.exports = { LIST: L, of, clean, ask, samples, ofNote };
