// All scripted text. Lines: { who, mood, text, highlight?, go?, choices? }.
// Tokens: {name} {party} {quest} {points} {rank} {list} {guild} are filled in at runtime.
// Anything marked [PLACEHOLDER] is draft text waiting to be personalized by the Guild Master.

import { GUILD } from './guild.js';

// Opening letter shown before registration.
export const INVITATION = {
  seal: 'Break the seal',
  heading: 'By Order of the Guild',
  paragraphs: [
    'Esteemed Adventurer,',
    `It has come to the attention of the ${GUILD.name} that you may be uncommonly well suited to a life of questing at our Guild.`,
    'Quests, rewards, and glory await! Though admittedly mostly just the quests and rewards.',
    'You are hereby invited to register as an official adventurer. Bring snacks.',
  ],
  signature: `Signed, the ${GUILD.master}`,
  button: 'Accept the Invitation',
};

export const DIALOGUE = {
  registrationIntro: [
    { who: 'mira', mood: 'happy', text: `Welcome to the ${GUILD.name}! Please, come in. Mind the pile of paperwork.` },
    { who: 'mira', mood: 'wink', text: "I'm Mira Brightdesk, your guild receptionist! It is so nice to meet you." },
    { who: 'paige', mood: 'neutral', text: "Paige Turner. Also a receptionist. Yes, I have heard the joke. No, it is not still funny. Never was." },
    { who: 'paige', mood: 'neutral', text: `Welcome to the ${GUILD.name}, ${GUILD.tagline.toLowerCase()}. And yes, that is the official motto.` },
    { who: 'mira', mood: 'happy', text: 'Fill out this registration form and we will get you an adventurer card!' },
  ],
  registrationDone: [
    { who: 'mira', mood: 'surprised', text: '{name} of {party}! What a wonderful name. I mean both of them.' },
    { who: 'paige', mood: 'smug', text: 'The ink is dry. There is no going back. Welcome to the guild.' },
    { who: 'mira', mood: 'happy', text: 'Let me show you around. It will only take a moment!' },
  ],

  // Tutorial. `go` navigates, `highlight` spotlights an element.
  tutorial: [
    { who: 'mira', mood: 'happy', text: 'First, the Quest Board! This is where new requests are posted.', go: '#/board' },
    { who: 'mira', mood: 'wink', text: 'Every note is a quest. Tap one to read the details, and Accept it when you are ready.', highlight: '#screen' },
    { who: 'paige', mood: 'neutral', text: 'Not every quest is on the board at once. Finish some, and more will turn up. We call this "pacing".', highlight: '#tab-board' },
    { who: 'mira', mood: 'happy', text: 'Quests you accept move to Active Quests.', go: '#/active', highlight: '#tab-active' },
    { who: 'mira', mood: 'think', text: 'When a quest is done, press Turn In. Then the Guild Master must verify it in person.' },
    { who: 'paige', mood: 'smug', text: `The ${GUILD.master} will press and hold the wax seal. It is very official. It is also the only way to get paid.` },
    { who: 'mira', mood: 'happy', text: 'Finished quests go to the Completed Quests ledger. Some can be repeated for a small bonus!', go: '#/completed', highlight: '#tab-completed' },
    { who: 'mira', mood: 'happy', text: 'This is your Registration Card!', go: '#/card', highlight: '#screen' },
    { who: 'mira', mood: 'wink', text: 'It shows your name, your party, your rank, and your guild points. Total Earned decides your rank and which quests unlock.' },
    { who: 'paige', mood: 'neutral', text: '"Available" points are separate. Those are for spending at Dolgrim\'s shop. Do not ask what is in his bag. He will not tell you.' },
    { who: 'mira', mood: 'happy', text: 'That is the Shop! Dolgrim sells set rewards, and he keeps a Grab Bag of surprises.', go: '#/shop', highlight: '#tab-shop' },
    { who: 'mira', mood: 'happy', text: 'Everything you earn or buy lands in Rewards. Balances like art supply money go on your Tracker, and bigger rewards wait in the Vault.', go: '#/rewards', highlight: '#tab-rewards' },
    { who: 'mira', mood: 'surprised', text: 'Oh, and sometimes special requests appear out of nowhere. Keep an eye out!' },
    { who: 'paige', mood: 'wink', text: 'Your first request is already on the board. Try not to lose it.', go: '#/board' },
  ],

  installTip: [
    { who: 'narrator', mood: 'neutral', text: 'Tip: you can add the guild to your home screen! In your browser menu, choose "Add to Home screen" or "Install app".' },
  ],

  abandonAsk: [
    { who: 'mira', mood: 'surprised', text: 'Return {quest} to the board? You can pick it up again later.', choices: [{ label: 'Yes, return it', value: 'yes' }, { label: 'Keep it', value: 'no' }] },
  ],
  abandonDone: [
    { who: 'paige', mood: 'neutral', text: 'Noted. The quest has been pinned back on the board.' },
  ],

  turnInNotYet: [
    { who: 'paige', mood: 'neutral', text: 'Take your time. The quest is not going anywhere. Unlike most of our adventurers.' },
  ],
  turnInTooEarly: [
    { who: 'paige', mood: 'neutral', text: 'The quest needs more time before it can be turned in. Please come back in {remaining}.' },
  ],
  turnInCancelled: [
    { who: 'mira', mood: 'neutral', text: 'No worries. Come back when the Guild Master is ready.' },
  ],
  newQuests: [
    { who: 'paige', mood: 'neutral', text: 'New requests have been posted: {list}.' },
  ],

  // Dolgrim's shop. The intro plays on the first visit only.
  shopIntro: [
    { who: 'dolgrim', mood: 'neutral', text: "Hm. A customer. Don't touch anything." },
    { who: 'dolgrim', mood: 'smug', text: `Name's Dolgrim, quartermaster of the ${GUILD.name}. I sell what the ${GUILD.master} lets me sell.` },
    { who: 'dolgrim', mood: 'neutral', text: 'Spend your Available points on the wares: small, medium, large. What you see is what you get.' },
    { who: 'dolgrim', mood: 'wink', text: "Or try the Grab Bag. A pull costs less than it ought to, and the prizes are better on average. Not that I'd know. I never look." },
    { who: 'dolgrim', mood: 'think', text: 'Art supplies, snacks, massage time and the like go on your Tracker in the Rewards tab. Take from it whenever you use them. I trust you. Mostly.' },
    { who: 'dolgrim', mood: 'neutral', text: `Anything bigger goes in your Vault, also in Rewards. When you are ready to cash one in, the ${GUILD.master} has to seal it. Rules are rules.` },
  ],
  redeemVerify: [
    { who: 'dolgrim', mood: 'neutral', text: `Cashing it in, are we? Hand the ${GUILD.master} the device. Press and hold the seal.` },
  ],
  redeemCancelled: [
    { who: 'dolgrim', mood: 'neutral', text: 'Fine. It will keep. It is not going anywhere.' },
  ],
  redeemDone: [
    { who: 'dolgrim', mood: 'happy', text: 'Sealed and settled. Enjoy it.' },
  ],
  awardVerify: [
    { who: 'mira', mood: 'surprised', text: `Oh! The ${GUILD.master} has noticed something worth rewarding outside the quest board! Hand over the device. Press and hold the seal.` },
  ],
  awardDone: [
    { who: 'mira', mood: 'happy', text: 'Noted in the ledger, {name}! Good deeds count, quest or no quest.' },
  ],

  // Seasonal greetings. 
  xmas: [
    { who: 'mira', mood: 'happy', text: 'Happy Winter Festival, {name}! Isn\'t the guild hall lovely?' },
    { who: 'paige', mood: 'smug', text: 'I have been forced to wear this hat. I want it on record.' },
    { who: 'mira', mood: 'wink', text: 'A special festival request has been posted to the board as part of the Winter Festival, be sure to check it out!' },
  ],
  birthday: [
    { who: 'mira', mood: 'surprised', text: '{name}! There you are! Everyone, she\'s here!' },
    { who: 'paige', mood: 'smug', text: 'The entire guild has been hiding behind the counter for an hour. Happy birthday.' },
    { who: 'mira', mood: 'happy', text: 'Happy Birthday, {name}! A very special request has just arrived for you. Take a look at the board, and have a wonderful day!' },
  ],
};

// Pools for text that repeats a lot. Each pool is a list of scenes, and each scene is a list of lines.
// One scene is picked at random each time (never the same one twice in a row; see js/variety.js).
// Add or remove scenes freely. Tokens: {name} {party} {quest} {points} {rank}.
const yesNo = [{ label: 'Yes!', value: 'yes' }, { label: 'Not yet...', value: 'no' }];

export const VARIANTS = {
  // Mira or Paige asks whether the quest is done. Every scene needs the yes/no choices.
  turnInAsk: [
    [{ who: 'mira', mood: 'happy', text: 'Ah, you are back! Have you completed {quest}?', choices: yesNo }],
    [{ who: 'paige', mood: 'neutral', text: 'You look like someone who has finished {quest}. Or someone about to fib to me. Which is it?', choices: yesNo }],
    [{ who: 'mira', mood: 'wink', text: 'Is that the look of a job well done? Have you completed {quest}?', choices: yesNo }],
    [{ who: 'mira', mood: 'think', text: 'Let me check my notes... {quest}. Is it all done?', choices: yesNo }],
  ],
  // Before the seal is pressed.
  turnInVerify: [
    [
      { who: 'mira', mood: 'think', text: `This requires the ${GUILD.master}'s personal verification.` },
      { who: 'paige', mood: 'smug', text: `Hand the ${GUILD.master} the device. Press and hold the seal. Do not let go early.` },
    ],
    [
      { who: 'paige', mood: 'neutral', text: `Official procedure. The ${GUILD.master} has to see this with their own eyes.` },
      { who: 'mira', mood: 'happy', text: 'Pass over the device, then press and hold the seal. Steady now!' },
    ],
    [
      { who: 'mira', mood: 'wink', text: 'Now for the best part: the seal!' },
      { who: 'paige', mood: 'smug', text: `Give the ${GUILD.master} the device and hold that seal until it is done. Letting go early voids the warranty.` },
    ],
  ],
  // After a regular quest is turned in. The last quest of each chain has its own lines (QUEST_FINALE).
  questComplete: [
    [{ who: 'mira', mood: 'happy', text: 'Quest complete! You earned {points} guild points.' }],
    [{ who: 'mira', mood: 'happy', text: 'Another one for the books! +{points} guild points for {name}.' }],
    [{ who: 'paige', mood: 'smug', text: 'That is {points} points. I suppose that was acceptable work.' }],
    [{ who: 'mira', mood: 'surprised', text: 'You did it! {points} guild points are yours!' }],
    [{ who: 'paige', mood: 'neutral', text: 'Stamped, filed and paid: {points} guild points. The paperwork is almost enjoyable when you do it right.' }],
  ],
  repeatComplete: [
    [{ who: 'mira', mood: 'happy', text: 'Another successful run! +{points} guild points.' }],
    [{ who: 'mira', mood: 'wink', text: 'Back for more? Good. +{points} guild points.' }],
    [{ who: 'paige', mood: 'neutral', text: 'Again? You will wear out the stamp. +{points} guild points.' }],
    [{ who: 'mira', mood: 'happy', text: 'Practice makes progress! +{points} more points.' }],
  ],
  // When a turn-in raises the rank. Ranks with their own lines (RANK_FINALE) use those instead.
  rankUp: [
    [
      { who: 'mira', mood: 'surprised', text: 'Wait... your rank has changed!' },
      { who: 'paige', mood: 'surprised', text: 'Congratulations, {name}. You are now {rank} rank. I am only slightly impressed.' },
      { who: 'mira', mood: 'happy', text: 'We will update your card right away!' },
    ],
    [
      { who: 'paige', mood: 'surprised', text: 'Hold on. The ledger says... yes. {name}, you have reached {rank} rank.' },
      { who: 'mira', mood: 'happy', text: 'Congratulations! I am updating your card as we speak!' },
    ],
    [
      { who: 'mira', mood: 'surprised', text: 'Oh! Oh! Paige, look at the numbers!' },
      { who: 'paige', mood: 'smug', text: 'I see them. {rank} rank. Do not let it go to your head, {name}.' },
      { who: 'mira', mood: 'wink', text: 'It is absolutely going to go to their head.' },
    ],
  ],
};

// Dedicated completion lines, keyed by quest id (the last quest of each chain). They replace the random
// pool the first time the quest is turned in.
export const QUEST_FINALE = {
  'food-05': [
    { who: 'mira', mood: 'surprised', text: 'A full homemade dinner! The whole guild hall smells amazing, {name}!' },
    { who: 'paige', mood: 'smug', text: 'I had a second helping. Do not tell anyone. I have a reputation to protect.' },
    { who: 'mira', mood: 'happy', text: 'The Cooking Path is complete! +{points} guild points, and a reward that is something special.' },
  ],
  'art-05': [
    { who: 'mira', mood: 'surprised', text: 'Land, sky and sea! The Bestiary has never looked so good, {name}.' },
    { who: 'paige', mood: 'smug', text: 'I have framed the sea one. It is staying in the lobby. No, you cannot have it back.' },
    { who: 'mira', mood: 'happy', text: 'The Art Path is complete! +{points} guild points, and a reward that is something special.' },
  ],
  'trek-04': [
    { who: 'mira', mood: 'surprised', text: 'It is booked! The Grand Expedition is officially on the map, {name}!' },
    { who: 'paige', mood: 'smug', text: 'I have updated the guild atlas. In pen. That is how serious this is.' },
    { who: 'mira', mood: 'happy', text: 'The Journey Path is complete! +{points} guild points, and a reward that is something special.' },
  ],
  'watch-05': [
    { who: 'mira', mood: 'surprised', text: 'What a council! The snacks were excellent and the show and tell was even better!' },
    { who: 'paige', mood: 'smug', text: 'I took notes. Several creators are now on my list. Do not repeat that.' },
    { who: 'mira', mood: 'happy', text: 'The Content Path is complete! +{points} guild points, and a reward that is something special.' },
  ],
};

// Dedicated rank-up lines, keyed by rank id. Add more ranks here when they deserve a moment.
export const RANK_FINALE = {
  adamantite: [
    { who: 'mira', mood: 'surprised', text: 'Wait... that is the highest rank the guild has ever recorded!' },
    { who: 'paige', mood: 'surprised', text: 'Adamantite. I had to find the stamp for it. It was at the bottom of a locked drawer.' },
    { who: 'mira', mood: 'happy', text: '{name}, you are a Hero of the Realm!' },
    { who: 'paige', mood: 'smug', text: 'I am... genuinely impressed. Write that down, Mira. Then never show it to anyone.' },
  ],
};

// Random lines for returning visits. Tokens: {name} {party}.
export const QUIPS = {
  welcomeBack: [
    { who: 'mira', mood: 'happy', text: 'Welcome back, {name}! The board has been very quiet without you.' },
    { who: 'paige', mood: 'neutral', text: 'Oh, you are back, {name}. Mira has been refreshing the door all day.' },
    { who: 'mira', mood: 'wink', text: 'Party {party} returns! Quests await!' },
    { who: 'paige', mood: 'smug', text: 'The Guild has not burned down since you left. Barely.' },
  ],
  boardEmpty: [
    { who: 'paige', mood: 'neutral', text: 'Nothing new on the board. Finish some quests and more will turn up.' },
    { who: 'mira', mood: 'think', text: 'The board is empty for now. Maybe check your Active Quests?' },
  ],
  shopVisit: [
    { who: 'dolgrim', mood: 'neutral', text: 'Browse all you like. Looking is free. Touching costs extra.' },
    { who: 'dolgrim', mood: 'smug', text: 'Back again, {name}? Good. The shelves were getting lonely.' },
    { who: 'dolgrim', mood: 'think', text: "Coin in your pocket and a gleam in your eye. I know that look." },
    { who: 'dolgrim', mood: 'wink', text: "The bag's been rattling all morning. I think it likes you." },
  ],
  shopBought: [
    { who: 'dolgrim', mood: 'happy', text: 'Pleasure doing business. It is all yours.' },
    { who: 'dolgrim', mood: 'smug', text: 'A fine choice. I would have haggled, but you did not let me.' },
    { who: 'dolgrim', mood: 'neutral', text: 'Sold. Do not lose the receipt. It is not a real receipt.' },
  ],
  // What Dolgrim says about a prize, keyed by rarity.
  drawReaction: {
    common: [
      { who: 'dolgrim', mood: 'neutral', text: 'Hm. It was at the top of the bag. Not my fault.' },
      { who: 'dolgrim', mood: 'flustered', text: 'A small one. The bag is warming up.' },
    ],
    uncommon: [
      { who: 'dolgrim', mood: 'happy', text: 'Not bad. Not bad at all.' },
      { who: 'dolgrim', mood: 'smug', text: 'A decent pull. I have seen worse. Frequently.' },
    ],
    rare: [
      { who: 'dolgrim', mood: 'surprised', text: 'Well, I will be a gnome\'s uncle! That is a good one!' },
      { who: 'dolgrim', mood: 'happy', text: 'A rare one! I did not touch the bag. I swear.' },
    ],
    legendary: [
      { who: 'dolgrim', mood: 'surprised', text: 'By my beard! A LEGENDARY! Somebody stamp something!' },
      { who: 'dolgrim', mood: 'happy', text: 'Forty years in this trade and I have seen that twice. Congratulations, {name}.' },
    ],
  },
  drawLimit: [
    { who: 'dolgrim', mood: 'neutral', text: 'That is enough pulls for one day. The bag needs its rest. So do I.' },
  ],
};
