import { h } from '../ui.js';
import { navigate } from '../router.js';
import { getBoardQuests } from '../quests.js';
import { PATH_INFO } from '../../data/guild.js';
import { QUIPS } from '../../data/dialogue.js';
import { formatText } from '../text.js';
import { baseVars } from '../flows.js';
import { difficultyBadge, pointsBadge, placeholderTag, expiryText, pathLabel, speakerLine, pick } from './common.js';

let filter = 'all';

export function renderBoard(app) {
  const { store } = app;
  const now = store.clock();
  const quests = getBoardQuests(store.quests, store.save, now);
  const seen = new Set(store.save.flags.seenQuestIds);

  const list = h('div', { class: 'board-grid' });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Filter by path' });

  const fill = () => {
    chips.replaceChildren(
      ...['all', ...Object.keys(PATH_INFO)].map((key) => {
        const count = key === 'all' ? quests.length : quests.filter((q) => q.path === key).length;
        const label = key === 'all' ? 'All' : PATH_INFO[key].label.replace(' Path', '').replace(' Quest', '');
        const emoji = key === 'all' ? '📌' : PATH_INFO[key].emoji;
        return h('button', {
          type: 'button',
          class: `chip ${filter === key ? 'chip-on' : ''}`,
          'aria-pressed': String(filter === key),
          text: `${emoji} ${label} (${count})`,
          onclick: () => { filter = key; fill(); },
        });
      }),
    );
    const shown = quests.filter((q) => filter === 'all' || q.path === filter);
    list.replaceChildren();
    if (shown.length === 0) {
      const line = pick(QUIPS.boardEmpty);
      list.append(h('div', { class: 'empty' }, speakerLine(line.who, line.mood, formatText(line.text, baseVars(store)))));
      return;
    }
    shown.forEach((quest, i) => {
      const left = expiryText(quest, now);
      const note = h('button', {
        type: 'button',
        class: 'note',
        style: { '--tilt': `${(((i * 37) % 7) - 3) * 0.5}deg` },
        'aria-label': `Quest: ${quest.title}`,
        onclick: () => navigate(`#/quest/${quest.id}`),
      },
      seen.has(quest.id) ? null : h('span', { class: 'ribbon', text: 'NEW' }),
      h('span', { class: 'pin', 'aria-hidden': 'true', text: '📍' }),
      h('span', { class: 'note-title', text: quest.title }),
      h('span', { class: 'note-meta', text: pathLabel(quest) }),
      h('span', { class: 'note-foot' }, difficultyBadge(quest), pointsBadge(quest.reward.points), placeholderTag(quest)),
      left ? h('span', { class: 'note-timer', text: `⏳ ${left}` }) : null);
      list.append(note);
    });
  };
  fill();

  return h('section', { class: 'screen-board' }, h('h1', { class: 'screen-title', text: 'Quest Board' }), chips, list);
}
