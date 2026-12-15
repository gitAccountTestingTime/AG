import { h, formatDate } from '../ui.js';
import { navigate } from '../router.js';
import { getCompletedQuests, repeatInfo, formatRemaining } from '../quests.js';
import { formatText } from '../text.js';
import { baseVars, turnInQuest } from '../flows.js';
import { pointsBadge, placeholderTag, pathLabel, speakerLine } from './common.js';

export function renderCompleted(app) {
  const { store } = app;
  const now = store.clock();
  const quests = getCompletedQuests(store.quests, store.save);
  const root = h('section', { class: 'screen-completed' }, h('h1', { class: 'screen-title', text: 'Completed Quests' }));

  if (quests.length === 0) {
    root.append(h('div', { class: 'empty' },
      speakerLine('mira', 'happy', formatText('Nothing here yet, {name}! Your first completed quest will be filed right here.', baseVars(store))),
    ));
    return root;
  }

  for (const quest of quests) {
    const entry = store.save.quests[quest.id];
    const last = entry.completions[entry.completions.length - 1];
    const info = repeatInfo(quest, entry, now);
    let repeatEl = null;
    if (quest.repeat) {
      if (info.available) {
        repeatEl = h('button', { type: 'button', class: 'btn btn-primary', text: `Repeat (+${quest.repeat.points})`, onclick: () => turnInQuest(store, quest.id, { repeat: true }) });
      } else if (info.reason === 'cooldown') {
        repeatEl = h('span', { class: 'muted', text: `Repeat available in ${formatRemaining(info.nextAt.getTime() - now.getTime())}` });
      } else if (info.reason === 'max') {
        repeatEl = h('span', { class: 'muted', text: 'Repeat limit reached' });
      }
    }
    root.append(h('article', { class: 'slip slip-done' },
      h('h2', { class: 'slip-title', text: quest.title }),
      h('p', { class: 'slip-meta', text: `${pathLabel(quest)} · Completed ${formatDate(last)}${entry.completions.length > 1 ? ` · ${entry.completions.length} times` : ''}` }),
      h('div', { class: 'slip-badges' }, pointsBadge(quest.reward.points), placeholderTag(quest)),
      h('div', { class: 'slip-actions' },
        h('button', { type: 'button', class: 'btn btn-ghost', text: 'Details', onclick: () => navigate(`#/quest/${quest.id}`) }),
        repeatEl,
      ),
    ));
  }
  return root;
}
