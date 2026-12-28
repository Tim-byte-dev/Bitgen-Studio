// bitGen Studio — lib/likenessData.js (3.564.0): the words of the 🪞 LIKENESS experiment (lib/likeness.js) - bitGen's own, written for it.
//   TOPICS     the interview: [{id, t, m: [main questions]}] - a life told in the person's own words. The first `short` of each topic make the half-hour one
//   QUESTIONS  the held-back questions: [{id, g, q, o: [answers], s?}] - what a person WOULD DO; never part of the interview. s = the answers are steps
//              of one ladder, so "one step off" is nearer than "at the other end"
//   GROUPS     what they are about
"use strict";
const TOPICS = [
  { id: "life", t: "Your life so far", m: ["Tell me the story of your life - from where you grew up to where you are now. Take your time, and leave out what you like.", "What was your home like when you were ten? Who was in it, and what did a normal evening look like?", "Was there a time when your life could have gone quite another way? What happened?", "Which years were the best so far, and which were the hardest? What got you through?"] },
  { id: "people", t: "The people in it", m: ["Who are the people that matter most to you now? Tell me about one of them.", "How did you meet your closest friend, or your partner? What do they put up with in you?", "Think of the last time you fell out with somebody. What was it about, and how did it end?", "Who made you who you are, and what did you take from them - good or bad?"] },
  { id: "work", t: "Work", m: ["What work have you done in your life, and what was each job like?", "Tell me about a piece of work you are proud of. What did you do when it got hard?", "What does a day look like when you work on something you love? And one when you do not?", "Tell me about a boss, a teacher or a customer you could not stand. What did you do about it?"] },
  { id: "making", t: "What you make and know", m: ["What are you good at? How did you learn it?", "What have you tried to learn and given up? Why?", "When you do not know how something works, what do you do first?", "What could you talk about for an hour? Tell me the start of that hour."] },
  { id: "money", t: "Money", m: ["How was money when you grew up, and how do you think about it now?", "What is the best and the worst thing you ever spent money on?", "Have you ever taken a real risk with money or work? How did it go?"] },
  { id: "days", t: "Your days", m: ["Take me through yesterday, from getting up to going to bed.", "What do you do when nobody needs anything from you?", "What does your home look like right now? What would you be embarrassed about?", "What do you eat, watch, listen to? What did you like at twenty and not any more?"] },
  { id: "flaws", t: "Your weak sides", m: ["What do people complain about in you? Are they right?", "What do you keep putting off?", "Tell me about a mistake you made more than once.", "What makes you lose your temper, and what are you like then?", "When were you wrong about something important? What changed your mind?"] },
  { id: "right", t: "Right and wrong", m: ["Tell me about a time you did the right thing though it cost you something.", "Have you ever told a lie you still think was right?", "What do you find unfair in the world around you? Do you do anything about it?", "What would you never do, whatever you were paid?"] },
  { id: "health", t: "Ups and downs", m: ["What do you do on a bad day?", "What are you afraid of? You may keep it small.", "What makes you laugh? Tell me something that did, lately."] },
  { id: "world", t: "The world", m: ["Where have you lived or travelled, and what did you bring home from there - in your head?", "What has got better in your lifetime, and what has got worse?", "How do you feel about new technology coming into people's lives?"] },
  { id: "ahead", t: "What comes next", m: ["What do you want to have done in five years?", "What would you do if money did not matter any more?", "What would you tell yourself at eighteen?"] },
  { id: "words", t: "The way you talk", m: ["Explain to me, as you would to a friend in a pub, what you are working on at the moment.", "Somebody sends you a message: \"Sorry, I forgot our appointment today.\" What do you write back, word for word?", "What do you say when something goes wrong? And when something finally works?", "Is there anything I did not ask that one has to know to understand you?"] },
];
const GROUPS = { money: "Money and risk", work: "Work", people: "People", days: "Everyday", react: "How I react", out: "Outlook" };
const Q = (g, list) => list.map(([q, o, s], i) => ({ id: g + (i + 1), g, q, o, s: !!s }));
const NEVER = ["Never", "Hardly ever", "Now and then", "Often", "Nearly always"], AGREE = ["No, not at all", "Rather not", "Half and half", "Rather yes", "Yes, completely"];
const QUESTIONS = [].concat(
  Q("money", [
    ["You may have $50 now, or $80 in three months. Which do you take?", ["$50 now", "$80 in three months"]],
    ["A coin is thrown: heads you win $200, tails you lose $100. You may play once. Do you?", ["Yes", "No"]],
    ["You find a wallet with $300 and a name in it, nobody saw you. What do you do?", ["Look the person up and bring it back myself", "Hand it in at a shop or the police", "Hand it in, but keep a little", "Leave it where it is", "Keep the money"]],
    ["You are given $100 to share with a stranger you will never meet. How much do you give?", ["Nothing", "About $10", "About $30", "Half", "More than half"], 1],
    ["You get $5,000 you did not expect. Where does most of it go?", ["Bills or debts", "Savings", "Tools or equipment for what I do", "Family or friends", "Something for fun"]],
    ["You need a new phone. Which do you buy?", ["The cheapest that does the job", "A used good one", "A new one in the middle", "The best there is", "None, the old one is repaired"]],
    ["A friend asks to borrow $500. What do you do?", ["Lend it", "Give it and do not expect it back", "Lend a smaller amount", "Find an excuse", "Say no straight"]],
    ["Do you look at the price of each thing when you do the weekly shopping?", NEVER, 1],
    ["You could be sure of a small income all your life, or have a one in four chance of a very big one. What do you take?", ["The sure small one", "The chance"]],
    ["You notice that the shop charged you $20 too little. You are already at home. What do you do?", ["Go back and pay", "Pay it next time I am there", "Nothing"]],
  ]),
  Q("work", [
    ["A job is nearly done and works. Another day would make it beautiful. What do you do?", ["Hand it over as it is", "Take the day", "Hand it over and make it beautiful later", "Ask what the others want"]],
    ["You have to learn something hard. How do you start?", ["Read or watch everything about it first", "Try it at once and look things up on the way", "Ask somebody who knows", "Take a course"]],
    ["Somebody criticises a thing you made, and they have a point. What is the first thing you do?", ["Explain why it is like that", "Ask them more about it", "Change it at once", "Say thanks and think about it alone", "Feel hurt and leave it for a while"]],
    ["What would you rather be?", ["The one who has the idea", "The one who builds it", "The one who brings it to people", "The one who keeps everything running"]],
    ["Three things are waiting. Which one do you do first?", ["The most urgent", "The one I like best", "The quickest", "The hardest", "Whichever I happen to look at"]],
    ["A rule at work makes no sense to you. What do you do?", ["Follow it", "Follow it and complain", "Work round it quietly", "Get it changed", "Ignore it"]],
    ["How many of the things you start do you finish?", ["Few", "Less than half", "About half", "Most", "Nearly all"], 1],
    ["You work with others. How do you like it best?", ["Alone, and show it at the end", "With one other person", "In a small team", "In a big team"]],
    ["It is late, you are tired and the problem is not solved. What do you do?", ["Stop and sleep", "Another half hour, then stop", "Go on until it works"]],
    ["You are offered twice the pay for work that bores you. Do you take it?", ["Yes", "For a year or two, then leave", "No"]],
  ]),
  Q("people", [
    ["Can most people be trusted?", AGREE, 1],
    ["At a party where you know nobody, what do you do?", ["Start talking to people", "Wait until somebody talks to me", "Stay near the food or the music", "Leave early", "I would not go"]],
    ["A friend wears something that looks awful and asks what you think. What do you say?", ["That it looks awful", "Something kinder that is still true", "That it looks fine", "A joke"]],
    ["You are right and the other one does not see it. What do you do?", ["Go on until they see it", "Say it once and leave it", "Show them something that proves it", "Let them believe what they like without a word"]],
    ["Somebody pushes in front of you in a queue. What do you do?", ["Say something, politely", "Say something, sharply", "Grumble so that they hear it", "Nothing"]],
    ["A neighbour asks for help on the one day you wanted for yourself. What do you say?", ["Yes, of course", "Yes, but only for an hour", "Another day", "No"]],
    ["How often do you call or write to somebody just to hear how they are?", NEVER, 1],
    ["A friend has let you down badly and says sorry. What then?", ["It is forgotten", "Forgiven, but I am careful from then on", "It takes a long time", "That was it"]],
    ["You hear a story about a colleague that is not nice and may not be true. What do you do?", ["Ask that colleague", "Keep it to myself", "Tell one person", "Say that I do not want to hear it"]],
    ["Who do you ask first when you have a serious problem?", ["My partner or family", "A friend", "Somebody who knows the subject", "The internet or an AI", "Nobody, I work it out alone"]],
  ]),
  Q("days", [
    ["You have a free Saturday and no plans. What is it most likely to be?", ["Working on a project of mine", "Out in nature or sport", "With family or friends", "Films, games or reading", "Things in the house that have to be done"]],
    ["When do you arrive for an appointment at ten?", ["A quarter to, or before", "A few minutes before", "At ten", "A few minutes late", "It depends on the day"]],
    ["What does your desk or workbench look like?", ["Tidy, always", "Tidy at the end of the day", "A mess I know my way in", "A mess"], 1],
    ["You buy a thing that has to be put together. What do you do with the instructions?", ["Read them first", "Look at the pictures", "Start, and read them when I am stuck", "I never look at them"], 1],
    ["You choose something to eat in a restaurant you know. What do you order?", ["What I always have", "Something I have not tried yet", "What the others have", "What is on special"]],
    ["Music while you work?", ["No, quiet", "Yes, without singing", "Yes, anything", "The radio or a podcast"]],
    ["When is your head at its best?", ["Early morning", "Late morning", "Afternoon", "Evening", "In the night"], 1],
    ["A film bores you after half an hour. What do you do?", ["Watch it to the end", "Stop", "Do something else on the side", "Fall asleep"]],
    ["You are ill, but not very. What do you do?", ["Go on as usual", "Do less", "Go to bed", "See a doctor"]],
    ["How often do you read or watch the news?", ["Never", "Now and then", "Once a day", "Several times a day"], 1],
  ]),
  Q("react", [
    ["The computer crashes and an hour's work is gone. What is the first thing you do?", ["Swear", "Laugh", "Start again at once", "Take a break", "Find out why, so that it does not happen again"]],
    ["You notice in the middle that your plan does not work. What do you do?", ["Look for a way to save it", "Start again from the beginning", "Leave it for a while", "Ask for help"]],
    ["How long are you angry after an argument?", ["Minutes", "An hour or two", "Until the next day", "Days", "Longer"], 1],
    ["You were wrong, and somebody else saw it. What do you do?", ["Say so at once", "Say so when they ask", "Explain how it came about", "Change the subject"]],
    ["Somebody praises you in front of others. How is that?", ["I enjoy it", "Nice, but I pass it on to others", "I make a joke", "I wish they would stop"]],
    ["You have to give a speech tomorrow. How are you tonight?", ["Calm", "A little nervous", "Very nervous", "I look forward to it"]],
    ["A letter from an office looks like trouble. When do you open it?", ["At once", "The same evening", "In a few days", "When somebody reminds me"], 1],
    ["You promised something and no longer feel like it. What happens?", ["I do it, and gladly in the end", "I do it, and grumble", "I do it late", "I get out of it"]],
    ["A plan is changed at the last minute. What do you feel?", ["Fine, something new", "A little annoyed, then fine", "It spoils my day"], 1],
    ["You see an accident on the road with others already helping. What do you do?", ["Stop and ask whether I can help", "Call for help and drive on", "Drive on, others are there"]],
  ]),
  Q("out", [
    ["In ten years, will people like you live better or worse than now?", ["Much worse", "Rather worse", "About the same", "Rather better", "Much better"], 1],
    ["What decides more how a life turns out?", ["Mostly luck", "Rather luck", "Half and half", "Rather what one does", "Mostly what one does"], 1],
    ["An AI can do your work as well as you. What do you do?", ["Use it and do more", "Look for other work", "Go on as before", "Fight against it"]],
    ["Knowledge should be free for everybody, even what somebody worked hard for.", AGREE, 1],
    ["Would you rather be right or be liked?", ["Right", "Liked"]],
    ["Which of these would hurt most to lose?", ["My freedom to do things my way", "The people round me", "My health", "My things and my home", "My good name"]],
    ["A new thing comes out in a field you like. When do you have it?", ["On the first day", "After the first reports", "When it has got cheaper", "When the old one breaks"], 1],
    ["You can live one more year in any time. Which?", ["The past", "Now", "The future"]],
    ["Should one always tell the truth to somebody who is very ill?", AGREE, 1],
    ["What would you like people to say about you one day?", ["That I was kind", "That I made something that lasts", "That I was good at what I did", "That I was fun to be with", "That one could rely on me"]],
  ]));
module.exports = { TOPICS, GROUPS, QUESTIONS };
