import { h, formatDate } from '../ui.js';
import { navigate } from '../router.js';
import { findQuest, isVisibleOnBoard, turnInBlock, dayProgress, repeatInfo, formatRemaining } from '../quests.js';
import { PATH_INFO } from '../../data/guild.js';
import { acceptQuest, turnInQuest, abandonQuest } from '../flows.js';
import { difficultyBadge, pointsBadge, placeholderTag, pathLabel, expiryText } from './common.js';

export function renderQuestDetail(app, id) {
  const { store } = app;
  const now = store.clock();
  const quest = findQuest(store.quests, id);
  const entry = store.save.quests[id];
  const visible = quest && isVisibleOnBoard(quest, store.save, now);
  if (!quest || (!entry && !visible)) {
    return h('section', { class: 'screen-detail' },
      h('h1', { class: 'screen-title', text: 'Quest not found' }),
      h('p', { text: 'That quest is not available right now.' }),
      h('button', { type: 'button', class: 'btn btn-primary', text: 'Back to the board', onclick: () => navigate('#/board') }),
    );
  }

  if (visible && !store.save.flags.seenQuestIds.includes(id)) store.dispatch({ type: 'markSeen', ids: [id] });

  const actions = h('div', { class: 'detail-actions' });
  if (!entry) {
    actions.append(h('button', { type: 'button', class: 'btn btn-primary', text: 'Accept Quest', onclick: () => acceptQuest(store, id) }));
  } else if (entry.status === 'active') {
    const block = turnInBlock(quest, entry, now);
    actions.append(
      h('button', { type: 'button', class: 'btn btn-primary', disabled: block ? true : null, text: block ? `Ready in ${formatRemaining(block.remainingMs)}` : 'Turn In', onclick: () => turnInQuest(store, id) }),
      h('button', { type: 'button', class: 'btn btn-ghost', text: 'Return to board', onclick: () => abandonQuest(store, id) }),
    );
  } else {
    const info = repeatInfo(quest, entry, now);
    actions.append(h('p', { class: 'muted', text: `Completed ${formatDate(entry.completions[entry.completions.length - 1])}.` }));
    if (info.available) actions.append(h('button', { type: 'button', class: 'btn btn-primary', text: `Repeat (+${quest.repeat.points})`, onclick: () => turnInQuest(store, id, { repeat: true }) }));
  }

  const day = entry?.status === 'active' ? dayProgress(quest, entry, now) : null;
  const left = expiryText(quest, now);

  return h('section', { class: 'screen-detail' },
    h('button', { type: 'button', class: 'btn btn-ghost back', text: '← Back', onclick: () => history.back() }),
    h('article', { class: 'parchment' },
      h('p', { class: 'detail-path', text: `${PATH_INFO[quest.path].label} · ${pathLabel(quest)}` }),
      h('h1', { class: 'detail-title', text: quest.title }),
      h('div', { class: 'slip-badges' }, difficultyBadge(quest), pointsBadge(quest.reward.points), placeholderTag(quest)),
      quest.client ? h('p', { class: 'detail-client', text: `Client: ${quest.client}` }) : null,
      h('p', { class: 'detail-desc', text: quest.description }),
      quest.duration ? h('p', { class: 'detail-note', text: `Takes ${quest.duration.days} days.${day ? ` Currently day ${day.day} of ${day.days}.` : ''}` }) : null,
      left ? h('p', { class: 'note-timer', text: `⏳ ${left}` }) : null,
      h('div', { class: 'detail-reward' }, h('strong', { text: 'Reward: ' }), quest.reward.description),
      quest.repeat ? h('p', { class: 'detail-note', text: `Repeatable for +${quest.repeat.points}${quest.repeat.cooldownDays ? ` (once every ${quest.repeat.cooldownDays} day${quest.repeat.cooldownDays > 1 ? 's' : ''})` : ''}.` }) : null,
    ),
    actions,
  );
}
