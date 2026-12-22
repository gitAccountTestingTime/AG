// Multi-step interactions: accept, abandon, turn in (with seal verification and celebration), repeat.

import { h, modal, overlayRoot, toast } from './ui.js';
import { playDialogue } from './dialog.js';
import { createSeal } from './components/seal.js';
import { confetti, countUp, shake } from './effects.js';
import { navigate } from './router.js';
import { DIALOGUE, VARIANTS, QUEST_FINALE, RANK_FINALE } from '../data/dialogue.js';
import { pickScene, completionScene, rankUpScene } from './variety.js';
import { findQuest, repeatInfo, turnInBlock, formatRemaining } from './quests.js';
import { AWARD_MAX, AWARD_NOTE_MAX } from './state.js';

export function baseVars(store) {
  const a = store.save.adventurer;
  return { name: a?.name ?? 'Adventurer', party: a?.party ?? 'the party' };
}

export function say(store, lines, vars = {}) {
  return playDialogue(lines, { ...baseVars(store), ...vars }, { settings: store.save.settings });
}

export async function acceptQuest(store, id) {
  const quest = findQuest(store.quests, id);
  const result = store.dispatch({ type: 'accept', id });
  if (!result.ok) {
    toast(result.message);
    return false;
  }
  toast(`Quest accepted: ${quest.title}`);
  navigate('#/active');
  return true;
}

export async function abandonQuest(store, id) {
  const quest = findQuest(store.quests, id);
  const answer = await say(store, DIALOGUE.abandonAsk, { quest: quest.title });
  if (answer !== 'yes') return false;
  const result = store.dispatch({ type: 'abandon', id });
  if (!result.ok) {
    toast(result.message);
    return false;
  }
  toast('Returned to the board.');
  navigate('#/board');
  return true;
}

// Resolves true once the seal is held for long enough and the adventurer taps the confirm button,
// false if cancelled. `doneText` and `doneButton` are shown on the confirmation screen.
export function verifySeal(store, title, { doneText = 'The Guild Master has sealed the quest. The device is back in your hands, adventurer.', doneButton = 'Quest Complete!' } = {}) {
  return new Promise((resolve) => {
    const finish = (value) => {
      backdrop.remove();
      resolve(value);
    };
    // After the seal lands, the adventurer confirms before the celebration.
    const showHandBack = () => {
      const button = h('button', { type: 'button', class: 'btn btn-primary', text: doneButton, onclick: () => finish(true) });
      stage.replaceChildren(
        h('div', { class: 'seal-done', 'aria-hidden': 'true', text: '✅' }),
        h('h2', { text: 'Verified!' }),
        h('p', { class: 'seal-quest', text: title }),
        h('p', { text: doneText }),
        button,
      );
      button.focus();
    };
    const seal = createSeal({
      label: 'Press and hold to seal',
      onComplete: () => setTimeout(showHandBack, 650),
    });
    const stage = h('div', { class: 'seal-stage' },
      h('h2', { text: 'Guild Master Verification' }),
      h('p', { class: 'seal-quest', text: title }),
      seal,
      h('button', { type: 'button', class: 'btn btn-ghost', text: 'Not now', onclick: () => finish(false) }),
    );
    const backdrop = h('div', { class: 'modal-backdrop seal-backdrop' }, stage);
    overlayRoot().append(backdrop);
    shake(stage, store.save.settings);
  });
}

function celebrate(store, { quest, points, repeat, earnedBefore, earnedAfter, granted = null }) {
  return new Promise((resolve) => {
    const settings = store.save.settings;
    const pointsEl = h('span', { class: 'cele-points-num', text: '0' });
    const totalEl = h('span', { text: String(earnedBefore) });
    const rewardText = repeat ? quest.repeat.description : quest.reward.description;
    const grantedText = granted
      ? (granted.credit ? 'Added to your Tracker in Rewards.' : 'Added to your Vault in Rewards.')
      : null;
    const panel = h('div', { class: 'celebration', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Quest complete' },
      h('div', { class: 'stamp', text: repeat ? 'DONE AGAIN' : 'QUEST COMPLETE' }),
      h('h2', { class: 'cele-title', text: quest.title }),
      h('div', { class: 'cele-points' }, '+', pointsEl, ' guild points'),
      h('p', { class: 'cele-total' }, 'Total Earned: ', totalEl),
      rewardText ? h('div', { class: 'cele-reward' }, h('strong', { text: 'Reward from the Guild Master' }), h('p', { text: rewardText }), !repeat && quest.reward.details ? h('p', { class: 'muted small', text: quest.reward.details }) : null, grantedText ? h('p', { class: 'muted small', text: grantedText }) : null) : null,
      h('button', { type: 'button', class: 'btn btn-primary', text: 'Continue', onclick: () => { backdrop.remove(); resolve(); } }),
    );
    const backdrop = h('div', { class: 'modal-backdrop celebration-backdrop' }, panel);
    overlayRoot().append(backdrop);
    confetti(settings);
    countUp(pointsEl, 0, points, 900, settings);
    countUp(totalEl, earnedBefore, earnedAfter, 900, settings);
    panel.querySelector('button').focus();
  });
}

function showRankUp(store, to) {
  return modal({
    title: 'Rank Up!',
    body: h('div', { class: 'rank-up' },
      h('div', { class: 'rank-up-emoji', text: to.emoji }),
      h('p', { text: `${to.name} Rank` }),
      h('p', { class: 'muted', text: to.title }),
    ),
    buttons: [{ label: 'Onward!', value: true, variant: 'primary' }],
  });
}

/**
 * Guild Master awards bonus points for something outside the quest board: form, seal, then a short
 * celebration (and a rank up if it earns one).
 */
export async function awardPoints(store) {
  const amountInput = h('input', { type: 'number', class: 'amount-input', inputmode: 'numeric', min: '1', max: String(AWARD_MAX), step: '1', 'aria-label': 'Points to award' });
  const noteInput = h('input', { type: 'text', class: 'amount-input', maxlength: String(AWARD_NOTE_MAX), placeholder: 'What is it for?', 'aria-label': 'What the award is for' });
  let amount;
  let note;
  for (;;) {
    const asking = modal({
      title: 'Award Bonus Points',
      body: h('div', {},
        h('p', { text: `For something outside the quest board. Whole points, up to ${AWARD_MAX}.` }),
        amountInput,
        noteInput,
      ),
      buttons: [
        { label: 'Cancel', value: false, variant: 'ghost' },
        { label: 'Continue', value: true, variant: 'primary' },
      ],
    });
    amountInput.focus();
    if ((await asking) !== true) return false;
    amount = Number(amountInput.value);
    note = noteInput.value.trim();
    if (!Number.isInteger(amount) || amount < 1 || amount > AWARD_MAX) toast(`Enter a whole number from 1 to ${AWARD_MAX}.`);
    else if (!note) toast('Say what the award is for.');
    else break;
  }

  await say(store, DIALOGUE.awardVerify);
  const verified = await verifySeal(store, `+${amount} points: ${note}`, {
    doneText: 'The Guild Master has sealed the award. The device is back in your hands, adventurer.',
    doneButton: 'Accept Award!',
  });
  if (!verified) return false;

  const earnedBefore = store.totals.earned;
  const result = store.dispatch({ type: 'award', amount, note });
  if (!result.ok) {
    toast(result.message);
    return false;
  }
  const settings = store.save.settings;
  const pointsEl = h('span', { class: 'cele-points-num', text: '0' });
  const totalEl = h('span', { text: String(earnedBefore) });
  await new Promise((resolve) => {
    const panel = h('div', { class: 'celebration', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Bonus points awarded' },
      h('div', { class: 'stamp', text: 'BONUS AWARD' }),
      h('h2', { class: 'cele-title', text: note }),
      h('div', { class: 'cele-points' }, '+', pointsEl, ' guild points'),
      h('p', { class: 'cele-total' }, 'Total Earned: ', totalEl),
      h('button', { type: 'button', class: 'btn btn-primary', text: 'Continue', onclick: () => { backdrop.remove(); resolve(); } }),
    );
    const backdrop = h('div', { class: 'modal-backdrop celebration-backdrop' }, panel);
    overlayRoot().append(backdrop);
    confetti(settings);
    countUp(pointsEl, 0, amount, 900, settings);
    countUp(totalEl, earnedBefore, store.totals.earned, 900, settings);
    panel.querySelector('button').focus();
  });
  await say(store, DIALOGUE.awardDone);

  const rankUp = result.events.find((e) => e.type === 'rankUp');
  if (rankUp) {
    await say(store, rankUpScene(rankUp.to, { variants: VARIANTS, finales: RANK_FINALE }), { rank: rankUp.to.name });
    await showRankUp(store, rankUp.to);
  }
  return true;
}

/**
 * Full turn-in ceremony for a quest (first completion, or a repeat when repeat: true).
 */
export async function turnInQuest(store, id, { repeat = false } = {}) {
  const quest = findQuest(store.quests, id);
  const entry = store.save.quests[id];
  const now = store.clock();
  if (!quest || !entry) return false;

  if (repeat) {
    const info = repeatInfo(quest, entry, now);
    if (!info.available) {
      toast('This quest cannot be repeated right now.');
      return false;
    }
  } else {
    const block = turnInBlock(quest, entry, now);
    if (block) {
      await say(store, DIALOGUE.turnInTooEarly, { quest: quest.title, remaining: formatRemaining(block.remainingMs) });
      return false;
    }
  }

  const answer = await say(store, pickScene('turnInAsk', VARIANTS.turnInAsk), { quest: quest.title });
  if (answer !== 'yes') {
    await say(store, DIALOGUE.turnInNotYet, { quest: quest.title });
    return false;
  }
  await say(store, pickScene('turnInVerify', VARIANTS.turnInVerify), { quest: quest.title });
  const verified = await verifySeal(store, quest.title);
  if (!verified) {
    await say(store, DIALOGUE.turnInCancelled);
    return false;
  }

  const earnedBefore = store.totals.earned;
  const result = store.dispatch({ type: repeat ? 'repeat' : 'turnIn', id });
  if (!result.ok) {
    toast(result.message);
    return false;
  }
  navigate('#/completed');
  const done = result.events.find((e) => e.type === 'questCompleted');
  await celebrate(store, { quest, points: done.points, repeat, earnedBefore, earnedAfter: store.totals.earned, granted: done.granted ?? null });

  await say(store, completionScene(quest, repeat, { variants: VARIANTS, finales: QUEST_FINALE }), { quest: quest.title, points: done.points });

  const rankUp = result.events.find((e) => e.type === 'rankUp');
  if (rankUp) {
    await say(store, rankUpScene(rankUp.to, { variants: VARIANTS, finales: RANK_FINALE }), { rank: rankUp.to.name });
    await showRankUp(store, rankUp.to);
  }
  if (done.unlocked.length > 0) {
    const titles = done.unlocked.map((qid) => findQuest(store.quests, qid).title);
    await say(store, DIALOGUE.newQuests, { list: titles.join(', ') });
  }
  return true;
}
