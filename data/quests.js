// Quest definitions. This is the file to edit most.
//
// Quests whose reward still says [PLACEHOLDER] (the TBD default below) need a real reward from the
// Guild Master; the dev panel lists them. `placeholder: true` additionally shows a "draft" badge.
// Quest ids are permanent (saves refer to them): never rename or reuse an id.
//
// Fields: id, path (cooking|art|journey|content|side), category, difficulty (F..S flavor rank),
// title, description, reward { points, description }, prereqs { quests: [...], points: N },
// optional: repeat { points, cooldownDays, maxTimes }, duration { days, enforce },
// availableFrom / expiresAt ('YYYY-MM-DD' or 'YYYY-MM-DDTHH:mm', local time), secret: true.

const TBD = '[PLACEHOLDER] A reward from the Guild Master (details to be announced).';
// A reward can also say where it goes when the quest is turned in (see the Rewards tab):
//   credit('art', 10)  adds an amount to a tracker (ids are in data/shop.js, TRACKERS)
//   VAULT              adds a one-off item to the Vault, for the Guild Master to seal when redeemed
//                      (add `details: '...'` to show extra text, such as options to choose from)
// With neither, the reward is only shown in the turn-in celebration. Repeats give points only.
const reward = (points, description = TBD, extra = {}) => ({ points, description, ...extra });
const credit = (tracker, amount) => ({ credit: { tracker, amount } });
const VAULT = { vault: true };
const after = (...ids) => ({ quests: ids });

export const QUESTS = [
  // ---------------------------------------------------------------- Tutorial
  {
    id: 'intro-01', path: 'side', category: 'Special', difficulty: 'F',
    title: 'Your First Request',
    client: 'Mira Brightdesk',
    description: 'Every new adventurer must complete one small request to prove the paperwork works. Tell the Guild Master one thing you are looking forward to this week.',
    reward: reward(3, 'A small welcome treat from the Guild Master.'),
  },

  // ------------------------------------------------------------ Cooking Path
  {
    id: 'food-01', path: 'cooking', category: 'Gathering', difficulty: 'F',
    title: 'A Taste of the Unknown',
    description: 'A mysterious menu item has been spotted. Order a food you have never tried before.',
    reward: reward(4, "5 Minute Massage Voucher", credit('massage', 5)),
    prereqs: after('intro-01'),
  },
  {
    id: 'food-02', path: 'cooking', category: 'Crafting', difficulty: 'E',
    title: 'Bread for the Party',
    description: 'The party grows hungry. Bake a tasty treat and share it with the party!',
    reward: reward(8, "5 Minute Massage Voucher", credit('massage', 5)),
    prereqs: after('intro-01'),
  },
  {
    id: 'food-03', path: 'cooking', category: 'Crafting', difficulty: 'D', 
    title: 'The Elixir Brewer',
    description: 'Brew a new drink you have never made before, and share it with the party during a night of fun.',
    reward: reward(15, "10 Minute Massage Voucher", credit('massage', 10)),
    prereqs: after('food-01', 'food-02'),
  },
  {
    id: 'food-04', path: 'cooking', category: 'Crafting', difficulty: 'D',
    title: 'Forge a New Recipe',
    description: 'Decide on a new dish, then make an attempt at it with the party.',
    reward: reward(15, "10 Minute Massage Voucher", credit('massage', 10)),
    prereqs: after('food-01', 'food-02'),
  },
  {
    id: 'food-05', path: 'cooking', category: 'Crafting', difficulty: 'B',
    title: 'The Grand Feast',
    description: 'The final trial of the Cooking Path: prepare a full homemade dinner.',
    reward: reward(35, 'Legendary Grade Cooking Purchase', { ...VAULT, details: 'Your choice of Bakeware or a knife set. Decide which one before you redeem it!' }),
    prereqs: after('food-03', 'food-04'), 
  },

  // ---------------------------------------------------------------- Art Path
  {
    id: 'art-01', path: 'art', category: 'Crafting', difficulty: 'F',
    title: "The Apprentice's Lesson",
    description: 'Complete a tutorial or lesson on something you have not done before.',
    reward: reward(5, "$5 in Art Supply Purchases", credit('art', 5)),
    prereqs: after('intro-01'),
  },
  {
    id: 'art-02', path: 'art', category: 'Crafting', difficulty: 'F',
    title: 'Sketchbook of the Day',
    description: "Draw something you saw during your adventurer's day.",
    reward: reward(6, "$5 in Art Supply Purchases", credit('art', 5)),
    prereqs: after('art-01'),
  },
  {
    id: 'art-03', path: 'art', category: 'Exploration', difficulty: 'D',
    title: 'Vistas of the Realm',
    description: 'Draw a landscape. You must be satisfied with it before turning this quest in.',
    reward: reward(10, "$10 in Art Supply Purchases", credit('art', 10)),
    prereqs: after('art-02'),
  },
  {
    id: 'art-04', path: 'art', category: 'Exploration', difficulty: 'D',
    title: 'Architect of Wonders',
    description: 'Draw a fantasy cityscape. You must be satisfied with it before turning this quest in.',
    reward: reward(10, "$10 in Art Supply Purchases", credit('art', 10)),
    prereqs: after('art-02'),
  },
  {
    id: 'art-05', path: 'art', category: 'Hunting', difficulty: 'B',
    title: 'The Bestiary Trio',
    description: 'Create a trio of fantasy creatures: one land-based, one air-based, and one sea-based. You can choose the medium. You must be satisfied with them before turning this quest in.',
    reward: reward(30, "Mystery Art Supply Box"),
    prereqs: after('art-03', 'art-04'),
  },

  // ------------------------------------------------------------ Journey Path
  {
    id: 'trek-01', path: 'journey', category: 'Exploration', difficulty: 'F',
    title: 'The Daily Patrol',
    description: 'Walk every day for 3 days. Turn in when you are done.',
    reward: reward(4, "$5 in REI (or equivalent) purchases", credit('outdoors', 5)),
    prereqs: after('intro-01'),
    duration: { days: 3, enforce: false },
    repeat: { points: 2, cooldownDays: 0, description: 'Consistency pays off' },
  },
  {
    id: 'trek-02', path: 'journey', category: 'Hunting', difficulty: 'E',
    title: 'Training Regimen',
    description: 'Exercise for 3 days: squats, push-ups, planks, or anything similar. Then take a day to rest and recover.',
    reward: reward(6, "$5 in REI (or equivalent) purchases", credit('outdoors', 5)),
    prereqs: after('trek-01'),
    duration: { days: 3, enforce: false },
    repeat: { points: 2, cooldownDays: 0, description: 'Practice makes perfect.' },
  },
  {
    id: 'trek-03', path: 'journey', category: 'Exploration', difficulty: 'D',
    title: "Cartographer's Dream",
    description: 'Decide on some hiking destinations for our 2027 trip.',
    reward: reward(10, "$10 in REI (or equivalent) purchases", credit('outdoors', 10)),
    prereqs: after('trek-02'),
  },
  {
    id: 'trek-04', path: 'journey', category: 'Exploration', difficulty: 'B',
    title: 'The Grand Expedition',
    description: 'Book some portion of our trip next year.',
    reward: reward(30, 'Journey Preparation Package'),
    prereqs: after('trek-03'),
  },

  // ------------------------------------------------------------ Content Path
  {
    id: 'watch-01', path: 'content', category: 'Social', difficulty: 'F',
    title: 'Comic Relief',
    description: 'Share a funny video or short with the party.',
    reward: reward(4, "$5 in Game/Content Purchases.", credit('content', 5)),
    prereqs: after('intro-01'),
  },
  {
    id: 'watch-02', path: 'content', category: 'Crafting', difficulty: 'E',
    title: 'The Cook-Along',
    description: 'Follow a recipe video from an online content creator and make the dish. You can choose the creator.',
    reward: reward(8, "$10 in Game/Content Purchases.", credit('content', 10)),
    prereqs: after('watch-01', 'food-01'),
  },
  {
    id: 'watch-03', path: 'content', category: 'Crafting', difficulty: 'E',
    title: 'The Draw-Along',
    description: 'Follow a drawing or painting tutorial from a favorite creator. You can choose the creator.',
    reward: reward(8, "$10 in Game/Content Purchases.", credit('content', 10)),
    prereqs: after('watch-01', 'art-01'),
  },
  {
    id: 'watch-04', path: 'content', category: 'Hunting', difficulty: 'E',
    title: 'The Move-Along',
    description: 'Follow a workout or stretching video. You can choose the creator.',
    reward: reward(8, "$10 in Game/Content Purchases.", credit('content', 10)),
    prereqs: after('watch-01', 'trek-01'),
  },
  {
    id: 'watch-05', path: 'content', category: 'Social', difficulty: 'C',
    title: "The Creators' Council",
    description: "Host a 'show and tell' of a favorite creator's content. It can be about anything, but should be long enough that snacks are a good idea. Naturally, that means you must provide snacks.",
    reward: reward(20, "Creator Creations Package"),
    prereqs: after('watch-02', 'watch-03', 'watch-04'),
  },

  // -------------------------------------------------------------- Side quests
  {
    id: 'side-01', path: 'side', category: 'Relax', difficulty: 'F',
    title: 'Inner Peace Training',
    description: 'Spend a few quiet minutes meditating.',
    reward: reward(3, "10 Minute Massage Voucher", credit('massage', 10)),
    prereqs: after('intro-01'),
    repeat: { points: 1, cooldownDays: 1, description: 'A little more inner peace.' },
  },
  {
    id: 'side-02', path: 'side', category: 'Social', difficulty: 'E',
    title: 'The Co-op Trial',
    description: 'Win a co-op game together with the party.',
    reward: reward(4, "$10 in Game/Content Purchases", credit('content', 10)),
    prereqs: { points: 7 },
    repeat: { points: 1, description: 'Another victory for the party.' },
  },
  {
    id: 'side-03', path: 'side', category: 'Social', difficulty: 'D',
    title: 'Plan the Rendezvous',
    description: 'Plan and execute a date night with the party.',
    reward: reward(8, "Movie Date Night", VAULT),
    prereqs: { points: 40 }, // Bronze rank
  },
  {
    id: 'side-04', path: 'side', category: 'Social', difficulty: 'C',
    title: 'The Council of Honesty',
    description: 'Set aside quiet time to have an open, kind conversation about something that is hard to talk about. No phones, no interruptions.',
    reward: reward(8, "1 Intimate/Personal Purchase.", VAULT),
    prereqs: { points: 15 }, // Iron rank
  },
  {
    id: 'side-05', path: 'side', category: 'Relax', difficulty: 'D',
    title: 'A Moment of Closeness',
    description: 'Make time for closeness with the party, phones and distractions removed.',
    reward: reward(10, "1 Intimate/Personal Purchase.", VAULT),
    prereqs: { points: 80 }, 
  },
  {
    id: 'side-06', path: 'side', category: 'Social', difficulty: 'F',
    title: 'Letters Between Party Members',
    description: 'Write a short note of appreciation to each other.',
    reward: reward(4, "$10 in Office Supply/Art Supply Purchases", credit('art', 10)),
    prereqs: { points: 10 },
  },
  {
    id: 'side-08', path: 'side', category: 'Gathering', difficulty: 'E', 
    title: 'Tidying the Guild Hall',
    description: 'Clean or organize one area of the home together as a party.',
    reward: reward(4, "Ordering Something Tasty for a Meal", credit('meal', 1)),
    prereqs: { points: 20 },
  },
  {
    id: 'side-09', path: 'side', category: 'Social', difficulty: 'E', 
    title: 'The Shared Playlist',
    description: 'Build a shared playlist for the party (or add some new songs to an existing one).',
    reward: reward(4, "$10 in Game/Content Purchases", credit('content', 10)),
    prereqs: { points: 40 }, // Bronze rank
  },

  // ---------------------------------------------------------------- Seasonal
  {
    id: 'xmas-01', path: 'side', category: 'Special', difficulty: 'D',
    title: 'The Gingerbread Diorama Commission',
    client: 'The Winter Festival Committee',
    description: 'The Winter Festival needs a centerpiece. Create a scene using gingerbread cookies (or some other tasty treat!)...Then enjoy devouring it monster-style with your party. Rawr.',
    reward: reward(8, "1 Dessert/Snack Purchase", credit('treat', 1)),
    prereqs: after('intro-01'),
    availableFrom: '2026-12-24',
    expiresAt: '2027-01-10',
  },
  {
    id: 'bday-01', path: 'side', category: 'Special', difficulty: 'S', secret: true,
    title: 'Another Year of Adventuring',
    client: 'The Entire Guild',
    description: 'A secret request has arrived, and the whole guild is in on it. Celebrate your birthday with the party, and have a blast doing it! :D',
    reward: reward(5, 'A birthday reward from the Guild Master.'),
    prereqs: after('intro-01'),
    availableFrom: '2027-01-10',
  },
];
