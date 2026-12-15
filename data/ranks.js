// Adventurer rank ladder, based on Total Earned guild points (not Available points).
// Thresholds are tuned to the full quest list (about 296 points) so the top rank is a completionist goal.

export const RANKS = [
  { id: 'copper', name: 'Copper', title: 'Novice Adventurer', min: 0, emoji: '🟤', color: '#b87333' },
  { id: 'iron', name: 'Iron', title: 'Apprentice', min: 15, emoji: '⚙️', color: '#8d949b' },
  { id: 'bronze', name: 'Bronze', title: 'Journeyman', min: 40, emoji: '🥉', color: '#cd7f32' },
  { id: 'silver', name: 'Silver', title: 'Veteran', min: 80, emoji: '🥈', color: '#c9d1d9' },
  { id: 'gold', name: 'Gold', title: 'Elite', min: 140, emoji: '🥇', color: '#f0c040' },
  { id: 'mithril', name: 'Mithril', title: 'Legend', min: 210, emoji: '💠', color: '#7fd6e8' },
  { id: 'adamantite', name: 'Adamantite', title: 'Hero of the Realm', min: 290, emoji: '💎', color: '#c77dff' },
];
