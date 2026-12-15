import { h, formatDate } from '../ui.js';
import { navigate } from '../router.js';
import { getActiveQuests, turnInBlock, dayProgress, formatRemaining } from '../quests.js';
import { formatText } from '../text.js';
import { baseVars, turnInQuest, abandonQuest } from '../flows.js';
import { difficultyBadge, pointsBadge, placeholderTag, pathLabel, speakerLine } from './common.js';

export function renderActive(app) {
  const { store } = app;
  const now = store.clock();
  const quests = getActiveQuests(store.quests, store.save);
  const root = h('section', { class: 'screen-active' }, h('h1', { class: 'screen-title', text: 'Active Quests' }));

  if (quests.length === 0) {
    root.append(h('div', { class: 'empty' },
      speakerLine('paige', 'neutral', formatText('No active quests. The board will not empty itself, {name}.', baseVars(store))),
      h('button', { type: 'button', class: 'btn btn-primary', text: 'Visit the Quest Board', onclick: () => navigate('#/board') }),
    ));
    return root;
  }

  for (const quest of quests) {
    const entry = store.save.quests[quest.id];
    const block = turnInBlock(quest, entry, now);
    const day = dayProgress(quest, entry, now);
    root.append(h('article', { class: 'slip' },
      h('h2', { class: 'slip-title', text: quest.title }),
      h('p', { class: 'slip-meta', text: `${pathLabel(quest)} · Accepted ${formatDate(entry.acceptedAt)}` }),
      day ? h('p', { class: 'slip-day', text: `Day ${day.day} of ${day.days}` }) : null,
      h('div', { class: 'slip-badges' }, difficultyBadge(quest), pointsBadge(quest.reward.points), placeholderTag(quest)),
      h('div', { class: 'slip-actions' },
        h('button', { type: 'button', class: 'btn btn-ghost', text: 'Details', onclick: () => navigate(`#/quest/${quest.id}`) }),
        h('button', {
          type: 'button',
          class: 'btn btn-primary',
          disabled: block ? true : null,
          text: block ? `Ready in ${formatRemaining(block.remainingMs)}` : 'Turn In',
          onclick: () => turnInQuest(store, quest.id),
        }),
        h('button', { type: 'button', class: 'btn btn-ghost', text: 'Return to board', onclick: () => abandonQuest(store, quest.id) }),
      ),
    ));
  }
  return root;
}
