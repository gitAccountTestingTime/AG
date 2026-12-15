// Shared pieces for screens.

import { h } from '../ui.js';
import { PATH_INFO } from '../../data/guild.js';
import { CHARACTERS } from '../../data/characters.js';
import { parseLocalDate, formatRemaining } from '../quests.js';

export function pathLabel(quest) {
  const info = PATH_INFO[quest.path];
  return `${info.emoji} ${quest.category ?? info.label}`;
}

export function difficultyBadge(quest) {
  return h('span', { class: `badge badge-rank rank-${(quest.difficulty ?? 'F').toLowerCase()}`, title: 'Difficulty', text: quest.difficulty ?? 'F' });
}

export function pointsBadge(points) {
  return h('span', { class: 'badge badge-points', text: `⭐ ${points}` });
}

export function placeholderTag(quest) {
  return quest.placeholder ? h('span', { class: 'badge badge-draft', title: 'Draft content', text: 'draft' }) : null;
}

export function expiryText(quest, now) {
  if (!quest.expiresAt) return null;
  const until = parseLocalDate(quest.expiresAt, { endOfDay: true });
  if (!until || until <= now) return null;
  return `Ends in ${formatRemaining(until.getTime() - now.getTime())}`;
}

export function speakerLine(who, mood, text) {
  const char = CHARACTERS[who];
  return h('div', { class: 'speaker-line' },
    h('span', { class: 'speaker-emoji', 'aria-hidden': 'true', text: char.emoji[mood] ?? char.emoji.neutral }),
    h('p', null, h('strong', { text: `${char.short}: ` }), text),
  );
}

export function pick(list, seed = Math.random()) {
  return list[Math.floor(seed * list.length) % list.length];
}
