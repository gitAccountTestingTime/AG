// Dolgrim's shop. This is the file to edit for prices and prizes.
//
// Two ways to spend Available points (spending never lowers Total Earned or rank):
//   1. WARES: fixed purchases in small / medium / large sizes. You always know what you get.
//   2. THE GRAB BAG: pay a flat price, pull a random prize. Better value on average, but luck decides.
//
// `worth` is only an informal note of the reward's dollar value. Nothing in the app or the tests uses it.
//
// TRACKERS: a ware or prize with a `credit: { tracker, amount }` is not a one-off voucher. Its amount
// is added to a running balance on the Tracker tab (dollars, minutes or a count), and the adventurer
// takes from that balance on the honor system. Items without a `credit` go to the Vault and have to
// be sealed by the Guild Master when redeemed.
// Ids are permanent (saves refer to them): never rename or reuse an id.

export const SHOP_RULES = {
  drawCost: 10,        // points per pull from the bag
  pityAfter: 10,      // after this many pulls without a Rare or better, the next pull is guaranteed one
  dailyDrawLimit: 0,  // pulls per calendar day, so the Guild Master is not buried in prizes (0 = no limit)
};

export const TIERS = [
  { id: 'small', label: 'Small Wares' },
  { id: 'medium', label: 'Medium Wares' },
  { id: 'large', label: 'Large Wares' },
];

// Running balances. `unit` is 'dollars', 'minutes' or 'count'. Ids are permanent, like item ids.
export const TRACKERS = [
  { id: 'art', icon: '🎨', label: 'Art Supplies', unit: 'dollars' },
  { id: 'outdoors', icon: '🥾', label: 'REI & Outdoors', unit: 'dollars' },
  { id: 'content', icon: '🎮', label: 'Games & Content', unit: 'dollars' },
  { id: 'massage', icon: '💆', label: 'Massage Time', unit: 'minutes' },
  { id: 'treat', icon: '🍰', label: 'Desserts & Snacks', unit: 'count' },
  { id: 'meal', icon: '🍕', label: 'Meals Ordered In', unit: 'count' },
];

// Fixed purchases. `limit` is the most times an item can ever be bought (omit for unlimited).
export const SHOP_ITEMS = [
  // Small (about $5)
  { id: 'massage-s', tier: 'small', credit: { tracker: 'massage', amount: 5 }, icon: '💆', title: '5 Minute Massage Voucher', description: 'A short, well-earned massage from the Guild Master.', cost: 8, worth: 5 },
  { id: 'art-s', tier: 'small', credit: { tracker: 'art', amount: 5 }, icon: '🎨', title: '$5 in Art Supply Purchases', description: 'Pencils, pens, paints... something small for the art kit.', cost: 8, worth: 5 },
  { id: 'outdoors-s', tier: 'small', credit: { tracker: 'outdoors', amount: 5 }, icon: '🥾', title: '$5 in REI (or equivalent) Purchases', description: 'A little something for the trail.', cost: 8, worth: 5 },
  { id: 'content-s', tier: 'small', credit: { tracker: 'content', amount: 5 }, icon: '🎮', title: '$5 in Game/Content Purchases', description: 'A small game, add-on, or other bit of content.', cost: 8, worth: 5 },
  { id: 'treat-s', tier: 'small', credit: { tracker: 'treat', amount: 1 }, icon: '🍰', title: 'A Dessert or Snack Purchase', description: 'One tasty treat, ordered or bought just for you.', cost: 8, worth: 5 },

  // Medium (about $15)
  { id: 'massage-m', tier: 'medium', credit: { tracker: 'massage', amount: 15 }, icon: '💆', title: '15 Minute Massage Voucher', description: 'A proper massage from the Guild Master.', cost: 20, worth: 10 },
  { id: 'art-m', tier: 'medium', credit: { tracker: 'art', amount: 10 }, icon: '🎨', title: '$10 in Art Supply Purchases', description: 'Fresh supplies for the next masterpiece.', cost: 20, worth: 10 },
  { id: 'outdoors-m', tier: 'medium', credit: { tracker: 'outdoors', amount: 10 }, icon: '🥾', title: '$10 in REI (or equivalent) Purchases', description: 'Gear for the next expedition.', cost: 20, worth: 10 },
  { id: 'content-m', tier: 'medium', credit: { tracker: 'content', amount: 10 }, icon: '🎮', title: '$10 in Game/Content Purchases', description: 'A new game or a good chunk of content.', cost: 20, worth: 10 },
  { id: 'treat-m', tier: 'medium', credit: { tracker: 'meal', amount: 1 }, icon: '🍕', title: 'Ordering Something Tasty for a Meal', description: 'Skip the cooking. Pick a meal to order in.', cost: 25, worth: 15 },

  // Large (about $40); limited so they stay special
  { id: 'massage-l', tier: 'large', credit: { tracker: 'massage', amount: 30 }, icon: '💆', title: '30 Minute Massage Voucher', description: 'The full royal treatment from the Guild Master.', cost: 42, worth: 30, limit: 2 },
  { id: 'art-l', tier: 'large', credit: { tracker: 'art', amount: 40 }, icon: '🎨', title: '$40 in Art Supply Purchases', description: 'A serious haul for the art kit.', cost: 50, worth: 40, limit: 2 },
  { id: 'outdoors-l', tier: 'large', credit: { tracker: 'outdoors', amount: 40 }, icon: '🥾', title: '$40 in REI (or equivalent) Purchases', description: 'A solid piece of outdoor gear.', cost: 50, worth: 40, limit: 2 },
  { id: 'content-l', tier: 'large', credit: { tracker: 'content', amount: 40 }, icon: '🎮', title: '$40 in Game/Content Purchases', description: 'A big new game or a bundle of content.', cost: 50, worth: 40, limit: 2 },
  { id: 'treat-l', tier: 'large', icon: '🍽️', title: 'A Nice Dinner Out', description: 'A proper sit-down dinner somewhere nice. You choose who chooses.', cost: 50, worth: 40, limit: 2 },
];

// Rarities are ordered from most to least common. `weight` is the chance out of the total.
export const RARITIES = [
  { id: 'common', label: 'Common', weight: 45, color: '#b7a58a', emoji: '⚪' },
  { id: 'uncommon', label: 'Uncommon', weight: 27, color: '#6fbf73', emoji: '🟢' },
  { id: 'rare', label: 'Rare', weight: 17, color: '#5aa9e6', emoji: '🔵' },
  { id: 'epic', label: 'Epic', weight: 9, color: '#88119e', emoji: '🟣' },
  { id: 'legendary', label: 'Legendary', weight: 2, color: '#f0c040', emoji: '🌟' },
];

// The first rarity that counts for the pity guarantee.
export const PITY_RARITY = 'rare';

// Every prize in the bag. Within a rarity, each prize is equally likely.
export const PRIZES = [
  // Common 
  { id: 'c-content', rarity: 'common', credit: { tracker: 'content', amount: 5 }, title: '$5 in Game/Content Purchases', description: 'A little money towards fun!', worth: 5 },
  { id: 'c-outdoors', rarity: 'common', credit: { tracker: 'outdoors', amount: 5 }, title: '$5 in REI (or equivalent) Purchases', description: 'A little something for the trail.', worth: 5 },
  { id: 'c-massage', rarity: 'common', credit: { tracker: 'massage', amount: 5 }, title: '5 Minute Massage Voucher', description: 'A short, enjoyable massage from the Guild Master.', worth: 5 },
  { id: 'c-art', rarity: 'common', credit: { tracker: 'art', amount: 5 }, title: '$5 in Art Supply Purchases', description: 'A little something for the art kit.', worth: 5 },

  // Uncommon 
  { id: 'u-massage', rarity: 'uncommon', credit: { tracker: 'massage', amount: 10 }, title: '10 Minute Massage Voucher', description: 'A well-earned massage from the Guild Master.', worth: 10 },
  { id: 'u-art', rarity: 'uncommon', credit: { tracker: 'art', amount: 10 }, title: '$10 in Art Supply Purchases', description: 'Something for the art kit.', worth: 10 },
  { id: 'u-content', rarity: 'uncommon', credit: { tracker: 'content', amount: 10 }, title: '$10 in Game/Content Purchases', description: 'A bit of money towards fun!', worth: 10 },
  { id: 'u-outdoors', rarity: 'uncommon', credit: { tracker: 'outdoors', amount: 10 }, title: '$10 in REI (or equivalent) Purchases', description: 'Something for the trail.', worth: 10 },
  { id: 'u-snack', rarity: 'uncommon', credit: { tracker: 'treat', amount: 1 }, title: 'A Dessert or Snack Purchase', description: 'One tasty treat, ordered or bought just for you.', worth: 8 },

  // Rare 
  { id: 'r-breakfast', rarity: 'rare', title: 'Breakfast in Bed', description: 'Breakfast, delivered to you. Mind the crumbs ;).', worth: 15 },
  { id: 'r-massage', rarity: 'rare', credit: { tracker: 'massage', amount: 20 }, title: '20 Minute Massage Voucher', description: 'A proper massage from the Guild Master.', worth: 15 },
  { id: 'r-meal', rarity: 'rare', credit: { tracker: 'meal', amount: 1 }, title: 'Ordering Something Tasty for a Meal', description: 'Skip the cooking. Pick a meal to order in.', worth: 15 },
  { id: 'r-art', rarity: 'rare', credit: { tracker: 'art', amount: 20 }, title: '$20 in Art Supply Purchases', description: 'Fresh supplies for the next masterpiece.', worth: 20 },
  { id: 'r-content', rarity: 'rare', credit: { tracker: 'content', amount: 20 }, title: '$20 in Game/Content Purchases', description: 'Some money towards fun!', worth: 20 },

  // Epic 
  { id: 'e-massage', rarity: 'epic', credit: { tracker: 'massage', amount: 30 }, title: '30 Minute Massage Voucher', description: 'A thorough massage from the Guild Master.', worth: 15 },
  { id: 'e-date', rarity: 'epic', title: 'Movie Date Night', description: 'A night out at the movies, planned by the Guild Master. Movie of your choice!', worth: 30 },
  { id: 'e-art', rarity: 'epic', credit: { tracker: 'art', amount: 40 }, title: '$40 in Art Supply Purchases', description: 'Fresh supplies for the next masterpiece.', worth: 40 },
  { id: 'e-content', rarity: 'epic', credit: { tracker: 'content', amount: 40 }, title: '$40 in Game/Content Purchases', description: 'Money towards fun!', worth: 40 },
  { id: 'e-game-dice', rarity: 'epic', title: 'The D6 of Fun', description: 'Steam winter sale purchases equal to the number rolled on a D6. May RNGesus be ever in your favor! ', worth: 50 },

  // Legendary 
  { id: 'l-spa', rarity: 'legendary', title: 'The Royal Treatment', description: 'A 45 minute massage, with appropriate mood setting. You decide, and are given.', worth: 45 },
  { id: 'l-supplies', rarity: 'legendary', title: 'The Great Restock', description: 'Fresh supplies for the next masterpiece. One trip shopping spree for art supplies of your choice.', worth: 100 },
  { id: 'l-games', rarity: 'legendary', title: 'The Grand Games', description: 'One game/entertainment purchase of your choice. Price irrelevant.', worth: 70 },
  { id: 'l-dice', rarity: 'legendary', title: 'The Dice Master', description: 'A dice vault of your choice for your tabletop adventures and enjoyment. One awesome set of dice included.', worth: 150 },
];

// Everything the logic layer needs, in one object.
export const SHOP = { items: SHOP_ITEMS, prizes: PRIZES, rarities: RARITIES, pityRarity: PITY_RARITY, rules: SHOP_RULES, trackers: TRACKERS };
